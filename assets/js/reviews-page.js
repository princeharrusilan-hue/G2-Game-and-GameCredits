// assets/js/reviews-page.js — Service reviews only

(function() {
  let session = null;

  function resolvePageReviewAvatarPath(avatarPath) {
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

  window.onSessionReady = (function(_prev) {
    return function(s) {
      if (typeof _prev === 'function') _prev(s);
      session = s;
      loadPage();
    };
  })(window.onSessionReady);

  function loadPage() {
    fetch('../features/reviews/reviews.php?action=get_all_reviews')
      .then(r => r.json())
      .then(reviews => renderPage(reviews))
      .catch(() => renderError('Failed to load reviews.'));
  }

  function starIconMarkup() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" class="rv-star-svg"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
  }

  function renderPage(reviews) {
    const container = document.getElementById('reviewsPageContainer');
    const isLoggedIn = session && session.logged_in;

    // Check if current user already reviewed
    const myReview = isLoggedIn ? reviews.find(r => r.username === session.username) : null;

    // Build form
    let formHtml = '';
    if (isLoggedIn) {
      if (myReview) {
        formHtml = `
          <div class="profile-section" style="
            background: rgba(10,12,13,0.96);
            border: 1px solid rgba(163,255,18,0.18);
            border-radius: 18px;
            padding: 20px 24px;
            margin-bottom: 20px;
          ">
            <div style="display: flex; align-items: center; gap: 12px;">
              <span style="font-size: 1.8rem; color: #f5b301; display: inline-flex; align-items: center; justify-content: center;">
                ${starIconMarkup()}
              </span>
              <div>
                <div style="color: var(--gc-white); font-weight: 600;">You already rated the service</div>
                <div style="display: flex; align-items: center; gap: 8px; margin-top: 4px;">
                  <span class="rv-stars rv-stars-summary" style="margin-left: 0;">
                    ${starsHtml(myReview.rating)}
                  </span>
                  <span style="color: rgba(255,255,255,0.5); font-size: .85rem;">(${myReview.rating}/5)</span>
                </div>
              </div>
            </div>
            <div style="margin-top: 12px; color: rgba(255,255,255,0.6); font-size: .9rem;">
              You can update your review below.
            </div>
          </div>`;
      }

      formHtml += `
        <div class="rv-form-card" id="rvFormCard">
          <h5 class="text-white fw-bold mb-3">${myReview ? 'Update Your Review' : 'Rate Our Service'}</h5>
          <div class="rv-star-row mb-2" id="rvStarRow">
            ${starsHtml(myReview ? myReview.rating : 0, true)}
          </div>
          <textarea id="rvComment" class="form-control mb-3" rows="3"
                    placeholder="Tell us about your experience… (max 1000 chars)" maxlength="1000">${myReview ? escHtml(myReview.comment || '') : ''}</textarea>
          <button class="btn btn-gc-green btn-sm px-4" onclick="submitReview()">
            ${myReview ? 'Update Review' : 'Submit Review'}
          </button>
          <div id="rvMsg" class="mt-2" style="font-size:.8rem;min-height:16px"></div>
        </div>`;
    } else {
      formHtml = `
        <div class="login-prompt">
          <a href="login.html">Sign in</a> to leave a review.
        </div>`;
    }

    // Build review list
    const listHtml = reviews.length
      ? reviews.map(r => buildReviewItem(r)).join('')
      : '<p class="text-white-50">No reviews yet. Be the first!</p>';

    container.innerHTML = `
      <div class="review-page-hero">
        <h1><i class="fa-solid fa-star me-2"></i>Service Reviews</h1>
        <div class="sub">${reviews.length} review${reviews.length !== 1 ? 's' : ''} from our community</div>
      </div>
      ${formHtml}
      <div id="reviewsList">${listHtml}</div>
    `;

    // Star interaction
    window._rvRating = myReview ? myReview.rating : 0;
    document.querySelectorAll('.rv-star-input').forEach(el => {
      el.addEventListener('click', function() {
        window._rvRating = parseInt(this.dataset.val);
        document.querySelectorAll('.rv-star-input').forEach(s => {
          s.classList.toggle('rv-star-filled', parseInt(s.dataset.val) <= window._rvRating);
        });
      });
      el.addEventListener('mouseover', function() {
        const val = parseInt(this.dataset.val);
        document.querySelectorAll('.rv-star-input').forEach(s => {
          s.classList.toggle('rv-star-hover', parseInt(s.dataset.val) <= val);
        });
      });
      el.addEventListener('mouseout', function() {
        document.querySelectorAll('.rv-star-input').forEach(s => s.classList.remove('rv-star-hover'));
      });
    });
    // Highlight existing rating
    document.querySelectorAll('.rv-star-input').forEach(s => {
      if (parseInt(s.dataset.val) <= window._rvRating) s.classList.add('rv-star-filled');
    });
  }

  function buildReviewItem(r) {
    const date = new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const initials = r.username.slice(0, 2).toUpperCase();
    const avatarSrc = resolvePageReviewAvatarPath(r.avatar_path);
    const avatar = avatarSrc
      ? `<img src="${escAttr(avatarSrc)}" class="rv-avatar-img" onerror="this.style.display='none';this.nextSibling.style.display='flex'">`
      : '';
    const isAdmin = session && (session.role === 'admin' || session.role === 'super_admin');
    return `
      <div class="rv-item" data-review-id="${r.id}">
        <div class="rv-item-header">
          <div class="rv-avatar">
            ${avatar}
            <span class="rv-avatar-initials" ${avatarSrc ? 'style="display:none"' : ''}>${initials}</span>
          </div>
          <div>
            <div class="rv-username">${escHtml(r.username)}</div>
            <div class="rv-date">${date}</div>
          </div>
          <div class="rv-stars" style="display:flex;align-items:center;justify-content:flex-end;flex:1;gap:8px;">${starsHtml(r.rating)}</div>
          ${isAdmin ? `<button class="btn btn-sm btn-outline-danger" onclick="deleteReview(${r.id})" style="flex-shrink:0;margin-left:12px;"><i class="fa-solid fa-xmark"></i></button>` : ''}
        </div>
        ${r.comment ? `<p class="rv-comment">${escHtml(r.comment)}</p>` : ''}
      </div>`;
  }

  function starsHtml(n, interactive = false) {
    let html = '';
    for (let i = 1; i <= 5; i++) {
      const cls = interactive
        ? `rv-star rv-star-input ${i <= n ? 'rv-star-filled' : ''}`
        : `rv-star ${i <= n ? 'rv-star-filled' : ''}`;
      html += `<span class="${cls}" data-val="${i}">${starIconMarkup()}</span>`;
    }
    return html;
  }

  function renderError(msg) {
    document.getElementById('reviewsPageContainer').innerHTML = `
      <div class="alert alert-danger">${escHtml(msg)}</div>
      <a href="index.html" class="btn btn-outline-light">← Back to Store</a>
    `;
  }

  // Expose submit
  window.submitReview = function() {
    const rating = window._rvRating || 0;
    const comment = document.getElementById('rvComment')?.value.trim() || '';
    const msgEl = document.getElementById('rvMsg');
    if (!msgEl) return;

    if (rating < 1) {
      msgEl.innerHTML = '<span style="color:#ffc107">Please select a star rating.</span>';
      return;
    }

    const fd = new FormData();
    fd.append('action', 'add_review');
    fd.append('rating', rating);
    fd.append('comment', comment);

    fetch('../features/reviews/reviews.php', { method: 'POST', body: fd })
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          msgEl.innerHTML = '<span style="color:#28a865"><i class="fa-solid fa-circle-check me-2"></i>Review submitted! Reloading…</span>';
          setTimeout(() => location.reload(), 1200);
        } else {
          msgEl.innerHTML = `<span style="color:#ff9d9d"><i class="fa-solid fa-triangle-exclamation me-2"></i>${escHtml(d.error)}</span>`;
        }
      })
      .catch(() => {
        msgEl.innerHTML = '<span style="color:#ff9d9d">Request failed.</span>';
      });
  };

  // Expose delete
  window.deleteReview = function(reviewId) {
    if (!confirm('Delete this review? This action cannot be undone.')) return;
    const fd = new FormData();
    fd.append('action', 'delete_review');
    fd.append('review_id', reviewId);
    fetch('../features/reviews/reviews.php', { method: 'POST', body: fd })
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          const item = document.querySelector(`.rv-item[data-review-id="${reviewId}"]`);
          if (item) item.remove();
        } else {
          alert(d.error || 'Failed to delete review.');
        }
      })
      .catch(() => alert('Request failed.'));
  };

  function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function escAttr(s) { return String(s ?? '').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
})();