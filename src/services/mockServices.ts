import { categorizeFile, getFileExtension, validateOtpCode } from '../utils/chatLogic';
import type { Attachment, UserProfile } from '../types';
import type {
  IAuthService,
  IEncryptionService,
  IFileStorageService,
} from './interfaces';

export const mockAuthService: IAuthService = {
  async requestOtp() {
    await new Promise((r) => setTimeout(r, 250));
    return { sent: true, expiresInSec: 45 };
  },
  async verifyOtp(_countryCode, _phone, code) {
    await new Promise((r) => setTimeout(r, 200));
    const res = validateOtpCode(code);
    return res.valid ? { verified: true } : { verified: false, error: res.error };
  },
  async saveProfile(profile: UserProfile) {
    return profile;
  },
  async logout() {
    return;
  },
};

export const mockFileStorageService: IFileStorageService = {
  async uploadFile(file: File, onProgress?: (percent: number) => void): Promise<Attachment> {
    const objectUrl = URL.createObjectURL(file);
    if (onProgress) {
      for (const step of [25, 58, 86, 100]) {
        await new Promise((r) => setTimeout(r, 110));
        onProgress(step);
      }
    }
    return {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
      extension: getFileExtension(file.name) || 'file',
      category: categorizeFile(file.name, file.type),
      url: objectUrl,
      createdAt: new Date().toISOString(),
      senderId: 'me',
      conversationId: '',
      uploadProgress: 100,
    };
  },
  getPreviewUrl(attachment: Attachment) {
    return attachment.url;
  },
};

/**
 * Honest encryption architecture placeholder.
 * Never claims active end-to-end encryption in this frontend-only phase.
 */
export const mockEncryptionService: IEncryptionService = {
  isEnabled() {
    return false;
  },
  getStatusSummary() {
    return {
      mode: 'architecture-ready',
      label: 'Encryption Pending Backend Setup',
      description:
        'This workspace stores your messages, contacts, and settings locally in your browser and does not yet encrypt messages or files end-to-end. Connect a backend service to enable cross-device sync, SMS OTP, and encrypted file storage.',
      protocolPlanned: 'Planned: Device identity keys + per-conversation ratchets + AES-256-GCM file envelopes',
    };
  },
};
