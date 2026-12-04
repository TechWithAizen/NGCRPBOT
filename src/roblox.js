import crypto from 'node:crypto';

const CLOUD_BASE = 'https://apis.roblox.com/cloud/v2';
const TOPIC_NAME = 'DiscordModActions';
const PUNISHMENT_STORE = 'PunishmentData';
const BAN_LOGS_STORE = 'BanLogs';
const CS_STORE = 'CommunityServiceV1';
const GMS_STORE = 'GangManagement_v1';
const ACTIVE_CS_INDEX_KEY = 'CS_ACTIVE_INDEX_V1';
const LIVE_QUEUE_KEY = 'DISCORD_LIVE_QUEUE';
const LIVE_SERVERS_KEY = 'LIVE_SERVERS_V1';

export const GANGS = [
  { name: 'LOS CRUZANO FAMILLIA', groupId: 278730727 },
  { name: '4K BROTHERS', groupId: 245164176 },
  { name: 'COLDHEARTZ', groupId: 90148192 },
  { name: 'ANARCHY X VILLACORTA DE FAMILLIA', groupId: 661349794 },
  { name: 'REAPER DE FAMLIA', groupId: 980221820 },
  { name: 'DARUMA DE FAMILIA', groupId: 281364689 },
  { name: 'Cosa Akuma', groupId: 637184580 },
  { name: 'KWATRO KANTOS', groupId: 926300266 },
  { name: 'LFE', groupId: 35378198 },
  { name: 'HT', groupId: 1025220293 },
  { name: 'BGN', groupId: 974010342 },
  { name: 'Nexus 404', groupId: 821868192 },
  { name: 'Mafia Cartel', groupId: 812890454 },
  { name: 'One Tap Gang', groupId: 201643050 },
  { name: 'WSC', groupId: 757707102 },
];

export const ACCESS_GMS_RANKS = ['Godfather', 'Underboss', 'Consigliere', 'Supremo'];

function getConfig() {
  const universeId = process.env.ROBLOX_UNIVERSE_ID?.trim();
  const apiKey = process.env.ROBLOX_API_KEY?.trim();
  if (!universeId) throw new Error('Missing ROBLOX_UNIVERSE_ID environment variable.');
  if (!apiKey) throw new Error('Missing ROBLOX_API_KEY environment variable.');
  return { universeId, apiKey };
}

async function cloudFetch(path, options = {}) {
  const { apiKey } = getConfig();
  const res = await fetch(`${CLOUD_BASE}${path}`, {
    ...options,
    headers: {
      'x-api-key': apiKey,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  return { ok: res.ok, status: res.status, json, text };
}

/**
 * Resolves a Roblox username or numeric UserId to { userId, username, displayName }.
 */
export async function resolveRobloxUser(rawInput) {
  const clean = String(rawInput || '').trim().replace(/^@/, '');
  if (!clean) {
    throw new Error('Please provide a Roblox username or UserId.');
  }

  if (/^\d+$/.test(clean)) {
    const userId = Number(clean);
    const res = await fetch(`https://users.roblox.com/v1/users/${userId}`);
    if (!res.ok) {
      throw new Error(`Roblox UserId \`${userId}\` was not found.`);
    }
    const data = await res.json();
    return {
      userId: Number(data.id),
      username: data.name,
      displayName: data.displayName || data.name,
    };
  }

  const res = await fetch('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      usernames: [clean],
      excludeBannedUsers: false,
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to look up Roblox username \`${clean}\` (HTTP ${res.status}).`);
  }

  const body = await res.json();
  const match = body?.data?.[0];
  if (!match) {
    throw new Error(`Roblox user \`${clean}\` was not found.`);
  }

  return {
    userId: Number(match.id),
    username: match.name,
    displayName: match.displayName || match.name,
  };
}

// --- Standard DataStore v2 helpers ---

function stripNulls(val) {
  if (Array.isArray(val)) {
    return val.filter((v) => v !== null && v !== undefined).map(stripNulls);
  }
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== null && v !== undefined) {
        out[k] = stripNulls(v);
      }
    }
    return out;
  }
  return val;
}

export async function getDataStoreEntry(storeName, entryKey) {
  const { universeId } = getConfig();
  const path = `/universes/${universeId}/data-stores/${encodeURIComponent(storeName)}/entries/${encodeURIComponent(entryKey)}`;
  const res = await cloudFetch(path, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`DataStore GET ${storeName}/${entryKey} failed (${res.status}): ${res.text}`);
  }
  return res.json?.value ?? null;
}

export async function setDataStoreEntry(storeName, entryKey, value) {
  const { universeId } = getConfig();
  const path = `/universes/${universeId}/data-stores/${encodeURIComponent(storeName)}/entries/${encodeURIComponent(entryKey)}?allowMissing=true`;
  const res = await cloudFetch(path, {
    method: 'PATCH',
    body: JSON.stringify({ value: stripNulls(value) }),
  });
  if (!res.ok) {
    throw new Error(`DataStore PATCH ${storeName}/${entryKey} failed (${res.status}): ${res.text}`);
  }
  return res.json;
}

// --- Ordered DataStore v2 helpers (BanLogs) ---

export async function setOrderedEntry(storeName, entryKey, value) {
  const { universeId } = getConfig();
  const path = `/universes/${universeId}/ordered-data-stores/${encodeURIComponent(storeName)}/scopes/global/entries/${encodeURIComponent(entryKey)}?allowMissing=true`;
  const res = await cloudFetch(path, {
    method: 'PATCH',
    body: JSON.stringify({ value: Math.round(value) }),
  });
  if (!res.ok) {
    throw new Error(`OrderedDataStore PATCH ${storeName}/${entryKey} failed (${res.status}): ${res.text}`);
  }
  return res.json;
}

export async function deleteOrderedEntry(storeName, entryKey) {
  const { universeId } = getConfig();
  const path = `/universes/${universeId}/ordered-data-stores/${encodeURIComponent(storeName)}/scopes/global/entries/${encodeURIComponent(entryKey)}`;
  const res = await cloudFetch(path, { method: 'DELETE' });
  if (res.status === 404) return;
  if (!res.ok) {
    throw new Error(`OrderedDataStore DELETE ${storeName}/${entryKey} failed (${res.status}): ${res.text}`);
  }
}

// --- Live MessagingService v2 + DataStore Queue fallback ---

async function pushLiveQueueFallback(payload) {
  const now = Math.floor(Date.now() / 1000);
  const existing = (await getDataStoreEntry(PUNISHMENT_STORE, LIVE_QUEUE_KEY)) || [];
  const list = Array.isArray(existing)
    ? existing.filter((item) => item && typeof item === 'object' && now - (Number(item.ts) || 0) <= 120)
    : [];
  list.push(payload);
  const trimmed = list.slice(-25);
  await setDataStoreEntry(PUNISHMENT_STORE, LIVE_QUEUE_KEY, trimmed);
}

export async function publishModAction(actionPayload) {
  const { universeId } = getConfig();
  const payload = {
    id: crypto.randomUUID(),
    ts: Math.floor(Date.now() / 1000),
    saveInGame: false,
    ...actionPayload,
  };

  const res = await cloudFetch(`/universes/${universeId}:publishMessage`, {
    method: 'POST',
    body: JSON.stringify({
      topic: TOPIC_NAME,
      message: JSON.stringify(payload),
    }),
  });

  if (res.ok) {
    return { delivery: 'MessagingService (<1s)', payload };
  }

  console.warn(`[Roblox] MessagingService failed (${res.status}): ${res.text}. Falling back to DISCORD_LIVE_QUEUE.`);
  await pushLiveQueueFallback(payload);
  return { delivery: 'DataStore Queue (~5s fallback)', payload };
}

// --- High-Level Moderation Actions ---

async function writePunishmentBan(userId, { isBanned, reason, staff, expiresAt }) {
  const key = `Player-${userId}`;
  const existing = (await getDataStoreEntry(PUNISHMENT_STORE, key)) || {};

  const nextData = {
    IsPlayerMuted: existing.IsPlayerMuted === true,
    MuteReason: existing.MuteReason ?? null,
    NameOfPersonWhoMuted: existing.NameOfPersonWhoMuted ?? null,
    IsPlayerBanned: Boolean(isBanned),
    BanReason: isBanned ? reason : null,
    NameOfPersonWhoBanned: isBanned ? staff : null,
    BanExpiresAt: isBanned && expiresAt ? expiresAt : null,
  };

  await setDataStoreEntry(PUNISHMENT_STORE, key, nextData);

  try {
    if (isBanned) {
      await setOrderedEntry(BAN_LOGS_STORE, key, 1);
    } else {
      await deleteOrderedEntry(BAN_LOGS_STORE, key);
    }
  } catch (err) {
    console.warn(`[Roblox] BanLogs OrderedDataStore sync warning: ${err.message}`);
  }
}

export async function globalBan({ userId, username, reason, staff }) {
  await writePunishmentBan(userId, {
    isBanned: true,
    reason,
    staff,
    expiresAt: null,
  });

  return publishModAction({
    action: 'globalban',
    userId,
    username,
    reason,
    staff,
  });
}

export async function timeBan({ userId, username, durationSeconds, reason, staff }) {
  const expiresAt = Math.floor(Date.now() / 1000) + durationSeconds;

  await writePunishmentBan(userId, {
    isBanned: true,
    reason,
    staff,
    expiresAt,
  });

  const live = await publishModAction({
    action: 'timeban',
    userId,
    username,
    reason,
    staff,
    expiresAt,
  });

  return { ...live, expiresAt };
}

export async function serverBan({ userId, username, reason, staff }) {
  return publishModAction({
    action: 'serverban',
    userId,
    username,
    reason,
    staff,
  });
}

export async function unban({ userId, username, staff }) {
  await writePunishmentBan(userId, {
    isBanned: false,
    reason: null,
    staff: null,
    expiresAt: null,
  });

  return publishModAction({
    action: 'unban',
    userId,
    username,
    staff,
  });
}

async function updateActiveCSIndex(userId, username, cs, csMax, reason, staff) {
  const uidStr = String(userId);
  const existing = (await getDataStoreEntry(CS_STORE, ACTIVE_CS_INDEX_KEY)) || {};
  const nextIndex = typeof existing === 'object' && !Array.isArray(existing) ? { ...existing } : {};

  if (cs > 0) {
    nextIndex[uidStr] = {
      userId,
      username,
      cs,
      csMax,
      reason: reason || 'None',
      admin: staff || 'Discord Staff',
      updatedAt: Math.floor(Date.now() / 1000),
    };
  } else {
    delete nextIndex[uidStr];
  }

  await setDataStoreEntry(CS_STORE, ACTIVE_CS_INDEX_KEY, nextIndex);
}

export async function comserve({ userId, username, amount, reason, staff }) {
  const cleanAmount = Math.max(1, Math.floor(amount));

  await setDataStoreEntry(CS_STORE, `CS_${userId}`, {
    CS: cleanAmount,
    CSMax: cleanAmount,
    Reason: reason,
    Admin: staff,
  });
  await updateActiveCSIndex(userId, username, cleanAmount, cleanAmount, reason, staff);

  return publishModAction({
    action: 'comserve',
    userId,
    username,
    amount: cleanAmount,
    reason,
    staff,
  });
}

export async function uncomserve({ userId, username, staff }) {
  await setDataStoreEntry(CS_STORE, `CS_${userId}`, {
    CS: 0,
    CSMax: 0,
    Reason: '',
    Admin: '',
  });
  await updateActiveCSIndex(userId, username, 0, 0, '', '');

  return publishModAction({
    action: 'uncomserve',
    userId,
    username,
    amount: 0,
    staff,
  });
}

export async function checkPlayerStatus(userId) {
  const [punishment, csData] = await Promise.all([
    getDataStoreEntry(PUNISHMENT_STORE, `Player-${userId}`),
    getDataStoreEntry(CS_STORE, `CS_${userId}`),
  ]);

  return {
    punishment: punishment || null,
    cs: csData || null,
  };
}

export async function getLivePlayers() {
  const raw = await getDataStoreEntry(PUNISHMENT_STORE, LIVE_SERVERS_KEY);
  const now = Math.floor(Date.now() / 1000);
  const servers = [];

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [serverId, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== 'object') continue;
      const updatedAt = Number(entry.updatedAt) || 0;
      if (now - updatedAt > 65) continue;
      const players = Array.isArray(entry.players) ? entry.players : [];
      servers.push({
        serverId,
        updatedAt,
        maxPlayers: Number(entry.maxPlayers) || 0,
        players,
      });
    }
  }

  servers.sort((a, b) => b.players.length - a.players.length);
  const totalPlayers = servers.reduce((sum, s) => sum + s.players.length, 0);

  return {
    servers,
    serverCount: servers.length,
    totalPlayers,
  };
}

export async function accessGms({ subAction, userId, username, displayName, groupId, rank, staff }) {
  const action = String(subAction || 'give').toLowerCase();
  const gang = GANGS.find((g) => g.groupId === Number(groupId));
  if (!gang) {
    throw new Error(`Invalid gang GroupId \`${groupId}\`.`);
  }

  const cleanRank = ACCESS_GMS_RANKS.includes(rank) ? rank : 'Godfather';
  const key = `gms_${userId}`;
  const gidStr = String(gang.groupId);
  const uidStr = String(userId);

  const existing = (await getDataStoreEntry(GMS_STORE, key)) || {};
  const nextAccessGangs =
    existing.AccessGangs && typeof existing.AccessGangs === 'object' && !Array.isArray(existing.AccessGangs)
      ? { ...existing.AccessGangs }
      : {};
  const nextGangs =
    existing.Gangs && typeof existing.Gangs === 'object' && !Array.isArray(existing.Gangs)
      ? { ...existing.Gangs }
      : {};

  const prevGangEntry = nextGangs[gidStr] && typeof nextGangs[gidStr] === 'object' ? nextGangs[gidStr] : {};
  const keyRemoved = prevGangEntry.KeyRemoved === true;

  const appliedRank = action === 'give' ? cleanRank : 'Member';
  const hasGmsAccess = action === 'give';

  if (action === 'give') {
    nextAccessGangs[gidStr] = true;
    nextGangs[gidStr] = {
      Rank: cleanRank,
      KeyRemoved: keyRemoved,
    };
  } else {
    delete nextAccessGangs[gidStr];
    nextGangs[gidStr] = {
      Rank: 'Member',
      KeyRemoved: keyRemoved,
    };
  }

  await setDataStoreEntry(GMS_STORE, key, {
    AccessGangs: nextAccessGangs,
    Gangs: nextGangs,
  });

  // Sync per-gang offline roster (gms_roster_<groupId>) used by in-game /gms and /accessgms panels
  const rosterKey = `gms_roster_${gidStr}`;
  const existingRoster = (await getDataStoreEntry(GMS_STORE, rosterKey)) || {};
  const nextRoster =
    typeof existingRoster === 'object' && !Array.isArray(existingRoster) ? { ...existingRoster } : {};
  const shouldStoreInRoster = appliedRank !== 'Member' || keyRemoved || hasGmsAccess;

  if (shouldStoreInRoster) {
    nextRoster[uidStr] = {
      UserId: userId,
      Name: username || uidStr,
      DisplayName: displayName || username || uidStr,
      Rank: appliedRank,
      KeyRemoved: keyRemoved,
      HasGmsAccess: hasGmsAccess,
    };
  } else {
    delete nextRoster[uidStr];
  }
  await setDataStoreEntry(GMS_STORE, rosterKey, nextRoster);

  const live = await publishModAction({
    action: 'accessgms',
    subAction: action,
    userId,
    username,
    groupId: gang.groupId,
    rank: cleanRank,
    staff,
  });

  return { ...live, gang, rank: appliedRank };
}
