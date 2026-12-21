// Dış ödemeler (Yönetim > Dış Ödemeler): kayıt (kişi/firma) → iş/ücret ve ödeme hareketleri. Blob, private.
import { get, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

const PATH = 'kf-auth/dis-odemeler.json';
let store = {
  async read() {
    const r = await get(PATH, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  },
  async write(v) {
    await put(PATH, JSON.stringify(v), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  },
};
export const setDisOdemeStore = (s) => { store = s; };

const yuvarla = (n) => Math.round(Number(n) * 100) / 100;
const yeniId = () => randomUUID().slice(0, 8);
const tarihOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(s));
const metin = (s, max) => String(s || '').trim().slice(0, max);

export const bakiye = (k) => yuvarla((k.hr || []).reduce((a, h) => a + (h.t === 'is' ? h.u : -h.u), 0));

export async function readDisOdemeler() {
  try {
    const v = await store.read();
    return Array.isArray(v?.kayitlar) ? v.kayitlar : [];
  } catch { return []; }
}
const yaz = async (kayitlar) => { await store.write({ kayitlar }); return kayitlar; };

export async function islemDisOdeme(g, rol) {
  if ((g.op === 'kayitAc' || g.op === 'kayitSil') && rol !== 'admin') throw new Error('Kayıt açma ve silme yalnızca admin yetkisindedir');
  const kayitlar = await readDisOdemeler();
  const bul = (id) => {
    const k = kayitlar.find((x) => x.id === id);
    if (!k) throw new Error('Kayıt bulunamadı');
    return k;
  };
  const tutarAl = () => {
    const u = yuvarla(g.tutar);
    if (!Number.isFinite(u) || u <= 0 || u > 1e9) throw new Error('Tutar 0’dan büyük olmalı');
    return u;
  };
  switch (g.op) {
    case 'kayitAc': {
      const ad = metin(g.ad, 120);
      if (!ad) throw new Error('Kişi / firma adı gerekli');
      kayitlar.push({ id: yeniId(), ad, kat: metin(g.kat, 60), not: metin(g.not, 200), hr: [] });
      break;
    }
    case 'isEkle': {
      const k = bul(g.kayit);
      const a = metin(g.aciklama, 300);
      if (!a) throw new Error('İş açıklaması gerekli');
      if (!tarihOk(g.tarih)) throw new Error('Geçerli bir tarih girin');
      k.hr.push({ id: yeniId(), t: 'is', d: g.tarih, a, m: metin(g.marka, 80).toLocaleUpperCase('tr-TR'), u: tutarAl() });
      break;
    }
    case 'odemeYap': {
      const k = bul(g.kayit);
      const u = tutarAl();
      if (!tarihOk(g.tarih)) throw new Error('Geçerli bir tarih girin');
      k.hr.push({ id: yeniId(), t: 'od', d: g.tarih, a: metin(g.aciklama, 300) || 'Ödeme', m: '', u });
      break;
    }
    case 'hareketDuzenle': {
      const k = bul(g.kayit);
      const h = k.hr.find((x) => x.id === g.id);
      if (!h) throw new Error('Hareket bulunamadı');
      if (!tarihOk(g.tarih)) throw new Error('Geçerli bir tarih girin');
      const a = metin(g.aciklama, 300);
      if (h.t === 'is' && !a) throw new Error('İş açıklaması gerekli');
      h.u = tutarAl();
      h.d = g.tarih;
      h.a = a || 'Ödeme';
      if (h.t === 'is') h.m = metin(g.marka, 80).toLocaleUpperCase('tr-TR');
      break;
    }
    case 'hareketSil': {
      const k = bul(g.kayit);
      const yeni = k.hr.filter((h) => h.id !== g.id);
      if (yeni.length === k.hr.length) throw new Error('Hareket bulunamadı');
      k.hr = yeni;
      break;
    }
    case 'kayitSil': {
      const k = bul(g.kayit);
      if (k.hr.length) throw new Error('Hareketi olan kayıt silinemez; önce hareketleri silin');
      kayitlar.splice(kayitlar.indexOf(k), 1);
      break;
    }
    default:
      throw new Error('Bilinmeyen işlem');
  }
  return yaz(kayitlar);
}
