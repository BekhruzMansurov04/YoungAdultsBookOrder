// Server bilan aloqa bo'lmaganda kitoblar ro'yxatini ko'rsatish uchun zaxira.
// Tartib: 1) oxirgi marta serverdan olingan nusxa (telefon xotirasida), 2) ilova ichiga joylangan ro'yxat.
import catalog from './data/catalog.json';

const KEY = (url) => `ya_cache:${url}`;

export const isCatalogUrl = (url) => /^\/api\/(books(\?.*)?|books\/\d+|categories|branches)$/.test(url);

export function remember(url, data) {
  if (!isCatalogUrl(url)) return;
  try { localStorage.setItem(KEY(url), JSON.stringify(data)); } catch { /* joy yo'q */ }
}

function fromBundle(url) {
  const [pathname, query = ''] = url.split('?');
  const all = catalog.books;
  if (pathname === '/api/categories') return [...new Set(all.map((b) => b.category))].sort();
  if (pathname === '/api/branches') return catalog.branches;
  if (pathname === '/api/books') {
    const p = new URLSearchParams(query);
    const q = (p.get('q') || '').toLowerCase();
    const cat = p.get('category') || '';
    return all.filter((b) => (!q || `${b.title} ${b.author}`.toLowerCase().includes(q)) && (!cat || b.category === cat));
  }
  const id = Number(pathname.split('/').pop());
  return all.find((b) => b.id === id) || null;
}

export function fallback(url) {
  try {
    const c = localStorage.getItem(KEY(url));
    if (c) return JSON.parse(c);
  } catch { /* buzilgan nusxa */ }
  return fromBundle(url);
}
