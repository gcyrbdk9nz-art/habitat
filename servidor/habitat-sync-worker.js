/* Habitat — servidor mínimo de atualização automática (Cloudflare Worker + KV).
   Guarda só um bloco CRIPTOGRAFADO por "sala" (o app cifra com AES-GCM antes de enviar;
   a chave fica só no link que o remetente manda ao gestor). O servidor não consegue ler nada.
   GET  /s/<sala>  -> devolve o último bloco
   PUT  /s/<sala>  -> grava (exige o token de escrita da sala; o 1º envio registra o token)
   Variáveis: HAB (KV namespace), ORIGENS (opcional, ex.: "https://gcyrbdk9nz-art.github.io") */
const MAX_BYTES = 4 * 1024 * 1024;
async function sha256hex(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const permitidas = (env.ORIGENS || 'https://gcyrbdk9nz-art.github.io').split(',').map(s => s.trim());
    const cors = {
      'Access-Control-Allow-Origin': permitidas.includes(origin) ? origin : permitidas[0],
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,X-Hab-Token',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const resp = (body, status, extra) => new Response(body, { status, headers: { ...cors, ...(extra || {}) } });
    if (req.method === 'OPTIONS') return resp(null, 204);
    const m = url.pathname.match(/^\/s\/([A-Za-z0-9_-]{16,64})$/);
    if (!m) return resp('Habitat sync', 404);
    const sala = m[1];
    if (req.method === 'GET') {
      const v = await env.HAB.get('d:' + sala, 'arrayBuffer');
      if (!v) return resp('', 404);
      return resp(v, 200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' });
    }
    if (req.method === 'PUT') {
      const tok = req.headers.get('X-Hab-Token') || '';
      if (tok.length < 20) return resp('token', 401);
      const h = await sha256hex(tok), dono = await env.HAB.get('t:' + sala);
      if (dono && dono !== h) return resp('proibido', 403);
      const body = await req.arrayBuffer();
      if (!body.byteLength || body.byteLength > MAX_BYTES) return resp('tamanho', 413);
      if (!dono) await env.HAB.put('t:' + sala, h);
      await env.HAB.put('d:' + sala, body);
      return resp(null, 204);
    }
    return resp('método', 405);
  },
};
