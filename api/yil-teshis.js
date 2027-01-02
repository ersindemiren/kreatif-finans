import { json, currentUser } from './_lib/http.js';
import { fetchSources, kullanilabilirYillar } from './_lib/source.js';

// Yönetici için yıl kaynağı tanısı: hangi yıllar tanımlı, Apps Script'ten hangi sekmeler geliyor (anahtar/URL yazdırılmaz).
export default async function handler(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: 'Giriş gerekli' });
    if (user.role !== 'admin') return json(res, 403, { error: 'Bu işlem için admin yetkisi gerekir' });
    const yil = new URL(req.url, 'http://x').searchParams.get('yil');
    const out = { tanimliYillar: kullanilabilirYillar(), istenen: yil };
    try {
      const src = await fetchSources(process.env, yil);
      const fee = src.fee || {};
      const dKey = Object.keys(fee).find((k) => /^DASH \d{2}_RAW$/.test(k));
      out.secilenYil = src.yil;
      out.feeSekmeler = Object.keys(fee).filter((k) => !k.endsWith('_RAW'));
      out.dashAnahtar = dKey || null;
      out.dashSatirSayisi = dKey ? fee[dKey].length : 0;
      out.dashIlkSatirlar = dKey ? fee[dKey].slice(0, 5).map((r) => r.slice(0, 6)) : null;
      out.giderBaslik = Object.keys((fee['GİDERLER'] || [])[0] || {}).slice(0, 3);
      out.satisVar = !!src.satis;
      out.satisHata = src.satisError || null;
      out.satisSekmeler = src.satis ? Object.keys(src.satis).filter((k) => !k.endsWith('_RAW')).slice(0, 14) : null;
    } catch (e) { out.hata = e.message; }
    return json(res, 200, out);
  } catch (e) { return json(res, 500, { error: e.message }); }
}
