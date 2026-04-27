/* ═══════════════════════════════════════════════════════════════
   Kitchen Display Logic
   Real-time order receiving, status management
   ═══════════════════════════════════════════════════════════════ */

const socket = initSocket();
let state = null;
let lastOrderStatus = null;

// Clock
function updateClock() {
  const now = new Date();
  const el = $('#kitchenTime');
  if (el) el.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
setInterval(updateClock, 1000);
updateClock();

// ─── Init ───────────────────────────────────────────────────────
socket.on('connect', () => {
  socket.emit('register', { role: 'kitchen' });
});

socket.on('state:full', (newState) => {
  const prevStatus = state?.table?.order?.status;
  state = newState;
  renderOrders();

  // Play sound on new order
  if (prevStatus !== 'confirmed' && state.table.order.status === 'confirmed') {
    playNotification();
    showToast('🔔 New order received!', 'warning');
  }
});

socket.on('order:new', () => {
  playNotification();
});

socket.on('session:reset', (newState) => {
  state = newState;
  renderOrders();
  showToast('Session reset', 'info');
});

// ─── Render ─────────────────────────────────────────────────────
function renderOrders() {
  if (!state) return;

  const order = state.table.order;
  const allItems = state.table.guests.flatMap(g =>
    g.items.filter(i => i.status !== 'pending').map(i => ({ ...i, guestName: g.name }))
  );

  if (allItems.length === 0 || order.status === 'pending') {
    $('#kitchenEmpty').style.display = 'flex';
    $('#kitchenOrders').style.display = 'none';
    return;
  }

  $('#kitchenEmpty').style.display = 'none';
  $('#kitchenOrders').style.display = 'grid';

  const timeSinceSubmit = order.submittedAt ? timeAgo(order.submittedAt) : '';

  $('#kitchenOrders').innerHTML = `
    <div class="k-order-card status-${order.status}">
      <div class="k-card-header">
        <span class="k-card-id">${order.id}</span>
        <div style="display:flex;align-items:center;gap:var(--space-sm);">
          ${getStatusBadge(order.status)}
          <span class="k-card-time">${timeSinceSubmit}</span>
        </div>
      </div>
      <div class="k-card-body">
        <div class="k-card-table">
          🪑 <strong>Table 1</strong> · ${state.guestCount} guests
        </div>
        ${allItems.map(item => `
          <div class="k-item-row">
            <span class="k-item-name">${item.name}</span>
            <span class="k-item-guest">${item.guestName}</span>
            <span class="k-item-qty">x${item.quantity}</span>
          </div>
        `).join('')}
        ${allItems.some(i => i.specialInstructions) ? `
          <div class="k-card-instructions">
            ${allItems.filter(i => i.specialInstructions).map(i => `<div>📝 ${i.name}: ${i.specialInstructions}</div>`).join('')}
          </div>
        ` : ''}
      </div>
      <div class="k-card-actions">
        ${order.status === 'confirmed' ?
          '<button class="btn btn-primary btn-block" onclick="acceptOrder()">🔥 Start Preparing</button>' : ''}
        ${order.status === 'preparing' ?
          '<button class="btn btn-success btn-block" onclick="markReady()">✅ Mark Ready</button>' : ''}
        ${order.status === 'ready' ?
          '<button class="btn btn-secondary btn-block" onclick="markServed()">🍽️ Mark Served</button>' : ''}
        ${order.status === 'served' ?
          '<div style="text-align:center;width:100%;color:var(--success);font-weight:600;">Order Served ✅</div>' : ''}
      </div>
    </div>
  `;
}

// ─── Actions ────────────────────────────────────────────────────
function acceptOrder() {
  socket.emit('kitchen:accept');
  showToast('Order accepted — preparing now! 🔥', 'success');
}

function markReady() {
  socket.emit('kitchen:ready');
  showToast('Order marked as ready! ✅', 'success');
}

function markServed() {
  socket.emit('kitchen:served');
  showToast('Order served! 🍽️', 'success');
}

// Keep time-ago updated
setInterval(() => {
  if (state) renderOrders();
}, 30000);
