export type Role = 'admin' | 'employee';

export type Coordinate = {
  latitude: number;
  longitude: number;
};

export type OfficeLocation = Coordinate & {
  updatedAt: number;
};

export type LocationPoint = Coordinate & {
  accuracy: number | null;
  timestamp: number;
};

export type EmployeeProfile = {
  name: string;
  faceRegistered: boolean;
  facePhotoUri: string | null;
  faceHash: string | null;
  registeredAt: number;
};

export type DutyState = {
  employeeName: string;
  isOnDuty: boolean;
  startedAt: number | null;
};
