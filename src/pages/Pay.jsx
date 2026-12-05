import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLive } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Steps from '../components/Steps.jsx';
import { CardVisual, CopyButton, Spinner } from '../components/common.jsx';
import { fmtCard, getDebtAmount, getPaidAmount, getPayStatus, money, shrinkImage } from '../utils.js';

export default function Pay() {
  const { id } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(undefined);
  const [info, setInfo] = useState(null);
  const [amount, setAmount] = useState('');
  const [sender, setSender] = useState('');
  const [receipt, setReceipt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => api.get('/api/orders/my').then((l) => {
    const found = l.find((o) => String(o.id) === id) || null;
    setOrder(found);
    if (found) {
      const rem = getDebtAmount(found);
      setAmount((prev) => (prev === '' ? String(rem) : prev));
    }
  }), [id]);
  useEffect(() => { load(); api.get('/api/payment-info').then(setInfo).catch(() => setInfo({ enabled: false })); }, [load]);
  useLive(['orders:updated', 'orders:changed'], load);

  if (order === undefined || !info) return <Spinner />;
  if (order === null || order.payment !== 'card' || order.status === 'cancelled') return <Navigate to="/orders" replace />;

  const paidAmount = getPaidAmount(order);
  const remaining = getDebtAmount(order);
  const state = getPayStatus(order);
  const parsedAmount = Math.floor(Number(amount) || 0);
  const copyAmount = parsedAmount > 0 && parsedAmount <= remaining ? parsedAmount : remaining;

  const pick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try { setReceipt(await shrinkImage(file)); } catch (e2) { setErr(e2.message); }
    e.target.value = '';
  };

  const send = async (e) => {
    e.preventDefault();
    setErr('');
    const numAmt = Math.floor(Number(amount));
    if (!Number.isFinite(numAmt) || numAmt < 1 || numAmt > remaining) {
      setErr(`To'lov summasi 1 so'mdan ${money(remaining)} gacha bo'lishi kerak`);
      return;
    }
    setBusy(true);
    try {
      await api.post(`/api/orders/${order.id}/pay-report`, { amount: numAmt, sender, receipt });
      toast('Rahmat! To\'lovingiz tekshirilmoqda', 'success');
      setReceipt(''); setSender(''); setAmount('');
      await load();
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <div className="container section narrow">
      <Steps current={state === 'paid' ? 4 : 2} />

      {state === 'paid' && (
        <div className="card big-state ok">
          <div className="big-ico">✅</div>
          <h1>To'lov qabul qilindi</h1>
          <p className="muted">Buyurtma #{order.id} uchun {money(order.total)} to'liq to'langan.</p>
          <Link to="/orders" className="btn btn-primary btn-lg">Buyurtmalarim</Link>
        </div>
      )}

      {state === 'checking' && (
        <div className="card big-state wait">
          <div className="big-ico">⏳</div>
          <h1>To'lovingiz tekshirilmoqda</h1>
          <p className="muted">
            {order.pay_reported_amount > 0 ? <><b>{money(order.pay_reported_amount)}</b> to'lov </> : "To'lovingiz "}
            kartaga tushganini tekshiryapmiz.
            {paidAmount > 0 && <> Avval to'langan: <b>{money(paidAmount)}</b>.</>}
            {' '}Tasdiqlanganda shu yerda va «Buyurtmalarim» bo'limida ko'rasiz.
          </p>
          <Link to="/orders" className="btn btn-primary btn-lg">Buyurtmalarimga o'tish</Link>
        </div>
      )}

      {(state === 'unpaid' || state === 'partial') && (
        <>
          <h1 className="page-title">Buyurtma #{order.id} — to'lov</h1>
          {order.pay_note && <div className="alert mb">❗ Oldingi to'lov tasdiqlanmadi: {order.pay_note}. Iltimos, qayta tekshirib, chekni yuboring.</div>}
          {paidAmount > 0 && (
            <div className="pay-panel partial mb">
              <p><b>Qisman to'langan:</b> {money(paidAmount)} / {money(order.total)}. Qolgan qarz: <b>{money(remaining)}</b>.</p>
            </div>
          )}
          {!info.enabled ? (
            <div className="card"><p>Karta orqali to'lash hozircha mavjud emas. Biz siz bilan bog'lanamiz yoki kitobni olganingizda naqd to'lashingiz mumkin.</p><Link to="/orders" className="link">← Buyurtmalarim</Link></div>
          ) : (
            <div className="stack">
              <section className="card block-step">
                <h3><span className="num">1</span> Shu kartaga pul o'tkazing</h3>
                <p className="muted">Telefoningizdagi bank ilovasini oching (Click, Payme, Uzum yoki o'z bankingiz) va quyidagi kartaga o'tkazing. To'liq yoki qisman to'lashingiz mumkin.</p>
                <CardVisual number={info.number} holder={info.holder} bank={info.bank} />
                <div className="copy-row"><span>Karta raqami: <b>{fmtCard(info.number)}</b></span><CopyButton text={info.number} label="Raqamni nusxalash" /></div>
                <div className="copy-row amount"><span>O'tkaziladigan summa: <b>{money(copyAmount)}</b></span><CopyButton text={String(copyAmount)} label="Summani nusxalash" /></div>
                {info.note && <p className="help-box">ℹ️ {info.note}</p>}
              </section>

              <form className="card form block-step" onSubmit={send}>
                <h3><span className="num">2</span> To'langan summani kiriting va chekni yuboring</h3>
                <label>Qancha pul o'tkazdingiz (so'm)? *
                  <input className="input" type="number" min="1" max={remaining} required value={amount}
                    onChange={(e) => setAmount(e.target.value)} placeholder={String(remaining)} />
                  <small className="muted">Jami: {money(order.total)} · To'langan: {money(paidAmount)} · Qolgan qarz: {money(remaining)}</small>
                </label>
                {receipt ? (
                  <div className="receipt-prev">
                    <img src={receipt} alt="Chek" />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReceipt('')}>Boshqa rasm tanlash</button>
                  </div>
                ) : (
                  <label className="upload">
                    <input type="file" accept="image/*" onChange={pick} hidden />
                    <span className="upload-ico">📷</span>
                    <b>Chek rasmini tanlash</b>
                    <small>Telefondan rasm yoki skrinshot tanlang (ixtiyoriy)</small>
                  </label>
                )}
                <label>Kartangizning oxirgi 4 ta raqami yoki ismingiz <span className="hint inline">(shart emas)</span>
                  <input className="input" value={sender} onChange={(e) => setSender(e.target.value)} placeholder="Masalan: 4521 yoki Aziz" maxLength={80} />
                </label>
                {err && <div className="alert">{err}</div>}
                <button className="btn btn-accent btn-lg block" disabled={busy}>{busy ? 'Yuborilmoqda...' : '✅ To\'lov qildim'}</button>
                <Link to="/orders" className="link center">Keyinroq to'layman</Link>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
