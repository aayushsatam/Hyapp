export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export type NavSection =
  | 'chats'
  | 'groups'
  | 'contacts'
  | 'starred'
  | 'archived'
  | 'settings';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export type FileCategory =
  | 'document'
  | 'spreadsheet'
  | 'image'
  | 'video'
  | 'audio'
  | 'archive'
  | 'other';

export interface Attachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  category: FileCategory;
  url: string;
  previewText?: string;
  durationSec?: number;
  uploadProgress?: number; // 0-100 while sending
  createdAt: string;
  senderId: string;
  conversationId: string;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  timestamp: string; // ISO string
  status: MessageStatus;
  replyToId?: string;
  reactions: MessageReaction[];
  attachments: Attachment[];
  isStarred?: boolean;
  isForwarded?: boolean;
  isDeleted?: boolean;
  systemEvent?: string;
}

export type AvatarStyle =
  | 'alex'
  | 'sarah'
  | 'jane'
  | 'michael'
  | 'emily'
  | 'priya'
  | 'arjun'
  | 'david'
  | 'maya'
  | 'rohan'
  | 'lisa'
  | 'omar'
  | 'nina'
  | 'kevin'
  | 'ananya'
  | 'lucas'
  | 'sophia'
  | 'vikram'
  | 'rocket'
  | 'design-group'
  | 'marketing-group'
  | 'support-group'
  | 'custom';

export interface Employee {
  id: string;
  name: string;
  department: string;
  designation: string;
  employeeId: string;
  phone: string;
  email: string;
  about: string;
  isOnline: boolean;
  lastSeen: string;
  avatarColor: string;
  avatarStyle: AvatarStyle;
  avatarUrl?: string;
  /** In the registry but has no login yet (admin still has to set a code). */
  needsSetup?: boolean;
  /** ECDH public key used to encrypt messages to this person. */
  publicKey?: { kty: 'EC'; crv: 'P-256'; x: string; y: string } | null;
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  countryCode: string;
  employeeId: string;
  department: string;
  designation: string;
  about: string;
  avatarUrl?: string;
  avatarColor: string;
  avatarStyle: AvatarStyle;
  isAdmin?: boolean;
  /** Server-side account id (used for end-to-end encryption). */
  accountId?: string;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name: string;
  description?: string;
  participantIds: string[];
  adminIds: string[];
  avatarStyle: AvatarStyle;
  avatarColor: string;
  avatarUrl?: string;
  unreadCount: number;
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  isBlocked?: boolean;
  isRestricted?: boolean;
  lastMessageId?: string;
  updatedAt: string; // ISO string
}

export interface NotificationItem {
  id: string;
  type: 'message' | 'group' | 'file' | 'invite';
  title: string;
  body: string;
  conversationId?: string;
  timestamp: string;
  isRead: boolean;
}

export type ChatWallpaper = 'default' | 'dots' | 'lavender' | 'grid';

export interface AppSettings {
  theme: 'light' | 'dark';
  wallpaper: ChatWallpaper;
  privacy: {
    lastSeen: 'everyone' | 'contacts' | 'nobody';
    onlineStatus: 'everyone' | 'nobody';
    profilePhoto: 'everyone' | 'contacts' | 'nobody';
  };
  notifications: {
    messages: boolean;
    groups: boolean;
    sound: boolean;
    filePreviews: boolean;
  };
}

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'error';
  message: string;
}

export interface ActiveCall {
  conversationId: string;
  type: 'audio' | 'video';
  name: string;
  avatarStyle: AvatarStyle;
  avatarColor: string;
  avatarUrl?: string;
  startedAt: number;
  isMuted: boolean;
  isCameraOff: boolean;
  status: 'calling' | 'connected';
}

export type AuthStep = 'welcome' | 'phone' | 'otp' | 'profile';

export interface AuthState {
  isAuthenticated: boolean;
  step: AuthStep;
  pendingCountryCode: string;
  pendingPhone: string;
  user: UserProfile | null;
}

export type ChatFilter = 'all' | 'unread' | 'pinned';
