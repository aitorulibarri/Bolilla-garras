// Bolilla Garras App v8.5 — Excel con colores (clasificacion + seguimiento)
console.log('📱 Bolilla Garras App v8.5 loaded');
// ==================== STATE ====================
let currentUser = null;

// ==================== COMPAT MÓVILES ANTIGUOS ====================
// iOS < 14 no decodifica WebP. Cada imagen .webp tiene al lado una copia ligera
// "-sm.png" (X-sm.webp -> X-sm.png, foto.webp -> foto-sm.png) generada con sharp.
let _webpOk = true;
(function detectWebp() {
  const img = new Image();
  img.onload = () => { _webpOk = img.width > 0; };
  img.onerror = () => { _webpOk = false; };
  img.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
})();

function webpFallbackUrl(url) {
  return url.replace(/(-sm)?\.webp$/, '-sm.png');
}

function compatImgUrl(url) {
  return (_webpOk || !url) ? url : webpFallbackUrl(url);
}

// Red de seguridad: si una <img> .webp falla (render antes de terminar la
// detección, o rutas fijas como los iconos del top 3), se cambia a su PNG antes
// de que salte su onerror inline. Si el PNG también falla, el onerror normal actúa.
document.addEventListener('error', (e) => {
  const t = e.target;
  if (!t || t.tagName !== 'IMG' || t.getAttribute('data-webp-fb')) return;
  const src = t.getAttribute('src') || '';
  if (!/\.webp$/.test(src)) return;
  _webpOk = false;
  t.setAttribute('data-webp-fb', '1');
  e.stopPropagation();
  t.src = webpFallbackUrl(src);
}, true);

// iOS < 14.5, Chrome < 84 y Samsung Internet < 14 ignoran `gap` en flexbox
// (sí en grid, por eso @supports no sirve) y los elementos salen pegados.
// En esos navegadores se emula con márgenes en los hijos; en el resto no hace nada.
(function flexGapPolyfill() {
  const probe = document.createElement('div');
  probe.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
  probe.appendChild(document.createElement('div'));
  probe.appendChild(document.createElement('div'));
  document.body.appendChild(probe);
  const supported = probe.scrollHeight === 1;
  document.body.removeChild(probe);
  if (supported) return;
  document.documentElement.classList.add('no-flexgap');

  // Selectores de las reglas CSS que declaran gap (+ estilos inline con gap)
  const selectors = ['[style*="gap"]'];
  const collect = (rules) => {
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.cssRules) collect(r.cssRules);
      else if (r.selectorText && r.style && (r.style.rowGap || r.style.columnGap || r.style.gap)) selectors.push(r.selectorText);
    }
  };
  for (let i = 0; i < document.styleSheets.length; i++) {
    try { collect(document.styleSheets[i].cssRules); } catch (e) { /* hoja de otro origen */ }
  }
  const query = selectors.join(',');

  const apply = () => {
    const containers = document.querySelectorAll(query);
    for (let i = 0; i < containers.length; i++) {
      const el = containers[i];
      const cs = getComputedStyle(el);
      if (cs.display.indexOf('flex') === -1) continue;
      const rg = parseFloat(cs.rowGap) || 0;
      const cg = parseFloat(cs.columnGap) || 0;
      if (!rg && !cg) continue;
      const isCol = cs.flexDirection.indexOf('column') === 0;
      const reverse = cs.flexDirection.indexOf('reverse') !== -1;
      const wraps = cs.flexWrap !== 'nowrap';
      const kids = [];
      for (let k = 0; k < el.children.length; k++) {
        const c = el.children[k];
        const ccs = getComputedStyle(c);
        if (ccs.display !== 'none' && ccs.position !== 'absolute' && ccs.position !== 'fixed') kids.push(c);
      }
      kids.forEach((c, idx) => {
        const last = idx === kids.length - 1;
        // Lado del hueco en el eje principal (respetando *-reverse)
        const mainSide = isCol ? (reverse ? 'marginTop' : 'marginBottom') : (reverse ? 'marginLeft' : 'marginRight');
        const crossSide = isCol ? 'marginRight' : 'marginBottom';
        const mainGap = isCol ? rg : cg;
        const crossGap = isCol ? cg : rg;
        setGap(c, mainSide, last && !wraps ? 0 : mainGap);
        if (wraps) setGap(c, crossSide, crossGap);
      });
    }
  };
  // No pisar márgenes propios del CSS (p. ej. margin-left:auto); solo los que puso el polyfill
  const setGap = (c, side, px) => {
    const key = 'fg' + side;
    if (c.dataset[key] === undefined) {
      if (parseFloat(getComputedStyle(c)[side]) !== 0) return;
      c.dataset[key] = '1';
    }
    c.style[side] = px ? px + 'px' : '';
  };

  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    setTimeout(() => { pending = false; apply(); }, 50);
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  schedule();
})();

// ==================== PWA INSTALL PROMPT ====================
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  showAndroidInstallBanner();
});

window.addEventListener('appinstalled', () => {
  hideInstallBanner();
  deferredInstallPrompt = null;
});

function showAndroidInstallBanner() {
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  if (document.getElementById('pwa-install-banner')) return;
  const banner = createInstallBanner(
    'Instala <strong>Bolilla Garras</strong> en tu móvil',
    'Instalar',
    async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') hideInstallBanner();
      deferredInstallPrompt = null;
    }
  );
  document.body.appendChild(banner);
}

function showIOSInstallBanner() {
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isStandalone = window.navigator.standalone === true;
  const dismissed = sessionStorage.getItem('pwa-ios-banner-dismissed');
  if (!isIOS || isStandalone || dismissed) return;
  if (document.getElementById('pwa-ios-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'pwa-ios-modal';
  modal.className = 'pwa-ios-overlay';

  const sheet = document.createElement('div');
  sheet.className = 'pwa-ios-sheet';
  sheet.innerHTML = `
    <div class="pwa-ios-handle"></div>
    <img src="/icons/icon-192.png" class="pwa-ios-app-icon" alt="Bolilla Garras">
    <h3 class="pwa-ios-title">Instala Bolilla Garras</h3>
    <p class="pwa-ios-subtitle">Accede en un tap desde tu pantalla de inicio</p>
    <div class="pwa-ios-steps">
      <div class="pwa-ios-step">
        <div class="pwa-ios-step-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
            <polyline points="16 6 12 2 8 6"/>
            <line x1="12" y1="2" x2="12" y2="15"/>
          </svg>
        </div>
        <div class="pwa-ios-step-text">
          <strong>1.</strong> Pulsa el botón <strong>Compartir</strong>
          <span class="pwa-ios-hint">el de la flecha hacia arriba ↑</span>
        </div>
      </div>
      <div class="pwa-ios-step">
        <div class="pwa-ios-step-icon pwa-ios-step-add">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <rect x="3" y="3" width="18" height="18" rx="3"/>
            <line x1="12" y1="8" x2="12" y2="16"/>
            <line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
        </div>
        <div class="pwa-ios-step-text">
          <strong>2.</strong> Toca <strong>"Añadir a pantalla<br>de inicio"</strong>
        </div>
      </div>
    </div>
    <div class="pwa-ios-arrow-hint">
      <span class="pwa-ios-arrow-bounce">▼</span>
      el botón Compartir está en la barra de Safari
    </div>
    <button class="pwa-ios-close-btn">Ahora no</button>
  `;

  const closeModal = () => {
    sessionStorage.setItem('pwa-ios-banner-dismissed', '1');
    modal.classList.add('pwa-ios-hiding');
    setTimeout(() => modal.remove(), 350);
  };

  sheet.querySelector('.pwa-ios-close-btn').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  modal.appendChild(sheet);
  document.body.appendChild(modal);
}

function createInstallBanner(message, btnText, btnAction) {
  const banner = document.createElement('div');
  banner.id = 'pwa-install-banner';
  banner.className = 'pwa-install-banner';
  const msg = document.createElement('span');
  msg.className = 'pwa-banner-msg';
  msg.innerHTML = message;
  const btn = document.createElement('button');
  btn.className = 'pwa-banner-btn';
  btn.textContent = btnText;
  btn.addEventListener('click', btnAction);
  banner.appendChild(msg);
  banner.appendChild(btn);
  return banner;
}

function hideInstallBanner() {
  const banner = document.getElementById('pwa-install-banner');
  if (banner) banner.remove();
}

// ==================== DOM ELEMENTS ====================
const authPage = document.getElementById('auth-page');
const app = document.getElementById('app');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authError = document.getElementById('auth-error');
const changeNameBtn = document.getElementById('change-name-btn');
const userName = document.getElementById('user-name');
const adminTab = document.getElementById('admin-tab');
const usersTab = document.getElementById('users-tab');
const trackerTab = document.getElementById('tracker-tab');
const garrasTab = document.getElementById('garras-tab');
const navTabs = document.querySelectorAll('.nav-tab');
const tabContents = document.querySelectorAll('.tab-content');
const authTabs = document.querySelectorAll('.auth-tab');

// ==================== FETCH WITH RETRY (for cold starts) ====================
async function fetchWithRetry(url, options = {}, retries = 3, delay = 1000) {
  // Get JWT token from sessionStorage
  const token = sessionStorage.getItem('bolilla_token') || '';

  // Merge headers: Authorization + caller's headers
  const mergedHeaders = {
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const mergedOptions = { ...options, headers: mergedHeaders };

  // Remove credentials: 'include' since we're using JWT now
  delete mergedOptions.credentials;

  // CACHE BUSTING: Force unique request
  const sep = url.includes('?') ? '&' : '?';
  const finalUrl = `${url}${sep}_cb=${Date.now()}`;

  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(finalUrl, mergedOptions);

      // AUTO-LOGOUT on 401 (Session Expired) - only if not already on login page
      if (res.status === 401) {
        const isLoginPage = !document.getElementById('matches-container');
        if (!isLoginPage) {
          console.warn("Sesión caducada (401). Recargando...");
          // Don't logout immediately, try to continue
        }
        return res;
      }

      if (res.ok || res.status < 500) return res;
      // Server error, retry
      if (i < retries - 1) await new Promise(r => setTimeout(r, delay));
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(r => setTimeout(r, delay));
    }
  }
  return fetch(finalUrl, mergedOptions); // Final attempt
}

// ==================== INIT ====================
document.addEventListener('DOMContentLoaded', () => {
  checkSavedUser();
  setupEventListeners();
  showIOSInstallBanner();
  // En segundo plano: si se esperaba aquí, en móviles lentos el login no
  // respondía hasta que terminaba de descargarse sw.js
  resetServiceWorker();
});

async function resetServiceWorker() {
  // FORCE UNREGISTER OLD SERVICE WORKERS
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
        console.log("🧹 Service Worker antiguo eliminado");
      }

      // Register NEW SW (Reset logic)
      await navigator.serviceWorker.register('/sw.js');
      console.log('✅ Service Worker v4 (RESET) registered');
    } catch (err) {
      console.error('Service Worker error:', err);
    }
  }
}

function checkSavedUser() {
  const savedUser = sessionStorage.getItem('bolilla_user');
  if (savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
      showApp();
    } catch {
      sessionStorage.removeItem('bolilla_user');
      sessionStorage.removeItem('bolilla_token');
    }
  }
}

function setupEventListeners() {
  // Botón de imprimir/PDF de la pestaña Seguimiento
  const trackerPrintBtn = document.getElementById('tracker-print-btn');
  if (trackerPrintBtn) {
    trackerPrintBtn.addEventListener('click', printTrackerReport);
  }

  // Botón de exportar PDF de la Clasificación General
  const leaderboardPrintBtn = document.getElementById('leaderboard-print-btn');
  if (leaderboardPrintBtn) {
    leaderboardPrintBtn.addEventListener('click', exportLeaderboardCSV);
  }

  // Botón de exportar solo la clasificación
  const leaderboardRankingBtn = document.getElementById('leaderboard-ranking-btn');
  if (leaderboardRankingBtn) {
    leaderboardRankingBtn.addEventListener('click', printRankingOnly);
  }

  // Password visibility toggle (delegado, cubre login y registro).
  // mousedown + preventDefault para no robar el foco del input entre el press y el release;
  // así el toggle funciona igual tenga o no el foco en el campo.
  document.querySelectorAll('.password-toggle').forEach(btn => {
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.classList.toggle('is-visible', isHidden);
      btn.setAttribute('aria-pressed', String(isHidden));
      btn.setAttribute('aria-label', isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
  });

  // Auth tab switching
  authTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabType = tab.dataset.authTab;

      authTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      if (tabType === 'login') {
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
      } else {
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
      }

      hideAuthError();
    });
  });

  // Login form submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    if (username.length < 3) {
      showAuthError('Usuario debe tener al menos 3 caracteres');
      return;
    }

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        currentUser = data.user;
        // Save token and user to sessionStorage
        sessionStorage.setItem('bolilla_token', data.token || '');
        sessionStorage.setItem('bolilla_user', JSON.stringify(currentUser));
        showApp();
        showToast(`¡Bienvenido, ${currentUser.displayName}!`, 'success');
      } else {
        const msg = data.detail ? `${data.error}: ${data.detail}` : (data.error || 'Error al iniciar sesión');
        console.error('Login error:', data);
        showAuthError(msg);
      }
    } catch (err) {
      console.error('Login fetch error:', err);
      showAuthError('Error de conexión. Inténtalo de nuevo.');
    }
  });

  // Register form submit
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value.trim();
    const displayName = document.getElementById('register-displayname').value.trim();
    const password = document.getElementById('register-password').value;
    const passwordConfirm = document.getElementById('register-password-confirm').value;

    // Validations
    if (username.length < 3) {
      showAuthError('Usuario debe tener al menos 3 caracteres');
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      showAuthError('Usuario solo puede contener letras, números y guión bajo');
      return;
    }
    if (displayName.length < 2) {
      showAuthError('Nombre debe tener al menos 2 caracteres');
      return;
    }
    if (password.length < 8) {
      showAuthError('Contraseña debe tener al menos 8 caracteres');
      return;
    }
    if (password !== passwordConfirm) {
      showAuthError('Las contraseñas no coinciden');
      return;
    }

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, displayName, password })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        currentUser = data.user;
        // Save token and user to sessionStorage
        sessionStorage.setItem('bolilla_token', data.token || '');
        sessionStorage.setItem('bolilla_user', JSON.stringify(currentUser));
        showApp();
        showToast(`¡Bienvenido, ${currentUser.displayName}! Tu cuenta ha sido creada.`, 'success');
      } else {
        const msg = data.detail ? `${data.error}: ${data.detail}` : (data.error || 'Error al registrar');
        console.error('Register error:', data);
        showAuthError(msg);
      }
    } catch (err) {
      console.error('Register fetch error:', err);
      showAuthError('Error de conexión. Inténtalo de nuevo.');
    }
  });

  // Change name button (logout)
  changeNameBtn.addEventListener('click', async () => {
    const token = sessionStorage.getItem('bolilla_token') || '';
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
    } catch (e) {
      // Ignore errors
    }
    sessionStorage.removeItem('bolilla_user');
    sessionStorage.removeItem('bolilla_token');
    // Limpieza total del estado
    window.location.reload();
  });

  // Rules modal
  const rulesBtn = document.getElementById('rules-btn');
  const rulesModal = document.getElementById('rules-modal');
  const closeRules = document.getElementById('close-rules');
  const modalOverlay = rulesModal && rulesModal.querySelector('.modal-overlay');

  if (rulesBtn && rulesModal) {
    rulesBtn.addEventListener('click', () => {
      rulesModal.style.display = 'flex';
      setTimeout(() => rulesModal.classList.add('show'), 10);
    });

    const closeModal = () => {
      rulesModal.classList.remove('show');
      setTimeout(() => rulesModal.style.display = 'none', 300);
    };

    if (closeRules) closeRules.addEventListener('click', closeModal);
    if (modalOverlay) modalOverlay.addEventListener('click', closeModal);
  }

  // Reset full season modal
  const openResetBtn = document.getElementById('open-reset-season-btn');
  const resetModal = document.getElementById('reset-season-modal');
  const closeResetBtn = document.getElementById('close-reset-season');
  const cancelResetBtn = document.getElementById('cancel-reset-season');
  const confirmResetBtn = document.getElementById('confirm-reset-season');
  const resetInput = document.getElementById('reset-season-confirm-input');
  const resetOverlay = resetModal && resetModal.querySelector('.modal-overlay');

  if (openResetBtn && resetModal) {
    const closeResetModal = () => {
      resetModal.classList.remove('show');
      setTimeout(() => resetModal.style.display = 'none', 300);
      resetInput.value = '';
      confirmResetBtn.disabled = true;
    };

    openResetBtn.addEventListener('click', () => {
      resetModal.style.display = 'flex';
      setTimeout(() => resetModal.classList.add('show'), 10);
      resetInput.value = '';
      confirmResetBtn.disabled = true;
      resetInput.focus();
    });

    if (closeResetBtn) closeResetBtn.addEventListener('click', closeResetModal);
    if (cancelResetBtn) cancelResetBtn.addEventListener('click', closeResetModal);
    if (resetOverlay) resetOverlay.addEventListener('click', closeResetModal);

    resetInput.addEventListener('input', () => {
      confirmResetBtn.disabled = resetInput.value !== 'RESETEAR';
    });

    confirmResetBtn.addEventListener('click', async () => {
      confirmResetBtn.disabled = true;
      confirmResetBtn.textContent = 'Reseteando...';
      await executeFullSeasonReset();
      confirmResetBtn.textContent = '🗑️ Resetear';
      closeResetModal();
    });
  }


  // Tab navigation
  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;

      navTabs.forEach(t => t.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      document.getElementById(`tab-${tabId}`).classList.add('active');

      syncMainNav();
      loadTabContent(tabId);
    });
  });

  // Desplegable de pestañas principales: delega en el botón .nav-tab (oculto) para reutilizar su lógica
  const mainNav = document.getElementById('main-nav');
  if (mainNav) mainNav.addEventListener('change', () => {
    const tab = document.querySelector(`.nav-tab[data-tab="${mainNav.value}"]`);
    if (tab) tab.click();
  });

  // Refresh button
  const refreshBtn = document.getElementById('refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.classList.add('spinning');
      await loadMatches();
      refreshBtn.classList.remove('spinning');
      showToast('Datos actualizados', 'success');
    });
  }


  // Add match form
  const addMatchForm = document.getElementById('add-match-form');
  if (addMatchForm) {
    // Lógica dinámica de rivales
    const teamSelect = document.getElementById('match-team');
    const opponentSelect = document.getElementById('match-opponent');

    if (teamSelect && opponentSelect) {
      const updateRivals = () => {
        const selectedTeam = teamSelect.value;
        // Accedemos a LEAGUE_TEAMS globalmente
        const rivals = (typeof LEAGUE_TEAMS !== 'undefined' && LEAGUE_TEAMS[selectedTeam]) ? LEAGUE_TEAMS[selectedTeam] : [];

        opponentSelect.innerHTML = '<option value="" disabled selected>Selecciona rival...</option>' +
          rivals.slice().sort().map(team => `<option value="${team}">${team}</option>`).join('');
      };

      teamSelect.addEventListener('change', updateRivals);
      // Pequeño delay para asegurar que LEAGUE_TEAMS esté listo si hay problemas de carga
      setTimeout(updateRivals, 0);
    }

    addMatchForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const team = document.getElementById('match-team').value;
      const opponent = document.getElementById('match-opponent').value;
      const isHome = document.getElementById('match-home').value === '1';
      const matchDate = document.getElementById('match-date').value;
      const deadline = document.getElementById('match-deadline').value;
      try {
        const token = sessionStorage.getItem('bolilla_token') || '';
        const res = await fetch('/api/matches', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ team, opponent, isHome, matchDate, deadline })
        });

        const data = await res.json(); // Leemos siempre el body para ver el mensaje

        if (res.ok) {
          showToast('Partido añadido correctamente', 'success');
          e.target.reset();
          loadAdminMatches();
          loadAdminStats();
          loadMatches();
        } else {
          // Mostramos explícitamente el error devuelto
          const msg = data.detail ? `${data.error}: ${data.detail}` : (data.error || 'Error desconocido');
          showToast(msg, 'error');
        }
      } catch (err) {
        showToast('Error de conexión al añadir partido', 'error');
        console.error(err);
      }
    });
  }
}

// ==================== APP ====================

function showApp() {
  authPage.style.display = 'none';
  app.classList.add('active');
  userName.textContent = currentUser.displayName;

  // Show admin tabs only for admin users
  const adminVisible = currentUser.isAdmin ? 'block' : 'none';
  adminTab.style.display = adminVisible;
  if (usersTab) usersTab.style.display = adminVisible;
  if (trackerTab) trackerTab.style.display = adminVisible;
  syncMainNav();

  loadMatches();
  loadLeaderboardWidget();
}

// Reconstruye el desplegable con las pestañas que este usuario puede ver (las admin llevan inline display:none)
// y deja seleccionada la activa.
function syncMainNav() {
  const select = document.getElementById('main-nav');
  if (!select) return;
  const visible = [...navTabs].filter(t => t.style.display !== 'none');
  const active = [...navTabs].find(t => t.classList.contains('active'));
  select.innerHTML = visible
    .map(t => `<option value="${t.dataset.tab}">${escapeHtml(t.textContent.replace(/\s+/g, ' ').trim())}</option>`)
    .join('');
  if (active) select.value = active.dataset.tab;
}

function loadTabContent(tabId) {
  switch (tabId) {
    case 'predictions':
      loadMatches();
      loadLeaderboardWidget();
      break;
    case 'leaderboard':
      loadLeaderboard();
      break;
    case 'history':
      loadHistory();
      break;
    case 'admin':
      loadAdminMatches();
      loadAdminStats();
      break;
    case 'users':
      loadAdminUsers();
      break;
    case 'tracker':
      loadOpenPredictions();
      break;
    case 'garras':
      loadGarrasSaria();
      break;
  }
}

// ==================== MATCHES ====================

async function loadMatches() {
  const container = document.getElementById('matches-container');
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/matches/upcoming');
    const matches = await res.json();

    // Guard: if the API returned an error object (e.g. 401), show a message instead of crashing
    if (!Array.isArray(matches)) {
      if (res.status === 401) {
        container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔒</div><h3>Sesión expirada</h3><p>Cierra sesión y vuelve a entrar</p></div>`;
      } else {
        container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error al cargar partidos</h3><p>${matches.error || 'Error desconocido'}</p></div>`;
      }
      return;
    }

    // Update last refresh timestamp
    const lastUpdate = document.getElementById('last-update');
    if (lastUpdate) {
      const now = new Date();
      lastUpdate.textContent = `Última actualización: ${now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
    }

    if (matches.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📭</div>
          <h3>No hay partidos pendientes</h3>
          <p>Cuando el admin añada partidos, aparecerán aquí</p>
        </div>
      `;
      return;
    }

    // Get user predictions directly from match object (Backend includes it securely)
    container.innerHTML = matches.map(match => renderMatchCard(match, match.userPrediction)).join('');

    // Single save-all button if there are pending predictions
    const pendingIds = matches
      .filter(m => new Date() < parseMatchDate(m.deadline))
      .map(m => m.id);

    if (pendingIds.length > 0) {
      const saveAllBtn = document.createElement('button');
      saveAllBtn.className = 'save-btn-gemini';
      saveAllBtn.style.cssText = 'width:100%; margin-top:16px;';
      saveAllBtn.textContent = 'GUARDAR PRONÓSTICOS';
      saveAllBtn.addEventListener('click', () => saveAllPredictions(pendingIds, saveAllBtn));
      container.appendChild(saveAllBtn);
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error al cargar partidos</h3><p>Inténtalo de nuevo</p></div>';
  }
}

// ==================== TEAMS DATA (Temporada 2026/27) ====================
const LEAGUE_TEAMS = {
  'Athletic Club': [ // LaLiga EA Sports 2026/27
    'Atlético de Madrid', 'FC Barcelona', 'Real Madrid', 'Real Betis', 'Real Sociedad',
    'Sevilla FC', 'Valencia CF', 'Villarreal CF', 'Celta de Vigo', 'CA Osasuna',
    'Rayo Vallecano', 'Getafe CF', 'RCD Espanyol', 'Deportivo Alavés', 'Elche CF',
    'Levante UD', 'RC Deportivo', 'Málaga CF', 'Racing de Santander'
  ],
  'Athletic Femenino': [ // Liga F Moeve 2026/27
    'Atlético de Madrid', 'FC Barcelona', 'Badalona Femenino',
    'Deportivo de La Coruña Femenino', 'Deportivo Alavés Femenino', 'Eibar Femenino',
    'RCD Espanyol', 'Granada CF', 'Logroño United', 'Madrid CFF', 'Real Madrid',
    'Real Sociedad', 'Sevilla FC', 'Tenerife Femenino', 'Valencia Féminas'
  ],
  'Bilbao Athletic': [ // Grupo 1 2026/27
    'Barakaldo CF', 'CP Cacereño', 'CD Coria', 'Cultural Leonesa', 'Extremadura CD',
    'UD Logroñés', 'CD Lugo', 'CP Mérida', 'CD Mirandés', 'Pontevedra CF',
    'Racing de Ferrol', 'RC Deportivo Fabril', 'Real Unión de Irún', 'Real Avilés CF',
    'UD Ourense', 'Unionistas CF', 'Zamora CF', 'Arenas Club', 'SD Ponferradina'
  ]
};

// ==================== LOGO MAP ====================
// Mapeo directo: nombre del equipo -> ruta al logo en public/logos/
// Carpetas: laliga, segunda, ligaf, rfef
const LOGO_MAP = {
  // ── ATHLETIC CLUB (equipo "raíz" - usa logo de LaLiga) ──
  'Athletic Club':                    'logos/laliga/athletic-bilbao-logo-vector-sm.webp',
  'Athletic Femenino':                'logos/laliga/athletic-bilbao-logo-vector-sm.webp',
  'Bilbao Athletic':                  'logos/rfef/BILBAO ATHLETIC-sm.webp',

  // ── LaLiga EA Sports 2026/27 ──
  'Atlético de Madrid':               'logos/laliga/ATLETICO-sm.webp',
  'FC Barcelona':                     'logos/laliga/FC-Barcelona-sm.webp',
  'Real Madrid':                      'logos/laliga/RMADRID-sm.webp',
  'Real Sociedad':                    'logos/laliga/REAL SOCIEDAD-sm.webp',
  'Real Betis':                       'logos/laliga/BETIS-sm.webp',
  'Sevilla FC':                       'logos/laliga/SEVILLA-sm.webp',
  'Valencia CF':                      'logos/laliga/Valencia-sm.webp',
  'Villarreal CF':                    'logos/laliga/VILLAREAL-sm.webp',
  'Celta de Vigo':                    'logos/laliga/CELTA-sm.webp',
  'RC Celta':                         'logos/laliga/CELTA-sm.webp',
  'CA Osasuna':                       'logos/laliga/OSASUNA-sm.webp',
  'Rayo Vallecano':                   'logos/laliga/RAYO-VALLECANO-SAD-sm.webp',
  'Getafe CF':                        'logos/laliga/GETAFE-sm.webp',
  'RCD Espanyol':                     'logos/laliga/ESPAÑOL-sm.webp',
  'Deportivo Alavés':                 'logos/laliga/DEPORTIVO ALAVES 2021-sm.webp',
  'Elche CF':                         'logos/laliga/Escudo_Elche_CF-sm.webp',
  'Levante UD':                       'logos/laliga/LEVANTE-sm.webp',
  'RC Deportivo':                     'logos/laliga/DEPORTIVO DE LA CORUÑA-sm.webp',
  'Deportivo de La Coruña':           'logos/laliga/DEPORTIVO DE LA CORUÑA-sm.webp',
  'Málaga CF':                        'logos/laliga/Málaga-sm.webp',
  'Racing de Santander':              'logos/laliga/RACING SANTANDER-sm.webp',

  // ── Segunda División (equipos con logo; ya no aparecen en el pronóstico de Athletic) ──
  'Albacete Balompié':                'logos/segunda/ALBACETE-sm.webp',
  'UD Almería':                       'logos/segunda/ALMERIA-sm.webp',
  'Cádiz CF':                         'logos/segunda/CADIZ-sm.webp',
  'CD Castellón':                     'logos/segunda/CD Castellón-sm.webp',
  'Córdoba CF':                       'logos/segunda/CORDOBA-sm.webp',
  'SD Eibar':                         'logos/segunda/EIBAR-sm.webp',
  'FC Andorra':                       'logos/segunda/FC ANDORRA-sm.webp',
  'Granada CF':                       'logos/segunda/GRANADA-sm.webp',
  'SD Huesca':                        'logos/segunda/HUESCA-sm.webp',
  'Real Sociedad B':                  'logos/segunda/REAL SOCIEDAD B-sm.webp',
  'Sporting de Gijón':                'logos/segunda/SPORTING GIJON-sm.webp',
  'Real Zaragoza':                    'logos/segunda/ZARAGOZA-sm.webp',
  'Burgos CF':                        'logos/segunda/burgos c.f.-sm.webp',
  'AD Ceuta FC':                      'logos/segunda/AD CEUTA CF-sm.webp',
  'Real Valladolid':                  'logos/segunda/valladolid-sm.webp',
  'CD Leganés':                       'logos/segunda/LEGANES-sm.webp',

  // ── Liga F (Femenina) 2026/27 ──
  'Badalona Femenino':                'logos/ligaf/Badalona_Women-sm.webp',
  'Levante Badalona':                 'logos/ligaf/Badalona_Women-sm.webp',
  'Deportivo de La Coruña Femenino':  'logos/ligaf/DEPOR-sm.webp',
  'Deportivo Abanca':                 'logos/ligaf/DEPOR-sm.webp',
  'Deportivo Alavés Femenino':        'logos/ligaf/DEPORTIVO ALAVES-sm.webp',
  'Logroño United':                   'logos/ligaf/LOGROÑO UNITED-sm.webp',
  'Eibar Femenino':                   'logos/ligaf/EIBAR-sm.webp',
  'Levante Las Planas':               'logos/ligaf/levante-femenino-sm.webp',
  'Madrid CFF':                       'logos/ligaf/images-Photoroom-sm.webp',
  'Tenerife Femenino':                'logos/ligaf/U.D.-Granadilla-Tenerife-Egatesa-sm.webp',
  'Costa Adeje Tenerife':             'logos/ligaf/U.D.-Granadilla-Tenerife-Egatesa-sm.webp',
  'UD Granadilla Tenerife':           'logos/ligaf/U.D.-Granadilla-Tenerife-Egatesa-sm.webp',
  'Valencia Féminas':                 'logos/ligaf/Valencia Feminas-sm.webp',

  // ── Grupo 1 2026/27 ──
  'Barakaldo CF':                     'logos/rfef/BARAKALDO-sm.webp',
  'CP Cacereño':                      'logos/rfef/CACEREÑO-sm.webp',
  'Cacereño':                         'logos/rfef/CACEREÑO-sm.webp',
  'CD Coria':                         'logos/rfef/CORIA-sm.webp',
  'Cultural Leonesa':                 'logos/rfef/CULTURAL LEONESA-sm.webp',
  'Extremadura CD':                   'logos/rfef/Extremadura CD-sm.webp',
  'UD Logroñés':                      'logos/rfef/LOGROÑES-sm.webp',
  'CD Lugo':                          'logos/rfef/LUGO-sm.webp',
  'CP Mérida':                        'logos/rfef/MERIDA-sm.webp',
  'Mérida AD':                        'logos/rfef/MERIDA-sm.webp',
  'CD Mirandés':                      'logos/rfef/MIRANDES-sm.webp',
  'RC Deportivo Fabril':              'logos/rfef/RC_Deportivo_FABRIL-sm.webp',
  'Real Unión de Irún':               'logos/rfef/REAL UNION DE IRUN-sm.webp',
  'UD Ourense':                       'logos/rfef/UD OURENSE-sm.webp',
  'Ourense CF':                       'logos/rfef/OURENSE-sm.webp',
  'Pontevedra CF':                    'logos/rfef/PONTEVEDRA CF-sm.webp',
  'Racing de Ferrol':                 'logos/rfef/RACING DE FERROL-sm.webp',
  'Real Avilés CF':                   'logos/rfef/Real Avilés-sm.webp',
  'Real Avilés Industrial':           'logos/rfef/Real Avilés-sm.webp',
  'Unionistas CF':                    'logos/rfef/Unionistas_Salamanca-sm.webp',
  'Unionistas de Salamanca':          'logos/rfef/Unionistas_Salamanca-sm.webp',
  'Zamora CF':                        'logos/rfef/ZAMORA-CF-sm.webp',
  'Arenas Club':                      'logos/rfef/arenasclub-sm.webp',
  'SD Ponferradina':                  'logos/rfef/sd_ponferradina-sm.webp',
  // Filiales - usan el logo del club padre desde laliga/
  'RC Celta Fortuna':                 'logos/laliga/CELTA-sm.webp',
};

function getShieldUrl(teamName) {
  return compatImgUrl(_getShieldUrlRaw(teamName));
}

function _getShieldUrlRaw(teamName) {
  // 1. Búsqueda directa exacta
  if (LOGO_MAP[teamName]) return LOGO_MAP[teamName];

  // 2. Búsqueda insensible a mayúsculas/minúsculas
  const lower = teamName.toLowerCase();
  for (const [key, val] of Object.entries(LOGO_MAP)) {
    if (key.toLowerCase() === lower) return val;
  }

  // 3. Búsqueda parcial (si el nombre contiene o está contenido)
  for (const [key, val] of Object.entries(LOGO_MAP)) {
    if (lower.includes(key.toLowerCase()) || key.toLowerCase().includes(lower)) return val;
  }

  // 4. Sin logo: devuelve null (la imagen se ocultará con onerror)
  return null;
}

// ==================== FOTOS DE JUGADORES (Garras Saria) ====================
// Mapeo directo: nombre EXACTO como está en garras_players.name -> foto en public/players/
// Roster masculino (MASCULINO_ROSTER en server.js, 34 jugadores): todos tienen foto.
// Si se añade un jugador nuevo al roster, comprobar que el nº de claves masculino de
// este mapa cuadra con el nº de jugadores de MASCULINO_ROSTER (se perdió una entrada
// -Alex Padilla- al reordenar este bloque a mano y pasó desapercibido varios commits).
// Roster femenino (FEMENINO_ROSTER en server.js, temporada 2026-27, 26 jugadoras): todas tienen
// foto. Las jugadoras del seed anterior que ya no están en la plantilla (Olatz Santana Amado,
// Nerea Nevado Gómez, Laida Balerdi Beloki, Irati Alfaro Nagore, Maite Zubieta Aranbarri,
// Alejandra Estefanía Díaz, Ane Bordagaray Casado, Oihana Agirregomezkorta García) se dieron de
// baja (soft-delete) en dbInit() y ya no aparecen aquí. "Daniela Agote Helguera" era un segundo
// apellido erróneo del seed original — la ficha oficial confirma "Daniela Agote Aguirre" (mismo
// fichero daniela-agote-aguirre.png que antes no se enlazaba por la duda de la coincidencia).
const PLAYER_PHOTO_MAP = {
  // ── Masculino ──
  'Unai Simón':              'players/masculino/unai-simon-mendibil-v2.webp',
  'Dani Vivian':              'players/masculino/daniel-vivian-moreno.webp',
  'Aitor Paredes':            'players/masculino/aitor-paredes-casamichana.webp',
  'Yeray Álvarez':            'players/masculino/yeray-alvarez-lopez_L.webp',
  'Alex Berenguer':           'players/masculino/alejandro-berenguer-remiro.webp',
  'Oihan Sancet':             'players/masculino/oihan-sancet-tirapu.webp',
  'Iñaki Williams':           'players/masculino/inaki-williams-arthuer-v2.webp',
  'Nico Williams':            'players/masculino/nico-williams-arthuer-v2.webp',
  'Gorka Guruzeta':           'players/masculino/gorka-guruzeta-rodriguez.webp',
  'Jesús Areso':              'players/masculino/jesus-areso-blanco.webp',
  'Aymeric Laporte':          'players/masculino/aymeric-laporte-v2.webp',
  'Hugo Rincón':              'players/masculino/hugo-rincon-lumbreras.webp',
  'Iñigo R. De Galarreta':    'players/masculino/inigo-ruiz-de-galarreta-etxeberria.webp',
  'Yuri Berchiche':           'players/masculino/yuri-berchiche-izeta.webp',
  'Mikel Jauregizar':         'players/masculino/mikel-jauregizar-alboniga.webp',
  'Alejandro Rego':           'players/masculino/alejandro-rego-mora.webp',
  'Maroan Sannadi':           'players/masculino/maroan-sannadi-harrouch.webp',
  'Nico Serrano':             'players/masculino/nicolas-serrano-galdeano.webp',
  'Robert Navarro':           'players/masculino/robert-navarro-munoz.webp',
  'Beñat Gerenabarrena':      'players/masculino/benat-gerenabarrena-zendoia.webp',
  'Álvaro Djaló':             'players/masculino/alvaro-djalo-dias-fernandes.webp',
  'Peio Canales':             'players/masculino/peio-canales-urtasun.webp',
  'Johaneko Louis-Jean':      'players/masculino/johaneko-louis-jean_L.webp',
  'Asier Hierro':             'players/masculino/asier-hierro-campo-v2.webp',
  'Unai Egiluz':              'players/masculino/unai-egiluz-arroyo_L.webp',
  'Beñat Prados':             'players/masculino/benat-prados-diaz.webp',
  'Mikel Santos':             'players/masculino/mikel-santos-linares-v2.webp',
  'Alex Padilla':             'players/masculino/alex-padilla-perez.webp',
  'Selton Sánchez':           'players/masculino/selton-sued-sanchez-camilo-v2.webp',
  'Iker Monreal':             'players/masculino/iker-monreal-agundez-v2.webp',
  'Christian Imga':           'players/masculino/christian-imga-mitogo.webp',
  'Jesús Vizcay':             'players/masculino/jesus-vizcay-hurtado.webp',
  'Aritz Conde':              'players/masculino/aritz-conde-albiol.webp',
  'Eder García':              'players/masculino/eder-garcia-altuna.webp',

  // ── Femenino ──
  'Adriana Nanclares Romero':     'players/femenino/1-adriana-nanclares-romero.webp',
  'Eunate Astralaga Aranguren':   'players/femenino/eunate-astralaga-aranguren.webp',
  'Elene Aldekoa Arrue':          'players/femenino/elene-aldekoa-arrue.webp',
  'Ziara Vega Uribarri':          'players/femenino/ziara-vega-uribarri.webp',
  'Maddi Torre Larrañaga':        'players/femenino/maddi-torre-larranaga.webp',
  'Naia Landaluze Marquínez':     'players/femenino/naia-landaluze-marquinez.webp',
  'Bibiane Schulze Solano':       'players/femenino/bibiane-schulze-solano.webp',
  'Ane Elexpuru Añorga':          'players/femenino/ane-elexpuru-anorga.webp',
  'Eider Arana Mugueta':          'players/femenino/eider-arana-mugueta.webp',
  'Garazi Fácila Giralte':        'players/femenino/garazi-facila-giralte.webp',
  'Amaia Martínez De la Peña':    'players/femenino/amaia-martinez-de-la-pena.webp',
  'Nerea Benito Zaldibar':        'players/femenino/nerea-benito-zaldibar.webp',
  'Maite Valero Elía':            'players/femenino/maite-valero-elia.webp',
  'Irene Oguiza Martínez':        'players/femenino/irene-oguiza-martinez.webp',
  'Leire Baños Indakoetxea':      'players/femenino/leire-banos-indakoetxea.webp',
  'Clara Pinedo Castresana':      'players/femenino/clara-pinedo-castresana.webp',
  'Amaia Iribarren Arteta':       'players/femenino/amaia-iribarren-arteta.webp',
  'Marina Artero Moreno':         'players/femenino/marina-artero-moreno.webp',
  'Elene Gurtubay Loyo':          'players/femenino/elene-gurtubay-loyo.webp',
  'Jone Amezaga Martínez':        'players/femenino/jone-amezaga-martinez.webp',
  'Patricia Zugasti Oses':        'players/femenino/patricia-zugasti-oses.webp',
  'Ane Azkona Fuente':            'players/femenino/ane-azkona-fuente.webp',
  'Sara Ortega Ruiz':             'players/femenino/sara-ortega-ruiz.webp',
  'Maitane Vilariño Mendinueta':  'players/femenino/maitane-vilarino-mendinueta.webp',
  'Ane Campos Andueza':           'players/femenino/ane-campos-andueza.webp',
  'Daniela Agote Aguirre':        'players/femenino/daniela-agote-aguirre.webp',
};

// Algunas fotos del pendrive no tienen al jugador/a centrado en el encuadre
// original (la pose/el recorte de esa foto concreta lo desplaza). El recorte
// "pecho arriba" (ver getPlayerCropOffsetX) asume centrado por defecto; para
// estos casos puntuales se corrige con un desplazamiento manual, verificado
// visualmente uno a uno (fracción de iw a sumar a sx: negativo mueve el
// recorte hacia la izquierda de la foto → la cara aparece más a la derecha).
const PLAYER_PHOTO_CROP_OFFSET = {
  'Alex Padilla': -0.05,
  'Maroan Sannadi': -0.06,
  'Christian Imga': -0.09,
  'Unai Simón': 0.04,
  'Aymeric Laporte': 0.06,
  'Iñaki Williams': 0.03,
  'Nico Williams': 0.06,
  'Aritz Conde': -0.03,
  'Eder García': -0.03,
  'Nerea Benito Zaldibar': -0.04,
};

function getPlayerCropOffsetX(name) {
  return PLAYER_PHOTO_CROP_OFFSET[name] || 0;
}

function getPlayerPhotoUrl(name) {
  return compatImgUrl(_getPlayerPhotoUrlRaw(name));
}

function _getPlayerPhotoUrlRaw(name) {
  if (!name) return null;
  if (PLAYER_PHOTO_MAP[name]) return PLAYER_PHOTO_MAP[name];
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(PLAYER_PHOTO_MAP)) {
    if (key.toLowerCase() === lower) return val;
  }
  return null;
}

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  const first = (parts[0] && parts[0][0]) || '';
  const second = (parts[1] && parts[1][0]) || '';
  return (first + second).toUpperCase();
}

function playerAvatarColor(name) {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 45%, 32%)`;
}

// Devuelve el HTML de un avatar (frame recortado a pecho-arriba): <img> ampliada
// si hay foto, iniciales si no. sizeFrameClass: 'garras-avatar-frame-vote' | 'garras-avatar-frame-sm' | '' (base).
function renderPlayerAvatar(name, sizeFrameClass) {
  const photo = getPlayerPhotoUrl(name);
  const frameCls = `garras-avatar-frame ${sizeFrameClass || ''}`.trim();
  if (photo) {
    // Mismo desplazamiento horizontal que en el podio PNG (PLAYER_PHOTO_CROP_OFFSET).
    // OJO: object-position NO sirve aquí (el marco y la foto tienen casi la misma proporción,
    // no hay recorrido horizontal). Con scale(2) la ventana visible está centrada en
    // 0.25 + origenX/2 de la foto, así que para centrarla en 0.5 + offset el origen del zoom
    // debe ser 50% + offset*200%.
    const offset = getPlayerCropOffsetX(name);
    const posStyle = offset ? ` style="transform-origin:${(50 + offset * 200).toFixed(1)}% 0%"` : '';
    return `<div class="${frameCls}"><img class="garras-avatar" src="${photo}" alt="" loading="lazy"${posStyle} onerror="this.replaceWith(Object.assign(document.createElement('div'), {className:'garras-avatar-fallback', textContent:'${getInitials(name)}', style:'background:${playerAvatarColor(name)}'}))"></div>`;
  }
  return `<div class="${frameCls}"><div class="garras-avatar-fallback" style="background:${playerAvatarColor(name)}">${getInitials(name)}</div></div>`;
}


function renderMatchCard(match, userPrediction) {
  const matchDate = parseMatchDate(match.match_date);
  const deadline = parseMatchDate(match.deadline);
  const now = new Date();
  const canPredict = now < deadline;
  const hasPrediction = !!userPrediction;

  // Format DateTime
  const dateStr = matchDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const timeStr = matchDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  const homeTeam = match.is_home ? match.team : match.opponent;
  const awayTeam = match.is_home ? match.opponent : match.team;
  const homeTeamSafe = escapeHtml(homeTeam);
  const awayTeamSafe = escapeHtml(awayTeam);

  const homeShield = getShieldUrl(homeTeam);
  const awayShield = getShieldUrl(awayTeam);

  const userHomeGoals = hasPrediction ? userPrediction.home_goals : '';
  const userAwayGoals = hasPrediction ? userPrediction.away_goals : '';

  // Determine League Badge
  const contextTeam = match.team;
  let leagueName = 'LaLiga';
  if (contextTeam === 'Athletic Femenino' || contextTeam.includes('Femenino')) leagueName = 'Liga F';
  if (contextTeam === 'Bilbao Athletic') leagueName = '1ª RFEF';

  const standingsUrls = {
    'Athletic Club':     'https://www.athletic-club.eus/equipos/athletic-club/2026-27/clasificacion/',
    'Athletic Femenino': 'https://www.athletic-club.eus/equipos/athletic-club-femenino/2026-27/clasificacion/',
    'Bilbao Athletic':   'https://www.athletic-club.eus/equipos/bilbao-athletic/2026-27/clasificacion/',
  };
  const standingsUrl = standingsUrls[contextTeam] || null;

  const homeShieldHtml = homeShield
    ? `<img src="${homeShield}" class="big-shield" alt="${homeTeamSafe}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'shield-fallback',textContent:'⚽'}));">`
    : `<span class="shield-fallback">⚽</span>`;
  const awayShieldHtml = awayShield
    ? `<img src="${awayShield}" class="big-shield" alt="${awayTeamSafe}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'shield-fallback',textContent:'⚽'}));">`
    : `<span class="shield-fallback">⚽</span>`;

  return `
    <div class="match-card ${canPredict ? '' : 'expired'}">
      <div class="match-header-gemini">
        <div class="badges-row">
          ${standingsUrl ? `<a href="${standingsUrl}" target="_blank" rel="noopener" style="font-size:11px; color:#94A3B8; text-decoration:none; background:rgba(255,255,255,0.05); padding:4px 10px; border-radius:20px;">📊 Clasificación</a>` : '<span></span>'}
          <span class="match-league-badge">⚽ ${leagueName} • ${dateStr} ${timeStr}</span>
        </div>
        <div class="match-title-large">
            ${homeTeamSafe} <span style="color:var(--neon-red); margin:0 5px;">vs</span> ${awayTeamSafe}
        </div>
      </div>
      
      <div class="match-content-grid">
        <!-- Home Team -->
        <div class="team-container">
            ${homeShieldHtml}
            <span class="team-name-label">${homeTeamSafe}</span>
        </div>

        <!-- Score / Inputs -->
        <div class="score-container">
            ${canPredict
      ? `<input type="number" id="home-${match.id}" class="score-box" min="0" max="15" placeholder="-" value="${userHomeGoals}">`
      : (hasPrediction
        ? `<div class="score-box" style="border-color: #00F5A0; color:#00F5A0;">${userHomeGoals}</div>`
        : `<div class="score-box" style="opacity:0.5">-</div>`)
    }

            <span class="score-separator">-</span>

            ${canPredict
      ? `<input type="number" id="away-${match.id}" class="score-box" min="0" max="15" placeholder="-" value="${userAwayGoals}">`
      : (hasPrediction
        ? `<div class="score-box" style="border-color: #00F5A0; color:#00F5A0;">${userAwayGoals}</div>`
        : `<div class="score-box" style="opacity:0.5">-</div>`)
    }
        </div>

        <!-- Away Team -->
        <div class="team-container">
            ${awayShieldHtml}
            <span class="team-name-label">${awayTeamSafe}</span>
        </div>
      </div>

      <!-- Action Button -->
      ${!canPredict
      ? (hasPrediction
        ? `<button class="save-btn-gemini" style="background: rgba(0, 245, 160, 0.1); border: 1px solid #00F5A0; color: #00F5A0; cursor: default;">
             ✅ PRONÓSTICO GUARDADO
           </button>`
        : `<button class="save-btn-gemini" style="background: #333; cursor: not-allowed; opacity: 0.7;">
                 PLAZO CERRADO
               </button>`)
      : ''
    }
    </div>
  `;
}

// Widget de Clasificación (Gemini Style)
async function loadLeaderboardWidget() {
  const container = document.getElementById('leaderboard-widget-container');
  if (!container) return;

  try {
    const res = await fetchWithRetry('/api/leaderboard');
    const leaderboard = await res.json();

    if (leaderboard.length === 0) {
      container.innerHTML = '<div style="padding:20px; text-align:center; color:#666;">Sin datos</div>';
      return;
    }

    const top5 = leaderboard.slice(0, 5);

    container.innerHTML = top5.map((user, index) => {
      let rankClass = '';
      let icon = `#${index + 1}`;
      if (index === 0) { rankClass = 'row-rank-1'; icon = '<img src="/assets/trofeo-v3-sm.webp" class="rank-crown-img" alt="Copa del Rey">'; }
      if (index === 1) { rankClass = 'row-rank-2'; icon = '<img src="/assets/garras-lion-sm.webp" class="rank-crown-img" alt="🦁">'; }
      if (index === 2) { rankClass = 'row-rank-3'; icon = '<img src="/assets/lion-paw-sm.webp" class="rank-crown-img" alt="🐾">'; }

      return `
            <div class="leaderboard-row ${rankClass}">
                <div class="rank-badge">${icon}</div>
                <div class="user-info">
                    <span class="user-name">${user.display_name || user.name}</span>
                    <span class="user-team">${user.exact_predictions} plenos</span>
                </div>
                <div class="user-points">${user.total_points} pts</div>
            </div>
            `;
    }).join('');

  } catch (err) {
    console.error("Error widget leaderboard", err);
  }
}

async function saveAllPredictions(matchIds, btn) {
  const predictions = [];
  for (const matchId of matchIds) {
    const homeInput = document.getElementById(`home-${matchId}`);
    const awayInput = document.getElementById(`away-${matchId}`);
    if (!homeInput || !awayInput) continue;
    const homeGoals = homeInput.value;
    const awayGoals = awayInput.value;
    if (homeGoals !== '' && awayGoals !== '') {
      predictions.push({ matchId, homeGoals, awayGoals });
    }
  }

  if (predictions.length === 0) {
    showToast('Introduce al menos un pronóstico', 'error');
    return;
  }

  // Evita el doble toque mientras se guarda
  if (btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Guardando…';
  }

  // Una sola petición para todos los partidos. El servidor hace un UPSERT idempotente,
  // así que reintentar tras un 5xx o un corte de red no duplica nada.
  try {
    const res = await fetchWithRetry('/api/predictions/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        predictions: predictions.map(p => ({
          matchId: parseInt(p.matchId),
          homeGoals: parseInt(p.homeGoals),
          awayGoals: parseInt(p.awayGoals)
        }))
      })
    }, 3, 1500);
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      const saved = data.saved ? data.saved.length : 0;
      const rejected = data.rejected ? data.rejected.length : 0;
      if (saved > 0) showToast(`${saved} pronóstico${saved > 1 ? 's' : ''} guardado${saved > 1 ? 's' : ''}`, 'success');
      if (rejected > 0) showToast(`${rejected} partido${rejected > 1 ? 's' : ''} ya cerrado${rejected > 1 ? 's' : ''}: no se ha guardado`, 'error');
    } else if (res.status === 401 || res.status === 403) {
      showToast('Sesión caducada: cierra sesión y vuelve a entrar', 'error');
    } else {
      showToast(data.error || 'Error del servidor al guardar. Inténtalo de nuevo', 'error');
    }
  } catch {
    showToast('Sin conexión: no se han podido guardar los pronósticos', 'error');
  }

  loadMatches();
}

// ==================== LEADERBOARD ====================

async function loadLeaderboard() {
  const container = document.getElementById('leaderboard-container');
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/leaderboard');
    const leaderboard = await res.json();

    if (leaderboard.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🏆</div>
          <h3>Sin clasificación aún</h3>
          <p>La clasificación aparecerá cuando se jueguen los primeros partidos</p>
        </div>
      `;
      return;
    }

    // Generate Podium HTML
    let podiumHtml = '';
    // Call global function from podium.js if available
    if (typeof createPodium === 'function' && leaderboard.length >= 3) {
      podiumHtml = createPodium(leaderboard);
    }

    // Generate Table HTML
    const tableHtml = `
      <div class="card" style="overflow-x: auto; padding: 0;">
        <table class="leaderboard-table">
          <thead>
            <tr>
              <th>Rango</th>
              <th>Jugador</th>
              <th>Puntos</th>
              <th>Plenos</th>
            </tr>
          </thead>
          <tbody>
            ${leaderboard.map((user, index) => {
      const rankEmoji = index === 0 ? '<img src="/assets/trofeo-v3-sm.webp" class="rank-crown-img" alt="Copa del Rey">' : (index === 1 ? '<img src="/assets/garras-lion-sm.webp" class="rank-crown-img" alt="🦁">' : (index === 2 ? '<img src="/assets/lion-paw-sm.webp" class="rank-crown-img" alt="🐾">' : `#${index + 1}`));
      const isMe = currentUser && user.name && currentUser.username && user.name.toLowerCase() === currentUser.username.toLowerCase();
      return `
              <tr${isMe ? ' class="leaderboard-row-me"' : ''}>
                <td class="rank">${rankEmoji}</td>
                <td>
                    <div style="font-weight: 700; color: var(--text-primary); font-size: 16px;">${escapeHtml(user.display_name || user.name)}</div>
                </td>
                <td>
                    <span style="font-family: 'Exo 2', sans-serif; font-size: 20px; color: var(--neon-red); font-weight: 700; text-shadow: 0 0 10px rgba(255, 51, 51, 0.3);">${user.total_points}</span>
                </td>
                <td style="color: #00F5A0; font-weight: 600; font-size: 15px;">${user.exact_predictions} 🎯</td>
              </tr>
              `;
    }).join('')}
          </tbody>
        </table>
      </div>
    `;

    // Mostrar botones PDF
    const printBtn = document.getElementById('leaderboard-print-btn');
    if (printBtn) printBtn.style.display = (leaderboard.length > 0 && (currentUser && currentUser.isAdmin)) ? 'inline-flex' : 'none';
    const rankingBtn = document.getElementById('leaderboard-ranking-btn');
    if (rankingBtn) rankingBtn.style.display = (leaderboard.length > 0 && (currentUser && currentUser.isAdmin)) ? 'inline-flex' : 'none';

    container.innerHTML = podiumHtml + tableHtml;

  } catch (err) {
    console.error(err);
    container.innerHTML = '<p>Error al cargar clasificación</p>';
  }
}

// ==================== HISTORY ====================

async function loadHistory() {
  const container = document.getElementById('history-container');
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/predictions');
    const predictions = await res.json();

    if (predictions.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <h3>Sin pronósticos aún</h3>
          <p>Tus pronósticos aparecerán aquí cuando los envíes</p>
        </div>
      `;
      return;
    }

    const teamOrder = ['Athletic Club', 'Athletic Femenino', 'Bilbao Athletic'];
    const presentTeams = teamOrder.filter(t => predictions.some(p => p.team === t));
    container.innerHTML = `
      <div class="history-subtabs" id="history-subtabs">
        <button class="history-subtab active" data-team="__jornada__">Por jornada</button>
        ${presentTeams.map(t => `
          <button class="history-subtab" data-team="${t}">${t === 'Athletic Femenino' ? 'Femenino' : t === 'Bilbao Athletic' ? 'Bilbao Ath.' : t}</button>
        `).join('')}
      </div>
      <div id="history-list"></div>
    `;

    const pointsBadge = (pred) => {
      if (!pred.is_finished) return `<span class="hist-pts hist-pts-pending">⏳</span>`;
      const p = pred.points;
      const cls = p === 5 ? 'hist-pts-5' : p >= 3 ? 'hist-pts-3' : p >= 1 ? 'hist-pts-1' : 'hist-pts-0';
      return `<span class="hist-pts ${cls}">${p} pts</span>`;
    };

    const renderByWeek = () => {
      const getMonday = (raw) => {
        const d = parseMatchDate(raw);
        const day = d.getDay();
        const diff = day === 0 ? -6 : 1 - day;
        d.setDate(d.getDate() + diff);
        d.setHours(0, 0, 0, 0);
        return d.toISOString().split('T')[0];
      };

      const weeks = {};
      predictions.forEach(pred => {
        const key = getMonday(pred.match_date);
        if (!weeks[key]) weeks[key] = [];
        weeks[key].push(pred);
      });

      const sortedKeys = Object.keys(weeks).sort((a, b) => b.localeCompare(a));

      const allFinished = predictions.filter(p => p.is_finished);
      const grandTotal = allFinished.reduce((s, p) => s + (p.points || 0), 0);
      const grandPlenos = allFinished.filter(p => p.points === 5).length;

      const summaryHtml = allFinished.length ? `
        <div class="history-summary">
          <span>${allFinished.length} jugados · ${predictions.length - allFinished.length} pendientes</span>
          <span><strong>${grandTotal} pts total</strong> · ${grandPlenos} plenos 🎯</span>
        </div>` : '';

      const fmtShort = (d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

      const weeksHtml = sortedKeys.map(key => {
        const teamRank = { 'Athletic Club': 0, 'Athletic Femenino': 1, 'Bilbao Athletic': 2 };
        const preds = weeks[key].slice().sort((a, b) => (a.team in teamRank ? teamRank[a.team] : 3) - (b.team in teamRank ? teamRank[b.team] : 3));
        const finished = preds.filter(p => p.is_finished);
        const weekPts = finished.reduce((s, p) => s + (p.points || 0), 0);
        const pending = preds.length - finished.length;

        const monday = new Date(key + 'T00:00:00');
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        const weekLabel = `${fmtShort(monday)} – ${fmtShort(sunday)}`;

        const ptsCls = weekPts >= 10 ? 'jornada-pts-high' : weekPts >= 5 ? 'jornada-pts-mid' : 'jornada-pts-low';
        const ptsHtml = finished.length
          ? `<span class="hist-jornada-pts ${ptsCls}">${weekPts} pts</span>`
          : `<span class="hist-jornada-pts jornada-pts-pending">⏳ pendiente</span>`;

        const rows = preds.map(pred => {
          const matchDate = parseMatchDate(pred.match_date);
          const homeTeam = escapeHtml(pred.is_home ? pred.team : pred.opponent);
          const awayTeam = escapeHtml(pred.is_home ? pred.opponent : pred.team);
          const resultado = pred.is_finished ? `${pred.real_home}-${pred.real_away}` : `<span style="color:#64748b">—</span>`;
          return `
            <tr>
              <td class="hist-td-match">${homeTeam} <span class="hist-vs">vs</span> ${awayTeam}</td>
              <td class="hist-td-date">${matchDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</td>
              <td class="hist-td-score">${pred.home_goals}-${pred.away_goals}</td>
              <td class="hist-td-score">${resultado}</td>
              <td class="hist-td-pts">${pointsBadge(pred)}</td>
            </tr>`;
        }).join('');

        return `
          <div class="hist-jornada-block">
            <div class="hist-jornada-header">
              <span class="hist-jornada-label">${weekLabel}</span>
              <div class="hist-jornada-meta">
                ${pending ? `<span class="hist-jornada-pending">${pending} pend.</span>` : ''}
                ${ptsHtml}
              </div>
            </div>
            <div class="hist-table-wrap hist-jornada-table">
              <table class="hist-table">
                <thead><tr>
                  <th>Partido</th><th>Fecha</th><th>Pronóst.</th><th>Result.</th><th>Pts</th>
                </tr></thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </div>`;
      }).join('');

      document.getElementById('history-list').innerHTML = summaryHtml + weeksHtml;
    };

    const renderList = (team) => {
      const filtered = predictions.filter(p => p.team === team);
      const finished = filtered.filter(p => p.is_finished);
      const totalPts = finished.reduce((s, p) => s + (p.points || 0), 0);
      const plenos = finished.filter(p => p.points === 5).length;

      const summaryHtml = finished.length ? `
        <div class="history-summary">
          <span>${finished.length} jugados · ${filtered.length - finished.length} pendientes</span>
          <span><strong>${totalPts} pts</strong> · ${plenos} plenos 🎯</span>
        </div>` : '';

      const rows = filtered.map(pred => {
        const matchDate = parseMatchDate(pred.match_date);
        const homeTeam = escapeHtml(pred.is_home ? pred.team : pred.opponent);
        const awayTeam = escapeHtml(pred.is_home ? pred.opponent : pred.team);
        const resultado = pred.is_finished ? `${pred.real_home}-${pred.real_away}` : `<span style="color:#64748b">—</span>`;
        return `
          <tr>
            <td class="hist-td-match">${homeTeam} <span class="hist-vs">vs</span> ${awayTeam}</td>
            <td class="hist-td-date">${matchDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</td>
            <td class="hist-td-score">${pred.home_goals}-${pred.away_goals}</td>
            <td class="hist-td-score">${resultado}</td>
            <td class="hist-td-pts">${pointsBadge(pred)}</td>
          </tr>`;
      }).join('');

      document.getElementById('history-list').innerHTML = summaryHtml + `
        <div class="hist-table-wrap">
          <table class="hist-table">
            <thead>
              <tr>
                <th>Partido</th>
                <th>Fecha</th>
                <th>Pronóst.</th>
                <th>Result.</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    };

    renderByWeek();

    document.getElementById('history-subtabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.history-subtab');
      if (!btn) return;
      document.querySelectorAll('.history-subtab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (btn.dataset.team === '__jornada__') renderByWeek();
      else renderList(btn.dataset.team);
    });

  } catch (err) {
    container.innerHTML = '<p>Error al cargar historial</p>';
  }
}

// ==================== ADMIN ====================

async function loadAdminMatches() {
  const container = document.getElementById('admin-matches-container');
  if (!container) return;

  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/matches');
    const matches = await res.json();

    // Guard: if the API returned an error object (e.g. 401), show a message instead of crashing
    if (!Array.isArray(matches)) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔒</div><h3>${res.status === 401 ? 'Sin permisos de admin' : 'Error al cargar'}</h3><p>${matches.error || ''}</p></div>`;
      return;
    }

    if (matches.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📭</div>
          <h3>No hay partidos</h3>
          <p>Añade el primer partido usando el formulario de arriba</p>
        </div>
      `;
      return;
    }

    container.innerHTML = matches.map(match => {
      const matchDate = parseMatchDate(match.match_date);
      const homeTeam = match.is_home ? match.team : match.opponent;
      const awayTeam = match.is_home ? match.opponent : match.team;

      return `
        <div class="admin-match-item" style="flex-direction: column; align-items: stretch;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div class="admin-match-info">
              <h4>${homeTeam} vs ${awayTeam}</h4>
              <p>${matchDate.toLocaleDateString('es-ES')} - ${match.is_finished ? `<span style="color: #10B981;">✓ Finalizado</span>` : '<span style="color: #F59E0B;">⏳ Pendiente</span>'}</p>
            </div>
            <div class="admin-result-form">
              <input type="number" id="result-home-${match.id}" min="0" max="20" placeholder="0" value="${match.is_finished ? match.home_goals : ''}">
              <span>-</span>
              <input type="number" id="result-away-${match.id}" min="0" max="20" placeholder="0" value="${match.is_finished ? match.away_goals : ''}">
              
              <button id="btn-save-${match.id}" class="btn btn-success btn-sm">${match.is_finished ? '✏️' : '✓'}</button>
              
              ${!match.is_finished ? `<button id="btn-edit-${match.id}" class="btn btn-secondary btn-sm" title="Editar partido">📝</button>` : ''}
              
              <button id="btn-preds-${match.id}" class="btn btn-sm" style="background: rgba(255,165,0,0.15); border: 1px solid rgba(255,165,0,0.4); color: #FFA500;" title="Ver/ocultar pronósticos">👁️ Pronósticos</button>

              ${!match.is_finished ? `<button id="btn-delete-${match.id}" class="btn btn-danger btn-sm" title="Eliminar partido">🗑️</button>` : ''}
            </div>
          </div>
          
          ${!match.is_finished ? `
          <div id="edit-form-${match.id}" style="display: none; margin-top: 16px; padding: 16px; background: rgba(255,255,255,0.03); border-radius: 12px; border: 1px solid rgba(255,255,255,0.06);">
            <h5 style="margin-bottom: 12px; color: var(--text-secondary); font-size: 14px;">📝 Editar Partido</h5>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <div class="form-group" style="margin-bottom: 0;">
                <label style="font-size: 12px; margin-bottom: 6px; display: block;">Fecha Partido</label>
                <input type="datetime-local" id="edit-date-${match.id}" value="${match.match_date.slice(0, 16)}" style="width: 100%; padding: 8px; background: var(--bg-tertiary); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: var(--text-primary); font-size: 13px;">
              </div>
              <div class="form-group" style="margin-bottom: 0;">
                <label style="font-size: 12px; margin-bottom: 6px; display: block;">Fecha Límite</label>
                <input type="datetime-local" id="edit-deadline-${match.id}" value="${match.deadline.slice(0, 16)}" style="width: 100%; padding: 8px; background: var(--bg-tertiary); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: var(--text-primary); font-size: 13px;">
              </div>
            </div>
            <div style="margin-top: 12px; display: flex; gap: 8px;">
              <button id="btn-save-edit-${match.id}" class="btn btn-primary btn-sm">💾 Guardar</button>
              <button id="btn-cancel-edit-${match.id}" class="btn btn-secondary btn-sm">❌ Cancelar</button>
            </div>
          </div>
          ` : ''}

          <!-- Panel de pronósticos (siempre presente, oculto por defecto) -->
          <div id="preds-panel-${match.id}" style="display: none; margin-top: 16px;">
            <div style="padding: 14px; background: rgba(255,255,255,0.03); border-radius: 12px; border: 1px solid rgba(255,165,0,0.2);">
              <h5 style="margin-bottom: 10px; color: #FFA500; font-size: 13px;">📝 Pronósticos del partido</h5>
              <div id="preds-list-${match.id}"><div class="loading"><div class="spinner"></div></div></div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // ATTACH EVENT LISTENERS (Much safer than onclick)
    matches.forEach(match => {
      // Save Result
      const saveBtn = document.getElementById(`btn-save-${match.id}`);
      if (saveBtn) saveBtn.addEventListener('click', () => setResult(match.id));

      // Delete Match
      const deleteBtn = document.getElementById(`btn-delete-${match.id}`);
      if (deleteBtn) deleteBtn.addEventListener('click', () => deleteMatch(match.id));

      // Toggle predictions panel
      const predsBtn = document.getElementById(`btn-preds-${match.id}`);
      if (predsBtn) predsBtn.addEventListener('click', () => togglePredictions(match.id));

      if (!match.is_finished) {
        // Toggle Edit Form
        const editBtn = document.getElementById(`btn-edit-${match.id}`);
        if (editBtn) editBtn.addEventListener('click', () => toggleEditMatch(match.id));

        // Save Edit (inside form)
        const saveEditBtn = document.getElementById(`btn-save-edit-${match.id}`);
        if (saveEditBtn) saveEditBtn.addEventListener('click', () => saveMatchEdit(match.id));

        // Cancel Edit
        const cancelEditBtn = document.getElementById(`btn-cancel-edit-${match.id}`);
        if (cancelEditBtn) cancelEditBtn.addEventListener('click', () => toggleEditMatch(match.id));
      }
    });

  } catch (err) {
    console.error(err);
    container.innerHTML = '<p>Error al cargar partidos</p>';
  }
}

// ==================== ADMIN: SEGUIMIENTO DE PRONÓSTICOS ====================

// Las match_date / deadline vienen como "2026-04-27T21:00:00.000Z" desde el
// driver de pg, pero el valor almacenado no tiene zona horaria real (el admin
// escribió "21:00" local). Si dejamos la Z, JS lo trata como UTC y al mostrar
// en Madrid añade +1/+2h. Quitando la Z se parsea como hora local → sale igual
// que lo que escribió el admin.
function parseMatchDate(raw) {
  if (!raw) return new Date(NaN);
  const s = String(raw).replace(/Z$/, '').replace(/\.\d+$/, '');
  return new Date(s);
}

// Formato de fecha para PDFs: evita conversión de zona horaria parseando el string directamente
function formatMatchDateForPDF(raw) {
  if (!raw) return '—';
  const s = String(raw).replace(/Z$/, '').replace(/\.\d+$/, '').replace('T', ' ');
  const [datePart = ''] = s.split(' ');
  const [, month = '', day = ''] = datePart.split('-');
  return `${Number(day)}-${Number(month)}`;
}

let _trackerData = null; // cache para el botón de imprimir

async function loadOpenPredictions() {
  const container = document.getElementById('admin-tracker-container');
  if (!container) return;
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/admin/open-predictions');
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔒</div><h3>${res.status === 401 ? 'Sin permisos de admin' : 'Error al cargar'}</h3><p>${data.error || ''}</p></div>`;
      return;
    }

    const matches = data.matches || [];
    const totalUsers = data.totalUsers || 0;
    _trackerData = { matches, totalUsers };

    // Botón de imprimir/PDF
    const printBtn = document.getElementById('tracker-print-btn');
    if (printBtn) printBtn.style.display = matches.length > 0 ? 'inline-flex' : 'none';

    if (matches.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📭</div><h3>No hay partidos abiertos</h3><p>Todos los partidos tienen resultado.</p></div>';
      return;
    }

    const esc = (s) => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');

    container.innerHTML = matches.map(m => {
      const homeTeam = m.is_home ? m.team : m.opponent;
      const awayTeam = m.is_home ? m.opponent : m.team;
      const fecha = parseMatchDate(m.match_date).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const deadlineLabel = m.deadline_passed
        ? '<span style="background: rgba(255,51,51,0.2); color: #ff3333; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700;">⏰ PLAZO CERRADO</span>'
        : '<span style="background: rgba(16,185,129,0.2); color: #10B981; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700;">✅ PLAZO ABIERTO</span>';

      const predsList = m.predictions.length === 0
        ? '<li style="color: var(--text-muted); font-style: italic;">Nadie ha pronosticado todavía</li>'
        : m.predictions.map(p => `
            <li style="padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between;">
              <span>${esc(p.display_name)}</span>
              <strong style="font-family: 'Exo 2', monospace; color: var(--neon-red, #ff3333);">${p.home_goals} - ${p.away_goals}</strong>
            </li>`).join('');

      const missingList = m.missing.length === 0
        ? '<li style="color: #10B981;">🎉 ¡Todos han pronosticado!</li>'
        : m.missing.map(u => `<li style="padding: 4px 0; color: var(--text-secondary);">${esc(u.display_name)}</li>`).join('');

      return `
        <div class="card" style="margin-bottom: 16px;">
          <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <h3 class="card-title" style="margin: 0;">${esc(homeTeam)} vs ${esc(awayTeam)}</h3>
            ${deadlineLabel}
          </div>
          <p style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">📅 ${fecha}</p>

          <div class="tracker-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 14px;">
            <div>
              <h4 style="font-size: 13px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
                ✅ Han pronosticado (${m.predictions.length}/${totalUsers})
              </h4>
              <ul style="list-style: none; padding: 0; margin: 0;">${predsList}</ul>
            </div>
            <div>
              <h4 style="font-size: 13px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
                ⏳ Faltan (${m.missing.length})
              </h4>
              <ul style="list-style: none; padding: 0; margin: 0;">${missingList}</ul>
            </div>
          </div>
        </div>`;
    }).join('');
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p>Error al cargar seguimiento</p>';
  }
}

// Seguimiento: Excel con colores (filas=usuarios, columnas=partidos)
async function printTrackerReport() {
  showToast('Generando Excel...', 'info');

  let matches, totalUsers;
  try {
    const res = await fetchWithRetry('/api/admin/open-predictions');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error');
    matches = data.matches || [];
    totalUsers = data.totalUsers || 0;
  } catch (err) {
    showToast('Error al cargar datos para el Excel', 'error');
    return;
  }

  if (matches.length === 0) {
    showToast('No hay partidos abiertos', 'error');
    return;
  }

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const teamRank = { 'Athletic Club': 1, 'Athletic Femenino': 2, 'Bilbao Athletic': 3 };
  matches.sort((a, b) =>
    (teamRank[a.team] || 9) - (teamRank[b.team] || 9) ||
    String(a.match_date).localeCompare(String(b.match_date))
  );

  // Recopilar usuarios y pronósticos
  const allUsers = new Map();
  const predMap = {};
  matches.forEach(m => {
    m.predictions.forEach(p => {
      const k = p.username.toLowerCase();
      if (!allUsers.has(k)) allUsers.set(k, p.display_name);
      if (!predMap[k]) predMap[k] = {};
      predMap[k][m.id] = { h: p.home_goals, a: p.away_goals };
    });
    m.missing.forEach(u => {
      const k = u.username.toLowerCase();
      if (!allUsers.has(k)) allUsers.set(k, u.display_name);
    });
  });

  const sortedUsers = [...allUsers.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));

  // Cabecera de partidos
  const matchHeaders = matches.map(m => {
    const homeTeam = m.is_home ? m.team : m.opponent;
    const awayTeam = m.is_home ? m.opponent : m.team;
    const fecha = formatMatchDateForPDF(m.match_date);
    const bg = m.deadline_passed ? '#555555' : '#cc0000';
    return `<th style="background:${bg};color:#fff;border:1px solid #888;padding:5px 8px;text-align:center;font-size:10px;">${esc(homeTeam)} vs ${esc(awayTeam)}<br><span style="font-weight:normal;font-size:8px;">${fecha}${m.deadline_passed ? ' · CERRADO' : ' · ABIERTO'}</span></th>`;
  }).join('');

  // Filas de usuarios
  const dataRows = sortedUsers.map(([ukey, displayName], idx) => {
    const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8f8f8';
    const cells = matches.map(m => {
      const p = predMap[ukey] && predMap[ukey][m.id];
      if (p !== undefined) {
        return `<td style="background:#c8f7c5;color:#155724;border:1px solid #ccc;text-align:center;font-weight:700;font-size:10px;font-family:monospace;mso-number-format:'\\@';">${p.h}-${p.a}</td>`;
      }
      if (m.deadline_passed) {
        return `<td style="background:#fecaca;color:#991b1b;border:1px solid #ccc;text-align:center;font-weight:700;font-size:11px;">✗</td>`;
      }
      return `<td style="background:#fff9e6;color:#92400e;border:1px solid #ccc;text-align:center;font-size:10px;">⏳</td>`;
    }).join('');
    return `<tr><td style="background:${rowBg};border:1px solid #ddd;padding:4px 8px;font-size:10px;font-weight:600;white-space:nowrap;">${esc(displayName)}</td>${cells}</tr>`;
  }).join('');

  // Fila totales
  const totalRow = matches.map(m =>
    `<td style="background:#e0e0e0;border:1px solid #aaa;text-align:center;font-weight:700;font-size:10px;">${m.predictions.length}/${totalUsers}</td>`
  ).join('');

  const reportDate = new Date().toLocaleString('es-ES', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8">
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
<x:Name>Seguimiento</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head><body>
<table>
  <thead>
    <tr>
      <th style="background:#1e1e2e;color:#fff;border:1px solid #555;padding:6px 10px;font-size:12px;text-align:left;">🦁 BOLILLA GARRAS — Seguimiento &nbsp;·&nbsp; <span style="font-size:9px;font-weight:normal;">${esc(reportDate)} · ${totalUsers} usuarios</span></th>
      ${matchHeaders}
    </tr>
    <tr>
      <th style="background:#333;color:#fff;border:1px solid #555;padding:4px 8px;font-size:10px;text-align:left;">Jugador</th>
      ${matches.map(m => `<th style="background:#eee;color:#333;border:1px solid #bbb;padding:3px 6px;font-size:9px;text-align:center;">${m.predictions.length} pronóst.</th>`).join('')}
    </tr>
  </thead>
  <tbody>
    ${dataRows}
    <tr>
      <td style="background:#d0d0d0;border:1px solid #aaa;padding:4px 8px;font-weight:700;font-size:10px;">TOTAL</td>
      ${totalRow}
    </tr>
  </tbody>
</table>
<br>
<table><tr>
  <td style="font-size:9px;color:#555;padding:3px 6px;">Leyenda:</td>
  <td style="background:#c8f7c5;color:#155724;font-size:9px;padding:3px 10px;border:1px solid #aaa;font-weight:700;">Verde — ha pronosticado</td>
  <td style="background:#fff9e6;color:#92400e;font-size:9px;padding:3px 10px;border:1px solid #aaa;font-weight:700;">⏳ — pendiente (plazo abierto)</td>
  <td style="background:#fecaca;color:#991b1b;font-size:9px;padding:3px 10px;border:1px solid #aaa;font-weight:700;">✗ — no pronosticó (plazo cerrado)</td>
</tr></table>
</body></html>`;

  const blob = new Blob(['﻿' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bolilla-garras-seguimiento-${new Date().toISOString().split('T')[0]}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('✅ Descargado — ábrelo con Excel o Google Sheets', 'success');
}

// ==================== LEADERBOARD PDF ====================

async function printRankingOnly() {
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const win = window.open('', '_blank');
  if (!win) { showToast('Permite ventanas emergentes para exportar el PDF', 'error'); return; }
  win.document.write('<p style="font-family:sans-serif;padding:20px">Cargando clasificación...</p>');

  let leaderboard;
  try {
    const res = await fetchWithRetry('/api/leaderboard');
    leaderboard = await res.json();
  } catch (err) {
    win.close();
    showToast('Error al cargar clasificación', 'error');
    return;
  }

  if (!leaderboard.length) {
    win.close();
    showToast('No hay datos de clasificación aún', 'error');
    return;
  }

  const reportDate = new Date().toLocaleString('es-ES', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  const rows = leaderboard.map((user, i) => {
    const rank = i + 1;
    const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}`;
    const cls = rank <= 3 ? `top${rank}` : '';
    return `<tr class="${cls}">
      <td class="center">${medal}</td>
      <td>${esc(user.display_name || user.name)}</td>
      <td class="center pts">${user.total_points}</td>
      <td class="center">${user.exact_predictions} 🎯</td>
    </tr>`;
  }).join('');

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Clasificación Bolilla Garras — ${esc(reportDate)}</title>
<style>
  @page { size: A4; margin: 20mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Helvetica','Arial',sans-serif; color: #111; background: #fff; margin: 0; padding: 20px; font-size: 13px; }
  header { text-align: center; border-bottom: 3px solid #c00; padding-bottom: 14px; margin-bottom: 24px; }
  header h1 { margin: 0 0 4px 0; font-size: 24px; color: #c00; letter-spacing: 1px; }
  header .sub { font-size: 11px; color: #555; }
  table { width: 100%; border-collapse: collapse; }
  thead th { background: #c00; color: #fff; padding: 10px 12px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
  th.center, td.center { text-align: center; }
  tbody td { padding: 9px 12px; border-bottom: 1px solid #eee; font-size: 13px; }
  tbody tr:nth-child(even) { background: #fafafa; }
  tbody tr.top1 td { background: #fff8e1; font-weight: 700; font-size: 15px; }
  tbody tr.top2 td { background: #f5f5f5; font-weight: 600; font-size: 14px; }
  tbody tr.top3 td { background: #fef3e2; font-weight: 600; }
  td.pts { font-weight: 700; font-size: 15px; color: #c00; }
  footer { margin-top: 24px; text-align: center; font-size: 10px; color: #888; border-top: 1px solid #ddd; padding-top: 8px; }
  #print-btn { position: fixed; top: 12px; right: 12px; background: #c00; color: #fff; border: none; padding: 10px 16px; font-size: 13px; font-weight: 700; border-radius: 6px; cursor: pointer; z-index: 999; }
  @media print { #print-btn { display: none; } }
</style>
</head>
<body>
  <button id="print-btn">🖨️ Imprimir / Guardar como PDF</button>
  <header>
    <h1>🦁 BOLILLA GARRAS — Clasificación</h1>
    <div class="sub">Peña Garras Taldea Sestao · Generado ${esc(reportDate)}</div>
  </header>
  <table>
    <thead><tr><th class="center">Pos.</th><th>Jugador</th><th class="center">Puntos</th><th class="center">Plenos</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <footer>Bolilla Garras · ${leaderboard.length} participante${leaderboard.length === 1 ? '' : 's'}</footer>
  <script>
    document.getElementById('print-btn').addEventListener('click', function() { window.print(); });
    setTimeout(function() { window.print(); }, 400);
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

async function exportLeaderboardCSV() {
  showToast('Generando Excel...', 'info');

  let leaderboard, detail;
  try {
    const [r1, r2] = await Promise.all([
      fetchWithRetry('/api/leaderboard'),
      fetchWithRetry('/api/leaderboard/detail')
    ]);
    leaderboard = await r1.json();
    detail = await r2.json();
  } catch (err) {
    showToast('Error al cargar datos', 'error');
    return;
  }

  if (!Array.isArray(leaderboard) || !leaderboard.length) {
    showToast('No hay datos de clasificación aún', 'error');
    return;
  }

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const teamRank = { 'Athletic Club': 1, 'Athletic Femenino': 2, 'Bilbao Athletic': 3 };

  // Collect all unique finished matches
  const matchMap = new Map();
  detail.forEach(row => {
    const mk = `${row.team}|${row.opponent}|${String(row.match_date).slice(0, 13)}`;
    if (!matchMap.has(mk)) {
      const homeTeam = row.is_home ? row.team : row.opponent;
      const awayTeam = row.is_home ? row.opponent : row.team;
      matchMap.set(mk, { mk, label: `${homeTeam} vs ${awayTeam}`, date: row.match_date, team: row.team });
    }
  });

  const sortedMatches = [...matchMap.values()].sort((a, b) =>
    (teamRank[a.team] || 9) - (teamRank[b.team] || 9) || a.date.localeCompare(b.date)
  );

  // Group detail by player
  const byPlayer = {};
  detail.forEach(row => {
    const key = row.player_name.toLowerCase();
    if (!byPlayer[key]) byPlayer[key] = {};
    const mk = `${row.team}|${row.opponent}|${String(row.match_date).slice(0, 13)}`;
    byPlayer[key][mk] = row;
  });

  const th = (content, extra = '') => `<th style="background:#1e1e2e;color:#fff;border:1px solid #555;padding:5px 8px;font-size:10px;white-space:nowrap;${extra}">${content}</th>`;
  const thMatch = (content) => `<th colspan="3" style="background:#c00;color:#fff;border:1px solid #900;padding:5px 8px;font-size:10px;text-align:center;">${content}</th>`;
  const thSub   = (content) => `<th style="background:#eee;color:#333;border:1px solid #bbb;padding:3px 6px;font-size:9px;text-align:center;">${content}</th>`;

  // Match header rows
  const headerRow1 = sortedMatches.map(m => thMatch(`${esc(m.label)}<br><span style="font-weight:normal;font-size:8px;">${formatMatchDateForPDF(m.date)}</span>`)).join('');
  const headerRow2 = sortedMatches.map(() => thSub('Pron.') + thSub('Result.') + thSub('Pts')).join('');

  // Data rows
  const dataRows = leaderboard.map((user, i) => {
    const pkey = user.name.toLowerCase();
    const preds = byPlayer[pkey] || {};
    const baseTd = `border:1px solid #ddd;padding:4px 7px;`;

    const matchCells = sortedMatches.map(m => {
      const p = preds[m.mk];
      if (!p) return `<td style="${baseTd}text-align:center;font-size:9px;">—</td><td style="${baseTd}text-align:center;font-size:9px;">—</td><td style="${baseTd}text-align:center;font-size:9px;">—</td>`;
      const s = `${baseTd}text-align:center;font-size:9px;font-weight:700;mso-number-format:'\\@';`;
      return `<td style="${s}">${p.pred_home}-${p.pred_away}</td><td style="${s}">${p.real_home}-${p.real_away}</td><td style="${baseTd}text-align:center;font-size:9px;font-weight:700;">${p.points}</td>`;
    }).join('');

    return `<tr>
      <td style="${baseTd}text-align:center;font-weight:700;font-size:11px;">${i + 1}</td>
      <td style="${baseTd}font-weight:600;font-size:10px;white-space:nowrap;">${esc(user.display_name || user.name)}</td>
      <td style="${baseTd}text-align:center;font-weight:700;font-size:13px;">${user.total_points}</td>
      <td style="${baseTd}text-align:center;font-weight:600;font-size:10px;">${user.exact_predictions} 🎯</td>
      ${matchCells}
    </tr>`;
  }).join('');

  const reportDate = new Date().toLocaleString('es-ES', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8">
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
<x:Name>Clasificación</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head><body>
<table>
  <thead>
    <tr>
      <th colspan="4" style="background:#c00;color:#fff;font-size:13px;padding:8px 12px;border:1px solid #900;text-align:left;">🦁 BOLILLA GARRAS — Clasificación &nbsp;·&nbsp; <span style="font-size:10px;font-weight:normal;">${esc(reportDate)}</span></th>
      ${headerRow1}
    </tr>
    <tr>
      ${th('Pos', 'text-align:center;')}${th('Jugador')}${th('Pts', 'text-align:center;')}${th('Plenos', 'text-align:center;')}
      ${headerRow2}
    </tr>
  </thead>
  <tbody>${dataRows}</tbody>
</table>
</body></html>`;

  const blob = new Blob(['﻿' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bolilla-garras-clasificacion-${new Date().toISOString().split('T')[0]}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('✅ Descargado — ábrelo con Excel o Google Sheets', 'success');
}

// ==================== ADMIN: USERS ====================

async function loadAdminUsers() {
  const container = document.getElementById('admin-users-container');
  if (!container) return;
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/admin/users');
    const users = await res.json().catch(() => ({}));

    if (!res.ok || !Array.isArray(users)) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔒</div><h3>${res.status === 401 ? 'Sin permisos de admin' : 'Error al cargar usuarios'}</h3><p>${(users && users.error) || ''}</p></div>`;
      return;
    }

    if (users.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📭</div><h3>No hay usuarios registrados</h3></div>';
      return;
    }

    const rows = users.map(u => {
      const safeUsername = escapeHtml(String(u.username));
      const safeDisplay = escapeHtml(String(u.display_name));
      const adminBadge = u.is_admin ? '<span class="user-badge-admin">ADMIN</span>' : '';
      // 'garras'/'admin' son admin fijo por username (checkAdmin en server.js) — el
      // toggle de is_admin no cambia nada real para ellos, así que no se ofrece.
      const isFixedAdmin = ['garras', 'admin'].includes(String(u.username).toLowerCase());
      const adminToggleBtn = isFixedAdmin ? '' : (u.is_admin
        ? `<button class="btn btn-secondary btn-sm" data-action="revoke-admin"
             data-user-id="${u.id}" data-display="${safeDisplay}">
             🚫 Quitar admin
           </button>`
        : `<button class="btn btn-secondary btn-sm" data-action="grant-admin"
             data-user-id="${u.id}" data-display="${safeDisplay}">
             ⭐ Hacer admin
           </button>`);
      const participates = u.participates_predictions !== 0 && u.participates_predictions !== false;
      const participationBadge = participates ? '' : '<span class="user-badge-no-predictions">SOLO GARRAS SARIA</span>';
      const participationToggleBtn = participates
        ? `<button class="btn btn-secondary btn-sm" data-action="revoke-predictions"
             data-user-id="${u.id}" data-display="${safeDisplay}">
             🙈 No participa en pronósticos
           </button>`
        : `<button class="btn btn-secondary btn-sm" data-action="grant-predictions"
             data-user-id="${u.id}" data-display="${safeDisplay}">
             👁️ Sí participa en pronósticos
           </button>`;
      return `
        <tr data-user-id="${u.id}">
          <td data-label="Usuario">
            <strong>${safeDisplay}</strong> ${adminBadge} ${participationBadge}
            <div class="user-username">@${safeUsername}</div>
          </td>
          <td data-label="Contraseña">
            <div id="pwd-view-${u.id}" class="user-pwd-view">••••••••</div>
          </td>
          <td data-label="Acciones" class="user-actions">
            <button class="btn btn-sm btn-view-pwd" data-action="view-pwd"
              data-user-id="${u.id}" data-display="${safeDisplay}">
              🔎 Ver
            </button>
            <button class="btn btn-secondary btn-sm" data-action="rename"
              data-user-id="${u.id}" data-display="${safeDisplay}">
              ✏️ Renombrar
            </button>
            <button class="btn btn-secondary btn-sm" data-action="reset-pwd"
              data-user-id="${u.id}" data-username="${safeUsername}" data-display="${safeDisplay}">
              🔑 Resetear
            </button>
            ${adminToggleBtn}
            ${participationToggleBtn}
            <button class="btn btn-danger btn-sm" data-action="delete-user"
              data-user-id="${u.id}" data-username="${safeUsername}" data-display="${safeDisplay}">
              🗑️ Borrar
            </button>
          </td>
        </tr>`;
    }).join('');

    container.innerHTML = `
      <div class="users-table-wrapper">
        <table class="users-table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Contraseña</th>
              <th class="user-actions-col">Acciones</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;

    container.querySelectorAll('button[data-action="reset-pwd"]').forEach(btn => {
      btn.addEventListener('click', () => {
        resetUserPassword(
          parseInt(btn.dataset.userId),
          btn.dataset.username,
          btn.dataset.display
        );
      });
    });

    container.querySelectorAll('button[data-action="view-pwd"]').forEach(btn => {
      btn.addEventListener('click', () => {
        viewUserPassword(parseInt(btn.dataset.userId), btn.dataset.display, btn);
      });
    });

    container.querySelectorAll('button[data-action="rename"]').forEach(btn => {
      btn.addEventListener('click', () => {
        renameUser(parseInt(btn.dataset.userId), btn.dataset.display);
      });
    });

    container.querySelectorAll('button[data-action="delete-user"]').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteUser(
          parseInt(btn.dataset.userId),
          btn.dataset.username,
          btn.dataset.display
        );
      });
    });

    container.querySelectorAll('button[data-action="grant-admin"]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleUserAdmin(parseInt(btn.dataset.userId), btn.dataset.display, true);
      });
    });

    container.querySelectorAll('button[data-action="revoke-admin"]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleUserAdmin(parseInt(btn.dataset.userId), btn.dataset.display, false);
      });
    });

    container.querySelectorAll('button[data-action="grant-predictions"]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleUserPredictionsParticipation(parseInt(btn.dataset.userId), btn.dataset.display, true);
      });
    });

    container.querySelectorAll('button[data-action="revoke-predictions"]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleUserPredictionsParticipation(parseInt(btn.dataset.userId), btn.dataset.display, false);
      });
    });
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p>Error al cargar usuarios</p>';
  }
}

async function toggleUserAdmin(userId, displayName, makeAdmin) {
  try {
    const res = await fetchWithRetry(`/api/admin/users/${userId}/admin`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isAdmin: makeAdmin })
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      showToast(makeAdmin ? `${displayName} ahora es admin` : `${displayName} ya no es admin`, 'success');
      loadAdminUsers();
    } else {
      showToast(data.error || 'Error al cambiar el rol', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Error de conexión', 'error');
  }
}

async function toggleUserPredictionsParticipation(userId, displayName, participates) {
  try {
    const res = await fetchWithRetry(`/api/admin/users/${userId}/predictions-participation`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ participates })
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      showToast(participates
        ? `${displayName} vuelve a salir en la clasificación de pronósticos`
        : `${displayName} ya no sale en la clasificación (sigue votando en Garras Saria)`, 'success');
      loadAdminUsers();
    } else {
      showToast(data.error || 'Error al cambiar la participación', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Error de conexión', 'error');
  }
}

async function deleteUser(userId, username, displayName) {
  const msg = `¿Seguro que quieres borrar a ${displayName} (@${username})?\n\n⚠️ Esto también borrará TODOS sus pronósticos y los puntos que haya acumulado en la clasificación. No se puede deshacer.`;
  if (!confirm(msg)) return;

  try {
    const res = await fetchWithRetry(`/api/admin/users/${userId}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      const n = data.deletedPredictions || 0;
      showToast(`${displayName} borrado (${n} pronóstico${n === 1 ? '' : 's'} eliminados)`, 'success');
      loadAdminUsers();
    } else {
      showToast(data.error || 'Error al borrar usuario', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Error de conexión', 'error');
  }
}

async function renameUser(userId, currentDisplayName) {
  const newName = prompt(`Nuevo nombre visible para "${currentDisplayName}":`, currentDisplayName);
  if (newName === null) return;
  const trimmed = newName.trim();
  if (trimmed.length < 2) {
    showToast('El nombre debe tener al menos 2 caracteres', 'error');
    return;
  }
  if (trimmed === currentDisplayName) return;

  try {
    const res = await fetchWithRetry(`/api/admin/users/${userId}/display-name`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: trimmed })
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      showToast(`Renombrado a "${trimmed}"`, 'success');
      loadAdminUsers();
    } else {
      showToast(data.error || 'Error al renombrar', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Error de conexión', 'error');
  }
}

async function viewUserPassword(userId, displayName, btn) {
  const view = document.getElementById(`pwd-view-${userId}`);
  if (!view) return;

  // Si ya está mostrada, ocultar (toggle)
  if (view.dataset.revealed === '1') {
    view.textContent = '••••••••';
    view.dataset.revealed = '0';
    if (btn) btn.textContent = '🔎 Ver';
    return;
  }

  view.textContent = '…';
  try {
    const res = await fetchWithRetry(`/api/admin/users/${userId}/password`);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      view.textContent = '••••••••';
      showToast(data.error || 'Error al ver contraseña', 'error');
      return;
    }

    if (data.password === null || data.password === undefined) {
      view.textContent = '(no capturada)';
      view.title = data.message || 'Aún no disponible';
      showToast(data.message || 'Contraseña no disponible todavía', 'info');
      return;
    }

    view.textContent = data.password;
    view.dataset.revealed = '1';
    if (btn) btn.textContent = '🙈 Ocultar';
  } catch (err) {
    console.error(err);
    view.textContent = '••••••••';
    showToast('Error de conexión', 'error');
  }
}

async function resetUserPassword(userId, username, displayName) {
  const newPassword = prompt(`Nueva contraseña para ${displayName} (@${username}).\n\nSe la tendrás que comunicar tú (WhatsApp, etc.).`);
  if (newPassword === null) return;

  if (!newPassword) {
    showToast('La contraseña no puede estar vacía', 'error');
    return;
  }

  try {
    const res = await fetchWithRetry(`/api/admin/users/${userId}/password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword })
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      showToast(`Contraseña de ${displayName} actualizada`, 'success');
    } else {
      showToast(data.error || 'Error al cambiar contraseña', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Error de conexión', 'error');
  }
}

async function setResult(matchId) {
  console.log('Intentando guardar resultado para partido:', matchId);
  const homeInput = document.getElementById(`result-home-${matchId}`);
  const awayInput = document.getElementById(`result-away-${matchId}`);
  const btn = document.getElementById(`btn-save-${matchId}`);

  if (!homeInput || !awayInput) {
    console.error('Inputs no encontrados en el DOM');
    showToast('Error interno: Inputs no encontrados', 'error');
    return;
  }

  const homeGoals = homeInput.value;
  const awayGoals = awayInput.value;

  if (homeGoals === '' || awayGoals === '') {
    showToast('Introduce el resultado completo', 'warning');
    return;
  }

  const confirmed = confirm(`¿Confirmas el resultado: ${homeGoals} - ${awayGoals}?\n\nSe calcularán los puntos de todos los pronósticos.`);
  if (!confirmed) return;

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '⏳';
  }

  try {
    const res = await fetchWithRetry(`/api/matches/${matchId}/result`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        homeGoals: parseInt(homeGoals),
        awayGoals: parseInt(awayGoals)
      })
    });

    const data = await res.json();

    if (res.ok) {
      showToast('✅ Resultado guardado y puntos calculados', 'success');
      await Promise.all([loadAdminMatches(), loadMatches()]);
    } else {
      console.error('Error backend:', data);
      showToast(data.error || 'Error al guardar resultado', 'error');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '✓';
      }
    }
  } catch (err) {
    console.error('Error red:', err);
    showToast('Error de conexión al servidor', 'error');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '✓';
    }
  }
}

async function deleteMatch(matchId) {
  if (!confirm('¿Seguro que quieres eliminar este partido? Solo se pueden borrar partidos sin resultado; los finalizados no se pueden borrar para no perder la clasificación.')) return;

  const token = sessionStorage.getItem('bolilla_token') || '';
  try {
    const res = await fetch(`/api/matches/${matchId}`, {
      method: 'DELETE',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      showToast('Partido eliminado', 'success');
      loadAdminMatches();
      loadMatches();
    } else {
      showToast(data.error || 'Error al eliminar partido', 'error');
    }
  } catch (err) {
    showToast('Error al eliminar partido', 'error');
  }
}

async function executeFullSeasonReset() {
  try {
    const res = await fetchWithRetry('/api/admin/reset-full-season', { method: 'POST' });
    const data = await res.json().catch(() => ({}));

    if (res.ok && data.success) {
      const d = data.deleted || {};
      showToast(`Temporada reseteada: ${d.matches || 0} partidos, ${d.predictions || 0} pronósticos, ${d.mvp_votes || 0} votos MVP eliminados`, 'success');
      _mvpCacheClearAll();
      await Promise.all([
        loadAdminStats(),
        loadAdminMatches(),
        (currentUser && currentUser.isAdmin) ? loadGarrasSaria() : Promise.resolve()
      ]);
    } else {
      showToast(data.error || 'Error al resetear la temporada', 'error');
    }
  } catch (err) {
    showToast('Error al resetear la temporada', 'error');
  }
}

// ==================== UTILS ====================

function showAuthError(message) {
  const authErrorEl = document.getElementById('auth-error');
  if (!authErrorEl) {
    console.error('auth-error element not found');
    showToast(message, 'error');
    return;
  }
  authErrorEl.textContent = message;
  authErrorEl.style.display = 'block';
  authErrorEl.classList.add('show');
  setTimeout(() => {
    authErrorEl.classList.remove('show');
    authErrorEl.style.display = 'none';
  }, 5000);
}

function hideAuthError() {
  const authErrorEl = document.getElementById('auth-error');
  if (authErrorEl) {
    authErrorEl.classList.remove('show');
    authErrorEl.style.display = 'none';
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  // Add icon based on type
  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ==================== MATCH EDITING (ADMIN) ====================

function toggleEditMatch(matchId) {
  const editForm = document.getElementById(`edit-form-${matchId}`);
  if (!editForm) return;

  editForm.style.display = editForm.style.display === 'none' ? 'block' : 'none';
}

async function saveMatchEdit(matchId) {
  const matchDate = document.getElementById(`edit-date-${matchId}`).value;
  const deadline = document.getElementById(`edit-deadline-${matchId}`).value;

  if (!matchDate || !deadline) {
    showToast('Completa todos los campos', 'error');
    return;
  }

  const token = sessionStorage.getItem('bolilla_token') || '';
  try {
    const res = await fetch(`/api/matches/${matchId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        matchDate,
        deadline
      })
    });

    const data = await res.json();

    if (res.ok) {
      showToast('Partido actualizado correctamente', 'success');
      toggleEditMatch(matchId);
      loadAdminMatches();
      loadMatches(); // Refresh predictions tab too
    } else {
      showToast(data.error || 'Error al actualizar partido', 'error');
    }
  } catch (err) {
    showToast('Error de conexión', 'error');
  }
}

// ==================== ADMIN STATISTICS ====================

async function loadAdminStats() {
  const container = document.getElementById('admin-stats-container');
  if (!container) return;

  container.innerHTML = '<div class="stats-loading"><div class="spinner"></div></div>';

  const token = sessionStorage.getItem('bolilla_token') || '';
  try {
    const res = await fetch('/api/admin/stats', {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    const stats = await res.json();

    if (!res.ok) {
      container.innerHTML = '<p style="color: var(--error); text-align: center;">Error al cargar estadísticas</p>';
      return;
    }

    const { totalUsers, upcomingMatches, usersWithoutPredictions } = stats;

    container.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 20px;">
        <!-- Total Users Card -->
        <div style="padding: 20px; background: var(--bg-tertiary); border-radius: var(--radius-lg); border: 1px solid rgba(255,255,255,0.06);">
          <h4 style="margin-bottom: 12px; color: var(--text-secondary); font-size: 14px;">👥 Usuarios Activos</h4>
          <div style="font-size: 48px; font-weight: 800; color: var(--neon-green);">${totalUsers}</div>
        </div>

        <!-- Upcoming Matches Participation -->
        <div style="padding: 20px; background: var(--bg-tertiary); border-radius: var(--radius-lg); border: 1px solid rgba(255,255,255,0.06); grid-column: 1 / -1;">
          <h4 style="margin-bottom: 16px; color: var(--text-secondary); font-size: 14px;">📊 Participación en Próximos Partidos</h4>
          ${upcomingMatches.length === 0 ? '<p style="color: var(--text-muted);">No hay partidos próximos</p>' : upcomingMatches.map(m => {
      const homeTeam = escapeHtml(m.is_home ? m.team : m.opponent);
      const awayTeam = escapeHtml(m.is_home ? m.opponent : m.team);
      const barColor = m.participation >= 80 ? 'var(--success)' : m.participation >= 50 ? 'var(--warning)' : 'var(--error)';

      return `
              <div style="margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                  <span style="font-size: 13px; font-weight: 600;">${homeTeam} vs ${awayTeam}</span>
                  <span style="font-size: 12px; color: var(--text-secondary);">${m.predictions_count}/${totalUsers} (${m.participation}%)</span>
                </div>
                <div style="height: 8px; background: rgba(255,255,255,0.05); border-radius: 4px; overflow: hidden;">
                  <div style="height: 100%; width: ${m.participation}%; background: ${barColor}; transition: width 0.3s ease;"></div>
                </div>
              </div>
            `;
    }).join('')}
        </div>

        <!-- Users Without Predictions -->
        <div style="padding: 20px; background: var(--bg-tertiary); border-radius: var(--radius-lg); border: 1px solid rgba(255,255,255,0.06); grid-column: 1 / -1;">
          <h4 style="margin-bottom: 12px; color: var(--text-secondary); font-size: 14px;">⚠️ Usuarios sin Pronósticos (Top 10)</h4>
          ${usersWithoutPredictions.length === 0
        ? '<p style="color: var(--success);">¡Todos los usuarios han pronosticado! 🎉</p>'
        : `<div style="display: flex; flex-wrap: wrap; gap: 8px;">${usersWithoutPredictions.map(u =>
          `<span style="padding: 6px 12px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 16px; font-size: 12px; color: var(--error);">${escapeHtml(u.display_name)}</span>`
        ).join('')}</div>`
      }
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<p style="color: var(--error); text-align: center;">Error de conexión</p>';
  }
}

// ==================== ADMIN: VER Y BORRAR PRONÓSTICOS ====================

async function togglePredictions(matchId) {
  const panel = document.getElementById(`preds-panel-${matchId}`);
  if (!panel) return;

  // Toggle: si ya está visible, lo ocultamos
  if (panel.style.display !== 'none') {
    panel.style.display = 'none';
    return;
  }

  // Mostrar y cargar
  panel.style.display = 'block';
  const listEl = document.getElementById(`preds-list-${matchId}`);
  listEl.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry(`/api/admin/matches/${matchId}/predictions`);
    const preds = await res.json();

    if (!Array.isArray(preds) || preds.length === 0) {
      listEl.innerHTML = '<p style="color: var(--text-muted); font-size: 13px; text-align: center; padding: 12px;">Sin pronósticos todavía</p>';
      return;
    }

    listEl.innerHTML = `
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <thead>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.08);">
            <th style="text-align: left; padding: 6px 8px; color: var(--text-secondary); font-weight: 600;">Jugador</th>
            <th style="text-align: center; padding: 6px 8px; color: var(--text-secondary); font-weight: 600;">Pronóstico</th>
            <th style="text-align: center; padding: 6px 8px; color: var(--text-secondary); font-weight: 600;">Puntos</th>
            <th style="text-align: center; padding: 6px 8px; color: var(--text-secondary); font-weight: 600;">Borrar</th>
          </tr>
        </thead>
        <tbody>
          ${preds.map(p => `
            <tr id="pred-row-${p.id}" style="border-bottom: 1px solid rgba(255,255,255,0.04);">
              <td style="padding: 8px; font-weight: 600; color: var(--text-primary);">${p.player_name}</td>
              <td style="padding: 8px; text-align: center; font-family: 'Exo 2', sans-serif; color: #00F5A0;">${p.home_goals} - ${p.away_goals}</td>
              <td style="padding: 8px; text-align: center; color: #FFD700;">${p.points !== null ? p.points + ' pts' : '—'}</td>
              <td style="padding: 8px; text-align: center;">
                <button id="del-pred-${p.id}" class="btn btn-danger btn-sm" style="padding: 4px 10px; font-size: 11px;">🗑️</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    // Attach delete listeners
    preds.forEach(p => {
      const delBtn = document.getElementById(`del-pred-${p.id}`);
      if (delBtn) delBtn.addEventListener('click', () => deletePrediction(p.id, p.player_name, matchId));
    });

  } catch (err) {
    listEl.innerHTML = '<p style="color: var(--error);">Error al cargar pronósticos</p>';
    console.error(err);
  }
}

async function deletePrediction(predId, playerName, matchId) {
  const confirmed = confirm(`⚠️ ¿Borrar el pronóstico de "${playerName}"?\n\nEl jugador podrá volver a pronosticar si el plazo no ha cerrado.`);
  if (!confirmed) return;

  try {
    const token = sessionStorage.getItem('bolilla_token') || '';
    const res = await fetch(`/api/admin/predictions/${predId}`, {
      method: 'DELETE',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });

    if (res.ok) {
      // Eliminar fila del DOM sin recargar
      const row = document.getElementById(`pred-row-${predId}`);
      if (row) {
        row.style.transition = 'opacity 0.3s ease';
        row.style.opacity = '0';
        setTimeout(() => row.remove(), 300);
      }
      showToast(`Pronóstico de ${playerName} borrado`, 'success');
    } else {
      const data = await res.json();
      showToast(data.error || 'Error al borrar pronóstico', 'error');
    }
  } catch (err) {
    showToast('Error de conexión', 'error');
    console.error(err);
  }
}

// ==================== GARRAS SARIA — CACHE IN-MEMORY (TTL 5 min) ====================
const _mvpCache = {};
let _mvpHistoryMatches = [];
let _mvpSelections = new Map(); // matchId -> playerId — fuente de verdad de la selección (no la clase CSS .selected)
function _mvpCacheGet(key) {
  const e = _mvpCache[key];
  if (!e || Date.now() - e.ts > 5 * 60 * 1000) { delete _mvpCache[key]; return null; }
  return e.data;
}
function _mvpCacheSet(key, data) { _mvpCache[key] = { data, ts: Date.now() }; }
function _mvpCacheClear(...keys) { keys.forEach(k => delete _mvpCache[k]); }
function _mvpCacheClearAll() { _mvpCacheClear('mvp_history_masculino', 'mvp_history_femenino', 'mvp_ranking'); }

// ==================== GARRAS SARIA (MVP por partido) ====================

const GARRAS_SUBS = ['votacion', 'historial', 'ranking', 'gestion'];
let _garrasSub = 'votacion';
let _garrasHistoryCat = 'masculino';
let _garrasRankingCat = 'masculino';
let _garrasUiReady = false;

// Temporada en curso a partir de la fecha (arranca en julio): "26/27"
function _garrasSeasonLabel() {
  const now = new Date();
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return String(y).slice(-2) + '/' + String(y + 1).slice(-2);
}

// Listeners de la pestaña: se montan una sola vez (el HTML de los contenedores es fijo)
function _initGarrasUi() {
  if (_garrasUiReady) return;
  _garrasUiReady = true;

  const select = document.getElementById('garras-subnav');
  if (select) select.addEventListener('change', () => showGarrasSub(select.value));

  const bindPills = (id, onPick) => {
    const box = document.getElementById(id);
    if (!box) return;
    box.addEventListener('click', e => {
      const pill = e.target.closest('.garras-pill');
      if (!pill) return;
      box.querySelectorAll('.garras-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      onPick(pill.dataset.category);
    });
  };
  bindPills('garras-history-pills', cat => { _garrasHistoryCat = cat; loadMvpHistory(); });
  bindPills('garras-ranking-pills', cat => { _garrasRankingCat = cat; loadMvpRanking(); });

  // Un único listener para "Descargar imagen" (antes se acumulaba uno por cada recarga del historial)
  const history = document.getElementById('garras-history-section');
  if (history) history.addEventListener('click', e => {
    const btn = e.target.closest('.garras-history-export-btn');
    if (btn) exportMatchResult(_mvpHistoryMatches[parseInt(btn.dataset.exportIdx)]);
  });

  ['garras-quick-container', 'garras-admin-container'].forEach(id => {
    const c = document.getElementById(id);
    if (c) c.addEventListener('click', _mvpAdminClick);
  });
}

// La opción "Gestión" solo existe en el desplegable para admins
function _syncGarrasGestionOption() {
  const select = document.getElementById('garras-subnav');
  if (!select) return;
  const isAdmin = !!(currentUser && currentUser.isAdmin);
  const existing = select.querySelector('option[value="gestion"]');
  if (isAdmin && !existing) {
    const opt = document.createElement('option');
    opt.value = 'gestion';
    opt.textContent = '⚙️ Gestión';
    select.appendChild(opt);
  } else if (!isAdmin && existing) {
    select.removeChild(existing);
  }
}

// Muestra una subpestaña y carga solo sus datos
function showGarrasSub(sub) {
  const isAdmin = !!(currentUser && currentUser.isAdmin);
  if (GARRAS_SUBS.indexOf(sub) === -1 || (sub === 'gestion' && !isAdmin)) sub = 'votacion';
  _garrasSub = sub;

  const select = document.getElementById('garras-subnav');
  if (select) select.value = sub;
  GARRAS_SUBS.forEach(k => {
    const el = document.getElementById('garras-sub-' + k);
    if (el) el.style.display = k === sub ? 'block' : 'none';
  });

  if (sub === 'votacion') {
    const quick = document.getElementById('garras-quick-admin');
    if (quick) quick.style.display = isAdmin ? 'block' : 'none';
    return Promise.all([isAdmin ? loadMvpAdmin('quick') : null, loadMvpVoteSection()]);
  }
  if (sub === 'historial') return loadMvpHistory();
  if (sub === 'ranking') return loadMvpRanking();
  return loadMvpAdmin('full');
}

async function loadGarrasSaria() {
  _initGarrasUi();
  _syncGarrasGestionOption();
  await showGarrasSub(_garrasSub);
}

async function loadMvpVoteSection() {
  const section = document.getElementById('garras-vote-section');
  if (!section) return;
  section.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/mvp/active');
    if (!res.ok) throw new Error(`API ${res.status}`);
    const matches = await res.json();
    if (!Array.isArray(matches)) throw new Error('Respuesta inesperada');

    if (matches.length === 0) {
      section.innerHTML = `
        <div class="garras-no-vote card">
          <div class="garras-no-vote-icon">🔒</div>
          <h3>No hay votación activa</h3>
          <p>El admin abrirá la votación tras cada partido.</p>
        </div>`;
      return;
    }

    let html = '';
    for (const match of matches) {
      const homeTeam = match.is_home ? match.team : match.opponent;
      const awayTeam = match.is_home ? match.opponent : match.team;
      const label = `${escapeHtml(homeTeam)} vs ${escapeHtml(awayTeam)}`;
      const fecha = parseMatchDate(match.match_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const categoryLabel = match.category === 'masculino' ? '⚽ Masculino' : '⚽ Femenino';
      html += `
        <div class="card mvp-match-card" data-match-id="${match.id}">
          <div class="mvp-match-header">
            <div class="mvp-match-title">${label}</div>
            <div class="mvp-match-meta">${categoryLabel} · ${fecha}</div>
          </div>
          ${renderMvpVoteBlock(match)}
        </div>`;
    }
    section.innerHTML = html;
    _mvpSelections.clear();

    const pendingMatchIds = [];
    matches.forEach(match => {
      if (match.userVote) return;
      pendingMatchIds.push(match.id);
      const card = section.querySelector(`[data-match-id="${match.id}"]`);
      if (!card) return;
      card.querySelectorAll('.garras-player-card').forEach(playerCard => {
        playerCard.addEventListener('click', () => {
          card.querySelectorAll('.garras-player-card').forEach(c => c.classList.remove('selected'));
          playerCard.classList.add('selected');
          _mvpSelections.set(match.id, parseInt(playerCard.dataset.playerId));
        });
      });
    });

    if (pendingMatchIds.length > 0) {
      const voteAllBtn = document.createElement('button');
      voteAllBtn.className = 'garras-vote-btn';
      voteAllBtn.style.cssText = 'margin-top:16px;';
      voteAllBtn.textContent = 'VOTAR';
      voteAllBtn.addEventListener('click', () => submitAllMvpVotes(pendingMatchIds, voteAllBtn));
      section.appendChild(voteAllBtn);
    }

  } catch (err) {
    console.error('loadMvpVoteSection error:', err);
    section.innerHTML = `
      <div class="card" style="text-align:center; padding: 32px 20px;">
        <div style="font-size:48px; margin-bottom:12px;">⚠️</div>
        <h3 style="margin-bottom:8px;">Error al cargar la votación</h3>
        <p style="color:var(--text-secondary); margin-bottom:20px; font-size:14px;">
          La base de datos puede estar despertando. Inténtalo de nuevo en unos segundos.
        </p>
        <button class="btn btn-secondary" onclick="loadMvpVoteSection()" style="margin: 0 auto;">
          🔄 Reintentar
        </button>
      </div>`;
  }
}

function renderMvpVoteBlock(match) {
  const isLocked = !!match.userVote;
  const lockedMsg = isLocked
    ? `<div class="garras-voted-msg">
        ${renderPlayerAvatar(match.userVote.player_name, 'garras-avatar-frame-sm')}
        <span>✅ Has votado a <strong>${escapeHtml(match.userVote.player_name)}</strong>${match.userVote.dorsal ? ` <span class="mvp-dorsal">#${match.userVote.dorsal}</span>` : ''}</span>
      </div>`
    : '';
  const cards = match.players.map(p => {
    const isSelected = (match.userVote && match.userVote.player_id) === p.id;
    const lockClass = isLocked ? 'voted-lock' : '';
    const selectedClass = isSelected ? 'selected voted-choice' : '';
    return `<div class="garras-player-card ${lockClass} ${selectedClass}" data-player-id="${p.id}">
      ${renderPlayerAvatar(p.name, 'garras-avatar-frame-vote')}
      <span class="garras-player-name">${escapeHtml(p.name)}${p.dorsal ? ` <span class="mvp-dorsal">#${p.dorsal}</span>` : ''}</span>
    </div>`;
  }).join('');
  return `
    <div class="mvp-vote-block">
      ${lockedMsg}
      <div class="garras-players-grid">${cards}</div>
    </div>`;
}

async function submitMvpVote(matchId, playerId) {
  try {
    const res = await fetchWithRetry(`/api/mvp/${matchId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player_id: playerId })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) return { success: false, error: 'Sesión caducada — cierra sesión y vuelve a entrar' };
    if (!res.ok) return { success: false, error: data.error || `Error del servidor (${res.status})` };
    return { success: !!data.success, error: data.success ? null : (data.error || 'Respuesta inesperada del servidor') };
  } catch (err) {
    console.error('submitMvpVote error:', matchId, playerId, err);
    return { success: false, error: 'Sin conexión — revisa tu internet' };
  }
}

async function submitAllMvpVotes(matchIds, btn) {
  const votes = matchIds
    .filter(matchId => _mvpSelections.has(matchId))
    .map(matchId => ({ matchId, playerId: _mvpSelections.get(matchId) }));

  if (votes.length === 0) {
    showToast('Selecciona al menos un jugador', 'error');
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Votando…'; }

  let saved = 0;
  const errorMsgs = new Set();
  for (const { matchId, playerId } of votes) {
    const result = await submitMvpVote(matchId, playerId);
    if (result.success) saved++;
    else errorMsgs.add(result.error);
  }

  if (saved > 0) showToast(`${saved} voto${saved > 1 ? 's' : ''} registrado${saved > 1 ? 's' : ''}`, 'success');
  if (errorMsgs.size > 0) showToast([...errorMsgs].join(' · '), 'error');
  await loadMvpVoteSection();
}

async function loadMvpHistory() {
  const section = document.getElementById('garras-history-section');
  if (!section) return;
  const cat = _garrasHistoryCat;
  try {
    let matches = _mvpCacheGet('mvp_history_' + cat);
    if (!matches) {
      section.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
      const res = await fetchWithRetry('/api/mvp/history?category=' + cat);
      if (!res.ok) throw new Error(`API ${res.status}`);
      matches = await res.json();
      if (!Array.isArray(matches)) throw new Error('Respuesta inesperada');
      _mvpCacheSet('mvp_history_' + cat, matches);
    }
    if (cat !== _garrasHistoryCat) return; // el usuario cambió de píldora mientras cargaba
    if (matches.length === 0) {
      section.innerHTML = `<div class="garras-no-vote card"><div class="garras-no-vote-icon">📋</div><h3>Sin partidos todavía</h3><p>Aún no hay votaciones cerradas de ${cat === 'femenino' ? 'Athletic Femenino' : 'Athletic Club'}.</p></div>`;
      _mvpHistoryMatches = [];
      return;
    }

    _mvpHistoryMatches = matches;
    const MEDALS = ['🥇', '🥈', '🥉'];

    const renderMatch = (match, idx) => {
      const homeTeam = match.is_home ? match.team : match.opponent;
      const awayTeam = match.is_home ? match.opponent : match.team;
      const label = `${escapeHtml(homeTeam)} vs ${escapeHtml(awayTeam)}`;
      const fecha = parseMatchDate(match.match_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
      const isFem = match.team === 'Athletic Femenino';
      const catBadge = isFem
        ? '<span class="garras-badge-cat fem">👟 Femenino</span>'
        : '<span class="garras-badge-cat masc">⚽ Masculino</span>';
      const rows = (match.results || []).map((p, i) => {
        const medal = i < 3 ? MEDALS[i] : `${i + 1}.`;
        const rankClass = i === 0 ? 'rank-gold' : i === 1 ? 'rank-silver' : i === 2 ? 'rank-bronze' : 'rank-rest';
        return `<div class="garras-hrow ${rankClass}">
          <span class="garras-hrow-medal">${medal}</span>
          ${renderPlayerAvatar(p.name, 'garras-avatar-frame-sm')}
          <span class="garras-hrow-name">${escapeHtml(p.name)}${p.dorsal ? ` <span class="mvp-dorsal">#${p.dorsal}</span>` : ''}</span>
          <span class="garras-hrow-votes">${p.votes} voto${parseInt(p.votes) === 1 ? '' : 's'}</span>
        </div>`;
      }).join('');
      const exportBtn = (currentUser && currentUser.isAdmin)
        ? `<button class="garras-history-export-btn" data-export-idx="${idx}">📥 Descargar imagen</button>`
        : '';
      return `<div class="card garras-history-match">
        <div class="garras-history-match-head">
          <div class="garras-history-match-title">${label}</div>
          <div class="garras-history-match-meta">${catBadge}<span>·</span><span>${fecha}</span></div>
        </div>
        <div class="garras-hrows">${rows || '<span style="color:var(--text-secondary);font-size:13px;">Sin votos registrados</span>'}</div>
        ${exportBtn}
      </div>`;
    };

    section.innerHTML = matches.map((m, i) => renderMatch(m, i)).join('');
  } catch (err) {
    section.innerHTML = '<p style="color:var(--text-secondary);text-align:center;padding:16px;font-size:13px;">Error al cargar el historial. Recarga el tab.</p>';
    console.error(err);
  }
}

async function loadMvpRanking() {
  const section = document.getElementById('garras-ranking-section');
  if (!section) return;
  try {
    const cat = _garrasRankingCat;
    let rankData = _mvpCacheGet('mvp_ranking');
    if (!rankData) {
      section.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
      const res = await fetchWithRetry('/api/mvp/ranking');
      if (!res.ok) throw new Error(`API ${res.status}`);
      rankData = await res.json();
      if (!rankData || !Array.isArray(rankData.masculino) || !Array.isArray(rankData.femenino)) throw new Error('Respuesta inesperada');
      _mvpCacheSet('mvp_ranking', rankData);
    }
    if (cat !== _garrasRankingCat) return; // el usuario cambió de píldora mientras cargaba
    const players = rankData[cat];
    if (players.length === 0) {
      section.innerHTML = `<div class="garras-no-vote card"><div class="garras-no-vote-icon">🏆</div><h3>Sin ranking todavía</h3><p>Aún no hay votaciones cerradas de ${cat === 'femenino' ? 'Athletic Femenino' : 'Athletic Club'}.</p></div>`;
      return;
    }

    const renderTable = (players) => {
      const rows = players.map((p, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
        return `<tr>
          <td class="garras-rank-pos">${medal}</td>
          <td class="garras-rank-name">
            <div class="garras-rank-name-wrap">
              ${renderPlayerAvatar(p.name, 'garras-avatar-frame-sm')}
              <span>${escapeHtml(p.name)}${p.dorsal ? ` <span class="mvp-dorsal">#${p.dorsal}</span>` : ''}</span>
            </div>
          </td>
          <td class="garras-rank-wins">${p.partidos_ganados}</td>
          <td class="garras-rank-votes">${p.total_votes}</td>
        </tr>`;
      }).join('');
      return `
        <div class="garras-ranking-block">
          <table class="garras-rank-table">
            <thead><tr><th>#</th><th>Jugador/a</th><th>🏅 Partidos</th><th>Votos</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    };

    section.innerHTML = `
      <div class="card">
        <div class="card-header"><h3 class="card-title">🏆 Ranking Temporada ${_garrasSeasonLabel()}</h3></div>
        ${renderTable(players)}
      </div>`;
  } catch (err) {
    section.innerHTML = '<p style="color:var(--text-secondary);text-align:center;padding:16px;font-size:13px;">Error al cargar el ranking. Recarga el tab.</p>';
    console.error(err);
  }
}

// ---- Export: tarjeta de resultados por partido ----

// Plantilla fija del podio Garras Saria (public/assets/garras-saria-podio-template.png,
// 1402x1122): fondo de estadio + header con escudo/texto de la peña + trofeo + tarjetas
// (rectángulo negro sólido con borde oro/plata/bronce) + insignia numerada + pedestales
// con laurel, todo genérico y ya dibujado en la imagen — plantilla en blanco, sin ningún
// dato de ejemplo (ni fotos, ni título, ni fecha, ni nombres/dorsales/votos), así que no
// hay nada que tapar: solo dibujar encima. Cada tarjeta es UN rectángulo negro continuo;
// `photoH` marca dónde termina la zona de foto (arriba) y empieza la de nombre/dorsal/
// votos (abajo), dentro del mismo marco. Coordenadas medidas a píxel sobre la plantilla
// (no se recalculan por proporción — si se cambia la imagen, remedir con el mismo método:
// dibujar una rejilla de 50px sobre un <canvas> y leer los bordes de color de cada tarjeta).
const PODIUM_TEMPLATE_W = 1402, PODIUM_TEMPLATE_H = 1122;
const PODIUM_TEMPLATE_SLOTS = [
  { idx: 0, frame: { x: 548, y: 424, w: 302, h: 479 }, photoH: 384, nameY: 838, votesY: 880, nameColor: '#fbbf24' },  // oro (ganador)
  { idx: 1, frame: { x: 194, y: 548, w: 260, h: 390 }, photoH: 300, nameY: 878, votesY: 915, nameColor: '#f1f5f9' },  // plata
  { idx: 2, frame: { x: 958, y: 562, w: 236, h: 375 }, photoH: 288, nameY: 880, votesY: 917, nameColor: '#f59e0b' },  // bronce
];

async function exportMatchResult(match) {
  if (!match) return;
  showToast('Generando imagen...', 'success');

  const homeTeam = match.is_home ? match.team : match.opponent;
  const awayTeam = match.is_home ? match.opponent : match.team;
  const matchLabel = `${homeTeam} vs ${awayTeam}`;
  const fecha = parseMatchDate(match.match_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const isFem = match.team === 'Athletic Femenino';
  const catLabel = isFem ? 'Athletic Femenino' : 'Athletic Club';
  const results = match.results || [];

  const W = PODIUM_TEMPLATE_W, H = PODIUM_TEMPLATE_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (results.length === 0) {
    // Sin votos: no tiene sentido la plantilla del podio (deja 3 huecos vacíos) —
    // tarjeta simple de aviso en el mismo lenguaje visual (fondo oscuro + logo).
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d0d18'); bg.addColorStop(1, '#180808');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    try {
      const logo = await _loadImage('/assets/garras-logo.png');
      ctx.drawImage(logo, W / 2 - 60, 120, 120, 120);
    } catch { /* decorativo */ }
    ctx.font = 'bold 26px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(matchLabel, W / 2, 300);
    ctx.font = '20px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`${catLabel}  ·  ${fecha}`, W / 2, 340);
    ctx.font = '22px -apple-system, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('Sin votos registrados', W / 2, 420);
  } else {
    const template = await _loadImage('/assets/garras-saria-podio-template.png');
    ctx.drawImage(template, 0, 0, W, H);

    // Título del partido + categoría/fecha — la plantilla no reserva hueco para esto
    // (está en blanco), así que se dibuja un panel propio, opaco, entre la línea roja
    // del header y el trofeo.
    ctx.fillStyle = '#050b16';
    _rrPath(ctx, W / 2 - 480, 246, 960, 88, 16); ctx.fill();

    ctx.textAlign = 'center';
    let mFont = 42;
    ctx.font = `bold ${mFont}px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif`;
    while (ctx.measureText(matchLabel).width > 780 && mFont > 20) {
      mFont--;
      ctx.font = `bold ${mFont}px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif`;
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(matchLabel, W / 2, 288);

    ctx.font = '20px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${catLabel}  ·  ${fecha}`, W / 2, 320);

    for (const slot of PODIUM_TEMPLATE_SLOTS) {
      const p = results[slot.idx];
      const f = slot.frame;

      if (!p) {
        // Puesto sin datos (menos de 3 votantes): la plantilla ya deja esa tarjeta en
        // negro sólido y el panel de texto vacío, así que no hace falta dibujar nada.
        continue;
      }

      // Foto (mismo recorte "pecho arriba" que el resto de la app) — solo ocupa la zona
      // superior del marco (photoH); el resto queda para nombre/dorsal/votos.
      const photoH = slot.photoH;
      ctx.save();
      ctx.beginPath(); ctx.rect(f.x, f.y, f.w, photoH); ctx.clip();
      let drewPhoto = false;
      // Export a resolución completa: WebP original, o el PNG original si no hay WebP
      const photoRaw = _getPlayerPhotoUrlRaw(p.name);
      const photoRel = (photoRaw && !_webpOk) ? photoRaw.replace(/\.webp$/, '.png') : photoRaw;
      if (photoRel) {
        try {
          const img = await _loadImage('/' + photoRel);
          const iw = img.naturalWidth;
          const sWidth = iw * 0.5;
          const sHeight = sWidth * (photoH / f.w);
          const sx = iw * 0.25 + iw * getPlayerCropOffsetX(p.name);
          ctx.drawImage(img, sx, 0, sWidth, sHeight, f.x, f.y, f.w, photoH);
          drewPhoto = true;
        } catch { /* si falla la carga, cae al fallback de iniciales */ }
      }
      if (!drewPhoto) {
        ctx.fillStyle = playerAvatarColor(p.name);
        ctx.fillRect(f.x, f.y, f.w, photoH);
        ctx.font = `bold ${Math.round(f.w * 0.34)}px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif`;
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getInitials(p.name), f.x + f.w / 2, f.y + photoH / 2 + 1);
        ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();

      // Nombre + dorsal (auto-shrink) — "Nombre #9", sobre el panel oscuro ya horneado
      const cx = f.x + f.w / 2;
      let pFont = slot.idx === 0 ? 26 : 20;
      const dorsalSuffix = p.dorsal ? ` #${p.dorsal}` : '';
      const fontMain = () => `bold ${pFont}px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif`;
      const fontSuffix = () => `${Math.round(pFont * 0.65)}px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif`;
      const maxNameW = f.w - 10;
      const measure = () => {
        ctx.font = fontMain();
        const nameW = ctx.measureText(p.name).width;
        ctx.font = fontSuffix();
        const suffixW = ctx.measureText(dorsalSuffix).width;
        return { nameW, suffixW, total: nameW + suffixW };
      };
      let m = measure();
      while (m.total > maxNameW && pFont > 11) {
        pFont--; m = measure();
      }
      const nameStartX = cx - m.total / 2;
      ctx.textAlign = 'left';
      ctx.font = fontMain();
      ctx.fillStyle = slot.nameColor;
      ctx.fillText(p.name, nameStartX, slot.nameY);
      if (dorsalSuffix) {
        ctx.font = fontSuffix();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillText(dorsalSuffix, nameStartX + m.nameW, slot.nameY);
      }

      // Votos
      ctx.textAlign = 'center';
      ctx.font = '18px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(`${p.votes} voto${parseInt(p.votes) === 1 ? '' : 's'}`, cx, slot.votesY);
    }

    // Footer — la plantilla no trae URL de pie, se añade aquí
    ctx.textAlign = 'center';
    ctx.font = '13px -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('bolilla-garras-kwz7.vercel.app', W / 2, H - 22);
  }

  // Download or open (iOS vs rest)
  const dataURL = canvas.toDataURL('image/png');
  const slug = `${homeTeam}-vs-${awayTeam}`.replace(/\s+/g, '-').replace(/[^a-zA-ZÀ-ÿ0-9-]/g, '').slice(0, 40);
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Garras Saria</title><style>body{margin:0;background:#000;display:flex;justify-content:center}img{max-width:100%;display:block}</style></head><body><img src="${dataURL}"></body></html>`);
      win.document.close();
      showToast('Mantén pulsada la imagen para guardarla', 'success');
    }
  } else {
    const a = document.createElement('a');
    a.download = `garras-saria-${slug}.png`;
    a.href = dataURL;
    a.click();
    showToast('Imagen descargada ✅', 'success');
  }
}

function _loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function _rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ---- Admin: MVP voting panel ----

// mode 'quick' (pestaña Votación): solo abiertos y pendientes de abrir, el resto plegado.
// mode 'full' (pestaña Gestión): todos los partidos.
async function loadMvpAdmin(mode) {
  const isQuick = mode === 'quick';
  const container = document.getElementById(isQuick ? 'garras-quick-container' : 'garras-admin-container');
  if (!container) return;
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const res = await fetchWithRetry('/api/mvp/admin/matches');
    if (!res.ok) throw new Error(`Error ${res.status}`);
    const matches = await res.json();
    if (!Array.isArray(matches)) throw new Error('Respuesta inesperada');

    if (matches.length === 0) {
      container.innerHTML = '<p class="garras-empty">No hay partidos del Athletic o Athletic Femenino registrados.</p>';
      return;
    }

    const renderAdminItem = m => {
      const homeTeam = m.is_home ? m.team : m.opponent;
      const awayTeam = m.is_home ? m.opponent : m.team;
      const label = `${escapeHtml(homeTeam)} vs ${escapeHtml(awayTeam)}`;
      const fecha = parseMatchDate(m.match_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
      const isFem = m.team === 'Athletic Femenino';
      const statusBadge = m.mvp_voting_open
        ? '<span class="garras-badge open">Abierta</span>'
        : parseInt(m.vote_count) > 0
          ? '<span class="garras-badge closed">Cerrada</span>'
          : '<span class="garras-badge pending">Sin votación</span>';
      const openBtn = !m.mvp_voting_open
        ? `<button class="btn btn-primary btn-sm mvp-btn-abrir" data-match-id="${m.id}" data-is-fem="${isFem}">▶ Abrir</button>` : '';
      const closeBtn = m.mvp_voting_open
        ? `<button class="btn btn-danger btn-sm mvp-btn-cerrar" data-match-id="${m.id}">■ Cerrar</button>` : '';
      return `
        <div class="garras-admin-item" data-match-id="${m.id}">
          <div class="garras-admin-item-info">
            <span class="garras-admin-label">${label}</span>
            ${statusBadge}
            <span class="garras-admin-votes">${fecha} · ${m.vote_count} votos</span>
          </div>
          <div class="garras-admin-item-actions">${openBtn}${closeBtn}</div>
        </div>`;
    };

    const renderList = list => {
      const masc = list.filter(m => m.team !== 'Athletic Femenino');
      const fem = list.filter(m => m.team === 'Athletic Femenino');
      const renderGroup = (group, title) => group.length === 0 ? '' : `
        <div class="garras-admin-group">
          <div class="garras-admin-group-title">${title}</div>
          ${group.map(renderAdminItem).join('')}
        </div>`;
      return `<div class="garras-admin-list">
        ${renderGroup(masc, '⚽ Masculino')}
        ${renderGroup(fem, '👟 Femenino')}
      </div>`;
    };

    // Cerrada = votación terminada con votos; el resto (abierta o sin votación) sigue en juego
    const isClosed = m => !m.mvp_voting_open && parseInt(m.vote_count) > 0;
    let body;
    if (isQuick) {
      const active = matches.filter(m => !isClosed(m));
      const previous = matches.filter(isClosed);
      body = (active.length ? renderList(active) : '<p class="garras-empty">No hay partidos abiertos ni pendientes de abrir.</p>')
        + (previous.length ? `<details class="garras-previous"><summary>Ver anteriores (${previous.length})</summary>${renderList(previous)}</details>` : '');
    } else {
      body = renderList(matches);
    }

    // El listener delegado (_mvpAdminClick) lo monta _initGarrasUi una sola vez sobre el contenedor
    container.innerHTML = `${body}<div style="display:none;" class="mvp-fem-selector"></div>`;

  } catch (err) {
    container.innerHTML = `<p class="garras-error">Error al cargar partidos: ${escapeHtml(err.message)}</p>`;
    console.error('loadMvpAdmin error:', err);
  }
}

// Modal in-page de confirmación (no confirm(): no se dispara de forma fiable en la PWA instalada)
function _mvpAskClose(label) {
  return new Promise(resolve => {
    const modal = document.getElementById('mvp-close-modal');
    if (!modal) { resolve(false); return; }
    document.getElementById('mvp-close-label').textContent = label;
    const finish = ok => {
      modal.classList.remove('show');
      setTimeout(() => { modal.style.display = 'none'; }, 300);
      resolve(ok);
    };
    // onclick (no addEventListener): reasignar sustituye el handler anterior, sin acumular
    document.getElementById('confirm-mvp-close').onclick = () => finish(true);
    document.getElementById('cancel-mvp-close').onclick = () => finish(false);
    document.getElementById('close-mvp-close').onclick = () => finish(false);
    modal.querySelector('.modal-overlay').onclick = () => finish(false);
    modal.style.display = 'flex';
    setTimeout(() => modal.classList.add('show'), 10);
  });
}

async function _mvpAdminClick(e) {
  const root = e.currentTarget;
  const btnAbrir = e.target.closest('.mvp-btn-abrir');
  const btnCerrar = e.target.closest('.mvp-btn-cerrar');
  const btnConfirmar = e.target.closest('.mvp-btn-confirmar');
  const btnCancelar = e.target.closest('.mvp-btn-cancelar');

  if (btnAbrir) {
    const matchId = parseInt(btnAbrir.dataset.matchId);
    const isFem = btnAbrir.dataset.isFem === 'true';
    if (!isFem) {
      btnAbrir.disabled = true;
      btnAbrir.textContent = '⏳ Abriendo...';
      try {
        const res = await fetchWithRetry(`/api/mvp/admin/${matchId}/open`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({})
        });
        const data = await res.json();
        if (data.success) { showToast('Votación abierta ✅', 'success'); await showGarrasSub(_garrasSub); }
        else { btnAbrir.disabled = false; btnAbrir.textContent = '▶ Abrir'; showToast(data.error || 'Error al abrir', 'error'); }
      } catch { btnAbrir.disabled = false; btnAbrir.textContent = '▶ Abrir'; showToast('Error de conexión', 'error'); }
    } else {
      await _mvpMostrarSelectorFem(matchId, root);
    }
  }

  if (btnCerrar) {
    const matchId = parseInt(btnCerrar.dataset.matchId);
    const labelEl = btnCerrar.closest('.garras-admin-item') && btnCerrar.closest('.garras-admin-item').querySelector('.garras-admin-label');
    if (!(await _mvpAskClose(labelEl ? labelEl.textContent : 'este partido'))) return;
    btnCerrar.disabled = true;
    btnCerrar.textContent = '⏳ Cerrando...';
    try {
      const res = await fetchWithRetry(`/api/mvp/admin/${matchId}/close`, { method: 'PUT' });
      const data = await res.json();
      if (data.success) { _mvpCacheClearAll(); showToast('Votación cerrada ✅', 'success'); await showGarrasSub(_garrasSub); }
      else { btnCerrar.disabled = false; btnCerrar.textContent = '■ Cerrar'; showToast(data.error || 'Error', 'error'); }
    } catch { btnCerrar.disabled = false; btnCerrar.textContent = '■ Cerrar'; showToast('Error de conexión', 'error'); }
  }

  if (btnConfirmar) {
    const matchId = parseInt(btnConfirmar.dataset.matchId);
    const panel = root.querySelector('.mvp-fem-selector');
    const checked = [...panel.querySelectorAll('.mvp-player-check:checked')].map(el => parseInt(el.value));
    if (checked.length === 0) { showToast('Selecciona al menos una jugadora', 'error'); return; }
    btnConfirmar.disabled = true;
    btnConfirmar.textContent = '⏳ Abriendo...';
    try {
      const res = await fetchWithRetry(`/api/mvp/admin/${matchId}/open`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player_ids: checked })
      });
      const data = await res.json();
      if (data.success) { showToast('Votación abierta ✅', 'success'); await showGarrasSub(_garrasSub); }
      else { btnConfirmar.disabled = false; btnConfirmar.textContent = '✅ Abrir votación'; showToast(data.error || 'Error', 'error'); }
    } catch { btnConfirmar.disabled = false; btnConfirmar.textContent = '✅ Abrir votación'; showToast('Error de conexión', 'error'); }
  }

  if (btnCancelar) {
    const panel = root.querySelector('.mvp-fem-selector');
    if (panel) panel.style.display = 'none';
  }
}

async function _mvpMostrarSelectorFem(matchId, root) {
  const panel = root.querySelector('.mvp-fem-selector');
  if (!panel) { showToast('Error interno: panel no encontrado', 'error'); return; }

  panel.style.display = 'block';
  panel.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  try {
    const res = await fetchWithRetry('/api/garras/players?category=femenino');
    if (!res.ok) throw new Error(`Error ${res.status}`);
    const players = await res.json();
    if (!Array.isArray(players) || players.length === 0) throw new Error('No hay jugadoras disponibles');

    panel.innerHTML = `
      <div class="mvp-selector-title">¿Qué jugadoras pueden ser votadas? (partido ${matchId})</div>
      <div class="mvp-player-checkboxes">
        ${players.map(p => `
          <label class="mvp-checkbox-label">
            <input type="checkbox" class="mvp-player-check" value="${p.id}">
            ${escapeHtml(p.name)}${p.dorsal ? ` <span class="mvp-dorsal">#${p.dorsal}</span>` : ''}
          </label>`).join('')}
      </div>
      <div class="mvp-selector-actions">
        <button class="btn btn-primary btn-sm mvp-btn-confirmar" data-match-id="${matchId}">✅ Abrir votación</button>
        <button class="btn btn-secondary btn-sm mvp-btn-cancelar">Cancelar</button>
      </div>`;
  } catch (err) {
    panel.innerHTML = `<p class="garras-error">❌ ${escapeHtml(err.message)}</p>`;
    showToast('Error al cargar jugadoras', 'error');
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
