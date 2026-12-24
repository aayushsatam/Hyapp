import React, { useState } from 'react';
import { Bell, Search } from 'lucide-react';
import { Avatar } from '../components/shared/Avatar';
import { NotificationsPopover } from '../components/shared/NotificationsPopover';
import { useApp } from '../store/AppContext';

export const DesktopHeader: React.FC = () => {
  const { auth, notifications, setShowGlobalSearch, setActiveSection } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <header className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 shrink-0 relative z-20">
      <button
        type="button"
        onClick={() => setShowGlobalSearch(true)}
        className="cf-glass cf-hover-lift flex-1 max-w-lg flex items-center gap-2.5 px-4 py-2.5 rounded-full text-sm text-[var(--cf-text-muted)] hover:border-[var(--cf-primary)]/35 text-left"
        aria-label="Search messages, people, groups"
      >
        <Search className="w-4 h-4 shrink-0 text-[var(--cf-primary)]/80" />
        <span className="truncate">Search</span>
      </button>

      <div className="flex items-center gap-3 shrink-0">
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="cf-glass cf-press relative w-10 h-10 rounded-[14px] flex items-center justify-center text-[var(--cf-text)] hover:bg-[var(--cf-lavender)]/70"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="cf-badge-pop absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--cf-error)] text-white text-[10px] font-mono-num font-bold flex items-center justify-center ring-2 ring-[var(--cf-bg)]">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && <NotificationsPopover onClose={() => setNotifOpen(false)} />}
        </div>

        {auth.user && (
          <button
            type="button"
            onClick={() => setActiveSection('settings')}
            className="rounded-full focus-visible:outline-2 focus-visible:outline-[var(--cf-primary)]"
            aria-label="Open profile settings"
          >
            <Avatar
              name={auth.user.name}
              style={auth.user.avatarStyle}
              src={auth.user.avatarUrl}
              size={42}
              rounded="full"
              isOnline
              showStatus
              hoverZoom
            />
          </button>
        )}
      </div>
    </header>
  );
};
