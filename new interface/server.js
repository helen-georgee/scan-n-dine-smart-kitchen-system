const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const os = require('os');
const ngrok = require('@ngrok/ngrok');
const { menuItems, categories, TAX_RATE, SERVICE_CHARGE_RATE } = require('./data/menu');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;
let ngrokUrl = null;

// ─── Detect local network IP ────────────────────────────────────────
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  // Priority: 192.168.x.x (WiFi/LAN) → 10.x.x.x (corporate LAN) → fallback
  const priority = [/^192\.168\./, /^10\./];
  for (const pattern of priority) {
    for (const ifaces of Object.values(interfaces)) {
      for (const iface of ifaces) {
        if (iface.family === 'IPv4' && !iface.internal && pattern.test(iface.address)) {
          return iface.address;
        }
      }
    }
  }
  // Fallback: any non-internal, non-virtual IPv4
  for (const ifaces of Object.values(interfaces)) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('172.')) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}
const LOCAL_IP = getLocalIP();

// ─── In-Memory Store ────────────────────────────────────────────────
let store = createFreshSession();
const waiterCooldowns = new Map(); // guestId -> last call timestamp

function createFreshSession() {
  return {
    table: {
      id: 1,
      status: 'available',
      sessionId: uuidv4(),
      guests: [],
      order: {
        id: generateOrderId(),
        status: 'pending',
        submittedAt: null,
        subtotal: 0,
        tax: 0,
        serviceCharge: 0,
        total: 0,
        paymentMode: null
      }
    },
    connectedIPs: new Set(),
    activityFeed: [],
    autopilot: {
      enabled: true,
      kitchenDelay: 5000,
      readyDelay: 15000
    }
  };
}

// ─── Activity Feed ──────────────────────────────────────────────────
function emitActivity(message, icon, target = 'all') {
  const entry = { message, icon, timestamp: new Date().toISOString() };
  store.activityFeed.push(entry);
  if (store.activityFeed.length > 20) store.activityFeed.shift();
  // target: 'all' = landing+customer, 'landing' = landing only
  if (target === 'all') {
    io.to('landing').emit('activity:feed', entry);
    io.to('customer').emit('activity:feed', entry);
  } else {
    io.to(target).emit('activity:feed', entry);
  }
}

function generateOrderId() {
  const now = new Date();
  const dateStr = now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0');
  const seq = String(Math.floor(Math.random() * 999) + 1).padStart(3, '0');
  return `ORD-${dateStr}-1-${seq}`;
}

function recalcOrder() {
  const allItems = store.table.guests.flatMap(g => g.items);
  const subtotal = allItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const tax = subtotal * TAX_RATE;
  const serviceCharge = subtotal * SERVICE_CHARGE_RATE;
  store.table.order.subtotal = Math.round(subtotal * 100) / 100;
  store.table.order.tax = Math.round(tax * 100) / 100;
  store.table.order.serviceCharge = Math.round(serviceCharge * 100) / 100;
  store.table.order.total = Math.round((subtotal + tax + serviceCharge) * 100) / 100;
}

function calcGuestAmount(guest) {
  const subtotal = guest.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const tax = subtotal * TAX_RATE;
  const serviceCharge = subtotal * SERVICE_CHARGE_RATE;
  return Math.round((subtotal + tax + serviceCharge) * 100) / 100;
}

function getFullState() {
  return {
    table: {
      ...store.table,
      guests: store.table.guests.map(g => ({
        ...g,
        amountDue: calcGuestAmount(g)
      }))
    },
    guestCount: store.table.guests.filter(g => g.connected).length,
    autopilot: store.autopilot,
    menu: menuItems,
    categories,
    taxRate: TAX_RATE,
    serviceChargeRate: SERVICE_CHARGE_RATE
  };
}

// ─── Static + Views ─────────────────────────────────────────────────
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(express.json());

// QR code image generation endpoint
app.get('/qr/:type', async (req, res) => {
  const { type } = req.params;
  const baseUrl = ngrokUrl || `http://${LOCAL_IP}:${PORT}`;
  let url;
  if (type === 'customer') {
    url = `${baseUrl}/customer`;
  } else if (type === 'kitchen') {
    url = `${baseUrl}/kitchen`;
  } else if (type === 'cashier') {
    url = `${baseUrl}/cashier`;
  } else {
    return res.status(400).send('Invalid QR type');
  }
  try {
    const qrDataUrl = await QRCode.toDataURL(url, {
      width: 400,
      margin: 2,
      color: { dark: '#1a1a2e', light: '#ffffff' }
    });
    res.json({ qr: qrDataUrl, url });
  } catch (err) {
    res.status(500).json({ error: 'QR generation failed' });
  }
});

// API: menu data
app.get('/api/menu', (req, res) => {
  res.json({ items: menuItems, categories, taxRate: TAX_RATE, serviceChargeRate: SERVICE_CHARGE_RATE });
});

// API: current state
app.get('/api/state', (req, res) => {
  res.json(getFullState());
});

// View routes
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'landing.html')));
app.get('/customer', (req, res) => res.sendFile(path.join(__dirname, 'views', 'customer.html')));
app.get('/kitchen', (req, res) => res.sendFile(path.join(__dirname, 'views', 'kitchen.html')));
app.get('/cashier', (req, res) => res.sendFile(path.join(__dirname, 'views', 'cashier.html')));

// ─── Socket.io ──────────────────────────────────────────────────────
io.on('connection', (socket) => {
  const clientIP = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
  console.log(`[Socket] Connected: ${socket.id} from ${clientIP}`);

  // Identify role
  socket.on('register', ({ role }) => {
    socket.role = role;
    socket.join(role); // 'landing', 'customer', 'kitchen', 'cashier'
    if (role === 'landing' || role === 'kitchen' || role === 'cashier') {
      socket.emit('state:full', getFullState());
    }
  });

  // ── Guest join ──────────────────────────────────────────────
  socket.on('guest:join', ({ name }) => {
    const ip = clientIP;

    // Check if session is in completed/paying state
    if (store.table.status === 'completed') {
      socket.emit('guest:rejected', { reason: 'Session has ended. Please wait for reset.' });
      return;
    }

    // IP-based blocking: check if this IP already has a connected guest
    const existingGuest = store.table.guests.find(g => g.ip === ip && g.connected);
    if (existingGuest) {
      // Reconnect them to their existing session
      existingGuest.socketId = socket.id;
      socket.guestId = existingGuest.id;
      socket.emit('guest:reconnected', {
        guest: existingGuest,
        state: getFullState()
      });
      io.emit('state:full', getFullState());
      return;
    }

    // Check if there's a disconnected guest with same IP (allow rejoin)
    const disconnectedGuest = store.table.guests.find(g => g.ip === ip && !g.connected);
    if (disconnectedGuest) {
      disconnectedGuest.connected = true;
      disconnectedGuest.socketId = socket.id;
      socket.guestId = disconnectedGuest.id;
      store.connectedIPs.add(ip);
      socket.emit('guest:reconnected', {
        guest: disconnectedGuest,
        state: getFullState()
      });
      io.emit('state:full', getFullState());
      return;
    }

    // New guest
    const guestId = store.table.guests.length + 1;
    const guest = {
      id: guestId,
      name: name || `Guest ${guestId}`,
      ip: ip,
      socketId: socket.id,
      connected: true,
      items: [],
      paymentMethod: null,
      amountDue: 0
    };

    store.table.guests.push(guest);
    store.connectedIPs.add(ip);
    store.table.status = 'occupied';
    socket.guestId = guestId;

    socket.emit('guest:accepted', { guest, state: getFullState() });
    io.emit('state:full', getFullState());
    emitActivity(`${guest.name} joined the table`, '✨', 'landing');
    console.log(`[Guest] ${guest.name} joined (IP: ${ip})`);
  });

  // ── Cart operations ─────────────────────────────────────────
  socket.on('item:add', ({ guestId, menuItemId, quantity, specialInstructions }) => {
    const guest = store.table.guests.find(g => g.id === guestId);
    const menuItem = menuItems.find(m => m.id === menuItemId);
    if (!guest || !menuItem) return;

    const existing = guest.items.find(i => i.menuItemId === menuItemId && i.status === 'pending');
    if (existing) {
      existing.quantity += (quantity || 1);
    } else {
      guest.items.push({
        id: uuidv4(),
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: quantity || 1,
        specialInstructions: specialInstructions || '',
        status: 'pending',
        image: menuItem.image
      });
    }
    recalcOrder();
    io.emit('state:full', getFullState());
  });

  socket.on('item:update', ({ guestId, itemId, quantity }) => {
    const guest = store.table.guests.find(g => g.id === guestId);
    if (!guest) return;
    const item = guest.items.find(i => i.id === itemId);
    if (!item || item.status !== 'pending') return;
    if (quantity <= 0) {
      guest.items = guest.items.filter(i => i.id !== itemId);
    } else {
      item.quantity = quantity;
    }
    recalcOrder();
    io.emit('state:full', getFullState());
  });

  socket.on('item:remove', ({ guestId, itemId }) => {
    const guest = store.table.guests.find(g => g.id === guestId);
    if (!guest) return;
    const item = guest.items.find(i => i.id === itemId);
    if (!item || item.status !== 'pending') return;
    guest.items = guest.items.filter(i => i.id !== itemId);
    recalcOrder();
    io.emit('state:full', getFullState());
  });

  // ── Order submission ────────────────────────────────────────
  socket.on('order:submit', () => {
    const hasPending = store.table.guests.some(g => g.items.some(i => i.status === 'pending'));
    if (!hasPending) return;

    // Mark all pending items as submitted
    store.table.guests.forEach(g => {
      g.items.forEach(item => {
        if (item.status === 'pending') {
          item.status = 'submitted';
        }
      });
    });

    store.table.order.status = 'confirmed';
    if (!store.table.order.submittedAt) {
      store.table.order.submittedAt = new Date().toISOString();
    }
    recalcOrder();

    io.emit('state:full', getFullState());
    io.to('kitchen').emit('order:new', getFullState());
    io.to('cashier').emit('order:update', getFullState());
    emitActivity('Order submitted to kitchen', '📤');

    console.log(`[Order] Submitted: ${store.table.order.id}`);

    // Auto-pilot: kitchen automation
    if (store.autopilot.enabled) {
      setTimeout(() => {
        if (store.table.order.status === 'confirmed') {
          store.table.order.status = 'preparing';
          store.table.guests.forEach(g => {
            g.items.forEach(item => {
              if (item.status === 'submitted') item.status = 'preparing';
            });
          });
          io.emit('state:full', getFullState());
          emitActivity('Kitchen started preparing your food', '🔥');
          console.log('[Autopilot] Kitchen started preparing');
        }
      }, store.autopilot.kitchenDelay);

      setTimeout(() => {
        if (store.table.order.status === 'preparing') {
          store.table.order.status = 'ready';
          store.table.guests.forEach(g => {
            g.items.forEach(item => {
              if (item.status === 'preparing') item.status = 'ready';
            });
          });
          io.emit('state:full', getFullState());
          emitActivity('Your food is ready!', '✅');
          console.log('[Autopilot] Order ready');
        }
      }, store.autopilot.kitchenDelay + store.autopilot.readyDelay);
    }
  });

  // ── Kitchen controls ────────────────────────────────────────
  socket.on('kitchen:accept', () => {
    if (store.table.order.status !== 'confirmed') return;
    store.table.order.status = 'preparing';
    store.table.guests.forEach(g => {
      g.items.forEach(item => {
        if (item.status === 'submitted') item.status = 'preparing';
      });
    });
    io.emit('state:full', getFullState());
    emitActivity('Kitchen started preparing your food', '🔥');
  });

  socket.on('kitchen:ready', () => {
    if (store.table.order.status !== 'preparing') return;
    store.table.order.status = 'ready';
    store.table.guests.forEach(g => {
      g.items.forEach(item => {
        if (item.status === 'preparing') item.status = 'ready';
      });
    });
    io.emit('state:full', getFullState());
    emitActivity('Your food is ready!', '✅');
  });

  socket.on('kitchen:served', () => {
    if (store.table.order.status !== 'ready') return;
    store.table.order.status = 'served';
    io.emit('state:full', getFullState());
  });

  // ── Payment ─────────────────────────────────────────────────
  socket.on('payment:mode', ({ mode }) => {
    store.table.order.paymentMode = mode; // 'together' or 'individual'
    store.table.status = 'paying';
    // Calc individual amounts
    store.table.guests.forEach(g => {
      if (mode === 'together') {
        // First guest pays all
        g.amountDue = 0;
      } else {
        g.amountDue = calcGuestAmount(g);
      }
    });
    if (mode === 'together') {
      store.table.guests[0].amountDue = store.table.order.total;
    }
    io.emit('state:full', getFullState());
  });

  socket.on('payment:method', ({ guestId, method }) => {
    const guest = store.table.guests.find(g => g.id === guestId);
    if (!guest) return;
    guest.paymentMethod = method; // 'cash' or 'visa'
    io.emit('state:full', getFullState());

    // Check if all relevant guests have chosen
    const payingGuests = store.table.order.paymentMode === 'together'
      ? [store.table.guests[0]]
      : store.table.guests;
    const allChosen = payingGuests.every(g => g.paymentMethod !== null);

    if (allChosen && store.autopilot.enabled) {
      // Autopilot: auto-confirm after 3s
      setTimeout(() => {
        if (store.table.status === 'paying') {
          finishPayment();
        }
      }, 3000);
    }
  });

  socket.on('payment:confirm', () => {
    finishPayment();
  });

  function finishPayment() {
    store.table.order.status = 'completed';
    store.table.status = 'completed';
    const report = buildPaymentReport();
    io.emit('payment:report', report);
    io.emit('state:full', getFullState());
    emitActivity('Payment confirmed', '💰', 'landing');
    console.log('[Payment] Order completed');

    // Auto-reset after 8 seconds
    setTimeout(() => {
      resetSession();
    }, 8000);
  }

  function buildPaymentReport() {
    const guests = store.table.guests.map(g => ({
      id: g.id,
      name: g.name,
      items: g.items,
      subtotal: g.items.reduce((s, i) => s + i.price * i.quantity, 0),
      amountDue: calcGuestAmount(g),
      paymentMethod: g.paymentMethod
    }));

    const cashTotal = guests.filter(g => g.paymentMethod === 'cash')
      .reduce((s, g) => s + g.amountDue, 0);
    const visaTotal = guests.filter(g => g.paymentMethod === 'visa')
      .reduce((s, g) => s + g.amountDue, 0);

    return {
      orderId: store.table.order.id,
      tableId: store.table.id,
      guests,
      subtotal: store.table.order.subtotal,
      tax: store.table.order.tax,
      serviceCharge: store.table.order.serviceCharge,
      total: store.table.order.total,
      paymentMode: store.table.order.paymentMode,
      cashTotal: Math.round(cashTotal * 100) / 100,
      visaTotal: Math.round(visaTotal * 100) / 100,
      timestamp: new Date().toISOString()
    };
  }

  function resetSession() {
    store = createFreshSession();
    io.emit('session:reset', getFullState());
    console.log('[Session] Reset — ready for new guests');
  }

  // ── Autopilot toggle ────────────────────────────────────────
  socket.on('autopilot:toggle', () => {
    store.autopilot.enabled = !store.autopilot.enabled;
    io.emit('state:full', getFullState());
    console.log(`[Autopilot] ${store.autopilot.enabled ? 'ON' : 'OFF'}`);
  });

  // ── Virtual Guest System ─────────────────────────────────────
  const VIRTUAL_NAMES = [
    'Ali', 'Sara', 'Omar', 'Nour', 'Youssef',
    'Layla', 'Ahmed', 'Reem', 'Khaled', 'Mona',
    'Tarek', 'Dina', 'Hassan', 'Aya', 'Kareem'
  ];

  const VIRTUAL_INSTRUCTIONS = [
    'No onions', 'Extra spicy', 'No garlic', 'Well done',
    'On the side please', 'Extra sauce', 'No cilantro', ''
  ];

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function addVirtualGuest(name) {
    if (store.table.status === 'completed') return null;
    const guestId = store.table.guests.length + 1;
    const guestName = name || pickRandom(VIRTUAL_NAMES.filter(n =>
      !store.table.guests.some(g => g.name === n)
    )) || `Guest ${guestId}`;

    const guest = {
      id: guestId,
      name: guestName,
      ip: `virtual-${guestId}`,
      socketId: null,
      connected: true,
      isVirtual: true,
      items: [],
      paymentMethod: null,
      amountDue: 0
    };
    store.table.guests.push(guest);
    store.table.status = 'occupied';
    emitActivity(`${guestName} joined the table`, '✨', 'landing');
    console.log(`[Virtual] ${guestName} added`);
    return guest;
  }

  function addRandomItemsToGuest(guest, count = null) {
    const available = menuItems.filter(m => m.isAvailable);
    const itemCount = count || Math.floor(Math.random() * 3) + 1; // 1-3 items
    const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, itemCount);
    shuffled.forEach(menuItem => {
      const qty = Math.random() < 0.3 ? 2 : 1;
      const instr = pickRandom(VIRTUAL_INSTRUCTIONS);
      guest.items.push({
        id: uuidv4(),
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: qty,
        specialInstructions: instr,
        status: 'pending',
        image: menuItem.image
      });
    });
    recalcOrder();
  }

  // Add one virtual guest with random items
  socket.on('demo:add_guest', () => {
    const guest = addVirtualGuest();
    if (!guest) return;
    addRandomItemsToGuest(guest);
    io.emit('state:full', getFullState());
  });

  // Full demo: add 2-3 virtual guests, add items, submit order
  socket.on('demo:full_demo', () => {
    if (store.table.status === 'completed') return;

    // Clear any existing virtual guests first for a clean demo
    const count = Math.floor(Math.random() * 2) + 2; // 2 or 3 guests
    const usedNames = [];

    for (let i = 0; i < count; i++) {
      const availableNames = VIRTUAL_NAMES.filter(n =>
        !store.table.guests.some(g => g.name === n) && !usedNames.includes(n)
      );
      const name = pickRandom(availableNames) || `Guest ${store.table.guests.length + 1}`;
      usedNames.push(name);
      const guest = addVirtualGuest(name);
      if (guest) addRandomItemsToGuest(guest);
    }

    // Broadcast state with all guests and items
    io.emit('state:full', getFullState());

    // Auto-submit after a brief pause (feels natural)
    setTimeout(() => {
      const hasPending = store.table.guests.some(g => g.items.some(i => i.status === 'pending'));
      if (!hasPending) return;

      store.table.guests.forEach(g => {
        g.items.forEach(i => {
          if (i.status === 'pending') i.status = 'submitted';
        });
      });
      store.table.order.status = 'confirmed';
      store.table.order.submittedAt = new Date().toISOString();
      emitActivity('Order submitted to kitchen', '📤', 'all');
      io.emit('state:full', getFullState());
      io.to('kitchen').emit('order:new', getFullState());
      console.log('[Virtual] Order submitted');

      // Trigger autopilot if enabled
      if (store.autopilot.enabled) {
        setTimeout(() => {
          if (store.table.order.status !== 'confirmed') return;
          store.table.order.status = 'preparing';
          store.table.guests.forEach(g => g.items.forEach(i => { if (i.status === 'submitted') i.status = 'preparing'; }));
          emitActivity('Kitchen started preparing', '🔥', 'all');
          io.emit('state:full', getFullState());
          console.log('[Autopilot] Kitchen started preparing');

          setTimeout(() => {
            if (store.table.order.status !== 'preparing') return;
            store.table.order.status = 'ready';
            store.table.guests.forEach(g => g.items.forEach(i => { if (i.status === 'preparing') i.status = 'ready'; }));
            emitActivity('Order is ready for serving', '✅', 'all');
            io.emit('state:full', getFullState());
            console.log('[Autopilot] Order ready');
          }, store.autopilot.readyDelay);
        }, store.autopilot.kitchenDelay);
      }
    }, 1500);
  });

  // Remove all virtual guests and reset demo
  socket.on('demo:clear_guests', () => {
    store.table.guests = store.table.guests.filter(g => !g.isVirtual);
    store.table.status = store.table.guests.length > 0 ? 'occupied' : 'available';
    store.table.order = {
      id: generateOrderId(),
      status: 'pending',
      submittedAt: null,
      subtotal: 0, tax: 0, serviceCharge: 0, total: 0, paymentMode: null
    };
    recalcOrder();
    io.emit('state:full', getFullState());
    emitActivity('Demo guests removed', '🧹', 'landing');
    console.log('[Virtual] Demo cleared');
  });

  // ── Manual session reset ────────────────────────────────────
  // ── Call Waiter ─────────────────────────────────────────────
  socket.on('waiter:call', ({ guestId, guestName }) => {
    const now = Date.now();
    const lastCall = waiterCooldowns.get(guestId) || 0;
    if (now - lastCall < 30000) return; // 30s cooldown
    waiterCooldowns.set(guestId, now);
    const data = { guestId, guestName, timestamp: new Date().toISOString() };
    io.to('landing').emit('waiter:called', data);
    io.to('cashier').emit('waiter:called', data);
    emitActivity(`${guestName} is calling the waiter`, '🔔', 'landing');
    console.log(`[Waiter] Called by ${guestName}`);
  });

  socket.on('session:reset', () => {
    resetSession();
  });

  // ── Disconnect ──────────────────────────────────────────────
  socket.on('disconnect', () => {
    const guest = store.table.guests.find(g => g.socketId === socket.id);
    if (guest) {
      guest.connected = false;
      store.connectedIPs.delete(guest.ip);
      io.emit('state:full', getFullState());
      emitActivity(`${guest.name} left the table`, '👋', 'landing');
      console.log(`[Guest] ${guest.name} disconnected`);
    }
  });
});

// ─── Start ──────────────────────────────────────────────────────────
server.listen(PORT, '0.0.0.0', async () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║          🍽️  ScannDine Live Demo Server  🍽️          ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║  Local:   http://localhost:${PORT}                    ║`);
  console.log(`║  Network: http://${LOCAL_IP}:${PORT}                ║`);
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log('║  Views:                                              ║');
  console.log(`║   • Landing:  http://${LOCAL_IP}:${PORT}/             ║`);
  console.log(`║   • Customer: http://${LOCAL_IP}:${PORT}/customer     ║`);
  console.log(`║   • Kitchen:  http://${LOCAL_IP}:${PORT}/kitchen      ║`);
  console.log(`║   • Cashier:  http://${LOCAL_IP}:${PORT}/cashier      ║`);
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log('');

  try {
    const listener = await ngrok.connect({ 
      addr: PORT, 
      authtoken: '3CXBej6UBrbv54LoBXs2sd2BpO1_74A6aoz2oABVDeFSxPA8r'
    });
    ngrokUrl = listener.url();
    console.log(`🚀 ngrok tunnel established: ${ngrokUrl}`);
    console.log('   (QR codes on the landing page will now use this URL)');
  } catch (error) {
    console.error('Failed to start ngrok tunnel:', error.message);
  }
});
