import { canAutoFocus } from '../../utils/canAutoFocus';
import React, { useMemo, useState } from 'react';
import { FileText, MessageSquare, Search, Users, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Avatar } from './Avatar';
import { formatFileSize, formatListTimestamp } from '../../utils/chatLogic';

export const GlobalSearchModal: React.FC = () => {
  const {
    showGlobalSearch,
    setShowGlobalSearch,
    employees,
    conversations,
    messagesByConv,
    startDirectChat,
    selectConversation,
    setActiveSection,
    setPreviewAttachment,
  } = useApp();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedEmployees = employees.filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q)
    );
    const matchedConvs = conversations.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q)
    );
    const matchedMessages: Array<{ convId: string; convName: string; text: string; timestamp: string; id: string }> = [];
    const matchedFiles: Array<{ convId: string; convName: string; att: (typeof messagesByConv)[string][number]['attachments'][number] }> = [];

    for (const conv of conversations) {
      const msgs = messagesByConv[conv.id] ?? [];
      for (const m of msgs) {
        if (m.isDeleted || m.systemEvent) continue;
        if (q && m.text.toLowerCase().includes(q)) {
          matchedMessages.push({
            id: m.id,
            convId: conv.id,
            convName: conv.name,
            text: m.text,
            timestamp: m.timestamp,
          });
        }
        for (const att of m.attachments) {
          if (!q || att.name.toLowerCase().includes(q) || att.extension.toLowerCase().includes(q)) {
            matchedFiles.push({ convId: conv.id, convName: conv.name, att });
          }
        }
      }
    }

    return {
      employees: matchedEmployees.slice(0, 5),
      convs: matchedConvs.slice(0, 5),
      messages: matchedMessages.slice(0, 6),
      files: matchedFiles.slice(0, 5),
    };
  }, [conversations, employees, messagesByConv, query]);

  if (!showGlobalSearch) return null;

  const hasAny =
    results.employees.length +
      results.convs.length +
      results.messages.length +
      results.files.length >
    0;

  return (
    <div
      className="cf-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/30 backdrop-blur-xs p-4 pt-16"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={() => setShowGlobalSearch(false)}
    >
      <div
        className="cf-scale-pop w-full max-w-2xl rounded-[26px] cf-glass-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-[var(--cf-border)]">
          <Search className="w-5 h-5 text-[var(--cf-primary)] shrink-0" />
          <input
            type="text"
            autoFocus={canAutoFocus()}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search employees, chats, groups, messages, or files..."
            className="flex-1 bg-transparent text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowGlobalSearch(false)}
            className="w-8 h-8 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto cf-scroll p-4 space-y-5">
          {!hasAny && (
            <div className="py-10 text-center">
              <p className="font-display text-sm font-semibold text-[var(--cf-text)]">
                No results for “{query}”
              </p>
              <p className="text-xs text-[var(--cf-text-muted)] mt-1">
                Try searching by employee name, department, file name, or message keyword.
              </p>
            </div>
          )}

          {results.convs.length > 0 && (
            <section>
              <h4 className="text-[11px] font-semibold text-[var(--cf-text-muted)] px-2 mb-2 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> Conversations & Groups
              </h4>
              <div className="space-y-1">
                {results.convs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(c.type === 'group' ? 'groups' : 'chats');
                      selectConversation(c.id);
                      setShowGlobalSearch(false);
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-[14px] hover:bg-[var(--cf-lavender)]/70 transition-colors text-left"
                  >
                    <Avatar name={c.name} style={c.avatarStyle} color={c.avatarColor} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--cf-text)] truncate">{c.name}</p>
                      <p className="text-xs text-[var(--cf-text-muted)] truncate">
                        {c.type === 'group' ? `${c.participantIds.length} members` : 'Direct message'}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num text-[var(--cf-text-muted)]">
                      {formatListTimestamp(c.updatedAt)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.employees.length > 0 && (
            <section>
              <h4 className="text-[11px] font-semibold text-[var(--cf-text-muted)] px-2 mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Employees
              </h4>
              <div className="space-y-1">
                {results.employees.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      startDirectChat(e.id);
                      setShowGlobalSearch(false);
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-[14px] hover:bg-[var(--cf-lavender)]/70 transition-colors text-left"
                  >
                    <Avatar
                      name={e.name}
                      style={e.avatarStyle}
                      color={e.avatarColor}
                      size={36}
                      isOnline={e.isOnline}
                      showStatus
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[var(--cf-text)] truncate">{e.name}</p>
                      <p className="text-xs text-[var(--cf-text-muted)] truncate">
                        {e.designation} · {e.department}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num text-[var(--cf-text-muted)]">
                      {e.employeeId}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.messages.length > 0 && (
            <section>
              <h4 className="text-[11px] font-semibold text-[var(--cf-text-muted)] px-2 mb-2">
                Messages
              </h4>
              <div className="space-y-1">
                {results.messages.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setActiveSection('chats');
                      selectConversation(m.convId);
                      setShowGlobalSearch(false);
                    }}
                    className="w-full flex flex-col px-3 py-2 rounded-[14px] hover:bg-[var(--cf-lavender)]/70 transition-colors text-left"
                  >
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-xs font-semibold text-[var(--cf-primary)]">{m.convName}</span>
                      <span className="text-[11px] font-mono-num text-[var(--cf-text-muted)]">
                        {formatListTimestamp(m.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--cf-text)] line-clamp-2 mt-0.5">{m.text}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.files.length > 0 && (
            <section>
              <h4 className="text-[11px] font-semibold text-[var(--cf-text-muted)] px-2 mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Shared Files
              </h4>
              <div className="space-y-1">
                {results.files.map(({ att, convName }) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => {
                      setPreviewAttachment(att);
                      setShowGlobalSearch(false);
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-[14px] hover:bg-[var(--cf-lavender)]/70 transition-colors text-left"
                  >
                    <div className="w-9 h-9 rounded-[11px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center text-[10px] font-bold uppercase shrink-0">
                      {att.extension}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--cf-text)] truncate">{att.name}</p>
                      <p className="text-xs text-[var(--cf-text-muted)] truncate">
                        In {convName} · {formatFileSize(att.size)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
