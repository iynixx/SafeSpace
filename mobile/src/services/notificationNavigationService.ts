import type { NotificationResponse } from 'expo-notifications';

export interface PendingSOSAlert {
  incidentId: string;
  contactId?: string;
}

class NotificationNavigationService {
  private pendingAlert: PendingSOSAlert | null = null;
  private readonly handledResponseKeys = new Set<string>();

  extractSOSAlertFromData(data: unknown): PendingSOSAlert | null {
    if (!data || typeof data !== 'object') {
      return null;
    }

    const record = data as Record<string, unknown>;
    const type = typeof record.type === 'string' ? record.type : '';
    const incidentId =
      typeof record.incidentId === 'string' ? record.incidentId.trim() : '';

    if (!incidentId) {
      return null;
    }

    if (type && type !== 'SOS_ALERT') {
      return null;
    }

    const contactId =
      typeof record.contactId === 'string' ? record.contactId.trim() : undefined;

    return { incidentId, contactId };
  }

  markResponseHandled(response: NotificationResponse): boolean {
    const id = response.notification.request.identifier;
    const action = response.actionIdentifier || 'default';
    const key = `${id}:${action}`;

    if (this.handledResponseKeys.has(key)) {
      return false;
    }

    this.handledResponseKeys.add(key);
    return true;
  }

  setPendingAlert(alert: PendingSOSAlert | null) {
    this.pendingAlert = alert;
  }

  consumePendingAlert(): PendingSOSAlert | null {
    const current = this.pendingAlert;
    this.pendingAlert = null;
    return current;
  }

  peekPendingAlert(): PendingSOSAlert | null {
    return this.pendingAlert;
  }
}

export const notificationNavigationService = new NotificationNavigationService();
