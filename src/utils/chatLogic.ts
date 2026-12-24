import type {
  ChatFilter,
  Conversation,
  DeviceType,
  Employee,
  FileCategory,
  Message,
} from '../types';

export const DEV_OTP_CODE = '0000';

export function getDeviceTypeFromWidth(width: number): DeviceType {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function validatePhoneNumber(
  rawPhone: string,
  countryCode: string
): { valid: boolean; digits: string; error?: string } {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) {
    return { valid: false, digits, error: 'Please enter your mobile number.' };
  }
  if (countryCode === '+91') {
    if (digits.length !== 10 || !/^[6-9]/.test(digits)) {
      return {
        valid: false,
        digits,
        error: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
      };
    }
    return { valid: true, digits };
  }
  if (digits.length < 7 || digits.length > 15) {
    return {
      valid: false,
      digits,
      error: 'Enter a valid mobile number (7–15 digits).',
    };
  }
  return { valid: true, digits };
}

export function validateOtpCode(otp: string): { valid: boolean; error?: string } {
  const clean = otp.replace(/\D/g, '');
  if (clean.length < 4) {
    return { valid: false, error: 'Please enter all 4 digits of the verification code.' };
  }
  if (clean !== DEV_OTP_CODE) {
    return {
      valid: false,
      error: 'Incorrect verification code. Please use 0000 for this development build.',
    };
  }
  return { valid: true };
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

export function categorizeFile(fileName: string, mimeType = ''): FileCategory {
  const ext = getFileExtension(fileName);
  if (['pdf', 'doc', 'docx', 'txt', 'ppt', 'pptx'].includes(ext)) return 'document';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'spreadsheet';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext) || mimeType.startsWith('image/')) {
    return 'image';
  }
  if (['mp4', 'mov', 'webm'].includes(ext) || mimeType.startsWith('video/')) {
    return 'video';
  }
  if (['mp3', 'wav', 'm4a', 'ogg'].includes(ext) || mimeType.startsWith('audio/')) {
    return 'audio';
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
  return 'other';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

export function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function filterConversations(
  conversations: Conversation[],
  options: {
    query: string;
    filter: ChatFilter;
    archivedOnly?: boolean;
    groupsOnly?: boolean;
    lastMessageTextById?: Record<string, string>;
  }
): Conversation[] {
  const q = options.query.trim().toLowerCase();
  const filtered = conversations.filter((conv) => {
    if (options.archivedOnly) {
      if (!conv.isArchived) return false;
    } else if (conv.isArchived) {
      return false;
    }
    if (options.groupsOnly && conv.type !== 'group') return false;
    if (options.filter === 'unread' && conv.unreadCount <= 0) return false;
    if (options.filter === 'pinned' && !conv.isPinned) return false;
    if (!q) return true;
    const preview = options.lastMessageTextById?.[conv.id] ?? '';
    return (
      conv.name.toLowerCase().includes(q) ||
      (conv.description ?? '').toLowerCase().includes(q) ||
      preview.toLowerCase().includes(q)
    );
  });
  return sortConversations(filtered);
}

export function calculateUnreadTotals(conversations: Conversation[]): {
  totalChats: number;
  totalGroups: number;
  totalArchived: number;
} {
  let totalChats = 0;
  let totalGroups = 0;
  let totalArchived = 0;
  for (const c of conversations) {
    if (c.isArchived) {
      totalArchived += c.unreadCount > 0 ? 1 : 0;
      continue;
    }
    if (c.type === 'group') {
      totalGroups += c.unreadCount;
    }
    totalChats += c.unreadCount;
  }
  return { totalChats, totalGroups, totalArchived };
}

export function filterAndSortEmployees(
  employees: Employee[],
  query: string,
  department: string
): Employee[] {
  const q = query.trim().toLowerCase();
  return employees
    .filter((emp) => {
      if (department && department !== 'All' && emp.department !== department) {
        return false;
      }
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.employeeId.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function toggleReaction(
  reactions: Message['reactions'],
  emoji: string,
  userId: string
): Message['reactions'] {
  const existing = reactions.find((r) => r.emoji === emoji);
  if (!existing) {
    return [...reactions, { emoji, userIds: [userId] }];
  }
  if (existing.userIds.includes(userId)) {
    const nextUsers = existing.userIds.filter((id) => id !== userId);
    if (nextUsers.length === 0) {
      return reactions.filter((r) => r.emoji !== emoji);
    }
    return reactions.map((r) => (r.emoji === emoji ? { ...r, userIds: nextUsers } : r));
  }
  return reactions.map((r) =>
    r.emoji === emoji ? { ...r, userIds: [...r.userIds, userId] } : r
  );
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatListTimestamp(iso: string, nowMs = Date.now()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);
  if (diffDays === 0) return formatShortTime(iso);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDateDivider(iso: string, nowMs = Date.now()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
