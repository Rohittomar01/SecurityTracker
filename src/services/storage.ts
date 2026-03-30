import AsyncStorage from '@react-native-async-storage/async-storage';
import {STORAGE_KEYS} from '../utils/constants';
import {DutyState, EmployeeProfile, LocationPoint, OfficeLocation} from '../types';

type EmployeeLocationsMap = Record<string, LocationPoint>;
type DutyStatesMap = Record<string, DutyState>;
const normalizeName = (name: string) => name.trim().toLowerCase();

const readJson = async <T>(key: string, fallback: T): Promise<T> => {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) {
    return fallback;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeJson = async <T>(key: string, data: T): Promise<void> => {
  await AsyncStorage.setItem(key, JSON.stringify(data));
};

export const getOfficeLocation = async (): Promise<OfficeLocation | null> => {
  return readJson<OfficeLocation | null>(STORAGE_KEYS.OFFICE_LOCATION, null);
};

export const setOfficeLocation = async (location: OfficeLocation): Promise<void> => {
  await writeJson(STORAGE_KEYS.OFFICE_LOCATION, location);
};

export const getFaceRegistry = async (): Promise<EmployeeProfile[]> => {
  return readJson<EmployeeProfile[]>(STORAGE_KEYS.FACE_REGISTRY, []);
};

export const upsertFaceProfile = async (
  employeeName: string,
  facePhotoUri: string,
  faceHash: string,
): Promise<EmployeeProfile[]> => {
  const normalizedName = employeeName.trim();
  const all = await getFaceRegistry();
  const index = all.findIndex(
    item => item.name.toLowerCase() === normalizedName.toLowerCase(),
  );

  if (index >= 0) {
    all[index] = {
      ...all[index],
      name: normalizedName,
      faceRegistered: true,
      facePhotoUri,
      faceHash,
      registeredAt: Date.now(),
    };
  } else {
    all.push({
      name: normalizedName,
      faceRegistered: true,
      facePhotoUri,
      faceHash,
      registeredAt: Date.now(),
    });
  }

  await writeJson(STORAGE_KEYS.FACE_REGISTRY, all);
  return all;
};

export const isFaceRegistered = async (employeeName: string): Promise<boolean> => {
  const registry = await getFaceRegistry();
  return registry.some(
    profile =>
      profile.name.toLowerCase() === normalizeName(employeeName) &&
      profile.faceRegistered &&
      Boolean(profile.facePhotoUri) &&
      Boolean(profile.faceHash),
  );
};

export const getFaceProfile = async (
  employeeName: string,
): Promise<EmployeeProfile | null> => {
  const registry = await getFaceRegistry();
  return (
    registry.find(
      profile => profile.name.toLowerCase() === normalizeName(employeeName),
    ) ?? null
  );
};

export const setEmployeeLocation = async (
  employeeName: string,
  location: LocationPoint,
): Promise<void> => {
  const key = normalizeName(employeeName);
  const map = await readJson<EmployeeLocationsMap>(STORAGE_KEYS.EMPLOYEE_LOCATIONS, {});
  map[key] = location;
  await writeJson(STORAGE_KEYS.EMPLOYEE_LOCATIONS, map);
};

export const getEmployeeLocation = async (
  employeeName: string,
): Promise<LocationPoint | null> => {
  const key = normalizeName(employeeName);
  const map = await readJson<EmployeeLocationsMap>(STORAGE_KEYS.EMPLOYEE_LOCATIONS, {});
  return map[key] ?? null;
};

// Backward-compatible fetch that also looks for legacy keys
export const getEmployeeLocationAny = async (
  employeeName: string,
): Promise<LocationPoint | null> => {
  const norm = normalizeName(employeeName);
  const map = await readJson<EmployeeLocationsMap>(STORAGE_KEYS.EMPLOYEE_LOCATIONS, {});
  return (
    map[norm] ??
    map[employeeName] ??
    map[employeeName.trim()] ??
    null
  );
};

export const getAllEmployeeLocations = async (): Promise<LocationPoint[]> => {
  const map = await readJson<EmployeeLocationsMap>(STORAGE_KEYS.EMPLOYEE_LOCATIONS, {});
  return Object.values(map).filter(
    item => typeof item?.latitude === 'number' && typeof item?.longitude === 'number',
  );
};

export const getLatestEmployeeLocation = async (): Promise<LocationPoint | null> => {
  const all = await getAllEmployeeLocations();
  if (!all.length) return null;
  return all.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0))[0];
};

export const setDutyState = async (
  employeeName: string,
  isOnDuty: boolean,
): Promise<void> => {
  const key = normalizeName(employeeName);
  const map = await readJson<DutyStatesMap>(STORAGE_KEYS.DUTY_STATES, {});
  map[key] = {
    employeeName,
    isOnDuty,
    startedAt: isOnDuty ? Date.now() : null,
  };
  await writeJson(STORAGE_KEYS.DUTY_STATES, map);
};

export const getDutyState = async (employeeName: string): Promise<DutyState> => {
  const key = normalizeName(employeeName);
  const map = await readJson<DutyStatesMap>(STORAGE_KEYS.DUTY_STATES, {});
  return (
    map[key] ?? {
      employeeName,
      isOnDuty: false,
      startedAt: null,
    }
  );
};
