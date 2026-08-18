let allTopups = [];

fetch('../features/auth/session_status.php', { credentials: 'include' })
  .then(r => r.json())
  .then(s => {
    if (!s.logged_in || !['admin', 'super_admin'].includes(s.role)) {
      window.location.href = 'login.html';
      return;
    }
    loadTopups();
    setupSearch();
  });

function setupSearch() {
  const input = document.getElementById('topupsSearchInput');
  if (input) {
    input.addEventListener('input', () => filterTopups(input.value));
  }
}

function loadTopups() {
  fetch('../features/admin/topup_transactions.php?action=get_all', { credentials: 'include' })
    .then(r => r.json())
    .then(data => {
      allTopups = Array.isArray(data) ? data : [];
      renderTopups(allTopups);
    })
    .catch(() => {
      document.getElementById('topupsContainer').innerHTML = '<p class="text-white-50">Failed to load top-ups.</p>';
    });
}

function filterTopups(query) {
  const normalized = query.trim().toLowerCase();
  const filtered = !normalized ? allTopups : allTopups.filter(tx => {
    const haystack = [tx.username, tx.status, tx.payment_method, tx.reference_no, tx.amount].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(normalized);
  });
  renderTopups(filtered);
}

function renderTopups(transactions) {
  const container = document.getElementById('topupsContainer');
  if (!transactions.length) {
    container.innerHTML = '<div class="empty-state text-center py-5"><h4 class="text-white" style="font-family:\'Rajdhani\',sans-serif;">No top-ups yet</h4><p class="text-white-50">No pending or completed requests found.</p></div>';
    return;
  }

  const statusColors = { pending:'status-pending', completed:'status-completed', rejected:'status-cancelled', verified:'status-processing' };
  let html = `<div class="orders-table-wrap topups-table-enhanced"><table class="orders-table topups-data-table"><thead><tr><th>ID</th><th>User</th><th>Amount</th><th>Method</th><th>Reference</th><th>Receipt</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>`;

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
      <td class="topup-action-cell">${tx.status === 'pending' ? `<div class="topup-actions"><button class="btn-topup-approve" onclick="handleTopupAction('approve', ${tx.id})">Approve</button><button class="btn-topup-reject" onclick="handleTopupAction('reject', ${tx.id})">Reject</button></div>` : '<span class="action-badge completed">—</span>'}</td>
    </tr>`;
  });

  html += '</tbody></table></div>';
  container.innerHTML = html;
}

function handleTopupAction(action, id) {
  const fd = new FormData();
  fd.append('action', action);
  fd.append('id', id);
  fetch('../features/admin/topup_transactions.php', { method: 'POST', body: fd, credentials: 'include' })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        showTopupsNotice(action === 'approve' ? 'Top-up approved.' : 'Top-up rejected.', 'success');
        loadTopups();
      } else {
        showTopupsNotice(d.error || 'Unable to process top-up.', 'error');
      }
    })
    .catch(() => showTopupsNotice('Unable to process top-up.', 'error'));
}

function showTopupsNotice(message, type = 'info') {
  const toastEl = document.getElementById('topupsNoticeToast');
  const bodyEl = document.getElementById('topupsNoticeToastBody');
  if (!toastEl || !bodyEl) return;
  bodyEl.textContent = message;
  toastEl.className = `toast align-items-center text-white border-0 admin-toast ${type}`;
  bootstrap.Toast.getOrCreateInstance(toastEl).show();
}

function viewReceiptModal(imageUrl) {
  const modalEl = document.getElementById('receiptViewModal');
  const img = modalEl?.querySelector('img');
  if (img) img.src = imageUrl;
  bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s) { return String(s ?? '').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
