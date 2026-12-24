import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Inbox,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/shared/BrandLogo';
import { ConfirmDialog } from '../../components/shared/ConfirmDialog';
import { ApiError, api } from '../../services/api';
import { useApp } from '../../store/AppContext';

type Status = 'active' | 'suspended' | 'pending';

interface Account {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  countryCode: string;
  phone: string;
  accessCode: string;
  employeeId: string;
  department: string;
  designation: string;
  status: Status;
  isAdmin: boolean;
  lastLoginAt: string | null;
  /** false = exists in the users table but has no HyApp login yet */
  provisioned?: boolean;
}

interface AccessReq {
  id: string;
  name: string;
  email: string;
  countryCode: string;
  phone: string;
  requestedAt: string;
}

interface ImportableUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  team: string;
  designation: string;
}

const STATUS_STYLE: Record<Status, string> = {
  active: 'bg-emerald-500/12 text-emerald-700',
  suspended: 'bg-rose-500/12 text-rose-700',
  pending: 'bg-amber-500/15 text-amber-700',
};

const inputCls =
  'w-full px-3.5 py-2.5 rounded-[12px] bg-[#F2FBFC] border border-[rgba(6,98,116,0.28)] text-sm font-medium text-[var(--cf-text)] focus:outline-none focus:border-[var(--cf-primary)] focus:ring-4 focus:ring-[var(--cf-primary)]/15';

const btnPrimary =
  'inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-sm font-bold shadow-[0_10px_22px_-8px_rgba(5,98,116,.7)] hover:brightness-110 transition-all disabled:opacity-60';

function timeAgo(iso: string | null) {
  if (!iso) return 'Never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const Stat: React.FC<{ icon: React.ElementType; label: string; value: number; tone?: string }> = ({
  icon: Icon,
  label,
  value,
  tone = 'from-[#DDF6F8] to-[#BDE8EF] text-[#067A8F]',
}) => (
  <div className="flex items-center gap-4 p-5 rounded-[22px] cf-glass-soft border border-white/60 shadow-[0_10px_30px_-14px_rgba(5,98,116,.28)]">
    <span className={`w-12 h-12 rounded-[16px] bg-gradient-to-br ${tone} flex items-center justify-center`}>
      <Icon className="w-5 h-5" />
    </span>
    <div>
      <p className="font-display text-2xl font-extrabold text-[var(--cf-text)] leading-none">{value}</p>
      <p className="text-xs font-semibold text-[var(--cf-text-muted)] mt-1.5">{label}</p>
    </div>
  </div>
);

export const AdminDashboard: React.FC = () => {
  const { logout, auth } = useApp();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [requests, setRequests] = useState<AccessReq[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'users' | 'requests'>('users');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Account>>({});
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<Account | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const flash = (text: string, ok = true) => {
    setNotice({ text, ok });
    window.setTimeout(() => setNotice(null), 3200);
  };

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) {
        logout();
        return;
      }
      flash(e instanceof ApiError ? e.message : 'Something went wrong.', false);
    },
    [logout]
  );

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [a, r, u] = await Promise.all([
        api<{ accounts: Account[] }>('/api/admin/accounts'),
        api<{ requests: AccessReq[] }>('/api/admin/requests'),
        api<{ users: ImportableUser[] }>('/api/admin/importable-users'),
      ]);
      const waiting: Account[] = u.users.map((x) => ({
        id: `u:${x.id}`,
        userId: x.id,
        name: x.name,
        email: x.email,
        countryCode: '+91',
        phone: x.phone.replace(/\D/g, '').slice(-10),
        accessCode: '',
        employeeId: '—',
        department: x.team,
        designation: x.designation,
        status: 'pending',
        isAdmin: false,
        lastLoginAt: null,
        provisioned: false,
      }));
      setAccounts([...a.accounts, ...waiting]);
      setRequests(r.requests);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) logout();
      else setError(e instanceof ApiError ? e.message : 'Could not load data.');
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    void load();
    // Keep the table in step with the database while the dashboard is open.
    const t = window.setInterval(() => {
      if (!document.hidden && !editId) void load(true);
    }, 15000);
    return () => window.clearInterval(t);
  }, [load, editId]);

  const replace = (acc: Account) => setAccounts((l) => l.map((x) => (x.id === acc.id ? acc : x)));

  const patch = async (id: string, body: Partial<Account>, okMsg = 'Saved') => {
    setBusy(true);
    try {
      const r = await api<{ account: Account }>(`/api/admin/accounts/${id}`, { method: 'PATCH', body });
      replace(r.account);
      flash(okMsg);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (a: Account) => {
    setEditId(a.id);
    setDraft({
      name: a.name,
      phone: a.phone,
      accessCode: a.accessCode,
      department: a.department,
      designation: a.designation,
      email: a.email,
    });
  };

  const saveEdit = async () => {
    if (!editId) return;
    const row = accounts.find((x) => x.id === editId);
    if (row && row.provisioned === false) {
      setBusy(true);
      try {
        const r = await api<{ account: Account }>('/api/admin/accounts', {
          body: {
            userId: row.userId,
            name: draft.name ?? row.name,
            email: draft.email ?? row.email,
            phone: draft.phone,
            accessCode: draft.accessCode || undefined,
            department: draft.department,
            designation: draft.designation,
            status: 'active',
          },
        });
        setAccounts((l) => l.map((x) => (x.id === editId ? r.account : x)));
        setRevealed((sv) => new Set(sv).add(r.account.id));
        setEditId(null);
        flash(`${r.account.name} is set up`);
      } catch (e) {
        fail(e);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (await patch(editId, draft)) setEditId(null);
  };

  const regenerate = async (a: Account) => {
    setBusy(true);
    try {
      const r = await api<{ account: Account }>(`/api/admin/accounts/${a.id}/regenerate-code`, { method: 'POST', body: {} });
      replace(r.account);
      setRevealed((s) => new Set(s).add(a.id));
      if (editId === a.id) setDraft((d) => ({ ...d, accessCode: r.account.accessCode }));
      flash('New code generated');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await api(`/api/admin/accounts/${toDelete.id}`, { method: 'DELETE' });
      setAccounts((l) => l.filter((x) => x.id !== toDelete.id));
      flash('Account deleted');
    } catch (e) {
      fail(e);
    }
    setToDelete(null);
  };

  const decide = async (r: AccessReq, approve: boolean) => {
    try {
      await api(`/api/admin/requests/${r.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST', body: {} });
      setRequests((l) => l.filter((x) => x.id !== r.id));
      if (approve) await load();
      flash(approve ? `${r.name} approved` : 'Request rejected');
    } catch (e) {
      fail(e);
    }
  };

  const copyCode = (a: Account) => {
    void navigator.clipboard?.writeText(a.accessCode);
    setCopied(a.id);
    window.setTimeout(() => setCopied(null), 1400);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter(
      (a) =>
        (filter === 'all' || (a.provisioned !== false && a.status === filter) || (filter === 'pending' && a.provisioned === false)) &&
        (!q ||
          a.name.toLowerCase().includes(q) ||
          a.phone.includes(q) ||
          a.employeeId.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q))
    );
  }, [accounts, query, filter]);

  const counts = {
    total: accounts.length,
    active: accounts.filter((a) => a.provisioned !== false && a.status === 'active').length,
    suspended: accounts.filter((a) => a.status === 'suspended').length,
  };

  return (
    <div className="min-h-screen cf-app-bg p-4 md:p-7">
      <div className="max-w-[1280px] mx-auto">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <BrandLogo size="md" />
            <span className="px-3 py-1 rounded-full bg-[#067A8F] text-white text-[11px] font-bold tracking-wide">
              ADMIN
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm font-semibold text-[var(--cf-text-muted)]">
              {auth.user?.name}
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full cf-glass-soft border border-white/60 text-sm font-bold text-[var(--cf-primary-deep)] hover:bg-white/70 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </header>

        <h1 className="font-display text-[28px] font-extrabold text-[var(--cf-text)] mb-5">Users &amp; access</h1>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Stat icon={Users} label="Total users" value={counts.total} />
          <Stat icon={UserCheck} label="Active" value={counts.active} tone="from-emerald-100 to-emerald-200 text-emerald-700" />
          <Stat icon={UserX} label="Suspended" value={counts.suspended} tone="from-rose-100 to-rose-200 text-rose-700" />
          <Stat icon={Inbox} label="Access requests" value={requests.length} tone="from-amber-100 to-amber-200 text-amber-700" />
        </div>

        {/* Panel */}
        <section className="rounded-[26px] cf-glass-soft border border-white/60 shadow-[0_10px_30px_-14px_rgba(5,98,116,.28)]">
          <div className="flex flex-wrap items-center gap-3 p-4 border-b border-[var(--cf-border)]">
            <div className="inline-flex p-1 rounded-full bg-white/60 border border-[var(--cf-border)]">
              {(['users', 'requests'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    tab === t
                      ? 'bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white shadow-[0_6px_14px_-6px_rgba(5,98,116,.7)]'
                      : 'text-[var(--cf-text-muted)]'
                  }`}
                >
                  {t === 'users' ? 'Users' : `Requests${requests.length ? ` · ${requests.length}` : ''}`}
                </button>
              ))}
            </div>

            {tab === 'users' && (
              <>
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cf-text-muted)]" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search name, number, ID"
                    className={`${inputCls} pl-10 rounded-full`}
                  />
                </div>
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as typeof filter)}
                  className={`${inputCls} !w-auto rounded-full pr-8`}
                >
                  <option value="all">All status</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="pending">Pending</option>
                </select>
              </>
            )}

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => void load()}
                className="w-10 h-10 rounded-full bg-white/70 border border-[var(--cf-border)] text-[var(--cf-primary)] flex items-center justify-center hover:bg-white"
                aria-label="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button type="button" onClick={() => setAdding(true)} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Add contact
              </button>
            </div>
          </div>

          {error && <p className="px-6 py-4 text-sm font-semibold text-[var(--cf-error)]">{error}</p>}

          {tab === 'users' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-[var(--cf-text-muted)]">
                    <th className="px-5 py-3">ID</th>
                    <th className="px-3 py-3">User</th>
                    <th className="px-3 py-3">Mobile</th>
                    <th className="px-3 py-3">Access code</th>
                    <th className="px-3 py-3">Role</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Last login</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => {
                    const editing = editId === a.id;
                    const show = revealed.has(a.id) || editing;
                    return (
                      <tr key={a.id} className="border-t border-[var(--cf-border)] hover:bg-white/40 align-middle">
                        <td className="px-5 py-3.5 font-mono-num text-xs font-bold text-[var(--cf-primary-deep)]">
                          {a.employeeId}
                        </td>
                        <td className="px-3 py-3.5 min-w-[200px]">
                          {editing ? (
                            <div className="space-y-1.5">
                              <input className={inputCls} value={draft.name ?? ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Name" />
                              <div className="flex gap-1.5">
                                <input className={inputCls} value={draft.department ?? ''} onChange={(e) => setDraft({ ...draft, department: e.target.value })} placeholder="Department" />
                                <input className={inputCls} value={draft.designation ?? ''} onChange={(e) => setDraft({ ...draft, designation: e.target.value })} placeholder="Designation" />
                              </div>
                            </div>
                          ) : (
                            <>
                              <p className="font-bold text-[var(--cf-text)]">
                                {a.name}
                                {a.provisioned !== false && !a.userId && (
                                  <span className="ml-2 align-middle px-2 py-0.5 rounded-full bg-[#E6F4FF] text-[#1D6FB8] text-[10px] font-bold">Custom</span>
                                )}
                              </p>
                              <p className="text-xs text-[var(--cf-text-muted)]">
                                {[a.designation, a.department].filter(Boolean).join(' · ') || a.email || '—'}
                              </p>
                            </>
                          )}
                        </td>
                        <td className="px-3 py-3.5 font-mono-num min-w-[150px]">
                          {editing ? (
                            <input className={inputCls} value={draft.phone ?? ''} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} inputMode="numeric" />
                          ) : (
                            <span className="text-[var(--cf-text)]">
                              {a.phone ? `${a.countryCode} ${a.phone}` : <span className="text-[var(--cf-text-muted)] font-sans text-xs font-semibold">Not set</span>}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 min-w-[170px]">
                          {editing ? (
                            <input
                              className={`${inputCls} font-mono-num tracking-[0.3em]`}
                              value={draft.accessCode ?? ''}
                              maxLength={6}
                              inputMode="numeric"
                              onChange={(e) => setDraft({ ...draft, accessCode: e.target.value.replace(/\D/g, '') })}
                            />
                          ) : a.provisioned === false ? (
                            <span className="text-xs font-semibold text-[var(--cf-text-muted)]">Not set</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-[var(--cf-border)]">
                              <span className="font-mono-num font-bold tracking-[0.25em] text-[var(--cf-primary-deep)]">
                                {show ? a.accessCode : '••••••'}
                              </span>
                              <button
                                type="button"
                                aria-label={show ? 'Hide code' : 'Show code'}
                                onClick={() =>
                                  setRevealed((s) => {
                                    const n = new Set(s);
                                    if (n.has(a.id)) n.delete(a.id);
                                    else n.add(a.id);
                                    return n;
                                  })
                                }
                                className="text-[var(--cf-text-muted)] hover:text-[var(--cf-primary)]"
                              >
                                {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                aria-label="Copy code"
                                onClick={() => copyCode(a)}
                                className="text-[var(--cf-text-muted)] hover:text-[var(--cf-primary)]"
                              >
                                {copied === a.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${a.isAdmin ? 'bg-[#067A8F] text-white' : 'bg-[var(--cf-lavender)] text-[var(--cf-primary-deep)]'}`}>
                            {a.isAdmin ? 'Admin' : 'Member'}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          {a.provisioned === false ? (
                            <span className="px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-700 text-xs font-bold whitespace-nowrap">
                              Needs setup
                            </span>
                          ) : (
                          <select
                            value={a.status}
                            disabled={busy || a.isAdmin}
                            onChange={(e) => void patch(a.id, { status: e.target.value as Status }, 'Status updated')}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border-0 cursor-pointer focus:outline-none focus:ring-4 focus:ring-[var(--cf-primary)]/20 ${STATUS_STYLE[a.status]}`}
                          >
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                            <option value="pending">Pending</option>
                          </select>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-xs text-[var(--cf-text-muted)] whitespace-nowrap">
                          {timeAgo(a.lastLoginAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {editing ? (
                              <>
                                <button type="button" disabled={busy} onClick={() => void saveEdit()} className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-xs font-bold disabled:opacity-60">
                                  Save
                                </button>
                                <button type="button" onClick={() => setEditId(null)} className="w-9 h-9 rounded-full bg-white/70 border border-[var(--cf-border)] text-[var(--cf-text-muted)] flex items-center justify-center" aria-label="Cancel">
                                  <X className="w-4 h-4" />
                                </button>
                              </>
                            ) : (
                              <>
                                {a.provisioned === false ? (
                                  <button type="button" onClick={() => startEdit(a)} className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-xs font-bold">
                                    Set up
                                  </button>
                                ) : (
                                  <>
                                    <IconBtn label="Edit" onClick={() => startEdit(a)} icon={Pencil} />
                                    <IconBtn label="New code" onClick={() => void regenerate(a)} icon={RefreshCw} />
                                    <IconBtn label="Delete" onClick={() => setToDelete(a)} icon={Trash2} danger />
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!loading && filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-6 py-14 text-center text-sm font-semibold text-[var(--cf-text-muted)]">
                        No users match.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="divide-y divide-[var(--cf-border)]">
              {requests.length === 0 && (
                <p className="px-6 py-14 text-center text-sm font-semibold text-[var(--cf-text-muted)]">
                  No pending access requests.
                </p>
              )}
              {requests.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div>
                    <p className="font-bold text-[var(--cf-text)]">{r.name}</p>
                    <p className="text-xs text-[var(--cf-text-muted)] font-mono-num">
                      {r.countryCode} {r.phone} {r.email && `· ${r.email}`} · {timeAgo(r.requestedAt)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void decide(r, false)} className="px-4 py-2 rounded-full bg-[var(--cf-error)]/10 text-[var(--cf-error)] text-xs font-bold hover:bg-[var(--cf-error)] hover:text-white transition-colors">
                      Reject
                    </button>
                    <button type="button" onClick={() => void decide(r, true)} className="px-4 py-2 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-xs font-bold">
                      Approve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {adding && (
        <AddUserModal
          onClose={() => setAdding(false)}
          onCreated={(acc) => {
            setAccounts((l) => [...l, acc]);
            setRevealed((s) => new Set(s).add(acc.id));
            setAdding(false);
            flash(`${acc.name} added`);
          }}
          onError={fail}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={`Delete ${toDelete?.name ?? 'account'}?`}
        description="They will no longer be able to sign in. This cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setToDelete(null)}
      />

      {notice && (
        <div
          className={`fixed bottom-6 right-6 z-[90] px-5 py-3 rounded-[16px] text-sm font-bold shadow-xl cf-fade-in ${
            notice.ok ? 'bg-[#056274] text-white' : 'bg-[var(--cf-error)] text-white'
          }`}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
};

const IconBtn: React.FC<{ label: string; onClick: () => void; icon: React.ElementType; danger?: boolean }> = ({
  label,
  onClick,
  icon: Icon,
  danger,
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
      danger
        ? 'bg-[var(--cf-error)]/8 border-transparent text-[var(--cf-error)] hover:bg-[var(--cf-error)] hover:text-white'
        : 'bg-white/70 border-[var(--cf-border)] text-[var(--cf-primary)] hover:bg-[var(--cf-primary)] hover:text-white'
    }`}
  >
    <Icon className="w-4 h-4" />
  </button>
);

/* ------------------------------- Add user modal ---------------------------- */
const AddUserModal: React.FC<{
  onClose: () => void;
  onCreated: (a: Account) => void;
  onError: (e: unknown) => void;
}> = ({ onClose, onCreated, onError }) => {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    department: '',
    designation: '',
    accessCode: '',
    userId: '' as string,
    countryCode: '+91',
  });
  const [importable, setImportable] = useState<ImportableUser[]>([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ users: ImportableUser[] }>('/api/admin/importable-users')
      .then((r) => setImportable(r.users))
      .catch(() => undefined);
  }, []);

  const pick = (id: string) => {
    const u = importable.find((x) => x.id === id);
    if (!u) {
      setForm((f) => ({ ...f, userId: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      userId: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone.replace(/\D/g, '').slice(-10),
      department: u.team,
      designation: u.designation,
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setSaving(true);
    try {
      const r = await api<{ account: Account }>('/api/admin/accounts', {
        body: { ...form, accessCode: form.accessCode || undefined },
      });
      onCreated(r.account);
    } catch (e2) {
      if (e2 instanceof ApiError && e2.status !== 401) setErr(e2.message);
      else onError(e2);
    } finally {
      setSaving(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#04323B]/40 backdrop-blur-sm" onMouseDown={onClose}>
      <form
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[26px] bg-white p-6 shadow-[0_30px_60px_-20px_rgba(5,60,72,.5)] cf-fade-in"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-xl font-extrabold text-[var(--cf-text)]">Add contact</h3>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-[var(--cf-bg)] flex items-center justify-center" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--cf-text-muted)] -mt-2 mb-4 leading-relaxed">
          Add anyone, not only existing employees. They appear in everyone&apos;s Contacts and can sign in with their mobile number and access code.
        </p>

        {importable.length > 0 && (
          <label className="block mb-4">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--cf-text-muted)] mb-1.5">
              Import from existing users
            </span>
            <select value={form.userId} onChange={(e) => pick(e.target.value)} className={inputCls}>
              <option value="">— Start blank —</option>
              {importable.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.email}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Full name" value={form.name} onChange={set('name')} wide />
          <Field label="Country code" value={form.countryCode} onChange={(e) => setForm((f) => ({ ...f, countryCode: '+' + e.target.value.replace(/\D/g, '').slice(0, 4) }))} inputMode="numeric" />
          <Field label="Mobile number" value={form.phone} onChange={set('phone')} inputMode="numeric" />
          <Field label="Access code (auto if empty)" value={form.accessCode} onChange={(e) => setForm((f) => ({ ...f, accessCode: e.target.value.replace(/\D/g, '').slice(0, 6) }))} inputMode="numeric" />
          <Field label="Department" value={form.department} onChange={set('department')} />
          <Field label="Designation" value={form.designation} onChange={set('designation')} />
          <Field label="Email" value={form.email} onChange={set('email')} wide />
        </div>

        {err && <p className="mt-4 text-sm font-semibold text-[var(--cf-error)]">{err}</p>}

        <div className="flex justify-end gap-3 mt-6">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-full bg-[var(--cf-bg)] text-sm font-bold text-[var(--cf-text-muted)]">
            Cancel
          </button>
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? 'Adding…' : 'Add contact'}
          </button>
        </div>
      </form>
    </div>
  );
};

const Field: React.FC<{
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  wide?: boolean;
  inputMode?: 'numeric';
}> = ({ label, value, onChange, wide, inputMode }) => (
  <label className={`block ${wide ? 'col-span-2' : ''}`}>
    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--cf-text-muted)] mb-1.5">
      {label}
    </span>
    <input value={value} onChange={onChange} inputMode={inputMode} className={inputCls} />
  </label>
);
