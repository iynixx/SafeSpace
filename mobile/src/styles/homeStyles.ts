
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F8F7',
    padding: 24,
    paddingTop: 15,
    alignItems: 'center',
  },

  logoImage: { //SafeSpace logo
    width: 180,
    height: 180,
    alignSelf: 'center',
    marginBottom: 4,
  },

  // SafeSpace Application Name
  logo: {
    fontSize: 34,
    fontWeight: 'bold',
    color: '#172A3A',
  },

  subtitle: {
    fontSize: 17,
    color: '#247D78',
    marginTop: 6,
  },

  description: {
    fontSize: 14,
    color: '#72808A',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 20,
    lineHeight: 22,
  },

  // SOS Emergency Button
  sos: {
    backgroundColor: '#B54545',
    width: 124,
    height: 124,
    borderRadius: 62,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#B54545',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },

  sosCountdown: {
    backgroundColor: '#DC2626',
    borderWidth: 4,
    borderColor: '#FEE2E2',
  },

  sosActiveCircle: {
    backgroundColor: '#991B1B',
    borderWidth: 4,
    borderColor: '#FCA5A5',
  },

  sosText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  sosSubText: {
    color: '#FEE2E2',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.6,
    textAlign: 'center',
  },

  countdownHint: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
    textAlign: 'center',
    marginBottom: 8,
  },

  cancelCountdownBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 16,
  },

  cancelCountdownText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  heading: {
    alignSelf: 'flex-start',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#172A3A',
  },

  // Module Navigation Buttons
  button: {
    width: '100%',
    backgroundColor: '#247D78',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'center',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },

  // Development Warning
  note: {
    color: '#72808A',
    fontSize: 11,
    marginTop: 8,
    textAlign: 'center',
  },
});
