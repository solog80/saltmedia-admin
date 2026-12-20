'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Hls from 'hls.js';
import BroadcastTabs from './BroadcastTabs';
import { mesh, BROADCAST_CONFIG_TABLE } from '@/lib/mesh';

function getHlsUrl(streamUrl?: string): string | null {
  if (!streamUrl?.startsWith('srt://')) return null;
  try {
    const u = new URL(streamUrl.replace('srt://', 'http://'));
    const stream = Number(u.port) - 7000;
    if (!Number.isInteger(stream) || stream < 1 || stream > 99) return null;
    return `/api/hls/srt/${stream}/playlist.m3u8`;
  } catch {
    return null;
  }
}

function ColorBars() { const c=['#ffffff','#ffff00','#00ffff','#00ff00','#ff00ff','#ff0000','#0000ff']; return <svg viewBox="0 0 640 480" className="w-full h-full">{c.map((x,i)=><rect key={i} x={i*91.4} y={0} width={91.4} height={280} fill={x}/>)}<rect x={0} y={280} width={213.3} height={60} fill="#406080"/><rect x={213.3} y={280} width={213.3} height={60} fill="#fff"/><rect x={426.6} y={280} width={213.3} height={60} fill="#c06080"/>{[0,1,2,3,4,5,6].map(i=><rect key={i} x={i*91.4} y={340} width={91.4} height={140} fill={['#000','#102030','#000','#203040','#000','#101010','#000'][i]}/>)}</svg>; }

function normalizeHlsUrl(raw?: string): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (value.startsWith('/')) return value;
  try {
    const u = new URL(value);
    if (u.protocol === 'http:') return `/api/hls${u.pathname}${u.search}`;
    if (u.protocol === 'https:') return value;
  } catch {}
  return value;
}

function getWhepPathFromStreamUrl(raw?: string): string | null {
  if (!raw?.startsWith('srt://')) return null;
  try {
    const url = new URL(raw.replace(/^srt:/, 'http:'));
    const streamId = url.searchParams.get('streamid') || '';
    const match = streamId.match(/^(?:publish|read):([^:&]+)/);
    return match ? match[1] : null;
  } catch {}
  return null;
}

const WHEP_PROXY_BASE = (
  process.env.NEXT_PUBLIC_WHEP_PROXY_BASE ||
  'https://webrtc.salttvug.com'
).replace(/\/$/, '');

function normalizeWhepUrl(raw?: string): string | null {
  const value = raw?.trim();
  if (!value || !value.includes('/whep')) return null;
  let pathname = value;
  let search = '';
  if (value.startsWith('/')) {
    const q = value.indexOf('?');
    pathname = q >= 0 ? value.slice(0, q) : value;
    search = q >= 0 ? value.slice(q) : '';
  } else {
    try {
      const u = new URL(value);
      pathname = u.pathname;
      search = u.search;
    } catch {
      return null;
    }
  }
  for (const prefix of ['/api/v1/bff/whep', '/api/whep']) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      pathname = pathname.slice(prefix.length);
      break;
    }
  }
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  return `${WHEP_PROXY_BASE}${pathname}${search}`;
}

function StreamPreview({ snapshot, streamUrl, hlsUrl, isLive }: { snapshot?: string; streamUrl?: string; hlsUrl?: string; isLive?: boolean }) {
  if (isLive === false) {
    const url = snapshot ? `data:image/jpeg;base64,${snapshot}` : null;
    return url ? <img src={url} className="w-full h-full object-contain" alt="" /> : <ColorBars />;
  }
  const streamPath = getWhepPathFromStreamUrl(streamUrl);
  const derivedWhep = streamPath ? normalizeWhepUrl(`/api/whep/${streamPath}_whep/whep`) : null;
  const whep = derivedWhep || normalizeWhepUrl(hlsUrl);
  if (whep) return <WhepPreview src={whep} snapshot={snapshot} />;
  const src = normalizeHlsUrl(hlsUrl) || getHlsUrl(streamUrl);
  if (src) return <HlsPreview src={src} snapshot={snapshot} />;
  const url = snapshot ? `data:image/jpeg;base64,${snapshot}` : null;
  return url ? <img src={url} className="w-full h-full object-contain" alt="" /> : <ColorBars />;
}

function WhepPreview({ src, snapshot }: { src: string; snapshot?: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [everConnected, setEverConnected] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let reader: any = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attemptTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let hasTrack = false;
    let hasConnectedOnce = false;
    const absoluteSrc = new URL(src, window.location.href).toString();

    setConnected(false);
    setReconnecting(false);
    setEverConnected(false);
    video.srcObject = null;

    const cleanupReader = () => {
      if (reader) {
        try {
          reader.close();
        } catch {}
        reader = null;
      }
      if (attemptTimer) {
        clearTimeout(attemptTimer);
        attemptTimer = null;
      }
    };

    const scheduleRetry = (delayMs?: number) => {
      if (disposed) return;
      cleanupReader();
      if (hasTrack) {
        hasTrack = false;
        setConnected(false);
        video.srcObject = null;
      }
      // Only call it a reconnect after the preview has successfully shown
      // video once; initial 404s while presenter5_whep is warming up are not
      // a failed reconnection.
      setReconnecting(hasConnectedOnce);
      const backoff = [250, 400, 800, 1500, 3000];
      const delay = delayMs ?? backoff[Math.min(attempt, backoff.length - 1)];
      attempt += 1;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (!disposed) start();
      }, delay);
    };

    const loadScript = (): Promise<void> =>
      new Promise((resolve, reject) => {
        if ((window as any).MediaMTXWebRTCReader) {
          resolve();
          return;
        }
        const existing = document.querySelector<HTMLScriptElement>('script[data-whep-reader]');
        if (existing && existing.dataset.whepFailed !== 'true') {
          if (existing.dataset.whepLoaded === 'true') resolve();
          else {
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error('reader script failed')), { once: true });
          }
          return;
        }
        if (existing) existing.remove();
        const script = document.createElement('script');
        script.src = '/reader.js';
        script.async = true;
        script.dataset.whepReader = 'true';
        script.addEventListener('load', () => {
          script.dataset.whepLoaded = 'true';
          resolve();
        }, { once: true });
        script.addEventListener('error', () => {
          script.dataset.whepFailed = 'true';
          reject(new Error('reader script failed'));
        }, { once: true });
        document.head.appendChild(script);
      });

    const start = async () => {
      if (disposed) return;
      try {
        await loadScript();
      } catch {
        if (!disposed) scheduleRetry(1000);
        return;
      }
      if (disposed) return;
      const Reader = (window as any).MediaMTXWebRTCReader;
      if (!Reader) {
        scheduleRetry(1000);
        return;
      }
      cleanupReader();
      let r: any = null;
      try {
        r = new Reader({
          url: absoluteSrc,
          onError: () => {
            if (!disposed && reader === r) scheduleRetry();
          },
          onTrack: (evt: RTCTrackEvent) => {
            if (disposed || reader !== r) return;
            const stream = evt.streams?.[0];
            if (!stream) return;
            hasTrack = true;
            hasConnectedOnce = true;
            setEverConnected(true);
            attempt = 0;
            if (attemptTimer) {
              clearTimeout(attemptTimer);
              attemptTimer = null;
            }
            setConnected(true);
            setReconnecting(false);
            if (video.srcObject !== stream) {
              video.srcObject = stream;
              video.play().catch(() => {});
            }
            stream.getTracks().forEach((track: MediaStreamTrack) => {
              track.addEventListener(
                'ended',
                () => {
                  if (!disposed && reader === r) scheduleRetry();
                },
                { once: true },
              );
            });
          },
        });
        reader = r;
        // No track within 8s means the WHEP session is stuck; start a fresh one.
        attemptTimer = setTimeout(() => {
          if (!disposed && reader === r && !hasTrack) scheduleRetry();
        }, 8000);
      } catch {
        scheduleRetry();
      }
    };

    start();

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      cleanupReader();
      video.srcObject = null;
    };
  }, [src]);

  const fallback = snapshot ? `data:image/jpeg;base64,${snapshot}` : null;
  return (
    <div className="relative w-full h-full">
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        autoPlay
        controls
        muted
        playsInline
        onClick={(event) => {
          const video = event.currentTarget;
          video.muted = false;
          video.play().catch(() => {});
        }}
      />
      {!connected && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40">
          {fallback ? (
            <img src={fallback} className="w-full h-full object-contain" alt="" />
          ) : (
            <ColorBars />
          )}
          {reconnecting && everConnected && (
            <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-white/70">
              Reconnecting preview…
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function HlsPreview({ src, snapshot }: { src: string; snapshot?: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(false);
    let hls: Hls | null = null;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
    } else if (Hls.isSupported()) {
      hls = new Hls({ lowLatencyMode: true, backBufferLength: 30 });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setFailed(true);
      });
    } else {
      setFailed(true);
    }

    return () => {
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [src]);

  if (failed) {
    const url = snapshot ? `data:image/jpeg;base64,${snapshot}` : null;
    return url ? <img src={url} className="w-full h-full object-contain" alt="" /> : <ColorBars />;
  }

  return <video ref={videoRef} className="w-full h-full object-contain" autoPlay muted playsInline />;
}

type BroadcastStatus = { id: string; uid?: string; broadcasterName?: string; isLive: boolean; uptime: number; bitrate: number; rttMs: number; packetsDropped: number; bondingActive: boolean; bondingWifi: boolean; bondingCell: boolean; wifiBps: number; cellBps: number; audioLeftDb: number; audioRightDb: number; batteryTemp: number; thermalStatus: string; returnFeedUrl: string; streamUrl?: string; snapshot?: string; hlsUrl?: string; talkbackActive: boolean; lastSeen?: { toDate: () => Date }; lastSeenMs?: number | null; };
type BroadcastConfig = Record<string, any>;
function audioDbNumber(value: any): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(-60, Math.min(0, n)) : -60;
}

function AudioOverlay({ left, right }: { left: number; right: number }) {
  const pct = (db: number) => Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
  const bar = (label: string, db: number) => (
    <div className="flex flex-col items-center gap-0.5">
      <div className="relative h-14 w-1.5 overflow-hidden rounded-full bg-white/15">
        <div
          className="absolute inset-0 rounded-full transition-[clip-path] duration-100 ease-linear"
          style={{
            background: 'linear-gradient(to top, #22c55e 0%, #22c55e 48%, #eab308 76%, #ef4444 100%)',
            clipPath: `inset(${100 - pct(db)}% 0 0 0)`,
          }}
        />
      </div>
      <span className="text-[8px] font-semibold leading-none text-white/55">{label}</span>
    </div>
  );
  return (
    <div className="pointer-events-none absolute right-2 bottom-7 z-10 flex items-end gap-1 rounded-md bg-black/45 px-1.5 py-1 backdrop-blur-sm">
      {bar('L', left)}
      {bar('R', right)}
    </div>
  );
}

function formatMbps(bps: number): string {
  const mbps = bps / 1_000_000;
  if (mbps >= 100) return `${mbps.toFixed(0)}Mbps`;
  if (mbps >= 0.1) return `${mbps.toFixed(1)}Mbps`;
  return `${mbps.toFixed(2)}Mbps`;
}

function formatRuntime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(h)}:${two(m)}:${two(s)}`;
}

function thermalColor(status: string): string {
  switch (status.toUpperCase()) {
    case 'NONE':
    case 'LIGHT':
      return 'text-emerald-400';
    case 'MODERATE':
    case 'SEVERE':
      return 'text-amber-400';
    case 'CRITICAL':
    case 'EMERGENCY':
    case 'SHUTDOWN':
      return 'text-red-400';
    default:
      return 'text-white/45';
  }
}

function BatteryIcon() {
  return (
    <svg width="13" height="9" viewBox="0 0 24 12" fill="none" className="shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="19" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="3" y="3" width="12" height="6" rx="1.2" fill="currentColor" />
      <rect x="21.5" y="4" width="2.2" height="4" rx="1" fill="currentColor" />
    </svg>
  );
}

function statusFromRow(row: any): BroadcastStatus {
  const lastSeenMs = row.last_seen ? new Date(row.last_seen).getTime() : null;
  return {
    id: String(row.user_id),
    uid: row.user_id,
    broadcasterName: row.broadcaster_name || '',
    isLive: row.is_live === true,
    uptime: Number(row.uptime) || 0,
    bitrate: Number(row.bitrate) || 0,
    rttMs: Number(row.rtt_ms) || 0,
    packetsDropped: Number(row.packets_dropped) || 0,
    bondingActive: row.bonding_active === true,
    bondingWifi: row.bonding_wifi === true,
    bondingCell: row.bonding_cell === true,
    wifiBps: Number(row.wifi_bps) || 0,
    cellBps: Number(row.cell_bps) || 0,
    audioLeftDb: audioDbNumber(row.audio_left_db),
    audioRightDb: audioDbNumber(row.audio_right_db),
    batteryTemp: Number(row.battery_temp) || 0,
    thermalStatus: String(row.thermal_status || 'UNKNOWN'),
    returnFeedUrl: row.return_feed_url || '',
    streamUrl: row.stream_url || '',
    hlsUrl: row.hls_url || '',
    talkbackActive: row.talkback_active === true,
    lastSeenMs,
  };
}


function DestForm({ form, setForm, onSave, onCancel }: any) {
  const isSrt = form.protocol === 'srt';
  const isWebRtc = form.protocol === 'webrtc';
  return <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60]" onClick={onCancel}>
    <div className="frosted-glass border border-white/20 rounded-lg p-6 w-full max-w-md space-y-3 text-white" onClick={e => e.stopPropagation()}>
      <h3 className="text-white font-semibold">{form.id ? 'Edit' : 'Add'} Destination</h3>
      <input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="Name" value={form.name||''} onChange={e => setForm({...form, name: e.target.value})} />
      <select className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" value={form.protocol||'srt'} onChange={e => setForm({...form, protocol: e.target.value})}>
        <option value="srt" className="text-black">SRT</option>
        <option value="rtmp" className="text-black">RTMP</option>
        <option value="webrtc" className="text-black">WHIP (WebRTC)</option>
      </select>
      {isSrt ? (
        <div className="grid grid-cols-2 gap-2">
          <input className="col-span-2 bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="Host" value={form.host||''} onChange={e => setForm({...form, host: e.target.value})} />
          <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" placeholder="Port" value={form.port||''} onChange={e => setForm({...form, port: Number(e.target.value)})} />
          <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="Stream ID" value={form.streamId||''} onChange={e => setForm({...form, streamId: e.target.value})} />
          <input className="col-span-2 bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="Passphrase" value={form.passphrase||''} onChange={e => setForm({...form, passphrase: e.target.value})} />
          <input className="col-span-2 bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" min="20" step="10" placeholder="SRT latency (ms)" value={form.latencyMs ?? 200} onChange={e => setForm({...form, latencyMs: Number(e.target.value)})} />
          <label className="col-span-2 flex items-center gap-2 text-sm text-white/80 cursor-pointer">
            <input type="checkbox" checked={form.bonding||false} onChange={e => setForm({...form, bonding: e.target.checked})} /> SRTLA bonding (Wi-Fi + cellular + Ethernet)
          </label>
          {form.bonding && (
            <>
              <label className="col-span-2 flex items-center gap-2 text-sm text-white/80 cursor-pointer">
                <input type="checkbox" checked={form.adaptiveWeights !== false} onChange={e => setForm({...form, adaptiveWeights: e.target.checked})} /> Adaptive link weights (throughput / RTT / loss)
              </label>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-white/60">Wi-Fi weight <span className="text-white/35">(0 disables)</span></label>
                <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" min="0" max="1000" placeholder="100" value={form.wifiWeight ?? 100} onChange={e => setForm({...form, wifiWeight: Number(e.target.value)})} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-white/60">Cellular weight <span className="text-white/35">(0 disables)</span></label>
                <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" min="0" max="1000" placeholder="100" value={form.cellWeight ?? 100} onChange={e => setForm({...form, cellWeight: Number(e.target.value)})} />
              </div>
              <div className="col-span-2 flex flex-col gap-1">
                <label className="text-[11px] font-medium text-white/60">Ethernet weight <span className="text-white/35">(0 disables)</span></label>
                <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" min="0" max="1000" placeholder="100" value={form.ethernetWeight ?? 100} onChange={e => setForm({...form, ethernetWeight: Number(e.target.value)})} />
              </div>
              {form.adaptiveWeights !== false && (
                <div className="col-span-2 flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-white/60">Minimum link weight <span className="text-white/35">(% of base weight, 0 = none)</span></label>
                  <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" min="0" max="100" placeholder="10" value={form.minWeightPercent ?? 10} onChange={e => setForm({...form, minWeightPercent: Number(e.target.value)})} />
                </div>
              )}
              <div className="col-span-2 flex flex-col gap-1">
                <label className="text-[11px] font-medium text-white/60">Redundancy copies <span className="text-white/35">(1 = normal, 2 = duplicate packet on two links)</span></label>
                <input className="bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" min="1" max="3" placeholder="1" value={form.redundancyCopies ?? 1} onChange={e => setForm({...form, redundancyCopies: Number(e.target.value)})} />
              </div>
            </>
          )}
        </div>
      ) : isWebRtc ? (
        <div className="space-y-2">
          <input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="WHIP URL (e.g. http://host:8080/app/stream?direction=whip)" value={form.webrtcUrl||''} onChange={e => setForm({...form, webrtcUrl: e.target.value})} />
        </div>
      ) : (
        <div className="space-y-2">
          <input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="RTMP URL" value={form.rtmpUrl||''} onChange={e => setForm({...form, rtmpUrl: e.target.value})} />
          <input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="Stream Key" value={form.streamKey||''} onChange={e => setForm({...form, streamKey: e.target.value})} />
        </div>
      )}
      <label className="flex items-center gap-2 text-sm text-white/80 cursor-pointer pt-1">
        <input type="checkbox" checked={form.isDefault||false} onChange={e => setForm({...form, isDefault: e.target.checked})} /> Default Destination
      </label>
      <div className="flex gap-2 pt-2">
        <button className="flex-1 bg-amber-500 text-black rounded py-2 text-sm font-bold" onClick={onSave}>Save</button>
        <button className="flex-1 bg-white/10 text-white rounded py-2 text-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  </div>;
}

export default function BroadcastPage() {
  const [devices, setDevices] = useState<BroadcastStatus[]>([]);
  const [config, setConfig] = useState<BroadcastConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [configTab, setConfigTab] = useState('preview');
  const [commandingId, setCommandingId] = useState<string | null>(null);
  const [showDestForm, setShowDestForm] = useState(false);
  const [destForm, setDestForm] = useState<any>({protocol:'srt'});
  const [editDest, setEditDest] = useState<any>(null);
  const [radio, setRadio] = useState<Record<string, any> | null>(null);
  const [radioSaving, setRadioSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewSaving, setPreviewSaving] = useState(false);

  // Live status lives in the Supabase mesh; Realtime pushes row updates
  // directly into state with zero Vercel calls. Only reconcile via
  // /api/broadcasts once on mount, gently every 60s while a stream is live,
  // or every 30s if Realtime disconnects (always paused while tab is hidden).
  useEffect(() => {
    let cancelled = false;
    let realtimeSubscribed = false;
    let hasLive = false;
    let lastLoadAt = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const LIVE_RECONCILE_MS = 60_000;
    const FALLBACK_POLL_MS = 30_000;
    const VISIBILITY_MIN_GAP_MS = 30_000;

    const clearTimer = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const sortByLastSeen = (list: BroadcastStatus[]) =>
      [...list].sort((a, b) => (b.lastSeenMs ?? 0) - (a.lastSeenMs ?? 0));

    const scheduleNext = () => {
      clearTimer();
      if (cancelled || document.hidden) return;
      const delay = !realtimeSubscribed
        ? FALLBACK_POLL_MS
        : hasLive
          ? LIVE_RECONCILE_MS
          : null;
      if (delay === null) return;
      timer = setTimeout(async () => {
        if (cancelled || document.hidden) return;
        await load();
        scheduleNext();
      }, delay);
    };

    let realtimeReceived = false;
    let reconciled = false;

    const loadFromMesh = async () => {
      try {
        const { data, error } = await mesh
          .from('broadcast_status')
          .select('*')
          .order('last_seen', { ascending: false });
        if (!cancelled && !reconciled && !realtimeReceived && !error && Array.isArray(data)) {
          const mapped = sortByLastSeen(data.map(statusFromRow));
          hasLive = mapped.some((d) => d.isLive);
          setDevices(mapped);
        }
      } catch {}
    };

    const load = async () => {
      lastLoadAt = Date.now();
      try {
        const res = await fetch('/api/broadcasts', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && Array.isArray(data.items)) {
            reconciled = true;
            const mapped = sortByLastSeen(data.items.map(statusFromRow));
            hasLive = mapped.some((d) => d.isLive);
            setDevices(mapped);
            return;
          }
        }
      } catch {}
      await loadFromMesh();
    };

    // Paint immediately from the nearest geo-routed mesh replica (UG), while
    // reconciling MediaMTX via /api/broadcasts non-blocking in the background.
    void loadFromMesh();
    void load().then(() => {
      if (!cancelled) scheduleNext();
    });

    const channel = mesh
      .channel('broadcast_status:list')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'broadcast_status' },
        (payload: any) => {
          if (cancelled) return;
          realtimeReceived = true;
          if (payload?.eventType === 'DELETE') {
            const oldId = payload?.old?.user_id;
            if (!oldId) return;
            setDevices((prev) => {
              const next = prev.filter((d) => d.id !== String(oldId));
              hasLive = next.some((d) => d.isLive);
              scheduleNext();
              return next;
            });
            return;
          }
          const row = payload?.new;
          if (!row?.user_id) return;
          const updated = statusFromRow(row);
          setDevices((prev) => {
            const exists = prev.some((d) => d.id === updated.id);
            const next = sortByLastSeen(
              exists
                ? prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d))
                : [updated, ...prev],
            );
            hasLive = next.some((d) => d.isLive);
            scheduleNext();
            return next;
          });
        },
      )
      .subscribe((status) => {
        if (cancelled) return;
        realtimeSubscribed = status === 'SUBSCRIBED';
        scheduleNext();
      });

    const onVisible = () => {
      if (cancelled) return;
      if (document.hidden) {
        clearTimer();
      } else if (Date.now() - lastLoadAt >= VISIBILITY_MIN_GAP_MS) {
        void load().then(() => {
          if (!cancelled) scheduleNext();
        });
      } else {
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearTimer();
      document.removeEventListener('visibilitychange', onVisible);
      mesh.removeChannel(channel);
    };
  }, []);

  const meshUid = devices.find(d => d.id === selectedId)?.uid || selectedId || '';
  const selectedDevice = devices.find(d => d.id === selectedId);

  useEffect(() => {
    setPreviewUrl(selectedDevice?.hlsUrl || '');
  }, [selectedId, selectedDevice?.hlsUrl]);

  // TV + radio settings: protected REST load (admin session) + live Realtime.
  useEffect(() => {
    if (!selectedId) { setConfig(null); setRadio(null); return; }
    let active = true;

    (async () => {
      try {
        const res = await fetch(
          `/api/broadcast_settings?uid=${encodeURIComponent(meshUid)}`,
          { cache: 'no-store' },
        );
        const data = res.ok ? await res.json() : null;
        if (!active) return;
        setConfig((data?.tv as BroadcastConfig) || {});
        setRadio((data?.radio as Record<string, any>) || {});
      } catch {
        if (active) { setConfig({}); setRadio({}); }
      }
    })();

    // Realtime reads use the public anon key (RLS is SELECT-only); all writes
    // go through /api/broadcast_settings.
    const channel = mesh
      .channel(`broadcast_config:${meshUid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: BROADCAST_CONFIG_TABLE, filter: `user_id=eq.${meshUid}` },
        (payload: any) => {
          if (!active) return;
          const row = payload?.new;
          if (row?.tv) setConfig(row.tv as BroadcastConfig);
          if (row?.radio) setRadio(row.radio as Record<string, any>);
        },
      )
      .subscribe();

    return () => { active = false; mesh.removeChannel(channel); };
  }, [selectedId, meshUid]);

  const updateConfig = async (updates: Partial<BroadcastConfig>) => {
    if (!selectedId || !meshUid) return;
    setSaving(true);
    try {
      const clean: Record<string, any> = {};
      for (const [k, v] of Object.entries(updates)) if (v !== undefined) clean[k] = v;
      setConfig({ ...(config || {}), ...clean });
      const res = await fetch('/api/broadcast_settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: meshUid, tv: clean }),
      });
      const text = await res.text();
      if (!res.ok || !text.trim().startsWith('{')) {
        console.error('[broadcast_settings] save failed', res.status, text.slice(0, 200), { meshUid, clean });
        alert(`Save failed (${res.status}). Are you signed in via /login?`);
      } else {
        console.log('[broadcast_settings] saved', { meshUid, keys: Object.keys(clean) });
      }
    } catch (e) {
      console.error('[broadcast_settings] save error', e);
      alert(`Save error: ${e}`);
    } finally { setSaving(false); }
  };

  const setRadioField = (key: string, value: any) => setRadio({ ...(radio || {}), [key]: value });

  const saveRadio = async (patch?: Record<string, any>) => {
    if (!meshUid) return;
    const next = { ...(radio || {}), ...(patch || {}) };
    setRadio(next);
    setRadioSaving(true);
    try {
      const res = await fetch('/api/broadcast_settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: meshUid, radio: next }),
      });
      const text = await res.text();
      if (!res.ok || !text.trim().startsWith('{')) {
        console.error('[broadcast_settings] radio save failed', res.status, text.slice(0, 200), { meshUid });
        alert(`Radio save failed (${res.status})`);
      }
    } finally {
      setRadioSaving(false);
    }
  };

  const saveDest = () => {
    let dests = [...(config?.destinations || [])];
    const next = { ...destForm };
    if (next.protocol === 'srt') {
      const latency = Number(next.latencyMs);
      next.latencyMs = Number.isFinite(latency) && latency >= 20 ? latency : 200;
      const clampInt = (v: any, min: number, max: number, fallback: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
      };
      next.wifiWeight = clampInt(next.wifiWeight, 0, 1000, 100);
      next.cellWeight = clampInt(next.cellWeight, 0, 1000, 100);
      next.ethernetWeight = clampInt(next.ethernetWeight, 0, 1000, 100);
      next.adaptiveWeights = next.adaptiveWeights !== false;
      next.minWeightPercent = clampInt(next.minWeightPercent, 0, 100, 10);
      next.redundancyCopies = clampInt(next.redundancyCopies, 1, 3, 1);
    }
    if (next.isDefault) {
      dests = dests.map((d: any) => ({ ...d, isDefault: false }));
    }
    if (editDest) { const i = dests.findIndex((d:any) => d.id === editDest.id); if (i>=0) dests[i] = { ...next, id: editDest.id }; }
    else dests.push({ ...next, id: `dest_${Date.now()}` });
    updateConfig({ destinations: dests }); setShowDestForm(false); setEditDest(null);
  };

  const delDest = (id: string) => updateConfig({ destinations: (config?.destinations||[]).filter((d:any) => d.id !== id) });

  const savePreview = async () => {
    if (!selectedId) return;
    setPreviewSaving(true);
    try {
      const res = await fetch('/api/broadcast_preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedId, hlsUrl: previewUrl }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
      }
    } catch (e) {
      alert(`Preview URL save failed: ${e}`);
    } finally {
      setPreviewSaving(false);
    }
  };

  const tvSections: any[] = [
    { key: 'broadcaster', label: 'Broadcaster', fields: [
      { key: 'broadcasterName', label: 'Display Name', type: 'text' },
    ]},
    { key: 'returnFeed', label: 'Return Feed', fields: [
      { key: 'url', label: 'Return Feed URL (SRT or WHEP)', type: 'text' },
      { key: 'latencyMs', label: 'Latency (ms)', type: 'number' },
      { key: 'srtPassphrase', label: 'Passphrase', type: 'text' },
      { key: 'srtSenderMode', label: 'Sender Mode', type: 'select', options: [
        {v:'caller', l:'Caller'}, {v:'listener', l:'Listener'}, {v:'rendezvous', l:'Rendezvous'}]},
      { key: 'backend', label: 'Backend', type: 'select', options: [
        {v:'auto', l:'Auto'}, {v:'srtPlatform', l:'Native SRT'}, {v:'whep', l:'WHEP / WebRTC'}]},
      { key: 'maxHeight', label: 'Max Height', type: 'select', numeric: true, options: [
        {v:'0', l:'Full'}, {v:'1080', l:'1080p'}, {v:'720', l:'720p'}, {v:'480', l:'480p'}, {v:'360', l:'360p'}]},
      { key: 'autoplayOnLive', label: 'Autoplay on live', type: 'bool' },
      { key: 'startMuted', label: 'Start muted', type: 'bool' },
    ]},
    { key: 'talkback', label: 'Talkback', fields: [
      { key: 'talkbackEnabled', label: 'Enabled', type: 'bool' },
      { key: 'talkbackUrl', label: 'SRT URL', type: 'text' },
      { key: 'talkbackLatencyMs', label: 'Latency (ms)', type: 'number' },
      { key: 'talkbackPassphrase', label: 'Passphrase', type: 'text' },
    ]},
    { key: 'encoder', label: 'Encoder', fields: [
      { key: 'encoderResolution', label: 'Resolution', type: 'select', options: [
        {v:'1080p', l:'1080p'}, {v:'720p', l:'720p'}, {v:'540p', l:'540p'}]},
      { key: 'encoderFps', label: 'FPS', type: 'select', numeric: true, options: [
        {v:'25', l:'25'}, {v:'30', l:'30'}, {v:'50', l:'50'}, {v:'60', l:'60'}]},
      { key: 'encoderBitrate', label: 'Video bitrate (Mbps)', type: 'mbps' },
      { key: 'encoderCodec', label: 'Codec', type: 'select', options: [
        {v:'avc', l:'H.264'}, {v:'hevc', l:'H.265'}]},
      { key: 'audioBitrateBps', label: 'Audio bitrate (kbps)', type: 'kbps' },
      { key: 'mirrorFrontCamera', label: 'Mirror front camera', type: 'bool' },
      { key: 'oledPowerSaverEnabled', label: 'OLED power saver', type: 'bool' },
      { key: 'oledPowerSaverTimeoutSeconds', label: 'OLED timeout (s)', type: 'number' },
    ]},
    { key: 'recording', label: 'Recording', fields: [
      { key: 'recordingEnabled', label: 'Enabled', type: 'bool' },
      { key: 'recordingResolution', label: 'Resolution', type: 'select', options: [
        {v:'720p', l:'720p'}, {v:'1080p', l:'1080p'}, {v:'1440p', l:'1440p'}]},
      { key: 'recordingBitrate', label: 'Recording bitrate (Mbps)', type: 'mbps' },
      { key: 'recordingFps', label: 'FPS', type: 'select', numeric: true, options: [
        {v:'24', l:'24'}, {v:'25', l:'25'}, {v:'30', l:'30'}]},
      { key: 'recordingCodec', label: 'Codec', type: 'select', options: [
        {v:'avc', l:'H.264'}, {v:'hevc', l:'H.265'}]},
    ]},
    { key: 'destinations', label: 'Destinations', fields: [] },
  ];

  const configTabs = [
    { key: 'preview', label: 'Preview' },
    ...tvSections.filter((s: any) => s.key !== 'destinations').map((s: any) => ({ key: s.key, label: s.label })),
    { key: 'destinations', label: 'Destinations' },
    { key: 'radio', label: 'Radio' },
  ];

  const saveLock = (key: string, locked: boolean) => {
    const locks = { ...(config?.locks || {}), [key]: locked };
    setConfig({ ...(config || {}), locks });
    updateConfig({ locks });
  };

  const renderTvField = (f: any) => {
    const v = config?.[f.key];
    if (f.type === 'bool') {
      return (
        <label key={f.key} className="flex items-center gap-2 text-sm text-white/70 cursor-pointer">
          <input type="checkbox" checked={!!v}
            onChange={e => { updateConfig({ [f.key]: e.target.checked }); }} />
          {f.label}
        </label>
      );
    }
    if (f.type === 'select') {
      return (
        <div key={f.key}>
          <label className="block text-sm text-white/60 mb-1">{f.label}</label>
          <select className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm"
            value={v === undefined || v === null ? String(f.options[0].v) : String(v)}
            onChange={e => updateConfig({ [f.key]: f.numeric ? Number(e.target.value) : e.target.value })}>
            {f.options.map((o: any) => <option key={o.v} value={o.v} className="text-black">{o.l}</option>)}
          </select>
        </div>
      );
    }
    if (f.type === 'mbps' || f.type === 'kbps') {
      const scale = f.type === 'mbps' ? 1e6 : 1e3;
      const display = v === undefined || v === null || v === '' ? '' : String(Number(v) / scale);
      return (
        <div key={f.key}>
          <label className="block text-sm text-white/60 mb-1">{f.label}</label>
          <input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm"
            type="number" step={f.type === 'mbps' ? '0.1' : '1'}
            value={display}
            onChange={e => setConfig({ ...(config || {}), [f.key]: e.target.value === '' ? 0 : Math.round(Number(e.target.value) * scale) })}
            onBlur={e => updateConfig({ [f.key]: e.target.value === '' ? 0 : Math.round(Number(e.target.value) * scale) })} />
        </div>
      );
    }
    return (
      <div key={f.key}>
        <label className="block text-sm text-white/60 mb-1">{f.label}</label>
        <input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm"
          type={f.type === 'number' ? 'number' : 'text'}
          value={v === undefined || v === null ? '' : v}
          onChange={e => setConfig({ ...(config || {}), [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })}
          onBlur={e => updateConfig({ [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })} />
      </div>
    );
  };

  const sendRemoteCommandFor = async (
    uid: string,
    action: 'go_live' | 'stop',
  ) => {
    if (!uid || commandingId) return;
    const command = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      action,
      requestedAt: new Date().toISOString(),
    };
    setCommandingId(uid);
    try {
      const res = await fetch('/api/broadcast_settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, tv: { remoteCommand: command } }),
      });
      const text = await res.text();
      if (!res.ok || !text.trim().startsWith('{')) {
        alert(`Remote command failed (${res.status}). Are you signed in via /login?`);
        return;
      }
      if (uid === meshUid) {
        setConfig({ ...(config || {}), remoteCommand: command });
      }
    } catch (e) {
      alert(`Remote command error: ${e}`);
    } finally {
      setCommandingId(null);
    }
  };

  const closeConfig = () => {
    setConfigOpen(false);
    setSelectedId(null);
    setShowDestForm(false);
    setEditDest(null);
  };

  return (
    <div className="p-6 space-y-6">
      <BroadcastTabs />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Live TV</h1>
          <p className="text-sm text-white/50">Broadcast monitor and remote device configuration</p>
        </div>
      </div>
      <section>
        <h2 className="text-lg font-semibold text-white/90 mb-3">Devices <span className="text-xs text-white/40 font-normal">(realtime)</span></h2>
        {devices.length === 0 ? <p className="text-white/50">No devices reporting</p> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {devices.map(device => {
              const lastSeen = device.lastSeen?.toDate?.() ?? (device.lastSeenMs ? new Date(device.lastSeenMs) : undefined);
              const stale = lastSeen && Date.now() - lastSeen.getTime() > 120_000;
              const isSel = selectedId === device.id;
              return (
                <div key={device.id} className={`bg-white/5 rounded-lg border overflow-hidden cursor-pointer transition-all ${isSel ? 'ring-2 ring-amber-500' : ''} ${stale ? 'border-yellow-500/30' : 'border-white/10'}`} onClick={() => { setSelectedId(device.id); setConfigOpen(true); setConfigTab('preview'); setShowDestForm(false); setEditDest(null); }}>
                  <div className="bg-black relative" style={{ aspectRatio:'16/9' }}>
                    {<StreamPreview snapshot={device.snapshot} streamUrl={device.streamUrl} hlsUrl={device.hlsUrl} isLive={device.isLive} />}
                    <div className="absolute top-2 left-2 z-10"><span className={`px-1.5 py-0.5 rounded text-xs font-bold ${device.isLive ? 'bg-red-500 text-white' : stale ? 'bg-yellow-500/80 text-black' : 'bg-white/10 text-white/60'}`}>{device.isLive ? 'LIVE' : stale ? 'STALE' : 'OFF'}</span></div>
                    {device.isLive && <AudioOverlay left={device.audioLeftDb} right={device.audioRightDb} />}
                    {device.streamUrl && <div className="absolute bottom-0 left-0 right-0 p-1 bg-gradient-to-t from-black/80 to-transparent"><code className="text-blue-400 text-[10px] break-all select-all leading-tight block truncate">{device.streamUrl}</code></div>}
                  </div>
                  <div className="p-2 space-y-1">
                    <div className="font-medium text-white text-sm truncate">{device.broadcasterName||device.id}</div>
                    <div
                      className="flex w-full min-w-0 items-center overflow-hidden whitespace-nowrap text-white/55"
                      style={{ containerType: 'inline-size' } as CSSProperties}
                    >
                      {device.isLive && device.bondingActive ? (
                        <div
                          className="flex w-full min-w-0 items-center overflow-hidden whitespace-nowrap"
                          style={{ fontSize: 'clamp(8px, 3cqw, 11px)', gap: '0.32em', lineHeight: 1.25 }}
                          title="Bonded uplink = WiFi + SIM combined"
                        >
                          <span className="font-medium text-white/80">Bonded Uplink:</span>
                          <span className={device.bondingWifi ? 'text-white/85' : 'text-white/30'}>WiFi {device.bondingWifi ? formatMbps(device.wifiBps) : '--'}</span>
                          <span className="text-white/30">+</span>
                          <span className={device.bondingCell ? 'text-white/85' : 'text-white/30'}>SIM {device.bondingCell ? formatMbps(device.cellBps) : '--'}</span>
                          <span className="text-white/30">=</span>
                          <span className="font-semibold text-emerald-400">{formatMbps(device.wifiBps + device.cellBps)}</span>
                        </div>
                      ) : (
                        <div
                          className="flex w-full min-w-0 items-center overflow-hidden whitespace-nowrap"
                          style={{ fontSize: 'clamp(9px, 3cqw, 11px)', gap: '0.32em', lineHeight: 1.25 }}
                        >
                          <span className="font-medium text-white/80">Uplink:</span>
                          <span className="font-semibold text-white/85">{device.bitrate > 0 ? formatMbps(device.bitrate) : '-'}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-white/50">
                      <span className="whitespace-nowrap">Runtime: <span className="font-medium text-white/75">{device.isLive ? formatRuntime(device.uptime) : '-'}</span></span>
                      <span className="whitespace-nowrap">RTT: <span className="font-medium text-white/75">{device.rttMs > 0 ? `${device.rttMs.toFixed(0)}ms` : '-'}</span></span>
                      <span className="whitespace-nowrap">Drops: <span className={device.packetsDropped > 0 ? 'font-medium text-amber-400' : 'font-medium text-white/75'}>{device.isLive ? device.packetsDropped : '-'}</span></span>
                      {device.isLive && device.batteryTemp > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap ${thermalColor(device.thermalStatus)}`}
                          title={`Battery ${device.batteryTemp.toFixed(1)}°C · thermal ${device.thermalStatus}`}
                        >
                          <BatteryIcon />
                          <span>{device.batteryTemp.toFixed(1)}°C · {device.thermalStatus}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-end justify-between gap-2 pt-0.5">
                      <div className="min-w-0">
                        {device.talkbackActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-400">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3" aria-hidden="true">
                              <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
                              <path d="M19 11a7 7 0 0 1-14 0M12 18v3M8 21h8" />
                            </svg>
                            Talkback
                          </span>
                        )}
                        {lastSeen && <div className="text-[10px] text-white/30">{lastSeen.toLocaleTimeString()}</div>}
                      </div>
                      <div
                        className="flex shrink-0 items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title={device.isLive ? 'Remote Stop (Pause Live)' : 'Remote Go Live'}
                          aria-label={device.isLive ? 'Remote Stop (Pause Live)' : 'Remote Go Live'}
                          disabled={!device.uid || commandingId === device.uid}
                          onClick={() =>
                            device.uid &&
                            sendRemoteCommandFor(device.uid, device.isLive ? 'stop' : 'go_live')
                          }
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-black transition-colors disabled:opacity-40 ${
                            device.isLive
                              ? 'bg-amber-500/90 hover:bg-amber-400'
                              : 'bg-emerald-500/90 hover:bg-emerald-400'
                          }`}
                        >
                          {device.isLive ? (
                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                              <rect x="6" y="5" width="4" height="14" rx="0.8" />
                              <rect x="14" y="5" width="4" height="14" rx="0.8" />
                            </svg>
                          ) : (
                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          )}
                        </button>
                        <button
                          type="button"
                          title="Remote Stop"
                          aria-label="Remote Stop"
                          disabled={!device.uid || commandingId === device.uid}
                          onClick={() => device.uid && sendRemoteCommandFor(device.uid, 'stop')}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-red-500/90 text-white transition-colors hover:bg-red-400 disabled:opacity-40"
                        >
                          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3" aria-hidden="true">
                            <rect x="6" y="6" width="12" height="12" rx="1.5" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {selectedId && configOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm sm:p-6"
          onClick={closeConfig}
        >
          <div
            className="frosted-glass w-full max-w-4xl overflow-hidden border border-white/20 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <h2 className="text-lg font-semibold">Remote Config — <span className="text-amber-400">{devices.find(d=>d.id===selectedId)?.broadcasterName||selectedId}</span></h2>
              <button
                type="button"
                aria-label="Close remote config"
                className="rounded-lg px-2 text-2xl leading-none text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                onClick={closeConfig}
              >
                ×
              </button>
            </div>
            <div className="flex flex-wrap gap-1 border-b border-white/10 bg-black/20 px-3 py-2">
              {configTabs.map((tab: any) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setConfigTab(tab.key)}
                  className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                    configTab === tab.key
                      ? 'bg-amber-500 text-black shadow'
                      : 'text-white/60 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="max-h-[calc(100vh-12rem)] overflow-y-auto p-5">
              {!config ? <p className="text-white/50">Loading...</p> : (
                <div className="space-y-4">
                  {configTab === 'preview' && (
                    <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm"><span className="text-white/40">ID:</span><code className="text-white/60 text-xs">{config.broadcasterId||selectedId}</code></div>
              <div className="border-t border-white/10 pt-4"/>
              <h3 className="text-sm font-semibold text-white/80">Preview HLS / WHEP</h3>
              <p className="text-xs text-white/40">
                Optional HLS or WHEP URL. Use <code>/api/hls/srt/4/playlist.m3u8</code> for HLS or <code>/api/whep/test/live/whep</code> for WebRTC.
              </p>
              <div className="flex gap-2">
                <input
                  className="flex-1 bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm"
                  placeholder="/api/hls/srt/4/playlist.m3u8 or /api/whep/test/live/whep"
                  value={previewUrl}
                  onChange={e => setPreviewUrl(e.target.value)}
                />
                <button
                  className="bg-amber-500 text-black rounded px-3 py-2 text-sm font-bold disabled:opacity-50"
                  onClick={savePreview}
                  disabled={previewSaving}
                >
                  {previewSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
                    </div>
                  )}
                  {!['preview', 'destinations', 'radio'].includes(configTab) && (() => {
                    const sec = tvSections.find((x: any) => x.key === configTab);
                    if (!sec) return null;
                    return (
                      <div className="space-y-3">
                        <p className="text-xs text-white/40">
                          Changes apply live. “Admin only” locks this section: the device still receives it but cannot change it.
                        </p>
                        <div className="space-y-3 rounded-lg border border-white/10 bg-white/5 p-4">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-white/80">{sec.label}</span>
                            <label className="flex cursor-pointer items-center gap-2 text-xs text-amber-400">
                              <input type="checkbox" checked={!!config?.locks?.[sec.key]}
                                onChange={e => saveLock(sec.key, e.target.checked)} /> Admin only
                            </label>
                          </div>
                          {sec.fields.length > 0 && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{sec.fields.map(renderTvField)}</div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                  {configTab === 'destinations' && (
                    <div className="space-y-3">
              <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-white/80">Destinations</h3><button className="text-xs bg-amber-500 text-black px-3 py-1 rounded font-bold" onClick={()=>{setDestForm({protocol:'srt',latencyMs:200});setEditDest(null);setShowDestForm(true)}}>+ Add</button></div>
              {(config.destinations||[]).length===0 ? <p className="text-sm text-white/40">No destinations</p> : (
                <div className="space-y-2">
                  {(config.destinations||[]).map((d:any,i:number) => (
                    <div key={d.id||i} className="bg-white/5 rounded p-2 border border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-white font-medium">{d.name||'Unnamed'}</span>
                          <span className={`text-xs px-1.5 py-0.5 rounded ${d.protocol==='srt'?'bg-blue-500/20 text-blue-400':d.protocol==='webrtc'?'bg-purple-500/20 text-purple-400':'bg-green-500/20 text-green-400'}`}>{d.protocol==='webrtc'?'WHIP':(d.protocol||'srt').toUpperCase()}</span>
                          {d.isDefault && <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded font-bold">DEFAULT</span>}
                        </div>
                        <div className="text-xs text-white/50">{d.protocol==='srt'?`${d.bonding?'srtla':'srt'}://${d.host}:${d.port}`:d.protocol==='webrtc'?d.webrtcUrl:d.rtmpUrl}{d.streamId?` / ${d.streamId}`:''}{d.protocol==='srt'?` / ${d.latencyMs ?? 200} ms`:''}{d.bonding?` · ${d.adaptiveWeights === false ? 'manual' : 'adaptive'} W${d.wifiWeight ?? 100}/C${d.cellWeight ?? 100}/E${d.ethernetWeight ?? 100} · R${d.redundancyCopies ?? 1}`:''}</div>
                      </div>
                      <div className="flex gap-1">
                        <button className="text-xs text-blue-400 hover:text-blue-300" onClick={()=>{setDestForm(d);setEditDest(d);setShowDestForm(true)}}>Edit</button>
                        <button className="text-xs text-red-400 hover:text-red-300" onClick={()=>delDest(d.id)}>Del</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
                    </div>
                  )}
                  {configTab === 'radio' && (
                    <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white/80">Radio Line (SIP)</h3>
                <div className="flex items-center gap-3">
                  {radioSaving && <span className="text-xs text-amber-400">Saving...</span>}
                  <label className="flex items-center gap-2 text-xs text-amber-400 cursor-pointer">
                    <input type="checkbox" checked={!!radio?.locks?.radio}
                      onChange={e => saveRadio({ locks: { ...(radio?.locks || {}), radio: e.target.checked } })} /> Admin only
                  </label>
                  <label className="flex items-center gap-2 text-sm text-white/70 cursor-pointer">
                    <input type="checkbox" checked={!!radio?.enabled} onChange={e => saveRadio({ enabled: e.target.checked })} /> Enabled
                  </label>
                </div>
              </div>
              {radio && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-sm text-white/60 mb-1">Name</label><input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" value={radio.name||''} onChange={e=>setRadioField('name', e.target.value)} onBlur={()=>saveRadio()} /></div>
                    <div><label className="block text-sm text-white/60 mb-1">Codec</label><select className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" value={radio.codec||'opus'} onChange={e=>{setRadioField('codec', e.target.value); saveRadio({codec: e.target.value});}}><option value="opus" className="text-black">Opus (48k)</option><option value="g722" className="text-black">G.722</option><option value="pcmu" className="text-black">G.711 µ-law</option><option value="pcma" className="text-black">G.711 A-law</option></select></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-sm text-white/60 mb-1">Registrar Host</label><input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="142.54.173.186" value={radio.registrarHost||''} onChange={e=>setRadioField('registrarHost', e.target.value)} onBlur={()=>saveRadio()} /></div>
                    <div><label className="block text-sm text-white/60 mb-1">Port</label><input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="number" value={radio.registrarPort||5060} onChange={e=>setRadioField('registrarPort', Number(e.target.value))} onBlur={()=>saveRadio()} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-sm text-white/60 mb-1">Username</label><input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="field" value={radio.username||''} onChange={e=>setRadioField('username', e.target.value)} onBlur={()=>saveRadio()} /></div>
                    <div><label className="block text-sm text-white/60 mb-1">Password</label><input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" type="password" value={radio.password||''} onChange={e=>setRadioField('password', e.target.value)} onBlur={()=>saveRadio()} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-sm text-white/60 mb-1">Extension</label><input className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white text-sm" placeholder="field" value={radio.extension||''} onChange={e=>setRadioField('extension', e.target.value)} onBlur={()=>saveRadio()} /></div>
                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2 text-sm text-white/70 cursor-pointer">
                        <input type="checkbox" checked={!!radio.autoAnswer} onChange={e => saveRadio({ autoAnswer: e.target.checked })} /> Auto-answer studio calls
                      </label>
                    </div>
                  </div>
                </>
              )}
                    </div>
                  )}
                  {saving && <span className="text-xs text-amber-400">Saving...</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {showDestForm && <DestForm form={destForm} setForm={setDestForm} onSave={saveDest} onCancel={() => { setShowDestForm(false); setEditDest(null); }} />}
    </div>
  );
}
