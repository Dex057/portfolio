import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET, POST } from '../api/visitas.js';

const post = (site = 'same-origin') => POST(new Request('http://x/api/visitas', { method: 'POST', headers: { 'sec-fetch-site': site } }));

test('contador de visitantes', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.equal((await GET()).status, 503); // sem Redis configurado

  Object.assign(process.env, { KV_REST_API_URL: 'http://redis', KV_REST_API_TOKEN: 't', VERCEL_ENV: 'production' });
  let total = null;
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    if (JSON.parse(body)[0] === 'INCR') total++;
    return Response.json({ result: total === null ? null : String(total) });
  });
  assert.deepEqual(await (await GET()).json(), { total: 0 }); // chave ainda não existe
  assert.deepEqual(await (await post()).json(), { total: 1 });
  assert.equal((await post('cross-site')).status, 403);
  process.env.VERCEL_ENV = 'preview';
  assert.deepEqual(await (await post()).json(), { total: 1 }); // preview não soma
});
