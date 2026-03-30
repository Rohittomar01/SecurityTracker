import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, {Circle, Marker} from 'react-native-maps';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AppButton} from '../components/AppButton';
import {InfoCard} from '../components/InfoCard';
import {MetricRow} from '../components/MetricRow';
import {StatusPill} from '../components/StatusPill';
import {RootStackParamList} from '../navigation/types';
import {getCurrentLocation, requestLocationPermission} from '../services/locationService';
import {
  getDutyState,
  getEmployeeLocation,
  getEmployeeLocationAny,
  getOfficeLocation,
  setDutyState,
  setEmployeeLocation,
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

type Props = NativeStackScreenProps<RootStackParamList, 'EmployeeDashboard'>;

const isValidCoordinate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const sanitizeLocation = (value: LocationPoint | null): LocationPoint | null => {
  if (!value) return null;
  if (!isValidCoordinate(value.latitude) || !isValidCoordinate(value.longitude)) {
    return null;
  }
  return value;
};

const sanitizeOffice = (value: OfficeLocation | null): OfficeLocation | null => {
  if (!value) return null;
  if (!isValidCoordinate(value.latitude) || !isValidCoordinate(value.longitude)) {
    return null;
  }
  return value;
};

export const EmployeeDashboardScreen = ({navigation, route}: Props) => {
  const employeeNameParam =
    typeof route.params?.employeeName === 'string' ? route.params.employeeName : '';
  const employeeName = employeeNameParam.trim() || 'Employee';
  const [officeLocation, setOfficeLocation] = useState<OfficeLocation | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LocationPoint | null>(null);
  const [isOnDuty, setIsOnDuty] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isLoadingScreen, setIsLoadingScreen] = useState(true);
  const dutyIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshStaticState = useCallback(async () => {
    const [office, location, duty] = await Promise.all([
      getOfficeLocation(),
      getEmployeeLocation(employeeName).then(loc =>
        loc ? loc : getEmployeeLocationAny(employeeName),
      ),
      getDutyState(employeeName),
    ]);

    setOfficeLocation(sanitizeOffice(office));
    setCurrentLocation(sanitizeLocation(location));
    setIsOnDuty(duty.isOnDuty);
    setIsLoadingScreen(false);
  }, [employeeName]);

  useEffect(() => {
    refreshStaticState();

    const interval = setInterval(async () => {
      const office = await getOfficeLocation();
      setOfficeLocation(sanitizeOffice(office));
    }, UPDATE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [refreshStaticState]);

  const updateLocationNow = useCallback(async (): Promise<boolean> => {
    try {
      const location = await getCurrentLocation();
      const safeLocation = sanitizeLocation(location);
      if (!safeLocation) {
        return false;
      }
      await setEmployeeLocation(employeeName, safeLocation);
      setCurrentLocation(safeLocation);
      return true;
    } catch {
      return false;
    }
  }, [employeeName]);

  const startDutyInterval = useCallback(() => {
    if (dutyIntervalRef.current) {
      clearInterval(dutyIntervalRef.current);
    }

    dutyIntervalRef.current = setInterval(() => {
      updateLocationNow();
    }, UPDATE_INTERVAL_MS);
  }, [updateLocationNow]);

  const stopDutyInterval = useCallback(() => {
    if (dutyIntervalRef.current) {
      clearInterval(dutyIntervalRef.current);
      dutyIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isOnDuty) {
      startDutyInterval();
    } else {
      stopDutyInterval();
    }

    return () => stopDutyInterval();
  }, [isOnDuty, startDutyInterval, stopDutyInterval]);

  const onStartDuty = async () => {
    if (!employeeNameParam.trim()) {
      Alert.alert('Session error', 'Employee details missing. Please login again.');
      navigation.replace('Auth');
      return;
    }
    setIsBusy(true);
    try {
      const granted = await requestLocationPermission();
      if (!granted) {
        Alert.alert('Permission denied', 'Location permission is required to start duty.');
        return;
      }

      // Use last known location immediately for quicker UI, then refresh live
      const lastKnown = await getEmployeeLocation(employeeName);
      const safeLastKnown = sanitizeLocation(lastKnown);
      if (safeLastKnown) {
        setCurrentLocation(safeLastKnown);
      }

      const ok = await updateLocationNow();
      if (!ok) {
        Alert.alert('Location error', 'Unable to lock GPS right now. Please try again.');
        return;
      }
      await setDutyState(employeeName, true);
      setIsOnDuty(true);
    } catch (error) {
      Alert.alert('Location error', 'Unable to read current location. Please retry.');
    } finally {
      setIsBusy(false);
    }
  };

  const onStopDuty = async () => {
    setIsBusy(true);
    try {
      await setDutyState(employeeName, false);
      setIsOnDuty(false);
      stopDutyInterval();
    } finally {
      setIsBusy(false);
    }
  };

  const distanceKm = useMemo(() => {
    if (!officeLocation || !currentLocation) {
      return 0;
    }
    const d = haversineDistanceKm(officeLocation, currentLocation);
    return Number.isFinite(d) ? d : 0;
  }, [currentLocation, officeLocation]);

  const inZone = distanceKm * 1000 <= GEOFENCE_RADIUS_METERS;
  const eta = formatEta(calculateEtaMinutes(distanceKm));

  const mapRegion = useMemo(() => {
    const base = currentLocation ?? officeLocation;
    if (!base) {
      return DEFAULT_REGION;
    }

    return {
      latitude: base.latitude,
      longitude: base.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }, [currentLocation, officeLocation]);
  // const mapProvider = Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contentContainer}>
      <View style={styles.heroCard}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>Employee Duty Panel</Text>
          <Text style={styles.subHeading}>{employeeName}</Text>
        </View>
        <View style={styles.logoutWrap}>
          <AppButton
            title="Logout"
            variant="ghost"
            onPress={() => navigation.replace('Auth')}
          />
        </View>
      </View>

      <InfoCard
        title="Duty Control"
        subtitle="Location sync every 5 seconds while on duty"
        rightElement={
          <StatusPill
            text={isOnDuty ? 'On Duty' : 'Off Duty'}
            tone={isOnDuty ? 'success' : 'warning'}
          />
        }>
        <View style={styles.buttonRow}>
          <AppButton
            title="Start Duty"
            onPress={onStartDuty}
            disabled={isOnDuty}
            loading={isBusy && !isOnDuty}
            style={styles.flexButton}
          />
          <AppButton
            title="Stop Duty"
            variant="danger"
            onPress={onStopDuty}
            disabled={!isOnDuty}
            loading={isBusy && isOnDuty}
            style={styles.flexButton}
          />
        </View>
      </InfoCard>

      <InfoCard title="Live Status" subtitle="Distance, ETA and geofence zone">
        {isLoadingScreen ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <MetricRow
              label="Distance from office"
              value={
                officeLocation && currentLocation
                  ? formatDistance(distanceKm)
                  : officeLocation
                    ? 'Waiting for GPS'
                    : 'Office location not assigned'
              }
            />
            <MetricRow
              label="Estimated arrival"
              value={
                officeLocation && currentLocation
                  ? eta
                  : officeLocation
                    ? 'Waiting for GPS'
                    : 'Office location not assigned'
              }
            />
            <MetricRow
              label="Zone"
              value={
                officeLocation && currentLocation
                  ? inZone
                    ? 'Inside (<=200m)'
                    : 'Outside (>200m)'
                  : 'Pending'
              }
              valueColor={
                officeLocation && currentLocation
                  ? inZone
                    ? colors.success
                    : colors.danger
                  : colors.textPrimary
              }
            />
            <MetricRow label="Last updated" value={formatTimestamp(currentLocation?.timestamp)} />
          </>
        )}
      </InfoCard>

      <InfoCard title="Location Map" subtitle="Office marker, employee marker, 200m zone">
      <View style={styles.mapContainer}>
  <MapView
    style={styles.map}
    initialRegion={{
      latitude: currentLocation?.latitude || officeLocation?.latitude || 20.5937,
      longitude: currentLocation?.longitude || officeLocation?.longitude || 78.9629,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }}
    showsUserLocation={true}
    showsMyLocationButton={true}
  >
    {/* Office Marker */}
    {officeLocation &&
      typeof officeLocation.latitude === 'number' &&
      typeof officeLocation.longitude === 'number' && (
        <>
          <Marker
            coordinate={{
              latitude: officeLocation.latitude,
              longitude: officeLocation.longitude,
            }}
            title="Office"
            pinColor="blue"
          />

          <Circle
            center={{
              latitude: officeLocation.latitude,
              longitude: officeLocation.longitude,
            }}
            radius={200} // your geofence radius
            strokeColor="rgba(78,168,255,0.8)"
            fillColor="rgba(78,168,255,0.25)"
          />
        </>
      )}

    {/* Employee Marker */}
    {currentLocation &&
      typeof currentLocation.latitude === 'number' &&
      typeof currentLocation.longitude === 'number' && (
        <Marker
          coordinate={{
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
          }}
          title="You"
          pinColor="red"
        />
      )}
  </MapView>
</View>
      </InfoCard>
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
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexButton: {
    flex: 1,
  },
  mapContainer: {
    height: 280,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  map: {
    flex: 1,
  },
});
