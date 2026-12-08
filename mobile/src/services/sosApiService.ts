
import { API_BASE_URL } from './apiConfig';
import { GPSCoordinates } from './locationService';
import { authService } from './authService';

export type SOSIncidentStatus =
  | 'INITIATING'
  | 'DISPATCH_ATTEMPTED'
  | 'DISPATCHED'
  | 'ACKNOWLEDGED'
  | 'RESOLVED'
  | 'CANCELLED';

export type EmergencyMode = 'ESCAPE' | 'HIDE_AND_RESCUE' | 'NONE';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED';

export interface SOSResponse {
  incidentId: string;
  studentId: string;
  status: SOSIncidentStatus;
  mode: EmergencyMode;
  locationAttached: boolean;
  createdAt: string;
  message: string;
  acknowledgedBy?: string;
  fcmAcceptedCount?: number;
  fcmFailedCount?: number;
  deliveryGuarantee?: string;
}

export interface SOSIncidentDetail {
  incidentId: string;
  studentId: string;
  status: SOSIncidentStatus;
  mode: EmergencyMode;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  createdAt: string;
  updatedAt?: string;
  resolvedAt?: string;
  evidenceIds?: string[];
}

export interface BackendHealthResponse {
  status: string;
  service: string;
  timestamp: string;
  message: string;
}

export interface TrustedContact {
  contactId: string;
  studentId: string;
  recipientUserId?: string | null;
  name: string;
  phoneNumber: string;
  relationship: string;
  consentGranted: boolean;
  invitationStatus?: InvitationStatus;
  invitationCode?: string;
  invitationExpiresAt?: string;
  createdAt: string;
}

export interface AddContactPayload {
  studentId?: string;
  name: string;
  phoneNumber: string;
  relationship: string;
  consentGranted: boolean;
}

export interface AcceptInvitationResponse {
  contactId: string;
  studentId: string;
  recipientUserId?: string;
  name: string;
  phoneNumber: string;
  relationship: string;
  consentGranted: boolean;
  invitationStatus: InvitationStatus;
  createdAt: string;
}

function getAuthHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {};

  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }

  const token = authService.getCurrentUser()?.token;

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
}

async function parseErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const body = await response.json();

    if (body && typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
  } catch {
    // Ignore JSON parse failure
  }

  return fallback;
}

/**
 * Check if the backend is reachable.
 */
export async function checkSOSBackendHealth(): Promise<{
  success: boolean;
  data?: BackendHealthResponse;
  error?: string;
}> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    try {
      const response = await fetch(`${API_BASE_URL}/sos/health`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          success: false,
          error: `Backend responded with HTTP ${response.status}`,
        };
      }

      const data: BackendHealthResponse = await response.json();

      return { success: true, data };
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err: any) {
    return {
      success: false,
      error:
        err.name === 'AbortError'
          ? 'Connection timed out'
          : err.message || 'Network error',
    };
  }
}

/**
 * Activate an SOS emergency session on the backend.
 * Location is optional so the alert can be persisted immediately.
 */
export async function activateSOSApi(
  _studentId: string,
  mode: EmergencyMode = 'NONE',
  location: GPSCoordinates | null = null
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const payload = {
      mode,
      latitude: location ? location.latitude : null,
      longitude: location ? location.longitude : null,
      accuracy: location ? location.accuracy : null,
      locationTimestamp: location ? location.timestamp : null,
    };

    const response = await fetch(`${API_BASE_URL}/sos/activate`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const msg = await parseErrorMessage(
        response,
        `Error ${response.status}: Failed to activate SOS`
      );

      return { success: false, error: msg };
    }

    const data: SOSResponse = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Network request failed',
    };
  }
}

/**
 * Update GPS coordinates for an active incident.
 */
export async function updateSOSLocationApi(
  incidentId: string,
  location: GPSCoordinates
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const payload = {
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      timestamp: location.timestamp,
    };

    const response = await fetch(
      `${API_BASE_URL}/sos/${encodeURIComponent(incidentId)}/location`,
      {
        method: 'PATCH',
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: SOSResponse = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to update location',
    };
  }
}

/**
 * Safely terminate/resolve an SOS incident.
 */
export async function terminateSOSApi(
  incidentId: string
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/sos/${encodeURIComponent(incidentId)}/terminate`,
      {
        method: 'POST',
        headers: getAuthHeaders(true),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: SOSResponse = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to terminate SOS',
    };
  }
}

/**
 * Fetch the authenticated student's trusted contacts.
 */
export async function getTrustedContactsApi(
  _studentId?: string
): Promise<{ success: boolean; data?: TrustedContact[]; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/contacts`, {
      method: 'GET',
      headers: getAuthHeaders(false),
    });

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: TrustedContact[] = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Network error',
    };
  }
}

/**
 * Add a trusted contact and generate an invitation.
 * The returned invitation code should be shared securely with the contact.
 */
export async function addTrustedContactApi(
  payload: AddContactPayload
): Promise<{ success: boolean; data?: TrustedContact; error?: string }> {
  try {
    const { studentId: _ignored, ...safePayload } = payload;

    const response = await fetch(`${API_BASE_URL}/contacts`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(safePayload),
    });

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: TrustedContact = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to add contact',
    };
  }
}

/**
 * Accept a trusted-contact invitation.
 * The recipient must be logged in using their own SafeSpace account.
 */
export async function acceptTrustedContactInvitationApi(
  invitationCode: string
): Promise<{
  success: boolean;
  data?: AcceptInvitationResponse;
  error?: string;
}> {
  try {
    const cleanCode = invitationCode.trim();

    if (!cleanCode) {
      return {
        success: false,
        error: 'Please enter an invitation code.',
      };
    }

    const response = await fetch(
      `${API_BASE_URL}/contacts/accept-invitation`,
      {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          invitationCode: cleanCode,
        }),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(
        response,
        `HTTP ${response.status}: Failed to accept invitation`
      );

      return { success: false, error: msg };
    }

    const data: AcceptInvitationResponse = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to accept invitation',
    };
  }
}

/**
 * Delete a trusted contact.
 */
export async function deleteTrustedContactApi(
  contactId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/contacts/${encodeURIComponent(contactId)}`,
      {
        method: 'DELETE',
        headers: getAuthHeaders(false),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to delete contact',
    };
  }
}

/**
 * Admin: Fetch all active SOS incidents.
 */
export async function getActiveIncidentsApi(): Promise<{
  success: boolean;
  data?: SOSIncidentDetail[];
  error?: string;
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/sos/active`, {
      method: 'GET',
      headers: getAuthHeaders(false),
    });

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: SOSIncidentDetail[] = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to fetch active incidents',
    };
  }
}

/**
 * Admin: Acknowledge an incident in the SafeSpace admin console.
 */
export async function acknowledgeSOSApi(
  incidentId: string,
  _officerName: string,
  dispatchNotes: string
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/sos/${encodeURIComponent(incidentId)}/acknowledge`,
      {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ dispatchNotes }),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: SOSResponse = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to acknowledge SOS',
    };
  }
}

/**
 * Fetch incident details by ID for live status updates.
 */
export async function getIncidentDetailApi(
  incidentId: string
): Promise<{ success: boolean; data?: SOSIncidentDetail; error?: string }> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/sos/${encodeURIComponent(incidentId)}`,
      {
        method: 'GET',
        headers: getAuthHeaders(false),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    const data: SOSIncidentDetail = await response.json();

    return { success: true, data };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to fetch incident',
    };
  }
}

export async function attachSOSEvidenceApi(
  incidentId: string,
  evidenceId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/sos/${encodeURIComponent(incidentId)}/evidence`,
      {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ evidenceId }),
      }
    );

    if (!response.ok) {
      const msg = await parseErrorMessage(response, `HTTP ${response.status}`);
      return { success: false, error: msg };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Failed to link evidence to SOS incident',
    };
  }
}
