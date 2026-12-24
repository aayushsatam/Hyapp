import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  LogOut,
  MessageCircle,
  Plus,
  Settings,
  Star,
  UserRound,
  Users,
} from 'lucide-react';
import { Avatar } from '../components/shared/Avatar';
import { BrandLogo } from '../components/shared/BrandLogo';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { useApp } from '../store/AppContext';
import type { NavSection } from '../types';
import { calculateUnreadTotals } from '../utils/chatLogic';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const DesktopSidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const {
    auth,
    activeSection,
    setActiveSection,
    conversations,
    messagesByConv,
    setShowNewChatModal,
    logout,
  } = useApp();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const unread = calculateUnreadTotals(conversations);
  const starredCount = Object.values(messagesByConv)
    .flat()
    .filter((m) => m.isStarred && !m.isDeleted).length;

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: 'chats', label: 'Chats', icon: MessageCircle, badge: unread.totalChats },
    { id: 'groups', label: 'Groups', icon: Users, badge: unread.totalGroups },
    { id: 'contacts', label: 'Contacts', icon: UserRound },
    { id: 'starred', label: 'Starred', icon: Star, badge: starredCount || undefined },
    { id: 'archived', label: 'Archived', icon: Archive, badge: unread.totalArchived || undefined },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      data-collapsed={collapsed}
      className={`relative flex flex-col h-full py-5 px-3 cf-glass-strong !border-y-0 !border-l-0 select-none z-20`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className={`cf-press block mb-6 ml-[7px] cf-fade-in overflow-hidden whitespace-nowrap text-left cursor-pointer transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? 'max-w-[38px]' : 'max-w-[196px]'
        }`}
      >
        <BrandLogo size="md" />
      </button>

      <button
        type="button"
        aria-label="New Chat"
        onClick={() => setShowNewChatModal(true)}
        className="cf-btn-shimmer w-full inline-flex items-center justify-start pl-4 pr-3 py-3 rounded-[16px] bg-gradient-to-br from-[#18C8E0] to-[#067A8F] text-white text-sm font-semibold shadow-[var(--cf-shadow-btn)] mb-6 overflow-hidden"
      >
        <span className="w-5 h-5 rounded-full bg-white/25 flex items-center justify-center shrink-0">
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
        <span
          className={`whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            collapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[100px] opacity-100 ml-2'
          }`}
        >
          New Chat
        </span>
      </button>

      <nav className="space-y-1 flex-1" aria-label="Primary navigation">
        {navItems.map((item, i) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              data-nav={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`cf-hover-lift group/n relative w-full flex items-center py-3 text-[15px] font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? 'justify-start pl-4 pr-0 rounded-[16px]' : 'justify-start pl-4 pr-3.5 rounded-[14px]'
              } ${
                active
                  ? collapsed
                    ? 'bg-gradient-to-br from-[#18C8E0] to-[#067A8F] text-white shadow-[0_10px_22px_-8px_rgba(5,98,116,0.75)]'
                    : 'bg-[var(--cf-lavender)] text-[var(--cf-primary)] font-semibold shadow-[0_4px_14px_-8px_rgba(11,169,196,0.35)]'
                  : 'text-[var(--cf-text-muted)] hover:bg-[var(--cf-surface-glass-soft)] hover:text-[var(--cf-text)]'
              }`}
              aria-current={active ? 'page' : undefined}
            >
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 transition-transform duration-200 ${
                    active && !collapsed ? 'text-[var(--cf-primary)] fill-[var(--cf-primary)]/15 scale-105' : ''
                  } ${active && collapsed ? 'fill-white/20' : ''}`}
                />
              <span
                style={{ transitionDelay: collapsed ? '0ms' : `0ms, ${140 + i * 40}ms, 0ms` }}
                className={`text-left truncate whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  collapsed ? 'max-w-0 opacity-0 ml-0 flex-none' : 'max-w-[140px] opacity-100 ml-3 flex-1'
                }`}
              >
                {item.label}
              </span>
              {Boolean(item.badge && item.badge > 0) && (
                <span
                  className={`cf-badge-pop rounded-full font-mono-num font-semibold flex items-center justify-center transition-all duration-300 ${
                    collapsed
                      ? 'absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] ring-2 ring-white bg-[var(--cf-primary)] text-white'
                      : `min-w-[20px] h-5 px-1.5 text-[11px] ${
                          active ? 'bg-[var(--cf-primary)] text-white' : 'bg-[var(--cf-lavender)] text-[var(--cf-primary)]'
                        }`
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {collapsed && (
                <span className="cf-dock-tip pointer-events-none absolute left-full ml-4 px-3 py-1.5 rounded-[10px] bg-[#04323B] text-white text-xs font-semibold whitespace-nowrap opacity-0 -translate-x-2 group-hover/n:opacity-100 group-hover/n:translate-x-0 transition-all duration-200 shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)] z-50">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Subtle frosted footer profile card */}
      {auth.user && (
        <div className="mt-4 flex items-center gap-0.5 p-1.5 rounded-[16px] cf-glass-soft overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveSection('settings')}
            className={`cf-hover-lift flex items-center min-w-0 flex-1 p-1 rounded-[12px] text-left hover:bg-[var(--cf-lavender)]/60 transition-colors ${
              collapsed ? '' : 'gap-2'
            }`}
          >
            <Avatar
              name={auth.user.name}
              style={auth.user.avatarStyle}
              src={auth.user.avatarUrl}
              size={34}
              rounded="xl"
              isOnline
              showStatus
              hoverZoom
            />
            <div
              className={`min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? 'max-w-0 opacity-0 flex-none' : 'max-w-[120px] opacity-100 flex-1'
              }`}
            >
              <p className="text-xs font-semibold text-[var(--cf-text)] truncate">{auth.user.name}</p>
              <p className="text-[11px] text-[var(--cf-text-muted)] truncate">
                {auth.user.department}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            title="Sign out"
            aria-label="Sign out"
            tabIndex={collapsed ? -1 : 0}
            className={`shrink-0 h-8 rounded-[10px] flex items-center justify-center text-[var(--cf-text-muted)] hover:text-[var(--cf-error)] hover:bg-[var(--cf-error)]/10 overflow-hidden transition-[width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? 'w-0 opacity-0' : 'w-8 opacity-100'
            }`}
          >
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}

      {createPortal(
      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of HyApp?"
        description="You will need your mobile number and access key to return to your workspace."
        confirmLabel="Sign out"
        destructive
        icon={LogOut}
        onConfirm={() => {
          setConfirmLogout(false);
          logout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
        ,
        document.body
      )}
    </aside>
  );
};
