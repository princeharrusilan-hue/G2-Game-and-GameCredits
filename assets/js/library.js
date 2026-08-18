// JS/library.js — User Game Library
// Updated to use features/ paths

let _allGames = [];
let _sortMode = 'date';

fetch('../features/auth/session_status.php')
  .then(r => r.json())
  .then(s => {
    if (!s.logged_in)       { window.location.href = 'login.html'; return; }
    if (s.role === 'admin') { window.location.href = 'index.html'; return; }
    loadLibrary();
  })
  .catch(() => { window.location.href = 'login.html'; });

function loadLibrary() {
  fetch('../features/profile/get_user_library.php')
    .then(r => r.json())
    .then(data => {
      _allGames = data;
      updateCountBadge();
      document.getElementById('libSortBar').style.display = data.length ? '' : 'none';
      renderLibrary();
    })
    .catch(() => {
      document.getElementById('libGrid').innerHTML =
        '<div class="col-12"><div class="alert alert-danger">Failed to load library.</div></div>';
    });
}

function renderLibrary() {
  const grid = document.getElementById('libGrid');
  let games = [..._allGames];

  if (_sortMode === 'title') games = games.sort((a, b) => a.title.localeCompare(b.title));
  else if (_sortMode === 'price') games = games.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));

  if (!games.length && !_allGames.length) {
    grid.innerHTML = `
      <div class="col-12 lib-empty">
        <div class="lib-empty-icon"><i class="fa-solid fa-book-open"></i></div>
        <h4 class="text-white">Your library is empty</h4>
        <p class="text-white-50 mt-2">Head to the store and add some games!</p>
        <a href="index.html" class="btn btn-primary mt-3 px-5">Browse Store</a>
      </div>`;
    return;
  }

  if (!games.length) {
    grid.innerHTML = `
      <div class="col-12 text-center py-5">
        <p class="text-white-50">No games available right now.</p>
      </div>`;
    return;
  }

  grid.innerHTML = games.map(g => buildCard(g)).join('');
}

function buildCard(g) {
  const img   = g.image_url || g.image_path || '../assets/profile.png';
  const price = parseFloat(g.price) === 0 ? 'Free' : `₱${parseFloat(g.price).toFixed(2)}`;
  const date  = new Date(g.purchase_date).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  const desc  = g.description || 'No description available.';

  return `
<div class="col-md-4 col-sm-6 lib-col" data-game-id="${g.game_id}">
  <div class="lib-card">
    <span class="owned-ribbon"><i class="fa-solid fa-check me-1"></i>Owned</span>
    <img src="${escAttr(img)}" alt="${escAttr(g.title)}" class="lib-card-img"
         onerror="this.src='../assets/profile.png'">
    <div class="lib-card-body">
      <div class="lib-card-title">${escHtml(g.title)}</div>
      <div class="lib-card-meta">
        <span class="genre-tag">${escHtml(g.genre || 'General')}</span>
        <span class="price-badge" style="font-size:.78rem;padding:3px 10px">${price}</span>
      </div>
      <p class="lib-card-desc">${escHtml(desc)}</p>
      <div class="lib-card-footer">
        <div class="lib-purchase-date"><i class="fa-solid fa-calendar-alt me-2"></i>Added ${date}</div>
        <button class="btn-play" id="playBtn_${g.game_id}"
                onclick="handlePlay(${g.game_id}, '${escAttr(g.title)}')"><i class="fa-solid fa-play me-2"></i>Play</button>
      </div>
    </div>
  </div>
</div>`;
}

function handlePlay(gameId, title) {
  const btn = document.getElementById('playBtn_' + gameId);
  if (!btn || btn.classList.contains('launching')) return;
  btn.classList.add('launching');
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>Launching…';
  showLibToast('launch', '<i class="fa-solid fa-rocket me-2"></i>Launching Game', `Launching ${escHtml(title)}...`);
  setTimeout(() => {
    btn.classList.remove('launching');
    btn.classList.add('launched');
    btn.innerHTML = '<i class="fa-solid fa-gamepad me-2"></i>Playing';
    showLibToast('success', '<i class="fa-solid fa-circle-check me-2"></i>Game Launched!', `${escHtml(title)} launched successfully!`);
    setTimeout(() => { btn.classList.remove('launched'); btn.innerHTML = '<i class="fa-solid fa-play me-2"></i>Play'; }, 4000);
  }, 1500);
}

function setSort(mode) {
  _sortMode = mode;
  document.querySelectorAll('.sort-chip').forEach(c => c.classList.remove('active'));
  event.target.classList.add('active');
  renderLibrary();
}

function updateCountBadge() {
  const badge = document.getElementById('libCountBadge');
  const text  = document.getElementById('libCountText');
  if (!badge || !text) return;
  const n = _allGames.length;
  text.textContent = n === 1 ? '1 game' : `${n} games`;
  badge.style.display = 'inline-flex';
  const loading = document.getElementById('libLoading');
  if (loading) loading.remove();
}

function showLibToast(type, title, msg, duration = 3500) {
  const area = document.getElementById('libToastArea');
  if (!area) return;
  const t = document.createElement('div');
  t.className = `lib-toast toast-${type}`;
  const icons = { success: '<i class="fa-solid fa-circle-check"></i>', launch: '<i class="fa-solid fa-rocket"></i>', error: '<i class="fa-solid fa-triangle-exclamation"></i>' };
  t.innerHTML = `
    <div class="lib-toast-icon">${icons[type] || '<i class="fa-solid fa-circle-info"></i>'}</div>
    <div class="lib-toast-body">
      <div class="lib-toast-title">${title}</div>
      <div class="lib-toast-msg">${msg}</div>
    </div>`;
  area.appendChild(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('visible')));
  setTimeout(() => { t.classList.remove('visible'); setTimeout(() => t.remove(), 320); }, duration);
}

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escAttr(s) { return String(s ?? '').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
