import React, { useMemo, useRef, useState } from 'react';
import { Camera, Check, Search, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { filterAndSortEmployees } from '../../utils/chatLogic';
import { Avatar } from './Avatar';

export const NewGroupModal: React.FC = () => {
  const { showNewGroupModal, setShowNewGroupModal, employees, createGroup } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useMemo(
    () => filterAndSortEmployees(employees.filter((e) => !e.needsSetup), query, 'All'),
    [employees, query]
  );

  if (!showNewGroupModal) return null;

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUrl(URL.createObjectURL(file));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a group name.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one employee to add.');
      return;
    }
    createGroup({ name, description, memberIds: selectedIds, avatarUrl });
    setName('');
    setDescription('');
    setSelectedIds([]);
    setAvatarUrl(undefined);
    setError('');
    setShowNewGroupModal(false);
  };

  return (
    <div
      className="cf-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create new group"
      onClick={() => setShowNewGroupModal(false)}
    >
      <form
        onSubmit={handleSubmit}
        className="cf-scale-pop w-full max-w-md rounded-[26px] cf-glass-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--cf-border)]">
          <h3 className="font-display text-base font-bold text-[var(--cf-text)]">Create Group</h3>
          <button
            type="button"
            onClick={() => setShowNewGroupModal(false)}
            className="w-8 h-8 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
            aria-label="Close create group modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-16 h-16 rounded-[20px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center overflow-hidden shrink-0 hover:opacity-90 transition-opacity"
              aria-label="Upload group icon"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Group avatar" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-6 h-6" />
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
            <div className="flex-1 space-y-2">
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Group name (e.g. Engineering Leads)"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--cf-bg)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description (optional)"
                className="w-full px-3.5 py-2 rounded-[14px] bg-[var(--cf-bg)] text-xs text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
              />
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[var(--cf-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Select members (${selectedIds.length} selected)`}
              className="w-full pl-10 pr-4 py-2 rounded-[14px] bg-[var(--cf-bg)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
            />
          </div>

          <div className="max-h-56 overflow-y-auto cf-scroll space-y-1">
            {list.map((emp) => {
              const checked = selectedIds.includes(emp.id);
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => {
                    toggleMember(emp.id);
                    setError('');
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-[14px] transition-colors text-left ${
                    checked ? 'bg-[var(--cf-lavender)]/80' : 'hover:bg-[var(--cf-bg)]'
                  }`}
                >
                  <Avatar name={emp.name} style={emp.avatarStyle} color={emp.avatarColor} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--cf-text)] truncate">{emp.name}</p>
                    <p className="text-xs text-[var(--cf-text-muted)] truncate">{emp.department}</p>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
                      checked
                        ? 'bg-[var(--cf-primary)] border-[var(--cf-primary)] text-white'
                        : 'border-[var(--cf-border)] bg-[var(--cf-surface)]'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {error && <p className="text-xs font-medium text-[var(--cf-error)]">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowNewGroupModal(false)}
              className="px-4 py-2 rounded-[14px] text-sm font-medium text-[var(--cf-text-muted)] hover:bg-[var(--cf-bg)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cf-btn-shimmer px-5 py-2.5 rounded-[14px] bg-gradient-to-r from-[var(--cf-primary)] to-[#18C8E0] hover:from-[var(--cf-primary-deep)] hover:to-[var(--cf-primary)] text-white text-sm font-semibold shadow-[var(--cf-shadow-btn)]"
            >
              Create Group
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
