
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // Main Screen
  container: {
    flex: 1,
    backgroundColor: '#F6F8F7',
  },

  content: {
    padding: 24,
    paddingTop: 30,
    paddingBottom: 40,
  },

  // Screen Header
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#172A3A',
    textAlign: 'center',
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 15,
    color: '#247D78',
    textAlign: 'center',
    marginBottom: 24,
  },

  // Development Warning
  warningBox: {
    backgroundColor: '#FFF1E8',
    borderColor: '#E9B38C',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
  },

  warningText: {
    fontSize: 13,
    color: '#8A4B23',
    textAlign: 'center',
    lineHeight: 20,
  },

  // SOS Emergency Card
  sosCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8E6',
    marginBottom: 20,
  },

  // SOS Activation Button
  activateButton: {
    backgroundColor: '#B54545',
    paddingVertical: 20,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activateButtonText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  // Active SOS Section
  activeSection: {
    marginTop: 8,
  },

  activeStatusBox: {
    backgroundColor: '#FFF1F1',
    borderColor: '#B54545',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },

  activeStatusText: {
    fontSize: 20,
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

  // Escape / Hide & Rescue Heading
  modeHeading: {
    fontSize: 17,
    fontWeight: '600',
    color: '#172A3A',
    marginBottom: 12,
  },

  // Clickable Escape / Hide & Rescue Cards
  modeBox: {
    backgroundColor: '#F6F8F7',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
  },

  modeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#172A3A',
    marginBottom: 6,
  },

  modeDescription: {
    fontSize: 13,
    color: '#72808A',
    lineHeight: 20,
  },

  // Selected Emergency Mode Highlight
  selectedModeBox: {
    backgroundColor: '#F0F7F5',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 15,
  },

  // Selected Mode Information Heading
  selectedModeTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#247D78',
    marginBottom: 12,
  },

  // End SOS Test Button
  stopButton: {
    backgroundColor: '#FFFFFF',
    borderColor: '#B54545',
    borderWidth: 1.5,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },

  stopButtonText: {
    color: '#B54545',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },

  // GPS Location Card
  locationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8E6',
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 10,
  },

  description: {
    fontSize: 14,
    color: '#72808A',
    lineHeight: 21,
    marginBottom: 18,
  },

  // GPS Status Message
  statusText: {
    fontSize: 14,
    color: '#247D78',
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 21,
  },

  loader: {
    marginVertical: 15,
  },

  // GPS Coordinates Display
  coordinatesBox: {
    backgroundColor: '#F0F7F5',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },

  coordinateLabel: {
    fontSize: 13,
    color: '#72808A',
    marginTop: 12,
    marginBottom: 4,
  },

  coordinateValue: {
    fontSize: 19,
    fontWeight: '600',
    color: '#172A3A',
  },

  // Get / Refresh Location Button
  locationButton: {
    backgroundColor: '#247D78',
    paddingVertical: 16,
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
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Footer
  footerText: {
    color: '#72808A',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 19,
  },
});
