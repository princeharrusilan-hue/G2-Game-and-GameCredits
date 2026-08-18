// JS/orders.js — Orders page
// Updated to use features/ paths

let currentOrderId = null;
let isAdminView    = false;
let allOrders = [];

const PRESET_AVATARS_MAP = {
  jett: 'assets/img/Default.McJett.jpg',
  neon: 'assets/img/Default.McNeon.jpg',
  tejo: 'assets/img/Default.McTejo.jpg',
  omen: 'assets/img/Default.McOmen.jpg',
  dogGhost: 'assets/img/Default.Dhost.jpg',
  dogJackal: 'assets/img/Default.Dockal.jpg',
  dogArmy: 'assets/img/Default.DogArmy.jpg',
  catGranger: 'assets/img/Default.Cranger.jpg',
  catAlucard: 'assets/img/Default.Calucard.jpg',
  catGusion: 'assets/img/Default.Casion.jpg'
};

function resolveOrderAvatarUrl(avatarPath) {
  if (!avatarPath) return null;
  if (avatarPath.startsWith('preset:')) {
    const id = avatarPath.slice(7);
    const img = PRESET_AVATARS_MAP[id];
    return img ? `../${img}` : null;
  }
  if (avatarPath.startsWith('http://') || avatarPath.startsWith('https://') || avatarPath.startsWith('/')) {
    return avatarPath;
  }
  if (avatarPath.startsWith('../') || avatarPath.startsWith('./')) {
    return avatarPath;
  }
  return `../${avatarPath}`;
}

fetch('../features/auth/session_status.php')
  .then(r => r.json())
  .then(s => {
    if (!s.logged_in) { window.location.href = 'login.html'; return; }
    isAdminView = s.role === 'admin' || s.role === 'super_admin';
    if (isAdminView) {
      document.getElementById('ordersHeading').textContent = 'All Orders';
      document.getElementById('adminStatusFooter').style.display = '';
    }
    loadOrders(isAdminView);
  });

function setupOrderSearch() {
  const searchBox = document.getElementById('ordersSearchBox');
  const searchInput = document.getElementById('ordersSearchInput');
  if (!searchBox || !searchInput) return;

  searchBox.style.display = '';
  searchInput.addEventListener('input', () => filterOrders(searchInput.value));
}

function filterOrders(query) {
  const normalized = query.trim().toLowerCase();
  const container = document.getElementById('ordersContainer');
  if (!allOrders.length) return;

  const filtered = !normalized
    ? allOrders
    : allOrders.filter(order => {
        const haystack = [
          order.id,
          order.username,
          order.email,
          order.status,
          order.payment_method,
          order.item_count,
          order.game_titles,
          order.total_price,
          order.final_amount,
          order.transaction_type
        ].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(normalized);
      });

  renderOrders(filtered, isAdminView);
}

function loadOrders(asAdmin) {
  const url = asAdmin
    ? '../features/orders/orders.php?action=all'
    : '../features/orders/orders.php?action=my_orders';

  fetch(url)
    .then(r => r.json())
    .then(data => {
      allOrders = Array.isArray(data) ? data : [];
      renderOrders(allOrders, asAdmin);
      setupOrderSearch();
    })
    .catch(() => {
      document.getElementById('ordersContainer').innerHTML =
        `<div class="alert alert-danger">Failed to load orders.</div>`;
    });
}

function getOrderTotal(order) {
  const value = order?.final_amount ?? order?.total_price ?? order?.amount ?? order?.price ?? 0;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function renderOrders(orders, asAdmin) {
  const container = document.getElementById('ordersContainer');
  if (!orders || !orders.length) {
    container.innerHTML = `
      <div class="empty-state text-center py-5">
        <div class="empty-icon"></div>
        <h4 class="text-white" style="font-family:'Rajdhani',sans-serif;">No orders yet</h4>
        <p class="text-white-50" style="font-size:.9rem;">${asAdmin ? 'No orders placed yet.' : 'Place your first order!'}</p>
        ${!asAdmin ? '<a href="index.html" class="btn btn-primary px-4 mt-3">Browse Games</a>' : ''}
      </div>`;
    return;
  }

  const statusColors = {
    pending:    'status-pending',
    processing: 'status-processing',
    completed:  'status-completed',
    cancelled:  'status-cancelled'
  };

  let html = `<div class="orders-table-wrap orders-table-enhanced"><table class="orders-table orders-data-table">
    <thead><tr>
      <th>#</th>
      ${asAdmin ? '<th>Customer</th>' : ''}
      <th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Action</th>
    </tr></thead><tbody>`;

  orders.forEach(o => {
    const date = new Date(o.created_at).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
    const transactionType = o.transaction_type || 'order';

    let customerCellHtml = '';
    if (asAdmin) {
      const avatarUrl = resolveOrderAvatarUrl(o.avatar_path);
      const initials = escHtml((o.username||'?').slice(0,2).toUpperCase());
      const avatarInner = avatarUrl
        ? `<img src="${escAttr(avatarUrl)}" class="user-mini-avatar" alt="${initials}" onerror="this.parentElement.innerHTML='<span class=\\'user-mini-initials\\'>${initials}</span>'">`
        : `<span class="user-mini-initials">${initials}</span>`;
      customerCellHtml = `<td class="customer-cell">
        <div class="user-cell">
          <div class="user-mini-avatar-wrap">${avatarInner}</div>
          <div><div class="fw-bold">${escHtml(o.username)}</div><small>${escHtml(o.email)}</small></div>
        </div>
      </td>`;
    }

    html += `<tr class="order-row">
      <td class="order-id-cell">#${o.id}</td>
      ${customerCellHtml}
      <td class="date-cell">${date}</td>
      <td class="items-cell">
        <div class="item-count-badge">${o.item_count}</div>
        ${o.game_titles ? `<div class="order-item-summary" title="${escAttr(o.game_titles)}">${escHtml(o.game_titles)}</div>` : ''}
      </td>
      <td class="total-cell">₱${getOrderTotal(o).toFixed(2)}</td>
      <td class="payment-cell">${escHtml((o.payment_method || 'wallet') === 'wallet' ? 'G2 Wallet' : o.payment_method)}</td>
      <td class="status-cell"><span class="order-status ${statusColors[o.status] || ''}">${o.status}</span></td>
      <td class="action-cell">
        <div class="d-flex gap-2 flex-wrap">
          <button class="btn-order-detail" onclick="viewOrderDetail(${o.id}, '${o.status}', '${transactionType}')">Details</button>
          <a class="btn-order-detail" href="invoice.html?order_id=${o.id}${transactionType === 'topup' ? '&type=topup' : ''}" target="_blank" rel="noopener noreferrer">Invoice</a>
        </div>
      </td>
    </tr>`;
  });

  html += '</tbody></table></div>';
  container.innerHTML = html;
}

function viewOrderDetail(orderId, currentStatus, transactionType = 'order') {
  currentOrderId = orderId;
  const body = document.getElementById('orderDetailBody');
  body.innerHTML = '<div class="text-center py-3"><div class="spinner-border text-light"></div></div>';
  const sel = document.getElementById('statusSelect');
  if (sel) sel.value = currentStatus;
  new bootstrap.Modal(document.getElementById('orderDetailModal')).show();

  const url = transactionType === 'topup'
    ? `../features/orders/orders.php?action=detail&order_id=${orderId}&type=topup`
    : `../features/orders/orders.php?action=detail&order_id=${orderId}`;

  fetch(url)
    .then(r => r.json())
    .then(data => {
      // Handle both old format (array) and new format (object with items)
      const items = Array.isArray(data) ? data : (data.items || []);
      
      if (!items.length) { body.innerHTML = '<p class="text-white-50">No items found.</p>'; return; }
      let html = `<div class="order-items-list">`;
      items.forEach(item => {
        const imgSrc = item.image_path || item.image_url || '../assets/profile.png';
        html += `
          <div class="order-detail-item">
            <img src="${escAttr(imgSrc)}" alt="${escAttr(item.title || item.item_name)}" class="order-item-img"
                 onerror="this.src='../assets/profile.png'">
            <div class="order-item-info">
              <div class="text-white fw-bold">${escHtml(item.title || item.item_name)}</div>
              <div class="text-white-50">Qty: ${item.quantity} × ₱${parseFloat(item.price).toFixed(2)}</div>
            </div>
            <div class="text-white fw-bold">₱${(item.quantity * item.price).toFixed(2)}</div>
          </div>`;
      });
      body.innerHTML = html + '</div>';
      
      // Store type for status update
      document.getElementById('orderDetailModal').dataset.transactionType = transactionType;
    });
}

function updateOrderStatus() {
  if (!currentOrderId) return;
  const status = document.getElementById('statusSelect').value;
  const modal = document.getElementById('orderDetailModal');
  const transactionType = modal.dataset.transactionType || 'order';
  
  const fd = new FormData();
  fd.append('action', 'update_status');
  fd.append('order_id', currentOrderId);
  fd.append('status', status);
  fd.append('type', transactionType);
  
  fetch('../features/orders/orders.php', { method: 'POST', body: fd })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        bootstrap.Modal.getInstance(document.getElementById('orderDetailModal')).hide();
        loadOrders(isAdminView);
      }
    });
}

function escHtml(s) { return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s) { return String(s??'').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }