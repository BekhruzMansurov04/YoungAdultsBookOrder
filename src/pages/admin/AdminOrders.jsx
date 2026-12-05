import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { useLive } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Empty, Modal, PayBadge, Spinner, StatusBadge } from '../../components/common.jsx';
import { FLOW, fmtDate, fmtDay, getDebtAmount, getPaidAmount, getPayStatus, money, STATUS } from '../../utils.js';

// har bir holatdan keyingi qadam tugmasi matni
const NEXT_LABEL = {
  new: 'Qabul qilish',
  confirmed: 'Tayyorlashni boshlash',
  packing: 'Filialga yuborildi (tayyor)',
  shipping: 'Ustozga topshirildi',
};

export default function AdminOrders() {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [ship, setShip] = useState(null);
  const [cancel, setCancel] = useState(null);
  const [confirmReady, setConfirmReady] = useState(null);
  const [deliverModal, setDeliverModal] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [rejectNote, setRejectNote] = useState(null);
  const [paidDraft, setPaidDraft] = useState('');
  const [reviewAmount, setReviewAmount] = useState('');
  const toast = useToast();

  const load = useCallback(() => api.get('/api/admin/orders').then(setOrders), []);
  useEffect(() => { load(); }, [load]);
  useLive(['orders:new', 'orders:updated'], load);

  const open = useMemo(() => orders?.find((o) => o.id === openId) || null, [orders, openId]);

  useEffect(() => {
    setReceipt(null);
    setRejectNote(null);
    if (open) {
      const paidAmt = getPaidAmount(open);
      const debtAmt = getDebtAmount(open);
      setPaidDraft(String(paidAmt));
      setReviewAmount(String(open.pay_reported_amount || debtAmt));
      if (open.has_receipt) api.get(`/api/orders/${open.id}/receipt`).then((r) => setReceipt(r.receipt)).catch(() => {});
    }
  }, [openId, open?.has_receipt, open?.paid_amount, open?.pay_reported_amount, open?.pay_state]); // eslint-disable-line

  const counts = useMemo(() => {
    const c = {};
    (orders || []).forEach((o) => { c[o.status] = (c[o.status] || 0) + 1; });
    return c;
  }, [orders]);

  const checkingCount = (orders || []).filter((o) => o.pay_state === 'checking' && o.status !== 'cancelled').length;
  const debtCount = (orders || []).filter((o) => o.status !== 'cancelled' && getDebtAmount(o) > 0).length;
  const refundCount = (orders || []).filter((o) => o.refund_state === 'pending').length;

  const list = useMemo(() => (orders || []).filter((o) => {
    if (filter === 'refund') return o.refund_state === 'pending';
    if (filter === 'pay') return o.pay_state === 'checking' && o.status !== 'cancelled';
    if (filter === 'debt') return o.status !== 'cancelled' && getDebtAmount(o) > 0;
    if (filter && o.status !== filter) return false;
    if (!q.trim()) return true;
    const t = `${o.id} ${o.user?.name} ${o.phone} ${o.address} ${o.items.map((i) => i.title).join(' ')}`.toLowerCase();
    return t.includes(q.trim().toLowerCase().replace('#', ''));
  }), [orders, filter, q]);

  const setStatus = async (id, body) => {
    try {
      await api.patch(`/api/admin/orders/${id}/status`, body);
      toast(`Buyurtma #${id}: ${STATUS[body.status].label}`, 'success');
      setShip(null); setCancel(null); setConfirmReady(null); setDeliverModal(null);
      load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const goNext = (o) => {
    const next = FLOW[FLOW.indexOf(o.status) + 1];
    if (next === 'confirmed') {
      setConfirmReady({ id: o.id, ready_on: o.ready_on || '' });
      return;
    }
    if (next === 'delivered') {
      setDeliverModal({ id: o.id, total: o.total, payment: o.payment, paid_amount: String(getPaidAmount(o)) });
      return;
    }
    setStatus(o.id, { status: next });
  };

  const review = async (o, ok, note = '') => {
    try {
      if (ok) {
        const amt = Math.floor(Number(reviewAmount));
        const rem = getDebtAmount(o);
        if (!Number.isFinite(amt) || amt < 1 || amt > rem) {
          toast(`Tasdiqlanadigan summa 1 so'mdan ${money(rem)} gacha bo'lishi kerak`, 'error');
          return;
        }
        await api.patch(`/api/admin/orders/${o.id}/pay-review`, { ok: true, amount: amt });
        toast(`Buyurtma #${o.id}: ${money(amt)} karta to'lovi tasdiqlandi`, 'success');
      } else {
        await api.patch(`/api/admin/orders/${o.id}/pay-review`, { ok: false, note });
        toast(`Buyurtma #${o.id}: ustozga to'lov tasdiqlanmagani aytildi`, 'info');
      }
      setRejectNote(null);
      load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const savePaidAmount = async (o, rawValue = paidDraft) => {
    const val = Math.floor(Number(rawValue));
    if (!Number.isFinite(val) || val < 0 || val > o.total) {
      toast(`To'langan summa 0 dan ${money(o.total)} gacha bo'lishi kerak`, 'error');
      return;
    }
    try {
      await api.patch(`/api/admin/orders/${o.id}/paid`, { paid_amount: val });
      const label = val >= o.total ? "To'langan" : val > 0 ? "Qisman to'lagan" : 'Qarzdor';
      toast(`Buyurtma #${o.id}: ${label} (${money(val)})`, 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const refund = async (o) => {
    const note = prompt(`#${o.id}: ${money(o.refund_amount)} ustozga qaytarildimi? Izoh (masalan: kartaga qaytarildi):`, '');
    if (note === null) return;
    try { await api.patch(`/api/admin/orders/${o.id}/refund`, { note }); toast(`#${o.id}: pul qaytarildi deb belgilandi`, 'success'); load(); } catch (e) { toast(e.message, 'error'); }
  };

  const closed = open && (open.status === 'cancelled' || open.status === 'delivered');
  const idx = open ? FLOW.indexOf(open.status) : -1;
  const openPaid = open ? getPaidAmount(open) : 0;
  const openDebt = open ? getDebtAmount(open) : 0;
  const openPayStatus = open ? getPayStatus(open) : 'unpaid';

  return (
    <>
      <div className="admin-head"><h1>Buyurtmalar</h1><span className="live-dot">● Jonli</span></div>

      <div className="filters">
        <input className="input" placeholder="🔍 Qidirish: buyurtma raqami, ustoz ismi, telefon yoki kitob nomi" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips">
        {refundCount > 0 && <button className={`chip-btn ${filter === 'refund' ? 'active' : ''}`} onClick={() => setFilter('refund')}>↩ Pul qaytarish ({refundCount})</button>}
        <button className={`chip-btn ${filter === '' ? 'active' : ''}`} onClick={() => setFilter('')}>Barchasi ({orders?.length ?? 0})</button>
        {checkingCount > 0 && <button className={`chip-btn attention ${filter === 'pay' ? 'active' : ''}`} onClick={() => setFilter('pay')}>💳 To'lovni tekshirish ({checkingCount})</button>}
        {debtCount > 0 && <button className={`chip-btn ${filter === 'debt' ? 'active' : ''}`} onClick={() => setFilter('debt')}>⚠ Qarzdorlar ({debtCount})</button>}
        {Object.entries(STATUS).map(([k, v]) => (
          <button key={k} className={`chip-btn ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{v.icon} {v.label} ({counts[k] || 0})</button>
        ))}
      </div>

      {!orders ? <Spinner /> : list.length === 0 ? <Empty text="Buyurtmalar topilmadi" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th>Ustoz</th><th>Telefon</th><th>Kitoblar</th><th>Summa</th><th>To'lov</th><th>Holat</th><th>Sana</th><th /></tr></thead>
            <tbody>
              {list.map((o) => {
                const paidAmt = getPaidAmount(o);
                const debtAmt = getDebtAmount(o);
                return (
                  <tr key={o.id} className={o.status === 'new' ? 'row-new' : ''}>
                    <td>#{o.id}</td><td>{o.user?.name}</td><td>{o.phone}</td>
                    <td>{o.items.map((i) => `${i.title} ×${i.qty}`).join(', ')}</td>
                    <td>{money(o.total)}</td>
                    <td>
                      <PayBadge order={o} />
                      {o.status !== 'cancelled' && (
                        <div><small className="muted">{money(paidAmt)} / {money(o.total)}{debtAmt > 0 ? ` · qarz ${money(debtAmt)}` : ''}</small></div>
                      )}
                    </td>
                    <td><StatusBadge status={o.status} /></td><td>{fmtDate(o.created_at)}</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => setOpenId(o.id)}>Batafsil</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && !ship && !cancel && !confirmReady && !deliverModal && (
        <Modal title={`Buyurtma #${open.id}`} onClose={() => setOpenId(null)} wide>
          <div className="row between wrap"><div className="row wrap"><StatusBadge status={open.status} /><PayBadge order={open} /></div></div>

          {open.payment === 'card' && open.status !== 'cancelled' && open.pay_state === 'checking' && openDebt > 0 && (
            <div className="pay-panel checking">
              <p>
                <b>💳 Ustoz karta orqali to'lov qildim dedi.</b> Kartangizni tekshiring: <b>{money(open.pay_reported_amount || openDebt)}</b> tushganmi?
                {openPaid > 0 && <><br />Avval to'langan: <b>{money(openPaid)}</b> · Qolgan qarz: <b>{money(openDebt)}</b></>}
                {open.pay_sender && <><br />Ustoz yozgan: <b>{open.pay_sender}</b></>}
              </p>
              {open.has_receipt && (receipt ? <a href={receipt} target="_blank" rel="noreferrer"><img className="receipt-img" src={receipt} alt="Chek" /></a> : <p className="muted">Chek yuklanmoqda...</p>)}
              {!open.has_receipt && <p className="muted">Ustoz chek rasmini yubormagan.</p>}
              {rejectNote === null ? (
                <div className="form">
                  <label>Kartaga tushgan summa (so'm)
                    <input className="input" type="number" min="1" max={openDebt} value={reviewAmount}
                      onChange={(e) => setReviewAmount(e.target.value)} />
                  </label>
                  <div className="row wrap">
                    <button className="btn btn-primary" onClick={() => review(open, true)}>✅ Pul tushdi — tasdiqlash</button>
                    <button className="btn btn-ghost danger-text" onClick={() => setRejectNote('')}>❌ Pul tushmadi</button>
                  </div>
                </div>
              ) : (
                <div className="form">
                  <label>Ustozga nima deymiz? <input className="input" autoFocus value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="Masalan: summa kam tushdi / pul tushmadi" /></label>
                  <div className="row"><button className="btn btn-accent" onClick={() => review(open, false, rejectNote)}>Ustozga bildirish</button><button className="btn btn-ghost" onClick={() => setRejectNote(null)}>Orqaga</button></div>
                </div>
              )}
            </div>
          )}

          {open.status !== 'cancelled' && (
            <div className={`pay-panel ${openPayStatus === 'paid' ? 'ok' : openPayStatus}`}>
              <div className="pay-summary">
                <span>To'lov turi: <b>{open.payment === 'card' ? '💳 Karta' : '💵 Naqd'}</b></span>
                <span>Jami: <b>{money(open.total)}</b></span>
                <span>To'langan: <b className="ok-text">{money(openPaid)}</b></span>
                <span>Qarz: <b className={openDebt > 0 ? 'bad-text' : 'ok-text'}>{money(openDebt)}</b></span>
              </div>
              {open.pay_note && <p className="muted small">Oldingi eslatma: {open.pay_note}</p>}
              <form className="form" onSubmit={(e) => { e.preventDefault(); savePaidAmount(open); }}>
                <label>Jami to'langan summa (so'm) — admin kiritadi
                  <div className="row wrap">
                    <input className="input" type="number" min="0" max={open.total} style={{ maxWidth: 220 }}
                      value={paidDraft} onChange={(e) => setPaidDraft(e.target.value)} />
                    <button type="submit" className="btn btn-primary btn-sm">Saqlash</button>
                    {openPaid < open.total && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => savePaidAmount(open, open.total)}>To'liq to'ladi ({money(open.total)})</button>
                    )}
                    {openPaid > 0 && (
                      <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => savePaidAmount(open, 0)}>0 so'm (Qarzdor)</button>
                    )}
                  </div>
                </label>
                <small className="muted">0 so'm — Qarzdor · qisman summa — Qisman to'lagan · {money(open.total)} — To'langan</small>
              </form>
            </div>
          )}

          {open.refund_state === 'pending' && (
            <div className="pay-panel checking">
              <p><b>↩ Ustozga {money(open.refund_amount)} qaytarish kerak.</b> Buyurtma bekor qilingan, lekin pul olingan edi.</p>
              <button className="btn btn-primary" onClick={() => refund(open)}>✅ Pul qaytarildi deb belgilash</button>
            </div>
          )}
          {open.refund_state === 'refunded' && <p className="pay-panel ok">↩ {money(open.refund_amount)} qaytarilgan{open.refund_note ? `: ${open.refund_note}` : ''}.</p>}

          <div className="detail-grid">
            <p><span className="muted">Ustoz:</span> <b>{open.user?.name}</b> ({open.user?.email})</p>
            <p><span className="muted">Telefon:</span> <b>{open.phone}</b></p>
            <p><span className="muted">Filial:</span> <b>{open.address}</b></p>
            {open.note && <p><span className="muted">Izoh:</span> {open.note}</p>}
            {open.ready_on && <p><span className="muted">Tayyor bo'lish sanasi:</span> <b>{fmtDay(open.ready_on)}</b></p>}
          </div>
          {open.status === 'confirmed' && (
            <button className="btn btn-ghost btn-sm mt" onClick={() => setConfirmReady({ id: open.id, ready_on: open.ready_on || '' })}>
              Tayyor sanasini o'zgartirish
            </button>
          )}

          {open.courier_name && (
            <div className="courier-box">🚚 Kuryer: <b>{open.courier_name}</b> {open.courier_phone && <>· 📞 {open.courier_phone}</>} {open.eta && <>· ⏱ {open.eta}</>}</div>
          )}

          <table className="table">
            <tbody>
              {open.items.map((i) => <tr key={i.book_id}><td>{i.title}</td><td>{i.qty} × {money(i.price)}</td><td className="r">{money(i.qty * i.price)}</td></tr>)}
              <tr><td colSpan="2"><b>Jami</b></td><td className="r"><b>{money(open.total)}</b></td></tr>
            </tbody>
          </table>

          <h4 className="mt">Buyurtma tarixi</h4>
          <ul className="timeline">
            {open.events.map((e, i) => (
              <li key={i} className={e.status === 'cancelled' ? 'cancelled' : ''}><i />
                <b>{STATUS[e.status]?.label}</b> — {e.note}<small>{fmtDate(e.created_at)}</small>
              </li>
            ))}
          </ul>

          {!closed ? (
            <div className="row wrap mt">
              <button className="btn btn-primary" onClick={() => goNext(open)}>{NEXT_LABEL[open.status]} →</button>
              {idx > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(open.id, { status: FLOW[idx - 1] })}>← {STATUS[FLOW[idx - 1]].label}ga qaytarish</button>}
              <button className="btn btn-ghost btn-sm danger-text" onClick={() => setCancel({ id: open.id, note: '' })}>Bekor qilish</button>
            </div>
          ) : (
            <p className="muted small">
              {open.status === 'delivered' ? 'Buyurtma yetkazilgan — holatini o\'zgartirib bo\'lmaydi, lekin to\'langan summani yuqoridan istalgan payt yangilashingiz mumkin.' : `Bekor qilingan${open.cancel_reason ? `: ${open.cancel_reason}` : ''}`}
            </p>
          )}
          <p className="muted small">Bekor qilinsa, kitoblar omborga qaytariladi va ustozga xabar boradi. Pul olingan bo'lsa, «Pul qaytarilishi kerak» ro'yxatiga tushadi.</p>
        </Modal>
      )}

      {deliverModal && (
        <Modal title={`#${deliverModal.id} — ustozga topshirish`} onClose={() => setDeliverModal(null)}>
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            const val = Math.floor(Number(deliverModal.paid_amount));
            if (!Number.isFinite(val) || val < 0 || val > deliverModal.total) {
              toast(`To'langan summa 0 dan ${money(deliverModal.total)} gacha bo'lishi kerak`, 'error');
              return;
            }
            setStatus(deliverModal.id, { status: 'delivered', paid_amount: val });
          }}>
            <p>Buyurtma summasi: <b>{money(deliverModal.total)}</b> ({deliverModal.payment === 'card' ? '💳 Karta' : '💵 Naqd'})</p>
            <label>Qancha pul to'landi (so'm)?
              <input className="input" type="number" min="0" max={deliverModal.total} required value={deliverModal.paid_amount}
                onChange={(e) => setDeliverModal({ ...deliverModal, paid_amount: e.target.value })} />
            </label>
            <div className="row wrap">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeliverModal({ ...deliverModal, paid_amount: '0' })}>0 so'm (Qarzdor)</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeliverModal({ ...deliverModal, paid_amount: String(deliverModal.total) })}>To'liq ({money(deliverModal.total)})</button>
            </div>
            <p className="muted small">Agar pul bermagan bo'lsa 0 qoldiring — «Qarzdor» bo'lib saqlanadi. Qisman bersa «Qisman to'lagan», hammasini bersa «To'langan» chiqadi. Keyinroq ham o'zgartirish mumkin.</p>
            <div className="row">
              <button className="btn btn-primary">Topshirildi deb saqlash</button>
              <button type="button" className="btn btn-ghost" onClick={() => setDeliverModal(null)}>Orqaga</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmReady && (
        <Modal title={`#${confirmReady.id} — buyurtmani qabul qilish`} onClose={() => setConfirmReady(null)}>
          <form className="form" onSubmit={(e) => { e.preventDefault(); setStatus(confirmReady.id, { status: 'confirmed', ready_on: confirmReady.ready_on }); }}>
            <label>Kitob tayyor bo'ladigan sana *
              <input className="input" type="date" required value={confirmReady.ready_on}
                onChange={(e) => setConfirmReady({ ...confirmReady, ready_on: e.target.value })} />
            </label>
            <p className="muted small">Sana ustozga qabul qilinganligi haqidagi SMS/email bilan yuboriladi. Oraliq holatlar uchun ustozga xabar ketmaydi.</p>
            <div className="row"><button className="btn btn-primary">Saqlash va qabul qilish</button><button type="button" className="btn btn-ghost" onClick={() => setConfirmReady(null)}>Orqaga</button></div>
          </form>
        </Modal>
      )}

      {ship && (
        <Modal title={`#${ship.id} — kuryerga topshirish`} onClose={() => setShip(null)}>
          <form className="form" onSubmit={(e) => { e.preventDefault(); setStatus(ship.id, { status: 'shipping', ...ship }); }}>
            <label>Kuryer ismi * <input className="input" required value={ship.courier_name} onChange={(e) => setShip({ ...ship, courier_name: e.target.value })} placeholder="Masalan: Jasur" /></label>
            <label>Kuryer telefoni <input className="input" value={ship.courier_phone} onChange={(e) => setShip({ ...ship, courier_phone: e.target.value })} placeholder="+998 90 123 45 67" /></label>
            <label>Taxminiy yetkazish vaqti <input className="input" value={ship.eta} onChange={(e) => setShip({ ...ship, eta: e.target.value })} placeholder="Bugun 18:00 gacha" /></label>
            <p className="muted small">Bu ma'lumot ustozning "Buyurtmalarim" sahifasida va xabarnomada ko'rinadi.</p>
            <div className="row"><button className="btn btn-primary">Topshirish</button><button type="button" className="btn btn-ghost" onClick={() => setShip(null)}>Orqaga</button></div>
          </form>
        </Modal>
      )}

      {cancel && (
        <Modal title={`#${cancel.id} — bekor qilish`} onClose={() => setCancel(null)}>
          <form className="form" onSubmit={(e) => { e.preventDefault(); setStatus(cancel.id, { status: 'cancelled', note: cancel.note }); }}>
            <label>Sababi <input className="input" value={cancel.note} onChange={(e) => setCancel({ ...cancel, note: e.target.value })} placeholder="Ustoz so'radi, kitob qolmadi..." /></label>
            <div className="row"><button className="btn btn-accent">Buyurtmani bekor qilish</button><button type="button" className="btn btn-ghost" onClick={() => setCancel(null)}>Yo'q</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
