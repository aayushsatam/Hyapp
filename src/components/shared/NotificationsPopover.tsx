import React from 'react';
import { Bell, CheckCheck, FileText, MessageSquare, UserPlus, Users } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatListTimestamp } from '../../utils/chatLogic';

interface NotificationsPopoverProps {
  onClose: () => void;
}

export const NotificationsPopover: React.FC<NotificationsPopoverProps> = ({ onClose }) => {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    selectConversation,
    setActiveSection,
  } = useApp();

  return (
    <div
      className="cf-scale-pop absolute right-0 top-12 z-40 w-80 max-w-[90vw] rounded-[22px] bg-white border border-white shadow-[0_20px_50px_-16px_rgba(5,60,72,0.45)] overflow-hidden"
      role="dialog"
      aria-label="Notifications"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--cf-border)]">
        <h3 className="font-display text-sm font-bold text-[var(--cf-text)]">Notifications</h3>
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--cf-primary)] hover:opacity-80"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          Mark all read
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto cf-scroll">
        {notifications.length === 0 ? (
          <div className="py-10 text-center px-4">
            <Bell className="w-6 h-6 text-[var(--cf-text-muted)] mx-auto mb-2" />
            <p className="text-xs text-[var(--cf-text-muted)]">You are all caught up.</p>
          </div>
        ) : (
          notifications.map((item) => {
            const Icon =
              item.type === 'file'
                ? FileText
                : item.type === 'group'
                ? Users
                : item.type === 'invite'
                ? UserPlus
                : MessageSquare;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  markNotificationRead(item.id);
                  if (item.conversationId) {
                    setActiveSection(item.type === 'group' ? 'groups' : 'chats');
                    selectConversation(item.conversationId);
                  }
                  onClose();
                }}
                className={`w-full flex items-start gap-3 px-4 py-3 text-left border-b border-[var(--cf-border)] last:border-b-0 transition-colors hover:bg-[var(--cf-bg)] ${
                  item.isRead ? '' : 'bg-[var(--cf-lavender)]/45'
                }`}
              >
                <span className="w-8 h-8 rounded-[11px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--cf-text)] truncate">
                      {item.title}
                    </p>
                    <span className="text-[10px] font-mono-num text-[var(--cf-text-muted)] shrink-0">
                      {formatListTimestamp(item.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--cf-text-muted)] line-clamp-2 mt-0.5">
                    {item.body}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
