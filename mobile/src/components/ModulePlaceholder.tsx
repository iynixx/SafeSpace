
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';

type Props = {
  title: string;
  description: string;
};

export default function ModulePlaceholder({
  title,
  description,
}: Props) {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>

      <Text style={styles.description}>
        {description}
      </Text>

      <Text style={styles.status}>
        Module under development
      </Text>

      <Pressable
        style={styles.button}
        onPress={() => router.replace('/')}
      >
        <Text style={styles.buttonText}>
          Back to Home
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F8F7',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#172A3A',
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    color: '#72808A',
    marginTop: 14,
    textAlign: 'center',
    lineHeight: 23,
  },
  status: {
    marginTop: 30,
    color: '#247D78',
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#247D78',
    padding: 16,
    borderRadius: 12,
    marginTop: 35,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
