
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // MAIN SCREEN
  container: {
    flex: 1,
    backgroundColor: '#F6F8F7',
  },

  content: {
    padding: 20,
    paddingTop: 28,
    paddingBottom: 40,
  },

  // SCREEN HEADER
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#172A3A',
    textAlign: 'center',
    marginBottom: 6,
  },

  subtitle: {
    fontSize: 14,
    color: '#247D78',
    textAlign: 'center',
    marginBottom: 20,
  },

  // DEVELOPMENT WARNING
  warningBox: {
    backgroundColor: '#FFF1E8',
    borderColor: '#E9B38C',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
  },

  warningText: {
    fontSize: 12,
    color: '#8A4B23',
    textAlign: 'center',
    lineHeight: 19,
  },

  // SHARED TEXT STYLES
  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 9,
  },

  description: {
    fontSize: 13,
    color: '#72808A',
    lineHeight: 20,
    marginBottom: 15,
  },

  // SOS MAIN CARD
  sosCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8E6',
    marginBottom: 16,
  },

  // Activate SOS Button
  activateButton: {
    backgroundColor: '#B54545',
    borderRadius: 16,
    paddingVertical: 25,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activateButtonText: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  activateButtonSubtext: {
    color: '#FFFFFF',
    fontSize: 12,
    marginTop: 5,
    textAlign: 'center',
  },

  // ACTIVE SOS STATUS
  activeSection: {
    marginTop: 2,
  },

  activeStatusBox: {
    backgroundColor: '#FFF1F1',
    borderWidth: 1.5,
    borderColor: '#B54545',
    borderRadius: 14,
    padding: 18,
  },

  activeStatusText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#B54545',
    textAlign: 'center',
    marginBottom: 8,
  },

  activeDescription: {
    fontSize: 13,
    color: '#8A4B4B',
    textAlign: 'center',
    lineHeight: 20,
  },

  activeHint: {
    fontSize: 13,
    color: '#247D78',
    textAlign: 'center',
    marginTop: 14,
  },

  // EMERGENCY CALLING SECTION
  callSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8E6',
    marginBottom: 16,
  },

  emergencyCallButton: {
    backgroundColor: '#B54545',
    paddingVertical: 17,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  callButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },

  callNote: {
    fontSize: 12,
    color: '#72808A',
    textAlign: 'center',
    marginTop: 11,
    lineHeight: 18,
  },

  // EMERGENCY RESPONSE SECTION
  responseSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8E6',
    marginBottom: 16,
  },

  modeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 4,
  },

  // Escape and Hide & Rescue Buttons
  modeButton: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#F0F7F5',
    borderColor: '#D4E7E2',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modeButtonSelected: {
    backgroundColor: '#E1F2ED',
    borderColor: '#247D78',
    borderWidth: 2,
  },

  modeButtonDisabled: {
    opacity: 0.55,
  },

  modeIcon: {
    fontSize: 30,
    marginBottom: 10,
  },

  modeTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#172A3A',
    textAlign: 'center',
    marginBottom: 7,
  },

  modeDescriptionCentered: {
    fontSize: 12,
    color: '#72808A',
    textAlign: 'center',
    lineHeight: 17,
  },

  // SELECTED MODE DETAILS
  selectedModeBox: {
    backgroundColor: '#F0F7F5',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginTop: 15,
  },

  selectedModeTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#247D78',
    marginBottom: 12,
  },

  modeDescription: {
    fontSize: 13,
    color: '#72808A',
    lineHeight: 20,
    marginBottom: 8,
  },

  rescueWarning: {
    backgroundColor: '#FFF1E8',
    color: '#8A4B23',
    borderRadius: 8,
    padding: 12,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 15,
  },

  // GPS LOCATION CARD
  locationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8E6',
    marginBottom: 16,
  },

  gpsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  gpsHeaderText: {
    flex: 1,
    paddingRight: 10,
  },

  gpsTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 5,
  },

  gpsStatus: {
    fontSize: 13,
    color: '#247D78',
    lineHeight: 19,
  },

  expandText: {
    color: '#247D78',
    fontSize: 13,
    fontWeight: '600',
  },

  gpsDetails: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#E2E8E6',
    paddingTop: 15,
  },

  statusText: {
    fontSize: 13,
    color: '#247D78',
    textAlign: 'center',
    marginBottom: 15,
    lineHeight: 20,
  },

  loader: {
    marginVertical: 15,
  },

  coordinatesBox: {
    backgroundColor: '#F0F7F5',
    padding: 15,
    borderRadius: 12,
    marginBottom: 16,
  },

  coordinateLabel: {
    fontSize: 12,
    color: '#72808A',
    marginTop: 10,
    marginBottom: 4,
  },

  coordinateValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#172A3A',
  },

  // Get / Refresh GPS Button
  locationButton: {
    backgroundColor: '#247D78',
    paddingVertical: 15,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  disabledButton: {
    opacity: 0.6,
  },

  locationButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },

  // END SOS TEST SESSION
  stopButton: {
    backgroundColor: '#FFFFFF',
    borderColor: '#B54545',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  stopButtonText: {
    color: '#B54545',
    fontSize: 15,
    fontWeight: '600',
  },

  // DEVELOPMENT TOOLS
  developerSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8E6',
  },

  developerHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: '#72808A',
    textAlign: 'center',
  },

  developerContent: {
    marginTop: 15,
  },

  developerDescription: {
    fontSize: 12,
    color: '#72808A',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
  },

  testCallButton: {
    backgroundColor: '#247D78',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // FOOTER
  footerText: {
    fontSize: 12,
    color: '#72808A',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 18,
  },
});
