import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, MessageCircle, Search, UserPlus, Users, X } from 'lucide-react';
import ReflectiveCard from '../components/shared/ReflectiveCard';
import LazyMount from '../components/shared/LazyMount';
import { Avatar } from '../components/shared/Avatar';
import { EmptyState } from '../components/shared/EmptyState';
import { DEPARTMENTS } from '../data/mockData';
import { useApp } from '../store/AppContext';
import { filterAndSortEmployees } from '../utils/chatLogic';

type ShellProps = React.ComponentProps<typeof ReflectiveCard> & { enabled: boolean };
/** WebGL metal card when active; the same box as a plain div while off-screen or still warming up. */
const CardShell: React.FC<ShellProps> = ({ enabled, children, style, ...rest }) =>
  enabled ? (
    <ReflectiveCard style={style} {...rest}>
      {children}
    </ReflectiveCard>
  ) : (
    <div
      className="relative overflow-hidden"
      style={{
        width: 224,
        height: 251.5,
        borderRadius: 22,
        background: 'rgba(255,255,255,0.7)',
        boxShadow: (style as Record<string, string> | undefined)?.['--rc-shadow'] ?? '0 14px 32px -20px rgba(6,98,116,0.4)',
      }}
    >
      {children}
    </div>
  );

export const DesktopContactsView: React.FC = () => {
  const {
    employees,
    startDirectChat,
    createGroup,
  } = useApp();
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [groupName, setGroupName] = useState('');

  const list = useMemo(
    () => filterAndSortEmployees(employees, query, department),
    [department, employees, query]
  );

  const selectedEmp = employees.find((e) => e.id === selectedEmpId);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleQuickGroup = () => {
    if (selectedIds.length === 0) return;
    createGroup({
      name: groupName.trim() || `Team (${selectedIds.length + 1})`,
      description: 'Created from employee directory selection.',
      memberIds: selectedIds,
    });
    setSelectedIds([]);
    setGroupName('');
  };

  return (
    <div className="flex h-full min-h-0">
      {/* Directory list */}
      <section className="flex-1 min-w-0 cf-desktop-card flex flex-col min-h-0 overflow-hidden">
        <div className="p-5 border-b border-[var(--cf-border)] space-y-4 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[var(--cf-text)]">
                Contacts
              </h2>
              <p className="text-xs text-[var(--cf-text-muted)]">
                {list.length} {list.length === 1 ? "person" : "people"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Group name..."
                    className="px-3 py-2 rounded-[12px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-xs text-[var(--cf-text)] w-36 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleQuickGroup}
                    className="cf-btn-shimmer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-gradient-to-r from-[var(--cf-primary)] to-[#18C8E0] text-white text-xs font-semibold hover:from-[var(--cf-primary-deep)] hover:to-[var(--cf-primary)] whitespace-nowrap shadow-[var(--cf-shadow-btn)]"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Create Group ({selectedIds.length})
                  </button>
                </>
              )}
            </div>
          </div>

          {employees.length > 0 && <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--cf-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="w-full pl-10 pr-4 py-2.5 rounded-[14px] bg-[var(--cf-bg)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/25"
              />
            </div>
            <select
              aria-label="Filter by department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-4 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm text-[var(--cf-text)] focus:outline-none"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All' : d}
                </option>
              ))}
            </select>
          </div>}
        </div>

        <div className="flex-1 overflow-y-auto cf-scroll p-4 flex flex-col">
          {list.length === 0 ? (
            <EmptyState
              icon={Users}
              title={employees.length === 0 ? 'No contacts yet' : 'No contacts found'}
              description={
                employees.length === 0
                  ? 'Add a colleague to begin.'
                  : 'Try another search.'
              }
            />
          ) : (
            <div className="grid gap-4 grid-cols-[repeat(auto-fill,224px)] justify-start content-start">
              {list.map((emp, idx) => {
                const isSelected = selectedIds.includes(emp.id);
                const isFocused = selectedEmp?.id === emp.id;
                return (
                  <motion.div
                    layout="position"
                    transition={{ type: 'tween', duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    key={emp.id}
                    style={{ animationDelay: `${Math.min(idx * 28, 220)}ms` }}
                    className="cf-list-item"
                  >
                  <LazyMount width={224} height={251.5} radius={22}>
                  {(gl) => (
                  <CardShell enabled={gl}
                    theme="light"
                    width={224}
                    height={251.5}
                    radius={22}
                    tint="#ffffff"
                    metalness={0.35}
                    roughness={0.25}
                    blurStrength={8}
                    warp={0.5}
                    shine={1}
                    glare={0.45}
                    bevel={3}
                    tiltStrength={7}
                    intro={false}
                    style={{
                      '--rc-pad': '0px',
                      '--rc-base': 'rgba(255,255,255,0.7)',
                      '--rc-shadow': isFocused || isSelected
                        ? '0 14px 32px -18px rgba(6,98,116,0.55), 0 0 0 2px rgba(11,169,196,0.6)'
                        : '0 14px 32px -20px rgba(6,98,116,0.4)',
                    } as React.CSSProperties}
                  >
                  <div
                    className="h-full flex flex-col items-center text-center"
                    style={{ padding: '24px 16px 16px' }}
                  >
                    {!emp.needsSetup && <button
                      type="button"
                      onClick={() => toggleSelect(emp.id)}
                      className={`cf-press absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center border transition-colors ${
                        isSelected
                          ? 'bg-[var(--cf-primary)] border-[var(--cf-primary)] text-white'
                          : 'border-[var(--cf-border)] bg-white/70 text-transparent hover:border-[var(--cf-primary)]'
                      }`}
                      aria-label={`Select ${emp.name} for group`}
                      title="Add to group"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>}
                    <button
                      type="button"
                      onClick={() => setSelectedEmpId(emp.id === selectedEmpId ? '' : emp.id)}
                      className="flex flex-col items-center w-full min-w-0"
                    >
                      <Avatar
                        name={emp.name}
                        style={emp.avatarStyle}
                        color={emp.avatarColor}
                        size={76}
                        rounded="full"
                        isOnline={emp.isOnline}
                        showStatus
                        hoverZoom
                      />
                      <p className="mt-3 text-base font-bold text-[var(--cf-text)] truncate w-full">
                        {emp.name}
                      </p>
                      <p className="text-[13px] text-[var(--cf-text-muted)] truncate w-full">
                        {emp.designation}
                      </p>
                      <span className="mt-2 px-2.5 py-0.5 rounded-full bg-[var(--cf-primary)]/10 text-[var(--cf-primary-deep)] text-[11px] font-semibold">
                        {emp.department}
                      </span>
                    </button>
                    {emp.needsSetup ? (
                      <span className="mt-4 w-full inline-flex items-center justify-center py-2 rounded-[12px] bg-amber-500/15 text-amber-700 text-[13px] font-bold">
                        Needs setup
                      </span>
                    ) : (
                    <button
                      type="button"
                      onClick={() => startDirectChat(emp.id)}
                      className="cf-press mt-4 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-[12px] bg-gradient-to-r from-[var(--cf-primary)] to-[#18C8E0] text-white text-[13px] font-semibold shadow-[var(--cf-shadow-btn)]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Message
                    </button>
                    )}
                  </div>
                  </CardShell>
                  )}
                  </LazyMount>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Selected profile pane */}
      <AnimatePresence initial={false}>
        {selectedEmp && (
          <motion.div
            key="details"
            initial={{ width: 0, opacity: 0, marginLeft: 0 }}
            animate={{ width: 360, opacity: 1, marginLeft: 16 }}
            exit={{ width: 0, opacity: 0, marginLeft: 0 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="shrink-0 overflow-hidden h-full hidden xl:block will-change-[width]"
          >
      <aside className="w-[360px] h-full cf-desktop-card p-6 overflow-y-auto cf-scroll flex flex-col">
        {selectedEmp ? (
          <div key={selectedEmp.id} className="text-center cf-fade-in relative">
            <button
              type="button"
              onClick={() => setSelectedEmpId('')}
              aria-label="Close details"
              className="cf-press absolute -top-2 -right-2 w-8 h-8 rounded-full hover:bg-white/60 text-[var(--cf-text-muted)] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex justify-center mb-4">
              <Avatar
                name={selectedEmp.name}
                style={selectedEmp.avatarStyle}
                color={selectedEmp.avatarColor}
                size={112}
                rounded="3xl"
                isOnline={selectedEmp.isOnline}
                showStatus
                hoverZoom
              />
            </div>
            <h3 className="font-display text-2xl font-extrabold text-[var(--cf-text)]">
              {selectedEmp.name}
            </h3>
            <p className="text-xs text-[var(--cf-primary)] font-semibold mt-0.5">
              {selectedEmp.designation}
            </p>
            <p className="text-xs text-[var(--cf-text-muted)] mt-1">
              {selectedEmp.isOnline ? 'Online' : selectedEmp.lastSeen}
            </p>

            {selectedEmp.needsSetup ? (
              <p className="mt-5 w-full py-2.5 rounded-[14px] bg-amber-500/15 text-amber-700 text-sm font-bold">
                Needs setup · no login yet
              </p>
            ) : (
            <button
              type="button"
              onClick={() => startDirectChat(selectedEmp.id)}
              className="cf-btn-shimmer mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[14px] bg-gradient-to-r from-[var(--cf-primary)] to-[#18C8E0] hover:from-[var(--cf-primary-deep)] hover:to-[var(--cf-primary)] text-white text-sm font-semibold shadow-[var(--cf-shadow-btn)]"
            >
              <MessageCircle className="w-4 h-4" />
              Message
            </button>
            )}

            <div className="mt-6 pt-5 border-t border-[var(--cf-border)] text-left space-y-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--cf-text-muted)] mb-0.5">About</p>
                <p className="text-[var(--cf-text)] leading-relaxed">{selectedEmp.about}</p>
              </div>
              <div>
                <p className="font-semibold text-[var(--cf-text-muted)] mb-0.5">Department</p>
                <p className="text-[var(--cf-text)]">{selectedEmp.department}</p>
              </div>
              {selectedEmp.employeeId && (
                <div>
                  <p className="font-semibold text-[var(--cf-text-muted)] mb-0.5">ID</p>
                  <p className="font-mono-num text-[var(--cf-text)]">{selectedEmp.employeeId}</p>
                </div>
              )}
              {selectedEmp.phone && (
                <div>
                  <p className="font-semibold text-[var(--cf-text-muted)] mb-0.5">Mobile</p>
                  <p className="font-mono-num text-[var(--cf-text)]">{selectedEmp.phone}</p>
                </div>
              )}
              {selectedEmp.email && (
                <div>
                  <p className="font-semibold text-[var(--cf-text-muted)] mb-0.5">Email</p>
                  <p className="text-[var(--cf-text)]">{selectedEmp.email}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              compact
              icon={UserPlus}
              title="No contact selected"
              description="Add colleagues to view their details and start messaging."
            />
          </div>
        )}
      </aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
