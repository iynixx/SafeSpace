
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
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  sosText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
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
