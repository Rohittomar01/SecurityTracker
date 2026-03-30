import React, {useCallback, useState} from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Switch,
  View,
} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useFocusEffect} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppButton} from '../components/AppButton';
import {InfoCard} from '../components/InfoCard';
import {FaceCaptureModal, FaceCapturePayload} from '../components/FaceCaptureModal';
import {ADMIN_CREDENTIALS} from '../utils/constants';
import {colors, radii} from '../utils/theme';
import {
  getFaceRegistry,
  getFaceProfile,
  isFaceRegistered,
  upsertFaceProfile,
} from '../services/storage';
import {RootStackParamList} from '../navigation/types';
import {EmployeeProfile, Role} from '../types';
import {computeImageHash, isFaceMatch} from '../utils/faceHash';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;

export const AuthScreen = ({navigation}: Props) => {
  const [role, setRole] = useState<Role>('employee');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('admin123');
  const [employeeName, setEmployeeName] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [faceRegistry, setFaceRegistry] = useState<EmployeeProfile[]>([]);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // 🔥 Modal Control
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'register' | 'login' | null>(null);

  const loadFaceRegistry = useCallback(async () => {
    const registry = await getFaceRegistry();
    setFaceRegistry(registry);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFaceRegistry();
    }, [loadFaceRegistry]),
  );

  // ---------------- ADMIN LOGIN ----------------
  const onAdminLogin = () => {
    if (
      adminUsername.trim() === ADMIN_CREDENTIALS.username &&
      adminPassword.trim() === ADMIN_CREDENTIALS.password
    ) {
      navigation.replace('AdminDashboard');
    } else {
      Alert.alert('Login Failed', 'Use admin / admin123');
    }
  };

  // ---------------- REGISTER FACE ----------------
  const onRegisterFace = () => {
    const value = registerName.trim();
    if (!value) {
      Alert.alert('Error', 'Enter employee name first');
      return;
    }

    setEmployeeName(value);
    setModalType('register');
    setShowModal(true);
  };

  // ---------------- EMPLOYEE LOGIN ----------------
  const onEmployeeLogin = async () => {
    const value = employeeName.trim();
    if (!value) {
      Alert.alert('Error', 'Enter employee name');
      return;
    }

    const registered = await isFaceRegistered(value);
    if (!registered) {
      Alert.alert('Not Registered', 'Admin must register face first');
      return;
    }

    setModalType('login');
    setShowModal(true);
  };

  // ---------------- HANDLE FACE CAPTURE SUCCESS ----------------
  const handleFaceSuccess = async (data: FaceCapturePayload) => {
    setShowModal(false);

    if (!modalType) return;

    if (modalType === 'register') {
      const faceHash = computeImageHash(data.base64);
      await upsertFaceProfile(employeeName, data.uri, faceHash);
      Alert.alert('Success', 'Face Registered Successfully');
      setRegisterName('');
    }

    if (modalType === 'login') {
      setIsLoading(true);

      const profile = await getFaceProfile(employeeName);
      const faceHash = computeImageHash(data.base64);

      if (profile && isFaceMatch(profile.faceHash, faceHash)) {
        Alert.alert('Success', 'Face Matched Successfully');
        navigation.replace('EmployeeDashboard', {
          employeeName,
        });
      } else {
        Alert.alert('Failed', 'Face Not Matched');
      }

      setIsLoading(false);
    }

    setModalType(null);
  };

  return (
    <KeyboardAvoidingView
      style={styles.safeContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.heading}>Employee Location Tracker</Text>

        <View style={styles.roleRow}>
          <AppButton
            title="Admin"
            variant={role === 'admin' ? 'primary' : 'secondary'}
            onPress={() => setRole('admin')}
            style={{flex: 1}}
          />
          <AppButton
            title="Employee"
            variant={role === 'employee' ? 'primary' : 'secondary'}
            onPress={() => setRole('employee')}
            style={{flex: 1}}
          />
        </View>

        {/* REGISTER */}
        <InfoCard title="Face Registration">
          <TextInput
            placeholder="Employee name"
            value={registerName}
            onChangeText={setRegisterName}
            style={styles.input}
            placeholderTextColor={"grey"}
          />
          <AppButton title="Open Camera & Register" onPress={onRegisterFace} />
          <Text style={styles.countText}>
            Registered Faces: {faceRegistry.length}
          </Text>
        </InfoCard>

        {/* LOGIN */}
        {role === 'admin' ? (
          <InfoCard title="Admin Login">
            <TextInput
              placeholder="Username"
              value={adminUsername}
              onChangeText={setAdminUsername}
              style={styles.input}
                          placeholderTextColor={"grey"}

            />
            <TextInput
              placeholder="Password"
              value={adminPassword}
              secureTextEntry
              onChangeText={setAdminPassword}
              style={styles.input}
                          placeholderTextColor={"grey"}

            />
            <AppButton title="Login" onPress={onAdminLogin} />
          </InfoCard>
        ) : (
          <InfoCard title="Employee Login">
            <TextInput
              placeholder="Employee name"
              value={employeeName}
              onChangeText={setEmployeeName}
              style={styles.input}
                          placeholderTextColor={"grey"}

            />
            <AppButton
              title="Open Camera & Login"
              loading={isLoading}
              onPress={onEmployeeLogin}
            />
          </InfoCard>
        )}
      </ScrollView>

      {/* 🔥 SINGLE MODAL */}
      <FaceCaptureModal
        visible={showModal}
        title={modalType === 'register' ? 'Register Face' : 'Face Login'}
        onClose={() => {
          setShowModal(false);
          setModalType(null);
        }}
        onSuccess={handleFaceSuccess}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: 16,
  },
  heading: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    color: colors.textPrimary,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    marginBottom: 10,
    backgroundColor: colors.surfaceAlt,
    color: colors.textPrimary,
  },
  countText: {
    marginTop: 5,
    fontSize: 12,
    color: colors.textSecondary,
  },
});
