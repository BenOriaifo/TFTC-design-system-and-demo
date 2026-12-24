export const SITE_ORIGIN = 'https://tftc-platform-dev.vercel.app';
export function normaliseContestantCode(value) {
  const code = String(value ?? '').trim().toUpperCase();
  return /^TFTC-[0-9]{4}$/.test(code) ? code : null;
}
export function contestantUrl(code, origin = SITE_ORIGIN, ref) {
  const safe = normaliseContestantCode(code);
  if (!safe) throw new TypeError('Invalid TFTC contestant code');
  const site = new URL(origin);
  if (site.protocol !== 'https:' && site.hostname !== 'localhost') throw new TypeError('HTTPS origin required');
  const url = new URL('/contestant/' + safe, site.origin);
  if (typeof ref === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(ref)) url.searchParams.set('ref', ref);
  return url.toString();
}
export function contestantShareText(name, code) {
  const safe = normaliseContestantCode(code);
  if (!safe || !String(name ?? '').trim()) throw new TypeError('Valid contestant required');
  return 'Meet ' + String(name).trim() + ' (' + safe + ') on TFTC Live Show 2027. Explore their profile and support them in the current voting experience.';
}
export function contestantPreview(name, code, category, city) {
  const safe = normaliseContestantCode(code);
  if (!safe || !String(name ?? '').trim()) throw new TypeError('Valid contestant required');
  const title = String(name).trim() + ' | TFTC Live Show 2027';
  const details = [category, city].map(s => String(s || '').trim()).filter(Boolean).join(' · ');
  const description = String(name).trim() + ' (' + safe + ')' + (details ? ' · ' + details : '') + '. Explore this contestant profile and current TFTC voting experience.';
  return {title, description, url: contestantUrl(safe), imageUrl: SITE_ORIGIN + '/api/social-card?code=' + safe};
}
