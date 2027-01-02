export const ADMIN_ALL_TAG = 'all';

export interface AdminPageTagDef {
  key: string;
  label: string;
  pages: string[];
  landing: string;
}

export const ADMIN_PAGE_TAGS: AdminPageTagDef[] = [
  { key: 'dashboard', label: 'Dashboard', pages: ['/home'], landing: '/home' },
  { key: 'user-management', label: 'User Management', pages: ['/user-management'], landing: '/user-management' },
  { key: 'email-accounts', label: 'Email Accounts', pages: ['/email-accounts'], landing: '/email-accounts' },
  { key: 'news', label: 'News', pages: ['/news'], landing: '/news' },
  { key: 'pitches', label: 'Pitches', pages: ['/pitches'], landing: '/pitches' },
  { key: 'stories', label: 'Stories', pages: ['/stories'], landing: '/stories' },
  { key: 'earnings', label: 'Earnings', pages: ['/earnings'], landing: '/earnings' },
  { key: 'story-audit', label: 'Story Audit (Review Queue)', pages: ['/story-audit'], landing: '/story-audit' },
  { key: 'library', label: 'Library', pages: ['/library'], landing: '/library' },
  { key: 'ssemunnyo', label: 'SseMunnyo', pages: ['/ssemunnyo'], landing: '/ssemunnyo/tv' },
  { key: 'reporters', label: 'Reporters', pages: ['/reporters'], landing: '/reporters' },
  { key: 'payouts', label: 'Payouts', pages: ['/payouts'], landing: '/payouts' },
  { key: 'appeals', label: 'Appeals', pages: ['/appeals'], landing: '/appeals' },
  { key: 'chat', label: 'Program Chat', pages: ['/chat'], landing: '/chat' },
  { key: 'ondemand', label: 'On-demand Videos', pages: ['/ondemand'], landing: '/ondemand' },
  { key: 'radio', label: 'Radio', pages: ['/radio'], landing: '/radio' },
  { key: 'radio-logs', label: 'Radio Logs', pages: ['/radio/logs'], landing: '/radio/logs' },
  { key: 'tv', label: 'TV', pages: ['/tv'], landing: '/tv' },
  { key: 'tv-logs', label: 'TV Logs', pages: ['/tv/logs'], landing: '/tv/logs' },
  { key: 'epg', label: 'EPG', pages: ['/epg'], landing: '/epg' },
  { key: 'analytics', label: 'Analytics', pages: ['/analytics'], landing: '/analytics' },
  { key: 'events', label: 'Events', pages: ['/events'], landing: '/events' },
  { key: 'hero-banners', label: 'Hero Banners', pages: ['/hero-banners'], landing: '/hero-banners' },
  { key: 'monetization', label: 'Monetization', pages: ['/monetization'], landing: '/monetization' },
  { key: 'broadcast', label: 'Broadcasts', pages: ['/broadcast'], landing: '/broadcast' },
  { key: 'ads', label: 'Ads', pages: ['/ads'], landing: '/ads' },
  { key: 'notifications', label: 'Notifications', pages: ['/notifications'], landing: '/notifications' },
];

interface ApiAccessRule {
  prefix: string;
  tags: string[];
}

const API_ACCESS_RULES: ApiAccessRule[] = [
  { prefix: '/api/users', tags: ['user-management', 'reporters', 'notifications'] },
  { prefix: '/api/email-accounts', tags: ['email-accounts'] },
  { prefix: '/api/joomla', tags: ['news', 'reporters'] },
  { prefix: '/api/news', tags: ['news'] },
  { prefix: '/api/media', tags: ['news', 'stories', 'pitches'] },
  { prefix: '/api/pitches', tags: ['pitches', 'stories'] },
  { prefix: '/api/stories', tags: ['stories', 'pitches', 'story-audit', 'library', 'reporters', 'earnings'] },
  { prefix: '/api/story-audit', tags: ['story-audit'] },
  { prefix: '/api/library', tags: ['library'] },
  { prefix: '/api/ssemunnyo', tags: ['ssemunnyo', 'stories'] },
  { prefix: '/api/reporters', tags: ['reporters', 'stories', 'pitches'] },
  { prefix: '/api/payouts', tags: ['payouts', 'reporters'] },
  { prefix: '/api/appeals', tags: ['appeals'] },
  { prefix: '/api/earnings', tags: ['earnings'] },
  { prefix: '/api/chat', tags: ['chat'] },
  { prefix: '/api/ondemand', tags: ['ondemand', 'notifications'] },
  { prefix: '/api/bunny', tags: ['ondemand', 'ads'] },
  { prefix: '/api/sfx', tags: ['ondemand'] },
  { prefix: '/api/broadcasts', tags: ['broadcast'] },
  { prefix: '/api/broadcast_settings', tags: ['broadcast'] },
  { prefix: '/api/broadcast_preview', tags: ['broadcast'] },
  { prefix: '/api/bonding', tags: ['broadcast'] },
  { prefix: '/api/srt-links', tags: ['broadcast'] },
  { prefix: '/api/hls', tags: ['broadcast'] },
  { prefix: '/api/whep', tags: ['broadcast'] },
  { prefix: '/api/radio-traffic', tags: ['radio-logs'] },
  { prefix: '/api/radio-show-listeners', tags: ['radio', 'analytics'] },
  { prefix: '/api/radio-show-snapshots', tags: ['radio', 'analytics'] },
  { prefix: '/api/radio-shows', tags: ['radio'] },
  { prefix: '/api/radio-country', tags: ['radio'] },
  { prefix: '/api/radio-history', tags: ['radio'] },
  { prefix: '/api/radio-reports', tags: ['radio'] },
  { prefix: '/api/radio', tags: ['broadcast', 'radio'] },
  { prefix: '/api/tv-traffic', tags: ['tv-logs'] },
  { prefix: '/api/epg', tags: ['epg', 'notifications', 'analytics'] },
  { prefix: '/api/events', tags: ['events', 'epg', 'notifications'] },
  { prefix: '/api/analytics', tags: ['analytics'] },
  { prefix: '/api/firebase-analytics', tags: ['analytics'] },
  { prefix: '/api/live-tv-stats', tags: ['analytics', 'tv'] },
  { prefix: '/api/hero-banners', tags: ['hero-banners'] },
  { prefix: '/api/payments', tags: ['monetization'] },
  { prefix: '/api/ads', tags: ['ads'] },
  { prefix: '/api/notifications', tags: ['notifications'] },
];

const ALWAYS_ALLOWED_API_PREFIXES = ['/api/session', '/api/login', '/api/logout'];

const SORTED_PAGE_TAGS = [...ADMIN_PAGE_TAGS].sort(
  (a, b) => Math.max(...b.pages.map((p) => p.length)) - Math.max(...a.pages.map((p) => p.length)),
);

const SORTED_API_RULES = [...API_ACCESS_RULES].sort((a, b) => b.prefix.length - a.prefix.length);

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Legacy admins with no tags claim (undefined) or an empty list keep full
 * access so existing sessions are not locked out. `all` also grants everything.
 */
export function adminHasFullAccess(tags?: string[] | null): boolean {
  if (!Array.isArray(tags)) return true;
  if (tags.length === 0) return true;
  return tags.includes(ADMIN_ALL_TAG);
}

export function adminHasPageTag(tags: string[] | null | undefined, tag: string): boolean {
  if (adminHasFullAccess(tags)) return true;
  return (tags as string[]).includes(tag);
}

export function adminPageTagForPath(pathname: string): string | null {
  for (const def of SORTED_PAGE_TAGS) {
    if (def.pages.some((page) => matchesPrefix(pathname, page))) {
      return def.key;
    }
  }
  return null;
}

export function adminCanAccessPage(tags: string[] | null | undefined, pathname: string): boolean {
  if (adminHasFullAccess(tags)) return true;
  const tag = adminPageTagForPath(pathname);
  return !!tag && (tags as string[]).includes(tag);
}

export function adminCanAccessApi(tags: string[] | null | undefined, pathname: string): boolean {
  if (adminHasFullAccess(tags)) return true;
  if (ALWAYS_ALLOWED_API_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return true;
  }
  for (const rule of SORTED_API_RULES) {
    if (matchesPrefix(pathname, rule.prefix)) {
      if (rule.tags.some((tag) => (tags as string[]).includes(tag))) return true;
    }
  }
  return false;
}

export function firstAdminLanding(tags?: string[] | null): string {
  if (adminHasFullAccess(tags)) return '/home';
  const list = tags as string[];
  const ordered: [string, string][] = [
    ['dashboard', '/home'],
    ['user-management', '/user-management'],
    ['email-accounts', '/email-accounts'],
    ['news', '/news'],
    ['pitches', '/pitches'],
    ['stories', '/stories'],
    ['earnings', '/earnings'],
    ['story-audit', '/story-audit'],
    ['library', '/library'],
    ['ssemunnyo', '/ssemunnyo/tv'],
    ['reporters', '/reporters'],
    ['payouts', '/payouts'],
    ['appeals', '/appeals'],
    ['chat', '/chat'],
    ['ondemand', '/ondemand'],
    ['radio', '/radio'],
    ['radio-logs', '/radio/logs'],
    ['tv', '/tv'],
    ['tv-logs', '/tv/logs'],
    ['epg', '/epg'],
    ['analytics', '/analytics'],
    ['events', '/events'],
    ['hero-banners', '/hero-banners'],
    ['monetization', '/monetization'],
    ['broadcast', '/broadcast'],
    ['ads', '/ads'],
    ['notifications', '/notifications'],
  ];
  for (const [tag, path] of ordered) {
    if (list.includes(tag)) return path;
  }
  return '/home';
}
