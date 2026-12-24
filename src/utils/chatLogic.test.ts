import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateUnreadTotals,
  categorizeFile,
  extractUrls,
  filterAndSortEmployees,
  filterConversations,
  formatFileSize,
  getDeviceTypeFromWidth,
  toggleReaction,
  validateOtpCode,
  validatePhoneNumber,
} from './chatLogic';
import type { Conversation, Employee } from '../types';

test('getDeviceTypeFromWidth classifies mobile, tablet, and desktop viewports', () => {
  assert.equal(getDeviceTypeFromWidth(390), 'mobile');
  assert.equal(getDeviceTypeFromWidth(768), 'tablet');
  assert.equal(getDeviceTypeFromWidth(1024), 'desktop');
  assert.equal(getDeviceTypeFromWidth(1440), 'desktop');
});

test('validatePhoneNumber enforces +91 and international rules', () => {
  assert.equal(validatePhoneNumber('9876543210', '+91').valid, true);
  assert.equal(validatePhoneNumber('98765 43210', '+91').valid, true);
  assert.equal(validatePhoneNumber('1234567890', '+91').valid, false);
  assert.equal(validatePhoneNumber('98765', '+91').valid, false);
  assert.equal(validatePhoneNumber('', '+91').valid, false);
  assert.equal(validatePhoneNumber('4155550199', '+1').valid, true);
  assert.equal(validatePhoneNumber('123', '+1').valid, false);
});

test('validateOtpCode accepts 0000 and rejects incorrect codes', () => {
  assert.equal(validateOtpCode('0000').valid, true);
  assert.equal(validateOtpCode('1234').valid, false);
  assert.match(validateOtpCode('1234').error ?? '', /0000/);
  assert.equal(validateOtpCode('00').valid, false);
});

test('categorizeFile maps enterprise extensions accurately', () => {
  assert.equal(categorizeFile('Q4_Report.PDF'), 'document');
  assert.equal(categorizeFile('Roadmap.pptx'), 'document');
  assert.equal(categorizeFile('Budget.xlsx'), 'spreadsheet');
  assert.equal(categorizeFile('mockup.png'), 'image');
  assert.equal(categorizeFile('demo.mp4'), 'video');
  assert.equal(categorizeFile('sync.m4a'), 'audio');
  assert.equal(categorizeFile('assets.zip'), 'archive');
  assert.equal(categorizeFile('notes.unknown'), 'other');
});

test('formatFileSize formats bytes cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');
});

test('extractUrls finds unique links', () => {
  const urls = extractUrls('Check https://chatflow.internal/docs and https://chatflow.internal/docs.');
  assert.equal(urls.length, 2);
});

test('filterConversations pins first, filters unread, archived, and search query', () => {
  const convs: Conversation[] = [
    {
      id: 'c1',
      type: 'direct',
      name: 'Alex Johnson',
      participantIds: ['me', 'e1'],
      adminIds: [],
      avatarStyle: 'alex',
      avatarColor: '#7650D8',
      unreadCount: 2,
      isPinned: false,
      isMuted: false,
      isArchived: false,
      updatedAt: '2026-12-20T10:30:00Z',
    },
    {
      id: 'c2',
      type: 'group',
      name: 'Design Team',
      participantIds: ['me', 'e1', 'e2'],
      adminIds: ['me'],
      avatarStyle: 'design-group',
      avatarColor: '#7650D8',
      unreadCount: 0,
      isPinned: true,
      isMuted: false,
      isArchived: false,
      updatedAt: '2026-12-19T10:00:00Z',
    },
    {
      id: 'c3',
      type: 'direct',
      name: 'Old Thread',
      participantIds: ['me', 'e3'],
      adminIds: [],
      avatarStyle: 'david',
      avatarColor: '#5936B7',
      unreadCount: 1,
      isPinned: false,
      isMuted: true,
      isArchived: true,
      updatedAt: '2026-12-10T10:00:00Z',
    },
  ];
  const all = filterConversations(convs, { query: '', filter: 'all' });
  assert.deepEqual(
    all.map((c) => c.id),
    ['c2', 'c1']
  );
  assert.deepEqual(
    filterConversations(convs, { query: '', filter: 'unread' }).map((c) => c.id),
    ['c1']
  );
  assert.deepEqual(
    filterConversations(convs, { query: '', filter: 'all', archivedOnly: true }).map((c) => c.id),
    ['c3']
  );
  assert.deepEqual(
    filterConversations(convs, { query: 'alex', filter: 'all' }).map((c) => c.id),
    ['c1']
  );
  assert.deepEqual(calculateUnreadTotals(convs), {
    totalChats: 2,
    totalGroups: 0,
    totalArchived: 1,
  });
});

test('filterAndSortEmployees filters by department and sorts alphabetically', () => {
  const emps: Employee[] = [
    {
      id: 'e2',
      name: 'Zara Khan',
      department: 'Design',
      designation: 'Lead',
      employeeId: 'CF-02',
      phone: '+919000000002',
      email: 'zara@techflow.io',
      about: '',
      isOnline: true,
      lastSeen: '',
      avatarColor: '#7650D8',
      avatarStyle: 'maya',
    },
    {
      id: 'e1',
      name: 'Alex Johnson',
      department: 'Design',
      designation: 'Designer',
      employeeId: 'CF-01',
      phone: '+919000000001',
      email: 'alex@techflow.io',
      about: '',
      isOnline: true,
      lastSeen: '',
      avatarColor: '#7650D8',
      avatarStyle: 'alex',
    },
    {
      id: 'e3',
      name: 'Rohan Mehta',
      department: 'Engineering',
      designation: 'SWE',
      employeeId: 'CF-03',
      phone: '+919000000003',
      email: 'rohan@techflow.io',
      about: '',
      isOnline: false,
      lastSeen: '',
      avatarColor: '#5936B7',
      avatarStyle: 'rohan',
    },
  ];
  const design = filterAndSortEmployees(emps, '', 'Design');
  assert.deepEqual(
    design.map((e) => e.name),
    ['Alex Johnson', 'Zara Khan']
  );
});

test('toggleReaction adds and removes reactions cleanly', () => {
  const r1 = toggleReaction([], '👍', 'me');
  assert.deepEqual(r1, [{ emoji: '👍', userIds: ['me'] }]);
  const r2 = toggleReaction(r1, '👍', 'e1');
  assert.deepEqual(r2, [{ emoji: '👍', userIds: ['me', 'e1'] }]);
  const r3 = toggleReaction(r2, '👍', 'me');
  assert.deepEqual(r3, [{ emoji: '👍', userIds: ['e1'] }]);
  const r4 = toggleReaction(r3, '👍', 'e1');
  assert.deepEqual(r4, []);
});
