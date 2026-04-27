/* ═══════════════════════════════════════════════════════════════
   Customer View Logic — Enhanced
   Join, menu, cart, orders, payment, receipt, call waiter
   ═══════════════════════════════════════════════════════════════ */

const socket = initSocket();
let myGuest = null;
let state = null;
let selectedCategory = 'All';
let menuData = [];
let categoriesData = [];
let quantities = {};
let instructions = {}; // menuItemId -> text
let prevOrderStatus = null;
let waiterCooldownTimer = null;

// ─── Init ───────────────────────────────────────────────────────
socket.on('connect', () => {
  socket.emit('register', { role: 'customer' });
});

socket.on('guest:accepted', (data) => {
  myGuest = data.guest;
  state = data.state;
  menuData = data.state.menu;
  categoriesData = data.state.categories;
  showMainScreen();
  showToast(`Welcome, ${myGuest.name}!`, 'success');
});

socket.on('guest:reconnected', (data) => {
  myGuest = data.guest;
  state = data.state;
  menuData = data.state.menu;
  categoriesData = data.state.categories;
  showMainScreen();
  showToast('Reconnected to your session!', 'success');
});

socket.on('guest:rejected', (data) => {
  showToast(data.reason, 'error', 5000);
});

socket.on('state:full', (newState) => {
  const oldStatus = state?.table?.order?.status;
  state = newState;
  if (!menuData.length) {
    menuData = state.menu;
    categoriesData = state.categories;
  }
  if (myGuest) {
    const updatedGuest = state.table.guests.find(g => g.id === myGuest.id);
    if (updatedGuest) myGuest = updatedGuest;

    // Status change notifications
    const newStatus = state.table.order.status;
    if (oldStatus && oldStatus !== newStatus) {
      if (newStatus === 'preparing') {
        showToast('🔥 Your food is being prepared!', 'warning');
        playGentleChime();
      } else if (newStatus === 'ready') {
        showToast('✅ Your food is ready!', 'success');
        playGentleChime();
      } else if (newStatus === 'served') {
        showToast('🍽️ Bon appétit!', 'success');
        playGentleChime();
      }
    }

    renderAll();
  }
});

// Activity feed — only show as toasts for key events
socket.on('activity:feed', (entry) => {
  // Only show order/kitchen events as toasts on customer
  if (entry.message.includes('submitted') || entry.message.includes('preparing') || entry.message.includes('ready')) {
    // Already handled by state:full status change above
  }
});

socket.on('payment:report', (report) => {
  showReceipt(report);
});

socket.on('session:reset', () => {
  myGuest = null;
  state = null;
  quantities = {};
  instructions = {};
  prevOrderStatus = null;
  showJoinScreen();
  showToast('Session ended. Scan again to start!', 'info');
});

// ─── Screens ────────────────────────────────────────────────────
function joinTable() {
  const name = $('#guestNameInput').value.trim();
  socket.emit('guest:join', { name });
  $('#joinBtn').textContent = 'Joining...';
  $('#joinBtn').disabled = true;
}

function showJoinScreen() {
  $('#joinScreen').style.display = 'flex';
  $('#mainScreen').style.display = 'none';
  $('#receiptScreen').style.display = 'none';
  $('#thankYouScreen').style.display = 'none';
  $('#joinBtn').textContent = 'Join Table';
  $('#joinBtn').disabled = false;
  $('#guestNameInput').value = '';
}

function showMainScreen() {
  $('#joinScreen').style.display = 'none';
  $('#mainScreen').style.display = 'block';
  $('#receiptScreen').style.display = 'none';
  $('#thankYouScreen').style.display = 'none';
  renderAll();
}

function showReceipt(report) {
  $('#joinScreen').style.display = 'none';
  $('#mainScreen').style.display = 'none';
  $('#receiptScreen').style.display = 'flex';
  $('#thankYouScreen').style.display = 'none';
  renderReceipt(report);
}

function showThankYou() {
  $('#joinScreen').style.display = 'none';
  $('#mainScreen').style.display = 'none';
  $('#receiptScreen').style.display = 'none';
  $('#thankYouScreen').style.display = 'flex';
}

// ─── Tab Switching ──────────────────────────────────────────────
function switchTab(tab) {
  $$('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tab));
  $$('.tab-content').forEach(el => el.classList.remove('active'));
  $(`#tab${tab.charAt(0).toUpperCase() + tab.slice(1)}`).classList.add('active');
}

// ─── Render All ─────────────────────────────────────────────────
function renderAll() {
  if (!state || !myGuest) return;
  renderTopBar();
  renderCategories();
  renderMenu();
  renderCart();
  renderStatus();
  renderPayment();
  renderStickyBar();
}

// ─── Top Bar ────────────────────────────────────────────────────
function renderTopBar() {
  const connectedCount = state.table.guests.filter(g => g.connected).length;
  $('#guestBadge').textContent = myGuest.name;
  $('#topBarGuests').textContent = `👥 ${connectedCount}`;
}

// ─── Categories ─────────────────────────────────────────────────
function renderCategories() {
  const bar = $('#categoryBar');
  bar.innerHTML = categoriesData.map(cat => `
    <button class="cat-pill ${cat === selectedCategory ? 'active' : ''}" onclick="filterCategory('${cat}')">
      ${cat}
    </button>
  `).join('');
}

function filterCategory(cat) {
  selectedCategory = cat;
  renderCategories();
  renderMenu();
}

// ─── Menu ───────────────────────────────────────────────────────
function renderMenu() {
  const grid = $('#menuGrid');
  const items = selectedCategory === 'All'
    ? menuData
    : menuData.filter(m => m.category === selectedCategory);

  grid.innerHTML = items.map(item => {
    const qty = quantities[item.id] || 1;
    return `
      <div class="menu-card">
        <img class="menu-card-img" src="${item.image}" alt="${item.name}" loading="lazy"
             onerror="this.style.background='var(--bg-surface)';this.src='';"
             onclick="openItemDetail(${item.id})">
        <div class="menu-card-body">
          <div class="menu-card-top">
            <span class="menu-card-name" onclick="openItemDetail(${item.id})" style="cursor:pointer;">${item.name}</span>
            <span class="menu-card-price">${item.price.toFixed(2)}</span>
          </div>
          <p class="menu-card-desc">${item.description}</p>
          <div class="menu-card-tags">
            ${item.isVegetarian ? '<span class="menu-tag veg">🌱 Veg</span>' : ''}
            ${item.isSpicy ? '<span class="menu-tag spicy">🌶️ Spicy</span>' : ''}
            <span class="menu-tag">⏱ ${item.prepTime}min</span>
          </div>
          <input type="text" class="instructions-input" id="instr-${item.id}"
                 placeholder="📝 Special instructions (optional)"
                 value="${instructions[item.id] || ''}"
                 onchange="instructions[${item.id}]=this.value">
          <div class="menu-card-actions">
            <div class="qty-selector">
              <button class="qty-btn" onclick="changeQty(${item.id}, -1)">−</button>
              <span class="qty-value" id="qty-${item.id}">${qty}</span>
              <button class="qty-btn" onclick="changeQty(${item.id}, 1)">+</button>
            </div>
            <button class="btn btn-primary add-btn" onclick="addToCart(${item.id})">
              Add
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function changeQty(itemId, delta) {
  const current = quantities[itemId] || 1;
  const next = Math.max(1, Math.min(10, current + delta));
  quantities[itemId] = next;
  const el = $(`#qty-${itemId}`);
  if (el) el.textContent = next;
}

function addToCart(menuItemId) {
  const qty = quantities[menuItemId] || 1;
  const specialInstructions = instructions[menuItemId] || '';
  socket.emit('item:add', {
    guestId: myGuest.id,
    menuItemId,
    quantity: qty,
    specialInstructions
  });
  quantities[menuItemId] = 1;
  instructions[menuItemId] = '';
  showToast('Added to cart!', 'success', 1500);
}

// ─── Item Detail Modal ──────────────────────────────────────────
function openItemDetail(itemId) {
  const item = menuData.find(m => m.id === itemId);
  if (!item) return;
  const qty = quantities[item.id] || 1;

  const modal = $('#itemModal');
  const content = $('#itemModalContent');

  content.innerHTML = `
    <div style="position:relative;">
      <img class="item-modal-img" src="${item.image}" alt="${item.name}"
           onerror="this.style.background='var(--bg-surface)';this.src='';">
      <button class="im-close-btn" onclick="closeItemModal(event, true)">✕</button>
    </div>
    <div class="item-modal-body">
      <div class="item-modal-name">${item.name}</div>
      <div class="item-modal-price">${item.price.toFixed(2)} EGP</div>
      <div class="item-modal-desc">${item.description}</div>
      <div class="item-modal-tags">
        ${item.isVegetarian ? '<span class="menu-tag veg">🌱 Vegetarian</span>' : ''}
        ${item.isSpicy ? '<span class="menu-tag spicy">🌶️ Spicy</span>' : ''}
        <span class="menu-tag">⏱ ${item.prepTime} min prep</span>
      </div>
      <input type="text" class="instructions-input" id="modal-instr-${item.id}"
             placeholder="📝 Special instructions (e.g. No onions, Extra spicy)"
             value="${instructions[item.id] || ''}">
      <div class="item-modal-actions">
        <div class="qty-selector">
          <button class="qty-btn" onclick="changeModalQty(${item.id}, -1)">−</button>
          <span class="qty-value" id="modal-qty-${item.id}">${qty}</span>
          <button class="qty-btn" onclick="changeModalQty(${item.id}, 1)">+</button>
        </div>
        <button class="btn btn-primary" onclick="addFromModal(${item.id})">
          Add to Cart — ${item.price.toFixed(2)} EGP
        </button>
      </div>
    </div>
  `;

  modal.style.display = 'flex';
}

function changeModalQty(itemId, delta) {
  const current = quantities[itemId] || 1;
  const next = Math.max(1, Math.min(10, current + delta));
  quantities[itemId] = next;
  const el = $(`#modal-qty-${itemId}`);
  if (el) el.textContent = next;
}

function addFromModal(itemId) {
  const instrEl = $(`#modal-instr-${itemId}`);
  if (instrEl) instructions[itemId] = instrEl.value;
  addToCart(itemId);
  closeItemModal(null, true);
}

function closeItemModal(event, force = false) {
  if (force || (event && event.target === $('#itemModal'))) {
    $('#itemModal').style.display = 'none';
  }
}

// ─── Cart ───────────────────────────────────────────────────────
function renderCart() {
  const content = $('#cartContent');
  if (!state) return;

  const myItems = myGuest.items.filter(i => i.status === 'pending');
  const otherGuests = state.table.guests.filter(g => g.id !== myGuest.id);

  let html = '';

  // My pending items
  if (myItems.length > 0) {
    html += `<div class="cart-section">
      <div class="cart-section-title">Your Items</div>
      ${myItems.map(item => renderCartItem(item, true)).join('')}
    </div>`;
  }

  // Other guests' pending items
  otherGuests.forEach(guest => {
    const guestPending = guest.items.filter(i => i.status === 'pending');
    if (guestPending.length > 0) {
      html += `<div class="cart-section">
        <div class="cart-section-title">${guest.name}'s Items</div>
        ${guestPending.map(item => renderCartItem(item, false)).join('')}
      </div>`;
    }
  });

  // Submitted items (all guests)
  const allSubmitted = state.table.guests.flatMap(g =>
    g.items.filter(i => i.status !== 'pending').map(i => ({ ...i, guestName: g.name }))
  );
  if (allSubmitted.length > 0) {
    html += `<div class="cart-section">
      <div class="cart-section-title">Submitted to Kitchen</div>
      ${allSubmitted.map(item => `
        <div class="cart-item submitted">
          <img class="cart-item-img" src="${item.image}" alt="" onerror="this.style.display='none'">
          <div class="cart-item-info">
            <div class="cart-item-name">${item.name}</div>
            <div class="cart-item-meta">${item.guestName} · x${item.quantity}</div>
            ${item.specialInstructions ? `<div class="cart-item-note">📝 ${item.specialInstructions}</div>` : ''}
          </div>
          <span class="cart-item-price">${formatPrice(item.price * item.quantity)}</span>
        </div>
      `).join('')}
    </div>`;
  }

  if (myItems.length === 0 && allSubmitted.length === 0 && otherGuests.every(g => g.items.length === 0)) {
    html = `<div class="empty-state">
      <div class="empty-icon">🛒</div>
      <div class="empty-text">Your cart is empty</div>
      <p style="color:var(--text-muted);font-size:0.85rem;margin-top:8px;">Browse the menu and add items</p>
    </div>`;
  }

  // Summary
  const order = state.table.order;
  if (order.total > 0) {
    html += `
      <div class="cart-summary">
        <div class="cart-summary-row"><span>Subtotal</span><span>${formatPrice(order.subtotal)}</span></div>
        <div class="cart-summary-row"><span>Tax (14%)</span><span>${formatPrice(order.tax)}</span></div>
        <div class="cart-summary-row"><span>Service (12%)</span><span>${formatPrice(order.serviceCharge)}</span></div>
        <div class="cart-summary-row total"><span>Total</span><span>${formatPrice(order.total)}</span></div>
      </div>
    `;

    // Submit button (only if pending items exist)
    const hasPending = state.table.guests.some(g => g.items.some(i => i.status === 'pending'));
    if (hasPending) {
      const hasSubmitted = allSubmitted.length > 0;
      html += `
        <button class="btn btn-primary btn-lg btn-block submit-order-btn" onclick="submitOrder()">
          ${hasSubmitted ? 'Submit Additional Items 🍳' : 'Submit Order to Kitchen 🍳'}
        </button>
      `;
    }
  }

  content.innerHTML = html;

  // Cart count badge
  const totalPending = state.table.guests.reduce((sum, g) =>
    sum + g.items.filter(i => i.status === 'pending').length, 0);
  const countEl = $('#cartCount');
  if (totalPending > 0) {
    countEl.style.display = 'flex';
    countEl.textContent = totalPending;
  } else {
    countEl.style.display = 'none';
  }
}

function renderCartItem(item, isOwn) {
  return `
    <div class="cart-item ${!isOwn ? 'other-guest' : ''}">
      <img class="cart-item-img" src="${item.image}" alt="" onerror="this.style.display='none'">
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-meta">
          ${isOwn ? `
            <div class="qty-selector" style="margin-top:4px;">
              <button class="qty-btn" onclick="updateCartItem('${item.id}', ${item.quantity - 1})">−</button>
              <span class="qty-value">${item.quantity}</span>
              <button class="qty-btn" onclick="updateCartItem('${item.id}', ${item.quantity + 1})">+</button>
            </div>
          ` : `x${item.quantity}`}
        </div>
        ${item.specialInstructions ? `<div class="cart-item-note">📝 ${item.specialInstructions}</div>` : ''}
      </div>
      <span class="cart-item-price">${formatPrice(item.price * item.quantity)}</span>
      ${isOwn ? `<button class="remove-btn" onclick="removeItem('${item.id}')">✕</button>` : ''}
    </div>
  `;
}

function updateCartItem(itemId, quantity) {
  socket.emit('item:update', { guestId: myGuest.id, itemId, quantity });
}

function removeItem(itemId) {
  socket.emit('item:remove', { guestId: myGuest.id, itemId });
}

function submitOrder() {
  socket.emit('order:submit');
  showToast('Order submitted to kitchen! 🍳', 'success');
  switchTab('status');
}

// ─── Status ─────────────────────────────────────────────────────
function renderStatus() {
  const content = $('#statusContent');
  const order = state.table.order;

  if (order.status === 'pending') {
    content.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📋</div>
        <div class="empty-text">No orders submitted yet</div>
        <p style="color:var(--text-muted);font-size:0.85rem;margin-top:8px;">Add items and submit your order</p>
      </div>
    `;
    return;
  }

  const allItems = state.table.guests.flatMap(g =>
    g.items.filter(i => i.status !== 'pending').map(i => ({ ...i, guestName: g.name }))
  );

  content.innerHTML = `
    <div class="status-card">
      <div class="status-order-number">${order.id}</div>
      <div class="status-main">${getStatusBadge(order.status)}</div>
      ${renderTimeline(order.status)}
      ${order.submittedAt ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:var(--space-md);">Submitted at ${formatTime(order.submittedAt)}</div>` : ''}
    </div>

    <div class="status-items-list">
      ${allItems.map(item => `
        <div class="status-item-row">
          <span>${item.name} x${item.quantity} <span class="text-muted">(${item.guestName})</span></span>
          ${getStatusBadge(item.status)}
        </div>
      `).join('')}
    </div>

    ${!['completed'].includes(order.status) ? `
      <button class="btn btn-secondary btn-block" style="margin-top:var(--space-lg);" onclick="switchTab('menu')">
        ＋ Order More Items
      </button>
    ` : ''}

    ${['ready', 'served'].includes(order.status) ? `
      <button class="btn btn-primary btn-lg btn-block" style="margin-top:var(--space-md);" onclick="switchTab('payment')">
        Proceed to Payment 💳
      </button>
    ` : ''}
  `;
}

// ─── Payment ────────────────────────────────────────────────────
function renderPayment() {
  const content = $('#paymentContent');
  const order = state.table.order;

  if (!['ready', 'served', 'completed'].includes(order.status) && order.paymentMode === null) {
    content.innerHTML = `
      <div class="payment-section">
        <div class="payment-title">Payment</div>
        <div class="payment-subtitle">Your order needs to be served first</div>
        <div style="font-size:2rem;margin-top:var(--space-xl);">⏳</div>
      </div>
    `;
    return;
  }

  if (!order.paymentMode) {
    content.innerHTML = `
      <div class="payment-section">
        <div class="payment-title">How would you like to pay?</div>
        <div class="payment-subtitle">Choose a payment option for the table</div>
        <div class="payment-amount">${formatPrice(order.total)}</div>
        <div class="payment-options">
          <button class="btn btn-secondary payment-option-btn" onclick="selectPaymentMode('together')">
            👥 Pay Together<br><small class="text-muted">One person pays for everyone</small>
          </button>
          <button class="btn btn-secondary payment-option-btn" onclick="selectPaymentMode('individual')">
            🧑 Pay Individually<br><small class="text-muted">Each person pays their own</small>
          </button>
        </div>
      </div>
    `;
    return;
  }

  const myAmount = order.paymentMode === 'together'
    ? (myGuest.id === state.table.guests[0]?.id ? order.total : 0)
    : (myGuest.amountDue || 0);

  if (!myGuest.paymentMethod && myAmount > 0) {
    content.innerHTML = `
      <div class="payment-section">
        <div class="payment-title">Choose Payment Method</div>
        <div class="payment-subtitle">
          ${order.paymentMode === 'together' ? 'You are paying for the entire table' : 'Pay for your items'}
        </div>
        <div class="payment-amount">${formatPrice(myAmount)}</div>
        <div class="payment-method-options">
          <button class="btn btn-cash payment-method-btn" onclick="selectPaymentMethod('cash')">
            <span class="pm-icon">💵</span>
            Cash
          </button>
          <button class="btn btn-visa payment-method-btn" onclick="selectPaymentMethod('visa')">
            <span class="pm-icon">💳</span>
            Visa
          </button>
        </div>
      </div>
    `;
    return;
  }

  if (myGuest.paymentMethod || myAmount === 0) {
    const isCompleted = order.status === 'completed';
    content.innerHTML = `
      <div class="payment-section">
        ${myAmount > 0 ? `
          <div class="payment-chosen-badge ${myGuest.paymentMethod}">
            ${myGuest.paymentMethod === 'cash' ? '💵 Cash' : '💳 Visa'} · ${formatPrice(myAmount)}
          </div>
        ` : `
          <div style="font-size:0.85rem;color:var(--text-muted);margin-bottom:var(--space-lg);">
            ${state.table.guests[0]?.name || 'Guest 1'} is paying for the table
          </div>
        `}
        ${!isCompleted ? `
          <div class="payment-waiting">Waiting for cashier confirmation...</div>
        ` : `
          <div style="font-size:2rem;margin-bottom:var(--space-md);">🎉</div>
          <div class="payment-title">Payment Complete!</div>
          <div class="payment-subtitle">Thank you for dining with us</div>
        `}
      </div>
    `;
  }
}

function selectPaymentMode(mode) {
  socket.emit('payment:mode', { mode });
  showToast(`Payment mode: ${mode === 'together' ? 'Pay Together' : 'Pay Individually'}`, 'info');
}

function selectPaymentMethod(method) {
  socket.emit('payment:method', { guestId: myGuest.id, method });
  showToast(`Selected: ${method === 'cash' ? 'Cash 💵' : 'Visa 💳'}`, 'success');
}

// ─── Receipt Screen ─────────────────────────────────────────────
function renderReceipt(report) {
  const content = $('#receiptContent');
  const taxRate = state?.taxRate || 0.14;
  const serviceRate = state?.serviceChargeRate || 0.12;

  let guestSections = report.guests.map(g => {
    const gSubtotal = g.items.reduce((s, i) => s + i.price * i.quantity, 0);
    const gTax = gSubtotal * taxRate;
    const gService = gSubtotal * serviceRate;
    const gTotal = gSubtotal + gTax + gService;
    const isMe = myGuest && g.id === myGuest.id;

    return `
      <div class="receipt-guest-section">
        <div class="receipt-guest-name">
          🧑 ${g.name} ${isMe ? '<span class="you-badge">You</span>' : ''}
        </div>
        ${g.items.map(i => `
          <div class="receipt-item-row">
            <span>${i.name} x${i.quantity}</span>
            <span>${formatPrice(i.price * i.quantity)}</span>
          </div>
        `).join('')}
        <div class="receipt-guest-subtotals">
          <div class="row"><span>Items</span><span>${formatPrice(gSubtotal)}</span></div>
          <div class="row"><span>Tax (14%)</span><span>${formatPrice(Math.round(gTax * 100) / 100)}</span></div>
          <div class="row"><span>Service (12%)</span><span>${formatPrice(Math.round(gService * 100) / 100)}</span></div>
        </div>
        <div class="receipt-guest-total">
          <span>${isMe ? 'Your' : g.name + "'s"} Total</span>
          <span style="display:flex;align-items:center;gap:8px;">
            ${formatPrice(Math.round(gTotal * 100) / 100)}
            ${g.paymentMethod ? `<span class="receipt-guest-method ${g.paymentMethod}">${g.paymentMethod === 'cash' ? '💵' : '💳'} ${g.paymentMethod}</span>` : ''}
          </span>
        </div>
      </div>
    `;
  }).join('');

  content.innerHTML = `
    <div class="receipt-card">
      <div class="receipt-header">
        <div class="receipt-header-icon">🧾</div>
        <h2>Your Receipt</h2>
        <div class="receipt-order-id">${report.orderId} · ${formatTime(report.timestamp)}</div>
      </div>

      ${guestSections}

      <div class="receipt-footer">
        <div class="receipt-total-row"><span>Subtotal</span><span>${formatPrice(report.subtotal)}</span></div>
        <div class="receipt-total-row"><span>Tax (14%)</span><span>${formatPrice(report.tax)}</span></div>
        <div class="receipt-total-row"><span>Service (12%)</span><span>${formatPrice(report.serviceCharge)}</span></div>
        <div class="receipt-total-row grand"><span>Table Total</span><span>${formatPrice(report.total)}</span></div>

        <div class="receipt-payment-split">
          <div class="receipt-pay-chip cash">
            <div class="chip-label">💵 Cash</div>
            <div class="chip-amount">${formatPrice(report.cashTotal)}</div>
          </div>
          <div class="receipt-pay-chip visa">
            <div class="chip-label">💳 Visa</div>
            <div class="chip-amount">${formatPrice(report.visaTotal)}</div>
          </div>
        </div>
      </div>
    </div>

    <button class="btn btn-primary btn-lg btn-block receipt-done-btn" onclick="showThankYou()">
      Done ✓
    </button>
  `;
}

// ─── Call Waiter ─────────────────────────────────────────────────
function callWaiter() {
  if (!myGuest) return;
  const fab = $('#fabWaiter');
  fab.classList.add('ringing');
  setTimeout(() => fab.classList.remove('ringing'), 600);

  socket.emit('waiter:call', { guestId: myGuest.id, guestName: myGuest.name });
  showToast('Waiter has been notified! 🔔', 'success');

  // 30s cooldown
  fab.classList.add('cooldown');
  if (waiterCooldownTimer) clearTimeout(waiterCooldownTimer);
  waiterCooldownTimer = setTimeout(() => {
    fab.classList.remove('cooldown');
  }, 30000);
}

// ─── Sticky Cart Bar ────────────────────────────────────────────
function renderStickyBar() {
  const bar = $('#stickyCartBar');
  const totalPending = state.table.guests.reduce((sum, g) =>
    sum + g.items.filter(i => i.status === 'pending').length, 0);
  const order = state.table.order;

  if (totalPending > 0) {
    bar.style.display = 'flex';
    $('#stickyCartText').textContent = `View Cart (${totalPending} items)`;
    $('#stickyCartTotal').textContent = formatPrice(order.total);
  } else {
    bar.style.display = 'none';
  }
}

// Enter key on name input
document.addEventListener('DOMContentLoaded', () => {
  $('#guestNameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinTable();
  });
});
