// JS/invoice.js — Order Invoice Page

(function () {
  const params = new URLSearchParams(window.location.search);
  const orderId = parseInt(params.get('order_id'));
  const transactionType = params.get('type') === 'topup' ? 'topup' : 'order';

  // Wait for auth_ui.js to resolve the session, then load
  window.onSessionReady = (function (_prev) {
    return function (session) {
      if (typeof _prev === 'function') _prev(session);
      if (!session.logged_in) {
        window.location.href = 'login.html';
        return;
      }
      if (!orderId) {
        renderError('No order ID specified.');
        return;
      }
      loadInvoice(session);
    };
  })(window.onSessionReady);

  function loadInvoice(session) {
    const isAdmin = session.role === 'admin' || session.role === 'super_admin';
    const headerUrl = isAdmin ? '../features/orders/orders.php?action=all' : '../features/orders/orders.php?action=my_orders';
    const detailUrl = `../features/orders/orders.php?action=detail&order_id=${orderId}&include_meta=1${transactionType === 'topup' ? '&type=topup' : ''}`;

    const headerP = fetch(headerUrl).then(r => r.json());
    const detailP = fetch(detailUrl).then(r => r.json());

    Promise.all([headerP, detailP])
      .then(([orders, detail]) => {
        let order = null;

        if (Array.isArray(orders)) {
          order = orders.find(o => parseInt(o.id) === orderId) || null;
        }

        if (!order && detail && detail.data) {
          order = {
            ...detail.data,
            total_price: detail.data.final_amount ?? detail.data.total_price ?? detail.data.amount ?? 0
          };
        }

        const items = Array.isArray(detail?.items) ? detail.items : [];

        if (!order) {
          renderError('Order not found or you do not have access to this invoice.');
          return;
        }
        if (!items.length) {
          renderError('No items found for this order.');
          return;
        }

        renderInvoice(order, items, session, detail, transactionType);
      })
      .catch(() => renderError('Failed to load invoice. Please try again.'));
  }

  function renderInvoice(order, items, session, detail = null, type = 'order') {
    const wrap = document.getElementById('invoiceWrap');

    const date = new Date(order.created_at).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const statusColors = {
      pending: 'status-pending',
      processing: 'status-processing',
      completed: 'status-completed',
      cancelled: 'status-cancelled',
    };

    const itemsHtml = items.map(item => {
      const title = item.title || item.item_name || (type === 'topup' ? 'Game Credits' : 'Item');
      const fallbackImg = type === 'topup'
        ? getTopupImageSrc(order, item)
        : '../assets/profile.png';
      const imgSrc = item.image_path || item.image_url || fallbackImg;
      const lineTotal = (item.quantity * parseFloat(item.price)).toFixed(2);
      const subtitle = type === 'topup' && order.item_name
        ? `${escHtml(order.item_name)}`
        : `Qty: ${item.quantity} × ₱${parseFloat(item.price).toFixed(2)}`;

      return `
        <div class="invoice-item">
          <img src="${escAttr(imgSrc)}" alt="${escAttr(title)}"
               class="invoice-item-img"
               onerror="this.src='${escAttr(fallbackImg)}'">
          <div class="invoice-item-info">
            <div class="invoice-item-title">${escHtml(title)}</div>
            <div class="invoice-item-qty">${subtitle}</div>
          </div>
          <div class="invoice-item-price">₱${lineTotal}</div>
        </div>`;
    }).join('');

    const totalValue = parseFloat(order.total_price ?? order.final_amount ?? order.amount ?? 0).toFixed(2);
    const metaItems = [
      { label: type === 'topup' ? 'Transaction ID' : 'Order ID', value: `#${order.id}` },
      { label: 'Date', value: date },
      { label: 'Items', value: `${items.length} item${items.length !== 1 ? 's' : ''}` }
    ];

    if (type === 'topup' && order.payment_method) {
      metaItems.push({ label: 'Payment', value: order.payment_method });
    }

    if (type === 'topup' && order.reference_no) {
      metaItems.push({ label: 'Reference', value: order.reference_no });
    }

    const metaHtml = metaItems.map(meta => `
      <div class="invoice-meta-item">
        <span class="invoice-meta-label">${escHtml(meta.label)}</span>
        <span class="invoice-meta-value">${escHtml(meta.value)}</span>
      </div>`).join('');

    wrap.innerHTML = `
      <div class="invoice-banner">
        <div class="invoice-banner-icon"><i class="fa-solid fa-circle-check"></i></div>
        <h1>Thank You, ${escHtml(session.username)}!</h1>
        <p>${type === 'topup' ? 'Your top-up request has been received. Here is your invoice.' : 'Your order has been received. Here is your invoice.'}</p>
      </div>

      <div class="invoice-card">
        <div class="invoice-card-header">
          <span class="invoice-card-title"><i class="fa-solid fa-receipt me-2"></i>${type === 'topup' ? 'Top-up Summary' : 'Order Summary'}</span>
          <span class="order-status ${statusColors[order.status] || ''}">${escHtml(order.status)}</span>
        </div>

        <div class="invoice-meta">${metaHtml}</div>

        <div class="invoice-items">${itemsHtml}</div>

        <div class="invoice-total">
          <span class="invoice-total-label">Total</span>
          <span class="invoice-total-value">₱${totalValue}</span>
        </div>
      </div>

      <div class="invoice-actions">
        <a href="orders.html" class="btn btn-outline-light px-4"><i class="fa-solid fa-box-open me-2"></i>${session.role === 'admin' || session.role === 'super_admin' ? 'All Orders' : 'My Orders'}</a>
        <a href="index.html" class="btn btn-invoice-continue px-4"><i class="fa-solid fa-cart-shopping me-2"></i>Continue Shopping</a>
      </div>`;

    document.title = `Invoice #${order.id} - Game Center`;
  }

  function getTopupImageSrc(order, item) {
    const gameName = String(order.game_name || item.game_name || '').toLowerCase();
    const itemName = String(order.item_name || item.item_name || '').toLowerCase();

    if (gameName.includes('codm') || itemName.includes('codm')) {
      return '../assets/img/CODM CP.png';
    }
    if (gameName.includes('mlbb') || itemName.includes('mlbb')) {
      return '../assets/img/diamond-ml-png-15.png';
    }
    if (gameName.includes('genshin') || itemName.includes('genshin')) {
      return '../assets/img/genshin.webp';
    }
    if (gameName.includes('valorant') || itemName.includes('valorant')) {
      return '../assets/img/valo vp.webp';
    }
    if (gameName.includes('roblox') || itemName.includes('roblox')) {
      return '../assets/img/ROBUX.png';
    }

    return '../assets/img/CODM CP.png';
  }

  function renderError(msg) {
    document.getElementById('invoiceWrap').innerHTML = `
      <div class="invoice-error">
        <p class="mb-3"><i class="fa-solid fa-triangle-exclamation me-2"></i>${escHtml(msg)}</p>
        <a href="orders.html" class="btn btn-outline-light btn-sm">← Back to Orders</a>
      </div>`;
  }

  function escHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function escAttr(s) { return String(s ?? '').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
})();
