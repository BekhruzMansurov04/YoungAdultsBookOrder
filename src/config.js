// APK / mobil ilova uchun sozlamalar.
//
// Oddiy sayt (brauzer): hammasi bir manzilda ishlaydi, shuning uchun API_BASE bo'sh.
// APK: ilova telefonning ichida ochiladi, server esa internetda turadi. Shu sababli
// `/api/...` kabi nisbiy manzillar APK ichida ishlamaydi — to'liq manzil kerak.
// `.env.apk` faylida VITE_API_URL=https://sizning-sayt.uz deb yozing va
// `npm run build:apk` bilan yig'ing.
const clean = (v) => String(v || '').trim().replace(/\/+$/, '');
let saved = '';
try { saved = clean(localStorage.getItem('ya_api')); } catch { /* ruxsat yo'q */ }

// Server manzili: avval ilovada qo'lda kiritilgan (ya_api), bo'lmasa build vaqtidagi VITE_API_URL
export const API_BASE = saved || clean(import.meta.env.VITE_API_URL);
export const setApiBase = (v) => { try { const c = clean(v); if (c) localStorage.setItem('ya_api', c); else localStorage.removeItem('ya_api'); } catch { /* ok */ } };
export const IS_APK = import.meta.env.MODE === 'apk';

// `/api/...` va `/uploads/...` yo'llarini to'liq manzilga aylantiradi
export const apiUrl = (path) => (/^(https?:|data:|blob:)/.test(path) ? path : `${API_BASE}${path}`);

// public/ papkadagi fayllar (logotip, muqovalar) — ilovaning ichida turadi, internet kerak emas
export const publicUrl = (name) => `${import.meta.env.BASE_URL}${String(name).replace(/^\/+/, '')}`;

// Kitob rasmi: ilova ichidagi (/covers/...) yoki serverga yuklangan (/uploads/...) rasm
export const imageUrl = (src) => {
  if (!src) return '';
  if (/^(https?:|data:|blob:)/.test(src)) return src;
  return src.startsWith('/uploads/') ? apiUrl(src) : publicUrl(src);
};

// APK/WebView ichida ochilganmi (Capacitor: https://localhost yoki capacitor://localhost)
export const IS_APP = IS_APK || (typeof location !== 'undefined' && (location.hostname === 'localhost' && location.port === '' || location.protocol === 'capacitor:' || location.protocol === 'file:'));
