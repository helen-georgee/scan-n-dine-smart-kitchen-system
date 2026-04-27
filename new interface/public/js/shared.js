/* ═══════════════════════════════════════════════════════════════
   ScannDine Shared Utilities
   Socket.io helpers, formatting, toast notifications
   ═══════════════════════════════════════════════════════════════ */

// ─── Socket connection ──────────────────────────────────────────
function initSocket() {
  const socket = io();
  socket.on('connect', () => console.log('[ScannDine] Connected:', socket.id));
  socket.on('disconnect', () => console.log('[ScannDine] Disconnected'));
  return socket;
}

// ─── Formatting ─────────────────────────────────────────────────
function formatPrice(amount) {
  return parseFloat(amount).toFixed(2) + ' EGP';
}

function formatTime(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function timeAgo(isoString) {
  if (!isoString) return '';
  const seconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

// ─── Status helpers ─────────────────────────────────────────────
const STATUS_CONFIG = {
  pending: { label: 'Pending', icon: '⏳', class: 'badge-pending' },
  confirmed: { label: 'Confirmed', icon: '✓', class: 'badge-confirmed' },
  preparing: { label: 'Preparing', icon: '🔥', class: 'badge-preparing' },
  ready: { label: 'Ready', icon: '✅', class: 'badge-ready' },
  served: { label: 'Served', icon: '🍽️', class: 'badge-served' },
  completed: { label: 'Completed', icon: '🎉', class: 'badge-completed' },
  submitted: { label: 'Submitted', icon: '📤', class: 'badge-confirmed' }
};

function getStatusBadge(status) {
  const config = STATUS_CONFIG[status] || { label: status, icon: '?', class: '' };
  return `<span class="badge ${config.class}">${config.icon} ${config.label}</span>`;
}

const ORDER_STEPS = ['confirmed', 'preparing', 'ready', 'served'];

function renderTimeline(currentStatus) {
  const stepIndex = ORDER_STEPS.indexOf(currentStatus);
  return `
    <div class="timeline">
      ${ORDER_STEPS.map((step, i) => {
        let cls = '';
        if (i < stepIndex) cls = 'completed';
        else if (i === stepIndex) cls = 'active';
        const config = STATUS_CONFIG[step];
        return `
          <div class="timeline-step ${cls}">
            ${i < ORDER_STEPS.length - 1 ? '<div class="timeline-line"></div>' : ''}
            <div class="timeline-dot">${i < stepIndex ? '✓' : config.icon}</div>
            <span class="timeline-label">${config.label}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ─── Toast notifications ────────────────────────────────────────
function showToast(message, type = 'info', duration = 3000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ─── Sound ──────────────────────────────────────────────────────
function playNotification() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 800;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
    // Second tone
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.frequency.value = 1000;
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
    osc2.start(ctx.currentTime + 0.15);
    osc2.stop(ctx.currentTime + 0.6);
  } catch (e) {
    // Audio not available
  }
}

// ─── Gentle chime (for customer notifications) ─────────────────
function playGentleChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Note 1: C5 (523Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.frequency.value = 523;
    osc1.type = 'sine';
    gain1.gain.setValueAtTime(0.12, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.3);
    // Note 2: E5 (659Hz) — pleasant ascending
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.frequency.value = 659;
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.12, ctx.currentTime + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc2.start(ctx.currentTime + 0.15);
    osc2.stop(ctx.currentTime + 0.4);
  } catch (e) {
    // Audio not available
  }
}

// ─── DOM helpers ────────────────────────────────────────────────
function $(selector) { return document.querySelector(selector); }
function $$(selector) { return document.querySelectorAll(selector); }

function createElement(tag, className, innerHTML) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (innerHTML) el.innerHTML = innerHTML;
  return el;
}
