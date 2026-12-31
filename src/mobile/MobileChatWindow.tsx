import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOutsideClose } from '../hooks/useOutsideClose';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  FileText,
  AlertCircle,
  Camera,
  Image as ImageIcon,
  Lock,
  Music,
  Video,
  Paperclip,
  Reply,
  SendHorizontal,
  Smile,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Emoji, EmojiText } from '../components/shared/AppleEmoji';
import { Avatar } from '../components/shared/Avatar';
import { EmojiPicker } from '../components/shared/EmojiPicker';
import { FileMessageCard } from '../components/shared/FileMessageCard';
import FoldSend from '../components/shared/FoldSend';
import { mockFileStorageService } from '../services/mockServices';
import { useDraft } from '../hooks/useDraft';
import { useApp } from '../store/AppContext';
import type { Attachment, Message } from '../types';
import { formatDateDivider, formatFileSize, formatShortTime } from '../utils/chatLogic';

interface MobileChatWindowProps {
  conversationId: string;
  onBack: () => void;
  onOpenProfile: () => void;
}

export const MobileChatWindow: React.FC<MobileChatWindowProps> = ({
  conversationId,
  onBack,
  onOpenProfile,
}) => {
  const {
    conversations,
    messagesByConv,
    getEmployeeById,
    typingConversationIds,
    settings,
    sendMessage,
    toggleStarMessage,
    deleteMessage,
    reactToMessage,
    setPreviewAttachment,
    pushToast,
  } = useApp();

  const draft = useDraft(96);
  const [sendAnimating, setSendAnimating] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [staged, setStaged] = useState<Attachment[]>([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const attachRef = useOutsideClose<HTMLDivElement>(showAttach, () => setShowAttach(false));
  const emojiRef = useOutsideClose<HTMLDivElement>(showEmoji, () => setShowEmoji(false));
  const [selectedMsg, setSelectedMsg] = useState<Message | null>(null);
  const holdTimer = useRef<number | null>(null);
  const holdStart = useRef<{ x: number; y: number } | null>(null);
  const cancelHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const holdProps = (msg: Message) => ({
    onTouchStart: (e: React.TouchEvent) => {
      if (msg.isDeleted) return;
      holdStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      cancelHold();
      holdTimer.current = window.setTimeout(() => {
        navigator.vibrate?.(15);
        setSelectedMsg(msg);
      }, 450);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const st = holdStart.current;
      if (st && Math.hypot(e.touches[0].clientX - st.x, e.touches[0].clientY - st.y) > 8) cancelHold();
    },
    onTouchEnd: cancelHold,
    onTouchCancel: cancelHold,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      if (!msg.isDeleted) setSelectedMsg(msg);
    },
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const conv = conversations.find((c) => c.id === conversationId);
  const messages = conv ? messagesByConv[conv.id] ?? [] : [];
  const isTyping = conv ? typingConversationIds.includes(conv.id) : false;

  const peer = useMemo(() => {
    if (!conv || conv.type !== 'direct') return undefined;
    const pid = conv.participantIds.find((id) => id !== 'me');
    return pid ? getEmployeeById(pid) : undefined;
  }, [conv, getEmployeeById]);

  // "Show in chat" from the shared media / docs / links lists.
  useEffect(() => {
    const onJump = (e: Event) => {
      const id = (e as CustomEvent<{ messageId: string }>).detail?.messageId;
      if (!id) return;
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-msg-id="${id}"]`);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.remove('cf-msg-flash');
        void el.offsetWidth;
        el.classList.add('cf-msg-flash');
        window.setTimeout(() => el.classList.remove('cf-msg-flash'), 2200);
      }, 120);
    };
    window.addEventListener('cf:jump-to-message', onJump);
    return () => window.removeEventListener('cf:jump-to-message', onJump);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isTyping]);

  // Keep the newest message in view when the keyboard opens.
  useEffect(() => {
    const view = window.visualViewport;
    const toEnd = () => window.setTimeout(() => endRef.current?.scrollIntoView({ block: 'end' }), 60);
    view?.addEventListener('resize', toEnd);
    return () => view?.removeEventListener('resize', toEnd);
  }, []);

  if (!conv) return null;

  const wallpaperClass = 'cf-wallpaper-default';

  const pickFiles = (accept: string, capture?: boolean) => {
    setShowAttach(false);
    const el = fileRef.current;
    if (!el) return;
    el.accept = accept;
    if (capture) el.setAttribute('capture', 'environment');
    else el.removeAttribute('capture');
    el.click();
  };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const att = await mockFileStorageService.uploadFile(file);
      setStaged((prev) => [...prev, att]);
    }
    e.target.value = '';
  };

  const handleSend = () => {
    const text = draft.get();
    if (!text.trim() && staged.length === 0) return;
    sendMessage(conv.id, text, staged, replyTo?.id);
    draft.clear();
    setStaged([]);
    setReplyTo(null);
    setShowEmoji(false);
  };

  return (
    <div className="cf-mobile-slide-in flex flex-col h-full min-h-0 bg-[var(--cf-bg)]">
      {/* Header */}
      <header className="cf-mobile-header flex items-center gap-1.5 px-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="cf-press min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--cf-text)]"
          aria-label="Back to chats"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-2.5 flex-1 min-w-0 text-left py-1"
        >
          <Avatar
            name={conv.name}
            style={conv.avatarStyle}
            color={conv.avatarColor}
            src={conv.avatarUrl}
            size={34}
            rounded="full"
            isOnline={peer?.isOnline}
            showStatus={conv.type === 'direct'}
            hoverZoom
          />
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-[var(--cf-text)] truncate">
              {conv.name}
            </h2>
            <p className="text-[11px] text-[var(--cf-text-muted)] truncate">
              {isTyping
                ? 'Typing...'
                : conv.type === 'group'
                ? `${conv.participantIds.length} members · Tap for info`
                : peer?.isOnline
                ? 'Online'
                : peer?.lastSeen ?? 'Offline'}
            </p>
          </div>
        </button>

      </header>

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto cf-scroll px-3.5 py-3 space-y-2.5 ${wallpaperClass}`}>
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] text-center text-[var(--cf-text-muted)]">
            <Lock className="w-3 h-3 shrink-0 text-[var(--cf-primary)]" />
            Encrypted · files are deleted after 7 days
          </span>
        </div>
        {messages.map((msg, idx) => {
          const prev = messages[idx - 1];
          const dateLabel = formatDateDivider(msg.timestamp);
          const showDate = !prev || formatDateDivider(prev.timestamp) !== dateLabel;

          if (msg.systemEvent) {
            return (
              <div key={msg.id} className="flex justify-center my-2">
                <span className="text-[11px] text-[var(--cf-text-muted)] bg-[var(--cf-surface)] px-3 py-1 rounded-full border border-[var(--cf-border)]">
                  {msg.systemEvent}
                </span>
              </div>
            );
          }

          const isMe = msg.senderId === 'me';
          const senderEmp = !isMe ? getEmployeeById(msg.senderId) : undefined;
          const replied = msg.replyToId
            ? messages.find((m) => m.id === msg.replyToId)
            : undefined;

          return (
            <React.Fragment key={msg.id}>
              {showDate && (
                <div className="flex justify-center my-2">
                  <span className="px-3 py-0.5 rounded-full bg-[var(--cf-surface)] border border-[var(--cf-border)] text-[11px] font-medium text-[var(--cf-text-muted)]">
                    {dateLabel}
                  </span>
                </div>
              )}

              <div
                data-msg-id={msg.id}
                className={`flex flex-col rounded-[18px] ${
                  isMe ? 'cf-msg-in-right items-end' : 'cf-msg-in-left items-start'
                }`}
              >
                <div
                  {...holdProps(msg)}
                  className={`max-w-[85%] text-left px-3.5 py-2 select-none [-webkit-touch-callout:none] ${
                    isMe ? 'cf-mobile-bubble-out' : 'cf-mobile-bubble-in'
                  } ${msg.isDeleted ? 'opacity-60 italic' : ''}`}
                >
                  {!isMe && conv.type === 'group' && (
                    <p className="text-[11px] font-semibold text-[var(--cf-primary)] mb-0.5">
                      {senderEmp?.name ?? 'Member'}
                    </p>
                  )}
                  {replied && (
                    <div className="mb-1.5 px-2.5 py-1 rounded-[10px] bg-black/5 text-[11px] text-[var(--cf-text-muted)]">
                      <span className="font-semibold text-[var(--cf-primary)] block">
                        {replied.senderId === 'me'
                          ? 'You'
                          : getEmployeeById(replied.senderId)?.name ?? 'Colleague'}
                      </span>
                      <span className="line-clamp-1">{replied.text || 'Attachment'}</span>
                    </div>
                  )}
                  {msg.attachments.length > 0 && (
                    <div className="space-y-1.5 mb-1.5">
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
                  {msg.text && (
                    <p className="block w-full text-left text-[14px] leading-snug whitespace-pre-wrap break-words">
                      <EmojiText text={msg.text} />
                    </p>
                  )}
                  <div
                    className={`flex items-center gap-1 mt-1 text-[10px] font-mono-num text-[var(--cf-text-muted)] ${
                      isMe ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {msg.isStarred && <Star className="w-3 h-3 fill-amber-400 text-amber-400" />}
                    <span>{formatShortTime(msg.timestamp)}</span>
                    {isMe &&
                      (msg.status === 'failed' ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--cf-error)]">
                          <AlertCircle className="w-3.5 h-3.5" /> Not sent
                        </span>
                      ) : msg.status === 'read' ? (
                        <CheckCheck className="w-3.5 h-3.5 text-[var(--cf-primary)]" />
                      ) : msg.status === 'delivered' ? (
                        <CheckCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      ))}
                  </div>
                </div>

                {msg.reactions.length > 0 && (
                  <div className="flex items-center gap-1 mt-0.5 px-1">
                    {msg.reactions.map((r) => (
                      <span
                        key={r.emoji}
                        className="cf-reaction-pop inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full cf-glass-soft text-[11px]"
                      >
                        <Emoji char={r.emoji} /> <span className="font-mono-num">{r.userIds.length}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </React.Fragment>
          );
        })}
        {isTyping && (
          <div className="cf-mobile-bubble-in inline-flex items-center gap-1 px-3.5 py-2.5">
            <span className="w-2 h-2 rounded-full bg-[var(--cf-primary)] cf-typing-dot" />
            <span className="w-2 h-2 rounded-full bg-[var(--cf-primary)] cf-typing-dot" />
            <span className="w-2 h-2 rounded-full bg-[var(--cf-primary)] cf-typing-dot" />
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="cf-mobile-composer px-2.5 pt-2 shrink-0 relative">
        {replyTo && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 mb-2 rounded-[12px] bg-[var(--cf-bg)]">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--cf-primary)]">Replying</p>
              <p className="text-xs text-[var(--cf-text-muted)] truncate">
                {replyTo.text || 'Attachment'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="p-1 text-[var(--cf-text-muted)]"
              aria-label="Cancel reply"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {staged.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {staged.map((att) => (
              <div
                key={att.id}
                className="shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-[12px] bg-[var(--cf-lavender)]/70"
              >
                {att.category === 'image' ? (
                  <ImageIcon className="w-4 h-4 text-[var(--cf-primary)]" />
                ) : (
                  <FileText className="w-4 h-4 text-[var(--cf-primary)]" />
                )}
                <span className="text-xs font-medium truncate max-w-[110px]">{att.name}</span>
                <span className="text-[10px] font-mono-num text-[var(--cf-text-muted)]">
                  {formatFileSize(att.size)}
                </span>
                <button
                  type="button"
                  onClick={() => setStaged((p) => p.filter((x) => x.id !== att.id))}
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <AnimatePresence>
          {showAttach && (
            <motion.div
              ref={attachRef}
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              style={{ transformOrigin: 'bottom left' }}
              className="absolute left-3 right-3 bottom-[68px] z-30 rounded-[24px] bg-white border border-white shadow-[0_24px_48px_-14px_rgba(3,60,75,0.55)] p-3 grid grid-cols-5 gap-1.5"
            >
              {[
                { label: 'Camera', accept: 'image/*', capture: true, Icon: Camera, from: '#067A8F', to: '#0BA9C4' },
                { label: 'Photos', accept: 'image/*', Icon: ImageIcon, from: '#0BA9C4', to: '#18C8E0' },
                { label: 'Docs', accept: '.pdf,.doc,.docx,.txt,.ppt,.pptx,.xls,.xlsx,.csv,.zip,.rar', Icon: FileText, from: '#4E6AF0', to: '#7C93FF' },
                { label: 'Videos', accept: 'video/*', Icon: Video, from: '#E17BA6', to: '#F5A3C4' },
                { label: 'Audio', accept: 'audio/*', Icon: Music, from: '#F29E4C', to: '#FFC078' },
              ].map(({ label, accept, capture, Icon, from, to }, i) => (
                <motion.button
                  key={label}
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.03 + i * 0.04, type: 'spring', stiffness: 400, damping: 28 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => pickFiles(accept, capture)}
                  className="flex flex-col items-center gap-1.5 py-2 rounded-[16px] text-[12px] font-semibold text-[var(--cf-text)] active:bg-[var(--cf-lavender)]"
                >
                  <span
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-[0_8px_16px_-8px_rgba(0,0,0,0.4)]"
                    style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                  >
                    <Icon className="w-[22px] h-[22px]" />
                  </span>
                  {label}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {showEmoji && (
          <div ref={emojiRef} className="absolute left-3 right-3 bottom-[68px] z-30 flex justify-center">
            <EmojiPicker onSelect={(em) => draft.append(em)} />
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFiles}
        />

        <div className="flex items-end gap-1 pl-1 pr-1 py-1 rounded-[22px] bg-white/90 backdrop-blur-xl border border-white shadow-[0_8px_24px_-12px_rgba(6,98,116,0.35)] focus-within:border-[var(--cf-primary)]/30 transition-colors">
          <button
            data-popup-toggle
            type="button"
            onClick={() => {
              setShowAttach((v) => !v);
              setShowEmoji(false);
            }}
            disabled={conv.isBlocked}
            className="w-[34px] h-[34px] rounded-full bg-[var(--cf-primary)]/10 text-[var(--cf-primary)] flex items-center justify-center shrink-0 active:bg-[var(--cf-primary)] active:text-white transition-colors"
            aria-label="Attach file"
          >
            <Paperclip className="w-[17px] h-[17px]" />
          </button>
          <textarea
            rows={1}
            ref={draft.ref}
            disabled={conv.isBlocked}
            onInput={draft.onInput}
            placeholder="Message..."
            className="flex-1 min-w-0 bg-transparent resize-none py-2 text-[15px] leading-5 text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none max-h-24"
          />
          <button
            data-popup-toggle
            type="button"
            onClick={() => {
              setShowEmoji((v) => !v);
              setShowAttach(false);
            }}
            className="w-[34px] h-[34px] rounded-full text-[var(--cf-text-muted)] flex items-center justify-center shrink-0 active:bg-[var(--cf-primary)]/10"
            aria-label="Toggle emoji picker"
          >
            <Smile className="w-5 h-5" />
          </button>
          <FoldSend
            label="Send"
            width={84}
            height={34}
            radius={17}
            background="linear-gradient(135deg, #067A8F 0%, #0BA9C4 55%, #18C8E0 100%)"
            color="#ffffff"
            successColor="#ffffff"
            errorColor="#FFE1E1"
            foldDuration={420}
            flightDuration={520}
            resetDelay={500}
            disabled={conv.isBlocked || (!draft.hasText && staged.length === 0 && !sendAnimating)}
            onSend={() => {
              setSendAnimating(true);
              window.setTimeout(() => setSendAnimating(false), 1700);
              handleSend();
            }}
          />
        </div>
      </div>

      {/* Touch action bottom sheet */}
      {selectedMsg && (
        <div
          className="cf-backdrop-in fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end"
          onClick={() => setSelectedMsg(null)}
        >
          <div
            className="cf-mobile-sheet-enter w-full rounded-t-[28px] cf-glass-strong p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[var(--cf-border)] mx-auto" />
            <div className="flex items-center justify-around">
              {['👍', '❤️', '😂', '🎉', '🔥', '✅'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    reactToMessage(conv.id, selectedMsg.id, em);
                    setSelectedMsg(null);
                  }}
                  className="w-11 h-11 rounded-full bg-[var(--cf-bg)] text-xl flex items-center justify-center"
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setReplyTo(selectedMsg);
                  setSelectedMsg(null);
                }}
                className="flex items-center justify-center gap-2 py-3 rounded-[14px] bg-[var(--cf-bg)] text-sm font-semibold text-[var(--cf-text)]"
              >
                <Reply className="w-4 h-4" /> Reply
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleStarMessage(conv.id, selectedMsg.id);
                  setSelectedMsg(null);
                }}
                className="flex items-center justify-center gap-2 py-3 rounded-[14px] bg-[var(--cf-bg)] text-sm font-semibold text-[var(--cf-text)]"
              >
                <Star className="w-4 h-4" /> {selectedMsg.isStarred ? 'Unstar' : 'Star'}
              </button>
              {selectedMsg.text && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(selectedMsg.text).catch(() => {});
                    pushToast('Copied', 'success');
                    setSelectedMsg(null);
                  }}
                  className="flex items-center justify-center gap-2 py-3 rounded-[14px] bg-[var(--cf-bg)] text-sm font-semibold text-[var(--cf-text)]"
                >
                  <Copy className="w-4 h-4" /> Copy
                </button>
              )}
              {selectedMsg.senderId === 'me' && (
                <button
                  type="button"
                  onClick={() => {
                    deleteMessage(conv.id, selectedMsg.id);
                    setSelectedMsg(null);
                  }}
                  className="flex items-center justify-center gap-2 py-3 rounded-[14px] bg-[var(--cf-error)]/10 text-sm font-semibold text-[var(--cf-error)]"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
