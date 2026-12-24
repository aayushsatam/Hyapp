import React from 'react';
import { ArrowUpRight, Star } from 'lucide-react';
import { Emoji, EmojiText } from '../components/shared/AppleEmoji';
import { Avatar } from '../components/shared/Avatar';
import { EmptyState } from '../components/shared/EmptyState';
import { FileMessageCard } from '../components/shared/FileMessageCard';
import { useApp } from '../store/AppContext';
import { formatListTimestamp } from '../utils/chatLogic';

export const DesktopStarredView: React.FC = () => {
  const {
    conversations,
    messagesByConv,
    getEmployeeById,
    selectConversation,
    setActiveSection,
    toggleStarMessage,
    setPreviewAttachment,
  } = useApp();

  const starred = conversations.flatMap((conv) =>
    (messagesByConv[conv.id] ?? [])
      .filter((m) => m.isStarred && !m.isDeleted)
      .map((msg) => ({ conv, msg }))
  );

  return (
    <div className="cf-desktop-card h-full flex flex-col overflow-hidden">
      <div className="p-5 border-b border-[var(--cf-border)]">
        <h2 className="font-display text-2xl font-extrabold text-[var(--cf-text)]">Starred</h2>
        <p className="text-xs text-[var(--cf-text-muted)] mt-0.5">
          {starred.length} saved
        </p>
      </div>
      <div className="flex-1 overflow-y-auto cf-scroll p-5 space-y-3">
        {starred.length === 0 ? (
          <EmptyState
            icon={Star}
            title="Nothing starred"
            description="Star a message to keep it here."
          />
        ) : (
          starred.map(({ conv, msg }, idx) => {
            const sender =
              msg.senderId === 'me'
                ? 'You'
                : getEmployeeById(msg.senderId)?.name ?? conv.name;
            return (
              <div
                key={msg.id}
                style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
                className="cf-list-item cf-hover-lift p-4 rounded-[18px] cf-glass-soft space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={conv.name} style={conv.avatarStyle} size={34} rounded="full" hoverZoom />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--cf-text)] truncate">
                        {sender} · <span className="text-[var(--cf-primary)]">{conv.name}</span>
                      </p>
                      <p className="text-[11px] font-mono-num text-[var(--cf-text-muted)]">
                        {formatListTimestamp(msg.timestamp)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleStarMessage(conv.id, msg.id)}
                      className="cf-press p-1.5 rounded-full hover:bg-[var(--cf-surface)] text-amber-400"
                      aria-label="Remove star"
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection(conv.type === 'group' ? 'groups' : 'chats');
                        selectConversation(conv.id);
                      }}
                      className="cf-press inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] text-xs font-semibold"
                    >
                      Open <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {msg.text && (
                  <p className="text-sm text-[var(--cf-text)] leading-relaxed"><EmojiText text={msg.text} /></p>
                )}
                {msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {msg.attachments.map((att) => (
                      <FileMessageCard
                        key={att.id}
                        attachment={att}
                        onPreview={setPreviewAttachment}
                        compact
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
