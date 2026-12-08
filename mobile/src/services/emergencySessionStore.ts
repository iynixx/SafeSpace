import { SOSIncidentStatus, EmergencyMode } from './sosApiService';
import { GPSCoordinates } from './locationService';

export interface ActiveSessionData {
  incidentId: string | null;
  incidentStatus: SOSIncidentStatus | null;
  alertNotice: string | null;
  selectedMode: 'escape' | 'hide' | null;
  location: GPSCoordinates | null;
  linkedEvidenceIds: string[];
}

class EmergencySessionStore {
  private state: ActiveSessionData = {
    incidentId: null,
    incidentStatus: null,
    alertNotice: null,
    selectedMode: null,
    location: null,
    linkedEvidenceIds: [],
  };

  getState(): ActiveSessionData {
    return {
      ...this.state,
      linkedEvidenceIds: [...this.state.linkedEvidenceIds],
    };
  }

  setSession(
    incidentId: string,
    status: SOSIncidentStatus,
    notice: string,
    mode: 'escape' | 'hide' | null = null,
    location: GPSCoordinates | null = null
  ) {
    this.state = {
      incidentId,
      incidentStatus: status,
      alertNotice: notice,
      selectedMode: mode,
      location,
      linkedEvidenceIds: [],
    };
  }

  addLinkedEvidenceId(evidenceId: string) {
    if (!this.state.linkedEvidenceIds.includes(evidenceId)) {
      this.state.linkedEvidenceIds = [...this.state.linkedEvidenceIds, evidenceId];
    }
  }

  updateLocation(location: GPSCoordinates) {
    this.state.location = location;
  }

  updateMode(mode: 'escape' | 'hide' | null) {
    this.state.selectedMode = mode;
  }

  clearSession() {
    this.state = {
      incidentId: null,
      incidentStatus: null,
      alertNotice: null,
      selectedMode: null,
      location: null,
      linkedEvidenceIds: [],
    };
  }

  hasActiveSession(): boolean {
    return this.state.incidentId !== null;
  }
}

export const emergencySessionStore = new EmergencySessionStore();