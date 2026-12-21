/** Extracts a concise, human-readable device/browser label from a User-Agent header. */
export function parseDeviceLabel(userAgent?: string): string {
  if (!userAgent) return 'Unknown device';
  const ua = userAgent.toLowerCase();

  let os = 'Unknown OS';
  if (ua.includes('iphone')) os = 'iPhone';
  else if (ua.includes('ipad')) os = 'iPad';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('mac os x') || ua.includes('macintosh')) os = 'macOS';
  else if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('linux')) os = 'Linux';

  let browser = 'Browser';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('crios') || (ua.includes('chrome') && !ua.includes('edg/'))) browser = 'Chrome';
  else if (ua.includes('fxios') || ua.includes('firefox')) browser = 'Firefox';
  else if (ua.includes('safari') && !ua.includes('chrome')) browser = 'Safari';

  return `${os} · ${browser}`;
}
