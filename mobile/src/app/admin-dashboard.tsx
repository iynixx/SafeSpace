import React from 'react';
import { useRouter } from 'expo-router';
import SecurityAdminDashboard from '../features/admin/SecurityAdminDashboard';
import { authService } from '../services/authService';

export default function AdminDashboardScreen() {
  const router = useRouter();

  return (
    <SecurityAdminDashboard
      onLogout={() => {
        authService.logout();
        router.replace('/login' as any);
      }}
    />
  );
}