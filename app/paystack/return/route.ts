const referencePattern = /^TFTC-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function GET(request: Request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get('reference') || url.searchParams.get('trxref') || '';
  if (!referencePattern.test(reference)) {
    return new Response('Invalid payment reference.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const message = JSON.stringify({ type: 'tftc-paystack-return', reference });
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Payment returned</title><body><p>Returning to registration…</p><script>window.opener&&window.opener.postMessage(${message},window.location.origin);window.close();</script></body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer'
    }
  });
}
