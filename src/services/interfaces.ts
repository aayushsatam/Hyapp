import type {
  Attachment,
  Conversation,
  Employee,
  Message,
  NotificationItem,
  UserProfile,
} from '../types';

/**
 * Service interfaces designed to decouple UI components from mock storage.
 * Future backend integrations (REST / WebSocket / real OTP / E2EE key service)
 * should implement these exact contracts.
 */
export interface IAuthService {
  requestOtp(countryCode: string, phone: string): Promise<{ sent: boolean; expiresInSec: number }>;
  verifyOtp(countryCode: string, phone: string, code: string): Promise<{ verified: boolean; error?: string }>;
  saveProfile(profile: UserProfile): Promise<UserProfile>;
  logout(): Promise<void>;
}

export interface IUserService {
  listEmployees(): Promise<Employee[]>;
  updateProfile(partial: Partial<UserProfile>): Promise<UserProfile>;
}

export interface IMessagingService {
  listConversations(): Promise<Conversation[]>;
  listMessages(conversationId: string): Promise<Message[]>;
  sendMessage(conversationId: string, text: string, attachments?: Attachment[], replyToId?: string): Promise<Message>;
}

export interface IGroupService {
  createGroup(input: {
    name: string;
    description: string;
    memberIds: string[];
    avatarUrl?: string;
  }): Promise<Conversation>;
  addMembers(groupId: string, memberIds: string[]): Promise<Conversation>;
  removeMember(groupId: string, memberId: string): Promise<Conversation>;
}

export interface IFileStorageService {
  uploadFile(file: File, onProgress?: (percent: number) => void): Promise<Attachment>;
  getPreviewUrl(attachment: Attachment): string;
}

export interface INotificationService {
  listNotifications(): Promise<NotificationItem[]>;
  markAllRead(): Promise<void>;
}

export interface IEncryptionService {
  isEnabled(): boolean;
  getStatusSummary(): {
    mode: 'architecture-ready' | 'active';
    label: string;
    description: string;
    protocolPlanned: string;
  };
}
