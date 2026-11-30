'use client';

import React, { useEffect, useState } from 'react';
import {
  Tv,
  Users,
  Radio,
  Globe,
  Activity,
  Loader,
  RefreshCw,
  TrendingUp,
  MonitorPlay,
  MapPin,
  Smartphone,
  Monitor,
  X,
  ChevronRight,
} from 'lucide-react';
import { AnalyticsNav } from '@/app/components/AnalyticsNav';
import SimpleLineChart from '@/app/components/SimpleLineChart';
import { useEPGData } from '@/lib/hooks/useEPGData';
import {
  useLiveViewers,
  useLivePeak,
  useViewerStats,
  useViewerCountries,
  useViewerPeak,
  aggregateViewerSeries,
  mapViewerStatsToShows,
  aggregateViewerByShow,
  aggregateViewerByShowAndStream,
  showTrendSeries,
  showTrendSeriesForWindow,
  findCurrentAiringShow,
  formatShowDuration,
  autoBucketMinutes,
  getStreamKey,
  getStationForStream,
} from '@/lib/hooks/useLiveTvStats';

const StatCard = ({
  icon: Icon,
  label,
  value,
  subtitle,
  color = 'blue',
  live = false,
}: {
  icon: React.ComponentType<{ size: number; className: string }>;
  label: string;
  value: string | number;
  subtitle?: string;
  color?: string;
  live?: boolean;
}) => {
  const colorClasses: Record<string, string> = {
    blue: 'bg-gradient-to-br from-blue-500/20 to-blue-500/10 border-blue-500/30',
    purple: 'bg-gradient-to-br from-purple-500/20 to-purple-500/10 border-purple-500/30',
    green: 'bg-gradient-to-br from-green-500/20 to-green-500/10 border-green-500/30',
    cyan: 'bg-gradient-to-br from-cyan-500/20 to-cyan-500/10 border-cyan-500/30',
    pink: 'bg-gradient-to-br from-pink-500/20 to-pink-500/10 border-pink-500/30',
    orange: 'bg-gradient-to-br from-orange-500/20 to-orange-500/10 border-orange-500/30',
  };
  const iconColorClasses: Record<string, string> = {
    blue: 'text-blue-400',
    purple: 'text-purple-400',
    green: 'text-green-400',
    cyan: 'text-cyan-400',
    pink: 'text-pink-400',
    orange: 'text-orange-400',
  };

  return (
    <div className={`frosted-glass p-6 border ${colorClasses[color]}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-white/60 flex items-center gap-2">
            {label}
            {live && (
              <span className="flex items-center gap-1 text-[10px] text-red-300 font-semibold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                Live
              </span>
            )}
          </p>
          <p className="text-3xl font-bold text-white mt-2">{value}</p>
          {subtitle && <p className="text-xs text-white/40 mt-1">{subtitle}</p>}
        </div>
        <Icon size={28} className={`${iconColorClasses[color]} opacity-60`} />
      </div>
    </div>
  );
};

const STREAM_STATION_KEYS = new Set(['stream', 'stream2', 'tv1', 'tv2']);

const PlatformPieChart = ({
  app,
  browser,
  other,
  size = 88,
}: {
  app: number;
  browser: number;
  other: number;
  size?: number;
}) => {
  const total = app + browser + other;
  const r = 16;
  const circumference = 2 * Math.PI * r;

  if (total <= 0) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className="shrink-0">
        <circle cx="32" cy="32" r="32" fill="rgba(255,255,255,0.08)" />
      </svg>
    );
  }

  const appLen = (app / total) * circumference;
  const browserLen = (browser / total) * circumference;
  const otherLen = (other / total) * circumference;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
      role="img"
      aria-label={`Apps ${app}, Browsers ${browser}${other > 0 ? `, Other ${other}` : ''}`}
    >
      <circle cx="32" cy="32" r="32" fill="rgba(255,255,255,0.06)" />
      <g transform="rotate(-90 32 32)">
        {app > 0 && (
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="transparent"
            stroke="#10b981"
            strokeWidth="32"
            strokeDasharray={`${appLen} ${circumference}`}
            strokeDashoffset={0}
          />
        )}
        {browser > 0 && (
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="transparent"
            stroke="#38bdf8"
            strokeWidth="32"
            strokeDasharray={`${browserLen} ${circumference}`}
            strokeDashoffset={-appLen}
          />
        )}
        {other > 0 && (
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="transparent"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="32"
            strokeDasharray={`${otherLen} ${circumference}`}
            strokeDashoffset={-(appLen + browserLen)}
          />
        )}
      </g>
      <circle
        cx="32"
        cy="32"
        r="31.25"
        fill="transparent"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1.5"
      />
    </svg>
  );
};

const BarRow = ({
  label,
  value,
  max,
  color = 'bg-blue-500',
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
}) => (
  <div className="flex items-center gap-3 py-2">
    <span className="text-sm text-white/70 w-40 truncate">{label}</span>
    <div className="flex-1 h-4 bg-white/5 rounded-full overflow-hidden border border-white/10">
      <div
        className={`h-full ${color} rounded-full transition-all`}
        style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }}
      />
    </div>
    <span className="text-sm font-bold text-white w-10 text-right">{value}</span>
  </div>
);

export default function LiveTvStatsPage() {
  const [historyMinutes, setHistoryMinutes] = useState(60);
  const [trendMode, setTrendMode] = useState<'tv1' | 'tv2' | 'window'>('tv1');
  const [showClientsModal, setShowClientsModal] = useState(false);

  useEffect(() => {
    if (!showClientsModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowClientsModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showClientsModal]);

  const { data: epgResponse, isLoading: epgLoading } = useEPGData();
  const tvEpg = (epgResponse?.data?.tv || {}) as Record<
    string,
    { programs: { programName: string; startTime: string; endTime: string; days: string }[] }
  >;
  const tv1Airing = findCurrentAiringShow(tvEpg, 'Salt TV One');
  const tv2Airing = findCurrentAiringShow(tvEpg, 'Salt TV Two');
  const activeAiringShow =
    trendMode === 'tv1'
      ? (tv1Airing || tv2Airing)
      : trendMode === 'tv2'
        ? (tv2Airing || tv1Airing)
        : null;

  // Ensure we fetch enough history to cover the entire airing show from its start
  const showFetchMinutes = activeAiringShow
    ? Math.min(1440, Math.max(60, activeAiringShow.durationMinutes + 10))
    : historyMinutes;
  const effectiveHistoryMinutes = Math.max(historyMinutes, showFetchMinutes);

  const live = useLiveViewers(5);
  const livePeak = useLivePeak(60);
  const history = useViewerStats(effectiveHistoryMinutes);
  const countries = useViewerCountries(historyMinutes);

  const isLoading = live.isLoading || livePeak.isLoading || history.isLoading || epgLoading;
  const error = live.error || livePeak.error;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center space-y-4">
          <Loader size={48} className="animate-spin text-blue-400 mx-auto" />
          <p className="text-white/70">Loading live TV stats...</p>
        </div>
      </div>
    );
  }

  const liveData = live.data;
  const peakData = livePeak.data;
  const historySeries = history.data ? aggregateViewerSeries(history.data) : [];
  const maxCountry = Math.max(...(countries.data?.countries || []).map((c) => c.viewers), 1);
  const maxCity = Math.max(...(countries.data?.cities || []).map((c) => c.viewers), 1);
  const maxIsp = Math.max(...(countries.data?.isps || []).map((i) => i.viewers), 1);

  const showMapped = history.data ? mapViewerStatsToShows(history.data, tvEpg) : [];
  const windowCutoffMs = Date.now() - historyMinutes * 60_000;
  const windowShowMapped = showMapped.filter((r) => new Date(r.minute).getTime() >= windowCutoffMs);
  const usingAiringShow = trendMode !== 'window' && activeAiringShow !== null;
  const bucket = usingAiringShow ? 5 : autoBucketMinutes(historyMinutes);
  const showTrend = usingAiringShow && activeAiringShow
    ? showTrendSeriesForWindow(
        showMapped,
        activeAiringShow.startMs,
        activeAiringShow.endMs,
        5,
        activeAiringShow.show
      )
    : showTrendSeries(windowShowMapped, bucket);
  const trendTitle = usingAiringShow && activeAiringShow
    ? `Viewer Trend: ${activeAiringShow.show} (${activeAiringShow.startLocal} – ${activeAiringShow.endLocal} · ${formatShowDuration(activeAiringShow.durationMinutes)} · 5-min avg)`
    : `Viewer Trend by Show (last ${historyMinutes} min · ${bucket}-min avg)`;
  const showStreamAggregates = aggregateViewerByShowAndStream(windowShowMapped);
  const maxShowStream = Math.max(
    ...showStreamAggregates.map((s) => s.stream1Viewers + s.stream2Viewers),
    1
  );
  const showAggregates = aggregateViewerByShow(windowShowMapped);
  const maxShow = Math.max(...showAggregates.map((s) => s.totalViewers), 1);

  const streamLabels = liveData
    ? Object.entries(liveData.streams || {})
        .filter(([name]) => !name.includes('abr.m3u8') && (name === 'tv1/stream' || name === 'tv2/live' || name === 'stream' || name === 'stream2'))
        .map(([name, count]) => {
          const station = getStationForStream(name);
          const key = getStreamKey(name) || '';
          return { key, name: station || name, viewers: count };
        })
        .sort((a, b) => b.viewers - a.viewers)
    : [];

  const platforms = liveData?.platforms || { app: 0, browser: 0, other: 0 };
  const platformTotal = platforms.app + platforms.browser + platforms.other;
  const appPct = platformTotal > 0 ? Math.round((platforms.app / platformTotal) * 100) : 0;
  const browserPct = platformTotal > 0 ? Math.round((platforms.browser / platformTotal) * 100) : 0;
  const otherPct = platformTotal > 0 ? Math.max(0, 100 - appPct - browserPct) : 0;
  const liveClients = liveData?.clients || [];
  const maxClientViewers = Math.max(...liveClients.map((c) => c.viewers), 1);
  const tv1Platforms = liveData?.stream_platforms?.['tv1/stream'] || { app: 0, browser: 0, other: 0 };
  const tv2Platforms = liveData?.stream_platforms?.['tv2/live'] || { app: 0, browser: 0, other: 0 };

  const getFlagEmoji = (code: string) => {
    if (!code || code.length !== 2) return '🌐';
    const upper = code.toUpperCase();
    if (upper.length !== 2) return '🌐';
    const codePoints = upper
      .split('')
      .map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  };

  return (
    <div className="space-y-6 p-6">
      <AnalyticsNav />

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-white flex items-center gap-3">
            <Tv size={32} className="text-blue-400" />
            Live TV Stats
          </h1>
          <p className="text-white/60 flex items-center gap-2">
            <Activity size={16} />
            Real-time 1:1 concurrent viewers from Varnish (30s window). CGNAT & Office Wi-Fi immune.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {(live.isFetching || livePeak.isFetching) && (
            <div className="flex items-center gap-2 text-blue-400 text-sm animate-pulse">
              <RefreshCw size={14} className="animate-spin" />
              Updating...
            </div>
          )}
          <select
            value={historyMinutes}
            onChange={(e) => {
              setHistoryMinutes(Number(e.target.value));
              setTrendMode('window');
            }}
            className="bg-white/5 border border-white/10 text-white text-sm rounded-lg px-3 py-2 outline-none"
          >
            <option value={15}>Last 15 min</option>
            <option value={30}>Last 30 min</option>
            <option value={60}>Last hour</option>
            <option value={180}>Last 3 hours</option>
            <option value={720}>Last 12 hours</option>
            <option value={1440}>Last 24 hours</option>
            <option value={10080}>Last 7 days</option>
            <option value={43200}>Last 30 days</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="frosted-glass p-6 border border-red-500/30 rounded-lg">
          <p className="text-red-400 font-semibold">Failed to load live stats</p>
          <p className="text-white/60 text-sm mt-1">
            {error instanceof Error ? error.message : 'Live edge stats unavailable'}
          </p>
          <p className="text-white/40 text-xs mt-2">
            Historical database data below may still be available.
          </p>
        </div>
      )}

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Live Viewers (Varnish 30s)"
          value={liveData?.viewers ?? liveData?.total_connections ?? '—'}
          subtitle={`Salt TV One: ${liveData?.streams?.['tv1/stream'] ?? liveData?.streams?.['stream'] ?? 0} · Salt TV Two: ${liveData?.streams?.['tv2/live'] ?? liveData?.streams?.['stream2'] ?? 0}`}
          color="red"
          live
        />
        <StatCard
          icon={Activity}
          label="Outbound Bandwidth"
          value={
            liveData?.avg_throughput_out
              ? `${(liveData.avg_throughput_out * 8 / 1000000).toFixed(2)} Mbps`
              : '0 Mbps'
          }
          subtitle="Real-time video egress bitrate"
          color="cyan"
        />
        <StatCard
          icon={TrendingUp}
          label="Peak Viewers (60 min)"
          value={peakData?.peak_viewers ?? liveData?.viewers ?? '—'}
          subtitle={
            peakData?.peak_time
              ? `Max concurrent in 60m window`
              : 'Live Varnish 30s Peak'
          }
          color="orange"
        />
        <StatCard
          icon={Globe}
          label="Countries"
          value={countries.data?.countries?.length ?? '—'}
          subtitle="Distinct active countries"
          color="purple"
        />
      </div>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
        <div className="frosted-glass p-6 border border-white/10 rounded-lg flex flex-col">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <MonitorPlay size={18} className="text-blue-400" />
            Live Streams
          </h2>
          {streamLabels.length > 0 ? (
            streamLabels.map((s) => (
              <BarRow
                key={s.name}
                label={s.name.replace('app/', '') === 'stream' ? 'Salt TV One' : s.name.replace('app/', '') === 'stream2' ? 'Salt TV Two' : s.name}
                value={s.viewers}
                max={Math.max(...streamLabels.map((x) => x.viewers), 1)}
                color="bg-red-500"
              />
            ))
          ) : (
            <p className="text-white/40 text-sm">No viewers in current window.</p>
          )}

          <button
            type="button"
            onClick={() => setShowClientsModal(true)}
            className="mt-4 flex-1 w-full text-left p-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 transition-all group cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-xs font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                <Smartphone size={13} className="text-emerald-400" />
                Apps vs Browsers
              </span>
              <span className="text-xs text-blue-400 group-hover:text-blue-300 flex items-center gap-0.5">
                Details
                <ChevronRight size={13} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>

            {platformTotal > 0 ? (
              <>
                <div className="flex items-center justify-center py-4 flex-1">
                  <PlatformPieChart
                    app={platforms.app}
                    browser={platforms.browser}
                    other={platforms.other}
                    size={168}
                  />
                </div>
                <div className="w-full space-y-1.5 text-xs pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-white/85">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                      Mobile / TV Apps
                    </span>
                    <span className="font-semibold text-white">
                      {platforms.app.toLocaleString()}{' '}
                      <span className="text-white/50 font-normal">({appPct}%)</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-white/85">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shrink-0" />
                      Web Browsers
                    </span>
                    <span className="font-semibold text-white">
                      {platforms.browser.toLocaleString()}{' '}
                      <span className="text-white/50 font-normal">({browserPct}%)</span>
                    </span>
                  </div>
                  {platforms.other > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-white/60">
                        <span className="w-2.5 h-2.5 rounded-full bg-white/40 shrink-0" />
                        Other
                      </span>
                      <span className="font-semibold text-white/80">
                        {platforms.other.toLocaleString()}{' '}
                        <span className="text-white/40 font-normal">({otherPct}%)</span>
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center py-6">
                <p className="text-xs text-white/40">Tap to view client breakdown</p>
              </div>
            )}
          </button>

          <div className="mt-4 pt-3 border-t border-white/10">
            <p className="text-xs text-white/40">
              Varnish 30s sliding window · Tap pie chart for details
            </p>
          </div>
        </div>

        <div className="frosted-glass p-6 border border-white/10 rounded-lg flex flex-col">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Globe size={18} className="text-purple-400" />
            Countries
          </h2>
          {countries.data?.countries?.length ? (
            <div className="max-h-96 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
              {countries.data.countries
                .filter((c) => c.name || c.country)
                .map((c) => (
                  <BarRow
                    key={c.name || c.country}
                    label={`${getFlagEmoji(c.code)} ${c.name || c.country}`}
                    value={c.viewers}
                    max={maxCountry}
                    color="bg-purple-500"
                  />
                ))}
            </div>
          ) : (
            <p className="text-white/40 text-sm">No country data yet.</p>
          )}
        </div>

        <div className="frosted-glass p-6 border border-white/10 rounded-lg flex flex-col">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <MapPin size={18} className="text-emerald-400" />
            Cities
          </h2>
          {countries.data?.cities?.length ? (
            <div className="max-h-96 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
              {countries.data.cities.map((c) => (
                <BarRow
                  key={`${c.code}-${c.city}`}
                  label={`${getFlagEmoji(c.code)} ${c.city}`}
                  value={c.viewers}
                  max={maxCity}
                  color="bg-emerald-500"
                />
              ))}
            </div>
          ) : (
            <p className="text-white/40 text-sm">No city data yet.</p>
          )}
        </div>

        <div className="frosted-glass p-6 border border-white/10 rounded-lg flex flex-col">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Radio size={18} className="text-cyan-400" />
            ISPs
          </h2>
          {countries.data?.isps?.length ? (
            <div className="max-h-96 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
              {countries.data.isps.map((i) => (
                <BarRow
                  key={`${i.code}-${i.isp}`}
                  label={`${getFlagEmoji(i.code)} ${i.isp}`}
                  value={i.viewers}
                  max={maxIsp}
                  color="bg-cyan-500"
                />
              ))}
            </div>
          ) : (
            <p className="text-white/40 text-sm">No ISP data yet.</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
        <div className="frosted-glass p-6 border border-white/10 rounded-lg lg:col-span-2">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {tv1Airing && (
                <button
                  type="button"
                  onClick={() => setTrendMode('tv1')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    trendMode === 'tv1'
                      ? 'bg-blue-500/20 text-blue-300 border-blue-400/40'
                      : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
                  }`}
                >
                  TV One: {tv1Airing.show} ({formatShowDuration(tv1Airing.durationMinutes)})
                </button>
              )}
              {tv2Airing && (
                <button
                  type="button"
                  onClick={() => setTrendMode('tv2')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    trendMode === 'tv2'
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40'
                      : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
                  }`}
                >
                  TV Two: {tv2Airing.show} ({formatShowDuration(tv2Airing.durationMinutes)})
                </button>
              )}
              <button
                type="button"
                onClick={() => setTrendMode('window')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  !usingAiringShow
                    ? 'bg-white/15 text-white border-white/30'
                    : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
                }`}
              >
                Window ({historyMinutes}m)
              </button>
            </div>
          </div>
          <SimpleLineChart
            data={showTrend.length ? showTrend : historySeries}
            title={trendTitle}
            lines={[
              { dataKey: 'viewers', color: '#3b82f6', gradientId: 'viewerTrendGradient', label: 'Avg viewers (Total)' },
              { dataKey: 'peak', color: '#f97316', gradientId: 'viewerPeakGradient', label: 'Peak viewers' },
            ]}
          />
          <p className="text-xs text-white/40 mt-2">
            {usingAiringShow && activeAiringShow
              ? `Following ${activeAiringShow.station}'s airing schedule (${activeAiringShow.startLocal} – ${activeAiringShow.endLocal}) in 5-minute averages. Hover any point for channel and program details.`
              : `Each point is the ${bucket}-minute combined average across Salt TV One & Two. Hover to see individual channel and program details.`}
          </p>
        </div>
        <div className="frosted-glass p-6 border border-white/10 rounded-lg">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Activity size={18} className="text-orange-400" />
            Programs by Stream
          </h2>
          {showStreamAggregates.length > 0 ? (
            <div className="space-y-4">
              {showStreamAggregates.map((s) => (
                <div key={s.show}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold text-white truncate">{s.show}</span>
                    <span className="text-xs text-white/40 shrink-0 ml-2">
                      {s.startLocal} – {s.endLocal}
                    </span>
                  </div>
                  <div className="flex h-4 bg-white/5 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-blue-500 rounded-l-full transition-all"
                      style={{ width: `${(s.stream1Viewers / maxShowStream) * 100}%` }}
                      title={`Salt TV One: ${s.stream1Viewers} avg`}
                    />
                    <div
                      className="h-full bg-cyan-400 transition-all"
                      style={{ width: `${(s.stream2Viewers / maxShowStream) * 100}%` }}
                      title={`Salt TV Two: ${s.stream2Viewers} avg`}
                    />
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-white/50">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500" /> One: {s.stream1Viewers}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-cyan-400" /> Two: {s.stream2Viewers}
                    </span>
                    <span className="ml-auto">{s.totalViewers} avg</span>
                  </div>
                </div>
              ))}
              <p className="text-xs text-white/40 pt-2 border-t border-white/10">
                Average viewers per minute per program, split by channel over the window.
              </p>
            </div>
          ) : (
            <p className="text-white/40 text-sm">No data in this window.</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        <div className="frosted-glass p-6 border border-white/10 rounded-lg lg:col-span-2">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <MonitorPlay size={18} className="text-blue-400" />
            Viewers per Show (EPG)
          </h2>
          {showAggregates.length > 0 ? (
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
              {showAggregates.map((s) => (
                <div key={s.show} className="p-4 rounded-lg border border-white/10 bg-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-white truncate">{s.show}</span>
                    <span className="text-xs text-white/40 shrink-0 ml-2">{s.minutes} min</span>
                  </div>
                  {s.startLocal && (
                    <p className="text-xs text-cyan-300/70 mb-2">
                      {s.startLocal} – {s.endLocal} local
                    </p>
                  )}
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full transition-all"
                      style={{ width: `${(s.totalViewers / maxShow) * 100}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs text-white/60">
                    <span>{s.totalViewers} viewer-min</span>
                    <span>{s.avgViewers} avg/min</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/40 text-sm">
              No viewer data matched EPG shows in this window. Try a longer range.
            </p>
          )}
        </div>
      </div>

      {showClientsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setShowClientsModal(false)}
        >
          <div
            className="frosted-glass border border-white/20 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-lg p-6 space-y-5 relative custom-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Smartphone size={18} className="text-emerald-400" />
                  Live Viewers: Apps vs Browsers
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                    LIVE
                  </span>
                </h3>
                <p className="text-xs text-white/50 mt-1">
                  Real-time 30-second Varnish window classified by client User-Agent (refreshes every 5s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowClientsModal(false)}
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5 rounded-lg border border-white/10 bg-white/5 p-4">
              <PlatformPieChart
                app={platforms.app}
                browser={platforms.browser}
                other={platforms.other}
                size={132}
              />
              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                    <Smartphone size={14} />
                    Apps
                  </div>
                  <div className="text-2xl font-bold text-white mt-1">
                    {platforms.app.toLocaleString()}
                  </div>
                  <div className="text-xs text-emerald-300/80 mt-0.5">{appPct}% of live</div>
                </div>

                <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-sky-300 font-medium">
                    <Monitor size={14} />
                    Browsers
                  </div>
                  <div className="text-2xl font-bold text-white mt-1">
                    {platforms.browser.toLocaleString()}
                  </div>
                  <div className="text-xs text-sky-300/80 mt-0.5">{browserPct}% of live</div>
                </div>

                <div className="rounded-lg border border-white/15 bg-white/5 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-white/70 font-medium">
                    <Users size={14} />
                    Total Live
                  </div>
                  <div className="text-2xl font-bold text-white mt-1">
                    {platformTotal.toLocaleString()}
                  </div>
                  <div className="text-xs text-white/50 mt-0.5">
                    Other: {platforms.other.toLocaleString()} ({otherPct}%)
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { name: 'Salt TV One', data: tv1Platforms },
                { name: 'Salt TV Two', data: tv2Platforms },
              ].map((ch) => {
                const chTotal = ch.data.app + ch.data.browser + ch.data.other;
                return (
                  <div key={ch.name} className="rounded-lg border border-white/10 bg-white/5 p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-white">{ch.name}</span>
                      <span className="text-xs text-white/60">{chTotal.toLocaleString()} live</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-emerald-300">
                        Apps: <strong className="text-white">{ch.data.app.toLocaleString()}</strong>
                      </span>
                      <span className="text-sky-300">
                        Browsers: <strong className="text-white">{ch.data.browser.toLocaleString()}</strong>
                      </span>
                      {ch.data.other > 0 && (
                        <span className="text-white/50">
                          Other: <strong className="text-white/80">{ch.data.other.toLocaleString()}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white mb-3">Client Breakdown</h4>
              {liveClients.length > 0 ? (
                <div className="space-y-3">
                  {liveClients.map((c) => {
                    const share = platformTotal > 0 ? ((c.viewers / platformTotal) * 100).toFixed(1) : '0.0';
                    const isApp = c.category === 'app';
                    const isBrowser = c.category === 'browser';
                    const barColor = isApp ? 'bg-emerald-500' : isBrowser ? 'bg-sky-400' : 'bg-white/40';
                    const pillClass = isApp
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : isBrowser
                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                        : 'bg-white/10 text-white/60 border-white/15';
                    return (
                      <div key={c.client} className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-white truncate">{c.client}</span>
                            <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border ${pillClass}`}>
                              {c.category}
                            </span>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-sm font-semibold text-white">
                              {c.viewers.toLocaleString()}
                            </span>
                            <span className="text-xs text-white/50 ml-1.5">({share}%)</span>
                          </div>
                        </div>
                        <div className="h-2 bg-white/5 rounded-full overflow-hidden border border-white/10">
                          <div
                            className={`h-full ${barColor} rounded-full transition-all duration-300`}
                            style={{ width: `${Math.min(100, (c.viewers / maxClientViewers) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-white/50 mt-1.5">
                          <span>Salt TV One: {c.tv1.toLocaleString()}</span>
                          <span>Salt TV Two: {c.tv2.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-white/40">No active client breakdown in the current 30s window yet.</p>
              )}
            </div>

            <p className="text-[11px] text-white/40 border-t border-white/10 pt-3">
              Note: Apple&apos;s media engine sends <code className="text-white/60">AppleCoreMedia</code> for both the native iOS app and iOS Safari video playback, so both appear under iOS / iPadOS.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}