// JS/cart.js — Cart page logic
// Updated to use features/ paths

let cartData = [];
let currentOrderTotal = 0;
let selectedCheckoutMethod = 'wallet';
let selectedExternalMethod = 'gcash';

fetch('../features/auth/session_status.php')
  .then(r => r.json())
  .then(s => {
    if (!s.logged_in) { window.location.href = 'login.html'; return; }
    loadCart();
  });

function loadCart() {
  fetch('../features/cart/cart.php?action=get')
    .then(r => r.json())
    .then(data => { cartData = data; renderCart(data); })
    .catch(() => {
      document.getElementById('cartContainer').innerHTML =
        `<div class="alert alert-danger">Failed to load cart.</div>`;
    });
}

function renderCart(items) {
  const container = document.getElementById('cartContainer');

  if (!items.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><i class="fa-solid fa-cart-shopping"></i></div>
        <h4 class="text-white">Your cart is empty</h4>
        <p class="text-white-50">Browse the store and add some games!</p>
        <a href="index.html" class="btn btn-primary mt-3">Browse Games</a>
      </div>`;
    return;
  }

  let total = 0;
  let rows  = '';

  items.forEach(item => {
    const price    = parseFloat(item.price);
    const subtotal = price * item.quantity;
    total += subtotal;
    const imgSrc = item.image_path || item.image_url || '../assets/profile.png';

    rows += `
<div class="cart-item" id="cartItem_${item.id}">
  <img src="${escAttr(imgSrc)}" alt="${escAttr(item.title)}" class="cart-item-img"
       onerror="this.src='../assets/profile.png'">
  <div class="cart-item-info">
    <div class="cart-item-title">${escHtml(item.title)}</div>
    <div class="cart-item-price">${price === 0 ? 'Free' : '₱' + price.toFixed(2)} each</div>
  </div>
  <div class="cart-item-controls">
    <div class="cart-item-subtotal">₱${subtotal.toFixed(2)}</div>
    <button onclick="removeItem(${item.id})" class="btn-remove" title="Remove item"><i class="fa-solid fa-xmark"></i></button>
  </div>
</div>`;
  });

  currentOrderTotal = total;

  container.innerHTML = `
    <div class="cart-items-list">${rows}</div>
    <div class="cart-summary">
      <div class="cart-summary-row">
        <span class="text-white-50">Items (${items.length})</span>
        <span class="text-white">₱${total.toFixed(2)}</span>
      </div>
      <div class="cart-summary-row cart-total-row">
        <span class="text-white fw-bold fs-5">Total</span>
        <span class="price-badge fs-5">₱${total.toFixed(2)}</span>
      </div>
      <div class="text-white-50 small mt-3">Use G2 Wallet for 5% cashback, or choose Direct Payment to submit receipts for admin approval.</div>
      <div class="mt-3 d-flex gap-2">
        <button class="btn btn-success flex-grow-1" onclick="openCheckout()"><i class="fa-solid fa-credit-card me-2" style="color: #000 !important;"></i>Checkout</button>
        <button class="btn btn-outline-danger" onclick="clearCart()">Clear Cart</button>
      </div>
    </div>`;
}

function changeQty(cartId, newQty) {
  const fd = new FormData();
  fd.append('action', 'update');
  fd.append('cart_id', cartId);
  fd.append('quantity', newQty);
  fetch('../features/cart/cart.php', { method: 'POST', body: fd }).then(() => loadCart());
}

function removeItem(cartId) {
  const fd = new FormData();
  fd.append('action', 'remove');
  fd.append('cart_id', cartId);
  fetch('../features/cart/cart.php', { method: 'POST', body: fd }).then(() => loadCart());
}

function clearCart() {
  const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('clearCartModal'));
  modal.show();
}

function confirmClearCart() {
  const fd = new FormData();
  fd.append('action', 'clear');
  fetch('../features/cart/cart.php', { method: 'POST', body: fd })
    .then(() => loadCart())
    .finally(() => {
      const modal = bootstrap.Modal.getInstance(document.getElementById('clearCartModal'));
      if (modal) modal.hide();
    });
}

function selectExternalMethod(method) {
  if (method !== 'gcash') return;
  selectedExternalMethod = method;
  document.querySelectorAll('.payment-method-card').forEach(card => {
    card.classList.toggle('selected', card.id === 'card-' + method);
  });
}

function selectCheckoutMethod(method) {
  selectedCheckoutMethod = method;
  document.getElementById('walletMethodBtn').classList.toggle('active', method === 'wallet');
  document.getElementById('externalMethodBtn').classList.toggle('active', method !== 'wallet');
  document.getElementById('walletCheckoutInfo').classList.toggle('d-none', method !== 'wallet');
  const externalGrid = document.getElementById('externalMethodGrid');
  if (externalGrid) {
    externalGrid.style.display = method === 'wallet' ? 'none' : 'grid';
  }
  document.getElementById('directCheckoutInfo').classList.toggle('d-none', method === 'wallet');
  document.getElementById('checkoutMessage').textContent = method === 'wallet'
    ? ''
    : 'Select a payment option and submit a receipt or reference number for admin approval.';
  document.getElementById('checkoutMessage').classList.remove('text-danger');
}

function openCheckout() {
  document.getElementById('checkoutTotal').textContent = '₱' + currentOrderTotal.toFixed(2);
  document.getElementById('directCheckoutAmount').textContent = '₱' + currentOrderTotal.toFixed(2);
  selectedExternalMethod = 'gcash';
  selectExternalMethod('gcash');
  selectCheckoutMethod('wallet');
  const checkoutModal = document.getElementById('checkoutModal');
  if (checkoutModal) {
    bootstrap.Modal.getOrCreateInstance(checkoutModal).show();
  }
}

function confirmCheckout() {
  const fd = new FormData();
  fd.append('action', 'checkout');
  fd.append('payment_method', selectedCheckoutMethod === 'wallet' ? 'wallet' : selectedExternalMethod);

  if (selectedCheckoutMethod !== 'wallet') {
    const receiptInput = document.getElementById('checkoutReceiptInput');
    const referenceInput = document.getElementById('checkoutReferenceInput');
    const reference = referenceInput.value.trim();
    if (!reference && (!receiptInput.files || !receiptInput.files.length)) {
      document.getElementById('checkoutMessage').textContent = 'Please upload a receipt or enter a reference number.';
      document.getElementById('checkoutMessage').classList.add('text-danger');
      return;
    }
    if (receiptInput.files && receiptInput.files.length) {
      fd.append('receipt', receiptInput.files[0]);
    }
    if (reference) {
      fd.append('reference_no', reference);
    }
  }

  fetch('../features/orders/orders.php', { method: 'POST', body: fd })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        bootstrap.Modal.getInstance(document.getElementById('checkoutModal')).hide();
        const successMessage = selectedCheckoutMethod === 'wallet'
          ? `Order #${d.order_id} placed. Total: ₱${parseFloat(d.total).toFixed(2)}. Cashback earned: ₱${parseFloat(d.cashback || 0).toFixed(2)}.`
          : `Order #${d.order_id} submitted and is pending admin approval.`;
        document.getElementById('cartContainer').innerHTML = `
          <div class="empty-state">
            <div class="empty-icon"><i class="fa-solid fa-circle-check"></i></div>
            <h4 class="text-white">${selectedCheckoutMethod === 'wallet' ? 'Order Placed!' : 'Order Submitted!'}</h4>
            <p class="text-white-50">${successMessage}</p>
            ${selectedCheckoutMethod === 'wallet'
              ? `<p class="text-white-50">Remaining wallet balance: ₱${parseFloat(d.remaining_balance || 0).toFixed(2)}</p>`
              : ''}
            <a href="orders.html" class="btn btn-primary mt-3">View My Orders</a>
            <a href="index.html" class="btn btn-outline-light mt-3 ms-2">Continue Shopping</a>
          </div>`;
      } else {
        document.getElementById('checkoutMessage').textContent = d.error || 'Checkout failed.';
        document.getElementById('checkoutMessage').classList.add('text-danger');
      }
    });
}

function escHtml(s) { return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s) { return String(s??'').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
