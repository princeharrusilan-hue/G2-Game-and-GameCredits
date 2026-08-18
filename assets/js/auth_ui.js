// JS/auth_ui.js — Injects navbar links based on session state
// MODIFIED: Added Cart + Library links, cart badge, avatar, mobile nav fix

(function () {
  let transitionOverlay = document.getElementById('pageTransitionOverlay');
  if (!transitionOverlay) {
    transitionOverlay = document.createElement('div');
    transitionOverlay.id = 'pageTransitionOverlay';
    transitionOverlay.className = 'page-transition-overlay';
    transitionOverlay.style.cssText = 'position:fixed;inset:0;background:linear-gradient(135deg, rgba(6,8,8,0.98), rgba(17,29,19,0.98));z-index:2147483647;opacity:0;pointer-events:none;transform:scaleY(0.96);transform-origin:center;transition:opacity .4s ease,transform .5s cubic-bezier(.22,1,.36,1);';
    transitionOverlay.innerHTML = '<div class="transition-loader"><div class="transition-spinner"></div><span>Loading...</span></div>';
    document.body.appendChild(transitionOverlay);
  }

  function startPageTransition(url) {
    if (!transitionOverlay) return false;
    document.body.classList.add('page-transition-active');
    transitionOverlay.classList.add('active');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        transitionOverlay.classList.add('active');
      });
    });
    setTimeout(() => {
      window.location.href = url;
    }, 350);
    return true;
  }

  document.addEventListener('click', function (event) {
    const anchor = event.target.closest('a');
    if (!anchor) return;

    const href = anchor.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;
    if (href.startsWith('http://') || href.startsWith('https://')) return;

    event.preventDefault();
    startPageTransition(href);
  });

  window.addEventListener('pageshow', function () {
    transitionOverlay.classList.remove('active');
    document.body.classList.remove('page-transition-active');
  });

  fetch('../features/auth/session_status.php')
    .then(r => r.json())
    .then(renderNav)
    .catch(() => renderNav({ logged_in: false }));

  function getCurrentPageKey() {
    const pathname = (window.location.pathname || '').toLowerCase();
    const fileName = pathname.split('/').pop() || '';
    const pageMap = {
      'index.html': 'home',
      'teams.html': 'teams',
      'reviews.html': 'reviews',
      'how-it-works.html': 'how-it-works',
      'affiliate.html': 'affiliate',
      'credit-shop.html': 'credit-shop',
      'cart.html': 'cart',
      'library.html': 'library',
      'orders.html': 'orders',
      'profile.html': 'profile',
      'admin.html': 'dashboard',
      'login.html': 'login',
      'register.html': 'register',
      'topups.html': 'topups',
      'transaction.html': 'transaction',
      'add.html': 'add'
    };
    return pageMap[fileName] || 'home';
  }

  function renderNav(s) {
    const nav = document.getElementById('navActions');
    const authNav = document.getElementById('navAuthActions');
    const mobileNav = document.getElementById('mobileNavActions');
    const mobileAuthNav = document.getElementById('mobileAuthActions');
    if (!nav) return;

    const currentPageKey = getCurrentPageKey();
    window.__session = s;

    // Always use current session avatar - don't fall back to stored avatar from previous user
    const effectiveAvatarPath = s.avatar_path || null;
    // Clear stored avatar when logged out, update it when logged in
    if (s.logged_in && effectiveAvatarPath) {
      sessionStorage.setItem('user_avatar', effectiveAvatarPath);
    } else if (!s.logged_in) {
      sessionStorage.removeItem('user_avatar');
    }

    function navAvatar(username, avatarPath) {
      const displayName = escHtml(username || 'Player');
      const initials = escHtml(String(username || 'P').slice(0, 2).toUpperCase());
      const resolvedPath = resolveAvatarImagePath(avatarPath || effectiveAvatarPath);
      const avatarMarkup = resolvedPath
        ? `<img src="${resolvedPath}?v=${Date.now()}"
                alt="${displayName}"
                class="gc-nav-avatar">`
        : `<div class="gc-nav-avatar-initials">${initials}</div>`;

      return `
        <div class="gc-nav-profile-chip">
          <div class="gc-nav-avatar-wrap">
            ${avatarMarkup}
          </div>
          <span class="gc-nav-username">${displayName}</span>
        </div>`;
    }

    const commonNav = `
      <a href="../HTML/index.html" class="${currentPageKey === 'home' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Home</a>
      <a href="../HTML/teams.html" class="${currentPageKey === 'teams' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Teams</a>
      <a href="../HTML/reviews.html" class="${currentPageKey === 'reviews' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Reviews</a>
      <a href="../HTML/how-it-works.html" class="${currentPageKey === 'how-it-works' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">How It Works</a>
      <a href="../HTML/affiliate.html" class="${currentPageKey === 'affiliate' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Affiliate</a>
      <a href="../HTML/credit-shop.html" class="${currentPageKey === 'credit-shop' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Credit Shop</a>
    `;
    const cartNavLink = s.logged_in && s.role !== 'admin' && s.role !== 'super_admin' ? `
      <a href="../HTML/cart.html" class="${currentPageKey === 'cart' ? 'gc-nav-link gc-nav-cart gc-nav-link-active' : 'gc-nav-link gc-nav-cart'}">
        🛒 Cart
        <span class="cart-badge" id="cartCountBadge"></span>
      </a>
    ` : '';

    let navMarkup = '';
    let authMarkup = '';

    if (!s.logged_in) {
      navMarkup = commonNav;
      authMarkup = `
        <a href="../HTML/login.html" class="${currentPageKey === 'login' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Sign In</a>
        <a href="../HTML/register.html" class="${currentPageKey === 'register' ? 'gc-nav-link gc-nav-link-primary gc-nav-link-active' : 'gc-nav-link gc-nav-link-primary'}">Register</a>
      `;
    } else if (s.role === 'admin' || s.role === 'super_admin') {
      navMarkup = commonNav + cartNavLink + `
        <a href="../HTML/admin.html" class="${currentPageKey === 'dashboard' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">Dashboard</a>
      `;
      authMarkup = `
        <a href="../HTML/profile.html" class="${currentPageKey === 'profile' ? 'gc-nav-link gc-nav-profile-link gc-nav-link-active' : 'gc-nav-link gc-nav-profile-link'}">
          ${navAvatar(s.username, effectiveAvatarPath)}
        </a>
      `;
      const addBtn = document.getElementById('addGameBtn');
      if (addBtn) addBtn.style.display = 'block';
    } else {
      // Regular user – show store, library, orders and cart on the left navbar
      navMarkup = commonNav + cartNavLink + `
        <a href="../HTML/library.html" class="${currentPageKey === 'library' ? 'gc-nav-link gc-nav-link-active gc-nav-library' : 'gc-nav-link gc-nav-library'}">Library</a>
        <a href="../HTML/orders.html" class="${currentPageKey === 'orders' ? 'gc-nav-link gc-nav-link-active' : 'gc-nav-link'}">My Orders</a>
      `;
      authMarkup = `
        <a href="../HTML/profile.html" class="${currentPageKey === 'profile' ? 'gc-nav-link gc-nav-profile-link gc-nav-link-active' : 'gc-nav-link gc-nav-profile-link'}">
          ${navAvatar(s.username, effectiveAvatarPath)}
        </a>
      `;
    }

    nav.innerHTML = navMarkup;
    if (authNav) authNav.innerHTML = authMarkup;

    // Mobile navigation: keep main links, hide profile/logout in burger
    if (mobileNav) mobileNav.innerHTML = navMarkup;
    if (mobileAuthNav) {
      if (s.logged_in) {
        mobileAuthNav.innerHTML = '';
      } else {
        mobileAuthNav.innerHTML = authMarkup;
      }
    }

    // ─── Update cart badge ──────────────────────────────────────
    if (s.logged_in && s.role !== 'admin' && s.role !== 'super_admin') {
      fetch('../features/cart/cart.php?action=count')
        .then(r => r.json())
        .then(d => {
          const badge = document.getElementById('cartCountBadge');
          const count = parseInt(d.total) || 0;
          if (badge) {
            badge.textContent = count > 0 ? count : '';
            badge.style.display = count > 0 ? 'inline-flex' : 'none';
          }
        })
        .catch(() => {});
    }

    if (typeof onSessionReady === 'function') onSessionReady(s);
  }

  function resolveAvatarImagePath(avatarPath) {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('preset:')) {
      const presets = {
        jett: '../assets/img/Default.McJett.jpg',
        neon: '../assets/img/Default.McNeon.jpg',
        tejo: '../assets/img/Default.McTejo.jpg',
        omen: '../assets/img/Default.McOmen.jpg',
        dogGhost: '../assets/img/Default.Dhost.jpg',
        dogJackal: '../assets/img/Default.Dockal.jpg',
        dogArmy: '../assets/img/Default.DogArmy.jpg',
        catGranger: '../assets/img/Default.Cranger.jpg',
        catAlucard: '../assets/img/Default.Calucard.jpg',
        catGusion: '../assets/img/Default.Casion.jpg'
      };
      return presets[avatarPath.slice(7)] || null;
    }
    if (avatarPath.startsWith('http://') || avatarPath.startsWith('https://') || avatarPath.startsWith('/')) {
      return avatarPath;
    }
    if (avatarPath.startsWith('../') || avatarPath.startsWith('./')) {
      return avatarPath;
    }
    return '../' + avatarPath;
  }

  window.updateNavbarAvatar = function(avatarPath) {
    const imgPath = resolveAvatarImagePath(avatarPath);
    if (!imgPath) return;
    if (avatarPath) sessionStorage.setItem('user_avatar', avatarPath);

    document.querySelectorAll('.gc-nav-avatar-wrap').forEach(wrap => {
      let img = wrap.querySelector('.gc-nav-avatar');
      const initials = wrap.querySelector('.gc-nav-avatar-initials');

      if (!img) {
        img = document.createElement('img');
        img.className = 'gc-nav-avatar';
        img.alt = 'Avatar';
        img.onerror = function() {
          this.style.display = 'none';
          if (initials) initials.style.display = 'flex';
        };
        wrap.appendChild(img);
      }

      img.src = imgPath + '?v=' + Date.now();
      img.style.display = 'block';
      if (initials) initials.style.display = 'none';
    });
  };

  function escHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  function escAttr(str) {
    return String(str ?? '').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
})();