import { canAutoFocus } from '../../utils/canAutoFocus';
import React, { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { AVATAR_PRESETS, DEPARTMENTS } from '../../data/mockData';
import { useApp } from '../../store/AppContext';
import type { AvatarStyle } from '../../types';
import { Avatar } from './Avatar';

export const AddContactModal: React.FC = () => {
  const { showAddContactModal, setShowAddContactModal, addEmployee, startDirectChat } = useApp();

  const [name, setName] = useState('');
  const [department, setDepartment] = useState<string>('Engineering');
  const [designation, setDesignation] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>('alex');
  const [avatarColor, setAvatarColor] = useState('#0BA9C4');
  const [startChatNow, setStartChatNow] = useState(true);
  const [error, setError] = useState('');

  if (!showAddContactModal) return null;

  const resetForm = () => {
    setName('');
    setDepartment('Engineering');
    setDesignation('');
    setEmployeeId('');
    setPhone('');
    setEmail('');
    setAvatarStyle('alex');
    setAvatarColor('#0BA9C4');
    setStartChatNow(true);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a contact name.');
      return;
    }
    if (!designation.trim()) {
      setError('Please enter a role or designation.');
      return;
    }
    const created = addEmployee({
      name,
      department,
      designation,
      employeeId,
      phone,
      email,
      avatarStyle,
      avatarColor,
    });
    if (startChatNow) {
      startDirectChat(created.id);
    }
    resetForm();
    setShowAddContactModal(false);
  };

  return (
    <div
      className="cf-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add new contact"
      onClick={() => setShowAddContactModal(false)}
    >
      <form
        onSubmit={handleSubmit}
        className="cf-scale-pop w-full max-w-md rounded-[26px] cf-glass-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        noValidate
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--cf-border)]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[10px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </span>
            <h3 className="font-display text-base font-bold text-[var(--cf-text)]">Add Contact</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowAddContactModal(false)}
            className="cf-press w-8 h-8 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
            aria-label="Close add contact modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto cf-scroll">
          <div>
            <p className="text-xs font-semibold text-[var(--cf-text)] mb-2">Choose Avatar</p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {AVATAR_PRESETS.map((preset) => {
                const active = avatarStyle === preset.style;
                return (
                  <button
                    key={preset.style}
                    type="button"
                    onClick={() => {
                      setAvatarStyle(preset.style);
                      setAvatarColor(preset.color);
                    }}
                    className={`cf-press p-1 rounded-[16px] border-2 transition-all shrink-0 ${
                      active
                        ? 'border-[var(--cf-primary)] bg-[var(--cf-lavender)]/60 scale-105'
                        : 'border-transparent hover:border-[var(--cf-border)]'
                    }`}
                    aria-label={preset.label}
                  >
                    <Avatar name={preset.label} style={preset.style} color={preset.color} size={42} rounded="xl" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="contact-name" className="block text-xs font-semibold text-[var(--cf-text)] mb-1">
              Full Name *
            </label>
            <input
              id="contact-name"
              type="text"
              autoFocus={canAutoFocus()}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="Enter full name"
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contact-dept" className="block text-xs font-semibold text-[var(--cf-text)] mb-1">
                Department
              </label>
              <select
                id="contact-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm text-[var(--cf-text)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
              >
                {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="contact-empid" className="block text-xs font-semibold text-[var(--cf-text)] mb-1">
                Employee ID
              </label>
              <input
                id="contact-empid"
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm font-mono-num text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-role" className="block text-xs font-semibold text-[var(--cf-text)] mb-1">
              Designation *
            </label>
            <input
              id="contact-role"
              type="text"
              value={designation}
              onChange={(e) => {
                setDesignation(e.target.value);
                setError('');
              }}
              placeholder="Job title or role"
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contact-phone" className="block text-xs font-semibold text-[var(--cf-text)] mb-1">
                Phone Number
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm font-mono-num text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs font-semibold text-[var(--cf-text)] mb-1">
                Work Email
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--cf-bg)] border border-[var(--cf-border)] text-sm text-[var(--cf-text)] placeholder:text-[var(--cf-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cf-primary)]/30"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--cf-text)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={startChatNow}
              onChange={(e) => setStartChatNow(e.target.checked)}
              className="rounded accent-[var(--cf-primary)] w-4 h-4"
            />
            Start conversation right after adding
          </label>

          {error && (
            <p role="alert" className="text-xs font-medium text-[var(--cf-error)]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowAddContactModal(false)}
              className="px-4 py-2 rounded-[14px] text-sm font-medium text-[var(--cf-text-muted)] hover:bg-[var(--cf-bg)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cf-btn-shimmer px-5 py-2.5 rounded-[14px] bg-gradient-to-r from-[var(--cf-primary)] to-[#18C8E0] hover:from-[var(--cf-primary-deep)] hover:to-[var(--cf-primary)] text-white text-sm font-semibold shadow-[var(--cf-shadow-btn)]"
            >
              Save Contact
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
