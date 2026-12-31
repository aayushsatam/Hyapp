import React, { useState } from 'react';
import '../styles/mobile.css';
import { SettingsView } from '../pages/settings/SettingsView';
import { useApp } from '../store/AppContext';
import { useBackLayer } from '../hooks/useBackLayer';
import { MobileChatList } from './MobileChatList';
import { MobileChatWindow } from './MobileChatWindow';
import { MobileContactsView } from './MobileContactsView';
import { MobileContactView } from './MobileContactView';
import { MobileTopBar } from './MobileTopBar';
import { MobileNavigation, type MobileTab } from './MobileNavigation';

export const MobileHome: React.FC = () => {
  // The open chat comes from the app state, so New chat, New group and search open it too.
  const { selectConversation, activeConversationId: openConvId } = useApp();
  const [tab, setTab] = useState<MobileTab>('chats');
  const [showProfile, setShowProfile] = useState(false);

  // Android's back button walks out one screen at a time.
  useBackLayer(tab !== 'chats', () => setTab('chats'));
  useBackLayer(openConvId !== null, () => setOpenConvId(null));
  useBackLayer(showProfile, () => setShowProfile(false));

  const setOpenConvId = selectConversation;

  const handleOpenChat = (id: string) => {
    selectConversation(id);
    setShowProfile(false);
  };

  const topBar = (
    <div className="relative z-30 shrink-0 bg-[var(--cf-surface)]/80 backdrop-blur-md">
      <MobileTopBar />
    </div>
  );
  

  if (openConvId && showProfile) {
    return (
      <div className="cf-mobile-shell relative">
        {topBar}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col">
          <MobileContactView
            conversationId={openConvId}
            onBack={() => setShowProfile(false)}
            onLeaveDone={() => {
              setShowProfile(false);
              setOpenConvId(null);
            }}
          />
        </div>
      </div>
    );
  }

  if (openConvId) {
    return (
      <div className="cf-mobile-shell relative">
        {topBar}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col">
          <MobileChatWindow
            conversationId={openConvId}
            onBack={() => setOpenConvId(null)}
            onOpenProfile={() => setShowProfile(true)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="cf-mobile-shell relative">
      {topBar}
      <main key={tab} className="relative z-10 flex-1 min-h-0 overflow-hidden cf-view-switch">
        {(tab === 'chats' || tab === 'groups') && (
          <MobileChatList mode={tab} onOpenChat={handleOpenChat} />
        )}
        {tab === 'contacts' && <MobileContactsView onOpenChat={handleOpenChat} />}
        {tab === 'settings' && (
          <div className="h-full overflow-hidden">
            <SettingsView compact />
          </div>
        )}
      </main>
      <div className="absolute bottom-0 inset-x-0 z-20 px-4 pb-[max(env(safe-area-inset-bottom,0px),12px)] pointer-events-none">
        <div className="pointer-events-auto">
        <MobileNavigation activeTab={tab} onChangeTab={setTab} />
        </div>
      </div>
    </div>
  );
};
