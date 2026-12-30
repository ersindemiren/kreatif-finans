// Kullanıcı listesi: Vercel Blob (private) içinde tek bir JSON dosyası.
import { get, put } from '@vercel/blob';
import { DEFAULT_USERS, PAGES } from './config.js';

const PATH = 'kf-auth/users.json';

export const normEmail = (e) => String(e || '').trim().toLowerCase();

// Depolama: varsayılan Blob; testlerde setStore ile değiştirilir.
let store = {
  async read() {
    const r = await get(PATH, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  },
  async write(users) {
    await put(PATH, JSON.stringify(users), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  },
};
export const setStore = (s) => { store = s; };

export function sanitizeUser(u) {
  const email = normEmail(u.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Geçersiz e-posta');
  const role = u.role === 'admin' ? 'admin' : 'member';
  const pages = role === 'admin' ? PAGES : PAGES.filter((p) => (u.pages || []).includes(p));
  // fiyatGizle: yalnızca üyeler için; Süre Analiz'de Fark / fiyat bilgisi görünmez
  return { email, name: String(u.name || '').trim().slice(0, 80), title: String(u.title || '').trim().slice(0, 80), role, pages, fiyatGizle: role === 'member' && u.fiyatGizle === true, v: 4 };
}

export async function listUsers() {
  let users = null;
  try { users = await store.read(); } catch (err) { throw new Error('Kullanıcı listesi okunamadı'); }
  if (!Array.isArray(users) || !users.length) {
    users = DEFAULT_USERS.map(sanitizeUser);
    await store.write(users);
  }
  // Tek seferlik geçişler: v2 Süre Analiz personel/departman, v3 Karşılaştırma, v4 Dış Ödemeler yetkisi eklendi.
  // Eski sürümde tüm sayfalara yetkisi olan üyeler o güne kadarki yeni Süre Analiz yetkilerini alır; kısıtlı üyelerde "Süre Analiz" yalnızca müşteri görünümü kalır.
  // Dış Ödemeler yetkisini yalnızca adminler otomatik alır (üyelere Yönetim'den elle verilir).
  if (users.some((u) => u.v !== 4)) {
    const SURE_YENI = ['sureAnalizPersonel', 'sureAnalizDepartman', 'sureAnalizKarsilastirma'];
    users = users.map((u) => {
      if (u.v === 4) return u;
      if (u.role === 'admin') return sanitizeUser(u);
      if (u.v === 3) return sanitizeUser(u);
      const eski = PAGES.filter((p) => p !== 'disOdemeler' && (u.v === 2 ? p !== 'sureAnalizKarsilastirma' : !SURE_YENI.includes(p)));
      const tam = eski.every((p) => (u.pages || []).includes(p));
      return sanitizeUser({ ...u, pages: tam ? PAGES.filter((p) => p !== 'disOdemeler') : u.pages });
    });
    await store.write(users);
  }
  return users;
}

export async function findUser(email) {
  const e = normEmail(email);
  return (await listUsers()).find((u) => u.email === e) || null;
}

// En az bir admin her zaman kalmalı.
export async function upsertUser(input) {
  const user = sanitizeUser(input);
  const users = await listUsers();
  const i = users.findIndex((u) => u.email === user.email);
  const next = i >= 0 ? users.map((u, k) => (k === i ? user : u)) : [...users, user];
  if (!next.some((u) => u.role === 'admin')) throw new Error('En az bir admin kalmalı');
  await store.write(next);
  return next;
}

export async function removeUser(email) {
  const e = normEmail(email);
  const users = await listUsers();
  const next = users.filter((u) => u.email !== e);
  if (next.length === users.length) throw new Error('Kullanıcı bulunamadı');
  if (!next.some((u) => u.role === 'admin')) throw new Error('En az bir admin kalmalı');
  await store.write(next);
  return next;
}
