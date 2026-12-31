import { canAutoFocus } from '../../utils/canAutoFocus';
import React, { useMemo, useState } from 'react';
import { MessageCircle, Search, Users, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { filterAndSortEmployees } from '../../utils/chatLogic';
import { Avatar } from './Avatar';
import AnimatedList from './AnimatedList';

export const NewChatModal: React.FC = () => {
  const {
    showNewChatModal,
    setShowNewChatModal,
    setShowNewGroupModal,
    employees,
    startDirectChat,
  } = useApp();
  const [query, setQuery] = useState('');

  const list = useMemo(() => filterAndSortEmployees(employees, query, 'All'), [employees, query]);

  if (!showNewChatModal) return null;

  const showGroupRow = query.trim() === '';
  const rows = [
    ...(showGroupRow ? [{ id: '__group', title: 'New group' }] : []),
    ...list.map((e) => ({ id: e.id, title: e.name })),
  ];
  const offset = showGroupRow ? 1 : 0;

  return (
    <div
      className="cf-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Start new conversation"
      onClick={() => setShowNewChatModal(false)}
    >
      <div
        className="cf-scale-pop w-full max-w-[460px] rounded-[30px] cf-glass-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h3 className="font-display text-xl font-extrabold text-[var(--cf-text)]">New chat</h3>
          <button
            type="button"
            onClick={() => setShowNewChatModal(false)}
            className="cf-press w-9 h-9 rounded-full hover:bg-white/60 text-[var(--cf-text-muted)] flex items-center justify-center"
            aria-label="Close new chat modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-[var(--cf-primary)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus={canAutoFocus()}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full pl-11 pr-4 py-3 rounded-[16px] bg-white/70 border border-white/80 text-[15px] text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
            />
          </div>

          {list.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-display text-base font-semibold text-[var(--cf-text)]">
                {employees.length === 0 ? 'No contacts yet' : 'No matches'}
              </p>
            </div>
          ) : (
            <AnimatedList
              key={query}
              frame={false}
              theme="light"
              accentColor="#0BA9C4"
              width="100%"
              maxHeight={390}
              gap={4}
              radius={18}
              stagger={0.04}
              fadeSize={24}
              items={rows}
              onItemSelect={(_, index) => {
                if (showGroupRow && index === 0) {
                  setShowNewChatModal(false);
                  setShowNewGroupModal(true);
                  return;
                }
                const emp = list[index - offset];
                if (!emp) return;
                if (emp.needsSetup) {
                  startDirectChat(emp.id); // shows the "needs setup" notice
                  return;
                }
                startDirectChat(emp.id);
                setShowNewChatModal(false);
              }}
              style={{
                '--al-tile': 'transparent',
                '--al-tile-shadow': 'none',
                '--al-tile-edge': 'transparent',
                '--al-tile-highlight': 'transparent',
                '--al-ink': 'var(--cf-text)',
                '--al-muted': 'var(--cf-text-muted)',
              } as React.CSSProperties}
              renderItem={(_, index, isSelected) => {
                const isGroupRow = showGroupRow && index === 0;
                const emp = isGroupRow ? undefined : list[index - offset];
                const action = (
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                      isSelected
                        ? 'bg-[var(--cf-primary)] text-white shadow-[var(--cf-shadow-btn)] scale-100 opacity-100'
                        : 'bg-white/70 text-[var(--cf-primary)] scale-90 opacity-70'
                    }`}
                  >
                    {isGroupRow ? <Users className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
                  </span>
                );
                if (isGroupRow) {
                  return (
                    <>
                      <span className="w-[46px] h-[46px] rounded-full bg-gradient-to-br from-[var(--cf-primary)] to-[#18C8E0] text-white flex items-center justify-center shrink-0 shadow-[var(--cf-shadow-btn)]">
                        <Users className="w-5 h-5" />
                      </span>
                      <span className="min-w-0 flex-1 text-[15px] font-bold text-[var(--cf-text)]">New group</span>
                      {action}
                    </>
                  );
                }
                if (!emp) return null;
                return (
                  <>
                    <Avatar
                      name={emp.name}
                      style={emp.avatarStyle}
                      color={emp.avatarColor}
                      size={46}
                      rounded="full"
                      isOnline={emp.isOnline}
                      showStatus
                    />
                    <span className="min-w-0 flex-1 flex flex-col">
                      <span className="text-[15px] font-bold text-[var(--cf-text)] truncate">{emp.name}</span>
                      <span className="text-[13px] text-[var(--cf-text-muted)] truncate">{emp.designation}</span>
                    </span>
                    {emp.needsSetup ? (
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 text-[11px] font-bold whitespace-nowrap">
                        Needs setup
                      </span>
                    ) : (
                      action
                    )}
                  </>
                );
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
