// Contador de visitantes: GET lê, POST soma 1. Só o total é guardado, nenhum dado de quem visita.
// ponytail: um visitante por navegador (localStorage); dá para inflar com script. Rate limit no firewall se isso importar.
async function redis(command) {
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
  if (!url || !token) throw new Error('Redis não configurado');
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error(`Redis respondeu ${res.status}`);
  return Number((await res.json()).result ?? 0);
}

async function reply(command) {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    return Response.json({ total: await redis(command) }, { headers });
  } catch (err) {
    console.error('visitas:', err);
    return Response.json({ error: 'indisponível' }, { status: 503, headers });
  }
}

export const GET = () => reply(['GET', 'visitas']);

export function POST(request) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return new Response(null, { status: 403 });
  // Previews só leem, para não misturar testes com visitas reais
  return process.env.VERCEL_ENV === 'production' ? reply(['INCR', 'visitas']) : GET();
}
