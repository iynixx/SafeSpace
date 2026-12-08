import { API_BASE_URL } from './apiConfig';

export type UserRole = 'ROLE_STUDENT' | 'ROLE_ADMIN';

export interface UserSession {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  token: string;
}

const DEFAULT_STUDENT_SESSION: UserSession = {
  userId: 'USR-01',
  email: 'user@usm.my',
  fullName: 'User',
  role: 'ROLE_STUDENT',
  token: 'DEMO-TOKEN-USER',
};

const DEFAULT_ADMIN_SESSION: UserSession = {
  userId: 'ADMIN-01',
  email: 'admin@usm.my',
  fullName: 'Admin',
  role: 'ROLE_ADMIN',
  token: 'DEMO-TOKEN-ADMIN',
};

class AuthService {
  private currentSession: UserSession | null = null;

  getCurrentUser(): UserSession | null {
    return this.currentSession ? { ...this.currentSession } : null;
  }

  isAuthenticated(): boolean {
    return this.currentSession !== null;
  }

  isSecurityAdmin(): boolean {
    return this.currentSession?.role === 'ROLE_ADMIN';
  }

  /**
   * Role switcher helper for CAT304 presentation mode.
   */
  switchRole(role: UserRole): UserSession {
    if (role === 'ROLE_ADMIN') {
      this.currentSession = { ...DEFAULT_ADMIN_SESSION };
    } else {
      this.currentSession = { ...DEFAULT_STUDENT_SESSION };
    }
    return { ...this.currentSession };
  }

  logout(): void {
    this.currentSession = null;
  }

  async register(
    email: string,
    password: string,
    fullName?: string,
    phoneNumber?: string,
    privacyConsent?: { accepted: boolean; policyVersion?: string }
  ): Promise<{ success: boolean; data?: UserSession; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password: cleanPassword,
          fullName: fullName?.trim() || 'User',
          phoneNumber: phoneNumber?.trim() || '',
          privacyConsentAccepted: Boolean(privacyConsent?.accepted),
          privacyPolicyVersion:
            privacyConsent?.policyVersion || 'MY-PDPA-2026-v1',
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data: UserSession = await response.json();
        data.fullName = 'User';
        return { success: true, data };
      }

      const errData = await response.json().catch(() => null);
      if (response.status === 409) {
        return { success: false, error: 'This email is already registered.' };
      }
      return {
        success: false,
        error: errData?.message || `Registration failed (HTTP ${response.status}).`,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return {
          success: false,
          error: 'Request timed out. Please verify Spring Boot backend (port 8080) is running.',
        };
      }
      return {
        success: false,
        error: 'Cannot connect to SafeSpace server (port 8080). Please start the backend server.',
      };
    }
  }

  async login(
    email: string,
    password: string
  ): Promise<{ success: boolean; data?: UserSession; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data: UserSession = await response.json();
        data.fullName = data.role === 'ROLE_ADMIN' ? 'Admin' : 'User';
        this.currentSession = data;
        return { success: true, data };
      }

      const errData = await response.json().catch(() => null);
      if (response.status === 401) {
        return { success: false, error: errData?.message || 'Invalid email or password.' };
      }
      return {
        success: false,
        error: errData?.message || `Sign in failed (HTTP ${response.status}).`,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return {
          success: false,
          error: 'Connection timed out. Please verify Spring Boot backend (port 8080) is running.',
        };
      }
      return {
        success: false,
        error: 'Cannot connect to SafeSpace server (port 8080). Please start the backend server.',
      };
    }
  }
}

export const authService = new AuthService();
