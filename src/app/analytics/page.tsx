'use client';

import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Eye,
  Users,
  Clock,
  Zap,
  Activity,
  PlayCircle,
  Radio,
  Film,
  Loader,
  RefreshCw,
  Tv,
  X,
  LineChart as LineChartIcon,
} from 'lucide-react';
import { AnalyticsNav } from '@/app/components/AnalyticsNav';
import { useAnalytics } from '@/lib/hooks/useAnalytics';
import SimpleLineChart from '@/app/components/SimpleLineChart';
import DateRangePicker from '@/app/components/DateRangePicker';

const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const formatDurationShort = (seconds: number) => {
  if (!seconds || seconds <= 0) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h >= 100) return `${h.toLocaleString()}h`;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${Math.max(1, m)}m`;
};

const getContentTypeIcon = (type: string) => {
  switch (type?.toLowerCase()) {
    case 'tv':
      return <PlayCircle size={16} className="text-blue-400" />;
    case 'radio':
      return <Radio size={16} className="text-purple-400" />;
    case 'ondemand':
      return <Film size={16} className="text-pink-400" />;
    default:
      return <Eye size={16} className="text-cyan-400" />;
  }
};

const getPlaybackLabel = (contentType: string): string => {
  switch (contentType?.toLowerCase()) {
    case 'radio':
      return 'listened';
    case 'tv':
    case 'ondemand':
    default:
      return 'watched';
  }
};

interface ContentItem {
  contentName: string;
  contentType: string;
  station?: string;
  thumbnailUrl?: string;
  views: number;
  totalWatchTime: number;
}

function todayRange() {
  const d = new Date().toISOString().split('T')[0];
  return { startDate: d, endDate: d };
}

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState(todayRange());
  const { data, isLoading, error, isFetching } = useAnalytics({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });
  const [activeTab, setActiveTab] = useState<'all' | 'tv' | 'radio' | 'ondemand'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState<'station' | 'session' | 'peak' | null>(null);
  const [peakMode, setPeakMode] = useState<'tv' | 'radio' | 'compare'>('tv');

  const StatCard = ({
    icon: Icon,
    label,
    value,
    subtitle,
    color = 'blue',
    onClick,
  }: {
    icon: React.ComponentType<{ size: number; className: string }>;
    label: string;
    value: string | number;
    subtitle?: string;
    color?: string;
    onClick?: () => void;
  }) => {
    const colorClasses = {
      blue: 'bg-gradient-to-br from-blue-500/20 to-blue-500/10 border-blue-500/30',
      purple: 'bg-gradient-to-br from-purple-500/20 to-purple-500/10 border-purple-500/30',
      green: 'bg-gradient-to-br from-green-500/20 to-green-500/10 border-green-500/30',
      cyan: 'bg-gradient-to-br from-cyan-500/20 to-cyan-500/10 border-cyan-500/30',
      pink: 'bg-gradient-to-br from-pink-500/20 to-pink-500/10 border-pink-500/30',
      orange: 'bg-gradient-to-br from-orange-500/20 to-orange-500/10 border-orange-500/30',
    };

    const iconColorClasses = {
      blue: 'text-blue-400',
      purple: 'text-purple-400',
      green: 'text-green-400',
      cyan: 'text-cyan-400',
      pink: 'text-pink-400',
      orange: 'text-orange-400',
    };
    
    const Component = onClick ? 'button' : 'div';

    return (
      <Component 
        onClick={onClick}
        className={`frosted-glass p-6 border text-left ${colorClasses[color as keyof typeof colorClasses]} hover:border-opacity-60 transition-all ${onClick ? 'cursor-pointer' : ''}`}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm text-white/60">{label}</p>
            <p className="text-3xl font-bold text-white mt-2">{value}</p>
            {subtitle && <p className="text-xs text-white/40 mt-1">{subtitle}</p>}
          </div>
          <Icon size={28} className={`${iconColorClasses[color as keyof typeof iconColorClasses]} opacity-60`} />
        </div>
      </Component>
    );
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center space-y-4">
          <Loader size={48} className="animate-spin text-blue-400 mx-auto" />
          <p className="text-white/70">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center space-y-4 p-8">
          <p className="text-red-400 font-semibold">Failed to load analytics</p>
          <p className="text-white/60 text-sm">{error instanceof Error ? error.message : 'No data available'}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const stationPerformanceData = (data?.stationPerformance || [])
    .filter((s: any) => s?.name && s.name !== 'Other')
    .map((station: any) => ({
      name: station.name as string,
      type: (station.type as string) || (station.name === 'Salt FM' ? 'radio' : station.name.includes('VOD') ? 'ondemand' : 'tv'),
      views: Number(station.views || 0),
      time: Number(station.time || 0),
    }))
    .sort((a: any, b: any) => b.views - a.views);
  const totalStationViews = stationPerformanceData.reduce((acc: number, s: any) => acc + s.views, 0);
  const maxStationViews = Math.max(...stationPerformanceData.map((s: any) => s.views), 1);

  const sessionEndReasonsData = (data?.sessionEndReasonsDetailed || [])
    .map((reason: any) => ({
      raw: String(reason.reason || 'unknown'),
      name: String(reason.reason || 'unknown').replace(/_/g, ' '),
      value: Number(reason.count || 0),
    }))
    .sort((a: any, b: any) => b.value - a.value);
  const totalEndReasons = sessionEndReasonsData.reduce((acc: number, r: any) => acc + r.value, 0);

  // Convert UTC hours (0..23) to EAT (UTC+3) chronologically 00:00 -> 23:00
  // Keep Live TV and Salt FM Radio completely separate (never add unaligned peaks).
  const peakViewingHoursData = Array.from({ length: 24 }, (_, eatHour) => {
    const utcHour = (eatHour + 21) % 24;
    const hourData = (data?.peakViewingHours || []).find((h: any) => h.hour === utcHour);
    const tvAvg = hourData ? Number(hourData.tvAvg ?? hourData.views ?? 0) : 0;
    const tvPeak = hourData ? Number(hourData.tvPeak ?? tvAvg) : 0;
    const radioAvg = hourData ? Number(hourData.radioAvg ?? 0) : 0;
    const radioPeak = hourData ? Number(hourData.radioPeak ?? radioAvg) : 0;
    return {
      eatHour,
      name: `${eatHour.toString().padStart(2, '0')}:00`,
      tvAvg,
      tvPeak,
      radioAvg,
      radioPeak,
    };
  });

  const peakChartLines =
    peakMode === 'tv'
      ? [
          { dataKey: 'tvAvg', color: '#3b82f6', gradientId: 'tvAvgGradient', label: 'Live TV Avg' },
          { dataKey: 'tvPeak', color: '#f59e0b', gradientId: 'tvPeakGradient', label: 'Live TV Peak' },
        ]
      : peakMode === 'radio'
        ? [
            { dataKey: 'radioAvg', color: '#a855f7', gradientId: 'radioAvgGradient', label: 'Salt FM Avg' },
            { dataKey: 'radioPeak', color: '#ec4899', gradientId: 'radioPeakGradient', label: 'Salt FM Peak' },
          ]
        : [
            { dataKey: 'tvAvg', color: '#3b82f6', gradientId: 'cmpTvGradient', label: 'Live TV (Avg)' },
            { dataKey: 'radioAvg', color: '#a855f7', gradientId: 'cmpRadioGradient', label: 'Salt FM Radio (Avg)' },
          ];

  const peakChartTitle =
    peakMode === 'tv'
      ? 'Live TV — 24-Hour Curve (EAT)'
      : peakMode === 'radio'
        ? 'Salt FM Radio — 24-Hour Curve (EAT)'
        : 'Live TV vs Salt FM Radio — Avg Concurrent (EAT)';

  const top10PeakHours = [...peakViewingHoursData]
    .filter((h) =>
      peakMode === 'tv'
        ? h.tvAvg > 0 || h.tvPeak > 0
        : peakMode === 'radio'
          ? h.radioAvg > 0 || h.radioPeak > 0
          : h.tvAvg > 0 || h.radioAvg > 0
    )
    .sort((a, b) => {
      if (peakMode === 'tv') return b.tvAvg !== a.tvAvg ? b.tvAvg - a.tvAvg : b.tvPeak - a.tvPeak;
      if (peakMode === 'radio') return b.radioAvg !== a.radioAvg ? b.radioAvg - a.radioAvg : b.radioPeak - a.radioPeak;
      return Math.max(b.tvAvg, b.radioAvg) - Math.max(a.tvAvg, a.radioAvg);
    })
    .slice(0, 10);

  const maxTopHourVal = Math.max(
    ...top10PeakHours.map((h) =>
      peakMode === 'tv' ? h.tvAvg : peakMode === 'radio' ? h.radioAvg : Math.max(h.tvAvg, h.radioAvg)
    ),
    1
  );

  return (
    <div className="space-y-6 p-6">
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="frosted-glass border border-white/20 p-6 rounded-lg w-full max-w-5xl max-h-[88vh] overflow-y-auto relative custom-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>

            {modalContent === 'peak' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-10">
                  <div>
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                      <LineChartIcon size={20} className="text-amber-400" />
                      Peak Viewing Hours (EAT · UTC+3)
                    </h2>
                    <p className="text-xs text-white/50 mt-1">
                      Separate hourly audience patterns for Varnish Live TV and AzuraCast Salt FM Radio
                    </p>
                  </div>
                  <div className="flex bg-white/5 p-1 rounded-lg border border-white/10 self-start">
                    {[
                      { id: 'tv', label: 'Live TV', activeClass: 'bg-blue-500 text-white' },
                      { id: 'radio', label: 'Salt FM Radio', activeClass: 'bg-purple-500 text-white' },
                      { id: 'compare', label: 'Compare', activeClass: 'bg-white/20 text-white' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPeakMode(tab.id as 'tv' | 'radio' | 'compare')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                          peakMode === tab.id ? tab.activeClass : 'text-white/60 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 pt-2">
                  <div className="lg:col-span-3 rounded-lg border border-white/10 bg-white/5 p-4">
                    <SimpleLineChart
                      data={peakViewingHoursData}
                      title={peakChartTitle}
                      lines={peakChartLines}
                    />
                  </div>

                  <div className="lg:col-span-2 rounded-lg border border-white/10 bg-white/5 p-4 flex flex-col">
                    <h3 className="text-sm font-semibold text-white mb-3 flex items-center justify-between">
                      <span>
                        {peakMode === 'tv'
                          ? 'Top 10 Live TV Hours'
                          : peakMode === 'radio'
                            ? 'Top 10 Salt FM Hours'
                            : 'Top 10 Hours (TV vs Radio)'}
                      </span>
                      <span className="text-[11px] font-normal text-white/50">
                        {peakMode === 'compare' ? 'TV Avg · Radio Avg' : 'Avg · Peak'}
                      </span>
                    </h3>
                    {top10PeakHours.length > 0 ? (
                      <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1 custom-scrollbar">
                        {top10PeakHours.map((h, idx) => {
                          const primary =
                            peakMode === 'tv'
                              ? h.tvAvg
                              : peakMode === 'radio'
                                ? h.radioAvg
                                : Math.max(h.tvAvg, h.radioAvg);
                          const barClass =
                            peakMode === 'radio'
                              ? idx < 3
                                ? 'bg-purple-400'
                                : 'bg-purple-500/70'
                              : idx < 3
                                ? 'bg-blue-400'
                                : 'bg-blue-500/70';
                          return (
                            <div key={h.eatHour} className="space-y-1">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`w-5 text-right font-bold ${idx < 3 ? 'text-amber-400' : 'text-white/40'}`}>
                                    #{idx + 1}
                                  </span>
                                  <span className="font-semibold text-white">{h.name} EAT</span>
                                </div>
                                {peakMode === 'compare' ? (
                                  <div className="shrink-0 text-right space-x-2">
                                    <span className="font-semibold text-blue-300">TV {h.tvAvg.toLocaleString()}</span>
                                    <span className="text-white/30">·</span>
                                    <span className="font-semibold text-purple-300">Radio {h.radioAvg.toLocaleString()}</span>
                                  </div>
                                ) : (
                                  <div className="shrink-0 text-right">
                                    <span className={`font-semibold ${peakMode === 'radio' ? 'text-purple-300' : 'text-blue-300'}`}>
                                      {primary.toLocaleString()} avg
                                    </span>
                                    <span className="text-white/40 ml-1.5">
                                      ({(peakMode === 'tv' ? h.tvPeak : h.radioPeak).toLocaleString()} pk)
                                    </span>
                                  </div>
                                )}
                              </div>
                              {peakMode === 'compare' ? (
                                <div className="space-y-1">
                                  <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-blue-400"
                                      style={{ width: `${Math.min(100, (h.tvAvg / maxTopHourVal) * 100)}%` }}
                                    />
                                  </div>
                                  <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-purple-400"
                                      style={{ width: `${Math.min(100, (h.radioAvg / maxTopHourVal) * 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${barClass}`}
                                    style={{ width: `${Math.min(100, (primary / maxTopHourVal) * 100)}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-white/40">No hourly audience data in this date range.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {(modalContent === 'station' || modalContent === 'session') && (
              <div className="space-y-4">
                <div className="pr-8">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <BarChart3 size={20} className="text-orange-400" />
                    Station &amp; Session Performance
                  </h2>
                  <p className="text-xs text-white/50 mt-1">
                    Clean breakdown across Varnish Live TV, AzuraCast Radio, On-Demand VOD, and playback session endings
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div className="rounded-lg border border-white/10 bg-white/5 p-5 space-y-4">
                    <h3 className="text-base font-semibold text-white flex items-center gap-2">
                      <Tv size={16} className="text-blue-400" />
                      Station Performance (by Views / Sessions)
                    </h3>
                    {stationPerformanceData.length > 0 ? (
                      <div className="space-y-4">
                        {stationPerformanceData.map((st: any) => {
                          const share = totalStationViews > 0 ? ((st.views / totalStationViews) * 100).toFixed(1) : '0.0';
                          const barColor =
                            st.type === 'radio'
                              ? 'bg-purple-500'
                              : st.type === 'ondemand'
                                ? 'bg-pink-500'
                                : st.name === 'Salt TV Two'
                                  ? 'bg-cyan-400'
                                  : 'bg-blue-500';
                          return (
                            <div key={st.name} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="flex items-center gap-2 font-medium text-white truncate">
                                  {getContentTypeIcon(st.type)}
                                  {st.name}
                                </span>
                                <span className="shrink-0 font-semibold text-white">
                                  {st.views.toLocaleString()}{' '}
                                  <span className="text-xs font-normal text-white/50">({share}%)</span>
                                </span>
                              </div>
                              <div className="h-2.5 bg-white/5 rounded-full overflow-hidden border border-white/10">
                                <div
                                  className={`h-full ${barColor} rounded-full transition-all`}
                                  style={{ width: `${Math.min(100, (st.views / maxStationViews) * 100)}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-white/50">
                                <span>{st.type === 'radio' ? 'AzuraCast Radio' : st.type === 'ondemand' ? 'On-Demand VOD' : 'Varnish Live TV'}</span>
                                <span>{formatDurationShort(st.time)} {st.type === 'radio' ? 'listened' : 'watched'}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-white/40">No station performance data in this date range.</p>
                    )}
                  </div>

                  <div className="rounded-lg border border-white/10 bg-white/5 p-5 space-y-4">
                    <h3 className="text-base font-semibold text-white flex items-center gap-2">
                      <Activity size={16} className="text-purple-400" />
                      Session End Reasons
                    </h3>
                    {sessionEndReasonsData.length > 0 ? (
                      <div className="space-y-4">
                        {sessionEndReasonsData.map((r: any) => {
                          const pct = totalEndReasons > 0 ? ((r.value / totalEndReasons) * 100).toFixed(1) : '0.0';
                          const barColor =
                            r.raw === 'stream_ended'
                              ? 'bg-cyan-400'
                              : r.raw === 'program_changed'
                                ? 'bg-purple-400'
                                : r.raw === 'switched_content'
                                  ? 'bg-amber-400'
                                  : r.raw === 'completed'
                                    ? 'bg-emerald-400'
                                    : 'bg-blue-400';
                          return (
                            <div key={r.raw} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="font-medium text-white capitalize">{r.name}</span>
                                <span className="shrink-0 font-semibold text-white">
                                  {r.value.toLocaleString()}{' '}
                                  <span className="text-xs font-normal text-white/50">({pct}%)</span>
                                </span>
                              </div>
                              <div className="h-2.5 bg-white/5 rounded-full overflow-hidden border border-white/10">
                                <div
                                  className={`h-full ${barColor} rounded-full transition-all`}
                                  style={{ width: `${Math.min(100, Number(pct))}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-white/40">No session end data in this date range.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <AnalyticsNav />

      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-white">Analytics Overview</h1>
          <p className="text-white/60 flex items-center gap-2">
            <Activity size={16} />
            Real-time performance metrics from your users
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isFetching && (
            <div className="flex items-center gap-2 text-blue-400 text-sm animate-pulse">
              <RefreshCw size={14} className="animate-spin" />
              Updating...
            </div>
          )}
          <DateRangePicker
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            onChange={(s, e) => setDateRange({ startDate: s, endDate: e })}
          />
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          icon={Eye}
          label="Total Views"
          value={(data?.totalViews || 0).toLocaleString()}
          color="blue"
        />
        <StatCard
          icon={Users}
          label="Unique Users"
          value={data?.uniqueUsers || 0}
          color="purple"
        />
        <StatCard
          icon={Clock}
          label="Total Watch Time"
          value={formatTime(data?.totalWatchTimeSeconds || 0)}
          color="green"
        />
        <StatCard
          icon={LineChartIcon}
          label="Peak Hours"
          value="View"
          subtitle="Hourly user traffic"
          color="cyan"
          onClick={() => { setModalContent('peak'); setIsModalOpen(true); }}
        />
        <StatCard
          icon={BarChart3}
          label="More Charts"
          value="View"
          subtitle="Station & Session Data"
          color="orange"
          onClick={() => { 
            setModalContent('station'); 
            // In a real app you might show both or have separate triggers
            // For now, let's show station performance.
            setIsModalOpen(true); 
          }}
        />
      </div>

      <div className="frosted-glass p-6 border border-blue-500/30">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Tv size={24} className="text-blue-400" />
            <h2 className="text-lg font-semibold text-white">Top Content</h2>
          </div>
          
          <div className="flex bg-white/5 p-1 rounded-lg border border-white/10">
            {[
              { id: 'all', label: 'All', icon: BarChart3 },
              { id: 'tv', label: 'TV', icon: PlayCircle },
              { id: 'radio', label: 'Radio', icon: Radio },
              { id: 'ondemand', label: 'VOD', icon: Film },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <tab.icon size={14} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {(data?.topContent || [])
            .filter((content: ContentItem) => activeTab === 'all' || content.contentType?.toLowerCase() === activeTab)
            .slice(0, 10)
            .map((content: ContentItem, idx: number) => (
              <div key={idx} className="group">
                <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors border border-white/5 hover:border-white/10">
                  <div className="text-sm font-bold text-white/40 w-6">{idx + 1}</div>
                  
                  <div className="w-12 h-12 rounded-md overflow-hidden bg-white/5 flex-shrink-0 border border-white/10">
                    {content.thumbnailUrl ? (
                      <img 
                        src={content.thumbnailUrl} 
                        alt={content.contentName} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-40">
                        {getContentTypeIcon(content.contentType)}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {getContentTypeIcon(content.contentType)}
                      <p className="font-medium text-white truncate">{content.contentName}</p>
                      {content.station && content.station !== 'Other' && (
                        <span className="text-[10px] bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded border border-blue-500/30 font-medium">
                          {content.station}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-3 text-xs text-white/50">
                      <span className="flex items-center gap-1"><Eye size={12} /> {content.views.toLocaleString()} views</span>
                      <span>•</span>
                      <span className="flex items-center gap-1"><Clock size={12} /> {formatTime(content.totalWatchTime)} {getPlaybackLabel(content.contentType)}</span>
                    </div>
                  </div>
                  <div className="text-right hidden sm:block">
                    <div className="text-[10px] text-white/40 uppercase tracking-wider mb-1">Impact</div>
                    <div className="h-1.5 w-20 bg-white/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-500 rounded-full" 
                        style={{ width: `${Math.min(100, (content.views / (data?.totalViews || 1)) * 500)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          
          {(data?.topContent || []).filter((content: ContentItem) => activeTab === 'all' || content.contentType?.toLowerCase() === activeTab).length === 0 && (
            <div className="py-12 text-center">
              <p className="text-white/40 text-sm italic">No content found for this category</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
