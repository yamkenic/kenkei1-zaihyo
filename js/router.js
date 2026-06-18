// シンプルなhashベースルータ
const routes = new Map();
let currentCleanup = null;

export function register(name, handler) {
  routes.set(name, handler);
}

export function navigate(hash) {
  if (location.hash !== hash) location.hash = hash;
  else handleRoute();
}

export function start() {
  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const name = parts[0] || 'home';
  const args = parts.slice(1);
  const params = Object.fromEntries(new URLSearchParams(query));
  return { name, args, params };
}

async function handleRoute() {
  const { name, args, params } = parseHash();
  const handler = routes.get(name) || routes.get('home');
  const root = document.getElementById('app-root');
  if (currentCleanup) { try { currentCleanup(); } catch {} currentCleanup = null; }
  root.innerHTML = '';
  // ナビのactive
  document.querySelectorAll('.side-nav a').forEach(a => {
    a.classList.toggle('active', a.dataset.route === name);
  });
  // モバイルでメニュー閉じる
  const nav = document.getElementById('side-nav');
  if (nav && window.innerWidth < 900) nav.classList.remove('open');
  try {
    const cleanup = await handler(root, { args, params });
    if (typeof cleanup === 'function') currentCleanup = cleanup;
  } catch (e) {
    root.innerHTML = `<div class="card"><h2>エラー</h2><p>${e.message}</p></div>`;
    console.error(e);
  }
  window.scrollTo(0, 0);
}
