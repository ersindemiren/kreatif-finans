// Yönetim > Dış Ödemeler: ödeme yapılacak kişi/firma kaydı, iş + ücret girişi, ödeme (bakiyeden düşer) ve ekstre.
import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Trash2, Pencil, Printer, X } from 'lucide-react';
import { api } from './lib/auth.js';
import { DEPARTMANLAR } from './lib/sure.js';

const CARD = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800';
const INPUT = 'w-full border border-slate-200 dark:border-slate-700 dark:bg-slate-900 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-400';
const BTN = 'px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors';
const BTN_DARK = 'px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors disabled:opacity-50';
const BTN_GREEN = 'px-3 py-1.5 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// Kategori: SERBEST ÇALIŞAN + ajansın 4 departmanı (Süre Analiz departman listesiyle aynı)
const KATEGORILER = ['SERBEST ÇALIŞAN', ...DEPARTMANLAR.filter((d) => !d.startsWith('DİĞER'))];

// Kuruşu yoksa ,00 yazılmaz (45.000); varsa iki haneli gösterilir (45.000,50)
const tl = (n) => { const v = Math.round((n || 0) * 100) / 100; return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v); };
// Eksi tutar -₺3.499 biçiminde yazılır
const TL = (n) => `${n < -0.005 ? '-' : ''}₺${tl(Math.abs(n))}`;
const bugun = () => new Date().toISOString().slice(0, 10);
const trTarih = (s) => { const [y, m, d] = String(s).split('-'); return `${d}.${m}.${y}`; };
const oku = (t) => { const n = parseFloat(String(t).trim().replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const toplamIs = (k) => k.hr.filter((h) => h.t === 'is').reduce((a, h) => a + h.u, 0);
const toplamOdeme = (k) => k.hr.filter((h) => h.t === 'od').reduce((a, h) => a + h.u, 0);
const bakiyeOf = (k) => Math.round((toplamIs(k) - toplamOdeme(k)) * 100) / 100;

function Modal({ baslik, alt, onClose, children, genis }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`bg-white dark:bg-slate-900 rounded-2xl w-full ${genis ? 'max-w-3xl' : 'max-w-md'} p-5 max-h-[92vh] overflow-auto`} onClick={(e) => e.stopPropagation()}>
        {baslik && <h3 className="font-serif text-lg text-slate-900 dark:text-slate-50">{baslik}</h3>}
        {alt && <div className="text-xs text-slate-500 dark:text-slate-400 mb-3">{alt}</div>}
        {children}
      </div>
    </div>
  );
}
const Alan = ({ etiket, children }) => (
  <label className="block mt-3 text-xs text-slate-500 dark:text-slate-400">{etiket}<div className="mt-1 text-slate-900 dark:text-slate-100">{children}</div></label>
);

export default function DisOdemeler({ admin = false }) {
  const [kayitlar, setKayitlar] = useState(null);
  const [hata, setHata] = useState('');
  const [not, setNot] = useState('');
  const [sec, setSec] = useState(null);
  const [modal, setModal] = useState(null); // 'kayit' | 'is' | 'ode' | 'ekstre'
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({});
  const [ekA, setEkA] = useState('');
  const [ekB, setEkB] = useState(bugun());
  const [rYil, setRYil] = useState('2026');
  const [rKisi, setRKisi] = useState('');

  useEffect(() => {
    (async () => {
      const r = await api('/api/dis-odemeler');
      if (r.ok) setKayitlar(r.data.kayitlar || []); else { setKayitlar([]); setHata(r.data?.error || 'Dış ödemeler okunamadı'); }
    })();
  }, []);

  const liste = kayitlar || [];
  const k = liste.find((x) => x.id === sec) || null;

  const islem = async (govde, basari, sonra) => {
    setBusy(true); setHata(''); setNot('');
    const r = await api('/api/dis-odemeler', { method: 'PUT', body: govde });
    if (r.ok) { setKayitlar(r.data.kayitlar); setNot(basari); if (sonra) sonra(r.data.kayitlar); setModal(null); } else setHata(r.data?.error || 'İşlem yapılamadı');
    setBusy(false);
  };

  const T = liste.reduce((a, x) => a + toplamIs(x), 0);
  const O = liste.reduce((a, x) => a + toplamOdeme(x), 0);
  const acik = liste.filter((x) => bakiyeOf(x) > 0.005).length;

  const kayitAc = () => {
    if (!(f.ad || '').trim()) return;
    islem({ op: 'kayitAc', ad: f.ad, kat: f.kat, not: f.not }, 'Kayıt açıldı', (l) => setSec(l[l.length - 1].id));
  };
  const isEkle = () => islem({ op: 'isEkle', kayit: k.id, aciklama: f.aciklama, tutar: oku(f.tutar), tarih: f.tarih, marka: f.marka }, 'İş eklendi, bakiye güncellendi');
  const odemeYap = () => islem({ op: 'odemeYap', kayit: k.id, aciklama: f.aciklama, tutar: oku(f.tutar), tarih: f.tarih }, 'Ödeme bakiyeden düşüldü');
  const duzenleAc = (h) => ac('duzenle', { id: h.id, t: h.t, aciklama: h.a, tutar: tl(h.u), tarih: h.d, marka: h.m || '' });
  const duzenle = () => islem({ op: 'hareketDuzenle', kayit: k.id, id: f.id, aciklama: f.aciklama, tutar: oku(f.tutar), tarih: f.tarih, marka: f.marka }, 'Hareket güncellendi, bakiye yeniden hesaplandı');
  const sil = (h) => { if (window.confirm(`“${h.a}” hareketi silinsin mi?`)) islem({ op: 'hareketSil', kayit: k.id, id: h.id }, 'Hareket silindi'); };
  const kayitSil = () => { if (window.confirm(`“${k.ad}” kaydı silinsin mi?`)) islem({ op: 'kayitSil', kayit: k.id }, 'Kayıt silindi', () => setSec(null)); };

  const satirlar = useMemo(() => {
    if (!k) return [];
    let run = 0;
    return [...k.hr].sort((a, b) => a.d.localeCompare(b.d)).map((h) => { run += h.t === 'is' ? h.u : -h.u; return { ...h, run }; });
  }, [k]);

  const ekstre = useMemo(() => {
    if (!k) return null;
    const hepsi = [...k.hr].sort((a, b) => a.d.localeCompare(b.d));
    const dev = hepsi.filter((h) => h.d < ekA).reduce((a, h) => a + (h.t === 'is' ? h.u : -h.u), 0);
    let run = dev;
    const ic = hepsi.filter((h) => h.d >= ekA && h.d <= ekB).map((h) => { run += h.t === 'is' ? h.u : -h.u; return { ...h, run }; });
    return { dev, ic, run, ti: ic.filter((h) => h.t === 'is').reduce((a, h) => a + h.u, 0), to: ic.filter((h) => h.t === 'od').reduce((a, h) => a + h.u, 0) };
  }, [k, ekA, ekB]);

  // Aylık rapor: seçili yılın ay ay iş / ödeme toplamları ve ay sonu bakiye (tüm kayıtlar ya da tek kişi)
  const yillar = useMemo(() => [...new Set(['2026', ...liste.flatMap((x) => x.hr.map((h) => h.d.slice(0, 4)))])].sort(), [liste]);
  const rapor = useMemo(() => {
    const hr = liste.filter((x) => !rKisi || x.id === rKisi).flatMap((x) => x.hr);
    const imza = (h) => (h.t === 'is' ? h.u : -h.u);
    const devir = hr.filter((h) => h.d < `${rYil}-01-01`).reduce((a, h) => a + imza(h), 0);
    let run = devir;
    const aylar = AYLAR.map((ad, i) => {
      const on = `${rYil}-${String(i + 1).padStart(2, '0')}`;
      const ay = hr.filter((h) => h.d.startsWith(on));
      const is = ay.filter((h) => h.t === 'is').reduce((a, h) => a + h.u, 0);
      const od = ay.filter((h) => h.t === 'od').reduce((a, h) => a + h.u, 0);
      run += is - od;
      return { ad, is, od, fark: is - od, bakiye: run, adet: ay.length };
    });
    return { devir, aylar, is: aylar.reduce((a, m) => a + m.is, 0), od: aylar.reduce((a, m) => a + m.od, 0), son: run };
  }, [liste, rYil, rKisi]);

  const ac = (m, ek = {}) => { setHata(''); setF({ tarih: bugun(), ...ek }); setModal(m); };
  const ekstreAc = () => { setEkA([...k.hr].map((h) => h.d).sort()[0] || bugun()); setEkB(bugun()); setHata(''); setModal('ekstre'); };

  if (!kayitlar) return <div className="flex items-center gap-2 text-sm text-slate-500 p-4"><Loader2 size={15} className="animate-spin" /> Okunuyor...</div>;

  const Kpi = ({ l, v, s, renk }) => (
    <div className={`${CARD} p-2.5 sm:p-4 min-w-0`}>
      <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">{l}</div>
      <div className={`text-[15px] sm:text-xl lg:text-2xl font-semibold tabular-nums mt-1 whitespace-nowrap ${renk || 'text-slate-900 dark:text-slate-50'}`}>{TL(v)}</div>
      <div className="text-[10px] sm:text-[11px] text-slate-400 mt-1">{s}</div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <style>{`@media print{body *{visibility:hidden}#ekstre-kutu,#ekstre-kutu *{visibility:visible}#ekstre-kutu{position:absolute;left:0;top:0;width:100%;border:0}}`}</style>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg text-slate-900 dark:text-slate-50">Dış Ödemeler</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Ajansın dışarıya ödeme yapacağı kişi ve firmalar, yapılan işler, ödemeler ve kalan bakiye</p>
        </div>
        <button className={BTN} onClick={() => { setHata(''); setModal('rapor'); }}>Aylık Rapor</button>
      </div>
      {hata && !modal && <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{hata}</div>}
      {not && <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">{not}</div>}

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Kpi l="Toplam İş Tutarı" v={T} s={`${liste.length} kayıt`} />
        <Kpi l="Yapılan Ödeme" v={O} s={T ? `işlerin %${Math.round((O / T) * 100)}'i ödendi` : ''} renk="text-emerald-600" />
        <Kpi l="Kalan Bakiye (ödenecek)" v={T - O} s={`${acik} kayıtta bakiye açık`} renk="text-rose-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 items-start">
        <div className={`${CARD} p-2`}>
          <div className="flex items-center justify-between px-2 py-2">
            <b className="text-sm text-slate-900 dark:text-slate-50">Kayıtlar</b>
            {admin && <button className={BTN_DARK} onClick={() => ac('kayit')}><Plus size={13} className="inline -mt-0.5" /> Yeni Kayıt</button>}
          </div>
          {liste.length === 0 && <div className="p-6 text-center text-sm text-slate-400">Henüz kayıt yok</div>}
          {liste.map((x) => {
            const b = bakiyeOf(x);
            return (
              <div key={x.id} onClick={() => setSec(x.id)} className={`flex items-center justify-between gap-2 p-2.5 rounded-xl cursor-pointer border ${x.id === sec ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700' : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold uppercase truncate text-slate-900 dark:text-slate-100">{x.ad}</div>
                  <div className="text-[11px] text-slate-400">{x.kat || '—'}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-[13px] font-semibold tabular-nums ${b > 0.005 ? 'text-rose-600' : b < -0.005 ? 'text-amber-700' : 'text-emerald-600'}`}>{TL(b)}</div>
                  <span className={`text-[10px] font-semibold rounded-full px-2 py-0.5 ${b > 0.005 ? 'bg-rose-50 text-rose-600' : b < -0.005 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-600'}`}>{b > 0.005 ? 'Ödenecek' : b < -0.005 ? 'Açık' : 'Kapalı'}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className={`${CARD} p-4 sm:p-5`}>
          {!k ? <div className="p-8 text-center text-sm text-slate-400">Soldan bir kayıt seçin veya yeni kayıt açın</div> : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <h2 className="font-serif text-xl text-slate-900 dark:text-slate-50 uppercase">{k.ad}</h2>
                  <div className="text-xs text-slate-500">{k.kat || 'Kategori yok'}{k.not ? ` · ${k.not}` : ''}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className={BTN_DARK} onClick={() => ac('is')}>+ İş / Ücret Ekle</button>
                  <button className={BTN_GREEN} onClick={() => ac('ode', { tutar: bakiyeOf(k) > 0.005 ? tl(bakiyeOf(k)) : '' })}>Ödeme Yap</button>
                  <button className={BTN} onClick={ekstreAc}>Ekstre</button>
                  {admin && k.hr.length === 0 && <button className={`${BTN} text-rose-600`} onClick={kayitSil} title="Kaydı sil"><Trash2 size={14} /></button>}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4">
                {[['Toplam İş', toplamIs(k), ''], ['Ödenen', toplamOdeme(k), 'text-emerald-600'], [bakiyeOf(k) < -0.005 ? 'Bakiye (açık)' : 'Kalan Bakiye', bakiyeOf(k), bakiyeOf(k) > 0.005 ? 'text-rose-600' : bakiyeOf(k) < -0.005 ? 'text-amber-700' : 'text-emerald-600']].map(([l, v, c]) => (
                  <div key={l} className="border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 min-w-0">
                    <div className="text-[11px] text-slate-500">{l}</div>
                    <div className={`text-sm sm:text-[17px] font-semibold tabular-nums whitespace-nowrap mt-0.5 ${c}`}>{TL(v)}</div>
                  </div>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] min-w-[560px]">
                  <thead><tr className="text-left text-[11px] text-slate-500 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2 pr-2 font-semibold">Tarih</th><th className="pr-2 font-semibold">İşlem</th><th className="pr-2 font-semibold">Açıklama</th>
                    <th className="pr-2 text-right font-semibold">İş Tutarı</th><th className="pr-2 text-right font-semibold">Ödeme</th><th className="text-right font-semibold">Bakiye</th><th className="w-14" />
                  </tr></thead>
                  <tbody>
                    {satirlar.map((h) => (
                      <tr key={h.id} className="border-b border-slate-100 dark:border-slate-800 align-top">
                        <td className="py-2 pr-2 whitespace-nowrap">{trTarih(h.d)}</td>
                        <td className="pr-2"><span className={`text-[10px] font-semibold rounded-md px-1.5 py-0.5 ${h.t === 'is' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>{h.t === 'is' ? 'İş' : 'Ödeme'}</span></td>
                        <td className="pr-2">{h.a}{h.m && <span className="ml-1.5 text-[10px] rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 font-semibold">{h.m}</span>}</td>
                        <td className="pr-2 text-right tabular-nums">{h.t === 'is' ? tl(h.u) : ''}</td>
                        <td className="pr-2 text-right tabular-nums text-emerald-600">{h.t === 'od' ? tl(h.u) : ''}</td>
                        <td className="text-right tabular-nums font-semibold">{tl(h.run)}</td>
                        <td className="text-right whitespace-nowrap"><button className="text-slate-300 hover:text-slate-700 p-1" onClick={() => duzenleAc(h)} title="Hareketi düzenle"><Pencil size={13} /></button><button className="text-slate-300 hover:text-rose-500 p-1" onClick={() => sil(h)} title="Hareketi sil"><Trash2 size={13} /></button></td>
                      </tr>
                    ))}
                    {satirlar.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-slate-400">Henüz hareket yok. “İş / Ücret Ekle” ile başlayın.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {modal === 'kayit' && (
        <Modal baslik="Yeni Kayıt" alt="Kime ödeme yapılacak?" onClose={() => setModal(null)}>
          <Alan etiket="Kişi / Firma adı"><input className={INPUT} autoFocus value={f.ad || ''} onChange={(e) => setF({ ...f, ad: e.target.value })} placeholder="Örn. Ahmet Yılmaz (Serbest Yönetmen)" /></Alan>
          <Alan etiket="Kategori (isteğe bağlı)">
            <select className={INPUT} value={f.kat || ''} onChange={(e) => setF({ ...f, kat: e.target.value })}><option value="">Seçiniz</option>{KATEGORILER.map((c) => <option key={c}>{c}</option>)}</select>
          </Alan>
          <Alan etiket="Not (IBAN, vergi no vb.)"><input className={INPUT} value={f.not || ''} onChange={(e) => setF({ ...f, not: e.target.value })} placeholder="İsteğe bağlı" /></Alan>
          {hata && <div className="text-xs text-rose-600 mt-3">{hata}</div>}
          <div className="flex justify-end gap-2 mt-4"><button className={BTN} onClick={() => setModal(null)}>Vazgeç</button><button className={BTN_DARK} disabled={busy} onClick={kayitAc}>Kaydı Aç</button></div>
        </Modal>
      )}
      {modal === 'is' && k && (
        <Modal baslik="İş / Ücret Ekle" alt={k.ad.toLocaleUpperCase('tr-TR')} onClose={() => setModal(null)}>
          <Alan etiket="İş açıklaması"><textarea className={INPUT} rows={2} autoFocus value={f.aciklama || ''} onChange={(e) => setF({ ...f, aciklama: e.target.value })} placeholder="Örn. Kozoliv tanıtım filmi çekimi" /></Alan>
          <div className="grid grid-cols-2 gap-3">
            <Alan etiket="Ücret (₺)"><input className={INPUT} inputMode="decimal" value={f.tutar || ''} onChange={(e) => setF({ ...f, tutar: e.target.value })} placeholder="0" /></Alan>
            <Alan etiket="Tarih"><input className={INPUT} type="date" value={f.tarih || ''} onChange={(e) => setF({ ...f, tarih: e.target.value })} /></Alan>
          </div>
          <Alan etiket="İlgili marka (isteğe bağlı)"><input className={INPUT} value={f.marka || ''} onChange={(e) => setF({ ...f, marka: e.target.value })} placeholder="Örn. KOZOLİV" /></Alan>
          {hata && <div className="text-xs text-rose-600 mt-3">{hata}</div>}
          <div className="flex justify-end gap-2 mt-4"><button className={BTN} onClick={() => setModal(null)}>Vazgeç</button><button className={BTN_DARK} disabled={busy} onClick={isEkle}>Ekle</button></div>
        </Modal>
      )}
      {modal === 'ode' && k && (
        <Modal baslik="Ödeme Yap" alt={`${k.ad.toLocaleUpperCase('tr-TR')} · Kalan bakiye ${TL(bakiyeOf(k))}`} onClose={() => setModal(null)}>
          <div className="grid grid-cols-2 gap-3">
            <Alan etiket="Ödenen tutar (₺)"><input className={INPUT} inputMode="decimal" autoFocus value={f.tutar || ''} onChange={(e) => setF({ ...f, tutar: e.target.value })} /></Alan>
            <Alan etiket="Ödeme tarihi"><input className={INPUT} type="date" value={f.tarih || ''} onChange={(e) => setF({ ...f, tarih: e.target.value })} /></Alan>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Tutar varsayılan olarak kalan bakiyedir; kısmi ödeme için değiştirebilir, bakiyeden fazla ödeme de girebilirsiniz. Fazla tutar bakiyeyi eksiye çevirir ve “Açık” olarak gösterilir.</div>
          <Alan etiket="Açıklama (isteğe bağlı)"><input className={INPUT} value={f.aciklama || ''} onChange={(e) => setF({ ...f, aciklama: e.target.value })} placeholder="Örn. Havale, 1. taksit" /></Alan>
          {hata && <div className="text-xs text-rose-600 mt-3">{hata}</div>}
          <div className="flex justify-end gap-2 mt-4"><button className={BTN} onClick={() => setModal(null)}>Vazgeç</button><button className={BTN_GREEN} disabled={busy} onClick={odemeYap}>Ödemeyi Kaydet</button></div>
        </Modal>
      )}
      {modal === 'rapor' && (
        <Modal genis onClose={() => setModal(null)}>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
            <div className="flex gap-2">
              <Alan etiket="Yıl"><select className={INPUT} value={rYil} onChange={(e) => setRYil(e.target.value)}>{yillar.map((y) => <option key={y}>{y}</option>)}</select></Alan>
              <Alan etiket="Kayıt"><select className={INPUT} value={rKisi} onChange={(e) => setRKisi(e.target.value)}><option value="">Tüm kayıtlar</option>{liste.map((x) => <option key={x.id} value={x.id}>{x.ad.toLocaleUpperCase('tr-TR')}</option>)}</select></Alan>
            </div>
            <div className="flex gap-2"><button className={BTN} onClick={() => window.print()}><Printer size={13} className="inline -mt-0.5" /> Yazdır / PDF</button><button className={BTN} onClick={() => setModal(null)}><X size={13} className="inline -mt-0.5" /> Kapat</button></div>
          </div>
          <div id="ekstre-kutu" className="border border-slate-200 rounded-xl p-4 bg-white text-slate-900">
            <div className="text-[11px] text-slate-500">KREATİF AJANS · DIŞ ÖDEMELER</div>
            <div className="font-serif text-lg mb-3">{rYil} Aylık Rapor{rKisi ? ` · ${(liste.find((x) => x.id === rKisi)?.ad || '').toLocaleUpperCase('tr-TR')}` : ''}</div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] min-w-[520px]">
                <thead><tr className="text-left text-[11px] text-slate-500 border-b border-slate-200"><th className="py-2 font-semibold">Ay</th><th className="text-right font-semibold">Yapılan İş</th><th className="text-right font-semibold">Yapılan Ödeme</th><th className="text-right font-semibold">Aylık Fark</th><th className="text-right font-semibold">Ay Sonu Bakiye</th></tr></thead>
                <tbody>
                  {Math.abs(rapor.devir) > 0.005 && <tr className="border-b border-slate-100"><td className="py-2 italic">Devir (1 Ocak)</td><td /><td /><td /><td className="text-right tabular-nums font-semibold">{tl(rapor.devir)}</td></tr>}
                  {rapor.aylar.map((m) => (
                    <tr key={m.ad} className={`border-b border-slate-100 ${m.adet ? '' : 'text-slate-300'}`}>
                      <td className="py-2">{m.ad}</td>
                      <td className="text-right tabular-nums">{m.is ? tl(m.is) : '—'}</td>
                      <td className="text-right tabular-nums">{m.od ? tl(m.od) : '—'}</td>
                      <td className="text-right tabular-nums">{m.adet ? tl(m.fark) : '—'}</td>
                      <td className="text-right tabular-nums font-semibold">{tl(m.bakiye)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold border-t-2 border-slate-900"><td className="py-2">Toplam</td><td className="text-right tabular-nums">{tl(rapor.is)}</td><td className="text-right tabular-nums">{tl(rapor.od)}</td><td className="text-right tabular-nums">{tl(rapor.is - rapor.od)}</td><td className="text-right tabular-nums">{TL(rapor.son)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="text-[11px] text-slate-400 mt-3">Ay sonu bakiye, o aya kadar yapılan işler − ödemelerdir (kümülatif). Pozitif tutar ödenecek, eksi tutar açık (fazla ödeme) demektir.</div>
          </div>
        </Modal>
      )}
      {modal === 'duzenle' && k && (
        <Modal baslik={f.t === 'is' ? 'İşi Düzenle' : 'Ödemeyi Düzenle'} alt={k.ad.toLocaleUpperCase('tr-TR')} onClose={() => setModal(null)}>
          <Alan etiket={f.t === 'is' ? 'İş açıklaması' : 'Açıklama'}><textarea className={INPUT} rows={2} value={f.aciklama || ''} onChange={(e) => setF({ ...f, aciklama: e.target.value })} /></Alan>
          <div className="grid grid-cols-2 gap-3">
            <Alan etiket={f.t === 'is' ? 'Ücret (₺)' : 'Ödenen tutar (₺)'}><input className={INPUT} inputMode="decimal" value={f.tutar || ''} onChange={(e) => setF({ ...f, tutar: e.target.value })} /></Alan>
            <Alan etiket="Tarih"><input className={INPUT} type="date" value={f.tarih || ''} onChange={(e) => setF({ ...f, tarih: e.target.value })} /></Alan>
          </div>
          {f.t === 'is' && <Alan etiket="İlgili marka (isteğe bağlı)"><input className={INPUT} value={f.marka || ''} onChange={(e) => setF({ ...f, marka: e.target.value })} /></Alan>}
          {hata && <div className="text-xs text-rose-600 mt-3">{hata}</div>}
          <div className="flex justify-end gap-2 mt-4"><button className={BTN} onClick={() => setModal(null)}>Vazgeç</button><button className={BTN_DARK} disabled={busy} onClick={duzenle}>Kaydet</button></div>
        </Modal>
      )}
      {modal === 'ekstre' && k && ekstre && (
        <Modal genis onClose={() => setModal(null)}>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
            <div className="flex gap-2">
              <Alan etiket="Başlangıç"><input className={INPUT} type="date" value={ekA} onChange={(e) => setEkA(e.target.value)} /></Alan>
              <Alan etiket="Bitiş"><input className={INPUT} type="date" value={ekB} onChange={(e) => setEkB(e.target.value)} /></Alan>
            </div>
            <div className="flex gap-2"><button className={BTN} onClick={() => window.print()}><Printer size={13} className="inline -mt-0.5" /> Yazdır / PDF</button><button className={BTN} onClick={() => setModal(null)}><X size={13} className="inline -mt-0.5" /> Kapat</button></div>
          </div>
          <div id="ekstre-kutu" className="border border-slate-200 rounded-xl p-4 bg-white text-slate-900">
            <div className="flex flex-wrap justify-between gap-3 mb-3">
              <div>
                <div className="text-[11px] text-slate-500">KREATİF AJANS · DIŞ ÖDEME EKSTRESİ</div>
                <div className="font-serif text-lg uppercase">{k.ad}</div>
                <div className="text-xs text-slate-500">{k.kat}{k.not ? ` · ${k.not}` : ''}</div>
              </div>
              <div className="text-right text-xs text-slate-500">Dönem<br /><b className="text-slate-900">{ekA ? trTarih(ekA) : '—'} – {ekB ? trTarih(ekB) : '—'}</b><br />Düzenlenme: {trTarih(bugun())}</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] min-w-[520px]">
                <thead><tr className="text-left text-[11px] text-slate-500 border-b border-slate-200"><th className="py-2 font-semibold">Tarih</th><th className="font-semibold">Açıklama</th><th className="text-right font-semibold">Borç (iş)</th><th className="text-right font-semibold">Ödeme</th><th className="text-right font-semibold">Bakiye</th></tr></thead>
                <tbody>
                  <tr className="border-b border-slate-100"><td /><td className="py-2 italic">Devir bakiyesi</td><td /><td /><td className="text-right tabular-nums font-semibold">{tl(ekstre.dev)}</td></tr>
                  {ekstre.ic.map((h) => (
                    <tr key={h.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-2 whitespace-nowrap">{trTarih(h.d)}</td><td className="pr-2">{h.a}{h.m && <span className="text-slate-400"> ({h.m})</span>}</td>
                      <td className="text-right tabular-nums">{h.t === 'is' ? tl(h.u) : ''}</td><td className="text-right tabular-nums">{h.t === 'od' ? tl(h.u) : ''}</td><td className="text-right tabular-nums">{tl(h.run)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold border-t-2 border-slate-900"><td /><td className="py-2">Dönem toplamı / Kalan bakiye</td><td className="text-right tabular-nums">{tl(ekstre.ti)}</td><td className="text-right tabular-nums">{tl(ekstre.to)}</td><td className="text-right tabular-nums">{TL(ekstre.run)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="text-[11px] text-slate-400 mt-3">Bakiye = toplam iş tutarı − yapılan ödemeler. Pozitif bakiye ödenmesi gereken tutarı, eksi bakiye (Açık) fazla ödemeyi gösterir.</div>
          </div>
        </Modal>
      )}
    </div>
  );
}
