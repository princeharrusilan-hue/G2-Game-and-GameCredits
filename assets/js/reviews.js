// JS/reviews.js — Reviews for game detail page (green theme, no emojis)

function resolveReviewAvatarPath(avatarPath) {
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

function initReviews(gameId, session) {
  loadReviews(gameId, session);
}

function loadReviews(gameId, session) {
  fetch(`../features/reviews/reviews.php?action=get_reviews_by_game&game_id=${gameId}`)
    .then(r => r.json())
    .then(reviews => renderReviews(reviews, gameId, session))
    .catch(() => {
      document.getElementById('reviewsSection').innerHTML =
        '<p class="text-white-50">Failed to load reviews.</p>';
    });
}

function renderReviews(reviews, gameId, session) {
  const isUser   = session && session.logged_in && session.role !== 'admin';
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const alreadyReviewed = isUser && reviews.some(r => r.username === session.username);

  const starsHtml = (n, interactive = false) => {
    let html = '';
    for (let i = 1; i <= 5; i++) {
      const filled = i <= n ? 'rv-star-filled' : '';
      const interactiveClass = interactive ? 'rv-star-input' : '';
      const onclick = interactive ? `onclick="setRating(${i})"` : '';
      const onmouseover = interactive ? `onmouseover="hoverRating(${i})"` : '';
      const onmouseout = interactive ? 'onmouseout="resetHover()"' : '';
      const cursor = interactive ? 'pointer' : 'default';
      html += `<span class="rv-star ${filled} ${interactiveClass}" 
                    data-val="${i}" 
                    ${onclick} ${onmouseover} ${onmouseout}
                    style="font-size:1.8rem;cursor:${cursor};color:${filled ? '#ffc107' : 'rgba(255,255,255,0.2)'};transition:color .15s;">★</span>`;
    }
    return html;
  };

  // ─── Review form for users ──────────────────────────────────────────
  let formHtml = '';
  if (isUser) {
    if (alreadyReviewed) {
      formHtml = `
        <div class="rv-already-reviewed">
          <span>You already reviewed this game</span>
          <span style="color:rgba(255,255,255,0.4);font-size:.8rem;margin-left:12px;">You can update your review below.</span>
        </div>`;
    }
    formHtml += `
      <div class="rv-form" id="rvForm">
        <h6 class="text-white fw-bold mb-3">${alreadyReviewed ? 'Update Your Review' : 'Write a Review'}</h6>
        <div class="rv-star-row mb-2" id="rvStarRow">
          ${starsHtml(0, true)}
        </div>
        <textarea id="rvComment" class="form-control mb-3" rows="3"
                  placeholder="Share your thoughts… (optional)" maxlength="1000"
                  style="background:rgba(255,255,255,0.06) !important;border:1px solid rgba(255,255,255,0.1) !important;color:#fff !important;border-radius:10px;padding:12px;">${alreadyReviewed ? (reviews.find(r => r.username === session.username)?.comment || '') : ''}</textarea>
        <button class="btn px-4" onclick="submitReview(${gameId})" 
                style="background:var(--gc-green);color:var(--gc-black);font-weight:700;border:none;border-radius:8px;padding:8px 24px;">
          ${alreadyReviewed ? 'Update Review' : 'Submit Review'}
        </button>
        <div id="rvMsg" class="mt-2" style="font-size:.8rem;min-height:16px;"></div>
      </div>`;
  } else {
    formHtml = `
      <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:16px;text-align:center;font-size:.875rem;color:rgba(255,255,255,.6);">
        <a href="login.html" style="color:var(--gc-green);font-weight:600;text-decoration:none;">Sign in</a> to leave a review.
      </div>`;
  }

  // ─── Review list ────────────────────────────────────────────────────
  const listHtml = reviews.length ? reviews.map(r => {
    const date = new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const initials = r.username.slice(0, 2).toUpperCase();
    const avatarSrc = resolveReviewAvatarPath(r.avatar_path);
    const avatar = avatarSrc
      ? `<img src="${avatarSrc}" class="rv-avatar-img" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.style.display='none';this.nextSibling.style.display='flex'">`
      : '';
    const stars = starsHtml(r.rating);
    return `
      <div class="rv-item">
        <div class="rv-item-header">
          <div class="rv-avatar">
            ${avatar}
            <span class="rv-avatar-initials" ${avatarSrc ? 'style="display:none"' : ''}>${initials}</span>
          </div>
          <div>
            <div class="rv-username">${escHtml(r.username)}</div>
            <div class="rv-date">${date}</div>
          </div>
          <div class="rv-stars ms-auto">${stars}</div>
        </div>
        ${r.comment ? `<p class="rv-comment">${escHtml(r.comment)}</p>` : ''}
      </div>`;
  }).join('') : `<p class="text-white-50" style="text-align:center;padding:20px 0;">No reviews yet. Be the first!</p>`;

  // ─── Render everything ─────────────────────────────────────────────
  document.getElementById('reviewsSection').innerHTML = `
    <div class="rv-header">
      <h5 class="text-white fw-bold mb-0" style="font-family:'Rajdhani',sans-serif;">Reviews</h5>
      ${avgRating ? `<span class="rv-avg">${avgRating} / 5 <span style="color:rgba(255,255,255,.4);font-size:.8rem;">(${reviews.length})</span></span>` : ''}
    </div>
    ${formHtml}
    <div class="rv-list" id="rvList">${listHtml}</div>`;

  // ─── Store rating for form submission ──────────────────────────────
  window._rvRating = alreadyReviewed ? (reviews.find(r => r.username === session?.username)?.rating || 0) : 0;
  document.querySelectorAll('.rv-star-input').forEach(el => {
    const val = parseInt(el.dataset.val);
    if (val <= window._rvRating) el.classList.add('rv-star-filled');
    el.style.color = val <= window._rvRating ? '#ffc107' : 'rgba(255,255,255,0.2)';
  });
}

// ─── Global functions for star interaction ──────────────────────────
window.setRating = function(val) {
  window._rvRating = val;
  document.querySelectorAll('.rv-star-input').forEach(s => {
    const v = parseInt(s.dataset.val);
    s.classList.toggle('rv-star-filled', v <= val);
    s.style.color = v <= val ? '#ffc107' : 'rgba(255,255,255,0.2)';
  });
};

window.hoverRating = function(val) {
  document.querySelectorAll('.rv-star-input').forEach(s => {
    const v = parseInt(s.dataset.val);
    s.style.color = v <= val ? '#ffe066' : 'rgba(255,255,255,0.2)';
  });
};

window.resetHover = function() {
  document.querySelectorAll('.rv-star-input').forEach(s => {
    const v = parseInt(s.dataset.val);
    s.style.color = v <= window._rvRating ? '#ffc107' : 'rgba(255,255,255,0.2)';
  });
};

window.submitReview = function(gameId) {
  const rating = window._rvRating || 0;
  const comment = document.getElementById('rvComment')?.value.trim() || '';
  const msgEl = document.getElementById('rvMsg');

  if (rating < 1) {
    msgEl.innerHTML = '<span style="color:#ffc107;">Please select a star rating.</span>';
    return;
  }

  const fd = new FormData();
  fd.append('action', 'add_review');
  fd.append('game_id', gameId);
  fd.append('rating', rating);
  fd.append('comment', comment);

  fetch('../features/reviews/reviews.php', { method: 'POST', body: fd })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        msgEl.innerHTML = '<span style="color:#7effc2;">Review submitted! Reloading…</span>';
        setTimeout(() => loadReviews(gameId, window.__session), 1200);
      } else {
        msgEl.innerHTML = `<span style="color:#ff9d9d;">${escHtml(d.error)}</span>`;
      }
    })
    .catch(() => {
      msgEl.innerHTML = '<span style="color:#ff9d9d;">Request failed.</span>';
    });
};

function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }