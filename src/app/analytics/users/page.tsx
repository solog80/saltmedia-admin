'use client';

import React, { useState } from 'react';
import {
  Users,
  TrendingUp,
  Loader,
  Activity,
  PlayCircle,
  Radio,
  Film,
  Eye,
  RefreshCw,
  Clock,
} from 'lucide-react';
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

function todayRange() {
  const d = new Date().toISOString().split('T')[0];
  return { startDate: d, endDate: d };
}

export default function UsersAnalyticsPage() {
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

  const totalViews = Number(data?.totalViews || 0);
  const uniqueUsers = Number(data?.uniqueUsers || 0);
  const totalSessions = Number(data?.totalSessions || 0);
  const watchSessions = Number(data?.watchSessions || 0);
  const listenSessions = Number(data?.listenSessions || 0);
  const activeContentCount = (data?.topContent || []).length;

  const ctb = (data?.contentTypeBreakdown || []) as Array<{
    type: string;
    views: number;
    uniqueUsers: number;
    totalWatchTime: number;
  }>;
  const tvUsers = ctb.find((c) => c.type?.toLowerCase() === 'tv')?.uniqueUsers || 0;
  const radioUsers = ctb.find((c) => c.type?.toLowerCase() === 'radio')?.uniqueUsers || 0;
  const vodUsers = ctb.find((c) => c.type?.toLowerCase() === 'ondemand')?.uniqueUsers || 0;

  const avgViewsPerUser = uniqueUsers > 0 ? totalViews / uniqueUsers : 0;
  const avgSessionsPerUser = uniqueUsers > 0 ? totalSessions / uniqueUsers : 0;
  const retentionLabel =
    avgSessionsPerUser >= 3 ? 'strong' : avgSessionsPerUser >= 1.5 ? 'healthy' : 'steady';

  return (
    <div className="space-y-6 p-6">
      <AnalyticsNav />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-white">User Analytics</h1>
          <p className="text-white/60 flex items-center gap-2">
            <Users size={16} />
            Audience reach and engagement across Live TV, Radio, and On-Demand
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

      {/* User Metrics Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <div className="frosted-glass p-6 border border-blue-500/30">
          <p className="text-sm text-white/60 mb-2">Total Views</p>
          <p className="text-4xl font-bold text-blue-400">{totalViews.toLocaleString()}</p>
          <p className="text-xs text-white/40 mt-2">
            {dateRange.startDate === dateRange.endDate
              ? dateRange.startDate
              : `${dateRange.startDate} → ${dateRange.endDate}`}
          </p>
        </div>

        <div className="frosted-glass p-6 border border-purple-500/30">
          <p className="text-sm text-white/60 mb-2">Estimated Audience</p>
          <p className="text-4xl font-bold text-purple-400">{uniqueUsers.toLocaleString()}</p>
          <p className="text-xs text-white/40 mt-2">
            TV: {tvUsers.toLocaleString()} · Radio: {radioUsers.toLocaleString()}
            {vodUsers > 0 ? ` · VOD: ${vodUsers.toLocaleString()}` : ''}
          </p>
        </div>

        <div className="frosted-glass p-6 border border-green-500/30">
          <p className="text-sm text-white/60 mb-2">Total Sessions</p>
          <p className="text-4xl font-bold text-green-400">{totalSessions.toLocaleString()}</p>
          <p className="text-xs text-white/40 mt-2">
            Video: {watchSessions.toLocaleString()} · Radio: {listenSessions.toLocaleString()}
          </p>
        </div>

        <div className="frosted-glass p-6 border border-cyan-500/30">
          <p className="text-sm text-white/60 mb-2">Avg Session Duration</p>
          <p className="text-4xl font-bold text-cyan-400">
            {formatTime(data?.averageWatchTimeSeconds || 0)}
          </p>
          <p className="text-xs text-white/40 mt-2">
            Radio avg: {formatTime(data?.averageListeningTimeSeconds || 0)}
          </p>
        </div>
      </div>

      {/* User Engagement Summary */}
      <div className="frosted-glass p-6 border border-cyan-500/30">
        <div className="mb-6 flex items-center gap-3">
          <TrendingUp size={24} className="text-cyan-400" />
          <h2 className="text-lg font-semibold text-white">User Engagement Summary</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="bg-white/5 rounded-lg p-4 border border-cyan-500/20">
            <p className="text-sm text-white/60 mb-3">Average Views Per User</p>
            <p className="text-3xl font-bold text-cyan-400">{avgViewsPerUser.toFixed(1)}</p>
            <p className="text-xs text-white/40 mt-2">shows / episodes watched per viewer</p>
          </div>

          <div className="bg-white/5 rounded-lg p-4 border border-cyan-500/20">
            <p className="text-sm text-white/60 mb-3">Average Sessions Per User</p>
            <p className="text-3xl font-bold text-cyan-400">{avgSessionsPerUser.toFixed(1)}</p>
            <p className="text-xs text-white/40 mt-2">viewing &amp; listening sessions per viewer</p>
          </div>
        </div>
      </div>

      {/* Key Insights */}
      <div className="frosted-glass p-6 border border-pink-500/30">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
          <TrendingUp size={20} className="text-pink-400" />
          Key Insights
        </h3>
        <div className="space-y-3 text-sm text-white/70">
          <div className="flex items-start gap-3">
            <span className="text-pink-400 font-bold">•</span>
            <p>
              <span className="text-pink-400 font-medium">{uniqueUsers.toLocaleString()}</span> active
              viewers &amp; listeners reached across Live TV (Web + App), Salt FM, and On-Demand.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-pink-400 font-bold">•</span>
            <p>
              On average, each user logged{' '}
              <span className="text-pink-400 font-medium">{avgSessionsPerUser.toFixed(1)}</span>{' '}
              sessions, showing <span className="text-pink-400 font-medium">{retentionLabel}</span>{' '}
              repeat engagement.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-pink-400 font-bold">•</span>
            <p>
              <span className="text-pink-400 font-medium">{activeContentCount}</span> distinct shows
              and episodes received active viewership in this period.
            </p>
          </div>
        </div>
      </div>

      {/* Recent User Activity */}
      <div className="frosted-glass p-6 border border-pink-500/30">
        <div className="mb-6 flex items-center gap-3">
          <Activity size={24} className="text-pink-400" />
          <h2 className="text-lg font-semibold text-white">Recent Video Activity</h2>
          <div className="ml-auto flex items-center gap-1 text-xs text-pink-400">
            <div className="w-2 h-2 bg-pink-400 rounded-full animate-pulse" />
            Live
          </div>
        </div>
        <div className="space-y-2">
          {(data?.recentActivity || []).length > 0 ? (
            (data?.recentActivity || []).slice(0, 15).map((activity: any, idx: number) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors group"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {activity.thumbnailUrl ? (
                    <img
                      src={activity.thumbnailUrl}
                      alt=""
                      className="w-10 h-10 rounded object-cover flex-shrink-0 border border-white/10"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-white/5 flex items-center justify-center flex-shrink-0 border border-white/10">
                      {getContentTypeIcon(activity.contentType)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {getContentTypeIcon(activity.contentType)}
                      <p className="text-sm font-medium text-white truncate">
                        {activity.contentName}
                      </p>
                    </div>
                    <p className="text-xs text-white/40 flex items-center gap-2">
                      <span>{activity.userId}</span>
                      {activity.timestamp && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock size={10} /> {activity.timestamp} UTC
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="text-right ml-4 shrink-0">
                  <p className="text-sm font-semibold text-white">{formatTime(activity.watchTime)}</p>
                  <span
                    className={`inline-block text-xs px-2 py-0.5 rounded-full border ${getEndReasonColor(
                      activity.endReason
                    )} mt-1 capitalize`}
                  >
                    {(activity.endReason || 'active').replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-white/40 text-sm italic">
              No recent video sessions in this date range
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
