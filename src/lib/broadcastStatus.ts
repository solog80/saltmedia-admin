import { listMediaMtxPaths } from './mediamtxApi';

const REST_BASE = (process.env.REST_BASE_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SERVICE_ROLE_KEY || '';

// Reads used to PATCH on every request, which fired a Supabase Realtime event,
// which made the dashboard reload, which PATCHed again (a runaway loop). Sync
// is now throttled and only writes when something actually changed.
const SYNC_MIN_INTERVAL_MS = 5_000;
const HEARTBEAT_MS = 30_000;
let lastSyncAt = 0;
let syncInFlight: Promise<boolean> | null = null;

type StatusRow = {
  user_id: string;
  broadcaster_name?: string | null;
  stream_url?: string | null;
  hls_url?: string | null;
  is_live?: boolean;
  uptime?: number | null;
  bitrate?: number | null;
  rtt_ms?: number | null;
  packets_dropped?: number | null;
  bonding_active?: boolean | null;
  bonding_wifi?: boolean | null;
  bonding_cell?: boolean | null;
  wifi_bps?: number | null;
  cell_bps?: number | null;
  audio_left_db?: number | null;
  audio_right_db?: number | null;
  battery_temp?: number | null;
  thermal_status?: string | null;
  talkback_active?: boolean | null;
  last_seen?: string | null;
};

type ConfigRow = {
  user_id: string;
  tv?: { destinations?: Array<Record<string, any>> } | null;
};

function headers(): HeadersInit {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
  };
}

export function broadcastPathFromStreamUrl(raw?: string | null): string | null {
  if (!raw?.startsWith('srt://')) return null;
  try {
    const url = new URL(raw.replace(/^srt:/, 'http:'));
    const streamId = url.searchParams.get('streamid') || '';
    const match = streamId.match(/^(?:publish|read):([^:&]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export async function readBroadcastStatusRows(): Promise<StatusRow[]> {
  if (!REST_BASE || !SERVICE_KEY) return [];
  const res = await fetch(`${REST_BASE}/broadcast_status?select=user_id,broadcaster_name,stream_url,hls_url,is_live,uptime,bitrate,rtt_ms,packets_dropped,bonding_active,bonding_wifi,bonding_cell,wifi_bps,cell_bps,audio_left_db,audio_right_db,battery_temp,thermal_status,talkback_active,last_seen&limit=1000`, {
    headers: headers(),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`status read failed: ${res.status}`);
  return (await res.json()) as StatusRow[];
}

async function readConfigs(): Promise<ConfigRow[]> {
  if (!REST_BASE || !SERVICE_KEY) return [];
  const res = await fetch(`${REST_BASE}/broadcast_config?select=user_id,tv&limit=1000`, {
    headers: headers(),
    cache: 'no-store',
  });
  if (!res.ok) return [];
  return (await res.json()) as ConfigRow[];
}

function destinationPath(config: ConfigRow | undefined): string | null {
  for (const dest of config?.tv?.destinations || []) {
    const streamId = String(dest.streamId || '');
    const match = streamId.match(/^publish:([^:&]+)/);
    if (match) return match[1];
  }
  return null;
}

function rowPath(row: StatusRow, configs: Map<string, ConfigRow>): string | null {
  const direct = broadcastPathFromStreamUrl(row.stream_url);
  if (direct) return direct;
  return destinationPath(configs.get(row.user_id));
}

async function patchRow(userId: string, live: boolean, extra: Record<string, unknown> = {}) {
  const now = new Date().toISOString();
  const body: Record<string, unknown> = { is_live: live, last_seen: now, updated_at: now, ...extra };
  const res = await fetch(`${REST_BASE}/broadcast_status?user_id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`status patch failed: ${res.status}`);
}

async function applyReadyPaths(ready: Map<string, boolean>, stats: Map<string, any> = new Map()) {
  const [rows, configRows] = await Promise.all([readBroadcastStatusRows(), readConfigs()]);
  const configs = new Map(configRows.map((config) => [config.user_id, config]));
  const now = Date.now();
  await Promise.all(rows.map(async (row) => {
    const path = rowPath(row, configs);
    if (!path || !ready.has(path)) return;
    const isLive = ready.get(path) === true;
    const wasLive = row.is_live === true;
    const lastSeenMs = row.last_seen ? new Date(row.last_seen).getTime() : 0;
    const stale = !lastSeenMs || now - lastSeenMs >= HEARTBEAT_MS;
    const missingUrl = !row.stream_url && destinationPath(configs.get(row.user_id));

    let streamUrl: string | undefined;
    if (missingUrl) {
      const dest = (configs.get(row.user_id)?.tv?.destinations || []).find((d) => {
        const sid = String(d.streamId || '');
        return sid.match(/^publish:([^:&]+)/)?.[1] === path;
      });
      if (dest?.host && dest?.port) {
        streamUrl = `srt://${dest.host}:${dest.port}?streamid=publish:${path}`;
      }
    }

    // Write only when the live state flips, a missing URL is recovered, or a
    // live row needs a periodic heartbeat. Writing on every read is what made
    // Realtime echo the change straight back into another request.
    const needsWrite = isLive !== wasLive || Boolean(streamUrl) || (isLive && stale);
    if (!needsWrite) return;

    const extra: Record<string, unknown> = {};
    if (streamUrl) extra.stream_url = streamUrl;
    const item = stats.get(path);
    if (isLive && stale && item) {
      const readyMs = item.readyTime ? new Date(item.readyTime).getTime() : 0;
      const uptime = readyMs ? Math.max(0, Math.floor((now - readyMs) / 1000)) : 0;
      const seconds = Math.max(1, uptime);
      const bitrate = Number(item.bytesReceived) > 0 ? Math.floor((Number(item.bytesReceived) * 8) / seconds) : 0;
      if (uptime > 0) extra.uptime = uptime;
      if (bitrate > 0) extra.bitrate = bitrate;
    }
    await patchRow(row.user_id, isLive, extra);
  }));
}

export async function syncBroadcastStatusFromMediaMtx(force = false): Promise<boolean> {
  if (!force) {
    if (syncInFlight) return syncInFlight;
    if (Date.now() - lastSyncAt < SYNC_MIN_INTERVAL_MS) return false;
  }
  const run = (async () => {
    try {
      const items = await listMediaMtxPaths();
      const ready = new Map<string, boolean>();
      const stats = new Map<string, any>();
      for (const item of items) {
        if (typeof item?.name === 'string') {
          ready.set(item.name, item.ready === true);
          stats.set(item.name, item);
        }
      }
      await applyReadyPaths(ready, stats);
      lastSyncAt = Date.now();
      return true;
    } finally {
      syncInFlight = null;
    }
  })();
  syncInFlight = run;
  return run;
}

export async function applyMediaMtxHook(path: string, event: string) {
  if (!path || path.endsWith('_whep')) return;
  if (!['ready', 'notready', 'unpublish'].includes(event)) return;
  await applyReadyPaths(new Map([[path, event === 'ready']]));
}
