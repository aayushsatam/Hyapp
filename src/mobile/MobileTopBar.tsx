import React, { useState } from 'react';
import { Bell, Search } from 'lucide-react';
import { BrandLogo } from '../components/shared/BrandLogo';
import { NotificationsPopover } from '../components/shared/NotificationsPopover';
import { useApp } from '../store/AppContext';

/** App bar that stays put on every mobile section (Chats, Groups, Contacts, Settings). */
export const MobileTopBar: React.FC = () => {
  const { notifications, setShowGlobalSearch } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);
  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <header className="cf-mobile-header relative z-30 flex items-center justify-between px-4 shrink-0">
      <BrandLogo size="sm" />
      <div className="flex items-center gap-1 relative">
        <button
          type="button"
          onClick={() => setShowGlobalSearch(true)}
          className="cf-press min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--cf-text)]"
          aria-label="Global search"
        >
          <Search className="w-[19px] h-[19px]" />
        </button>
        <button
          data-popup-toggle
          type="button"
          onClick={() => setNotifOpen((o) => !o)}
          className="cf-press relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--cf-text)]"
          aria-label="Notifications"
        >
          <Bell className="w-[19px] h-[19px]" />
          {unread > 0 && (
            <span className="cf-badge-pop absolute top-2 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--cf-error)] text-white text-[9px] font-mono-num font-bold flex items-center justify-center">
              {unread}
            </span>
          )}
        </button>
        {notifOpen && <NotificationsPopover onClose={() => setNotifOpen(false)} />}
      </div>
    </header>
  );
};
