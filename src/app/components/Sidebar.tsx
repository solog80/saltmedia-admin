'use client'

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import Home01Icon from '@hugeicons/core-free-icons/dist/esm/Home01Icon';
import UserGroupIcon from '@hugeicons/core-free-icons/dist/esm/UserGroupIcon';
import Analytics01Icon from '@hugeicons/core-free-icons/dist/esm/Analytics01Icon';
import Video01Icon from '@hugeicons/core-free-icons/dist/esm/Video01Icon';
import { Calendar, Zap, DollarSign, Radio, BarChart3, FileText, Play, Image as ImageIcon, RadioTower, Bell, Newspaper, MessageSquare, PanelLeftClose, PanelLeftOpen, Tv, Mic, Link2, Mail, ClipboardCheck, Library, ChevronDown, ChevronRight, Megaphone, Scale, Wallet } from 'lucide-react';
import LogoutButton from './LogoutButton';
import { useAuth } from '@/context/AuthContext';
import { adminHasPageTag } from '@/lib/pageTags';

const Sidebar = ({ role, open, onClose }: { role?: string | null; open?: boolean; onClose?: () => void }) => {
  const { role: authRole, tags, isReporter: isActiveReporter, isPermanent } = useAuth();
  const effectiveRole = authRole || role || null;
  const showEarnings = isActiveReporter !== false && isPermanent !== true;
  const isAdmin = effectiveRole === 'admin';
  const isEditor = effectiveRole === 'editor';
  const isModerator = effectiveRole === 'moderator';
  const isReporter = effectiveRole === 'reporter';
  const isAccounts = effectiveRole === 'accounts';
  const isStaffNav = isAdmin || isEditor || isModerator;
  const canSee = (tag: string) => !isAdmin || adminHasPageTag(tags, tag);
  const storyDeskTags = ['pitches', 'stories', 'story-audit', 'library', 'reporters', 'payouts', 'appeals'];
  const canSeeStoryDesk =
    isEditor ||
    (isAdmin &&
      (storyDeskTags.some((tag) => canSee(tag)) || (showEarnings && canSee('earnings'))));
  const pathname = usePathname();

  const [collapsed, setCollapsed] = useState(false);
  const [storyOpen, setStoryOpen] = useState(true);
  const [promoOpen, setPromoOpen] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    if (saved === 'true') setCollapsed(true);
    const savedStory = localStorage.getItem('sidebar-story-open');
    if (savedStory !== null) setStoryOpen(savedStory === 'true');
    const savedPromo = localStorage.getItem('sidebar-promo-open');
    if (savedPromo !== null) setPromoOpen(savedPromo === 'true');
  }, []);

  const toggle = () => {
    setCollapsed((prev) => {
      localStorage.setItem('sidebar-collapsed', String(!prev));
      return !prev;
    });
  };

  const toggleStory = () => {
    setStoryOpen((prev) => {
      localStorage.setItem('sidebar-story-open', String(!prev));
      return !prev;
    });
  };

  const togglePromo = () => {
    setPromoOpen((prev) => {
      localStorage.setItem('sidebar-promo-open', String(!prev));
      return !prev;
    });
  };

  const expandForStory = () => {
    setCollapsed(false);
    localStorage.setItem('sidebar-collapsed', 'false');
    setStoryOpen(true);
    localStorage.setItem('sidebar-story-open', 'true');
  };

  const isStoryPath = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const storyActive = ['/stories', '/story-audit', '/pitches', '/earnings', '/library', '/reporters', '/payouts', '/appeals'].some(isStoryPath);

  const handleNavClick = () => {
    onClose?.();
  };

  const sidebarContent = (
    <div
      className="flex flex-col text-white h-screen border-r transition-all duration-200"
      style={{
        width: collapsed ? 68 : 256,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderColor: 'rgba(255, 255, 255, 0.2)',
        backdropFilter: 'blur(10px)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center h-16 border-b px-3"
        style={{ borderColor: 'rgba(255, 255, 255, 0.2)' }}
      >
        {!collapsed && (
          <div className="flex-1 flex justify-center">
            <img
              src="/SALT-MEDIA-Logo.png"
              alt="SaltMedia Admin"
              className="h-10 w-auto object-contain"
            />
          </div>
        )}
        <button
          onClick={toggle}
          className="p-1.5 rounded-md text-white/60 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto overflow-x-hidden">
        {isAccounts ? (
          <>
            <SidebarLink href="/payouts" collapsed={collapsed} tooltip="Payouts" onClick={handleNavClick}>
              <DollarSign size={20} />
              <span className={collapsed ? 'hidden' : ''}>Payouts</span>
            </SidebarLink>
          </>
        ) : isReporter ? (
          <>
            <SidebarLink href="/pitches" collapsed={collapsed} tooltip="Pitch (Story Idea)" onClick={handleNavClick}>
              <Megaphone size={20} />
              <span className={collapsed ? 'hidden' : ''}>Pitch (Story Idea)</span>
            </SidebarLink>
            <SidebarLink href="/stories" collapsed={collapsed} tooltip="My Stories" onClick={handleNavClick}>
              <Newspaper size={20} />
              <span className={collapsed ? 'hidden' : ''}>My Stories</span>
            </SidebarLink>
            {showEarnings && (
              <SidebarLink href="/earnings" collapsed={collapsed} tooltip="My Earnings" onClick={handleNavClick}>
                <Wallet size={20} />
                <span className={collapsed ? 'hidden' : ''}>My Earnings</span>
              </SidebarLink>
            )}
          </>
        ) : isStaffNav ? (
          <>
        {!isEditor && canSee('dashboard') && (
          <SidebarLink href="/home" collapsed={collapsed} tooltip="Dashboard" onClick={handleNavClick}>
            <HugeiconsIcon icon={Home01Icon} size={20} />
            <span className={collapsed ? 'hidden' : ''}>Dashboard</span>
          </SidebarLink>
        )}
        {!isEditor && !isModerator && canSee('user-management') && (
          <SidebarLink href="/user-management" collapsed={collapsed} tooltip="User Management" onClick={handleNavClick}>
            <HugeiconsIcon icon={UserGroupIcon} size={20} />
            <span className={collapsed ? 'hidden' : ''}>User Management</span>
          </SidebarLink>
        )}
        {!isEditor && !isModerator && canSee('email-accounts') && (
          <SidebarLink href="/email-accounts" collapsed={collapsed} tooltip="Email Accounts" onClick={handleNavClick}>
            <Mail size={20} />
            <span className={collapsed ? 'hidden' : ''}>Email Accounts</span>
          </SidebarLink>
        )}
        {canSee('news') && (
          <SidebarLink href="/news" collapsed={collapsed} tooltip="News" onClick={handleNavClick}>
            <Newspaper size={20} />
            <span className={collapsed ? 'hidden' : ''}>News</span>
          </SidebarLink>
        )}
        {canSeeStoryDesk && (
          collapsed ? (
            <button
              type="button"
              onClick={expandForStory}
              title="Story Desk"
              className={`flex w-full items-center justify-center rounded-md px-2 py-2 transition-colors ${
                storyActive ? 'bg-white/10 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <ClipboardCheck size={20} />
            </button>
          ) : (
            <div>
              <button
                type="button"
                onClick={toggleStory}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all ${
                  storyActive ? 'bg-white/10 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <ClipboardCheck size={20} />
                <span className="flex-1 text-left">Story Desk</span>
                {storyOpen ? (
                  <ChevronDown size={14} className="text-white/50" />
                ) : (
                  <ChevronRight size={14} className="text-white/50" />
                )}
              </button>
              {storyOpen && (
                <div className="mt-1 space-y-1">
                  {canSee('pitches') && (
                    <SidebarLink
                      href="/pitches"
                      collapsed={collapsed}
                      sub
                      tooltip="Pitch (Story Idea)"
                      active={isStoryPath('/pitches')}
                      onClick={handleNavClick}
                    >
                      <Megaphone size={14} />
                      <span>Pitch (Story Idea)</span>
                    </SidebarLink>
                  )}
                  {canSee('stories') && (
                    <SidebarLink
                      href="/stories"
                      collapsed={collapsed}
                      sub
                      tooltip="Stories"
                      active={isStoryPath('/stories')}
                      onClick={handleNavClick}
                    >
                      <Newspaper size={14} />
                      <span>Stories</span>
                    </SidebarLink>
                  )}
                  {showEarnings && canSee('earnings') && (
                    <SidebarLink
                      href="/earnings"
                      collapsed={collapsed}
                      sub
                      tooltip="My Earnings"
                      active={isStoryPath('/earnings')}
                      onClick={handleNavClick}
                    >
                      <Wallet size={14} />
                      <span>My Earnings</span>
                    </SidebarLink>
                  )}
                  {canSee('story-audit') && (
                    <SidebarLink
                      href="/story-audit"
                      collapsed={collapsed}
                      sub
                      tooltip="Review Queue"
                      active={isStoryPath('/story-audit')}
                      onClick={handleNavClick}
                    >
                      <ClipboardCheck size={14} />
                      <span>Review Queue</span>
                    </SidebarLink>
                  )}
                  {canSee('library') && (
                    <SidebarLink
                      href="/library"
                      collapsed={collapsed}
                      sub
                      tooltip="Library"
                      active={isStoryPath('/library')}
                      onClick={handleNavClick}
                    >
                      <Library size={14} />
                      <span>Library</span>
                    </SidebarLink>
                  )}
                  {isAdmin && canSee('reporters') && (
                    <SidebarLink
                      href="/reporters"
                      collapsed={collapsed}
                      sub
                      tooltip="Reporters"
                      active={isStoryPath('/reporters')}
                      onClick={handleNavClick}
                    >
                      <HugeiconsIcon icon={UserGroupIcon} size={14} />
                      <span>Reporters</span>
                    </SidebarLink>
                  )}
                  {isAdmin && canSee('payouts') && (
                    <SidebarLink
                      href="/payouts"
                      collapsed={collapsed}
                      sub
                      tooltip="Payouts"
                      active={isStoryPath('/payouts')}
                      onClick={handleNavClick}
                    >
                      <DollarSign size={14} />
                      <span>Payouts</span>
                    </SidebarLink>
                  )}
                  {isAdmin && canSee('appeals') && (
                    <SidebarLink
                      href="/appeals"
                      collapsed={collapsed}
                      sub
                      tooltip="Appeals"
                      active={isStoryPath('/appeals')}
                      onClick={handleNavClick}
                    >
                      <Scale size={14} />
                      <span>Appeals</span>
                    </SidebarLink>
                  )}
                </div>
              )}
            </div>
          )
        )}
        {(isEditor || isAdmin) && canSee('ssemunnyo') && (
          collapsed ? (
            <SidebarLink href="/ssemunnyo/tv" collapsed={collapsed} tooltip="SseMunnyo" onClick={handleNavClick}>
              <Mic size={20} />
              <span className="hidden">SseMunnyo</span>
            </SidebarLink>
          ) : (
            <div>
              <button
                type="button"
                onClick={togglePromo}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all ${
                  pathname.startsWith('/ssemunnyo') ? 'bg-white/10 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Mic size={20} />
                <span className="flex-1 text-left">SseMunnyo</span>
                {promoOpen ? (
                  <ChevronDown size={14} className="text-white/50" />
                ) : (
                  <ChevronRight size={14} className="text-white/50" />
                )}
              </button>
              {promoOpen && (
                <div className="mt-1 space-y-1">
                  <SidebarLink
                    href="/ssemunnyo/tv"
                    collapsed={collapsed}
                    sub
                    tooltip="SseMunnyo TV"
                    active={isStoryPath('/ssemunnyo/tv')}
                    onClick={handleNavClick}
                  >
                    <Tv size={14} />
                    <span>TV</span>
                  </SidebarLink>
                  <SidebarLink
                    href="/ssemunnyo/radio"
                    collapsed={collapsed}
                    sub
                    tooltip="SseMunnyo Radio"
                    active={isStoryPath('/ssemunnyo/radio')}
                    onClick={handleNavClick}
                  >
                    <Radio size={14} />
                    <span>Radio</span>
                  </SidebarLink>
                </div>
              )}
            </div>
          )
        )}
        {canSee('chat') && (
          <SidebarLink href="/chat" collapsed={collapsed} tooltip="Program Chat" onClick={handleNavClick}>
            <MessageSquare size={20} />
            <span className={collapsed ? 'hidden' : ''}>Program Chat</span>
          </SidebarLink>
        )}
        {!isEditor && canSee('ondemand') && (
          <SidebarLink href="/ondemand" collapsed={collapsed} tooltip="On-demand Videos" onClick={handleNavClick}>
            <HugeiconsIcon icon={Video01Icon} size={20} />
            <span className={collapsed ? 'hidden' : ''}>On-demand Videos</span>
          </SidebarLink>
        )}
        {!isEditor && !isModerator && (
          <>
            {canSee('radio') && (
              <SidebarLink href="/radio" collapsed={collapsed} tooltip="Radio" onClick={handleNavClick}>
                <Radio size={20} />
                <span className={collapsed ? 'hidden' : ''}>Radio</span>
              </SidebarLink>
            )}
            {canSee('radio') && (
              <SidebarLink href="/radio/reports" collapsed={collapsed} sub tooltip="Reports" onClick={handleNavClick}>
                <BarChart3 size={14} />
                <span className={collapsed ? 'hidden' : ''}>Reports</span>
              </SidebarLink>
            )}
            {canSee('radio-logs') && (
              <SidebarLink href="/radio/logs" collapsed={collapsed} sub tooltip="Traffic Logs" onClick={handleNavClick}>
                <FileText size={14} />
                <span className={collapsed ? 'hidden' : ''}>Logs</span>
              </SidebarLink>
            )}
            {canSee('tv') && (
              <SidebarLink href="/tv" collapsed={collapsed} tooltip="TV" onClick={handleNavClick}>
                <Tv size={20} />
                <span className={collapsed ? 'hidden' : ''}>TV</span>
              </SidebarLink>
            )}
            {canSee('tv-logs') && (
              <SidebarLink href="/tv/logs" collapsed={collapsed} sub tooltip="TV Traffic Logs" onClick={handleNavClick}>
                <FileText size={14} />
                <span className={collapsed ? 'hidden' : ''}>Logs</span>
              </SidebarLink>
            )}
            {canSee('epg') && (
              <SidebarLink href="/epg" collapsed={collapsed} tooltip="EPG" onClick={handleNavClick}>
                <Calendar size={20} />
                <span className={collapsed ? 'hidden' : ''}>EPG</span>
              </SidebarLink>
            )}
            {canSee('analytics') && (
              <SidebarLink href="/analytics" collapsed={collapsed} tooltip="Analytics" onClick={handleNavClick}>
                <HugeiconsIcon icon={Analytics01Icon} size={20} />
                <span className={collapsed ? 'hidden' : ''}>Analytics</span>
              </SidebarLink>
            )}
            {canSee('events') && (
              <SidebarLink href="/events" collapsed={collapsed} tooltip="Events" onClick={handleNavClick}>
                <Zap size={20} />
                <span className={collapsed ? 'hidden' : ''}>Events</span>
              </SidebarLink>
            )}
            {canSee('hero-banners') && (
              <SidebarLink href="/hero-banners" collapsed={collapsed} tooltip="Hero Banners" onClick={handleNavClick}>
                <ImageIcon size={20} />
                <span className={collapsed ? 'hidden' : ''}>Hero Banners</span>
              </SidebarLink>
            )}
            {canSee('monetization') && (
              <SidebarLink href="/monetization" collapsed={collapsed} tooltip="Monetization" onClick={handleNavClick}>
                <DollarSign size={20} />
                <span className={collapsed ? 'hidden' : ''}>Monetization</span>
              </SidebarLink>
            )}
            {canSee('broadcast') && (
              <SidebarLink href="/broadcast" collapsed={collapsed} tooltip="Broadcasts" onClick={handleNavClick}>
                <RadioTower size={20} />
                <span className={collapsed ? 'hidden' : ''}>Broadcasts</span>
              </SidebarLink>
            )}
            {canSee('broadcast') && (
              <SidebarLink href="/broadcast" collapsed={collapsed} sub tooltip="Live TV" onClick={handleNavClick}>
                <Tv size={14} />
                <span className={collapsed ? 'hidden' : ''}>Live TV</span>
              </SidebarLink>
            )}
            {canSee('broadcast') && (
              <SidebarLink href="/broadcast/radio" collapsed={collapsed} sub tooltip="Live Radio" onClick={handleNavClick}>
                <Mic size={14} />
                <span className={collapsed ? 'hidden' : ''}>Live Radio</span>
              </SidebarLink>
            )}
            {canSee('broadcast') && (
              <SidebarLink href="/broadcast/srt-links" collapsed={collapsed} sub tooltip="SRT Links" onClick={handleNavClick}>
                <Link2 size={14} />
                <span className={collapsed ? 'hidden' : ''}>SRT Links</span>
              </SidebarLink>
            )}
            {canSee('ads') && (
              <SidebarLink href="/ads" collapsed={collapsed} tooltip="Ads" onClick={handleNavClick}>
                <Play size={20} />
                <span className={collapsed ? 'hidden' : ''}>Ads</span>
              </SidebarLink>
            )}
            {canSee('notifications') && (
              <SidebarLink href="/notifications" collapsed={collapsed} tooltip="Notifications" onClick={handleNavClick}>
                <Bell size={20} />
                <span className={collapsed ? 'hidden' : ''}>Notifications</span>
              </SidebarLink>
            )}
          </>
        )}
          </>
        ) : (
          <div className="px-3 py-2 text-xs text-white/50">
            {effectiveRole ? "No Story Desk access for this account." : "Loading your workspace…"}
          </div>
        )}
      </nav>

      {/* Footer */}
      <div
        className="p-3 border-t"
        style={{ borderColor: 'rgba(255, 255, 255, 0.2)' }}
      >
        {collapsed ? (
          <div className="flex justify-center">
            <LogoutButton />
          </div>
        ) : (
          <LogoutButton />
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        {sidebarContent}
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={onClose}
          />
          <div className="absolute left-0 top-0 h-full">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

function SidebarLink({ href, collapsed, sub, tooltip, active, onClick, children }: {
  href: string;
  collapsed: boolean;
  sub?: boolean;
  tooltip?: string;
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  if (collapsed) {
    return (
      <Link
        href={href}
        onClick={onClick}
        className={`flex items-center justify-center gap-3 px-2 py-2 text-sm font-medium transition-all hover:bg-white/10 hover:text-white rounded-md ${
          active ? 'bg-white/10 text-white' : 'text-white/80'
        }`}
        title={tooltip || href}
      >
        {children}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-md text-sm font-medium transition-all hover:bg-white/10 hover:text-white ${
        sub ? 'py-1.5 pl-10' : 'px-3 py-2'
      } ${active ? 'bg-white/10 text-white' : sub ? 'text-white/60' : 'text-white/80'}`}
    >
      {children}
    </Link>
  );
}

export default Sidebar;
