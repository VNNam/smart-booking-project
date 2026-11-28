/**
 * ==============================================================================
 * DỰ ÁN: SMART MEETING ROOM BOOKING SYSTEM — CUSTOMER WEB APP
 * FILE: frontend/web/lib/clientAuth.ts
 * MÔ TẢ: Quản lý phiên đăng nhập trên trình duyệt (Token & User Profile)
 * ==============================================================================
 */

export interface ClientUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'CUSTOMER' | 'MEMBER';
  tierLabel: string;
  walletBalance: number;
  monthlyCancelCount: number;
  createdAt?: string;
  updatedAt?: string;
}

const TOKEN_KEY = 'smart_web_customer_token_v1';
const USER_KEY = 'smart_web_customer_user_v1';
const AUTH_EVENT = 'smart_web_auth_changed';

export const CustomerAuth = {
  getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  },

  getUser(): ClientUser | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as ClientUser) : null;
    } catch {
      return null;
    }
  },

  setSession(token: string, user: ClientUser): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event(AUTH_EVENT));
  },

  updateUser(user: ClientUser): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event(AUTH_EVENT));
  },

  clearSession(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event(AUTH_EVENT));
  },

  subscribe(callback: () => void): () => void {
    if (typeof window === 'undefined') return () => {};
    window.addEventListener(AUTH_EVENT, callback);
    window.addEventListener('storage', callback);
    return () => {
      window.removeEventListener(AUTH_EVENT, callback);
      window.removeEventListener('storage', callback);
    };
  },

  async authFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetch(url, { ...options, headers });
  },
};

