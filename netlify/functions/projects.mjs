// Proje listesi. Okuma herkese açık, kaydetme ADMIN_PASSWORD ister.
// Liste bir bütün olarak saklanır; sıra, dizideki sıradır. Görseller blog.mjs içindeki /api/img ile yüklenir.
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';

export const config = { path: '/api/projects' };

const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });
const sha = s => createHash('sha256').update(s).digest();
const s = (v, n) => String(v ?? '').trim().slice(0, n);
const tags = v => (Array.isArray(v) ? v : []).map(t => s(t, 60)).filter(Boolean).slice(0, 20);
const refs = a => new Set((a ?? []).map(p => /^img:(\w{1,40})$/.exec(p.image)?.[1]).filter(Boolean));

function denied(req) {
  const pass = process.env.ADMIN_PASSWORD ?? '';
  if (pass.length < 12) return json({ error: 'setup' }, 503);
  const given = decodeURIComponent((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  return timingSafeEqual(sha(given), sha(pass)) ? null : json({ error: 'password' }, 401);
}

const clean = p => ({
  id: s(p?.id, 40), title: s(p?.title, 120), titleEn: s(p?.titleEn, 120), status: s(p?.status, 120), statusEn: s(p?.statusEn, 120),
  text: s(p?.text, 800), textEn: s(p?.textEn, 800), tags: tags(p?.tags), tagsEn: tags(p?.tagsEn),
  url: /^https?:\/\//i.test(p?.url ?? '') ? s(p.url, 500) : '', link: s(p?.link, 60), linkEn: s(p?.linkEn, 60),
  image: /^(img:\w{1,40}|art:\w{1,40}|[\w-]+\.(webp|png|jpe?g|gif))$/.test(p?.image ?? '') ? p.image : '', hidden: !!p?.hidden,
});

export default async req => {
  try {
    const store = getStore({ name: 'blog', consistency: 'strong' });
    const now = (await store.get('projects', { type: 'json' })) ?? { rev: 0, items: null };
    if (req.method === 'GET') return json(now);
    const no = denied(req);
    if (no) return no;
    if (req.method !== 'PUT') return json({ error: 'method' }, 405);

    const text = await req.text();
    if (text.length > 500_000) return json({ error: 'size' }, 413);
    const b = JSON.parse(text);
    if (!Array.isArray(b?.items) || b.items.length > 100) return json({ error: 'format' }, 400);
    // Liste bu arada başka bir cihazdan değiştiyse üzerine yazma
    if (b.rev !== now.rev) return json({ error: 'conflict' }, 409);
    const items = b.items.map(clean);
    if (items.some(p => !p.title || !/^\w+$/.test(p.id))) return json({ error: 'title' }, 400);
    if (new Set(items.map(p => p.id)).size !== items.length) return json({ error: 'format' }, 400);
    const next = { rev: now.rev + 1, items }, keep = refs(items);
    await store.setJSON('projects', next);
    await Promise.all([...refs(now.items)].filter(k => !keep.has(k)).map(k => store.delete('img/' + k)));
    return json(next);
  } catch (e) {
    console.error(e);
    const bad = e instanceof SyntaxError || e instanceof URIError;
    return json({ error: bad ? 'format' : 'server' }, bad ? 400 : 500);
  }
};
