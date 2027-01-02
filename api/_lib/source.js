// Google Apps Script uç noktalarından ham veriyi çeker (anahtarlar yalnızca sunucuda).
async function getOnce(url, key, what) {
  const res = await fetch(`${url}?key=${encodeURIComponent(key)}`);
  if (!res.ok) throw new Error(`${what} verisi alınamadı (HTTP ${res.status})`);
  const j = await res.json();
  if (j.error) throw new Error(`${what}: ${j.error}`);
  return j;
}

// Apps Script zaman zaman geçici hata verir ("Service Spreadsheets failed"); kısa aralıkla 3 kez dener.
async function getJson(url, key, what) {
  let err;
  for (let a = 0; a < 3; a += 1) {
    try { return await getOnce(url, key, what); } catch (e) { err = e; if (a < 2) await new Promise((r) => setTimeout(r, 800)); }
  }
  throw err;
}

// Yıl bazlı kaynaklar: FEE_URL_2027 / FEE_KEY_2027 / SATIS_URL_2027 / SATIS_KEY_2027 gibi.
// Eski (yıl eksiz) FEE_URL, FEE_KEY, SATIS_URL, SATIS_KEY değişkenleri 2026 dosyalarıdır. ODEME_URL/ODEME_KEY tüm yıllar için tektir.
const ESKI_YIL = 2026;
const degerler = (env, ad, yil) => (env[`${ad}_${yil}`] ? env[`${ad}_${yil}`] : yil === ESKI_YIL ? env[ad] : undefined);

// Fee kaynağı tanımlı (URL + anahtar) yıllar, küçükten büyüğe
export function kullanilabilirYillar(env = process.env) {
  const yillar = new Set();
  if (env.FEE_URL && env.FEE_KEY) yillar.add(ESKI_YIL);
  Object.keys(env).forEach((k) => {
    const m = /^FEE_URL_(\d{4})$/.exec(k);
    if (m && env[k] && env[`FEE_KEY_${m[1]}`]) yillar.add(Number(m[1]));
  });
  return [...yillar].sort((a, b) => a - b);
}

// Gösterilecek yıl: istenen yıl tanımlıysa o; değilse AKTIF_YIL / içinde bulunulan yıl; o da tanımlı değilse tanımlı olanların en yenisi (ör. 2027 dosyası bağlanana kadar 2026 görünür)
export function yilSec(env = process.env, istenen, bugun = new Date()) {
  const yillar = kullanilabilirYillar(env);
  if (!yillar.length) return { yil: null, yillar };
  const aday = [Number(istenen), Number(env.AKTIF_YIL), bugun.getFullYear()].filter((y) => Number.isInteger(y));
  const yil = aday.find((y) => yillar.includes(y)) ?? yillar[yillar.length - 1];
  return { yil, yillar };
}

// Yıl başına kısa süreli önbellek (sunucu örneği başına): yıl değiştirirken Apps Script'e tekrar tekrar gidilmez
const KAYNAK_TTL = 60 * 1000;
const kaynakCache = new Map();
export function fetchSources(env = process.env, istenenYil) {
  const { yil } = yilSec(env, istenenYil);
  const hit = kaynakCache.get(yil);
  if (hit && Date.now() - hit.at < KAYNAK_TTL) return hit.p;
  const p = fetchSourcesHam(env, istenenYil);
  kaynakCache.set(yil, { at: Date.now(), p });
  p.catch(() => kaynakCache.delete(yil));
  return p;
}

async function fetchSourcesHam(env, istenenYil) {
  const { ODEME_URL, ODEME_KEY } = env;
  const { yil, yillar } = yilSec(env, istenenYil);
  if (!yil || !ODEME_URL || !ODEME_KEY) throw new Error('Sunucu ortam değişkenleri eksik (FEE_URL, FEE_KEY, ODEME_URL, ODEME_KEY)');
  const [fee, odeme] = await Promise.all([
    getJson(degerler(env, 'FEE_URL', yil), degerler(env, 'FEE_KEY', yil), `FEE ${yil} YENİ`),
    getJson(ODEME_URL, ODEME_KEY, 'MÜŞTERİDEN GELECEK ÖDEMELER'),
  ]);
  let satis = null;
  let satisError = null;
  const sUrl = degerler(env, 'SATIS_URL', yil);
  const sKey = degerler(env, 'SATIS_KEY', yil);
  if (sUrl && sKey) {
    try { satis = await getJson(sUrl, sKey, `SATIŞ TABLOSU ${yil}`); } catch (e) { satisError = e.message; }
  }
  return { fee, odeme, satis, satisError, yil, yillar };
}
