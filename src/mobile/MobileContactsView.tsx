import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Building2, FileText, Hash, Mail, MessageCircle, Phone, Search, Users } from 'lucide-react';
import { Avatar } from '../components/shared/Avatar';
import { EmptyState } from '../components/shared/EmptyState';
import { useApp } from '../store/AppContext';
import { filterAndSortEmployees } from '../utils/chatLogic';

interface MobileContactsViewProps {
  onOpenChat: (convId: string) => void;
}

export const MobileContactsView: React.FC<MobileContactsViewProps> = ({ onOpenChat }) => {
  const { employees, startDirectChat } = useApp();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const openEmp = openId ? employees.find((e) => e.id === openId) : undefined;

  const list = useMemo(() => filterAndSortEmployees(employees, query, 'All'), [employees, query]);

  return (
    <div className="relative flex flex-col h-full min-h-0">
      <div className="px-4 pt-3 pb-3 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--cf-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search employees..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white shadow-[0_6px_16px_-10px_rgba(3,60,75,0.5)] text-sm text-[var(--cf-text)] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto cf-scroll pb-28 px-4">
        {list.length === 0 ? (
          <EmptyState
            icon={Users}
            title={employees.length === 0 ? 'No contacts yet' : 'No contacts found'}
            description={
              employees.length === 0
                ? 'Add colleagues to start chatting or building team groups.'
                : 'Try a different search term.'
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 pt-1">
            {list.map((emp, idx) => (
              <div
                key={emp.id}
                style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}
                className="cf-list-item flex flex-col items-center text-center px-3 pt-4 pb-3.5 rounded-[22px] bg-white border border-white shadow-[0_12px_28px_-12px_rgba(3,60,75,0.55)] min-w-0"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(emp.id)}
                  className="flex flex-col items-center w-full min-w-0 cf-press"
                  aria-label={`Open ${emp.name}`}
                >
                  <motion.div layoutId={`cav-${emp.id}`} style={{ borderRadius: 9999 }}>
                    <Avatar
                      name={emp.name}
                      style={emp.avatarStyle}
                      color={emp.avatarColor}
                      src={emp.avatarUrl}
                      size={96}
                      rounded="full"
                      isOnline={emp.isOnline}
                      showStatus
                    />
                  </motion.div>
                  <p className="mt-3 text-[14px] font-bold text-[var(--cf-text)] truncate w-full">{emp.name}</p>
                  <p className="text-xs text-[#3F6670] truncate w-full">{emp.designation}</p>
                  <span className="mt-1 px-2 py-px rounded-full bg-[var(--cf-primary)]/10 text-[#05505F] text-xs font-bold max-w-full truncate">
                    {emp.department}
                  </span>
                </button>
                {emp.needsSetup ? (
                  <span className="mt-2.5 w-full inline-flex items-center justify-center py-2.5 rounded-[14px] bg-amber-500/15 text-amber-700 text-xs font-bold">
                    Needs setup
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const cid = startDirectChat(emp.id);
                      if (cid) onOpenChat(cid);
                    }}
                    className="cf-press mt-2.5 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-[14px] bg-gradient-to-r from-[#067A8F] to-[#0AA3BE] text-white text-sm font-bold shadow-[var(--cf-shadow-btn)]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Message
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {openEmp && (
          <motion.div
            key="profile"
            className="absolute inset-0 z-10 flex flex-col bg-gradient-to-b from-[#E6FBF6] to-[#BFE6EE] overflow-y-auto cf-scroll pb-28"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <div className="px-4 pt-3">
              <motion.button
                type="button"
                onClick={() => setOpenId(null)}
                aria-label="Back to contacts"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0, transition: { delay: 0.15 } }}
                exit={{ opacity: 0 }}
                className="cf-press w-10 h-10 rounded-full bg-white/80 shadow-[0_6px_16px_-8px_rgba(5,98,116,0.5)] flex items-center justify-center text-[var(--cf-text)]"
              >
                <ArrowLeft className="w-5 h-5" />
              </motion.button>
            </div>

            <div className="flex flex-col items-center px-5 pt-2">
              <motion.div
                layoutId={`cav-${openEmp.id}`}
                style={{ borderRadius: 9999 }}
                transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                className="shadow-[0_20px_40px_-16px_rgba(5,98,116,0.55)]"
              >
                <Avatar
                  name={openEmp.name}
                  style={openEmp.avatarStyle}
                  color={openEmp.avatarColor}
                  src={openEmp.avatarUrl}
                  size={140}
                  rounded="full"
                  isOnline={openEmp.isOnline}
                  showStatus
                />
              </motion.div>

              <motion.div
                className="w-full flex flex-col items-center"
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { delayChildren: 0.18, staggerChildren: 0.06 } } }}
              >
                {[
                  <div key="h" className="text-center mt-4">
                    <h3 className="font-display text-2xl font-extrabold text-[var(--cf-text)]">{openEmp.name}</h3>
                    <p className="text-sm text-[var(--cf-primary)] font-semibold mt-0.5">{openEmp.designation}</p>
                    <p className="text-xs text-[var(--cf-text-muted)] mt-1">
                      {openEmp.isOnline ? 'Online' : openEmp.lastSeen || 'Offline'}
                    </p>
                  </div>,
                  openEmp.needsSetup ? (
                    <p key="a" className="mt-4 w-full py-3 rounded-[16px] bg-amber-500/15 text-amber-700 text-sm font-bold text-center">
                      Needs setup · no login yet
                    </p>
                  ) : (
                    <button
                      key="a"
                      type="button"
                      onClick={() => {
                        const cid = startDirectChat(openEmp.id);
                        if (cid) onOpenChat(cid);
                      }}
                      className="cf-btn-shimmer cf-press mt-4 w-full inline-flex items-center justify-center gap-2 py-3 rounded-[16px] bg-gradient-to-r from-[var(--cf-primary)] to-[#18C8E0] text-white text-sm font-semibold shadow-[var(--cf-shadow-btn)]"
                    >
                      <MessageCircle className="w-4 h-4" /> Message
                    </button>
                  ),
                  <div key="t" className="mt-4 w-full rounded-[22px] bg-white/75 border border-white/80 divide-y divide-[var(--cf-border)]/70 shadow-[0_10px_26px_-16px_rgba(5,98,116,0.4)]">
                    {[
                      { icon: FileText, label: 'About', value: openEmp.about },
                      { icon: Building2, label: 'Department', value: openEmp.department },
                      { icon: Hash, label: 'Employee ID', value: openEmp.employeeId },
                      { icon: Phone, label: 'Mobile', value: openEmp.phone },
                      { icon: Mail, label: 'Email', value: openEmp.email },
                    ].map((r) => (
                      <div key={r.label} className="flex items-start gap-3 px-4 py-3">
                        <span className="w-9 h-9 rounded-[12px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center shrink-0">
                          <r.icon className="w-[17px] h-[17px]" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cf-text-muted)]">{r.label}</p>
                          <p className={`text-sm break-words ${r.value ? 'text-[var(--cf-text)] font-medium' : 'text-[var(--cf-text-muted)]/70 italic'}`}>
                            {r.value || 'Not entered'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>,
                ].map((el, i) => (
                  <motion.div
                    key={i}
                    className="w-full flex flex-col items-center"
                    variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } }}
                  >
                    {el}
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
