import { canAutoFocus } from '../utils/canAutoFocus';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useOutsideClose } from '../hooks/useOutsideClose';
import {
  Archive,
  Check,
  CheckCheck,
  Copy,
  FileText,
  Forward,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  MoreVertical,
  Music,
  Paperclip,
  Pin,
  Reply,
  Search,
  SendHorizontal,
  Smile,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Emoji, EmojiText } from '../components/shared/AppleEmoji';
import { Avatar } from '../components/shared/Avatar';
import FoldSend from '../components/shared/FoldSend';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { EmojiPicker } from '../components/shared/EmojiPicker';
import { EmptyState } from '../components/shared/EmptyState';
import { FileMessageCard } from '../components/shared/FileMessageCard';
import { mockFileStorageService } from '../services/mockServices';
import { useDraft } from '../hooks/useDraft';
import { useApp } from '../store/AppContext';
import type { Attachment, Message } from '../types';
import {
  formatDateDivider,
  formatFileSize,
  formatShortTime,
} from '../utils/chatLogic';

interface DesktopChatWindowProps {
  isPanelOpen: boolean;
  onTogglePanel: () => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🔥', '✅'];

export const DesktopChatWindow: React.FC<DesktopChatWindowProps> = ({
  isPanelOpen,
  onTogglePanel,
}) => {
  const {
    auth,
    conversations,
    activeConversationId,
    messagesByConv,
    getEmployeeById,
    typingConversationIds,
    settings,
    sendMessage,
    forwardMessage,
    toggleStarMessage,
    deleteMessage,
    reactToMessage,
    togglePinConversation,
    toggleMuteConversation,
    toggleArchiveConversation,
    clearConversation,
    setPreviewAttachment,
    pushToast,
    setShowNewChatModal,
    employees,
    selectConversation,
  } = useApp();

  const draft = useDraft();
  const [sendAnimating, setSendAnimating] = useState(false);
  const sendWrapRef = useRef<HTMLDivElement>(null);
  const [actionBelow, setActionBelow] = useState(false);
  const [actionMsgId, setActionMsgId] = useState<string | null>(null);
  useEffect(() => {
    if (!actionMsgId) return;
    const down = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-msg-actions]')) setActionMsgId(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setActionMsgId(null);
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [actionMsgId]);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [stagedAttachments, setStagedAttachments] = useState<Attachment[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<Array<{ name: string; progress: number }>>([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [forwardTargetMsg, setForwardTargetMsg] = useState<Message | null>(null);

  const attachMenuRef = useOutsideClose<HTMLDivElement>(showAttachMenu, () => setShowAttachMenu(false));
  const emojiRef = useOutsideClose<HTMLDivElement>(showEmoji, () => setShowEmoji(false));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const conv = conversations.find((c) => c.id === activeConversationId) ?? null;
  const rawMessages = conv ? messagesByConv[conv.id] ?? [] : [];
  const isTyping = conv ? typingConversationIds.includes(conv.id) : false;

  const peer = useMemo(() => {
    if (!conv || conv.type !== 'direct') return undefined;
    const pid = conv.participantIds.find((id) => id !== 'me');
    return pid ? getEmployeeById(pid) : undefined;
  }, [conv, getEmployeeById]);

  const messages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rawMessages;
    return rawMessages.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        m.attachments.some((a) => a.name.toLowerCase().includes(q))
    );
  }, [rawMessages, searchQuery]);

  // Jump to a message when asked (e.g. from the shared Media / Docs / Links list)
  useEffect(() => {
    const onJump = (e: Event) => {
      const id = (e as CustomEvent<{ messageId: string }>).detail?.messageId;
      if (!id) return;
      setSearchQuery('');
      setShowSearch(false);
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-msg-id="${id}"]`);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.remove('cf-msg-flash');
        void el.offsetWidth;
        el.classList.add('cf-msg-flash');
        window.setTimeout(() => el.classList.remove('cf-msg-flash'), 2200);
      }, 60);
    };
    window.addEventListener('cf:jump-to-message', onJump);
    return () => window.removeEventListener('cf:jump-to-message', onJump);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conv?.id, rawMessages.length, isTyping]);

  useEffect(() => {
    setReplyTo(null);
    setSearchQuery('');
    setShowSearch(false);
  }, [conv?.id]);

  if (!conv) {
    return (
      <section className="cf-desktop-card flex items-center justify-center h-full">
        <EmptyState
          art
          icon={MessageSquare}
          title="Pick a chat"
          actionLabel="New chat"
          onAction={() => setShowNewChatModal(true)}
        />
      </section>
    );
  }

  const wallpaperClass = 'cf-wallpaper-default';

  const triggerFilePicker = (accept: string) => {
    setShowAttachMenu(false);
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = accept;
    fileInputRef.current.click();
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    for (const file of files) {
      const placeholderName = file.name;
      setUploadingFiles((prev) => [...prev, { name: placeholderName, progress: 15 }]);
      const att = await mockFileStorageService.uploadFile(file, (pct) => {
        setUploadingFiles((prev) =>
          prev.map((u) => (u.name === placeholderName ? { ...u, progress: pct } : u))
        );
      });
      setUploadingFiles((prev) => prev.filter((u) => u.name !== placeholderName));
      setStagedAttachments((prev) => [...prev, att]);
    }
    e.target.value = '';
  };

  const handleSend = () => {
    const text = draft.get();
    if (!text.trim() && stagedAttachments.length === 0) return;
    sendMessage(conv.id, text, stagedAttachments, replyTo?.id);
    draft.clear();
    setStagedAttachments([]);
    setReplyTo(null);
    setShowEmoji(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendWrapRef.current?.querySelector('button')?.click();
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    pushToast('Copied to clipboard', 'success');
  };

  return (
    <section className="cf-desktop-card flex flex-col h-full min-h-0 overflow-hidden relative">
      {/* Chat header */}
      <header className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--cf-border)] bg-[var(--cf-surface-glass-strong)] backdrop-blur-md shrink-0 z-10">
        <button
          type="button"
          onClick={onTogglePanel}
          className="flex items-center gap-3 min-w-0 text-left group"
          aria-label="Toggle contact info panel"
        >
          <Avatar
            name={conv.name}
            style={conv.avatarStyle}
            color={conv.avatarColor}
            src={conv.avatarUrl}
            size={44}
            rounded="full"
            isOnline={peer?.isOnline}
            showStatus={conv.type === 'direct'}
            hoverZoom
          />
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-[var(--cf-text)] truncate group-hover:text-[var(--cf-primary)] transition-colors">
              {conv.name}
            </h2>
            <p className="text-xs text-[var(--cf-text-muted)] truncate flex items-center gap-1.5">
              {isTyping ? (
                <span className="text-[var(--cf-primary)] font-medium">Typing...</span>
              ) : conv.type === 'group' ? (
                <span>{conv.participantIds.length} members</span>
              ) : peer?.isOnline ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-[var(--cf-online)] inline-block cf-online-pulse" />
                  <span>Online</span>
                </>
              ) : (
                <span>{peer?.lastSeen ?? 'Offline'}</span>
              )}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSearch((s) => !s)}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              showSearch
                ? 'bg-[var(--cf-lavender)] text-[var(--cf-primary)]'
                : 'hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)]'
            }`}
            aria-label="Search within conversation"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => selectConversation(null)}
          className="cf-press w-9 h-9 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] flex items-center justify-center shrink-0"
          aria-label="Close chat"
          title="Close chat"
        >
          <X className="w-5 h-5" />
        </button>
        </div>
      </header>

      {/* In-chat search bar */}
      {showSearch && (
        <div className="px-5 py-2.5 border-b border-[var(--cf-border)] bg-[var(--cf-surface)] flex items-center gap-2 shrink-0">
          <Search className="w-4 h-4 text-[var(--cf-primary)]" />
          <input
            type="text"
            autoFocus={canAutoFocus()}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages or files in this conversation..."
            className="flex-1 text-xs bg-transparent text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none"
          />
          {searchQuery && (
            <span className="text-[11px] font-mono-num text-[var(--cf-text-muted)]">
              {messages.length} found
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowSearch(false);
            }}
            className="p-1 text-[var(--cf-text-muted)] hover:text-[var(--cf-text)]"
            aria-label="Close in-chat search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Message list */}
      <div className={`flex-1 overflow-y-auto cf-scroll px-5 py-4 space-y-3 ${wallpaperClass}`}>
        <div className="flex justify-center mb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cf-text-muted)]">
            <Lock className="w-3 h-3 text-[var(--cf-primary)]" />
            Encrypted · files are deleted after 7 days
          </span>
        </div>

        {messages.length === 0 ? (
          <EmptyState
            compact
            icon={MessageSquare}
            title={searchQuery ? 'No matches' : `Say hello to ${conv.name.split(' ')[0]}`}
            description={
              searchQuery
                ? 'Try another word.'
                : undefined
            }
          />
        ) : (
          messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const dateLabel = formatDateDivider(msg.timestamp);
            const showDate = !prev || formatDateDivider(prev.timestamp) !== dateLabel;

            if (msg.systemEvent) {
              return (
                <React.Fragment key={msg.id}>
                  {showDate && (
                    <div className="flex justify-center my-2">
                      <span className="px-3 py-1 rounded-full bg-[var(--cf-surface)] border border-[var(--cf-border)] text-[11px] font-medium text-[var(--cf-text-muted)]">
                        {dateLabel}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-center my-1">
                    <span className="text-[11px] text-[var(--cf-text-muted)] bg-[var(--cf-surface)]/80 px-3 py-1 rounded-full border border-[var(--cf-border)]">
                      {msg.systemEvent}
                    </span>
                  </div>
                </React.Fragment>
              );
            }

            const isMe = msg.senderId === 'me';
            const senderEmp = !isMe ? getEmployeeById(msg.senderId) : undefined;
            const replied = msg.replyToId
              ? rawMessages.find((m) => m.id === msg.replyToId)
              : undefined;

            return (
              <React.Fragment key={msg.id}>
                {showDate && (
                  <div className="flex justify-center my-3">
                    <span className="px-3.5 py-1 rounded-full bg-[var(--cf-surface)] border border-[var(--cf-border)] text-[11px] font-semibold text-[var(--cf-text-muted)] shadow-xs">
                      {dateLabel}
                    </span>
                  </div>
                )}

                <div
                  data-msg-id={msg.id}
                  className={`group flex items-end gap-2.5 rounded-[18px] ${actionMsgId === msg.id ? 'relative z-30' : ''} ${
                    isMe ? 'justify-end cf-msg-in-right' : 'justify-start cf-msg-in-left'
                  }`}
                >
                  {!isMe && (
                    <Avatar
                      name={senderEmp?.name ?? conv.name}
                      style={senderEmp?.avatarStyle ?? conv.avatarStyle}
                      color={senderEmp?.avatarColor ?? conv.avatarColor}
                      size={32}
                      rounded="full"
                    />
                  )}

                  <div className={`flex flex-col max-w-[74%] ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="relative">
                      {/* Floating hover action bar */}
                      {!msg.isDeleted && actionMsgId === msg.id && (
                        <div
                          data-msg-actions
                          onClick={() => setActionMsgId(null)}
                          className={`absolute ${actionBelow ? 'top-full mt-1' : '-top-10'} z-30 flex items-center gap-0.5 p-1 rounded-full bg-white border border-[rgba(6,98,116,0.15)] shadow-[0_6px_18px_-4px_rgba(5,80,96,0.35)] ${
                            isMe ? 'right-0' : 'left-0'
                          }`}
                        >
                          {QUICK_REACTIONS.slice(0, 3).map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => reactToMessage(conv.id, msg.id, em)}
                              className="w-6 h-6 rounded-full hover:bg-[var(--cf-lavender)] text-xs flex items-center justify-center"
                              aria-label={`React with ${em}`}
                            >
                              {em}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setReplyTo(msg)}
                            className="w-6 h-6 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
                            aria-label="Reply to message"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStarMessage(conv.id, msg.id)}
                            className="w-6 h-6 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
                            aria-label={msg.isStarred ? 'Unstar message' : 'Star message'}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                msg.isStarred ? 'fill-amber-400 text-amber-400' : ''
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setForwardTargetMsg(msg)}
                            className="w-6 h-6 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
                            aria-label="Forward message"
                          >
                            <Forward className="w-3.5 h-3.5" />
                          </button>
                          {msg.text && (
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.text)}
                              className="w-6 h-6 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
                              aria-label="Copy message"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isMe && (
                            <button
                              type="button"
                              onClick={() => deleteMessage(conv.id, msg.id)}
                              className="w-6 h-6 rounded-full hover:bg-[var(--cf-error)]/10 text-[var(--cf-error)] flex items-center justify-center"
                              aria-label="Delete message"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      <div
                        onContextMenu={(e) => {
                          if (msg.isDeleted) return;
                          e.preventDefault();
                          const r = e.currentTarget.getBoundingClientRect();
                          const box = e.currentTarget.closest('.cf-scroll')?.getBoundingClientRect();
                          setActionBelow(!!box && r.top - box.top < 48);
                          setActionMsgId(msg.id);
                        }}
                        className={`px-4 py-2.5 ${
                          isMe ? 'cf-desktop-bubble-out' : 'cf-desktop-bubble-in'
                        } ${msg.isDeleted ? 'opacity-65 italic' : ''}`}
                      >
                        {!isMe && conv.type === 'group' && (
                          <p className="text-[11px] font-semibold text-[var(--cf-primary)] mb-1">
                            {senderEmp?.name ?? 'Member'}
                          </p>
                        )}
                        {msg.isForwarded && (
                          <p className="text-[11px] text-[var(--cf-text-muted)] flex items-center gap-1 mb-1 italic">
                            <Forward className="w-3 h-3" /> Forwarded
                          </p>
                        )}
                        {replied && (
                          <div className="mb-2 px-2.5 py-1.5 rounded-[10px] bg-black/5 dark:bg-white/5 text-[11px] text-[var(--cf-text-muted)]">
                            <span className="font-semibold text-[var(--cf-primary)] block">
                              {replied.senderId === 'me'
                                ? 'You'
                                : getEmployeeById(replied.senderId)?.name ?? 'Colleague'}
                            </span>
                            <span className="line-clamp-1">{replied.text || 'Attachment'}</span>
                          </div>
                        )}

                        {msg.attachments.length > 0 && (
                          <div className="space-y-2 mb-2">
                            {msg.attachments.map((att) => (
                              <FileMessageCard
                                key={att.id}
                                attachment={att}
                                onPreview={setPreviewAttachment}
                              />
                            ))}
                          </div>
                        )}

                        {msg.text && (
                          <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">
                            <EmojiText text={msg.text} />
                          </p>
                        )}

                        <div
                          className={`flex items-center gap-1 mt-1 text-[10.5px] font-mono-num text-[var(--cf-text-muted)] ${
                            isMe ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {msg.isStarred && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                          <span>{formatShortTime(msg.timestamp)}</span>
                          {isMe &&
                            (msg.status === 'read' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-[var(--cf-primary)]" />
                            ) : msg.status === 'delivered' ? (
                              <CheckCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            ))}
                        </div>
                      </div>
                    </div>

                    {msg.reactions.length > 0 && (
                      <div className="flex items-center gap-1 mt-1 px-1">
                        {msg.reactions.map((r) => (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => reactToMessage(conv.id, msg.id, r.emoji)}
                            className={`cf-reaction-pop inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border backdrop-blur-sm ${
                              r.userIds.includes('me')
                                ? 'bg-[var(--cf-lavender)] border-[var(--cf-primary)]/40 text-[var(--cf-primary)]'
                                : 'bg-[var(--cf-surface-glass-strong)] border-[var(--cf-border)] text-[var(--cf-text)]'
                            }`}
                          >
                            <Emoji char={r.emoji} />
                            <span className="font-mono-num">{r.userIds.length}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isMe && auth.user && (
                    <Avatar
                      name={auth.user.name}
                      style={auth.user.avatarStyle}
                      src={auth.user.avatarUrl}
                      size={32}
                      rounded="full"
                    />
                  )}
                </div>
              </React.Fragment>
            );
          })
        )}

        {isTyping && (
          <div className="flex items-center gap-2.5 cf-fade-in">
            <Avatar
              name={conv.name}
              style={conv.avatarStyle}
              color={conv.avatarColor}
              size={32}
              rounded="full"
            />
            <div className="cf-desktop-bubble-in px-4 py-3 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--cf-primary)] cf-typing-dot" />
              <span className="w-2 h-2 rounded-full bg-[var(--cf-primary)] cf-typing-dot" />
              <span className="w-2 h-2 rounded-full bg-[var(--cf-primary)] cf-typing-dot" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Frosted Composer */}
      <div className="px-4 pt-2 pb-3 shrink-0 relative z-10">
        {conv.isBlocked && (
          <div className="mb-2.5 px-3 py-2 rounded-[12px] bg-[var(--cf-error)]/10 text-[var(--cf-error)] text-xs font-medium text-center">
            This contact is blocked. Unblock them in the info panel to send messages.
          </div>
        )}

        {replyTo && (
          <div className="mb-2.5 flex items-center justify-between gap-2 px-3.5 py-2 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)]">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--cf-primary)]">
                Replying to{' '}
                {replyTo.senderId === 'me'
                  ? 'yourself'
                  : getEmployeeById(replyTo.senderId)?.name ?? 'Colleague'}
              </p>
              <p className="text-xs text-[var(--cf-text-muted)] truncate">
                {replyTo.text || replyTo.attachments[0]?.name || 'Attachment'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] p-1"
              aria-label="Cancel reply"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {(stagedAttachments.length > 0 || uploadingFiles.length > 0) && (
          <div className="mb-2.5 flex items-center gap-2 overflow-x-auto pb-1">
            {uploadingFiles.map((u) => (
              <div
                key={u.name}
                className="shrink-0 w-44 p-2 rounded-[12px] bg-[var(--cf-bg)] border border-[var(--cf-border)]"
              >
                <p className="text-[11px] font-medium text-[var(--cf-text)] truncate">{u.name}</p>
                <div className="h-1.5 w-full bg-[var(--cf-border)] rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[var(--cf-primary)] transition-all"
                    style={{ width: `${u.progress}%` }}
                  />
                </div>
              </div>
            ))}
            {stagedAttachments.map((att) => (
              <div
                key={att.id}
                className="shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-[12px] bg-[var(--cf-lavender)]/60 border border-[var(--cf-border)]"
              >
                {att.category === 'image' ? (
                  <img src={att.url} alt={att.name} className="w-8 h-8 rounded-[8px] object-cover" />
                ) : (
                  <FileText className="w-4 h-4 text-[var(--cf-primary)]" />
                )}
                <div className="max-w-[120px]">
                  <p className="text-[11px] font-semibold text-[var(--cf-text)] truncate">{att.name}</p>
                  <p className="text-[10px] font-mono-num text-[var(--cf-text-muted)]">
                    {formatFileSize(att.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStagedAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="text-[var(--cf-text-muted)] hover:text-[var(--cf-error)] p-0.5"
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <AnimatePresence>
          {showAttachMenu && (
            <motion.div
              ref={attachMenuRef}
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              style={{ transformOrigin: 'bottom left' }}
              className="absolute left-4 bottom-16 z-30 w-[236px] rounded-[24px] bg-white/95 backdrop-blur-xl border border-white/70 shadow-[0_24px_48px_-18px_rgba(6,98,116,0.4)] p-2.5 grid grid-cols-2 gap-2"
            >
              {[
                { label: 'Photos', accept: 'image/*', Icon: ImageIcon, from: '#0BA9C4', to: '#18C8E0' },
                { label: 'Docs', accept: '.pdf,.doc,.docx,.txt,.ppt,.pptx,.xls,.xlsx,.csv,.zip,.rar', Icon: FileText, from: '#4E6AF0', to: '#7C93FF' },
                { label: 'Videos', accept: 'video/*', Icon: Video, from: '#E17BA6', to: '#F5A3C4' },
                { label: 'Audio', accept: 'audio/*', Icon: Music, from: '#F29E4C', to: '#FFC078' },
              ].map(({ label, accept, Icon, from, to }, i) => (
                <motion.button
                  key={label}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04 + i * 0.04, type: 'spring', stiffness: 400, damping: 28 }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => triggerFilePicker(accept)}
                  className="flex flex-col items-center gap-2 py-3.5 rounded-[18px] bg-[var(--cf-bg)]/70 hover:bg-white text-[13px] font-semibold text-[var(--cf-text)] transition-colors"
                >
                  <span
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-[0_8px_16px_-8px_rgba(0,0,0,0.35)]"
                    style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  {label}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {showEmoji && (
          <div ref={emojiRef} className="absolute right-14 bottom-16 z-30">
            <EmojiPicker onSelect={(em) => draft.append(em)} />
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFilesSelected}
        />

        <div className="flex items-end gap-1.5 pl-1.5 pr-1.5 py-1.5 rounded-[22px] bg-white/90 backdrop-blur-xl border border-white shadow-[0_8px_24px_-12px_rgba(6,98,116,0.35)] focus-within:shadow-[0_10px_28px_-10px_rgba(6,98,116,0.45)] focus-within:border-[var(--cf-primary)]/30 transition-all">
          <button data-popup-toggle
            type="button"
            onClick={() => {
              setShowAttachMenu((v) => !v);
              setShowEmoji(false);
            }}
            className="w-8 h-8 rounded-full bg-[var(--cf-primary)]/10 text-[var(--cf-primary)] hover:bg-[var(--cf-primary)] hover:text-white flex items-center justify-center shrink-0 transition-colors"
            aria-label="Attach files"
          >
            <Paperclip className="w-[15px] h-[15px]" />
          </button>

          <textarea
            ref={draft.ref}
            rows={1}
            disabled={conv.isBlocked}
            onInput={draft.onInput}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 bg-transparent resize-none py-1.5 text-[13.5px] leading-5 text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none max-h-[120px]"
          />

          <button data-popup-toggle
            type="button"
            onClick={() => {
              setShowEmoji((v) => !v);
              setShowAttachMenu(false);
            }}
            className="w-8 h-8 rounded-full hover:bg-[var(--cf-primary)]/10 text-[var(--cf-text-muted)] hover:text-[var(--cf-primary)] flex items-center justify-center shrink-0 transition-colors"
            aria-label="Open emoji picker"
          >
            <Smile className="w-[18px] h-[18px]" />
          </button>

          <div ref={sendWrapRef} className="shrink-0">
            <FoldSend
              label="Send"
              pendingLabel="Sending"
              successLabel="Sent"
              width={88}
              height={32}
              radius={16}
              background="linear-gradient(135deg, #067A8F 0%, #0BA9C4 55%, #18C8E0 100%)"
              color="#ffffff"
              successColor="#ffffff"
              errorColor="#FFE1E1"
              foldDuration={420}
              flightDuration={520}
              resetDelay={500}
              disabled={conv.isBlocked || (!draft.hasText && stagedAttachments.length === 0 && !sendAnimating)}
              onSend={() => {
                setSendAnimating(true);
                window.setTimeout(() => setSendAnimating(false), 1700);
                handleSend();
              }}
            />
          </div>
        </div>
      </div>

      {/* Forward picker modal */}
      {forwardTargetMsg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setForwardTargetMsg(null)}
        >
          <div
            className="cf-fade-in w-full max-w-sm rounded-[22px] bg-[var(--cf-surface)] border border-[var(--cf-border)] shadow-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-bold text-[var(--cf-text)]">Forward to...</h3>
              <button
                type="button"
                onClick={() => setForwardTargetMsg(null)}
                className="p-1 text-[var(--cf-text-muted)]"
                aria-label="Close forward dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto cf-scroll space-y-1">
              {conversations
                .filter((c) => c.id !== conv.id)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      forwardMessage(forwardTargetMsg, c.id);
                      setForwardTargetMsg(null);
                    }}
                    className="w-full flex items-center gap-3 p-2 rounded-[12px] hover:bg-[var(--cf-lavender)]/70 text-left"
                  >
                    <Avatar name={c.name} style={c.avatarStyle} color={c.avatarColor} size={34} />
                    <span className="text-sm font-medium text-[var(--cf-text)] truncate">{c.name}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

    </section>
  );
};
