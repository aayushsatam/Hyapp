import { createPortal } from 'react-dom';
import { AVATAR_PRESETS } from '../../data/avatarPresets';
import { api } from '../../services/api';
import React, { useRef, useState } from 'react';
import { useBackLayer } from '../../hooks/useBackLayer';
import { alertState, enableAlerts, type AlertState } from '../../services/notifications';
import {
  Bell,
  BellRing,
  Plus,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Users,
  Volume2,
  Ban,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  LogOut,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { Avatar } from '../../components/shared/Avatar';
import { ConfirmDialog } from '../../components/shared/ConfirmDialog';
import { DEPARTMENTS } from '../../data/mockData';
import { mockEncryptionService } from '../../services/mockServices';
import { useOutsideClose } from '../../hooks/useOutsideClose';
import { myFingerprint } from '../../services/secureChat';
import { useApp } from '../../store/AppContext';

type SettingsTab = 'account' | 'privacy' | 'notifications' | 'security';

const ALERT_TEXT: Record<AlertState, string> = {
  on: 'Notifications are on',
  ask: 'Notifications are off',
  blocked: 'Blocked. Allow them in this device or browser’s settings.',
  unsupported: 'Not available on this device yet',
};

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ElementType; desc: string }> = [
  { id: 'account', label: 'Account', icon: User, desc: 'Profile, department and avatar' },
  { id: 'privacy', label: 'Privacy', icon: Lock, desc: 'Visibility and blocked people' },
  { id: 'notifications', label: 'Notifications', icon: Bell, desc: 'Alerts, sounds and previews' },
  { id: 'security', label: 'Security', icon: Shield, desc: 'Encryption, session and data' },
];


const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`relative w-12 h-7 rounded-full transition-all shrink-0 ${
      checked
        ? 'bg-gradient-to-r from-[#0AA3BE] to-[#18C8E0] shadow-[0_3px_10px_-2px_rgba(11,169,196,.6)]'
        : 'bg-[#C5DDE2] dark:bg-[#1C4450]'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

const Segmented: React.FC<{
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}> = ({ value, onChange, options }) => {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose<HTMLDivElement>(open, () => setOpen(false));
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex items-center justify-between gap-3 min-w-[148px] pl-4 pr-3 py-2.5 rounded-[14px] bg-white/85 border text-sm font-semibold text-[var(--cf-text)] transition-all ${
          open
            ? 'border-[var(--cf-primary)] ring-4 ring-[var(--cf-primary)]/15'
            : 'border-[var(--cf-border)] hover:border-[var(--cf-primary)]/50'
        }`}
      >
        {current.label}
        <ChevronDown className={`w-4 h-4 text-[var(--cf-primary)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="listbox"
          className="cf-fade-in absolute right-0 top-full mt-2 z-40 min-w-full p-1.5 rounded-[16px] bg-white border border-[rgba(6,98,116,.15)] shadow-[0_14px_32px_-10px_rgba(5,80,96,.4)]"
        >
          {options.map((o) => {
            const active = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[11px] text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--cf-lavender)] text-[var(--cf-primary)] font-bold'
                    : 'text-[var(--cf-text)] hover:bg-[var(--cf-bg)]'
                }`}
              >
                {o.label}
                {active && <Check className="w-3.5 h-3.5" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const Card: React.FC<{ title?: string; children: React.ReactNode; className?: string }> = ({
  title,
  children,
  className = '',
}) => (
  <section
    className={`rounded-[24px] cf-glass-soft border border-white/60 shadow-[0_10px_30px_-14px_rgba(5,98,116,.28)] ${className}`}
  >
    {title && (
      <h3 className="px-6 pt-5 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--cf-primary)]">
        {title}
      </h3>
    )}
    <div className="divide-y divide-[var(--cf-border)]">{children}</div>
  </section>
);

const Row: React.FC<{
  icon: React.ElementType;
  title: string;
  desc?: string;
  children: React.ReactNode;
  tone?: 'default' | 'danger';
}> = ({ icon: Icon, title, desc, children, tone = 'default' }) => (
  <div className="flex items-center justify-between gap-4 px-6 py-4">
    <div className="flex items-center gap-3.5 min-w-0">
      <span
        className={`w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 ${
          tone === 'danger'
            ? 'bg-[var(--cf-error)]/10 text-[var(--cf-error)]'
            : 'bg-gradient-to-br from-[#DDF6F8] to-[#BDE8EF] text-[#067A8F]'
        }`}
      >
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-[var(--cf-text)]">{title}</p>
        {desc && <p className="text-xs text-[var(--cf-text-muted)] mt-0.5">{desc}</p>}
      </div>
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

const Field: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="block">
    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--cf-text-muted)] mb-1.5">
      {label}
    </span>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-4 py-3 rounded-[14px] bg-white/80 border border-[var(--cf-border)] text-sm font-medium text-[var(--cf-text)] focus:outline-none focus:border-[var(--cf-primary)] focus:ring-4 focus:ring-[var(--cf-primary)]/15 transition-all"
    />
  </label>
);

export const SettingsView: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    auth,
    updateUserProfile,
    logout,
    resetWorkspace,
    settings,
    updatePrivacySettings,
    updateNotificationSettings,
    conversations,
    toggleBlockConversation,
    secure,
  } = useApp();

  const [activeTab, setActiveTab] = useState<SettingsTab>('account');
  const [mobileOpen, setMobileOpen] = useState(false);
  useBackLayer(compact && mobileOpen, () => setMobileOpen(false));
  const [name, setName] = useState(auth.user?.name ?? '');
  const [department, setDepartment] = useState(auth.user?.department ?? 'Product');
  const [designation, setDesignation] = useState(auth.user?.designation ?? '');
  const [about, setAbout] = useState(auth.user?.about ?? '');
  const [saved, setSaved] = useState(false);
  const [fp, setFp] = useState('');
  const e2ee = secure.keyState === 'ready';
  React.useEffect(() => {
    if (e2ee) void myFingerprint().then(setFp);
  }, [e2ee]);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const encStatus = mockEncryptionService.getStatusSummary();
  const blocked = conversations.filter((c) => c.isBlocked);

  const [pickingAvatar, setPickingAvatar] = useState(false);
  const chooseAvatar = (id: string, url: string) => {
    setPickingAvatar(false);
    updateUserProfile({ avatarUrl: url, avatarStyle: 'custom' });
    void api('/api/me/avatar', { method: 'PUT', body: { avatar: id } }).catch(() => undefined);
  };

  const saveProfile = () => {
    updateUserProfile({ name, department, designation, about });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const notif = settings.notifications;
  const [alerts, setAlerts] = useState<AlertState>('unsupported');
  React.useEffect(() => {
    if (activeTab === 'notifications') void alertState().then(setAlerts);
  }, [activeTab]);

  const mobileList = compact && !mobileOpen && auth.user && (
    <div className="h-full overflow-y-auto cf-scroll p-4 pb-28 cf-fade-in">
      <h2 className="font-display text-[28px] font-extrabold text-white drop-shadow-sm mb-4">Settings</h2>
      <button
        type="button"
        onClick={() => { setActiveTab('account'); setMobileOpen(true); }}
        className="cf-press w-full flex items-center gap-4 p-4 rounded-[22px] bg-white text-left shadow-[0_12px_28px_-12px_rgba(3,60,75,0.55)]"
      >
        <Avatar name={auth.user.name} style={auth.user.avatarStyle} src={auth.user.avatarUrl} size={64} rounded="full" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-extrabold text-[var(--cf-text)] truncate">{auth.user.name}</p>
          <p className="text-xs text-[#3F6670] font-mono-num">{auth.user.countryCode} {auth.user.phone}</p>
          <p className="text-xs font-semibold text-[var(--cf-primary-deep)] mt-0.5 truncate">{auth.user.designation} · {auth.user.department}</p>
        </div>
        <ChevronRight className="w-5 h-5 text-[#3F6670] shrink-0" />
      </button>
      <div className="mt-4 rounded-[22px] bg-white overflow-hidden divide-y divide-[var(--cf-border)] shadow-[0_12px_28px_-12px_rgba(3,60,75,0.55)]">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => { setActiveTab(t.id); setMobileOpen(true); }}
              className="w-full flex items-center gap-3.5 px-4 py-3 text-left active:bg-[var(--cf-lavender)] transition-colors"
            >
              <span className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#0A8FA8] to-[#056274] text-white flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-[var(--cf-text)]">{t.label}</span>
                <span className="block text-xs text-[#3F6670] truncate">{t.desc}</span>
              </span>
              <ChevronRight className="w-5 h-5 text-[#3F6670] shrink-0" />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setConfirmLogout(true)}
        className="cf-press mt-4 w-full flex items-center justify-center gap-2 py-3.5 rounded-[18px] bg-white text-[var(--cf-error)] text-sm font-bold shadow-[0_12px_28px_-12px_rgba(3,60,75,0.55)]"
      >
        <LogOut className="w-4 h-4" /> Sign out
      </button>
      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of HyApp?"
        description="You will need your mobile number and access key to return to your workspace."
        confirmLabel="Sign out"
        destructive
        icon={LogOut}
        onConfirm={() => { setConfirmLogout(false); logout(); }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
  if (mobileList) return mobileList;

  return (
    <div className={`h-full overflow-y-auto cf-scroll ${compact ? 'p-4 pb-28' : 'p-7'}`}>
      <div className="max-w-6xl mx-auto">
        {compact ? (
          <div className="flex items-center gap-3 mb-4">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Back to settings"
              className="cf-press w-10 h-10 rounded-full bg-white shadow-[0_6px_16px_-8px_rgba(5,98,116,0.5)] flex items-center justify-center text-[var(--cf-text)]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="font-display text-2xl font-extrabold text-white drop-shadow-sm">
              {TABS.find((t) => t.id === activeTab)?.label}
            </h2>
          </div>
        ) : (
        <h2 className="font-display text-[28px] font-extrabold text-[var(--cf-text)] mb-5">
          Settings
        </h2>
        )}

        <div className={compact ? '' : 'grid grid-cols-[230px_1fr] gap-6 items-start'}>
          {/* Navigation */}
          {!compact && <nav
            className={
              compact
                ? 'flex items-center gap-1.5 overflow-x-auto pb-2 mb-5'
                : 'sticky top-0 flex flex-col gap-1.5 p-2.5 rounded-[24px] cf-glass-soft border border-white/60 shadow-[0_10px_30px_-14px_rgba(5,98,116,.28)]'
            }
          >
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-3 px-4 py-3 rounded-[16px] text-[15px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white shadow-[0_8px_18px_-8px_rgba(5,98,116,.7)]'
                      : 'text-[var(--cf-text-muted)] hover:text-[var(--cf-text)] hover:bg-white/60'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  {t.label}
                </button>
              );
            })}
          </nav>}

          <div key={activeTab} className="cf-fade-in space-y-5 min-w-0">
            {activeTab === 'account' && auth.user && (
              <>
                <section className="rounded-[24px] overflow-hidden cf-glass-soft border border-white/60 shadow-[0_10px_30px_-14px_rgba(5,98,116,.28)]">
                  <div
                    className="relative h-28 bg-[#0AA3BE] bg-cover bg-center"
                    style={{ backgroundImage: "url('/cover.svg')", backgroundPosition: compact ? '80% center' : 'center' }}
                    aria-hidden="true"
                  >
                    <div className="absolute -bottom-px inset-x-0 h-8 bg-gradient-to-t from-white/30 to-transparent" />
                  </div>
                  <div className={compact ? 'px-5 pb-5 -mt-10 flex flex-col items-start gap-3' : 'px-6 pb-6 -mt-10 flex items-end gap-4 flex-wrap'}>
                    <div className="relative">
                      <div className="rounded-[28px] p-1 bg-white shadow-lg">
                        <Avatar
                          name={auth.user.name}
                          style={auth.user.avatarStyle}
                          src={auth.user.avatarUrl}
                          size={84}
                          rounded="3xl"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setPickingAvatar((v) => !v)}
                        className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-gradient-to-br from-[#0AA3BE] to-[#067A8F] text-white flex items-center justify-center shadow-lg ring-2 ring-white hover:scale-105 transition-transform"
                        aria-label="Choose avatar"
                      >
                        <Plus className="w-[18px] h-[18px]" strokeWidth={2.6} />
                      </button>
                    </div>
                    {pickingAvatar &&
                        createPortal(
                        <>
                          <div className="fixed inset-0 z-[90] bg-[#04323c]/30 backdrop-blur-[2px]" onClick={() => setPickingAvatar(false)} />
                          <div className="fixed z-[91] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] p-4 rounded-[24px] bg-white border border-white shadow-[0_24px_60px_-12px_rgba(5,70,85,0.45)] cf-fade-in">
                            <p className="font-display text-[15px] font-extrabold text-[var(--cf-text)] mb-3 px-1">Choose your avatar</p>
                            <div className="grid grid-cols-3 gap-2.5">
                              {AVATAR_PRESETS.map((a) => {
                                const active = auth.user?.avatarUrl === a.url;
                                return (
                                  <button
                                    key={a.id}
                                    type="button"
                                    onClick={() => chooseAvatar(a.id, a.url)}
                                    className={`cf-press relative aspect-square rounded-full overflow-hidden ring-2 ring-offset-2 ring-offset-white transition-all hover:scale-105 ${
                                      active ? 'ring-[var(--cf-primary)]' : 'ring-transparent hover:ring-[var(--cf-primary)]/40'
                                    }`}
                                    aria-label={`Select avatar ${a.id}`}
                                  >
                                    <img src={a.url} alt="" className="w-full h-full object-cover" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>,
                        document.body
                      )}
                    <div className="pb-1 min-w-0 flex-1">
                      <h3 className="font-display text-xl font-extrabold text-[var(--cf-text)] truncate">
                        {auth.user.name}
                      </h3>
                      <p className="text-xs text-[var(--cf-text-muted)] font-mono-num">
                        {auth.user.countryCode} {auth.user.phone}
                      </p>
                    </div>
                    <div className="flex gap-2 pb-1">
                      {auth.user.employeeId && (
                        <span className="px-3 py-1 rounded-full bg-[#DDF6F8] text-[#067A8F] text-[11px] font-bold font-mono-num">
                          {auth.user.employeeId}
                        </span>
                      )}
                      <span className="px-3 py-1 rounded-full bg-[#067A8F] text-white text-[11px] font-bold">
                        {department}
                      </span>
                    </div>
                  </div>
                </section>

                <Card>
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      <Field label="Full name" value={name} onChange={setName} />
                      <label className="block">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--cf-text-muted)] mb-1.5">
                          Department
                        </span>
                        <select
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="w-full px-4 py-3 rounded-[14px] bg-white/80 border border-[var(--cf-border)] text-sm font-medium text-[var(--cf-text)] focus:outline-none focus:border-[var(--cf-primary)] focus:ring-4 focus:ring-[var(--cf-primary)]/15"
                        >
                          {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Field label="Designation" value={designation} onChange={setDesignation} />
                      <div className="sm:col-span-2 xl:col-span-3">
                        <Field label="About" value={about} onChange={setAbout} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <p className="hidden sm:flex items-center gap-2 text-xs text-[var(--cf-text-muted)]">
                        <Shield className="w-4 h-4 text-[var(--cf-primary)]" />
                        Your name, role and avatar are visible to your colleagues.
                      </p>
                      <button
                        type="button"
                        onClick={saveProfile}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-sm font-bold shadow-[0_10px_22px_-8px_rgba(5,98,116,.7)] hover:brightness-110 transition-all"
                      >
                        {saved ? <Check className="w-4 h-4" /> : null}
                        {saved ? 'Saved' : 'Save changes'}
                      </button>
                    </div>
                  </div>
                </Card>
              </>
            )}

            {activeTab === 'privacy' && (
              <>
                <Card title="Visibility">
                  <Row icon={Clock} title="Last seen" desc="Who can see when you were online">
                    <Segmented
                      value={settings.privacy.lastSeen}
                      onChange={(v) =>
                        updatePrivacySettings({ lastSeen: v as 'everyone' | 'contacts' | 'nobody' })
                      }
                      options={[
                        { value: 'everyone', label: 'Everyone' },
                        { value: 'contacts', label: 'Directory' },
                        { value: 'nobody', label: 'Nobody' },
                      ]}
                    />
                  </Row>
                  <Row icon={Eye} title="Online status" desc="Show the green dot to others">
                    <Segmented
                      value={settings.privacy.onlineStatus}
                      onChange={(v) =>
                        updatePrivacySettings({ onlineStatus: v as 'everyone' | 'nobody' })
                      }
                      options={[
                        { value: 'everyone', label: 'Visible' },
                        { value: 'nobody', label: 'Hidden' },
                      ]}
                    />
                  </Row>
                  <Row icon={ImageIcon} title="Profile photo" desc="Who can see your picture">
                    <Segmented
                      value={settings.privacy.profilePhoto}
                      onChange={(v) =>
                        updatePrivacySettings({ profilePhoto: v as 'everyone' | 'contacts' | 'nobody' })
                      }
                      options={[
                        { value: 'everyone', label: 'Everyone' },
                        { value: 'contacts', label: 'Contacts' },
                        { value: 'nobody', label: 'Nobody' },
                      ]}
                    />
                  </Row>
                </Card>
                <Card title={`Blocked · ${blocked.length}`}>
                  {blocked.length === 0 ? (
                    <Row icon={Ban} title="No one blocked" desc="People you block will appear here">
                      <span />
                    </Row>
                  ) : (
                    blocked.map((c) => (
                      <Row key={c.id} icon={Ban} title={c.name} tone="danger">
                        <button
                          type="button"
                          onClick={() => toggleBlockConversation(c.id)}
                          className="px-4 py-2 rounded-full bg-[var(--cf-lavender)] text-[var(--cf-primary)] text-xs font-bold hover:opacity-80"
                        >
                          Unblock
                        </button>
                      </Row>
                    ))
                  )}
                </Card>
              </>
            )}

            {activeTab === 'notifications' && (
              <Card title="Alerts">
                <Row icon={BellRing} title="This device" desc={ALERT_TEXT[alerts]}>
                  {alerts === 'ask' && (
                    <button
                      type="button"
                      onClick={() => void enableAlerts({ ...notif, muted: [] }, true).then(setAlerts).catch(() => undefined)}
                      className="px-4 py-2 rounded-full bg-[var(--cf-lavender)] text-[var(--cf-primary)] text-xs font-bold whitespace-nowrap"
                    >
                      Turn on
                    </button>
                  )}
                </Row>
                <Row icon={MessageSquare} title="Direct messages" desc="Notify on new 1:1 messages">
                  <ToggleSwitch
                    label="Toggle direct message notifications"
                    checked={notif.messages}
                    onChange={() => updateNotificationSettings({ messages: !notif.messages })}
                  />
                </Row>
                <Row icon={Users} title="Group messages" desc="Notify on group activity">
                  <ToggleSwitch
                    label="Toggle group notifications"
                    checked={notif.groups}
                    onChange={() => updateNotificationSettings({ groups: !notif.groups })}
                  />
                </Row>
                <Row icon={Volume2} title="Sound" desc="Play a tone for new messages">
                  <ToggleSwitch
                    label="Toggle notification sound"
                    checked={notif.sound}
                    onChange={() => updateNotificationSettings({ sound: !notif.sound })}
                  />
                </Row>
                <Row icon={FileText} title="File alerts" desc="Preview shared files in alerts">
                  <ToggleSwitch
                    label="Toggle file preview alerts"
                    checked={notif.filePreviews}
                    onChange={() => updateNotificationSettings({ filePreviews: !notif.filePreviews })}
                  />
                </Row>
              </Card>
            )}

            {activeTab === 'security' && (
              <div className={compact ? 'space-y-5' : 'grid grid-cols-2 gap-5 items-start'}>
                <section className="rounded-[24px] p-6 bg-gradient-to-br from-[#056274] via-[#07869C] to-[#0AA3BE] text-white shadow-[0_16px_36px_-14px_rgba(5,98,116,.7)] relative overflow-hidden">
                  <div
                    className="absolute inset-0 opacity-25"
                    style={{ backgroundImage: "url('/chat-doodle-dark.svg')", backgroundSize: '240px' }}
                  />
                  <div className="relative flex items-start gap-4">
                    <span className="w-12 h-12 rounded-[16px] bg-white/20 backdrop-blur flex items-center justify-center shrink-0">
                      <Shield className="w-6 h-6" />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-extrabold">
                        {e2ee ? 'Encrypted' : encStatus.label}
                      </h3>
                      <p className="text-sm text-white/85 mt-1 leading-relaxed">
                        {e2ee
                          ? 'Messages and files are encrypted on your device before they are sent, and open on any device you sign in to. Files are deleted after 7 days.'
                          : encStatus.description}
                      </p>
                      <p className="text-[11px] font-mono-num text-white/80 mt-3 px-3 py-1 rounded-full bg-white/15 inline-block">
                        {e2ee ? 'ECDH P-256 · HKDF-SHA256 · AES-256-GCM' : encStatus.protocolPlanned}
                      </p>
                      {e2ee && fp && (
                        <p className="text-[11px] text-white/80 mt-3">
                          Your key fingerprint
                          <span className="block font-mono-num text-sm font-bold text-white mt-1">{fp}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </section>

                <div className="space-y-5 min-w-0">
                <Card title="Session">
                  <Row icon={BellRing} title="This browser" desc="Stored locally">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--cf-online)]/12 text-[var(--cf-online)] text-xs font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--cf-online)]" /> Active
                    </span>
                  </Row>
                  <Row icon={LogOut} title="Sign out" desc="Return to sign in">
                    <button
                      type="button"
                      onClick={() => setConfirmLogout(true)}
                      className="px-5 py-2.5 rounded-full bg-[var(--cf-lavender)] text-[var(--cf-primary)] hover:opacity-80 text-xs font-bold transition-opacity"
                    >
                      Log out
                    </button>
                  </Row>
                </Card>

                <Card title="Danger zone">
                  <Row icon={Trash2} tone="danger" title="Reset data" desc="Erase everything from this browser">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="px-5 py-2.5 rounded-full bg-[var(--cf-error)]/10 text-[var(--cf-error)] hover:bg-[var(--cf-error)] hover:text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      Reset data
                    </button>
                  </Row>
                </Card>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of HyApp?"
        description="You will need your mobile number and access key to return to your workspace."
        confirmLabel="Sign out"
        destructive
        icon={LogOut}
        onConfirm={() => {
          setConfirmLogout(false);
          logout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Clear all workspace data?"
        description="This permanently removes your profile, contacts, chats, messages, notifications, and settings from this browser."
        confirmLabel="Erase Everything"
        destructive
        onConfirm={() => {
          setConfirmReset(false);
          resetWorkspace();
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
