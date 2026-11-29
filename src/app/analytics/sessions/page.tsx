'use client';

import React, { useState } from 'react';
import { Activity, PieChart, LogOut, Loader, RefreshCw, Star, Tv, Radio, Clock } from 'lucide-react';
import { AnalyticsNav } from '@/app/components/AnalyticsNav';
import { useAnalytics } from '@/lib/hooks/useAnalytics';
import DateRangePicker from '@/app/components/DateRangePicker';

const formatTime = (seconds: number) => {
  const total = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const formatReasonLabel = (reason: string) =>
  (reason || 'unknown').replace(/_/g, ' ');

const getEndReasonColor = (reason: string) => {
  switch (reason?.toLowerCase()) {
    case 'switched_content':
      return 'bg-blue-500/30 text-blue-200 border-blue-500/50';
    case 'app_closed':
      return 'bg-orange-500/30 text-orange-200 border-orange-500/50';
    case 'normal_end':
      return 'bg-green-500/30 text-green-200 border-green-500/50';
    case 'stream_ended':
      return 'bg-cyan-500/30 text-cyan-200 border-cyan-500/50';
    case 'program_changed':
      return 'bg-purple-500/30 text-purple-200 border-purple-500/50';
    case 'error':
      return 'bg-red-500/30 text-red-200 border-red-500/50';
    default:
      return 'bg-gray-500/30 text-gray-200 border-gray-500/50';
  }
};

const getEndReasonBarColor = (reason: string) => {
  switch (reason?.toLowerCase()) {
    case 'switched_content':
      return 'bg-blue-500';
    case 'app_closed':
      return 'bg-orange-500';
    case 'normal_end':
      return 'bg-green-500';
    case 'stream_ended':
      return 'bg-cyan-500';
    case 'program_changed':
      return 'bg-purple-500';
    case 'error':
      return 'bg-red-500';
    default:
      return 'bg-gray-400';
  }
};

function todayRange() {
  const d = new Date().toISOString().split('T')[0];
  return { startDate: d, endDate: d };
}

export default function SessionsAnalyticsPage() {
  const [dateRange, setDateRange] = useState(todayRange());
  const { data, isLoading, error, isFetching } = useAnalytics({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });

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
      <div className="space-y-6 p-6">
        <AnalyticsNav />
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
      </div>
    );
  }

  const endReasonsEntries = Object.entries(data?.sessionEndReasons || {})
    .map(([reason, count]) => [reason, Number(count) || 0] as [string, number])
    .sort((a, b) => b[1] - a[1]);
  const totalEndReasons = endReasonsEntries.reduce((sum, [, count]) => sum + count, 0);

  const detailedReasons = [...(data?.sessionEndReasonsDetailed || [])].sort(
    (a: { count: number }, b: { count: number }) => (b.count || 0) - (a.count || 0)
  );
  const totalDetailed = detailedReasons.reduce(
    (sum: number, r: { count: number }) => sum + (Number(r.count) || 0),
    0
  );

  const topReason = endReasonsEntries[0];
  const watchSessions = Number(data?.watchSessions || 0);
  const listenSessions = Number(data?.listenSessions || 0);
  const totalSessions = Number(data?.totalSessions || totalEndReasons || 0);

  return (
    <div className="space-y-6 p-6">
      <AnalyticsNav />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-white">Session Analytics</h1>
          <p className="text-white/60 flex items-center gap-2">
            <Activity size={16} />
            Session volume, retention quality, and how viewing sessions end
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

      {/* Session KPI Row */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <div className="frosted-glass p-5 border border-blue-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">Total Sessions</p>
              <p className="text-3xl font-bold text-white mt-1">{totalSessions.toLocaleString()}</p>
              <p className="text-xs text-white/40 mt-1">TV + VOD + Radio</p>
            </div>
            <Activity size={24} className="text-blue-400 opacity-60" />
          </div>
        </div>
        <div className="frosted-glass p-5 border border-cyan-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">Video Sessions</p>
              <p className="text-3xl font-bold text-cyan-400 mt-1">{watchSessions.toLocaleString()}</p>
              <p className="text-xs text-white/40 mt-1">Live TV + On-Demand</p>
            </div>
            <Tv size={24} className="text-cyan-400 opacity-60" />
          </div>
        </div>
        <div className="frosted-glass p-5 border border-purple-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">Radio Sessions</p>
              <p className="text-3xl font-bold text-purple-400 mt-1">{listenSessions.toLocaleString()}</p>
              <p className="text-xs text-white/40 mt-1">Salt FM listeners</p>
            </div>
            <Radio size={24} className="text-purple-400 opacity-60" />
          </div>
        </div>
        <div className="frosted-glass p-5 border border-green-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">Avg Watch Session</p>
              <p className="text-3xl font-bold text-green-400 mt-1">
                {formatTime(data?.averageWatchTimeSeconds || 0)}
              </p>
              <p className="text-xs text-white/40 mt-1">
                Radio avg: {formatTime(data?.averageListeningTimeSeconds || 0)}
              </p>
            </div>
            <Clock size={24} className="text-green-400 opacity-60" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Session End Reasons */}
        <div className="frosted-glass p-6 border border-purple-500/30">
          <div className="mb-6 flex items-center gap-3">
            <PieChart size={24} className="text-purple-400" />
            <h2 className="text-lg font-semibold text-white">Session End Reasons</h2>
          </div>

          {endReasonsEntries.length > 0 ? (
            <div className="grid gap-4 grid-cols-2">
              {endReasonsEntries.map(([reason, count]) => {
                const percentage = totalEndReasons > 0 ? Math.round((count / totalEndReasons) * 100) : 0;

                return (
                  <div
                    key={reason}
                    className="bg-white/5 rounded-lg p-4 border border-purple-500/20 hover:border-purple-500/50 transition-colors"
                  >
                    <p className="text-2xl font-bold text-purple-400 mb-2">{percentage}%</p>
                    <p className="text-xs text-white/60 mb-3 capitalize">{formatReasonLabel(reason)}</p>
                    <p className="text-xs text-white/40">{count.toLocaleString()} sessions</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-white/40 text-sm">
              No ended video sessions recorded in this date range yet.
            </div>
          )}
        </div>

        {/* Top Engaging Content (Audience Retention Rate) */}
        <div className="frosted-glass p-6 border border-yellow-500/30">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Star size={24} className="text-yellow-400" />
              <div>
                <h2 className="text-lg font-semibold text-white">Engagement Quality (Audience Retention)</h2>
                <p className="text-xs text-white/40">Average vs peak audience held across each broadcast</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {(data?.topCompletionRates || []).map((item: any, idx: number) => (
              <div key={idx} className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/10 rounded overflow-hidden flex-shrink-0 border border-white/10">
                  {item.thumbnailUrl ? (
                    <img src={item.thumbnailUrl} alt={item.contentName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-white/40 text-center p-1">
                      TV
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-1 min-w-0">
                  <div className="flex justify-between items-center gap-2">
                    <h4 className="text-sm font-medium text-white truncate">{item.contentName}</h4>
                    <span className="text-base font-bold text-yellow-400 shrink-0">{item.completionRate}%</span>
                  </div>
                  <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-yellow-600 to-yellow-400 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, Number(item.completionRate) || 0))}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-white/40">
                    <span>{item.station}</span>
                    <span>{(Number(item.sessionCount) || 0).toLocaleString()} views</span>
                  </div>
                </div>
              </div>
            ))}
            {(data?.topCompletionRates || []).length === 0 && (
              <div className="text-center py-8 text-white/40 text-sm">
                No retention data available yet for this range.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Session End Reasons Breakdown */}
      <div className="frosted-glass p-6 border border-blue-500/30">
        <div className="mb-6 flex items-center gap-3">
          <LogOut size={24} className="text-blue-400" />
          <h2 className="text-lg font-semibold text-white">Detailed End Reason Breakdown</h2>
        </div>

        <div className="space-y-3">
          {detailedReasons.length > 0 ? (
            detailedReasons.map((reason: { reason: string; count: number }, idx: number) => {
              const count = Number(reason.count) || 0;
              const pctNum = totalDetailed > 0 ? (count / totalDetailed) * 100 : 0;
              const percentage = pctNum.toFixed(1);

              return (
                <div key={idx} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium border capitalize ${getEndReasonColor(
                          reason.reason
                        )}`}
                      >
                        {formatReasonLabel(reason.reason)}
                      </span>
                      <span className="text-white/70">{count.toLocaleString()} sessions</span>
                    </div>
                    <span className="font-semibold text-white">{percentage}%</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${getEndReasonBarColor(reason.reason)}`}
                      style={{ width: `${Math.min(100, pctNum)}%` }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-8 text-white/40 text-sm">
              No detailed end reason data for this date range.
            </div>
          )}
        </div>
      </div>

      {/* Session Insights */}
      <div className="frosted-glass p-6 border border-green-500/30">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
          <Activity size={20} className="text-green-400" />
          Session Behavior Insights
        </h3>
        <div className="space-y-3 text-sm text-white/70">
          <div className="flex items-start gap-3">
            <span className="text-green-400 font-bold">•</span>
            <p>
              Most video sessions end due to{' '}
              <span className="text-green-400 font-medium capitalize">
                {topReason ? formatReasonLabel(topReason[0]) : 'N/A'}
              </span>
              {topReason ? ` (${topReason[1].toLocaleString()} sessions)` : ''}.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-green-400 font-bold">•</span>
            <p>
              Live TV edge streams ended cleanly for{' '}
              <span className="text-cyan-400 font-medium">
                {(Number(data?.sessionEndReasons?.stream_ended) || 0).toLocaleString()}
              </span>{' '}
              sessions, while mobile app closures account for{' '}
              <span className="text-orange-400 font-medium">
                {(Number(data?.sessionEndReasons?.app_closed) || 0).toLocaleString()}
              </span>{' '}
              sessions.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-green-400 font-bold">•</span>
            <p>
              Average video viewing session is{' '}
              <span className="text-green-400 font-medium">
                {formatTime(data?.averageWatchTimeSeconds || 0)}
              </span>{' '}
              and average radio listening session is{' '}
              <span className="text-purple-400 font-medium">
                {formatTime(data?.averageListeningTimeSeconds || 0)}
              </span>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
