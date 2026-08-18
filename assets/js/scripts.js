// JS/scripts.js — Search + Modal logic (role-aware)
// MODIFIED: openGameModal redirects users to game.html, admin opens edit modal

let currentEditingGameId = null;
let currentGameData      = {};

// ─── Search ──────────────────────────────────────────────────────
const searchInput = document.getElementById('searchInput');
if (searchInput) {
  searchInput.addEventListener('input', function() {
    const query = this.value;
    if (typeof window.filterGames === 'function') {
      window.filterGames(query);
    } else {
      console.warn('filterGames not available');
    }
  });
}

// ─── Session wrapper ────────────────────────────────────────────
(function() {
  var _prev = window.onSessionReady;
  window.onSessionReady = function(session) {
    window.__session = session;
    if (typeof _prev === 'function') _prev(session);
  };
})();

// ─── Open Game Modal ────────────────────────────────────────────
function openGameModal(title, id) {
  const session = window.__session || {};
  const isAdmin = session.role === 'admin';

  // Non‑admin → redirect to game detail page
  if (!isAdmin) {
    window.location.href = `../HTML/game.html?id=${id}`;
    return;
  }

  // ─── Admin: open edit modal ──────────────────────────────────
  currentEditingGameId = id;
  currentGameData = {
    id: id,
    title: title,
    genre: '',
    description: '',
    price: '0',
    image_url: ''
  };

  // Try to get more details from the card (if it exists)
  const cards = document.querySelectorAll('#game-cards-container .game-card');
  cards.forEach(card => {
    const cardTitle = card.querySelector('.card-title')?.textContent || '';
    const cardId = card.dataset.gameId;
    if (cardTitle === title || String(cardId) === String(id)) {
      currentGameData = {
        id,
        title: cardTitle || title,
        genre: card.querySelector('.genre-tag')?.textContent || '',
        description: card.querySelector('.card-text')?.textContent || '',
        price: card.querySelector('.price-badge')?.textContent.replace('₱', '').replace('$', '').replace('Free', '0') || '0',
        image_url: card.querySelector('img')?.src || ''
      };
    }
  });

  // Safely show the modal
  const form = document.getElementById('editGameForm');
  const userView = document.getElementById('userViewSection');
  const adminBtns = document.getElementById('adminModalBtns');
  const userBtns = document.getElementById('userModalBtns');
  const addToCartBtn = document.getElementById('addToCartBtn');
  const deleteBtn = document.getElementById('deleteGameBtn');

  if (form) form.style.display = '';
  if (userView) userView.style.display = 'none';
  if (adminBtns) adminBtns.style.display = '';
  if (userBtns) userBtns.style.display = 'none';
  if (addToCartBtn) addToCartBtn.style.display = 'none';
  if (deleteBtn) deleteBtn.style.display = '';

  // Populate fields
  const titleField = document.getElementById('editGameTitle');
  const genreField = document.getElementById('editGameGenre');
  const descField = document.getElementById('editGameDescription');
  const priceField = document.getElementById('editGamePrice');
  const imageField = document.getElementById('editGameImageUrl');
  const label = document.getElementById('editGameModalLabel');

  if (titleField) titleField.value = currentGameData.title;
  if (genreField) genreField.value = currentGameData.genre;
  if (descField) descField.value = currentGameData.description;
  if (priceField) priceField.value = currentGameData.price;
  if (imageField) imageField.value = currentGameData.image_url;
  if (label) label.textContent = 'Edit Game Details';

  const modalElement = document.getElementById('editGameModal');
  if (!modalElement) {
    console.error('Modal element not found');
    return;
  }

  try {
    if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
      const modal = new bootstrap.Modal(modalElement);
      modal.show();
    } else {
      // fallback
      modalElement.classList.add('show');
      modalElement.style.display = 'block';
      if (!document.querySelector('.modal-backdrop')) {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop fade show';
        document.body.appendChild(backdrop);
      }
      document.body.classList.add('modal-open');
    }
  } catch (e) {
    modalElement.classList.add('show');
    modalElement.style.display = 'block';
    if (!document.querySelector('.modal-backdrop')) {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop fade show';
      document.body.appendChild(backdrop);
    }
    document.body.classList.add('modal-open');
  }
}

function openEditModal(title, id) { openGameModal(title, id); }

// ─── Save Edit (admin) ──────────────────────────────────────────
function saveEdit() {
  const data = {
    id:          currentEditingGameId,
    title:       document.getElementById('editGameTitle').value,
    genre:       document.getElementById('editGameGenre').value,
    description: document.getElementById('editGameDescription').value.trim(),
    price:       parseFloat(document.getElementById('editGamePrice').value) || 0,
    image_url:   document.getElementById('editGameImageUrl').value,
  };

  fetch('../features/games/update_game.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(data).toString()
  })
    .then(() => {
      const modalEl = document.getElementById('editGameModal');
      try {
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
        else {
          modalEl.classList.remove('show');
          modalEl.style.display = 'none';
          document.body.classList.remove('modal-open');
          const backdrop = document.querySelector('.modal-backdrop');
          if (backdrop) backdrop.remove();
        }
      } catch (e) {
        modalEl.classList.remove('show');
        modalEl.style.display = 'none';
        document.body.classList.remove('modal-open');
        const backdrop = document.querySelector('.modal-backdrop');
        if (backdrop) backdrop.remove();
      }
      fetchGames();
      showToast('Game updated successfully!', 'success');
    })
    .catch(err => console.error('Update error:', err));
}

// ─── Delete Game (admin) ────────────────────────────────────────
function deleteGame() {
  if (!currentEditingGameId || !confirm('Are you sure you want to delete this game?')) return;
  fetch('../features/games/delete_game.php?id=' + currentEditingGameId)
    .then(() => {
      const modalEl = document.getElementById('editGameModal');
      try {
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
        else {
          modalEl.classList.remove('show');
          modalEl.style.display = 'none';
          document.body.classList.remove('modal-open');
          const backdrop = document.querySelector('.modal-backdrop');
          if (backdrop) backdrop.remove();
        }
      } catch (e) {
        modalEl.classList.remove('show');
        modalEl.style.display = 'none';
        document.body.classList.remove('modal-open');
        const backdrop = document.querySelector('.modal-backdrop');
        if (backdrop) backdrop.remove();
      }
      fetchGames();
      showToast('Game deleted.', 'danger');
    })
    .catch(err => console.error('Delete error:', err));
}

// ─── Add to Cart from Modal (legacy) ──────────────────────────
function addToCartFromModal() {
  if (!currentEditingGameId) return;
  const fd = new FormData();
  fd.append('action', 'add');
  fd.append('game_id', currentEditingGameId);
  fd.append('quantity', 1);

  fetch('../features/cart/cart.php', { method: 'POST', body: fd })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        const modalEl = document.getElementById('editGameModal');
        try {
          const modalInstance = bootstrap.Modal.getInstance(modalEl);
          if (modalInstance) modalInstance.hide();
          else {
            modalEl.classList.remove('show');
            modalEl.style.display = 'none';
            document.body.classList.remove('modal-open');
            const backdrop = document.querySelector('.modal-backdrop');
            if (backdrop) backdrop.remove();
          }
        } catch (e) {
          modalEl.classList.remove('show');
          modalEl.style.display = 'none';
          document.body.classList.remove('modal-open');
          const backdrop = document.querySelector('.modal-backdrop');
          if (backdrop) backdrop.remove();
        }
        showToast('Added to cart! 🛒', 'success');
        fetch('../features/cart/cart.php?action=count')
          .then(r => r.json())
          .then(d => {
            const badge = document.getElementById('cartCountBadge');
            const count = parseInt(d.total) || 0;
            if (badge) badge.textContent = count > 0 ? count : '';
          });
      } else {
        showToast(d.error || 'Failed to add to cart.', 'danger');
      }
    })
    .catch(() => showToast('Error adding to cart.', 'danger'));
}

// ─── Toast ──────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:10px';
    document.body.appendChild(container);
  }
  const t = document.createElement('div');
  t.className = `toast-notification toast-${type}`;
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => t.classList.add('toast-visible'), 10);
  setTimeout(() => { t.classList.remove('toast-visible'); setTimeout(() => t.remove(), 400); }, 3000);
}

// ─── Helpers ──────────────────────────────────────────────────
function escHtml(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function escAttr(str) {
  return String(str ?? '').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}