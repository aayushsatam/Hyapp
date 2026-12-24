import type {
  AppSettings,
  AvatarStyle,
  Conversation,
  Employee,
  Message,
  NotificationItem,
} from '../types';

export const DEPARTMENTS = [
  'All',
  'Design',
  'Engineering',
  'Product',
  'Marketing',
  'Sales',
  'HR',
  'Finance',
  'Support',
  'Operations',
] as const;

export const COUNTRY_CODES = [
  { code: '+91', label: 'India', flag: 'IN' },
  { code: '+1', label: 'United States', flag: 'US' },
  { code: '+44', label: 'United Kingdom', flag: 'UK' },
  { code: '+65', label: 'Singapore', flag: 'SG' },
  { code: '+971', label: 'UAE', flag: 'AE' },
  { code: '+49', label: 'Germany', flag: 'DE' },
  { code: '+61', label: 'Australia', flag: 'AU' },
  { code: '+81', label: 'Japan', flag: 'JP' },
];

export const AVATAR_PRESETS: Array<{ style: AvatarStyle; color: string; label: string }> = [
  { style: 'alex', color: '#0BA9C4', label: 'Purple Hoodie' },
  { style: 'jane', color: '#6B4AC4', label: 'Classic Studio' },
  { style: 'michael', color: '#4E6AF0', label: 'Blue Casual' },
  { style: 'emily', color: '#E17BA6', label: 'Rose Studio' },
  { style: 'priya', color: '#0BA9C4', label: 'Violet Modern' },
  { style: 'sarah', color: '#906FE0', label: 'Lavender Pro' },
];

// Zero pre-seeded fake data: workspace starts completely clean.
// Stand-in for the backend registry: every registered user shows up in Contacts.
// Contacts are loaded live from the database (see /api/directory).
export const INITIAL_EMPLOYEES: Employee[] = [];
export const INITIAL_CONVERSATIONS: Conversation[] = [];
export const INITIAL_MESSAGES: Record<string, Message[]> = {};
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  wallpaper: 'default',
  privacy: {
    lastSeen: 'everyone',
    onlineStatus: 'everyone',
    profilePhoto: 'everyone',
  },
  notifications: {
    messages: true,
    groups: true,
    sound: true,
    filePreviews: true,
  },
};
