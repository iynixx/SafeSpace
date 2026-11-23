import { API_BASE_URL } from './apiConfig';
import { GPSCoordinates } from './locationService';

export type SOSIncidentStatus =
  | 'INITIATING'
  | 'DISPATCH_ATTEMPTED'
  | 'DISPATCHED'
  | 'ACKNOWLEDGED'
  | 'RESOLVED'
  | 'CANCELLED';

export type EmergencyMode = 'ESCAPE' | 'HIDE_AND_RESCUE' | 'NONE';

export interface SOSResponse {
  incidentId: string;
  studentId: string;
  status: SOSIncidentStatus;
  mode: EmergencyMode;
  locationAttached: boolean;
  createdAt: string;
  message: string;
  acknowledgedBy?: string;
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
}

export interface BackendHealthResponse {
  status: string;
  service: string;
  timestamp: string;
  message: string;
}

/**
 * Check if the backend is reachable
 */
export async function checkSOSBackendHealth(): Promise<{ success: boolean; data?: BackendHealthResponse; error?: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(`${API_BASE_URL}/sos/health`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return { success: false, error: `Backend responded with HTTP ${response.status}` };
    }

    const data: BackendHealthResponse = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.name === 'AbortError' ? 'Connection timed out' : err.message || 'Network error' };
  }
}

/**
 * Activate an SOS emergency session on the backend.
 * Location is optional so alert is dispatched immediately without waiting for GPS lock.
 */
export async function activateSOSApi(
  studentId: string,
  mode: EmergencyMode = 'NONE',
  location: GPSCoordinates | null = null
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const payload = {
      studentId,
      mode,
      latitude: location ? location.latitude : null,
      longitude: location ? location.longitude : null,
      accuracy: location ? location.accuracy : null,
      locationTimestamp: location ? location.timestamp : null,
    };

    const response = await fetch(`${API_BASE_URL}/sos/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errBody = await response.text();
      return { success: false, error: `Error ${response.status}: ${errBody || 'Failed to activate SOS'}` };
    }

    const data: SOSResponse = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network request failed' };
  }
}

/**
 * Patch GPS coordinates to an active incident once coordinates resolve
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

    const response = await fetch(`${API_BASE_URL}/sos/${incidentId}/location`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }

    const data: SOSResponse = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update location' };
  }
}

/**
 * Safely terminate/resolve the SOS incident
 */
export async function terminateSOSApi(
  incidentId: string
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/sos/${incidentId}/terminate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }

    const data: SOSResponse = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to terminate SOS' };
  }
}


export interface TrustedContact {
  contactId: string;
  studentId: string;
  name: string;
  phoneNumber: string;
  relationship: string;
  consentGranted: boolean;
  fcmToken?: string;
  createdAt: string;
}

export interface AddContactPayload {
  studentId: string;
  name: string;
  phoneNumber: string;
  relationship: string;
  consentGranted: boolean;
  fcmToken?: string;
}

/**
 * Fetch student's pre-enrolled trusted contacts
 */
export async function getTrustedContactsApi(
  studentId: string
): Promise<{ success: boolean; data?: TrustedContact[]; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/contacts/${studentId}`);
    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }
    const data: TrustedContact[] = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error' };
  }
}

/**
 * Enrol a new trusted contact with explicit consent
 */
export async function addTrustedContactApi(
  payload: AddContactPayload
): Promise<{ success: boolean; data?: TrustedContact; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const err = await response.text();
      return { success: false, error: err || `HTTP ${response.status}` };
    }
    const data: TrustedContact = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to add contact' };
  }
}

/**
 * Delete a trusted contact
 */
export async function deleteTrustedContactApi(
  contactId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/contacts/${contactId}`, {
      method: 'DELETE',
    });
    return { success: response.ok };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}


/**
 * Security Admin: Fetch all live active SOS incidents
 */
export async function getActiveIncidentsApi(): Promise<{
  success: boolean;
  data?: SOSIncidentDetail[];
  error?: string;
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/sos/active`);
    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }
    const data: SOSIncidentDetail[] = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to fetch active incidents' };
  }
}

/**
 * Security Admin: Acknowledge an incident and dispatch patrol
 */
export async function acknowledgeSOSApi(
  incidentId: string,
  officerName: string,
  dispatchNotes: string
): Promise<{ success: boolean; data?: SOSResponse; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/sos/${incidentId}/acknowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ officerName, dispatchNotes }),
    });
    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }
    const data: SOSResponse = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to acknowledge SOS' };
  }
}


/**
 * Fetch incident details by ID (used for live status updates)
 */
export async function getIncidentDetailApi(
  incidentId: string
): Promise<{ success: boolean; data?: SOSIncidentDetail; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/sos/${incidentId}`);
    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }
    const data: SOSIncidentDetail = await response.json();
    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to fetch incident' };
  }
}
