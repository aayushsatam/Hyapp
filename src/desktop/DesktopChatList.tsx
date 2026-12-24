import React, { useMemo, useRef, useState } from 'react';
import SwipeRow from '../components/shared/SwipeRow';
import { useOutsideClose } from '../hooks/useOutsideClose';
import {
  Archive,
  BellOff,
  ListFilter,
  MessageSquare,
  Pin,
  Plus,
  Search,
} from 'lucide-react';
import { Avatar } from '../components/shared/Avatar';
import { EmptyState } from '../components/shared/EmptyState';
import { useApp } from '../store/AppContext';
import type { ChatFilter } from '../types';
import { filterConversations, formatListTimestamp } from '../utils/chatLogic';

interface DesktopChatListProps {
  mode: 'chats' | 'groups' | 'archived';
}

export const DesktopChatList: React.FC<DesktopChatListProps> = ({ mode }) => {
  const {
    conversations,
    messagesByConv,
    activeConversationId,
    selectConversation,
    setActiveSection,
    setShowNewGroupModal,
    setShowNewChatModal,
    getEmployeeById,
    typingConversationIds,
    togglePinConversation,
    toggleArchiveConversation,
  } = useApp();

  const downX = useRef(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const filterMenuRef = useOutsideClose<HTMLDivElement>(showFilterMenu, () => setShowFilterMenu(false));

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
          last.text ||
          (last.attachments.length > 0 ? `Shared ${last.attachments[0].name}` : '');
        out[c.id] = {
          text: `${sender}${text}`,
          time: formatListTimestamp(last.timestamp),
        };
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
        filter,
        archivedOnly: mode === 'archived',
        groupsOnly: mode === 'groups',
        lastMessageTextById: previewTextOnly,
      }),
    [conversations, filter, mode, previewTextOnly, query]
  );

  const archivedCount = conversations.filter((c) => c.isArchived).length;
  const title =
    mode === 'groups' ? 'Groups' : mode === 'archived' ? 'Archived' : 'Chats';

  return (
    <section className="cf-desktop-card flex flex-col h-full min-h-0 overflow-hidden">
      <div className="px-4 pt-4 pb-3 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display text-[18px] font-extrabold text-[var(--cf-text)]">{title}</h2>
          <div className="relative flex items-center gap-1">
            {mode === 'groups' && (
              <button
                type="button"
                onClick={() => setShowNewGroupModal(true)}
                className="w-8 h-8 rounded-[10px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center hover:opacity-90"
                aria-label="Create new group"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            <button data-popup-toggle
              type="button"
              onClick={() => setShowFilterMenu((v) => !v)}
              className={`w-8 h-8 rounded-[10px] flex items-center justify-center transition-colors ${
                filter !== 'all'
                  ? 'bg-[var(--cf-lavender)] text-[var(--cf-primary)]'
                  : 'text-[var(--cf-text-muted)] hover:bg-[var(--cf-bg)]'
              }`}
              aria-label="Filter conversations"
            >
              <ListFilter className="w-4 h-4" />
            </button>
            {showFilterMenu && (
              <div ref={filterMenuRef} className="cf-fade-in absolute right-0 top-9 z-20 w-36 rounded-[14px] bg-white/95 backdrop-blur-xl border border-white/70 shadow-[0_18px_40px_-16px_rgba(6,98,116,0.35)] p-1">
                {(['all', 'unread', 'pinned'] as ChatFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setFilter(f);
                      setShowFilterMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-[10px] text-xs font-medium capitalize ${
                      filter === f
                        ? 'bg-[var(--cf-lavender)] text-[var(--cf-primary)] font-semibold'
                        : 'text-[var(--cf-text)] hover:bg-[var(--cf-bg)]'
                    }`}
                  >
                    {f === 'all' ? 'All Chats' : f === 'unread' ? 'Unread Only' : 'Pinned Only'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--cf-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full pl-8 pr-3 py-2.5 rounded-[12px] bg-[var(--cf-bg)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/25"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto cf-scroll px-2.5 pb-2">
        {items.length === 0 ? (
          <EmptyState
            compact
            art
            icon={MessageSquare}
            title={query || filter !== 'all' ? 'No matches' : mode === 'archived' ? 'Nothing archived' : 'No chats yet'}
            actionLabel={mode === 'archived' ? undefined : mode === 'groups' ? 'New group' : 'New chat'}
            onAction={() =>
              mode === 'groups' ? setShowNewGroupModal(true) : setShowNewChatModal(true)
            }
          />
        ) : (
          items.map((conv, index) => {
            const active = activeConversationId === conv.id;
            const peerId = conv.participantIds.find((id) => id !== 'me');
            const peer = conv.type === 'direct' && peerId ? getEmployeeById(peerId) : undefined;
            const isTyping = typingConversationIds.includes(conv.id);
            const meta = lastMessageMap[conv.id];

            return (
              <div
                key={conv.id}
                onPointerDown={(e) => {
                  downX.current = e.clientX;
                }}
                onClick={(e) => {
                  if (Math.abs(e.clientX - downX.current) > 6) return;
                  if ((e.target as HTMLElement).closest('.swipe-row__rail')) return;
                  selectConversation(conv.id);
                }}
                style={{ animationDelay: `${Math.min(index * 28, 220)}ms`, marginBottom: 4 }}
                className="cf-list-item cursor-pointer"
              >
              <SwipeRow
                label={conv.name}
                height={68}
                radius={18}
                actionWidth={74}
                rowColor={active ? '#DDF4F8' : 'var(--cf-slot)'}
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
              <div className="w-full flex items-center gap-3 text-left">
                <Avatar
                  name={conv.name}
                  style={conv.avatarStyle}
                  color={conv.avatarColor}
                  src={conv.avatarUrl}
                  size={46}
                  rounded="full"
                  isOnline={peer?.isOnline}
                  showStatus={conv.type === 'direct'}
                  hoverZoom
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14.5px] font-semibold text-[var(--cf-text)] truncate">
                      {conv.name}
                    </span>
                    <span className="text-[11px] font-mono-num text-[var(--cf-text-muted)] shrink-0">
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
                    <div className="flex items-center gap-1 shrink-0">
                      {conv.isPinned && (
                        <Pin className="w-3 h-3 text-[var(--cf-primary)] rotate-45" />
                      )}
                      {conv.isMuted && (
                        <BellOff className="w-3 h-3 text-[var(--cf-text-muted)]" />
                      )}
                      {conv.unreadCount > 0 && (
                        <span className="cf-badge-pop min-w-[19px] h-[19px] px-1 rounded-full bg-[var(--cf-primary)] text-white text-[10px] font-mono-num font-bold flex items-center justify-center shadow-[0_3px_8px_-2px_rgba(11,169,196,0.5)]">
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
          })
        )}
      </div>

      {mode === 'chats' && (
        <div className="p-3 border-t border-[var(--cf-border)] shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('archived')}
            className="cf-hover-lift w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-[14px] cf-glass-soft hover:bg-[var(--cf-lavender)]/60 text-xs font-semibold text-[var(--cf-text)]"
          >
            <Archive className="w-3.5 h-3.5 text-[var(--cf-text-muted)]" />
            Archived
            {archivedCount > 0 && (
              <span className="text-[var(--cf-text-muted)] font-mono-num">({archivedCount})</span>
            )}
          </button>
        </div>
      )}
      {mode === 'archived' && (
        <div className="p-3 border-t border-[var(--cf-border)] shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('chats')}
            className="cf-hover-lift w-full py-2.5 px-3 rounded-[14px] bg-[var(--cf-lavender)] text-xs font-semibold text-[var(--cf-primary)]"
          >
            Back to Recent Chats
          </button>
        </div>
      )}
    </section>
  );
};
