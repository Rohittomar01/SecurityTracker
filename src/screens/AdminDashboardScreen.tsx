import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, {Circle, MapPressEvent, Marker, PROVIDER_GOOGLE} from 'react-native-maps';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AppButton} from '../components/AppButton';
import {FaceCaptureModal, FaceCapturePayload} from '../components/FaceCaptureModal';
import {InfoCard} from '../components/InfoCard';
import {MetricRow} from '../components/MetricRow';
import {StatusPill} from '../components/StatusPill';
import {RootStackParamList} from '../navigation/types';
import {
  getDutyState,
  getEmployeeLocation,
  getEmployeeLocationAny,
  getLatestEmployeeLocation,
  getFaceRegistry,
  getOfficeLocation,
  setOfficeLocation,
  upsertFaceProfile,
} from '../services/storage';
import {calculateEtaMinutes, formatDistance, formatEta, haversineDistanceKm} from '../utils/geo';
import {
  DEFAULT_REGION,
  GEOFENCE_RADIUS_METERS,
  UPDATE_INTERVAL_MS,
} from '../utils/constants';
import {formatTimestamp} from '../utils/time';
import {colors, radii} from '../utils/theme';
import {LocationPoint, OfficeLocation} from '../types';
import {computeImageHash} from '../utils/faceHash';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminDashboard'>;

const isValidCoordinate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const sanitizeOffice = (value: OfficeLocation | null): OfficeLocation | null => {
  if (!value) return null;
  if (!isValidCoordinate(value.latitude) || !isValidCoordinate(value.longitude)) {
    return null;
  }
  return value;
};

const sanitizeLocation = (value: LocationPoint | null): LocationPoint | null => {
  if (!value) return null;
  if (!isValidCoordinate(value.latitude) || !isValidCoordinate(value.longitude)) {
    return null;
  }
  return value;
};

export const AdminDashboardScreen = ({navigation}: Props) => {
  const [officeLocation, setOfficeLocationState] = useState<OfficeLocation | null>(null);
  const [selectedMapLocation, setSelectedMapLocation] = useState({
    latitude: DEFAULT_REGION.latitude,
    longitude: DEFAULT_REGION.longitude,
  });
  const [employeeNames, setEmployeeNames] = useState<string[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('');
  const [employeeLocation, setEmployeeLocationState] = useState<LocationPoint | null>(null);
  const [isOnDuty, setIsOnDuty] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [registerName, setRegisterName] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [pendingRegisterName, setPendingRegisterName] = useState<string | null>(null);

  const loadAdminState = useCallback(async () => {
    const [office, registry] = await Promise.all([
      getOfficeLocation(),
      getFaceRegistry(),
    ]);

    const names = registry.map(item => item.name);
    setEmployeeNames(names);

    const nextEmployee =
      selectedEmployee || names[0] || '';

    setSelectedEmployee(nextEmployee);
    setOfficeLocationState(sanitizeOffice(office));

    if (office) {
      setSelectedMapLocation({
        latitude: office.latitude,
        longitude: office.longitude,
      });
    }

    if (nextEmployee) {
      const [location, dutyState] = await Promise.all([
        getEmployeeLocation(nextEmployee).then(loc =>
          loc ? loc : getEmployeeLocationAny(nextEmployee),
        ),
        getDutyState(nextEmployee),
      ]);
      const resolvedLocation = location ?? (await getLatestEmployeeLocation());
      setEmployeeLocationState(sanitizeLocation(resolvedLocation));
      setIsOnDuty(dutyState.isOnDuty);
    } else {
      setEmployeeLocationState(null);
      setIsOnDuty(false);
    }

    setIsRefreshing(false);
  }, [selectedEmployee]);

  useEffect(() => {
    loadAdminState();
    const interval = setInterval(loadAdminState, UPDATE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadAdminState]);

  const onMapPress = (event: MapPressEvent) => {
    setSelectedMapLocation(event.nativeEvent.coordinate);
  };

  const onSaveOffice = async () => {
    const payload: OfficeLocation = {
      latitude: selectedMapLocation.latitude,
      longitude: selectedMapLocation.longitude,
      updatedAt: Date.now(),
    };

    await setOfficeLocation(payload);
    setOfficeLocationState(payload);
    Alert.alert('Office updated', 'Assigned office location has been saved locally.');
  };

  const onRegisterFace = async () => {
    const value = registerName.trim();
    if (!value) {
      Alert.alert('Employee name required', 'Enter an employee name to register.');
      return;
    }
    setPendingRegisterName(value);
  };

  const onRegisterFaceSuccess = async (captured: FaceCapturePayload) => {
    if (!pendingRegisterName) {
      return;
    }
    const targetName = pendingRegisterName;
    // Close modal first, then complete register flow.
    setPendingRegisterName(null);
    setIsRegistering(true);
    try {
      const faceHash = computeImageHash(captured.base64);
      await upsertFaceProfile(targetName, captured.uri, faceHash);
      setRegisterName('');
      await loadAdminState();
      Alert.alert('Face registered', `Face profile saved for ${targetName}.`);
    } catch {
      Alert.alert('Capture failed', 'Could not process the captured face.');
    } finally {
      setIsRegistering(false);
    }
  };

  const distanceKm = useMemo(() => {
    if (!officeLocation || !employeeLocation) {
      return 0;
    }
    const d = haversineDistanceKm(officeLocation, employeeLocation);
    return Number.isFinite(d) ? d : 0;
  }, [employeeLocation, officeLocation]);

  const etaText = formatEta(calculateEtaMinutes(distanceKm));
  const inZone = distanceKm * 1000 <= GEOFENCE_RADIUS_METERS;

  const mapRegion = useMemo(() => {
    const base = officeLocation ?? employeeLocation;
    if (!base) {
      return DEFAULT_REGION;
    }

    return {
      latitude: base.latitude,
      longitude: base.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }, [employeeLocation, officeLocation]);
  const mapProvider = Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contentContainer}>
      <View style={styles.heroCard}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>Admin Monitoring</Text>
          <Text style={styles.subHeading}>Live employee tracking every 5 seconds</Text>
        </View>
        <View style={styles.logoutWrap}>
          <AppButton
            title="Logout"
            variant="ghost"
            onPress={() => navigation.replace('Auth')}
          />
        </View>
      </View>

      <InfoCard title="Employee Selection" subtitle="Same-device monitoring demo">
        <View style={styles.chipsWrap}>
          {employeeNames.length === 0 ? (
            <Text style={styles.emptyText}>No employee profiles yet.</Text>
          ) : (
            employeeNames.map(name => (
              <AppButton
                key={name}
                title={name}
                variant={selectedEmployee === name ? 'primary' : 'secondary'}
                onPress={() => setSelectedEmployee(name)}
                style={styles.employeeChip}
              />
            ))
          )}
        </View>
      </InfoCard>

      <InfoCard title="Register Employee Face" subtitle="Open camera and save face locally">
        <TextInput
          placeholder="Employee name"
          placeholderTextColor={colors.textSecondary}
          value={registerName}
          onChangeText={setRegisterName}
          style={styles.input}
        />
        <AppButton
          title="Open Camera & Register Face"
          loading={isRegistering}
          onPress={onRegisterFace}
        />
      </InfoCard>

      <InfoCard
        title="Office Location"
        subtitle="Tap map to set office pin"
        rightElement={<StatusPill text="200m Geofence" tone="info" />}>
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            provider={mapProvider}
            onPress={onMapPress}
            initialRegion={mapRegion}>
            <Marker coordinate={selectedMapLocation} title="Office Pin" pinColor={colors.primary} />
          </MapView>
        </View>
        <MetricRow label="Latitude" value={selectedMapLocation.latitude.toFixed(6)} />
        <MetricRow label="Longitude" value={selectedMapLocation.longitude.toFixed(6)} />
        <AppButton title="Save Office Location" onPress={onSaveOffice} />
      </InfoCard>

      <InfoCard
        title="Employee Live Status"
        subtitle={selectedEmployee ? selectedEmployee : 'Select an employee'}
        rightElement={
          <StatusPill
            text={isOnDuty ? 'On Duty' : 'Off Duty'}
            tone={isOnDuty ? 'success' : 'warning'}
          />
        }>
        {isRefreshing ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <MetricRow
              label="Distance from office"
              value={
                officeLocation && employeeLocation
                  ? formatDistance(distanceKm)
                  : officeLocation
                    ? 'Waiting for employee GPS'
                    : 'Set office location first'
              }
            />
            <MetricRow
              label="Estimated arrival"
              value={
                officeLocation && employeeLocation
                  ? etaText
                  : officeLocation
                    ? 'Waiting for employee GPS'
                    : 'Set office location first'
              }
            />
            <MetricRow
              label="Zone"
              value={
                officeLocation && employeeLocation
                  ? inZone
                    ? 'Inside (<=200m)'
                    : 'Outside (>200m)'
                  : 'Pending'
              }
              valueColor={
                officeLocation && employeeLocation
                  ? inZone
                    ? colors.success
                    : colors.danger
                  : colors.textPrimary
              }
            />
            <MetricRow
              label="Last updated"
              value={formatTimestamp(employeeLocation?.timestamp)}
            />
          </>
        )}
      </InfoCard>

      <InfoCard title="Tracking Map" subtitle="Office and employee markers">
        <View style={styles.mapContainerLarge}>
          <MapView style={styles.map} provider={mapProvider} region={mapRegion}>
            {officeLocation ? (
              <>
                <Marker coordinate={officeLocation} title="Office" pinColor={colors.primary} />
                <Circle
                  center={officeLocation}
                  radius={GEOFENCE_RADIUS_METERS}
                  strokeColor="rgba(78,168,255,0.8)"
                  fillColor="rgba(78,168,255,0.25)"
                />
              </>
            ) : null}
            {employeeLocation ? (
              <Marker
                coordinate={employeeLocation}
                title={selectedEmployee || 'Employee'}
                pinColor={colors.danger}
              />
            ) : null}
          </MapView>
        </View>
      </InfoCard>
      <FaceCaptureModal
        visible={pendingRegisterName !== null}
        title="Register Face"
        onClose={() => setPendingRegisterName(null)}
        onSuccess={onRegisterFaceSuccess}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 28,
  },
  heroCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: {width: 0, height: 5},
    elevation: 2,
  },
  headerRow: {
    marginBottom: 10,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
  },
  subHeading: {
    color: colors.textSecondary,
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
  },
  logoutWrap: {
    width: 120,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  employeeChip: {
    minWidth: 96,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  input: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    color: colors.textPrimary,
    paddingHorizontal: 13,
    fontSize: 14,
  },
  mapContainer: {
    height: 320,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapContainerLarge: {
    height: 400,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  map: {
    flex: 1,
  },
});
