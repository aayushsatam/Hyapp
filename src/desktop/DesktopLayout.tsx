import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import '../styles/desktop.css';
import { useApp } from '../store/AppContext';
import { SettingsView } from '../pages/settings/SettingsView';
import { DesktopChatList } from './DesktopChatList';
import { DesktopChatWindow } from './DesktopChatWindow';
import { DesktopContactPanel } from './DesktopContactPanel';
import { DesktopContactsView } from './DesktopContactsView';
import { DesktopHeader } from './DesktopHeader';
import { DesktopSidebar } from './DesktopSidebar';
import { DesktopStarredView } from './DesktopStarredView';

// Premium section switch: quick fade-out, then a soft rise + de-blur on enter.
const ease = [0.22, 1, 0.36, 1] as [number, number, number, number];
const dockVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.988 },
  show: {
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.38, ease },
  },
  leave: {
    opacity: 0, y: -4, scale: 0.996,
    transition: { duration: 0.14, ease: 'easeIn' as const },
  },
};

export const DesktopLayout: React.FC = () => {
  const { activeSection, activeConversationId } = useApp();
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('hydroneconnect.sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const toggleSidebar = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem('hydroneconnect.sidebar', c ? 'open' : 'collapsed');
      } catch {
        /* ignore */
      }
      return !c;
    });

  const showPanel = isPanelOpen && !!activeConversationId;

  const isChatMode =
    activeSection === 'chats' || activeSection === 'groups' || activeSection === 'archived';

  return (
    <div className={`cf-desktop-shell ${collapsed ? 'sb-collapsed' : ''}`}>
      <DesktopSidebar collapsed={collapsed} onToggle={toggleSidebar} />
      <div className="flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <DesktopHeader />
        <main className="flex-1 min-h-0 px-5 pb-5 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
          {isChatMode && (
            <motion.div
              key="chats"
              variants={dockVariants} initial="hidden" animate="show" exit="leave"
              className={`cf-desktop-workspace-grid ${
                showPanel ? 'has-panel-open' : 'panel-closed'
              }`}
            >
              <DesktopChatList mode={activeSection} />
              <DesktopChatWindow
                isPanelOpen={isPanelOpen}
                onTogglePanel={() => setIsPanelOpen((v) => !v)}
              />
              {showPanel && (
                <div className="hidden xl:block min-h-0 h-full cf-panel-in">
                  <DesktopContactPanel />
                </div>
              )}
            </motion.div>
          )}
          {activeSection === 'contacts' && (
            <motion.div key="contacts" variants={dockVariants} initial="hidden" animate="show" exit="leave" className="h-full">
              <DesktopContactsView />
            </motion.div>
          )}
          {activeSection === 'starred' && (
            <motion.div key="starred" variants={dockVariants} initial="hidden" animate="show" exit="leave" className="h-full">
              <DesktopStarredView />
            </motion.div>
          )}
          {activeSection === 'settings' && (
            <motion.div key="settings" variants={dockVariants} initial="hidden" animate="show" exit="leave" className="cf-desktop-card h-full overflow-hidden">
              <SettingsView />
            </motion.div>
          )}
          </AnimatePresence>

          {showPanel && isChatMode && (
            <div className="xl:hidden fixed inset-y-4 right-4 z-40 w-[300px] cf-panel-in">
              <DesktopContactPanel onClose={() => setIsPanelOpen(false)} />
            </div>
          )}

        </main>
      </div>
    </div>
  );
};
