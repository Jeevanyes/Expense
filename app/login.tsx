import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../src/context/AuthContext';
import { UserRole } from '../src/types';

export default function LoginScreen() {
  const { login } = useAuth();

  const [employeeId, setEmployeeId] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [step, setStep] = useState<'ID' | 'OTP'>('ID');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');

  const handleSendOtp = async () => {
    const trimmedId = employeeId.trim();
    if (!trimmedId) {
      Alert.alert('Error', 'Please enter your Employee ID');
      return;
    }

    if (trimmedId.length < 8 || trimmedId.length > 10) {
      Alert.alert('Error', 'Employee ID must be 8 to 10 characters long');
      return;
    }

    const numericId = trimmedId.replace(/\D/g, '');
    if (!numericId || numericId.length > 8) {
      Alert.alert('Error', 'Employee ID must contain a valid numeric identifier');
      return;
    }

    setIsLoading(true);
    try {
      // Call the new SAP LoginSet via our node server
      const empIdForSAP = numericId.padStart(8, '0');
      const response = await fetch(`http://localhost:3000/api/send-otp?loginId=${empIdForSAP}`);
      const data = await response.json();

      const responseType = (data?.d?.Type || data?.Type || '').toString().toUpperCase();
      const apiErrorMessage = data?.error || data?.d?.Message || data?.Message || 'Unable to send OTP';
      const userEmail = data?.d?.Email || data?.Email || '';

      if (!response.ok || responseType === 'E' || !userEmail) {
        Alert.alert('Error', apiErrorMessage || 'Employee ID not found or not registered for OTP');
        return;
      }

      setEmail(userEmail);
      setStep('OTP');
      Alert.alert('OTP Sent', `Please check your email for the verification code.`);

    } catch (error) {
      console.error('Error sending OTP:', error);
      Alert.alert('Error', 'Unable to send OTP. Please check your Employee ID and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp) {
      Alert.alert('Error', 'Please enter the OTP.');
      return;
    }
    
    setIsLoading(true);
    const trimmedId = employeeId.trim();
    let detectedRole: UserRole = 'employee';

    try {
      const empIdForSAP = trimmedId.replace(/\D/g, '').padStart(8, '0');
      const response = await fetch('http://localhost:3000/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: empIdForSAP, otp, email })
      });

      const data = await response.json();
      if (!response.ok) {
        const message = data?.error || 'Invalid OTP or SAP Server Error.';
        Alert.alert('Error', message);
        setIsLoading(false);
        return;
      }

      detectedRole = (data?.role || 'employee') as UserRole;
      
      // Login successful!
      const success = login(trimmedId.toUpperCase(), detectedRole);
      if (!success) {
        Alert.alert('Error', 'Login failed.');
      }
    } catch (error) {
      console.log('Error verifying OTP in SAP:', error);
      Alert.alert('Error', 'Could not reach server to verify OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.content}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.title}>ZexpenseClaim</Text>
          <Text style={styles.subtitle}>Sign in to continue</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Login</Text>
          <Text style={styles.cardSubtitle}>Enter your Employee ID to continue</Text>

          {step === 'ID' ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="e.g., EMP-9021 (8-10 chars)"
                placeholderTextColor="#94A3B8"
                value={employeeId}
                onChangeText={setEmployeeId}
                autoCapitalize="characters"
                autoCorrect={false}
              />

              <TouchableOpacity
                style={styles.button}
                onPress={handleSendOtp}
                disabled={isLoading}
              >
                <Text style={styles.buttonText}>Send OTP</Text>
              </TouchableOpacity>

              <Text style={styles.hintText}>
                Valid IDs: EMP-9021, MGR-4052, FIN-1092
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.hintText}>Enter OTP sent to your registered device</Text>
              <TextInput
                style={styles.input}
                placeholder="6-digit OTP"
                placeholderTextColor="#94A3B8"
                value={otp}
                onChangeText={setOtp}
                keyboardType="numeric"
                maxLength={6}
              />

              <TouchableOpacity
                style={styles.button}
                onPress={handleVerifyOtp}
              >
                <Text style={styles.buttonText}>Login</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  setStep('ID');
                  setOtp('');
                }}
              >
                <Text style={styles.secondaryButtonText}>Back to ID Entry</Text>
              </TouchableOpacity>
            </>
          )}

          {isLoading && (
            <ActivityIndicator size="large" color="#005A9E" style={styles.loader} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#002E5D', // Navy Blue
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#E2E8F0',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 4,
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 16,
    textAlign: 'center',
  },
  roleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  roleButton: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  roleButtonActive: {
    backgroundColor: '#005A9E',
    borderColor: '#005A9E',
  },
  roleText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  roleTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#0F172A',
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#005A9E', // SAP Fiori Blue
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '500',
  },
  hintText: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
  },
  loader: {
    marginTop: 16,
  },
});
