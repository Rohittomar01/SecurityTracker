export const STORAGE_KEYS = {
  OFFICE_LOCATION: '@office_location',
  EMPLOYEE_LOCATIONS: '@employee_locations',
  FACE_REGISTRY: '@face_registry',
  DUTY_STATES: '@duty_states',
  LAST_ADMIN: '@last_admin_credentials',
  LAST_EMPLOYEE: '@last_employee_login',
} as const;

export const DEFAULT_REGION = {
  latitude: 28.4945,     // Gurugram DLF
  longitude: 77.0890,
  latitudeDelta: 0.01,
  longitudeDelta: 0.01,
};

export const GEOFENCE_RADIUS_METERS = 200;
export const UPDATE_INTERVAL_MS = 5000;
export const ASSUMED_TRAVEL_SPEED_KMH = 40;

export const ADMIN_CREDENTIALS = {
  username: 'admin',
  password: 'admin123',
};
