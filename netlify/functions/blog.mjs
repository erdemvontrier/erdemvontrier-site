// Blog sunucusu. Okuma herkese açık, yazma ADMIN_PASSWORD ister.
// Şifre Netlify panelindeki ortam değişkeninde durur, bu dosyaya yazma.
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';

export const config = { path: ['/api/posts', '/api/posts/:id', '/api/img/:id', '/api/auth'] };

const ID = /^\w{1,40}$/, TYPES = ['image/webp', 'image/png', 'image/jpeg', 'image/gif'];
const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });
const sha = s => createHash('sha256').update(s).digest();
const refs = p => new Set([...`${p?.cover ?? ''} ${p?.body ?? ''}`.matchAll(/img:(\w{1,40})/g)].map(m => m[1]));

function denied(req) {
  const pass = process.env.ADMIN_PASSWORD ?? '';
  if (pass.length < 12) return json({ error: 'setup' }, 503);
  const given = decodeURIComponent((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  return timingSafeEqual(sha(given), sha(pass)) ? null : json({ error: 'password' }, 401);
}

export default async (req, context) => {
  try {
    const { pathname } = new URL(req.url), id = context.params?.id;
    if (id !== undefined && !ID.test(id)) return json({ error: 'id' }, 400);
    const store = getStore({ name: 'blog', consistency: 'strong' });
    const read = async () => (await store.get('posts', { type: 'json' })) ?? [];
    const isImg = pathname.startsWith('/api/img/');

    if (req.method === 'GET' && isImg) {
      const r = await store.getWithMetadata('img/' + id, { type: 'arrayBuffer' });
      if (!r) return json({ error: 'missing' }, 404);
      return new Response(r.data, { headers: { 'content-type': TYPES.includes(r.metadata.type) ? r.metadata.type : 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } });
    }
    if (req.method === 'GET' && pathname === '/api/posts') return json(await read());

    const no = denied(req);
    if (no) return no;
    if (pathname === '/api/auth') return json({ ok: true });

    if (req.method === 'PUT' && isImg) {
      const type = req.headers.get('content-type');
      if (!TYPES.includes(type)) return json({ error: 'type' }, 415);
      const data = await req.arrayBuffer();
      if (!data.byteLength || data.byteLength > 4_000_000) return json({ error: 'size' }, 413);
      await store.set('img/' + id, data, { metadata: { type } });
      return json({ ok: true });
    }
    if (id && !isImg && req.method === 'PUT') {
      const text = await req.text();
      if (text.length > 1_000_000) return json({ error: 'size' }, 413);
      const b = JSON.parse(text), s = (v, n) => String(v ?? '').slice(0, n);
      const post = {
        id, slug: s(b.slug, 80), title: s(b.title, 300), summary: s(b.summary, 1000),
        tags: (Array.isArray(b.tags) ? b.tags : []).slice(0, 30).map(t => s(t, 60)),
        date: s(b.date, 10), updated: Number(b.updated) || Date.now(), status: 'published',
        pinned: !!b.pinned, cover: s(b.cover, 500), body: String(b.body ?? ''), images: {},
      };
      if (!post.title || !post.slug) return json({ error: 'title' }, 400);
      const all = await read(), i = all.findIndex(p => p.id === id), old = refs(all[i]), now = refs(post);
      i < 0 ? all.push(post) : all[i] = post;
      await store.setJSON('posts', all);
      await Promise.all([...old].filter(k => !now.has(k)).map(k => store.delete('img/' + k)));
      return json(post);
    }
    if (id && !isImg && req.method === 'DELETE') {
      const all = await read(), post = all.find(p => p.id === id);
      await store.setJSON('posts', all.filter(p => p.id !== id));
      // keep=1: yazı taslağa alındı, görselleri dursun
      if (post && !new URL(req.url).searchParams.has('keep')) await Promise.all([...refs(post)].map(k => store.delete('img/' + k)));
      return json({ ok: true });
    }
    return json({ error: 'method' }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof SyntaxError || e instanceof URIError ? 'format' : 'server' }, e instanceof SyntaxError || e instanceof URIError ? 400 : 500);
  }
};
