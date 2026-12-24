import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Ban,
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
} from 'lucide-react';
import { Avatar } from '../components/shared/Avatar';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { SharedDetail } from '../desktop/DesktopContactPanel';
import { useApp } from '../store/AppContext';
import type { Attachment } from '../types';
import { extractUrls } from '../utils/chatLogic';

interface MobileContactViewProps {
  conversationId: string;
  onBack: () => void;
  onLeaveDone: () => void;
}

export const MobileContactView: React.FC<MobileContactViewProps> = ({
  conversationId,
  onBack,
  onLeaveDone,
}) => {
  const {
    conversations,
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
    startDirectChat,
  } = useApp();

  const [sharedTab, setSharedTab] = useState<'media' | 'docs' | 'links' | null>(null);
  const [sharedQuery, setSharedQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const conv = conversations.find((c) => c.id === conversationId);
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
    return { media: media.reverse(), docs: docs.reverse(), links: links.reverse() };
  }, [messages]);

  if (!conv) return null;

  const isGroup = conv.type === 'group';
  const isAdmin = conv.adminIds.includes('me');
  const memberIds = conv.participantIds;
  const addable = employees.filter((e) => !e.needsSetup && !memberIds.includes(e.id));

  const jump = (messageId: string) => {
    onBack();
    window.setTimeout(
      () => window.dispatchEvent(new CustomEvent('cf:jump-to-message', { detail: { messageId } })),
      380
    );
  };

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
      className={`cf-press flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-[18px] border text-[12.5px] font-semibold transition-colors ${
        danger
          ? 'bg-white/60 border-white/80 text-[var(--cf-error)]'
          : active
          ? 'bg-[var(--cf-primary)] border-[var(--cf-primary)] text-white shadow-[var(--cf-shadow-btn)]'
          : 'bg-white/60 border-white/80 text-[var(--cf-text)]'
      }`}
    >
      <Icon className="w-5 h-5" />
      {label}
    </button>
  );

  const counts: Array<{ id: 'media' | 'docs' | 'links'; label: string; n: number; Icon: typeof FileText }> = [
    { id: 'media', label: 'Media', n: shared.media.length, Icon: ImageIcon },
    { id: 'docs', label: 'Docs', n: shared.docs.length, Icon: FileText },
    { id: 'links', label: 'Links', n: shared.links.length, Icon: Link2 },
  ];

  const detailRows: Array<[string, string | undefined, boolean]> = [
    ['ID', peer?.employeeId, true],
    ['Mobile', peer?.phone, true],
    ['Email', peer?.email, false],
  ];

  return (
    <div className="cf-mobile-slide-in flex flex-col h-full bg-[var(--cf-bg)]">
      <header className="cf-mobile-header flex items-center gap-2 px-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[var(--cf-text)]"
          aria-label="Back to chat"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-base font-bold text-[var(--cf-text)]">
          {isGroup ? 'Group Info' : 'Contact Info'}
        </h2>
      </header>

      {sharedTab ? (
        <div className="flex-1 min-h-0 flex flex-col p-4">
          <SharedDetail
            kind={sharedTab}
            items={shared[sharedTab]}
            query={sharedQuery}
            onQuery={setSharedQuery}
            onBack={() => setSharedTab(null)}
            nameOf={(id) => (id === 'me' ? 'You' : getEmployeeById(id)?.name ?? conv.name)}
            onJump={jump}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto cf-scroll p-4 space-y-3.5">
          {/* Profile */}
          <div className="cf-scale-pop flex flex-col items-center text-center pt-1">
            <Avatar
              name={conv.name}
              style={conv.avatarStyle}
              color={conv.avatarColor}
              src={conv.avatarUrl}
              size={96}
              rounded="full"
              isOnline={peer?.isOnline}
              showStatus={!isGroup}
            />
            <h3 className="font-display text-xl font-extrabold text-[var(--cf-text)] mt-3 leading-tight">
              {conv.name}
            </h3>
            <p className="text-[13px] text-[var(--cf-text-muted)]">
              {isGroup
                ? `${memberIds.length} members`
                : peer?.isOnline
                ? 'Online'
                : peer?.lastSeen ?? 'Offline'}
            </p>
            {!isGroup && (
              <div className="flex flex-wrap justify-center gap-1.5 mt-2.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    peer?.designation
                      ? 'bg-[var(--cf-primary)]/10 text-[var(--cf-primary-deep)]'
                      : 'bg-white/50 text-[var(--cf-text-muted)] italic font-medium'
                  }`}
                >
                  {peer?.designation || 'Role not entered'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    peer?.department
                      ? 'bg-white/60 text-[var(--cf-text-muted)]'
                      : 'bg-white/50 text-[var(--cf-text-muted)] italic font-medium'
                  }`}
                >
                  {peer?.department || 'Team not entered'}
                </span>
              </div>
            )}
            {isGroup && conv.description && (
              <p className="text-[13px] text-[var(--cf-text-muted)] mt-2 max-w-[300px]">{conv.description}</p>
            )}
          </div>

          {/* Contact details */}
          {!isGroup && (
            <div className="rounded-[18px] bg-white/55 border border-white/70 px-4 py-3 text-[13px] space-y-1.5">
              {detailRows.map(([label, value, mono]) => (
                <div key={label} className="flex justify-between gap-3">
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

          {/* Options */}
          <div className="grid grid-cols-2 gap-2.5">
            {tile(conv.isPinned, Pin, conv.isPinned ? 'Pinned' : 'Pin', () => togglePinConversation(conv.id))}
            {tile(conv.isMuted, BellOff, conv.isMuted ? 'Muted' : 'Mute', () => toggleMuteConversation(conv.id))}
            {tile(conv.isArchived, Archive, conv.isArchived ? 'Archived' : 'Archive', () => toggleArchiveConversation(conv.id))}
            {tile(false, Trash2, 'Clear chat', () => setConfirmClear(true), true)}
          </div>

          {/* Shared */}
          <div className="grid grid-cols-3 gap-2.5">
            {counts.map(({ id, label, n, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSharedQuery('');
                  setSharedTab(id);
                }}
                className="cf-press flex flex-col items-center justify-center py-3 rounded-[18px] border bg-white/55 border-white/70 text-[12px] font-semibold text-[var(--cf-text-muted)]"
              >
                <Icon className="w-[18px] h-[18px] mb-0.5" />
                <span className="font-mono-num text-[15px] text-[var(--cf-text)]">{n}</span>
                {label}
              </button>
            ))}
          </div>

          {/* Group members */}
          {isGroup && (
            <div className="rounded-[20px] bg-white/55 border border-white/70 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-[13px] font-bold text-[var(--cf-text)]">{memberIds.length} members</h4>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowAdd((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--cf-primary)]"
                  >
                    <UserPlus className="w-4 h-4" /> {showAdd ? 'Done' : 'Add'}
                  </button>
                )}
              </div>
              {showAdd && (
                <div className="mb-2 space-y-1 max-h-40 overflow-y-auto cf-scroll">
                  {addable.length === 0 ? (
                    <p className="text-xs text-[var(--cf-text-muted)]">Everyone is added.</p>
                  ) : (
                    addable.map((emp) => (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => {
                          addGroupMembers(conv.id, [emp.id]);
                          setShowAdd(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2 py-2 rounded-[12px] bg-[var(--cf-primary)]/8 text-left"
                      >
                        <Avatar name={emp.name} style={emp.avatarStyle} src={emp.avatarUrl} size={28} rounded="full" />
                        <span className="text-[13px] font-medium text-[var(--cf-text)] truncate">{emp.name}</span>
                        <UserPlus className="w-4 h-4 text-[var(--cf-primary)] ml-auto" />
                      </button>
                    ))
                  )}
                </div>
              )}
              <div className="space-y-0.5">
                {memberIds.map((id) => {
                  const isMe = id === 'me';
                  const emp = !isMe ? getEmployeeById(id) : undefined;
                  return (
                    <div key={id} className="flex items-center gap-2.5 py-1.5">
                      <Avatar
                        name={isMe ? 'You' : emp?.name ?? 'M'}
                        style={emp?.avatarStyle ?? 'priya'}
                        src={emp?.avatarUrl}
                        size={32}
                        rounded="full"
                      />
                      <button
                        type="button"
                        onClick={() => !isMe && startDirectChat(id)}
                        className="flex-1 min-w-0 text-left text-[13.5px] font-semibold text-[var(--cf-text)] truncate"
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
                          className="w-9 h-9 flex items-center justify-center text-[var(--cf-text-muted)] active:text-[var(--cf-error)]"
                          aria-label={`Remove ${emp?.name ?? 'member'}`}
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Danger zone */}
          <div className="space-y-2.5 pt-1 pb-4">
            {isGroup ? (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                className="cf-press w-full flex items-center justify-center gap-2 py-3 rounded-[16px] bg-white/60 border border-[var(--cf-error)]/30 text-[var(--cf-error)] text-[14px] font-semibold"
              >
                <LogOut className="w-4 h-4" /> Leave group
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => toggleBlockConversation(conv.id)}
                  className="cf-press w-full flex items-center justify-center gap-2 py-3 rounded-[16px] bg-white/60 border border-[var(--cf-error)]/30 text-[var(--cf-error)] text-[14px] font-semibold"
                >
                  <Ban className="w-4 h-4" /> {conv.isBlocked ? 'Unblock' : 'Block'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleRestrictConversation(conv.id)}
                  className="cf-press w-full flex items-center justify-center gap-2 py-3 rounded-[16px] bg-white/60 border border-white/80 text-[var(--cf-text)] text-[14px] font-semibold"
                >
                  <ShieldAlert className="w-4 h-4" /> {conv.isRestricted ? 'Unrestrict' : 'Restrict'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLeave}
        title={`Leave "${conv.name}"?`}
        description="You will be removed from this group."
        confirmLabel="Leave group"
        destructive
        icon={LogOut}
        onConfirm={() => {
          setConfirmLeave(false);
          leaveGroup(conv.id);
          onLeaveDone();
        }}
        onCancel={() => setConfirmLeave(false)}
      />
      <ConfirmDialog
        open={confirmClear}
        title="Clear conversation?"
        description="All messages in this chat will be cleared."
        confirmLabel="Clear"
        destructive
        icon={Trash2}
        onConfirm={() => {
          setConfirmClear(false);
          clearConversation(conv.id);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};
