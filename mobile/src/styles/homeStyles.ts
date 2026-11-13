
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F8F7',
    padding: 24,
    paddingTop: 75,
    alignItems: 'center',
  },

  logo: {
    fontSize: 34,
    fontWeight: 'bold',
    color: '#172A3A',
  },

  subtitle: {
    fontSize: 17,
    color: '#247D78',
    marginTop: 8,
  },

  description: {
    fontSize: 14,
    color: '#72808A',
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 28,
    lineHeight: 22,
  },

  sos: {
    backgroundColor: '#B54545',
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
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
    marginBottom: 16,
    color: '#172A3A',
  },

  button: {
    width: '100%',
    backgroundColor: '#247D78',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },

  note: {
    color: '#72808A',
    fontSize: 11,
    marginTop: 12,
    textAlign: 'center',
  },
});
