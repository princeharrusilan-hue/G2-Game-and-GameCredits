// assets/js/credit_shop.js — Render a 5-game grid for the credit shop
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('creditShopGrid');
  if (!container) return;

  const games = [
    {
      id: 1,
      name: 'Call of Duty Mobile',
      tag: 'Shooter • Action',
      img: '../assets/uploads/Game-card-imgs/codm-img.jpg',
      desc: 'Call of Duty Mobile top-up instructions for CP packages and seasonal bundles.',
      topUpUrl: '../HTML/codm.html'
    },
    {
      id: 2,
      name: 'Mobile Legends: Bang Bang',
      tag: 'MOBA',
      img: '../assets/uploads/Game-card-imgs/mobile-legends-img.jfif',
      desc: 'Mobile Legends top-up instructions for diamonds and promotions.',
      topUpUrl: null
    },
    {
      id: 3,
      name: 'Valorant',
      tag: 'Shooting • FPS',
      img: '../assets/uploads/Game-card-imgs/valorant-img.jfif',
      desc: 'Valorant top-up packages for skins and battle passes.',
      topUpUrl: null
    },
    {
      id: 4,
      name: 'Roblox',
      tag: 'Sandbox • Adventure',
      img: '../assets/uploads/Game-card-imgs/roblox-img.jfif',
      desc: 'Roblox top-up options for Robux and game passes.',
      topUpUrl: null
    },
    {
      id: 5,
      name: 'Genshin Impact',
      tag: 'Open World • Adventure',
      img: '../assets/uploads/Game-card-imgs/genshin-impact-img.png',
      desc: 'Genshin Impact top-up instructions for Primogems and in-game currencies.',
      topUpUrl: null
    }
  ];

  function escHtml(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  container.innerHTML = games.map(game => {
    const statusLabel = game.topUpUrl ? '<div class="btn btn-sm btn-outline-success rounded-pill">Ready</div>' : '<div class="btn btn-sm btn-outline-secondary rounded-pill">Coming Soon</div>';
    const actionButton = game.topUpUrl
      ? `<a href="${game.topUpUrl}" class="btn btn-success btn-sm w-100">Top Up</a>`
      : '<button class="btn btn-secondary btn-sm w-100" disabled>Coming Soon</button>';

    return `
      <div class="col-12 col-md-4 game-card">
        <div class="card-glass h-100 rounded-4 p-3 d-flex flex-column" style="position:relative; overflow:hidden;">
          <div style="height:160px; overflow:hidden; border-radius:8px; background:#0b0b0b; display:flex;align-items:center;justify-content:center;">
            <img src="${escHtml(game.img)}" alt="${escHtml(game.name)}" style="width:100%; height:100%; object-fit:cover; display:block;">
          </div>
          <div class="mt-3 d-flex flex-column flex-grow-1">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <h5 class="fw-bold mb-0">${escHtml(game.name)}</h5>
              <span class="text-success small" style="font-weight:700;">${escHtml(game.tag)}</span>
            </div>
            <p class="text-white-50 small mb-3">${escHtml(game.desc)}</p>
            <div class="mb-3">${statusLabel}</div>
            <div class="mt-auto w-100">${actionButton}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

});
