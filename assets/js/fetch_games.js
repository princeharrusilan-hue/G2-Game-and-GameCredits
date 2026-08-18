// JS/fetch_games.js — with search filter support
// MODIFIED: All games use openGameModal (redirects to game.html for users, edit modal for admin)

let _ownedGameIds = new Set();
let _allGames = [];
let _isAdmin = false;          // true only for logged‑in admin

function buildGameCard(game, isAdmin, isOwned, includeColumn = true) {
  const imgSrc = game.image_url || game.image_path || '../assets/profile.png';
  const ownedBadge = isOwned ? `<span class="owned-store-badge">✓ In Library</span>` : '';

  // All cards use onclick → openGameModal
  const cardContent = `
<div class="card card-glass h-100" onclick="openGameModal('${escAttr(game.title)}', ${game.id})">
  <div style="position:relative">
    <img src="${escAttr(imgSrc)}" class="card-img-top game-img" alt="${escAttr(game.title)}"
         onerror="this.src='../assets/profile.png'">
    ${ownedBadge}
  </div>
  <div class="card-body d-flex flex-column">
    <h5 class="card-title text-white mb-1">${escHtml(game.title)}</h5>
    <span class="genre-tag mb-2">${escHtml(game.genre || 'General')}</span>
    <p class="card-text text-white-50 flex-grow-1" style="font-size:.85rem;line-height:1.4">
      ${escHtml((game.description || '').substring(0, 120))}${game.description && game.description.length > 120 ? '…' : ''}
    </p>
    <div class="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
      <span class="price-badge">${parseFloat(game.price) === 0 ? 'Free' : '₱' + parseFloat(game.price).toFixed(2)}</span>
      ${!isAdmin && isOwned ? `<span class="btn-lib-card owned" style="cursor:default">✓ Owned</span>` : ''}
    </div>
  </div>
</div>`;

  if (!includeColumn) {
    return cardContent;
  }

  return `
<div class="col-md-4 col-sm-6 game-card" data-game-id="${game.id}">
  ${cardContent}
</div>`;
}

function renderGames(games, hideTitles = false) {
  const container = document.getElementById('game-cards-container');
  if (!games || games.length === 0) {
    container.innerHTML = `<div class="col-12 text-center text-white py-5">
      <p style="font-size:1.2rem">No games found.</p></div>`;
    return;
  }

  const sections = [
    { title: 'New', games: games.slice(0, 3) },
    { title: 'Popular', games: games.slice(3, 8) },
    { title: 'More Games', games: games.slice(8) }
  ];

  let html = '';
  sections.forEach(section => {
    if (!section.games.length) return;

    const isNew = section.title === 'New';
    const sectionClass = isNew && !hideTitles 
      ? 'game-section-block new-games-section mb-5' 
      : 'game-section-block mb-3';

    const sectionStyle = hideTitles 
      ? 'style="background: none !important; background-image: none !important; background-color: transparent !important; border: none !important; padding: 0 !important; margin-bottom: 20px !important;"' 
      : '';

    // All cards use the same build (no static URLs)
    const cardsHtml = section.games.map(game => {
      const isOwned = _ownedGameIds.has(parseInt(game.id));
      return buildGameCard(game, _isAdmin, isOwned, true);
    }).join('');

    const titleHtml = hideTitles ? '' : `<h4 class="game-section-title mb-4">${escHtml(section.title)}</h4>`;

    html += `
<div class="col-12">
  <div class="${sectionClass}" ${sectionStyle}>
    ${titleHtml}
    <div class="row g-3">
      ${cardsHtml}
    </div>
  </div>
</div>`;
  });

  container.innerHTML = html;
}

function filterGames(query) {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    renderGames(_allGames, false);
    document.body.classList.remove('search-active');
    return;
  }

  const filtered = _allGames.filter(game =>
    game.title.toLowerCase().includes(trimmed)
  );
  renderGames(filtered, true);
  document.body.classList.add('search-active');
}

function fetchGames() {
  const session = window.__session || {};
  _isAdmin = session.role === 'admin';

  const gamesPromise = fetch('../features/games/get_games.php').then(r => r.json());
  const ownedPromise = session.logged_in && !_isAdmin
    ? fetch('../features/profile/get_library_ids.php').then(r => r.json()).catch(() => [])
    : Promise.resolve([]);

  Promise.all([gamesPromise, ownedPromise])
    .then(([data, ownedIds]) => {
      _ownedGameIds = new Set(ownedIds.map(Number));
      _allGames = data;
      renderGames(_allGames, false);
    })
    .catch(err => {
      console.error('Error fetching games:', err);
      document.getElementById('game-cards-container').innerHTML =
        `<div class="col-12 text-center text-white py-5"><p>Failed to load games.</p></div>`;
    });
}

window.filterGames = filterGames;

function escHtml(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function escAttr(str) {
  return String(str ?? '').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

window.onSessionReady = (function(_orig) {
  return function(s) {
    if (typeof _orig === 'function') _orig(s);
    fetchGames();
  };
})(window.onSessionReady);