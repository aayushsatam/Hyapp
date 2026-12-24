import React from 'react';
import { motion } from 'motion/react';
import { MessageCircle, Settings, UserRound, Users } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { calculateUnreadTotals } from '../utils/chatLogic';

export type MobileTab = 'chats' | 'groups' | 'contacts' | 'settings';

interface MobileNavigationProps {
  activeTab: MobileTab;
  onChangeTab: (tab: MobileTab) => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({ activeTab, onChangeTab }) => {
  const { conversations } = useApp();
  const unread = calculateUnreadTotals(conversations);

  const tabs: Array<{
    id: MobileTab;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: 'chats', label: 'Chats', icon: MessageCircle, badge: unread.totalChats },
    { id: 'groups', label: 'Groups', icon: Users, badge: unread.totalGroups },
    { id: 'contacts', label: 'Contacts', icon: UserRound },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <nav
      className="cf-mobile-bottom-nav grid grid-cols-4 shrink-0"
      aria-label="Mobile navigation"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`cf-press relative flex flex-col items-center justify-center min-h-[52px] gap-0.5 rounded-[24px] ${
              active ? 'text-white' : 'text-[#0B3D48]'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            {active && (
              <motion.span
                layoutId="mobile-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-x-1 inset-y-0 rounded-[24px] bg-gradient-to-br from-[#0A8FA8] to-[#056274] shadow-[0_8px_18px_-6px_rgba(5,98,116,0.75),inset_0_1px_0_rgba(255,255,255,0.35)]"
              />
            )}
            <span className="relative h-7 w-14 flex items-center justify-center">
              <Icon className="w-[23px] h-[23px]" strokeWidth={active ? 2.4 : 2} />
              {Boolean(tab.badge && tab.badge > 0) && (
                <span className="cf-badge-pop absolute -top-1 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--cf-primary)] text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
            </span>
            <span className="relative text-[12px] font-semibold leading-none">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
