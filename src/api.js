import { apiUrl } from './config.js';
import { fallback, isCatalogUrl, remember } from './offline.js';

export const getToken = () => localStorage.getItem('ya_token');
export const setToken = (t) => (t ? localStorage.setItem('ya_token', t) : localStorage.removeItem('ya_token'));

async function request(method, url, body) {
  // kitoblar ro'yxati: server ishlamasa ham ko'rinadi (oxirgi nusxa yoki ilova ichidagi ro'yxat)
  if (method === 'GET' && isCatalogUrl(url)) {
    try { const d = await send(method, url, body); remember(url, d); return d; } catch (e) {
      if (e.status && e.status !== 0) throw e;
      const f = fallback(url);
      if (f === null) { const nf = new Error('Kitob topilmadi'); nf.status = 404; throw nf; }
      return f;
    }
  }
  return send(method, url, body);
}

async function send(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  const t = getToken();
  if (t) headers.Authorization = `Bearer ${t}`;
  let res;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000); // cheksiz kutib qolmasin
  try {
    res = await fetch(apiUrl(url), { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
  } catch {
    const err = new Error('Serverga ulanib bo\'lmadi. Internetni va server manzilini tekshiring.');
    err.status = 0;
    throw err;
  } finally { clearTimeout(timer); }
  let data = null;
  try { data = await res.json(); } catch { /* bo'sh javob */ }
  // 200 qaytdi, lekin JSON emas (masalan server manzili noto'g'ri va ilovaning o'z sahifasi keldi)
  if (res.ok && data === null) {
    const err = new Error('Server javobi noto\'g\'ri — server manzili xato bo\'lishi mumkin.');
    err.status = 0;
    throw err;
  }
  if (!res.ok) {
    const err = new Error(data?.error || 'Xatolik yuz berdi');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b || {}),
  put: (u, b) => request('PUT', u, b || {}),
  patch: (u, b) => request('PATCH', u, b || {}),
  del: (u) => request('DELETE', u),
};
