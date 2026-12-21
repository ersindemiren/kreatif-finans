// Dış ödemeler: admin ve 'disOdemeler' yetkisi verilen üyeler. GET liste, PUT işlem (kayıt aç, iş ekle, ödeme yap, sil).
import { json, sameOriginJson, readBody, currentUser } from './_lib/http.js';
import { readDisOdemeler, islemDisOdeme } from './_lib/disOdeme.js';

export default async function handler(req, res) {
  try {
    const me = await currentUser(req);
    if (!me) return json(res, 401, { error: 'Giriş gerekli' });
    if (me.role !== 'admin' && !(me.pages || []).includes('disOdemeler')) return json(res, 403, { error: 'Bu sayfa için yetkiniz yok' });
    if (req.method === 'GET') return json(res, 200, { kayitlar: await readDisOdemeler() });
    if (req.method === 'PUT') {
      if (!sameOriginJson(req)) return json(res, 403, { error: 'İstek reddedildi' });
      return json(res, 200, { kayitlar: await islemDisOdeme(await readBody(req), me.role) });
    }
    return json(res, 405, { error: 'Yöntem desteklenmiyor' });
  } catch (err) {
    return json(res, 400, { error: err.message || 'İşlem yapılamadı' });
  }
}
