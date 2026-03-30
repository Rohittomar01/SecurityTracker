import {ASSUMED_TRAVEL_SPEED_KMH} from './constants';
import {Coordinate} from '../types';

const EARTH_RADIUS_KM = 6371;

const toRadians = (value: number): number => (value * Math.PI) / 180;

export const haversineDistanceKm = (start: Coordinate, end: Coordinate): number => {
  const dLat = toRadians(end.latitude - start.latitude);
  const dLng = toRadians(end.longitude - start.longitude);

  const lat1 = toRadians(start.latitude);
  const lat2 = toRadians(end.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const dist = EARTH_RADIUS_KM * c;
  return Number.isFinite(dist) ? dist : 0;
};

export const formatDistance = (distanceKm: number): string => {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return '0 m';
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(2)} km`;
};

export const calculateEtaMinutes = (distanceKm: number): number => {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  const hours = distanceKm / ASSUMED_TRAVEL_SPEED_KMH;
  return Math.max(0, Math.round(hours * 60));
};

export const formatEta = (minutes: number): string => {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} hr ${remainingMinutes} min`;
};
