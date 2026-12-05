import { useEffect, useState } from 'react';
import { PAY_STATE, STATUS, fmtCard, getPayStatus } from '../utils.js';
import { API_BASE, IS_APP, imageUrl, setApiBase } from '../config.js';

export function BookCover({ book, size = 'md' }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [book.image]);
  // Haqiqiy rasm bor bo'lsa — o'sha; rasm yuklanmasa (internet yo'q va h.k.) — rangli muqova ko'rinadi, kitob hech qachon "yo'qolmaydi"
  if (book.image && !broken) {
    const photo = book.image.startsWith('/uploads/') || book.image.startsWith('data:');
    return (
      <img
        className={`cover-img cover-img-${size} ${photo ? 'photo' : ''}`}
        src={imageUrl(book.image)}
        alt={book.title}
        loading="lazy"
        decoding="async"
        draggable="false"
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <div className={`cover cover-${size}`} style={{ background: `linear-gradient(145deg, ${book.cover_a}, ${book.cover_b})` }}>
      <span className="cover-spine" />
      <span className="cover-title">{book.title}</span>
      {book.author && <span className="cover-author">{book.author}</span>}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, cls: '' };
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Yopish">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ServerBox() {
  const [url, setUrl] = useState(API_BASE);
  const save = () => { setApiBase(url); window.location.reload(); };
  return (
    <div className="server-box">
      <label className="small muted">Server manzili (masalan https://sizning-sayt.uz)</label>
      <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://sizning-sayt.uz" inputMode="url" autoCapitalize="none" />
      <button type="button" className="btn btn-ghost" onClick={save}>Saqlash va qayta yuklash</button>
    </div>
  );
}

export function Offline({ onRetry }) {
  return (
    <div className="empty">
      <div className="empty-icon">📡</div>
      <p>Serverga ulanib bo'lmadi. Internetni va server manzilini tekshiring.</p>
      <p className="small muted mt">Hozirgi server: <b>{API_BASE || 'sozlanmagan'}</b></p>
      {onRetry && <button className="btn btn-primary mt" onClick={onRetry}>Qayta urinish</button>}
      {(IS_APP || !API_BASE) && <ServerBox />}
    </div>
  );
}

export const Spinner = () => <div className="spinner" />;
export const Empty = ({ icon = '📭', text }) => (
  <div className="empty"><div className="empty-icon">{icon}</div><p>{text}</p></div>
);

export function PayBadge({ order }) {
  if (order.status === 'cancelled') {
    if (order.refund_state === 'pending') return <span className="badge b-orange">↩ Pul qaytarilishi kerak</span>;
    if (order.refund_state === 'refunded') return <span className="badge b-green">↩ Pul qaytarildi</span>;
    return null;
  }
  const k = getPayStatus(order);
  const p = PAY_STATE[k] || PAY_STATE.unpaid;
  return <span className={`badge ${p.cls}`}>{order.payment === 'card' ? '💳' : '💵'} {p.label}</span>;
}

// chiroyli karta ko'rinishi
export function CardVisual({ number, holder, bank }) {
  return (
    <div className="bank-card">
      <div className="bank-top"><span className="bank-chip" /><span className="bank-name">{bank || 'Bank kartasi'}</span></div>
      <div className="bank-number">{fmtCard(number)}</div>
      <div className="bank-bottom"><small>Karta egasi</small><b>{holder || '—'}</b></div>
    </div>
  );
}

export function CopyButton({ text, label = 'Nusxa olish', done = 'Nusxa olindi ✓' }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch { /* ruxsat yo'q */ } t.remove();
    }
    setOk(true); setTimeout(() => setOk(false), 2000);
  };
  return <button type="button" className={`btn btn-ghost btn-sm ${ok ? 'copied' : ''}`} onClick={copy}>{ok ? done : `📋 ${label}`}</button>;
}
