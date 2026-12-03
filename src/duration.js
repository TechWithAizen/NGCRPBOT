const UNIT_SECONDS = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
  w: 604800,
};

/**
 * Parses human duration strings like "30m", "2h", "7d", "1d12h30m", "2w".
 * Returns total seconds, or null if invalid.
 */
export function parseDuration(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  const regex = /(\d+)([smhdw])/g;
  let match;
  let total = 0;
  let consumed = 0;

  while ((match = regex.exec(cleaned)) !== null) {
    if (match.index !== consumed) return null;
    consumed += match[0].length;
    const value = Number(match[1]);
    const unit = match[2];
    if (!Number.isFinite(value) || value <= 0) return null;
    total += value * UNIT_SECONDS[unit];
  }

  if (consumed !== cleaned.length || total <= 0) return null;
  return total;
}

/**
 * Formats seconds into a readable string like "1d 12h 30m".
 */
export function formatDuration(seconds) {
  let rem = Math.max(1, Math.floor(seconds));
  const days = Math.floor(rem / 86400);
  rem %= 86400;
  const hours = Math.floor(rem / 3600);
  rem %= 3600;
  const minutes = Math.floor(rem / 60);
  const secs = rem % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0 && parts.length === 0) parts.push(`${secs}s`);
  return parts.join(' ');
}
