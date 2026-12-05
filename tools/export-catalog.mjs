// Kitoblar ro'yxatini bazadan ilovaga joylanadigan faylga (src/data/catalog.json) yozadi.
// Shu fayl tufayli APK serverga ulana olmasa ham kitoblar, narxlar va rasmlar ko'rinadi.
// Baza o'zgarmaydi (faqat o'qiladi). `npm run build` va `npm run build:apk` buni o'zi ishlatadi.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbFile = process.env.DB_FILE || path.join(root, 'server', 'data.sqlite');
const out = path.join(root, 'src', 'data', 'catalog.json');
const BRANCHES = ['IELTS Campus (Hokimiyat oldi)', 'Grammar Campus (Istiqlol oldi)', 'Branch (Yangi O\'zbekiston)'];

// db.js dagi bilan bir xil qoida: "Vocabulary 1 (katta)" -> vocabulary-1
const coverKey = (t) => String(t).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const defaultCover = (title) => {
  const k = coverKey(title);
  return k && fs.existsSync(path.join(root, 'public', 'covers', `${k}.webp`)) ? `/covers/${k}.webp` : '';
};

if (!fs.existsSync(dbFile)) {
  console.log(`[catalog] baza topilmadi (${dbFile}) — mavjud ${path.relative(root, out)} ishlatiladi`);
  process.exit(0);
}
try {
  const db = new DatabaseSync(dbFile, { readOnly: true });
  const cols = db.prepare('PRAGMA table_info(books)').all().map((c) => c.name);
  const img = cols.includes('image') ? 'image' : 'NULL AS image';
  const books = db.prepare(`SELECT id, title, author, category, description, price, pages, cover_a, cover_b, ${img} FROM books WHERE active = 1 ORDER BY id DESC`).all()
    .map((b) => ({ ...b, image: b.image ?? defaultCover(b.title), inStock: true, stock: 999 }));
  db.close();
  if (!books.length) { console.log('[catalog] bazada kitob yo\'q — eski fayl qoldirildi'); process.exit(0); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ updated: new Date().toISOString(), books, branches: BRANCHES }, null, 1));
  console.log(`[catalog] ${books.length} ta kitob ${path.relative(root, out)} ga yozildi`);
} catch (e) {
  console.log('[catalog] o\'qib bo\'lmadi, eski fayl qoldirildi:', e.message);
}
