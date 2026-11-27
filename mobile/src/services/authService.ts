import { API_BASE_URL } from './apiConfig';

export type UserRole = 'ROLE_STUDENT' | 'ROLE_ADMIN';

export interface UserSession {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  token: string;
}

// Default session on app startup (User)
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
  // No default session — user must sign in via LoginScreen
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
   * Fast 1-tap role switcher kept for CAT304 live demo (called from LoginScreen quick-fill).
   * Production apps would remove this.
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

  async login(email: string, password: string): Promise<{ success: boolean; data?: UserSession; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      let response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
      });

      // Backward-compatible fallback if backend is running the previous process
      if (!response.ok) {
        if (cleanEmail === 'user@usm.my' && cleanPassword === 'user123') {
          response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'student@usm.my', password: 'student123' }),
          });
        } else if (cleanEmail === 'admin@usm.my' && cleanPassword === 'admin123') {
          response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'security@usm.my', password: 'admin123' }),
          });
        }
      }

      if (response.ok) {
        const data: UserSession = await response.json();
        // Ensure displayed name is strictly 'User' or 'Admin'
        data.fullName = data.role === 'ROLE_ADMIN' ? 'Admin' : 'User';
        this.currentSession = data;
        return { success: true, data };
      }

      // Offline / local demo fallback
      if (cleanEmail === 'user@usm.my' && (cleanPassword === 'user123' || cleanPassword === 'student123')) {
        this.currentSession = { ...DEFAULT_STUDENT_SESSION };
        return { success: true, data: this.currentSession };
      }
      if (cleanEmail === 'admin@usm.my' && (cleanPassword === 'admin123')) {
        this.currentSession = { ...DEFAULT_ADMIN_SESSION };
        return { success: true, data: this.currentSession };
      }

      return { success: false, error: 'Invalid USM credentials' };
    } catch (err: any) {
      // If backend server is offline or unreachable, allow demo accounts so user is never blocked
      if (cleanEmail === 'user@usm.my' && (cleanPassword === 'user123' || cleanPassword === 'student123')) {
        this.currentSession = { ...DEFAULT_STUDENT_SESSION };
        return { success: true, data: this.currentSession };
      }
      if (cleanEmail === 'admin@usm.my' && cleanPassword === 'admin123') {
        this.currentSession = { ...DEFAULT_ADMIN_SESSION };
        return { success: true, data: this.currentSession };
      }
      return { success: false, error: 'Cannot connect to backend server. Please verify backend is running on port 8080.' };
    }
  }
}

export const authService = new AuthService();
