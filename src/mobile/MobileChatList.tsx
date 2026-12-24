import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  BellOff,
  MessageSquare,
  Pin,
  Plus,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Avatar } from '../components/shared/Avatar';
import JellyRadio from '../components/shared/JellyRadio';
import { EmptyState } from '../components/shared/EmptyState';
import AnimatedList from '../components/shared/AnimatedList';
import SwipeRow from '../components/shared/SwipeRow';
import { useApp } from '../store/AppContext';
import type { ChatFilter } from '../types';
import { filterConversations, formatListTimestamp } from '../utils/chatLogic';

interface MobileChatListProps {
  mode: 'chats' | 'groups';
  onOpenChat: (id: string) => void;
}

export const MobileChatList: React.FC<MobileChatListProps> = ({ mode, onOpenChat }) => {
  const {
    conversations,
    messagesByConv,
    getEmployeeById,
    typingConversationIds,
    setShowNewChatModal,
    setShowNewGroupModal,
    togglePinConversation,
    toggleArchiveConversation,
  } = useApp();
  const downX = useRef(0);

  const [fabOpen, setFabOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ChatFilter | 'archived'>('all');

  const archivedCount = conversations.filter((c) => c.isArchived).length;

  const lastMessageMap = useMemo(() => {
    const out: Record<string, { text: string; time: string }> = {};
    for (const c of conversations) {
      const list = messagesByConv[c.id] ?? [];
      const last = list[list.length - 1];
      if (!last) {
        out[c.id] = { text: 'No messages yet', time: '' };
      } else if (last.systemEvent) {
        out[c.id] = { text: last.systemEvent, time: formatListTimestamp(last.timestamp) };
      } else if (last.isDeleted) {
        out[c.id] = { text: 'Message deleted', time: formatListTimestamp(last.timestamp) };
      } else {
        const sender =
          c.type === 'group' && last.senderId !== 'me'
            ? `${getEmployeeById(last.senderId)?.name.split(' ')[0] ?? 'Member'}: `
            : '';
        const text =
          last.text || (last.attachments.length > 0 ? `Shared ${last.attachments[0].name}` : '');
        out[c.id] = { text: `${sender}${text}`, time: formatListTimestamp(last.timestamp) };
      }
    }
    return out;
  }, [conversations, getEmployeeById, messagesByConv]);

  const previewTextOnly = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [k, v] of Object.entries(lastMessageMap)) m[k] = v.text;
    return m;
  }, [lastMessageMap]);

  const items = useMemo(
    () =>
      filterConversations(conversations, {
        query,
        filter: filter === 'archived' ? 'all' : filter,
        archivedOnly: filter === 'archived',
        groupsOnly: mode === 'groups',
        lastMessageTextById: previewTextOnly,
      }),
    [conversations, filter, mode, previewTextOnly, query]
  );

  return (
    <div className="flex flex-col h-full min-h-0 relative">
      {/* Search & filter strip */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--cf-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'groups' ? 'Search groups...' : 'Search chats...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white shadow-[0_6px_16px_-10px_rgba(3,60,75,0.5)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/25"
          />
        </div>
      </div>
      <div className="px-3 pt-1 pb-2 border-b border-[var(--cf-border)] shrink-0 overflow-hidden">
        <JellyRadio
          className="jelly-radio--fill"
          ariaLabel="Filter chats"
          value={filter}
          onChange={(v) => setFilter(v as ChatFilter | 'archived')}
          items={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread' },
            { value: 'pinned', label: 'Pinned' },
            ...(mode === 'chats'
              ? [
                  {
                    value: 'archived',
                    label: (
                      <>
                        <Archive className="w-3 h-3" />
                        {archivedCount}
                      </>
                    ),
                  },
                ]
              : []),
          ]}
          size="md"
          gap={6}
          radius={18}
          swell={0.1}
          barge={3}
          shrink={0.03}
          chipColor="#FFFFFF"
          textColor="#0A2E38"
          activeColor="linear-gradient(135deg, #07869C 0%, #0AA3BE 60%, #18C8E0 100%)"
          activeTextColor="#ffffff"
        />
      </div>

      {/* Scrollable rows */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {items.length === 0 ? (
<div className="mx-4 mt-6 rounded-[24px] bg-white shadow-[0_12px_28px_-12px_rgba(3,60,75,0.55)]">
          <EmptyState
            icon={mode === 'groups' ? Users : MessageSquare}
            title="No conversations here"
            description="Tap the button below to start a new conversation or group."
            actionLabel={mode === 'groups' ? 'New Group' : 'New Chat'}
            onAction={() =>
              mode === 'groups' ? setShowNewGroupModal(true) : setShowNewChatModal(true)
            }
          />
</div>
        ) : (
          <AnimatedList
            key={`${mode}-${filter}`}
            className="cf-chat-anim"
            frame={false}
            theme="light"
            accentColor="#0BA9C4"
            width="100%"
            maxHeight="100%"
            gap={6}
            radius={18}
            stagger={0.035}
            fadeSize={28}
            selectOnHover={false}
            enableArrowNavigation={false}
            displayScrollbar={false}
            animation="pop"
            items={items.map((c) => ({ id: c.id, title: c.name }))}
            renderItem={(_, idx) => {
            const conv = items[idx];
            if (!conv) return null;
            const peerId = conv.participantIds.find((id) => id !== 'me');
            const peer = conv.type === 'direct' && peerId ? getEmployeeById(peerId) : undefined;
            const isTyping = typingConversationIds.includes(conv.id);
            const meta = lastMessageMap[conv.id];

            return (
              <div
                onPointerDown={(e) => {
                  downX.current = e.clientX;
                }}
                onClick={(e) => {
                  if (Math.abs(e.clientX - downX.current) > 6) return;
                  if ((e.target as HTMLElement).closest('.swipe-row__rail')) return;
                  onOpenChat(conv.id);
                }}
                className="w-full"
              >
              <SwipeRow
                label={conv.name}
                height={72}
                radius={18}
                actionWidth={76}
                rowColor="var(--cf-slot)"
                textColor="var(--cf-text)"
                actionColor="#067A8F"
                drawerColor="#0BA9C4"
                style={{ marginBottom: 0 }}
                actions={[
                  {
                    id: 'archive',
                    label: conv.isArchived ? 'Unarchive' : 'Archive',
                    icon: <Archive className="w-5 h-5" />,
                  },
                  {
                    id: 'pin',
                    label: conv.isPinned ? 'Unpin' : 'Pin',
                    icon: <Pin className="w-5 h-5" />,
                    onSelect: () => togglePinConversation(conv.id),
                  },
                ]}
                onCommit={() => toggleArchiveConversation(conv.id)}
              >
              <div className="w-full flex items-center gap-3.5 text-left">
                <Avatar
                  name={conv.name}
                  style={conv.avatarStyle}
                  color={conv.avatarColor}
                  src={conv.avatarUrl}
                  size={50}
                  rounded="full"
                  isOnline={peer?.isOnline}
                  showStatus={conv.type === 'direct'}
                  hoverZoom
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold text-[var(--cf-text)] truncate">
                      {conv.name}
                    </span>
                    <span
                      className={`text-[11px] font-mono-num shrink-0 ${
                        conv.unreadCount > 0
                          ? 'text-[var(--cf-primary)] font-semibold'
                          : 'text-[var(--cf-text-muted)]'
                      }`}
                    >
                      {meta?.time}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p
                      className={`text-[13px] truncate ${
                        isTyping
                          ? 'text-[var(--cf-primary)] font-medium'
                          : 'text-[var(--cf-text-muted)]'
                      }`}
                    >
                      {isTyping ? 'Typing...' : meta?.text}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {conv.isPinned && (
                        <Pin className="w-3.5 h-3.5 text-[var(--cf-primary)] rotate-45" />
                      )}
                      {conv.isMuted && (
                        <BellOff className="w-3.5 h-3.5 text-[var(--cf-text-muted)]" />
                      )}
                      {conv.unreadCount > 0 && (
                        <span className="cf-badge-pop min-w-[20px] h-[20px] px-1.5 rounded-full bg-[var(--cf-primary)] text-white text-[11px] font-mono-num font-bold flex items-center justify-center">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              </SwipeRow>
              </div>
            );
          }}
          />
        )}
      </div>

      {/* Floating action button with a New chat / New group menu */}
      <AnimatePresence>
        {fabOpen && (
          <>
            <motion.div
              key="scrim"
              className="absolute inset-0 z-30 bg-[#04323c]/20 backdrop-blur-[2px]"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setFabOpen(false)}
            />
            <motion.div
              key="menu"
              className="absolute right-4 bottom-[162px] z-40 w-[210px] p-2 rounded-[22px] bg-white/95 border border-white shadow-[0_22px_50px_-14px_rgba(5,70,85,0.5)] origin-bottom-right"
              initial={{ opacity: 0, scale: 0.85, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            >
              {[
                { label: 'New chat', sub: 'Message a colleague', icon: MessageSquare, run: () => setShowNewChatModal(true) },
                { label: 'New group', sub: 'Start a team space', icon: UserPlus, run: () => setShowNewGroupModal(true) },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => {
                    setFabOpen(false);
                    o.run();
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-[16px] text-left active:bg-[var(--cf-lavender)] hover:bg-[var(--cf-lavender)] transition-colors"
                >
                  <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#18C8E0] to-[#067A8F] text-white flex items-center justify-center shrink-0">
                    <o.icon className="w-[18px] h-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-[var(--cf-text)]">{o.label}</span>
                    <span className="block text-[11px] text-[var(--cf-text-muted)]">{o.sub}</span>
                  </span>
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => setFabOpen((v) => !v)}
        className="cf-btn-shimmer cf-scale-pop absolute right-4 bottom-[92px] z-40 w-14 h-14 rounded-[20px] bg-gradient-to-br from-[#067A8F] to-[#0AA3BE] text-white shadow-[0_12px_26px_-8px_rgba(3,60,75,0.75)] ring-2 ring-white/70 flex items-center justify-center"
        aria-label="New chat or group"
        aria-expanded={fabOpen}
      >
        <Plus className={`w-6 h-6 transition-transform duration-300 ${fabOpen ? 'rotate-45' : ''}`} />
      </button>
    </div>
  );
};
