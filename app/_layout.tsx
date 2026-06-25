import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/context/AuthContext';
import { ClaimProvider } from '../src/context/ClaimContext';
import { RoleSwitcher } from '../src/components/RoleSwitcher';
import { StyleSheet, View } from 'react-native';

export default function RootLayout() {
  return (
    <AuthProvider>
      <ClaimProvider>
        <View style={styles.container}>
          <SafeAreaView style={styles.safeArea} edges={['top']}>
            <StatusBar style="light" />
            <RoleSwitcher />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen 
                name="claim/[id]" 
                options={{ 
                  headerShown: true, 
                  headerTitle: "Claim Details & Audit Trail",
                  headerStyle: { backgroundColor: '#002E5D' },
                  headerTintColor: '#FFFFFF',
                }} 
              />
            </Stack>
          </SafeAreaView>
        </View>
      </ClaimProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#002E5D',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
});
