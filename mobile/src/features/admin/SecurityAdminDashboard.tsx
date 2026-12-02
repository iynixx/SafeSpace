import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { authService } from '../../services/authService';
import { styles as homeStyles } from '../../styles/homeStyles';

interface SecurityAdminDashboardProps {
  onLogout?: () => void;
}

export default function SecurityAdminDashboard({
  onLogout,
}: SecurityAdminDashboardProps) {
  const router = useRouter();

  const handleSignOut = () => {
    if (onLogout) {
      onLogout();
    } else {
      authService.logout();
      router.replace('/login' as any);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Top Header Card: Admin & Sign Out */}
        <View style={styles.headerCard}>
          <Text style={styles.greetingText}>
            👤 Admin
          </Text>

          <View style={styles.headerActions}>
            <Pressable
              style={styles.signOutBtn}
              onPress={handleSignOut}
              accessibilityRole="button"
            >
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          </View>
        </View>

        {/* SafeSpace Logo & Branding */}
        <Image
          source={require('../../../assets/images/safespace-logo.png')}
          style={homeStyles.logoImage}
          resizeMode="contain"
          accessibilityLabel="SafeSpace Logo"
        />

        <Text style={homeStyles.logo}>SafeSpace</Text>
        <Text style={homeStyles.subtitle}>Your safety matters.</Text>
        <Text style={homeStyles.description}>
          Monitor live SOS alerts and manage incident cases.
        </Text>

        <Text style={homeStyles.heading}>Admin Dashboard</Text>

        {/* Two Redirect Buttons matching User Home Screen */}
        <Pressable
          style={homeStyles.button}
          onPress={() => router.push('/admin-sos' as any)}
          accessibilityRole="button"
        >
          <Text style={homeStyles.buttonText}>Live SOS</Text>
        </Pressable>

        <Pressable
          style={homeStyles.button}
          onPress={() => router.push('/admin-cases' as any)}
          accessibilityRole="button"
        >
          <Text style={homeStyles.buttonText}>Incident Cases</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F8F7',
  },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 30,
  },
  headerCard: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    gap: 8,
  },
  greetingText: {
    flex: 1,
    fontSize: 14,
    color: '#172A3A',
    fontWeight: 'bold',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchBtn: {
    backgroundColor: '#E7ECE9',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  switchBtnText: {
    color: '#172A3A',
    fontSize: 12,
    fontWeight: '700',
  },
  signOutBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  signOutText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: 'bold',
  },
});