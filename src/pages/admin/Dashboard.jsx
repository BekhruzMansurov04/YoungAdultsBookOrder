import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useLive } from '../../context/AuthContext.jsx';
import { Spinner, StatusBadge } from '../../components/common.jsx';
import { catOf, fmtDate, money, STATUS } from '../../utils.js';

const short = (n) => { const a = Math.abs(n); return a >= 1e6 ? `${(a / 1e6).toFixed(1)} mln` : a >= 1e3 ? `${Math.round(a / 1e3)}k` : String(a); };

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [recent, setRecent] = useState([]);
  const load = useCallback(() => {
    api.get('/api/admin/stats').then(setS);
    api.get('/api/admin/orders').then((o) => setRecent(o.slice(0, 6)));
  }, []);
  useEffect(() => { load(); }, [load]);
  useLive(['orders:new', 'orders:updated', 'books:changed', 'users:new', 'warehouse:changed', 'expenses:changed'], load);

  if (!s) return <Spinner />;
  const maxDay = Math.max(1, ...s.daily.map((d) => d.s));
  const maxTop = Math.max(1, ...s.top.map((t) => t.qty));

  const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  const main = [
    ['💰', 'Kirgan pul', money(s.revenue), 'c-green', 'To\'lovi olingan buyurtmalar'],
    ['💸', 'Xarajatlar', money(s.expenses), 'c-red', 'Siyoh va qog\'oz'],
    [s.profit >= 0 ? '📈' : '📉', 'Qolgan foyda', money(s.profit), s.profit >= 0 ? 'c-green' : 'c-red', 'Kirgan pul − xarajatlar'],
    ['📚', 'Kitoblar', `${s.books} ta`, 'c-yellow', 'Hammasi doim buyurtmaga ochiq'],
  ];
  const more = [
    ['⏳', 'To\'lov kutilmoqda', money(s.pending), 'c-blue'],
    ['🏭', 'Jami chop etilgan', `${s.produced} dona`, 'c-blue'],
    ['📄', 'Qog\'oz qoldig\'i', `${new Intl.NumberFormat('ru-RU').format(s.materials.paperLeft)} varaq`, s.materials.paperLeft < 0 ? 'c-red' : 'c-yellow'],
    ['🖨', 'Siyoh qoldig\'i', `${+s.materials.inkLeft.toFixed(1)} idishcha`, s.materials.inkLeft < 0 ? 'c-red' : 'c-yellow'],
    ['🧾', 'Barcha buyurtmalar', `${s.orders} ta`, 'c-blue'],
  ];
  const todo = [
    [s.newOrders, '🆕', 'yangi buyurtma', 'Ko\'rib chiqing va qabul qiling', '/admin/orders'],
    [s.checking, '💳', 'to\'lov tekshirilishi kerak', 'Kartaga pul tushganini tekshiring', '/admin/orders'],
  ].filter((t) => t[0] > 0);

  return (
    <>
      <div className="admin-head"><h1>Umumiy ko'rinish</h1><span className="live-dot">● Jonli</span></div>

      <section className="card todo">
        <h3>📌 Hozir nima qilish kerak?</h3>
        {todo.length === 0 ? <p className="ok-text">✅ Hammasi joyida — hozircha hech narsa kutayotgani yo'q.</p> : (
          <div className="todo-list">
            {todo.map(([n, i, t, d, to]) => (
              <Link key={t} to={to} className="todo-item"><span className="todo-ico">{i}</span><div><b>{n} ta {t}</b><small>{d}</small></div><span className="todo-go">→</span></Link>
            ))}
          </div>
        )}
      </section>

      {s.thisMonth && (
        <>
          <h3 className="mt">📅 Shu oy ({s.thisMonth.month})</h3>
          <div className="stat-grid">
            <div className="card stat c-blue"><span className="stat-icon">📚</span><div><p className="muted">Sotilgan kitoblar</p><h3>{s.thisMonth.sold} dona</h3><small className="muted">Buyurtmalar va ustozlarga berilgan</small></div></div>
            <div className={`card stat ${s.thisMonth.profit >= 0 ? 'c-green' : 'c-red'}`}><span className="stat-icon">{s.thisMonth.profit >= 0 ? '📈' : '📉'}</span><div><p className="muted">Sof foyda</p><h3>{money(s.thisMonth.profit)}</h3><small className="muted">Tushgan pul {money(s.thisMonth.revenue)} − xarajat {money(s.thisMonth.expenses)}</small></div></div>
            <div className="card stat c-red"><span className="stat-icon">⏳</span><div><p className="muted">Umumiy qarz</p><h3>{money(s.thisMonth.debt)}</h3><small className="muted">Mijozlar va ustozlar hali to'lamagan</small></div></div>
          </div>
        </>
      )}

      <div className="stat-grid">
        {main.map(([i, t, v, c, d]) => (
          <div key={t} className={`card stat ${c}`}><span className="stat-icon">{i}</span><div><p className="muted">{t}</p><h3>{v}</h3><small className="muted">{d}</small></div></div>
        ))}
      </div>
      <details className="more-box">
        <summary>Batafsil raqamlarni ko'rsatish</summary>
        <div className="stat-grid mt">
          {more.map(([i, t, v, c]) => (
            <div key={t} className={`card stat ${c}`}><span className="stat-icon">{i}</span><div><p className="muted">{t}</p><h3>{v}</h3></div></div>
          ))}
        </div>
      </details>

      <div className="two-col">
        <div className="card">
          <h3>Oxirgi 6 oy: kirgan va chiqqan pul</h3>
          {(() => {
            const months = s.monthly;
            const W = 320, H = 180, padL = 36, padR = 12, padT = 16, padB = 28;
            const innerW = W - padL - padR, innerH = H - padT - padB;
            const maxV = Math.max(1, ...months.map((m) => Math.max(m.revenue, m.expenses)));
            const xAt = (i) => padL + (months.length <= 1 ? innerW / 2 : (i / (months.length - 1)) * innerW);
            const yAt = (v) => padT + innerH - (v / maxV) * innerH;
            const linePath = (key) => months.map((m, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(m[key]).toFixed(1)}`).join(' ');
            const areaPath = (key) => {
              if (!months.length) return '';
              const top = linePath(key);
              return `${top} L ${xAt(months.length - 1).toFixed(1)} ${padT + innerH} L ${xAt(0).toFixed(1)} ${padT + innerH} Z`;
            };
            const ticks = 4;
            return (
              <div className="line-chart-wrap">
                <svg viewBox={`0 0 ${W} ${H}`} className="line-chart" preserveAspectRatio="xMidYMid meet">
                  {[...Array(ticks + 1)].map((_, i) => {
                    const v = (maxV / ticks) * i;
                    const y = yAt(v);
                    return (
                      <g key={i}>
                        <line x1={padL} y1={y} x2={W - padR} y2={y} className="grid-line" />
                        <text x={padL - 6} y={y + 3} className="axis-label" textAnchor="end">{short(v)}</text>
                      </g>
                    );
                  })}
                  <path d={areaPath('revenue')} className="area-rev" />
                  <path d={linePath('revenue')} className="line-rev" fill="none" />
                  <path d={linePath('expenses')} className="line-exp" fill="none" />
                  {months.map((m, i) => (
                    <g key={m.month}>
                      <circle cx={xAt(i)} cy={yAt(m.revenue)} r="4" className="dot-rev" />
                      <circle cx={xAt(i)} cy={yAt(m.expenses)} r="3.5" className="dot-exp" />
                      <text x={xAt(i)} y={H - 8} className="axis-label" textAnchor="middle">{MONTHS[Number(m.month.slice(5)) - 1]}</text>
                    </g>
                  ))}
                </svg>
                <div className="legend">
                  <span><i style={{ background: 'var(--blue)' }} />Kirgan pul</span>
                  <span><i style={{ background: 'var(--red)' }} />Xarajat</span>
                </div>
              </div>
            );
          })()}
        </div>
        <div className="card">
          <div className="section-head"><h3>Shu oydagi xarajatlar</h3><Link className="link" to="/admin/expenses">Hammasi →</Link></div>
          {s.expByCat.length === 0 ? <p className="muted">Bu oy chiqim kiritilmagan</p> : s.expByCat.map((c) => (
            <div key={c.category} className="hbar">
              <div className="hbar-label"><span>{catOf(c.category).icon} {catOf(c.category).label}</span><b>{money(c.s)}</b></div>
              <div className="hbar-track"><div style={{ width: `${(c.s / s.expByCat[0].s) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3>Oxirgi kunlardagi savdo</h3>
          {s.daily.length === 0 ? <p className="muted">Ma'lumot yo'q</p> : (
            <div className="bars">
              {s.daily.map((d) => (
                <div key={d.d} className="bar-col" title={`${d.c} ta buyurtma · ${money(d.s)}`}>
                  <div className="bar" style={{ height: `${(d.s / maxDay) * 100}%` }} />
                  <small>{d.d.slice(5)}</small>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <h3>Eng ko'p sotilgan kitoblar</h3>
          {s.top.length === 0 ? <p className="muted">Hali sotuv yo'q</p> : s.top.map((t) => (
            <div key={t.title} className="hbar">
              <div className="hbar-label"><span>{t.title}</span><b>{t.qty}</b></div>
              <div className="hbar-track"><div style={{ width: `${(t.qty / maxTop) * 100}%` }} /></div>
            </div>
          ))}
          <h3 className="mt">Buyurtma holatlari</h3>
          <div className="row wrap">{s.byStatus.map((b) => <span key={b.status} className="badge">{STATUS[b.status]?.label}: {b.c}</span>)}</div>
        </div>
      </div>

      <div className="card">
        <div className="section-head"><h3>So'nggi buyurtmalar</h3><Link className="link" to="/admin/orders">Hammasi →</Link></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th>Ustoz</th><th>Kitoblar</th><th>Summa</th><th>Holat</th><th>Sana</th></tr></thead>
            <tbody>
              {recent.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id}</td><td>{o.user?.name}</td>
                  <td>{o.items.map((i) => `${i.title} ×${i.qty}`).join(', ')}</td>
                  <td>{money(o.total)}</td><td><StatusBadge status={o.status} /></td><td>{fmtDate(o.created_at)}</td>
                </tr>
              ))}
              {recent.length === 0 && <tr><td colSpan="6" className="muted center">Buyurtmalar yo'q</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
