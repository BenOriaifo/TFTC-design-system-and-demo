export function validateYouTubeUrl(source) {
  let url;
  try { url = new URL(String(source ?? '').trim()); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null;
  let id = null;
  if (url.hostname === 'youtu.be') id = /^\/[A-Za-z0-9_-]{11}$/.test(url.pathname) ? url.pathname.slice(1) : null;
  else if (['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else if (url.pathname.startsWith('/shorts/') || url.pathname.startsWith('/embed/')) id = url.pathname.split('/')[2];
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  return {id,url:'https://www.youtube.com/watch?v='+id};
}
