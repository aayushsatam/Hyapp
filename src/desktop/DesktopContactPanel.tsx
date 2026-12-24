import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Archive,
  Ban,
  CornerDownRight,
  BellOff,
  FileText,
  Image as ImageIcon,
  Link2,
  LogOut,
  Pin,
  ShieldAlert,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { Avatar } from '../components/shared/Avatar';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { useApp } from '../store/AppContext';
import type { Attachment } from '../types';
import { extractUrls, formatFileSize, formatListTimestamp } from '../utils/chatLogic';

export const DesktopContactPanel: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const {
    conversations,
    activeConversationId,
    messagesByConv,
    employees,
    getEmployeeById,
    toggleMuteConversation,
    togglePinConversation,
    toggleArchiveConversation,
    toggleBlockConversation,
    toggleRestrictConversation,
    clearConversation,
    addGroupMembers,
    removeGroupMember,
    leaveGroup,
    setPreviewAttachment,
    startDirectChat,
  } = useApp();

  const [sharedTab, setSharedTab] = useState<'media' | 'docs' | 'links' | null>(null);
  const [sharedQuery, setSharedQuery] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const conv = conversations.find((c) => c.id === activeConversationId);

  useEffect(() => {
    setSharedTab(null);
    setSharedQuery('');
  }, [activeConversationId]);
  const messages = conv ? messagesByConv[conv.id] ?? [] : [];

  const peer = useMemo(() => {
    if (!conv || conv.type !== 'direct') return undefined;
    const pid = conv.participantIds.find((id) => id !== 'me');
    return pid ? getEmployeeById(pid) : undefined;
  }, [conv, getEmployeeById]);

  const shared = useMemo(() => {
    type Meta = { msgId: string; senderId: string; timestamp: string };
    const media: Array<Meta & { att: Attachment }> = [];
    const docs: Array<Meta & { att: Attachment }> = [];
    const links: Array<Meta & { url: string }> = [];

    for (const m of messages) {
      if (m.isDeleted) continue;
      const meta = { msgId: m.id, senderId: m.senderId, timestamp: m.timestamp };
      for (const att of m.attachments) {
        if (att.category === 'image' || att.category === 'video') media.push({ ...meta, att });
        else docs.push({ ...meta, att });
      }
      for (const url of extractUrls(m.text)) links.push({ ...meta, url });
    }
    // newest first
    media.reverse();
    docs.reverse();
    links.reverse();
    return { media, docs, links };
  }, [messages]);

  if (!conv) return null;

  const isAdmin = conv.adminIds.includes('me');
  const addableEmployees = employees.filter((e) => !conv.participantIds.includes(e.id));
  const memberIds = conv.participantIds;

  const tile = (
    active: boolean,
    Icon: React.ComponentType<{ className?: string }>,
    label: string,
    onClick: () => void,
    danger = false
  ) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`cf-press flex flex-col items-center justify-center gap-1 py-2.5 rounded-[16px] border text-[12px] font-semibold transition-colors ${
        danger
          ? 'bg-white/50 border-white/70 text-[var(--cf-error)] hover:bg-[var(--cf-error)]/10'
          : active
          ? 'bg-[var(--cf-primary)] border-[var(--cf-primary)] text-white shadow-[var(--cf-shadow-btn)]'
          : 'bg-white/55 border-white/70 text-[var(--cf-text)] hover:bg-white/85'
      }`}
    >
      <Icon className="w-[18px] h-[18px]" />
      {label}
    </button>
  );

  const counts: Array<{ id: 'media' | 'docs' | 'links'; label: string; n: number; Icon: typeof FileText }> = [
    { id: 'media', label: 'Media', n: shared.media.length, Icon: ImageIcon },
    { id: 'docs', label: 'Docs', n: shared.docs.length, Icon: FileText },
    { id: 'links', label: 'Links', n: shared.links.length, Icon: Link2 },
  ];

  return (
    <aside className="cf-desktop-card flex flex-col h-full min-h-0 overflow-hidden p-4 gap-3 relative">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-1 rounded-full text-[var(--cf-text-muted)] hover:bg-[var(--cf-bg)]"
          aria-label="Close contact panel"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {sharedTab ? (
        <SharedDetail
          kind={sharedTab}
          items={shared[sharedTab]}
          query={sharedQuery}
          onQuery={setSharedQuery}
          onBack={() => setSharedTab(null)}
          nameOf={(senderId) => (senderId === 'me' ? 'You' : getEmployeeById(senderId)?.name ?? conv.name)}
          onOpenAttachment={setPreviewAttachment}
        />
      ) : (
        <>
      {/* Profile */}
      <div className="flex flex-col items-center text-center shrink-0">
        <Avatar
          name={conv.name}
          style={conv.avatarStyle}
          color={conv.avatarColor}
          src={conv.avatarUrl}
          size={72}
          rounded="full"
          isOnline={peer?.isOnline}
          showStatus={conv.type === 'direct'}
        />
        <h3 className="font-display text-lg font-extrabold text-[var(--cf-text)] mt-2 leading-tight">
          {conv.name}
        </h3>
        <p className="text-[13px] text-[var(--cf-text-muted)]">
          {conv.type === 'group'
            ? `${memberIds.length} members`
            : peer?.isOnline
            ? 'Online'
            : peer?.lastSeen ?? 'Offline'}
        </p>
        {conv.type === 'direct' && (
          <div className="flex flex-wrap justify-center gap-1.5 mt-2.5">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${peer?.designation ? 'bg-[var(--cf-primary)]/10 text-[var(--cf-primary-deep)]' : 'bg-white/50 text-[var(--cf-text-muted)] italic font-medium'}`}>
              {peer?.designation || 'Role not entered'}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${peer?.department ? 'bg-white/60 text-[var(--cf-text-muted)]' : 'bg-white/50 text-[var(--cf-text-muted)] italic font-medium'}`}>
              {peer?.department || 'Team not entered'}
            </span>
          </div>
        )}
        {conv.type === 'group' && conv.description && (
          <p className="text-[12.5px] text-[var(--cf-text-muted)] mt-2 line-clamp-2">{conv.description}</p>
        )}
      </div>

      {/* Contact details */}
      {conv.type === 'direct' && (
        <div className="rounded-[16px] bg-white/45 border border-white/60 px-3.5 py-2.5 text-[12.5px] space-y-1 shrink-0">
          {([
            ['ID', peer?.employeeId, true],
            ['Mobile', peer?.phone, true],
            ['Email', peer?.email, false],
          ] as Array<[string, string | undefined, boolean]>).map(([label, value, mono]) => (
            <div key={label} className="flex justify-between gap-2">
              <span className="text-[var(--cf-text-muted)]">{label}</span>
              {value ? (
                <span className={`text-[var(--cf-text)] truncate ${mono ? 'font-mono-num' : ''}`}>{value}</span>
              ) : (
                <span className="text-[var(--cf-text-muted)] italic">Not entered</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Chat options (moved here from the header menu) */}
      <div className="grid grid-cols-2 grid-rows-2 gap-2.5 shrink-0">
        {tile(conv.isPinned, Pin, conv.isPinned ? 'Pinned' : 'Pin', () => togglePinConversation(conv.id))}
        {tile(conv.isMuted, BellOff, conv.isMuted ? 'Muted' : 'Mute', () => toggleMuteConversation(conv.id))}
        {tile(conv.isArchived, Archive, conv.isArchived ? 'Archived' : 'Archive', () => toggleArchiveConversation(conv.id))}
        {tile(false, Trash2, 'Clear chat', () => setConfirmClear(true), true)}
      </div>

      {/* Shared */}
      <div className="shrink-0 flex flex-col">
        <div className="grid grid-cols-3 gap-2.5 flex-1">
          {counts.map(({ id, label, n, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSharedQuery('');
                setSharedTab(id);
              }}
              className={`cf-press flex flex-col items-center justify-center py-2 rounded-[16px] border text-[11.5px] font-semibold transition-all ${
                'bg-white/45 border-white/60 text-[var(--cf-text-muted)] hover:bg-white/75 hover:-translate-y-0.5'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="font-mono-num text-sm text-[var(--cf-text)]">{n}</span>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Group members */}
      {conv.type === 'group' && (
        <div className="shrink-0">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => setShowMembers((v) => !v)}
              className="flex items-center gap-2 text-left"
            >
              <div className="flex -space-x-2">
                {memberIds.slice(0, 4).map((id) => {
                  const emp = id === 'me' ? undefined : getEmployeeById(id);
                  return (
                    <span key={id} className="rounded-full ring-2 ring-white/80">
                      <Avatar name={id === 'me' ? 'You' : emp?.name ?? 'M'} style={emp?.avatarStyle ?? 'priya'} size={28} rounded="full" />
                    </span>
                  );
                })}
              </div>
              <span className="text-[12.5px] font-semibold text-[var(--cf-text)]">
                {showMembers ? 'Hide members' : `${memberIds.length} members`}
              </span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setShowMembers(true);
                  setShowAddMember((v) => !v);
                }}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--cf-primary)]"
              >
                <UserPlus className="w-3.5 h-3.5" /> Add
              </button>
            )}
          </div>
          {showMembers && (
            <div className="cf-fade-in space-y-1.5 max-h-40 overflow-y-auto cf-scroll">
              {showAddMember &&
                (addableEmployees.length === 0 ? (
                  <p className="text-[11px] text-[var(--cf-text-muted)]">Everyone is added.</p>
                ) : (
                  addableEmployees.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        addGroupMembers(conv.id, [emp.id]);
                        setShowAddMember(false);
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-[10px] bg-[var(--cf-primary)]/8 text-left"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[var(--cf-primary)]" />
                      <span className="text-xs font-medium text-[var(--cf-text)] truncate">{emp.name}</span>
                    </button>
                  ))
                ))}
              {memberIds.map((id) => {
                const isMe = id === 'me';
                const emp = !isMe ? getEmployeeById(id) : undefined;
                return (
                  <div key={id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => !isMe && startDirectChat(id)}
                      className="flex-1 min-w-0 text-left text-xs font-semibold text-[var(--cf-text)] truncate"
                    >
                      {isMe ? 'You' : emp?.name ?? 'Employee'}
                      {conv.adminIds.includes(id) && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[var(--cf-primary)]">Admin</span>
                      )}
                    </button>
                    {isAdmin && !isMe && (
                      <button
                        type="button"
                        onClick={() => removeGroupMember(conv.id, id)}
                        className="p-1 text-[var(--cf-text-muted)] hover:text-[var(--cf-error)]"
                        aria-label={`Remove ${emp?.name ?? 'member'}`}
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Danger */}
      <div className="mt-auto shrink-0 flex flex-col gap-2.5">
        {conv.type === 'direct' ? (
          <button
            type="button"
            onClick={() => toggleBlockConversation(conv.id)}
            className="cf-press w-full flex items-center justify-center gap-2 py-2.5 rounded-[16px] bg-white/60 border border-[var(--cf-error)]/30 text-[var(--cf-error)] hover:bg-[var(--cf-error)] hover:text-white text-[13px] font-semibold transition-colors"
          >
            <Ban className="w-4 h-4" />
            {conv.isBlocked ? 'Unblock' : 'Block'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className="cf-press w-full flex items-center justify-center gap-2 py-2.5 rounded-[14px] bg-[var(--cf-error)]/10 text-[var(--cf-error)] hover:bg-[var(--cf-error)] hover:text-white text-[13px] font-semibold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Leave group
          </button>
        )}
        {conv.type === 'direct' && (
          <button
            type="button"
            onClick={() => toggleRestrictConversation(conv.id)}
            className="cf-press w-full flex items-center justify-center gap-2 py-2.5 rounded-[16px] bg-white/60 border border-white/80 text-[var(--cf-text)] hover:bg-white/90 text-[13px] font-semibold transition-colors"
          >
            <ShieldAlert className="w-4 h-4" />
            {conv.isRestricted ? 'Unrestrict' : 'Restrict'}
          </button>
        )}
      </div>

        </>
      )}

      <ConfirmDialog
        open={confirmLeave}
        title={`Leave "${conv.name}"?`}
        description="You will be removed from this group."
        confirmLabel="Leave Group"
        destructive
        onConfirm={() => {
          setConfirmLeave(false);
          leaveGroup(conv.id);
        }}
        onCancel={() => setConfirmLeave(false)}
      />

      <ConfirmDialog
        open={confirmClear}
        title="Clear conversation?"
        description="All messages in this chat will be cleared."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          setConfirmClear(false);
          clearConversation(conv.id);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </aside>
  );
};

type SharedKind = 'media' | 'docs' | 'links';
type SharedItem = { msgId: string; senderId: string; timestamp: string; att?: Attachment; url?: string };

const KIND_META: Record<SharedKind, { title: string; empty: string }> = {
  media: { title: 'Media', empty: 'No photos or videos yet' },
  docs: { title: 'Docs', empty: 'No documents yet' },
  links: { title: 'Links', empty: 'No links yet' },
};

const jumpToMessage = (messageId: string) => {
  window.dispatchEvent(new CustomEvent('cf:jump-to-message', { detail: { messageId } }));
};

export const SharedDetail: React.FC<{
  kind: SharedKind;
  items: SharedItem[];
  query: string;
  onQuery: (q: string) => void;
  onBack: () => void;
  nameOf: (senderId: string) => string;
  onOpenAttachment?: (att: Attachment) => void;
  /** Override what happens when a row is tapped (mobile has to leave the info page first). */
  onJump?: (messageId: string) => void;
}> = ({ kind, items, query, onQuery, onBack, nameOf, onJump }) => {
  const q = query.trim().toLowerCase();
  const rows = items.filter((it) => !q || (it.att?.name ?? it.url ?? '').toLowerCase().includes(q));
  const Icon = kind === 'media' ? ImageIcon : kind === 'docs' ? FileText : Link2;

  return (
    <div className="cf-fade-in flex flex-col flex-1 min-h-0 -mt-1">
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="cf-press w-9 h-9 rounded-full bg-white/60 hover:bg-white text-[var(--cf-text)] flex items-center justify-center"
          aria-label="Back"
        >
          <ArrowLeft className="w-[18px] h-[18px]" />
        </button>
        <h3 className="font-display text-lg font-extrabold text-[var(--cf-text)]">{KIND_META[kind].title}</h3>
        <span className="ml-auto text-[13px] font-mono-num text-[var(--cf-text-muted)]">{items.length}</span>
      </div>

      {items.length > 0 && (
        <input
          type="text"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Filter"
          className="mt-3 w-full px-3.5 py-2 rounded-[12px] bg-white/60 border border-white/70 text-[13px] text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/25 shrink-0"
        />
      )}

      <div className="mt-3 flex-1 min-h-0 overflow-y-auto cf-scroll -mr-2 pr-2 space-y-2">
        {rows.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-[var(--cf-text-muted)]">
            <span className="w-12 h-12 rounded-full bg-white/60 flex items-center justify-center text-[var(--cf-primary)]">
              <Icon className="w-5 h-5" />
            </span>
            <p className="text-[13.5px] font-medium">{q ? 'No matches' : KIND_META[kind].empty}</p>
          </div>
        ) : (
          rows.map((it, i) => {
            const title = it.att?.name ?? it.url ?? '';
            const isImage = it.att?.category === 'image';
            return (
              <button
                key={`${it.msgId}-${i}`}
                type="button"
                onClick={() => (onJump ?? jumpToMessage)(it.msgId)}
                className="cf-press group w-full flex items-center gap-3 p-2 rounded-[16px] bg-white/55 hover:bg-white/90 border border-white/70 text-left transition-colors"
                title="Show in chat"
              >
                <span className="w-11 h-11 rounded-[12px] overflow-hidden bg-[var(--cf-primary)]/10 text-[var(--cf-primary)] flex items-center justify-center shrink-0">
                  {isImage && it.att ? (
                    <img src={it.att.url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-[var(--cf-text)] truncate">{title}</span>
                  <span className="block text-[12px] text-[var(--cf-text-muted)] truncate">
                    {nameOf(it.senderId)} · {formatListTimestamp(it.timestamp)}
                    {it.att ? ` · ${formatFileSize(it.att.size)}` : ''}
                  </span>
                </span>
                <CornerDownRight className="w-4 h-4 text-[var(--cf-primary)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
