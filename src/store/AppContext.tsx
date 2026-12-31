import { avatarUrlFor } from '../data/avatarPresets';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_SETTINGS,
  INITIAL_CONVERSATIONS,
  INITIAL_EMPLOYEES,
  INITIAL_MESSAGES,
  INITIAL_NOTIFICATIONS,
} from '../data/mockData';
import { api, tokenStore } from '../services/api';
import type { KeyState } from '../services/secureChat';
import { useSecureSync } from './useSecureSync';
import { mockAuthService } from '../services/mockServices';
import type {
  ActiveCall,
  AppSettings,
  Attachment,
  AuthState,
  AuthStep,
  AvatarStyle,
  Conversation,
  Employee,
  Message,
  NavSection,
  NotificationItem,
  ToastMessage,
  UserProfile,
} from '../types';
import { toggleReaction } from '../utils/chatLogic';
import { disableAlerts, enableAlerts } from '../services/notifications';
import { clearTray, showUnread } from '../services/badge';

const LEGACY_KEYS = [
  'chatflow.auth.v1',
  'chatflow.conversations.v1',
  'chatflow.messages.v1',
  'chatflow.notifications.v1',
  'chatflow.settings.v1',
  'chatflow.auth.v2',
  'chatflow.conversations.v2',
  'chatflow.messages.v2',
  'chatflow.notifications.v2',
  'chatflow.settings.v2',
  'hydroneconnect.employees.v4',
];

const STORAGE_KEYS = {
  auth: 'hydroneconnect.auth.v3',
  employees: 'hydroneconnect.employees.v5',
  conversations: 'hydroneconnect.conversations.v3',
  messages: 'hydroneconnect.messages.v3',
  notifications: 'hydroneconnect.notifications.v3',
  settings: 'hydroneconnect.settings.v3',
};

function clearLegacyMockStorage(): void {
  try {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota failures for large local blob references
  }
}

const EMPTY_AUTH: AuthState = {
  isAuthenticated: false,
  step: 'welcome',
  pendingCountryCode: '+91',
  pendingPhone: '',
  user: null,
};

export interface AddEmployeeInput {
  name: string;
  department: string;
  designation: string;
  employeeId?: string;
  phone?: string;
  email?: string;
  about?: string;
  avatarStyle?: AvatarStyle;
  avatarColor?: string;
}

interface AppContextValue {
  auth: AuthState;
  setAuthStep: (step: AuthStep) => void;
  setPendingPhone: (countryCode: string, phone: string) => void;
  completeOnboarding: (
    profile: Omit<UserProfile, 'id' | 'phone' | 'countryCode' | 'avatarColor' | 'avatarStyle'> & {
      avatarUrl?: string;
      avatarStyle?: AvatarStyle;
      avatarColor?: string;
    }
  ) => void;
  updateUserProfile: (partial: Partial<UserProfile>) => void;
  logout: () => void;
  resetWorkspace: () => void;

  employees: Employee[];
  addEmployee: (input: AddEmployeeInput) => Employee;
  removeEmployee: (employeeId: string) => void;

  conversations: Conversation[];
  messagesByConv: Record<string, Message[]>;
  notifications: NotificationItem[];
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  updatePrivacySettings: (partial: Partial<AppSettings['privacy']>) => void;
  updateNotificationSettings: (partial: Partial<AppSettings['notifications']>) => void;

  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  activeConversationId: string | null;
  selectConversation: (id: string | null) => void;
  typingConversationIds: string[];

  sendMessage: (
    conversationId: string,
    text: string,
    attachments?: Attachment[],
    replyToId?: string
  ) => void;
  forwardMessage: (message: Message, targetConversationId: string) => void;
  toggleStarMessage: (conversationId: string, messageId: string) => void;
  deleteMessage: (conversationId: string, messageId: string) => void;
  reactToMessage: (conversationId: string, messageId: string, emoji: string) => void;

  startDirectChat: (employeeId: string) => string;
  createGroup: (input: {
    name: string;
    description: string;
    memberIds: string[];
    avatarUrl?: string;
  }) => string;
  addGroupMembers: (groupId: string, memberIds: string[]) => void;
  removeGroupMember: (groupId: string, memberId: string) => void;
  leaveGroup: (groupId: string) => void;

  togglePinConversation: (id: string) => void;
  toggleMuteConversation: (id: string) => void;
  toggleArchiveConversation: (id: string) => void;
  toggleBlockConversation: (id: string) => void;
  toggleRestrictConversation: (id: string) => void;
  clearConversation: (id: string) => void;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  toasts: ToastMessage[];
  pushToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  previewAttachment: Attachment | null;
  setPreviewAttachment: (att: Attachment | null) => void;

  activeCall: ActiveCall | null;
  startCall: (conversationId: string, type: 'audio' | 'video') => void;
  toggleCallMute: () => void;
  toggleCallCamera: () => void;
  endCall: () => void;

  showNewChatModal: boolean;
  setShowNewChatModal: (v: boolean) => void;
  showNewGroupModal: boolean;
  setShowNewGroupModal: (v: boolean) => void;
  showAddContactModal: boolean;
  setShowAddContactModal: (v: boolean) => void;
  showGlobalSearch: boolean;
  setShowGlobalSearch: (v: boolean) => void;

  getEmployeeById: (id: string) => Employee | undefined;
  secure: {
    keyState: KeyState;
    keyError: string;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Wipe any previously cached v1 fake demo data before reading v2 state.
  if (typeof window !== 'undefined') {
    clearLegacyMockStorage();
  }

  const [auth, setAuth] = useState<AuthState>(() => safeRead<AuthState>(STORAGE_KEYS.auth, EMPTY_AUTH));
  const [employees, setEmployees] = useState<Employee[]>(() =>
    safeRead<Employee[]>(STORAGE_KEYS.employees, INITIAL_EMPLOYEES)
  );
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    safeRead<Conversation[]>(STORAGE_KEYS.conversations, INITIAL_CONVERSATIONS)
  );
  const [messagesByConv, setMessagesByConv] = useState<Record<string, Message[]>>(INITIAL_MESSAGES);
  const [directoryReady, setDirectoryReady] = useState(false);
  const refreshDirectoryRef = useRef<() => void>(() => undefined);
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    safeRead<NotificationItem[]>(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS)
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    safeRead<AppSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );

  const [activeSection, setActiveSection] = useState<NavSection>('chats');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [typingConversationIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);

  useEffect(() => {
    safeWrite(STORAGE_KEYS.auth, auth);
  }, [auth]);

  useEffect(() => {
    safeWrite(STORAGE_KEYS.employees, employees);
  }, [employees]);

  // Opening the app renews the session, so regular users are not asked to sign in again.
  useEffect(() => {
    if (!auth.isAuthenticated || auth.user?.isAdmin) return undefined;
    const renew = () => {
      if (document.hidden) return;
      api<{ token?: string }>('/api/me')
        .then((r) => {
          if (r.token && tokenStore.get()) tokenStore.set(r.token);
        })
        .catch(() => undefined); // an expired session is handled by the directory sync
    };
    renew();
    document.addEventListener('visibilitychange', renew);
    return () => document.removeEventListener('visibilitychange', renew);
  }, [auth.isAuthenticated, auth.user?.isAdmin]);

  // A dot on the app icon while something is unread.
  const unreadTotal = auth.isAuthenticated ? conversations.reduce((n, c) => n + (c.isMuted ? 0 : c.unreadCount), 0) : 0;
  useEffect(() => showUnread(unreadTotal), [unreadTotal]);
  useEffect(() => {
    const onVisible = () => !document.hidden && clearTray();
    onVisible();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // Alerts for new messages. Permission is asked on the first tap after signing in.
  const mutedIds = conversations
    .filter((c) => c.type === 'direct' && c.isMuted)
    .map((c) => c.participantIds.find((id) => id !== 'me') ?? '')
    .join(',');
  const { messages: alertMessages, groups: alertGroups, sound: alertSound } = settings.notifications;
  useEffect(() => {
    if (!auth.isAuthenticated || auth.user?.isAdmin) return undefined;
    const prefs = { messages: alertMessages, groups: alertGroups, sound: alertSound, muted: mutedIds ? mutedIds.split(',') : [] };
    const run = (prompt: boolean) => void enableAlerts(prefs, prompt).catch(() => undefined);
    run(false);
    const onTap = () => run(true);
    window.addEventListener('click', onTap, { once: true });
    return () => window.removeEventListener('click', onTap);
  }, [auth.isAuthenticated, auth.user?.isAdmin, alertMessages, alertGroups, alertSound, mutedIds]);

  // Contacts are read live from the database and kept in sync while the app is open.
  useEffect(() => {
    if (!auth.isAuthenticated || auth.user?.isAdmin) return undefined;
    let cancelled = false;
    type Row = { id: string; name: string; email: string; department: string; designation: string; employeeId?: string; countryCode?: string; phone?: string; publicKey?: Employee['publicKey']; avatar?: string | null };
    const styles: AvatarStyle[] = ['alex', 'priya', 'michael', 'jane'];
    const sync = () =>
      api<{ accounts: Row[]; needsSetup: Row[] }>('/api/directory')
        .then(({ accounts, needsSetup }) => {
          if (cancelled) return;
          const toEmp = (a: Row, i: number, pending: boolean): Employee => ({
            id: a.id,
            name: a.name,
            department: a.department || 'Team',
            designation: a.designation || 'Member',
            employeeId: a.employeeId ?? '',
            phone: a.phone ? `${a.countryCode} ${a.phone}` : '',
            email: a.email,
            about: [a.designation, a.department].filter(Boolean).join(' · '),
            isOnline: false,
            lastSeen: pending ? 'Needs setup' : 'Recently',
            avatarColor: '#0BA9C4',
            avatarStyle: styles[i % styles.length],
            avatarUrl: avatarUrlFor(a.avatar),
            needsSetup: pending,
            publicKey: a.publicKey ?? null,
          });
          const next = [
            ...accounts.map((a, i) => toEmp(a, i, false)),
            ...needsSetup.map((a, i) => toEmp(a, i + accounts.length, true)),
          ];
          // The directory is polled; don't re-render the whole app when nothing changed.
          setEmployees((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
          setDirectoryReady(true);
        })
        .catch((e: { status?: number }) => {
          // Session expired or never issued by the server: back to sign in.
          if (e?.status === 401) {
            tokenStore.clear();
            setAuth(EMPTY_AUTH);
          }
        });
    refreshDirectoryRef.current = () => void sync();
    void sync();
    const t = window.setInterval(() => {
      if (!document.hidden) void sync();
    }, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [auth.isAuthenticated, auth.user?.isAdmin]);

  // Writing JSON to localStorage is synchronous; batch bursts of changes into one write.
  useEffect(() => {
    const t = window.setTimeout(() => safeWrite(STORAGE_KEYS.conversations, conversations), 400);
    return () => window.clearTimeout(t);
  }, [conversations]);

  // Messages are end-to-end encrypted on the server and are NOT written to disk in plain text:
  // they are downloaded and decrypted again each time you sign in.

  useEffect(() => {
    safeWrite(STORAGE_KEYS.notifications, notifications);
  }, [notifications]);

  useEffect(() => {
    safeWrite(STORAGE_KEYS.settings, settings);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark');
    }
  }, [settings]);

  const pushToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setAuthStep = useCallback((step: AuthStep) => {
    setAuth((prev) => ({ ...prev, step }));
  }, []);

  const setPendingPhone = useCallback((countryCode: string, phone: string) => {
    setAuth((prev) => ({ ...prev, pendingCountryCode: countryCode, pendingPhone: phone }));
  }, []);

  const completeOnboarding = useCallback(
    (
      profile: Omit<UserProfile, 'id' | 'phone' | 'countryCode' | 'avatarColor' | 'avatarStyle'> & {
        avatarUrl?: string;
        avatarStyle?: AvatarStyle;
        avatarColor?: string;
        isAdmin?: boolean;
        accountId?: string;
      }
    ) => {
      const fullProfile: UserProfile = {
        id: 'me',
        name: profile.name.trim(),
        phone: auth.pendingPhone,
        countryCode: auth.pendingCountryCode || '+91',
        employeeId: profile.employeeId.trim(),
        department: profile.department,
        designation: profile.designation.trim(),
        about: profile.about.trim() || `${profile.designation.trim()} · ${profile.department}`,
        avatarUrl: profile.avatarUrl,
        avatarColor: profile.avatarColor || '#0BA9C4',
        avatarStyle: profile.avatarUrl ? 'custom' : profile.avatarStyle || 'alex',
        isAdmin: !!profile.isAdmin,
        accountId: profile.accountId,
      };
      void mockAuthService.saveProfile(fullProfile);
      setAuth((prev) => ({ ...prev, isAuthenticated: true, user: fullProfile }));
      pushToast(`Welcome to HyApp, ${fullProfile.name}!`, 'success');
    },
    [auth.pendingCountryCode, auth.pendingPhone, pushToast]
  );

  // Keep chat avatars in step with what each person has chosen.
  useEffect(() => {
    if (employees.length === 0) return;
    setConversations((prev) => {
      let changed = false;
      const next = prev.map((c) => {
        if (c.type !== 'direct') return c;
        const pid = c.participantIds.find((id) => id !== 'me');
        const emp = pid ? employees.find((e) => e.id === pid) : undefined;
        if (!emp || emp.avatarUrl === c.avatarUrl) return c;
        changed = true;
        return { ...c, avatarUrl: emp.avatarUrl };
      });
      return changed ? next : prev;
    });
  }, [employees]);

  const updateUserProfile = useCallback(
    (partial: Partial<UserProfile>) => {
      setAuth((prev) =>
        prev.user ? { ...prev, user: { ...prev.user, ...partial } } : prev
      );
      pushToast('Profile updated', 'success');
    },
    [pushToast]
  );

  /* -------- end-to-end encrypted transport (keys, outbox, inbox polling) -------- */
  const secure = useSecureSync({
    accountId: auth.user?.accountId,
    enabled: auth.isAuthenticated && !auth.user?.isAdmin && !!auth.user?.accountId,
    directoryReady,
    employees,
    conversations,
    activeConversationId,
    setConversations,
    setMessagesByConv,
    pushToast,
    refreshDirectory: () => refreshDirectoryRef.current(),
  });

  const deliver = useCallback(
    (conv: Conversation | undefined, msg: Message) => {
      if (!conv) return;
      const setStatus = (status: Message['status']) =>
        setMessagesByConv((prev) => ({
          ...prev,
          [conv.id]: (prev[conv.id] ?? []).map((m) => (m.id === msg.id ? { ...m, status } : m)),
        }));
      secure
        .sendMessage(conv, msg)
        .then((missing) => {
          if (missing && missing.length) {
            pushToast(
              conv.type === 'group'
                ? `${missing.join(', ')} will get this when they first sign in.`
                : `${missing[0]} has not signed in yet. Your message is saved and will be delivered when they do.`,
              'info'
            );
          }
        })
        .catch((e: Error) => {
          setStatus('failed');
          pushToast(e.message || 'Message could not be sent.', 'error');
        });
    },
    [secure, pushToast]
  );

  // Files expire 7 days after they were sent (the server deletes them too). Text stays.
  useEffect(() => {
    const prune = () => {
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      setMessagesByConv((prev) => {
        let changed = false;
        const next: Record<string, Message[]> = {};
        for (const [id, list] of Object.entries(prev)) {
          const expired = (m: Message) => m.attachments.length > 0 && m.timestamp < cutoff;
          const kept = list.filter((m) => !expired(m));
          if (kept.length !== list.length) {
            changed = true;
            list.filter(expired).forEach((m) =>
              m.attachments.forEach((a) => a.url.startsWith('blob:') && URL.revokeObjectURL(a.url))
            );
          }
          next[id] = kept;
        }
        return changed ? next : prev;
      });
    };
    const t = window.setInterval(prune, 10 * 60 * 1000);
    return () => window.clearInterval(t);
  }, []);

  const logout = useCallback(() => {
    void mockAuthService.logout();
    void disableAlerts(); // reads the session token before it is cleared below
    tokenStore.clear();
    secure.reset();
    setConversations([]);
    setMessagesByConv({});
    setEmployees([]);
    setDirectoryReady(false);
    setAuth(EMPTY_AUTH);
    setActiveSection('chats');
    setActiveConversationId(null);
    pushToast('Signed out successfully', 'info');
  }, [pushToast, secure]);

  const resetWorkspace = useCallback(() => {
    try {
      clearLegacyMockStorage();
      for (const key of Object.values(STORAGE_KEYS)) {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
    setEmployees([]);
    setConversations([]);
    setMessagesByConv({});
    setNotifications([]);
    setSettings(DEFAULT_SETTINGS);
    setAuth(EMPTY_AUTH);
    setActiveSection('chats');
    setActiveConversationId(null);
    pushToast('All local workspace data cleared', 'info');
  }, [pushToast]);

  const addEmployee = useCallback(
    (input: AddEmployeeInput): Employee => {
      const emp: Employee = {
        id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: input.name.trim(),
        department: input.department,
        designation: input.designation.trim(),
        employeeId: input.employeeId?.trim() || '',
        phone: input.phone?.trim() || '',
        email: input.email?.trim() || '',
        about: input.about?.trim() || `${input.designation.trim()} · ${input.department}`,
        isOnline: true,
        lastSeen: 'Added locally',
        avatarColor: input.avatarColor || '#0BA9C4',
        avatarStyle: input.avatarStyle || 'alex',
      };
      setEmployees((prev) => [...prev, emp]);
      pushToast(`${emp.name} added to directory`, 'success');
      return emp;
    },
    [pushToast]
  );

  const removeEmployee = useCallback(
    (employeeId: string) => {
      const target = employees.find((e) => e.id === employeeId);
      setEmployees((prev) => prev.filter((e) => e.id !== employeeId));
      if (target) {
        pushToast(`${target.name} removed from directory`, 'info');
      }
    },
    [employees, pushToast]
  );

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const updatePrivacySettings = useCallback((partial: Partial<AppSettings['privacy']>) => {
    setSettings((prev) => ({ ...prev, privacy: { ...prev.privacy, ...partial } }));
  }, []);

  const updateNotificationSettings = useCallback(
    (partial: Partial<AppSettings['notifications']>) => {
      setSettings((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, ...partial },
      }));
    },
    []
  );

  const selectConversation = useCallback((id: string | null) => {
    setActiveConversationId(id);
    if (!id) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === id && c.unreadCount > 0 ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const getEmployeeById = useCallback(
    (id: string) => employees.find((e) => e.id === id),
    [employees]
  );

  const sendMessage = useCallback(
    (
      conversationId: string,
      text: string,
      attachments: Attachment[] = [],
      replyToId?: string
    ) => {
      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0) return;

      const conv = conversations.find((c) => c.id === conversationId);
      if (conv?.isBlocked) {
        pushToast('Unblock this contact to send messages.', 'error');
        return;
      }

      const nowIso = new Date().toISOString();
      const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const base = { conversationId, senderId: 'me', status: 'sent' as const, replyToId, reactions: [] };
      // Files and text go as separate messages: the file expires, the words stay.
      const outgoing: Message[] = [];
      if (attachments.length) {
        outgoing.push({
          ...base,
          id: attachments.length && trimmed ? `${msgId}-f` : msgId,
          text: '',
          timestamp: nowIso,
          attachments: attachments.map((a) => ({ ...a, conversationId, senderId: 'me' })),
        });
      }
      if (trimmed) {
        const after = new Date(Date.parse(nowIso) + outgoing.length).toISOString();
        outgoing.push({ ...base, id: msgId, text: trimmed, timestamp: after, attachments: [] });
      }

      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: [...(prev[conversationId] ?? []), ...outgoing],
      }));
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, updatedAt: nowIso, lastMessageId: msgId, isArchived: false }
            : c
        )
      );
      outgoing.forEach((m) => deliver(conv, m));
    },
    [conversations, pushToast, deliver]
  );

  const forwardMessage = useCallback(
    (message: Message, targetConversationId: string) => {
      const nowIso = new Date().toISOString();
      const fwdId = `msg-fwd-${Date.now()}`;
      const fwd: Message = {
        id: fwdId,
        conversationId: targetConversationId,
        senderId: 'me',
        text: message.text,
        timestamp: nowIso,
        status: 'sent',
        reactions: [],
        attachments: message.attachments.map((a) => ({
          ...a,
          id: `${a.id}-f-${Date.now()}`,
          conversationId: targetConversationId,
        })),
        isForwarded: true,
      };
      setMessagesByConv((prev) => ({
        ...prev,
        [targetConversationId]: [...(prev[targetConversationId] ?? []), fwd],
      }));
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConversationId ? { ...c, updatedAt: nowIso, lastMessageId: fwdId } : c
        )
      );
      const target = conversations.find((c) => c.id === targetConversationId);
      pushToast(`Forwarded to ${target?.name ?? 'chat'}`, 'success');
      deliver(target, fwd);
    },
    [conversations, pushToast, deliver]
  );

  const toggleStarMessage = useCallback((conversationId: string, messageId: string) => {
    setMessagesByConv((prev) => ({
      ...prev,
      [conversationId]: (prev[conversationId] ?? []).map((m) =>
        m.id === messageId ? { ...m, isStarred: !m.isStarred } : m
      ),
    }));
  }, []);

  const deleteMessage = useCallback(
    (conversationId: string, messageId: string) => {
      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] ?? []).map((m) =>
          m.id === messageId
            ? { ...m, text: 'This message was deleted', attachments: [], isDeleted: true }
            : m
        ),
      }));
      pushToast('Message deleted', 'info');
    },
    [pushToast]
  );

  const reactToMessage = useCallback(
    (conversationId: string, messageId: string, emoji: string) => {
      setMessagesByConv((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] ?? []).map((m) =>
          m.id === messageId
            ? { ...m, reactions: toggleReaction(m.reactions, emoji, 'me') }
            : m
        ),
      }));
    },
    []
  );

  const startDirectChat = useCallback(
    (employeeId: string) => {
      if (employees.find((e) => e.id === employeeId)?.needsSetup) {
        pushToast('This person has no login yet. Ask your admin to set them up.', 'info');
        return '';
      }
      const existing = conversations.find(
        (c) => c.type === 'direct' && c.participantIds.includes(employeeId)
      );
      if (existing) {
        setConversations((prev) =>
          prev.map((c) => (c.id === existing.id ? { ...c, isArchived: false, unreadCount: 0 } : c))
        );
        setActiveSection('chats');
        setActiveConversationId(existing.id);
        return existing.id;
      }
      const emp = employees.find((e) => e.id === employeeId);
      if (!emp) return '';
      const newId = `conv-${employeeId}-${Date.now()}`;
      const newConv: Conversation = {
        id: newId,
        type: 'direct',
        name: emp.name,
        participantIds: ['me', emp.id],
        adminIds: [],
        avatarStyle: emp.avatarStyle,
        avatarColor: emp.avatarColor,
        avatarUrl: emp.avatarUrl,
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        updatedAt: new Date().toISOString(),
      };
      setConversations((prev) => [newConv, ...prev]);
      setMessagesByConv((prev) => ({ ...prev, [newId]: [] }));
      setActiveSection('chats');
      setActiveConversationId(newId);
      return newId;
    },
    [conversations, employees]
  );

  const createGroup = useCallback(
    (input: { name: string; description: string; memberIds: string[]; avatarUrl?: string }) => {
      const newId = `conv-grp-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const newConv: Conversation = {
        id: newId,
        type: 'group',
        name: input.name.trim(),
        description: input.description.trim() || 'Team collaboration group on HyApp.',
        participantIds: Array.from(new Set(['me', ...input.memberIds])),
        adminIds: ['me'],
        avatarStyle: input.avatarUrl ? 'custom' : 'design-group',
        avatarColor: '#0BA9C4',
        avatarUrl: input.avatarUrl,
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        updatedAt: nowIso,
      };
      const sysMsg: Message = {
        id: `sys-${Date.now()}`,
        conversationId: newId,
        senderId: 'me',
        text: '',
        timestamp: nowIso,
        status: 'read',
        reactions: [],
        attachments: [],
        systemEvent: `You created the group "${newConv.name}"`,
      };
      setConversations((prev) => [newConv, ...prev]);
      setMessagesByConv((prev) => ({ ...prev, [newId]: [sysMsg] }));
      setNotifications((prev) => [
        {
          id: `notif-grp-${Date.now()}`,
          type: 'group',
          title: 'New Group Created',
          body: `${newConv.name} with ${newConv.participantIds.length} members`,
          conversationId: newId,
          timestamp: nowIso,
          isRead: false,
        },
        ...prev,
      ]);
      setActiveSection('groups');
      setActiveConversationId(newId);
      pushToast(`Group "${newConv.name}" created`, 'success');
      void secure.broadcastGroup(newConv).catch(() => pushToast('Could not notify group members.', 'error'));
      return newId;
    },
    [pushToast, secure]
  );

  const addGroupMembers = useCallback(
    (groupId: string, memberIds: string[]) => {
      const names = memberIds
        .map((id) => employees.find((e) => e.id === id)?.name)
        .filter(Boolean)
        .join(', ');
      setConversations((prev) =>
        prev.map((c) =>
          c.id === groupId
            ? { ...c, participantIds: Array.from(new Set([...c.participantIds, ...memberIds])) }
            : c
        )
      );
      const grp = conversations.find((c) => c.id === groupId);
      if (grp) {
        void secure
          .broadcastGroup({ ...grp, participantIds: Array.from(new Set([...grp.participantIds, ...memberIds])) })
          .catch(() => undefined);
      }
      if (names) {
        const sysMsg: Message = {
          id: `sys-${Date.now()}`,
          conversationId: groupId,
          senderId: 'me',
          text: '',
          timestamp: new Date().toISOString(),
          status: 'read',
          reactions: [],
          attachments: [],
          systemEvent: `You added ${names}`,
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [groupId]: [...(prev[groupId] ?? []), sysMsg],
        }));
        pushToast(`Added ${names} to group`, 'success');
      }
    },
    [employees, pushToast, conversations, secure]
  );

  const removeGroupMember = useCallback(
    (groupId: string, memberId: string) => {
      const emp = employees.find((e) => e.id === memberId);
      const grp = conversations.find((c) => c.id === groupId);
      if (grp) {
        void secure
          .broadcastGroup(
            {
              ...grp,
              participantIds: grp.participantIds.filter((id) => id !== memberId),
              adminIds: grp.adminIds.filter((id) => id !== memberId),
            },
            [memberId]
          )
          .catch(() => undefined);
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === groupId
            ? {
                ...c,
                participantIds: c.participantIds.filter((id) => id !== memberId),
                adminIds: c.adminIds.filter((id) => id !== memberId),
              }
            : c
        )
      );
      if (emp) {
        const sysMsg: Message = {
          id: `sys-${Date.now()}`,
          conversationId: groupId,
          senderId: 'me',
          text: '',
          timestamp: new Date().toISOString(),
          status: 'read',
          reactions: [],
          attachments: [],
          systemEvent: `You removed ${emp.name}`,
        };
        setMessagesByConv((prev) => ({
          ...prev,
          [groupId]: [...(prev[groupId] ?? []), sysMsg],
        }));
        pushToast(`Removed ${emp.name}`, 'info');
      }
    },
    [employees, pushToast, conversations, secure]
  );

  const leaveGroup = useCallback(
    (groupId: string) => {
      const conv = conversations.find((c) => c.id === groupId);
      if (conv) {
        void secure
          .broadcastGroup({
            ...conv,
            participantIds: conv.participantIds.filter((id) => id !== 'me'),
            adminIds: conv.adminIds.filter((id) => id !== 'me'),
          })
          .catch(() => undefined);
      }
      setConversations((prev) => prev.filter((c) => c.id !== groupId));
      if (activeConversationId === groupId) {
        setActiveConversationId(null);
      }
      pushToast(`Left ${conv?.name ?? 'group'}`, 'info');
    },
    [activeConversationId, conversations, pushToast, secure]
  );

  const togglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isPinned: !c.isPinned } : c))
    );
  }, []);

  const toggleMuteConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isMuted: !c.isMuted } : c))
    );
  }, []);

  const toggleArchiveConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const target = prev.find((c) => c.id === id);
        if (target) {
          pushToast(
            target.isArchived ? 'Conversation unarchived' : 'Conversation archived',
            'info'
          );
        }
        return prev.map((c) => (c.id === id ? { ...c, isArchived: !c.isArchived } : c));
      });
    },
    [pushToast]
  );

  // Restrict: keep the chat but silence it (muted + moved to Archived), no alerts.
  const toggleRestrictConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const target = prev.find((c) => c.id === id);
        if (target) {
          pushToast(
            target.isRestricted ? `${target.name} unrestricted` : `${target.name} restricted`,
            'success'
          );
        }
        return prev.map((c) => {
          if (c.id !== id) return c;
          const on = !c.isRestricted;
          return { ...c, isRestricted: on, isMuted: on, isArchived: on };
        });
      });
    },
    [pushToast]
  );

  const toggleBlockConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const target = prev.find((c) => c.id === id);
        if (target) {
          pushToast(
            target.isBlocked ? `${target.name} unblocked` : `${target.name} blocked`,
            target.isBlocked ? 'success' : 'error'
          );
        }
        return prev.map((c) => (c.id === id ? { ...c, isBlocked: !c.isBlocked } : c));
      });
    },
    [pushToast]
  );

  const clearConversation = useCallback(
    (id: string) => {
      setMessagesByConv((prev) => ({ ...prev, [id]: [] }));
      pushToast('Conversation cleared', 'info');
    },
    [pushToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const startCall = useCallback(
    (conversationId: string, type: 'audio' | 'video') => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      setActiveCall({
        conversationId,
        type,
        name: conv.name,
        avatarStyle: conv.avatarStyle,
        avatarColor: conv.avatarColor,
        avatarUrl: conv.avatarUrl,
        startedAt: Date.now(),
        isMuted: false,
        isCameraOff: type === 'audio',
        status: 'calling',
      });
    },
    [conversations]
  );

  const toggleCallMute = useCallback(() => {
    setActiveCall((prev) => (prev ? { ...prev, isMuted: !prev.isMuted } : prev));
  }, []);

  const toggleCallCamera = useCallback(() => {
    setActiveCall((prev) => (prev ? { ...prev, isCameraOff: !prev.isCameraOff } : prev));
  }, []);

  const endCall = useCallback(() => {
    setActiveCall(null);
    pushToast('Call ended', 'info');
  }, [pushToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      auth,
      setAuthStep,
      setPendingPhone,
      completeOnboarding,
      updateUserProfile,
      logout,
      resetWorkspace,
      employees,
      addEmployee,
      removeEmployee,
      conversations,
      messagesByConv,
      notifications,
      settings,
      updateSettings,
      updatePrivacySettings,
      updateNotificationSettings,
      activeSection,
      setActiveSection,
      activeConversationId,
      selectConversation,
      typingConversationIds,
      sendMessage,
      forwardMessage,
      toggleStarMessage,
      deleteMessage,
      reactToMessage,
      startDirectChat,
      createGroup,
      addGroupMembers,
      removeGroupMember,
      leaveGroup,
      togglePinConversation,
      toggleMuteConversation,
      toggleArchiveConversation,
      toggleBlockConversation,
      toggleRestrictConversation,
      clearConversation,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
      previewAttachment,
      setPreviewAttachment,
      activeCall,
      startCall,
      toggleCallMute,
      toggleCallCamera,
      endCall,
      showNewChatModal,
      setShowNewChatModal,
      showNewGroupModal,
      setShowNewGroupModal,
      showAddContactModal,
      setShowAddContactModal,
      showGlobalSearch,
      setShowGlobalSearch,
      getEmployeeById,
      secure,
    }),
    [
      auth,
      setAuthStep,
      setPendingPhone,
      completeOnboarding,
      updateUserProfile,
      logout,
      resetWorkspace,
      employees,
      addEmployee,
      removeEmployee,
      conversations,
      messagesByConv,
      notifications,
      settings,
      updateSettings,
      updatePrivacySettings,
      updateNotificationSettings,
      activeSection,
      activeConversationId,
      selectConversation,
      typingConversationIds,
      sendMessage,
      forwardMessage,
      toggleStarMessage,
      deleteMessage,
      reactToMessage,
      startDirectChat,
      createGroup,
      addGroupMembers,
      removeGroupMember,
      leaveGroup,
      togglePinConversation,
      toggleMuteConversation,
      toggleArchiveConversation,
      toggleBlockConversation,
      toggleRestrictConversation,
      clearConversation,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
      previewAttachment,
      activeCall,
      startCall,
      toggleCallMute,
      toggleCallCamera,
      endCall,
      showNewChatModal,
      showNewGroupModal,
      showAddContactModal,
      showGlobalSearch,
      getEmployeeById,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
