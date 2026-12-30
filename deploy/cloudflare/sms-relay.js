// Cloudflare Worker: relays OTP SMS requests to SMS India Hub, because the server's
// network cannot reach cloud.smsindiahub.in. Only this server and this one path are allowed.
const ALLOWED_IPS = ['189.72.159.166', '2a02:4780:63:c667::1'];
const PATH = '/vendorsms/pushsms.aspx';

export default {
  async fetch(request) {
    if (!ALLOWED_IPS.includes(request.headers.get('cf-connecting-ip') || '')) {
      return new Response('Forbidden', { status: 403 });
    }
    const url = new URL(request.url);
    if (url.pathname !== PATH || !['GET', 'POST'].includes(request.method)) {
      return new Response('Not Found', { status: 404 });
    }
    return fetch('https://cloud.smsindiahub.in' + PATH + url.search, {
      method: request.method,
      headers: {
        Accept: 'application/json, text/plain;q=0.9, */*;q=0.8',
        'Content-Type': request.headers.get('content-type') || 'application/x-www-form-urlencoded',
      },
      body: request.method === 'POST' ? await request.text() : undefined,
    });
  },
};
