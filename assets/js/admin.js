// JS/admin.js — Admin dashboard
// Updated to use features/ paths

let currentOrderId = null;
let pendingDeleteUserId = null;

function resolveAvatarPath(avatarPath) {
  if (!avatarPath) return null;
  if (avatarPath.startsWith('preset:')) {
    const presets = {
      mantis: '../assets/img/mantis.jpg',
      reaper: '../assets/img/reaper.jpg',
      panda: '../assets/img/panda.jpg',
      robot: '../assets/img/robot.jpg',
      skull: '../assets/img/skull.jpg',
      toxic: '../assets/img/toxic.jpg',
      alligator: '../assets/img/alligator.webp'
    };
    return presets[avatarPath.slice(7)] || null;
  }
  return avatarPath.startsWith('../') ? avatarPath : '../' + avatarPath;
}

fetch('../features/auth/session_status.php', { credentials: 'include' })
  .then(r => r.json())
  .then(s => {
    if (!s.logged_in || !['admin', 'super_admin'].includes(s.role)) {
      window.location.href = 'login.html';
      return;
    }
    window.currentUserRole = s.role;
    loadStats();
    loadAdminOrders();
  });

function loadStats() {
  Promise.all([
    fetch('../features/games/get_games.php', { credentials: 'include' }).then(r => r.json()),
    fetch('../features/admin/users.php?action=list', { credentials: 'include' }).then(r => r.json()),
    fetch('../features/orders/orders.php?action=all', { credentials: 'include' }).then(r => r.json()),
  ]).then(([games, users, orders]) => {
    document.getElementById('statGames').textContent  = Array.isArray(games)  ? games.length  : '—';
    document.getElementById('statUsers').textContent  = Array.isArray(users)  ? users.length  : '—';
    document.getElementById('statOrders').textContent = Array.isArray(orders) ? orders.length : '—';
    const revenue = Array.isArray(orders)
      ? orders.reduce((sum, o) => sum + parseFloat(o.total_price || 0), 0) : 0;
    document.getElementById('statRevenue').textContent = '₱' + revenue.toFixed(2);

    // Render chart using the same orders data — no extra API call
    if (Array.isArray(orders)) renderRevenueChart(orders);

  }).catch(err => {
    console.error('Stats error:', err);
    document.getElementById('statGames').textContent = 'Error';
    document.getElementById('statUsers').textContent = 'Error';
    document.getElementById('statOrders').textContent = 'Error';
    document.getElementById('statRevenue').textContent = 'Error';
  });
}

function showTab(tab) {
  ['orders', 'topups', 'users'].forEach(t => {
    document.getElementById('tab-' + t).style.display = t === tab ? '' : 'none';
  });
  document.querySelectorAll('#adminTabs .nav-link').forEach((btn, i) => {
    btn.classList.toggle('active', ['orders','topups','users'][i] === tab);
  });
  if (tab === 'users') loadAdminUsers();
  if (tab === 'topups') loadTopups();
}

function initializeAdminView() {
  const params = new URLSearchParams(window.location.search);
  const requestedView = (params.get('view') || '').toLowerCase();
  if (requestedView === 'top-ups' || requestedView === 'topups') {
    showTab('topups');
  } else {
    showTab('orders');
  }
}

initializeAdminView();

function loadAdminOrders() {
  fetch('../features/orders/orders.php?action=all', { credentials: 'include' })
    .then(r => r.json())
    .then(renderAdminOrders)
    .catch(() => {
      document.getElementById('adminOrdersContainer').innerHTML =
        '<p class="text-white-50">Failed to load orders.</p>';
    });
}

function renderAdminOrders(orders) {
  const c = document.getElementById('adminOrdersContainer');
  if (!orders.length) { c.innerHTML = '<p class="text-white-50">No orders yet.</p>'; return; }

  const statusColors = { pending:'status-pending', processing:'status-processing', completed:'status-completed', cancelled:'status-cancelled' };
  let html = `<div class="orders-table-wrap orders-table-enhanced"><table class="orders-table orders-data-table">
    <thead><tr><th>#</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Reference</th><th>Receipt</th><th>Status</th><th>Action</th></tr></thead><tbody>`;
  orders.forEach(o => {
    const date = new Date(o.created_at).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
    const avatarSrc     = resolveAvatarPath(o.avatar_path);
    const avatarHtml    = avatarSrc ? `<img src="${escAttr(avatarSrc)}" class="user-mini-avatar" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : '';
    const initialsHtml  = `<span class="user-mini-initials" ${avatarSrc ? 'style="display:none"' : ''}>${escHtml((o.username||'?').slice(0,2).toUpperCase())}</span>`;
    html += `<tr class="order-row">
      <td class="order-id-cell">#${o.id}</td>
      <td class="customer-cell">
        <div class="user-cell">
          <div class="user-mini-avatar-wrap">${avatarHtml}${initialsHtml}</div>
          <div><div class="fw-bold">${escHtml(o.username)}</div><small>${escHtml(o.email)}</small></div>
        </div>
      </td>
      <td class="date-cell">${date}</td>
      <td class="items-cell">
        <div class="item-count-badge">${o.item_count}</div>
        ${o.game_titles ? `<div class="order-item-summary" title="${escAttr(o.game_titles)}">${escHtml(o.game_titles)}</div>` : ''}
      </td>
      <td class="total-cell">₱${parseFloat(o.total_price).toFixed(2)}</td>
      <td class="payment-cell text-capitalize">${escHtml(o.payment_method || 'wallet')}</td>
      <td class="reference-cell" title="${escAttr(o.reference_no || '')}">${o.reference_no ? `<code class="ref-code">${escHtml(o.reference_no.substring(0, 18))}${o.reference_no.length > 18 ? '...' : ''}</code>` : '<span class="text-white-50">-</span>'}</td>
      <td class="receipt-cell">${o.receipt_path ? `<button class="btn-receipt-view" onclick="viewReceiptModal('../${escAttr(o.receipt_path)}')">View</button>` : '<span class="text-white-50">-</span>'}</td>
      <td class="status-cell"><span class="order-status ${statusColors[o.status]||''}">${o.status}</span></td>
      <td class="action-cell">
        <div class="d-flex gap-2 flex-wrap">
          <button class="btn-order-detail" onclick="viewOrderDetail(${o.id},'${o.status}')">Details</button>
        </div>
      </td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  c.innerHTML = html;
}

function loadTopups() {
  const status = document.getElementById('topupFilterStatus')?.value || '';
  const user = document.getElementById('topupFilterUser')?.value || '';
  const params = new URLSearchParams({ action: 'get_all' });
  if (status) params.set('status', status);
  if (user) params.set('user', user);

  fetch('../features/admin/topup_transactions.php?' + params.toString(), { credentials: 'include' })
    .then(r => r.json())
    .then(renderTopups)
    .catch(() => {
      document.getElementById('adminTopupsContainer').innerHTML =
        '<p class="text-white-50">Failed to load top-up requests.</p>';
    });
}

function renderTopups(transactions) {
  const c = document.getElementById('adminTopupsContainer');
  if (!Array.isArray(transactions) || !transactions.length) {
    c.innerHTML = '<p class="text-white-50">No top-up transactions yet.</p>';
    return;
  }

  const statusColors = { pending:'status-pending', completed:'status-completed', rejected:'status-cancelled', verified:'status-processing' };
  let html = `<div class="orders-table-wrap topups-table-enhanced"><table class="orders-table topups-data-table">
    <thead><tr><th>ID</th><th>User</th><th>Amount</th><th>Method</th><th>Reference</th><th>Receipt</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>`;

  transactions.forEach(tx => {
    const date = new Date(tx.created_at).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
    const receiptHtml = tx.receipt_path
      ? `<button class="btn-receipt-view" onclick="viewReceiptModal('../${escAttr(tx.receipt_path)}')">View</button>`
      : '<span class="text-muted">-</span>';
    html += `<tr class="topup-row">
      <td class="topup-id-cell">#${tx.id}</td>
      <td class="topup-user-cell"><div class="user-name-text">${escHtml(tx.username || 'Unknown')}</div></td>
      <td class="topup-amount-cell">₱${parseFloat(tx.amount || 0).toFixed(2)}</td>
      <td class="topup-method-cell">${escHtml(tx.payment_method || '-')}</td>
      <td class="topup-ref-cell" title="${escAttr(tx.reference_no || '')}">` + (tx.reference_no ? `<code class="ref-code">${escHtml(tx.reference_no.substring(0, 12))}${tx.reference_no.length > 12 ? '...' : ''}</code>` : '<span class="text-muted">-</span>') + `</td>
      <td class="topup-receipt-cell">${receiptHtml}</td>
      <td class="topup-status-cell"><span class="order-status ${statusColors[tx.status] || ''}">${escHtml(tx.status || 'pending')}</span></td>
      <td class="topup-date-cell">${date}</td>
      <td class="topup-action-cell">
        <div class="d-flex gap-2 flex-wrap">
          ${tx.status === 'pending' ? `<button class="btn-topup-approve" onclick="handleTopupAction('approve', ${tx.id})">Approve</button><button class="btn-topup-reject" onclick="handleTopupAction('reject', ${tx.id})">Reject</button>` : '<span class="action-badge completed">—</span>'}
        </div>
      </td>
    </tr>`;
  });

  html += '</tbody></table></div>';
  c.innerHTML = html;
}

function handleTopupAction(action, id) {
  const fd = new FormData();
  fd.append('action', action);
  fd.append('id', id);
  fetch('../features/admin/topup_transactions.php', { method: 'POST', body: fd, credentials: 'include' })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        loadTopups();
        loadStats();
      } else {
        alert(d.error || 'Unable to process top-up');
      }
    })
    .catch(() => alert('Unable to process top-up'));
}

function loadAdminUsers() {
  fetch('../features/admin/users.php?action=list', { credentials: 'include' })
    .then(r => r.json())
    .then(renderAdminUsers)
    .catch(() => {
      document.getElementById('adminUsersContainer').innerHTML =
        '<p class="text-white-50">Failed to load users.</p>';
    });
}

function renderAdminUsers(users) {
  const c = document.getElementById('adminUsersContainer');
  if (!users.length) { c.innerHTML = '<p class="text-white-50">No users yet.</p>'; return; }

  let html = `<div class="orders-table-wrap users-table-wrap"><table class="users-table">
    <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead><tbody>`;

  users.forEach(u => {
    const date = new Date(u.created_at).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
    const avatarSrc    = resolveAvatarPath(u.avatar_path);
    const avatarHtml   = avatarSrc ? `<img src="${escAttr(avatarSrc)}" class="user-mini-avatar" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : '';
    const initialsHtml = `<span class="user-mini-initials" ${avatarSrc ? 'style="display:none"' : ''}>${escHtml((u.username||'?').slice(0,2).toUpperCase())}</span>`;
    const roleBadge = u.role === 'super_admin'
      ? `<span class="role-badge role-admin"><i class="fa-solid fa-shield-halved me-2"></i>Super Admin</span>`
      : u.role === 'admin'
        ? `<span class="role-badge role-admin"><i class="fa-solid fa-screwdriver-wrench me-2"></i>Admin</span>`
        : `<span class="role-badge role-user"><i class="fa-solid fa-gamepad me-2"></i>User</span>`;

    const canEditRole = window.currentUserRole === 'super_admin' || u.role !== 'super_admin';
    const roleControlHtml = canEditRole
      ? `<div class="role-select-cell" onclick="event.stopPropagation()">
          ${roleBadge}
          <select class="form-select-sm" onchange="updateRole(${u.id}, this.value)">
            <option value="user"  ${u.role==='user'  ?'selected':''}>User</option>
            <option value="admin" ${u.role==='admin' ?'selected':''}>Admin</option>
            ${window.currentUserRole === 'super_admin' ? `<option value="super_admin" ${u.role==='super_admin' ?'selected':''}>Super Admin</option>` : ''}
          </select>
        </div>`
      : `<div class="role-select-cell" onclick="event.stopPropagation()">
          ${roleBadge}
          <span class="text-white-50 ms-2" style="font-size:.72rem">Protected</span>
        </div>`;

    html += `<tr class="user-row-clickable" onclick="goToUserProfile(${u.id})" style="cursor:pointer">
      <td>
        <div class="user-cell">
          <div class="user-mini-avatar-wrap">${avatarHtml}${initialsHtml}</div>
          <div><div class="text-white fw-bold">${escHtml(u.username)}</div><small class="text-white-50">ID #${u.id}</small></div>
        </div>
      </td>
      <td class="text-white-50">${escHtml(u.email)}</td>
      <td>
        ${roleControlHtml}
      </td>
      <td class="text-white-50">${date}</td>
      <td onclick="event.stopPropagation()">
        <div class="user-actions-cell">
          <button class="btn btn-sm btn-user-action" onclick="goToUserProfile(${u.id})">View Profile</button>
          <button class="btn btn-sm btn-user-action btn-user-delete" onclick="deleteUser(${u.id})">Delete</button>
        </div>
      </td>
    </tr>`;
  });

  html += '</tbody></table></div>';
  c.innerHTML = html;
  injectRowHoverStyle();
}

function injectRowHoverStyle() {
  if (document.getElementById('userRowHoverStyle')) return;
  const style = document.createElement('style');
  style.id = 'userRowHoverStyle';
  style.textContent = `.user-row-clickable:hover td { background: rgba(0,200,83,0.12) !important; }`;
  document.head.appendChild(style);
}

function goToUserProfile(userId) {
  window.location.href = `../HTML/admin_user_profile.html?id=${userId}`;
}

function updateRole(userId, role) {
  const fd = new FormData();
  fd.append('action', 'update_role');
  fd.append('user_id', userId);
  fd.append('role', role);
  fetch('../features/admin/users.php', { method: 'POST', body: fd, credentials: 'include' })
    .then(r => r.json())
    .then(d => {
      if (!d.success) {
        showAdminNotice(d.error || 'Failed to update role.', 'error');
      } else {
        showAdminNotice('Role updated successfully.', 'success');
        loadStats();
      }
    })
    .catch(() => showAdminNotice('Failed to update role.', 'error'));
}

function deleteUser(userId) {
  pendingDeleteUserId = userId;
  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('adminConfirmModal'));
  modal.show();
}

function confirmDeleteUser() {
  if (!pendingDeleteUserId) return;
  const fd = new FormData();
  fd.append('action', 'delete');
  fd.append('user_id', pendingDeleteUserId);
  fetch('../features/admin/users.php', { method: 'POST', body: fd, credentials: 'include' })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        bootstrap.Modal.getInstance(document.getElementById('adminConfirmModal')).hide();
        showAdminNotice('User account deleted successfully.', 'success');
        pendingDeleteUserId = null;
        loadAdminUsers();
        loadStats();
      } else {
        showAdminNotice(d.error || 'Failed to delete user.', 'error');
      }
    })
    .catch(() => showAdminNotice('Failed to delete user.', 'error'));
}

function showAdminNotice(message, type = 'info') {
  const toastEl = document.getElementById('adminNoticeToast');
  const bodyEl = document.getElementById('adminNoticeToastBody');
  if (!toastEl || !bodyEl) return;
  bodyEl.textContent = message;
  toastEl.className = `toast align-items-center text-white border-0 admin-toast ${type}`;
  const toast = bootstrap.Toast.getOrCreateInstance(toastEl);
  toast.show();
}

window.addEventListener('DOMContentLoaded', () => {
  const confirmBtn = document.getElementById('confirmDeleteUserBtn');
  if (confirmBtn) confirmBtn.addEventListener('click', confirmDeleteUser);
});

function viewOrderDetail(orderId, currentStatus) {
  currentOrderId = orderId;
  document.getElementById('orderDetailBody').innerHTML =
    '<div class="text-center py-3"><div class="spinner-border text-light"></div></div>';
  const sel = document.getElementById('statusSelect');
  if (sel) sel.value = currentStatus;
  new bootstrap.Modal(document.getElementById('orderDetailModal')).show();

  fetch(`../features/orders/orders.php?action=detail&order_id=${orderId}&include_meta=1`, { credentials: 'include' })
    .then(r => r.json())
    .then(data => {
      const body = document.getElementById('orderDetailBody');
      const items = Array.isArray(data) ? data : (data.items || []);
      const order = !Array.isArray(data) ? data.order : null;
      if (!items.length) { body.innerHTML = '<p class="text-white-50">No items found.</p>'; return; }

      let html = '';
      if (order) {
        html += `<div class="order-detail-meta mb-3">
          <div class="row g-2">
            <div class="col-sm-6"><strong>Payment</strong><div class="text-white-50 text-capitalize">${escHtml(order.payment_method || 'wallet')}</div></div>
            <div class="col-sm-6"><strong>Reference</strong><div class="text-white-50">${escHtml(order.reference_no || '–')}</div></div>
            <div class="col-sm-6"><strong>Status</strong><div class="text-white-50 text-capitalize">${escHtml(order.status)}</div></div>
            <div class="col-sm-6"><strong>Total</strong><div class="text-white-50">₱${parseFloat(order.total_price || 0).toFixed(2)}</div></div>
          </div>
        </div>`;
        if (order.receipt_path) {
          html += `<div class="mb-3"><strong>Receipt</strong> <button class="btn btn-sm btn-outline-light ms-2" onclick="viewReceiptModal('../${escAttr(order.receipt_path)}')">View receipt</button></div>`;
        }
      }

      html += '<div class="order-items-list">';
      items.forEach(item => {
        const imgSrc = item.image_path || item.image_url || '../assets/profile.png';
        html += `<div class="order-detail-item">
          <img src="${escAttr(imgSrc)}" class="order-item-img" onerror="this.src='../assets/profile.png'">
          <div class="order-item-info">
            <div class="text-white fw-bold">${escHtml(item.title)}</div>
            <div class="text-white-50">Qty: ${item.quantity} × ₱${parseFloat(item.price).toFixed(2)}</div>
          </div>
          <div class="text-white fw-bold">₱${(item.quantity * item.price).toFixed(2)}</div>
        </div>`;
      });
      body.innerHTML = html + '</div>';
    });
}

function openInvoice(orderId) {
  window.location.href = `../HTML/invoice.html?order_id=${orderId}`;
}

function updateOrderStatus() {
  if (!currentOrderId) return;
  const status = document.getElementById('statusSelect').value;
  const fd = new FormData();
  fd.append('action', 'update_status');
  fd.append('order_id', currentOrderId);
  fd.append('status', status);
  fetch('../features/orders/orders.php', { method: 'POST', body: fd, credentials: 'include' })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        bootstrap.Modal.getInstance(document.getElementById('orderDetailModal')).hide();
        loadAdminOrders();
        loadStats();
      }
    });
}

function renderRevenueChart(orders) {
  // Build a map: "YYYY-MM" → total revenue
  const revenueMap = {};
  orders.forEach(o => {
    const d = new Date(o.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    revenueMap[key] = (revenueMap[key] || 0) + parseFloat(o.total_price || 0);
  });

  // Sort keys chronologically and take last 12 months max
  const sortedKeys = Object.keys(revenueMap).sort().slice(-12);
  const labels = sortedKeys.map(k => {
    const [year, month] = k.split('-');
    return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long' });
  });
  const values = sortedKeys.map(k => parseFloat(revenueMap[k].toFixed(2)));

  const ctx = document.getElementById('revenueChart');
  if (!ctx) return;

  // Destroy previous instance if re-rendering
  if (window._revenueChartInstance) {
    window._revenueChartInstance.destroy();
  }

  window._revenueChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Revenue (₱)',
        data: values,
        backgroundColor: 'rgba(163, 255, 18, 0.55)',
        borderColor: 'rgba(163, 255, 18, 1)',
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => `₱${ctx.parsed.y.toLocaleString()}`
          }
        }
      },
      scales: {
        x: {
          ticks: { color: 'rgba(255,255,255,0.55)', font: { size: 12 } },
          grid:  { color: 'rgba(255,255,255,0.06)' }
        },
        y: {
          ticks: {
            color: 'rgba(255,255,255,0.55)',
            font: { size: 12 },
            callback: v => '₱' + v.toLocaleString()
          },
          grid: { color: 'rgba(255,255,255,0.06)' }
        }
      }
    }
  });
}

function loadReceipts() {
  const container = document.getElementById('adminReceiptsContainer');
  container.innerHTML = '<div class="text-center text-white py-4"><div class="spinner-border text-light"></div></div>';

  // Fetch receipt files from receipts directory
  fetch('../assets/receipts/', { credentials: 'include' })
    .then(r => r.text())
    .then(responseHtml => {
      // Parse HTML to extract image files
      const parser = new DOMParser();
      const doc = parser.parseFromString(responseHtml, 'text/html');
      const links = Array.from(doc.querySelectorAll('a')).map(a => a.href);
      const imageFiles = links.filter(f => /\.(jpg|jpeg|png|gif|webp)$/i.test(f));

      if (imageFiles.length === 0) {
        container.innerHTML = '<div class="alert alert-info text-white">No receipts uploaded yet.</div>';
        return;
      }

      let cardsHtml = '<div class="row g-3">';
      imageFiles.forEach(file => {
        const filename = file.split('/').pop();
        cardsHtml += `
          <div class="col-md-3">
            <div class="receipt-card gc-form p-2">
              <img src="${escHtml(file)}" alt="Receipt" class="img-fluid rounded" style="cursor:pointer;max-height:200px;object-fit:cover;" onclick="viewReceiptModal('${escHtml(file)}')">
              <p class="text-white-50 text-truncate mt-2" style="font-size:.75rem;">${escHtml(filename)}</p>
            </div>
          </div>
        `;
      });
      cardsHtml += '</div>';
      container.innerHTML = cardsHtml;
    })
    .catch(err => {
      console.error('Error loading receipts:', err);
      container.innerHTML = '<div class="alert alert-danger">Error loading receipts.</div>';
    });
}

function viewReceiptModal(imageUrl) {
  const modal = new bootstrap.Modal(document.getElementById('receiptViewModal') || createReceiptModal());
  const img = modal._element.querySelector('.modal-body img');
  if (img) img.src = imageUrl;
  modal.show();
}

function createReceiptModal() {
  if (document.getElementById('receiptViewModal')) return document.getElementById('receiptViewModal');
  
  const modal = document.createElement('div');
  modal.id = 'receiptViewModal';
  modal.className = 'modal fade';
  modal.tabIndex = -1;
  modal.innerHTML = `
    <div class="modal-dialog modal-lg modal-dialog-centered">
      <div class="modal-content bg-dark text-white rounded-4 p-4">
        <div class="modal-header border-0">
          <h5 class="modal-title fw-bold">Receipt Preview</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body text-center">
          <img src="" alt="Receipt" class="img-fluid rounded" style="max-height:600px;object-fit:contain;">
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

function escHtml(s) { return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s) { return String(s??'').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
