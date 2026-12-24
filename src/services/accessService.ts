/**
 * Access service for the invite-only sign-in flow, backed by the HyApp API
 * (Express + Supabase Postgres).
 *
 * - Sign up  -> creates an access request that stays "pending" until an admin approves it.
 * - Sign in  -> step 1 verifies the mobile number belongs to an active account,
 *               step 2 verifies the six-digit access code assigned to that account.
 */
import { ApiError, api, tokenStore } from './api';

export const ACCESS_KEY_LENGTH = 6;

export interface ApprovedAccount {
  id: string;
  countryCode: string;
  phone: string;
  name: string;
  email: string;
  employeeId: string;
  department: string;
  designation: string;
  status: 'active' | 'suspended' | 'pending';
  isAdmin: boolean;
  avatar?: string | null;
}

export interface AccessRequest {
  name: string;
  email: string;
  countryCode: string;
  phone: string;
}

export type NumberLookup =
  | { status: 'approved'; account: ApprovedAccount }
  | { status: 'pending' }
  | { status: 'suspended' }
  | { status: 'unknown' }
  | { status: 'error'; error: string };

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong.');

export const accessService = {
  /** Sign in, step 1: is this number registered? */
  async lookupNumber(countryCode: string, phone: string): Promise<NumberLookup> {
    try {
      return await api<NumberLookup>('/api/auth/lookup', { body: { countryCode, phone } });
    } catch (e) {
      return { status: 'error', error: errMsg(e) };
    }
  },

  /** Sign in, step 2: does the six-digit code match? */
  async verifyAccessKey(
    countryCode: string,
    phone: string,
    key: string,
  ): Promise<{ verified: true; account: ApprovedAccount } | { verified: false; error: string }> {
    try {
      const r = await api<{ token: string; account: ApprovedAccount }>('/api/auth/verify', {
        body: { countryCode, phone, key },
      });
      tokenStore.set(r.token);
      return { verified: true, account: r.account };
    } catch (e) {
      return { verified: false, error: errMsg(e) };
    }
  },

  /** Sign up: store a request that waits for review. */
  async requestAccess(
    input: AccessRequest,
  ): Promise<{ result: 'submitted' | 'already-pending' | 'already-registered' | 'error'; error?: string }> {
    try {
      return await api('/api/auth/request', { body: input });
    } catch (e) {
      return { result: 'error', error: errMsg(e) };
    }
  },

  signOut() {
    tokenStore.clear();
  },
};
