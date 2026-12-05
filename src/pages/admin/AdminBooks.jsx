import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useLive } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { BookCover, Modal, Spinner } from '../../components/common.jsx';
import { money, shrinkImage } from '../../utils.js';

const EMPTY = { title: '', author: '', category: '', description: '', price: '', cost_price: '', stock: 0, min_stock: 5, shelf: '', isbn: '', pages: '', cover_a: '#3b82c4', cover_b: '#e5214f', image: '' };
const PALETTE = [['#3b82c4', '#1e3a5f'], ['#e5214f', '#7a1230'], ['#f5c518', '#c47f00'], ['#2fb37a', '#14604a'], ['#2f3e58', '#3b82c4'], ['#e5214f', '#f5c518']];

export default function AdminBooks() {
  const [books, setBooks] = useState(null);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const toast = useToast();

  const load = useCallback(() => api.get('/api/admin/books').then(setBooks), []);
  useEffect(() => { load(); }, [load]);
  useLive('books:changed', load);

  const save = async (e) => {
    e.preventDefault();
    try {
      const { _image, _clear, ...body } = edit;
      const saved = edit.id ? await api.put(`/api/admin/books/${edit.id}`, body) : await api.post('/api/admin/books', body);
      const id = saved?.id || edit.id;
      if (_image) await api.post(`/api/admin/books/${id}/cover`, { image: _image });
      else if (_clear && edit.id) await api.del(`/api/admin/books/${id}/cover`);
      toast('Saqlandi', 'success'); setEdit(null);
    } catch (er) { toast(er.message, 'error'); }
  };
  const pickImage = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setEdit((cur) => ({ ...cur, _image: null })); const url = await shrinkImage(f, 900, 0.85); setEdit((cur) => ({ ...cur, _image: url, _clear: false })); }
    catch (er) { toast(er.message, 'error'); }
  };
  const del = async (b) => {
    if (!confirm(`"${b.title}" o'chirilsinmi?`)) return;
    try { await api.del(`/api/admin/books/${b.id}`); toast('O\'chirildi', 'info'); } catch (er) { toast(er.message, 'error'); }
  };
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });

  const list = books?.filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="admin-head">
        <h1>Kitoblar</h1>
        <button className="btn btn-accent" onClick={() => setEdit({ ...EMPTY })}>+ Yangi kitob</button>
      </div>
      <input className="input mb" placeholder="🔍 Qidirish..." value={q} onChange={(e) => setQ(e.target.value)} />
      {!list ? <Spinner /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th /><th>Nomi</th><th>Muallif</th><th>Kategoriya</th><th>Narx</th><th>Holati</th><th /></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td><BookCover book={b} size="xs" /></td>
                  <td><b>{b.title}</b></td><td>{b.author}</td><td><span className="chip">{b.category}</span></td>
                  <td>{money(b.price)}</td>
                  <td><span className="badge b-green">♾ Doim mavjud</span></td>
                  <td className="actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEdit({ ...b })}>Tahrirlash</button>
                    <button className="btn btn-ghost btn-sm danger-text" onClick={() => del(b)}>O'chirish</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edit && (
        <Modal title={edit.id ? 'Kitobni tahrirlash' : 'Yangi kitob'} onClose={() => setEdit(null)} wide>
          <form className="form grid-2" onSubmit={save}>
            <label>Nomi * <input className="input" required value={edit.title} onChange={set('title')} /></label>
            <label>Muallif / nashriyot <input className="input" value={edit.author} onChange={set('author')} /></label>
            <label>Kategoriya <input className="input" list="cats" value={edit.category} onChange={set('category')} placeholder="Grammar, Vocabulary..." />
              <datalist id="cats">{[...new Set((books || []).map((b) => b.category))].map((c) => <option key={c} value={c} />)}</datalist>
            </label>
            <label>Sahifalar soni <input type="number" min="0" className="input" value={edit.pages} onChange={set('pages')} /></label>
            <label>Sotuv narxi (so'm) * <input type="number" min="0" required className="input" value={edit.price} onChange={set('price')} /></label>
            <label>Tannarx (so'm) <input type="number" min="0" className="input" value={edit.cost_price} onChange={set('cost_price')} /></label>
            <label>Javon / joy <input className="input" value={edit.shelf} onChange={set('shelf')} placeholder="A-1" /></label>
            <label>ISBN <input className="input" value={edit.isbn} onChange={set('isbn')} /></label>
            <label className="span-2">Tavsif <textarea rows="3" className="input" value={edit.description} onChange={set('description')} /></label>
            <div className="span-2">
              <span className="form-label">Kitob rasmi</span>
              <div className="cover-edit">
                <BookCover book={{ ...edit, image: edit._clear ? '' : (edit._image || edit.image) }} size="sm" />
                <div className="cover-edit-actions">
                  <label className="btn btn-primary btn-sm">
                    📷 Rasm tanlash
                    <input type="file" accept="image/*" hidden onChange={pickImage} />
                  </label>
                  {(edit._image || edit.image) && !edit._clear && (
                    <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setEdit({ ...edit, _image: null, _clear: true })}>Rasmni olib tashlash</button>
                  )}
                  <small className="muted">Kitob muqovasining surati (tik holatda). Rasm kichraytirilib saqlanadi. Rasm bo'lmasa, rangli muqova ko'rinadi.</small>
                </div>
              </div>
            </div>
            <div className="span-2">
              <span className="form-label">Muqova rangi (rasm bo'lmasa)</span>
              <div className="row wrap">
                {PALETTE.map(([a, b]) => (
                  <button type="button" key={a + b} className={`swatch ${edit.cover_a === a && edit.cover_b === b ? 'active' : ''}`}
                    style={{ background: `linear-gradient(145deg, ${a}, ${b})` }} onClick={() => setEdit({ ...edit, cover_a: a, cover_b: b })} />
                ))}
              </div>
            </div>
            <div className="span-2 row end">
              <button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Bekor qilish</button>
              <button className="btn btn-primary">Saqlash</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
