/* ═══════════════════════════════════════════════════════════════
   Cashier View Logic
   Order management, payment confirmation, reports
   ═══════════════════════════════════════════════════════════════ */

const socket = initSocket();
let state = null;

// ─── Init ───────────────────────────────────────────────────────
socket.on('connect', () => {
  socket.emit('register', { role: 'cashier' });
});

socket.on('state:full', (newState) => {
  state = newState;
  renderOrderPanel();
  renderPaymentPanel();
});

socket.on('payment:report', (report) => {
  showPaymentReport(report);
});

socket.on('session:reset', (newState) => {
  state = newState;
  renderOrderPanel();
  renderPaymentPanel();
  showToast('Session reset — ready for new guests', 'info');
});

socket.on('waiter:called', (data) => {
  playNotification();
  showToast(`🔔 ${data.guestName} is calling the waiter! — Table 1`, 'warning', 5000);
});

// ─── Order Panel ────────────────────────────────────────────────
function renderOrderPanel() {
  if (!state) return;
  const body = $('#orderPanelBody');
  const badge = $('#orderBadge');
  const order = state.table.order;
  const guests = state.table.guests;

  badge.innerHTML = getStatusBadge(order.status);

  if (guests.length === 0) {
    body.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📋</div>
        <div class="empty-text">No active order</div>
      </div>`;
    return;
  }

  let html = `
    <div style="display:flex;gap:var(--space-md);margin-bottom:var(--space-lg);">
      <div class="card" style="flex:1;text-align:center;padding:var(--space-md);">
        <div style="font-size:0.65rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.1em;">Table</div>
        <div style="font-family:var(--font-display);font-size:1.3rem;font-weight:800;color:var(--accent);">1</div>
      </div>
      <div class="card" style="flex:1;text-align:center;padding:var(--space-md);">
        <div style="font-size:0.65rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.1em;">Guests</div>
        <div style="font-family:var(--font-display);font-size:1.3rem;font-weight:800;">${state.guestCount}</div>
      </div>
      <div class="card" style="flex:1;text-align:center;padding:var(--space-md);">
        <div style="font-size:0.65rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.1em;">Order</div>
        <div style="font-family:var(--font-display);font-size:0.75rem;font-weight:600;color:var(--text-secondary);margin-top:4px;">${order.id}</div>
      </div>
    </div>
  `;

  if (order.status !== 'pending') {
    html += renderTimeline(order.status);
  }

  // Guest breakdown
  guests.forEach(guest => {
    const items = guest.items;
    if (items.length === 0) return;

    const guestSubtotal = items.reduce((s, i) => s + (i.price * i.quantity), 0);

    html += `
      <div class="c-guest-card">
        <div class="c-guest-header">
          <span class="c-guest-name">${guest.name}</span>
          <div class="c-guest-status">
            ${guest.connected ? '<span style="color:var(--success);font-size:0.7rem;">● Online</span>' : '<span style="color:var(--text-muted);font-size:0.7rem;">● Offline</span>'}
            ${guest.paymentMethod ? `
              <span class="badge ${guest.paymentMethod === 'cash' ? 'badge-ready' : 'badge-confirmed'}" style="font-size:0.6rem;">
                ${guest.paymentMethod === 'cash' ? '💵' : '💳'} ${guest.paymentMethod}
              </span>
            ` : ''}
          </div>
        </div>
        <div class="c-guest-items">
          ${items.map(i => `${i.name} x${i.quantity} — ${formatPrice(i.price * i.quantity)}`).join('<br>')}
        </div>
        <div class="c-guest-total">
          <span>Subtotal</span>
          <span>${formatPrice(guestSubtotal)}</span>
        </div>
      </div>
    `;
  });

  body.innerHTML = html;
}

// ─── Payment Panel ──────────────────────────────────────────────
function renderPaymentPanel() {
  if (!state) return;
  const body = $('#paymentPanelBody');
  const order = state.table.order;
  const guests = state.table.guests;

  if (order.total === 0) {
    body.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">💳</div>
        <div class="empty-text">Waiting for order</div>
      </div>`;
    return;
  }

  const cashGuests = guests.filter(g => g.paymentMethod === 'cash');
  const visaGuests = guests.filter(g => g.paymentMethod === 'visa');
  const cashTotal = cashGuests.reduce((s, g) => s + (g.amountDue || 0), 0);
  const visaTotal = visaGuests.reduce((s, g) => s + (g.amountDue || 0), 0);
  const allChosen = order.paymentMode === 'together'
    ? guests[0]?.paymentMethod !== null
    : guests.every(g => g.paymentMethod !== null);

  let html = '';

  // Payment mode
  if (order.paymentMode) {
    html += `<div class="c-mode-badge">
      ${order.paymentMode === 'together' ? '👥 Pay Together' : '🧑 Pay Individually'}
    </div>`;
  }

  // Summary
  html += `
    <div class="c-summary">
      <div class="c-summary-row"><span>Subtotal</span><span>${formatPrice(order.subtotal)}</span></div>
      <div class="c-summary-row"><span>Tax (14%)</span><span>${formatPrice(order.tax)}</span></div>
      <div class="c-summary-row"><span>Service (12%)</span><span>${formatPrice(order.serviceCharge)}</span></div>
      <div class="c-summary-row total"><span>Total</span><span>${formatPrice(order.total)}</span></div>
    </div>
  `;

  // Payment split
  if (cashTotal > 0 || visaTotal > 0) {
    html += `
      <div class="c-payment-split">
        <div class="c-pay-card cash">
          <div class="c-pay-label">💵 Cash</div>
          <div class="c-pay-amount">${formatPrice(cashTotal)}</div>
        </div>
        <div class="c-pay-card visa">
          <div class="c-pay-label">💳 Visa</div>
          <div class="c-pay-amount">${formatPrice(visaTotal)}</div>
        </div>
      </div>
    `;
  }

  // Confirm button
  if (state.table.status === 'paying' && allChosen && order.status !== 'completed') {
    html += `
      <div class="c-confirm-area">
        <button class="btn btn-primary btn-lg btn-block" onclick="confirmPayment()">
          ✅ Confirm Payment
        </button>
      </div>
    `;
  } else if (!order.paymentMode && order.status !== 'pending') {
    html += `
      <div style="text-align:center;margin-top:var(--space-xl);color:var(--text-muted);font-size:0.85rem;">
        Waiting for guests to select payment mode...
      </div>
    `;
  } else if (order.paymentMode && !allChosen) {
    html += `
      <div style="text-align:center;margin-top:var(--space-xl);color:var(--text-muted);font-size:0.85rem;">
        Waiting for guests to choose payment method...
      </div>
    `;
  } else if (order.status === 'completed') {
    html += `
      <div style="text-align:center;margin-top:var(--space-xl);">
        <div style="font-size:2rem;margin-bottom:var(--space-sm);">🎉</div>
        <div style="font-family:var(--font-display);font-weight:700;color:var(--success);">Payment Confirmed!</div>
        <div style="color:var(--text-muted);font-size:0.8rem;margin-top:var(--space-sm);">Session will reset shortly...</div>
      </div>
    `;
  }

  body.innerHTML = html;
}

// ─── Actions ────────────────────────────────────────────────────
function confirmPayment() {
  socket.emit('payment:confirm');
  showToast('Payment confirmed! ✅', 'success');
}

function resetSession() {
  if (confirm('Reset the current session? This will disconnect all guests.')) {
    socket.emit('session:reset');
  }
}

// ─── Payment Report ─────────────────────────────────────────────
function showPaymentReport(report) {
  const modal = $('#reportModal');
  const content = $('#reportContent');

  content.innerHTML = `
    <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:var(--space-lg);">
      ${report.orderId} · ${formatTime(report.timestamp)}
    </div>

    ${report.guests.map(g => `
      <div class="report-guest">
        <div class="report-guest-name">
          <span>${g.name}</span>
          ${g.paymentMethod ? `<span class="badge ${g.paymentMethod === 'cash' ? 'badge-ready' : 'badge-confirmed'}">${g.paymentMethod === 'cash' ? '💵 Cash' : '💳 Visa'}</span>` : ''}
        </div>
        <div class="report-guest-items">
          ${g.items.map(i => `${i.name} x${i.quantity} — ${formatPrice(i.price * i.quantity)}`).join('<br>')}
        </div>
        <div class="report-guest-total">
          <span>Total</span>
          <span>${formatPrice(g.amountDue)}</span>
        </div>
      </div>
    `).join('')}

    <div class="report-divider"></div>

    <div>
      <div class="c-summary-row"><span>Subtotal</span><span>${formatPrice(report.subtotal)}</span></div>
      <div class="c-summary-row"><span>Tax (14%)</span><span>${formatPrice(report.tax)}</span></div>
      <div class="c-summary-row"><span>Service (12%)</span><span>${formatPrice(report.serviceCharge)}</span></div>
      <div class="c-summary-row total"><span>Grand Total</span><span>${formatPrice(report.total)}</span></div>
    </div>

    <div class="report-payment-split">
      <div class="report-payment-card cash">
        <div class="rp-label">💵 Cash</div>
        <div class="rp-amount">${formatPrice(report.cashTotal)}</div>
      </div>
      <div class="report-payment-card visa">
        <div class="rp-label">💳 Visa</div>
        <div class="rp-amount">${formatPrice(report.visaTotal)}</div>
      </div>
    </div>
  `;

  modal.style.display = 'flex';
  playNotification();
}

function closeReport() {
  $('#reportModal').style.display = 'none';
}
