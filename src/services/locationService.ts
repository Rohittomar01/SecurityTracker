import {PermissionsAndroid, Platform} from 'react-native';

import Geolocation from '@react-native-community/geolocation';

import {
  PERMISSIONS,
  RESULTS,
  check,
  request,
} from 'react-native-permissions';
import {LocationPoint} from '../types';

const getPermissionConstant = () => {
  if (Platform.OS === 'ios') {
    return PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
  }

  return PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
};

export const requestLocationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      const alreadyGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );

      if (alreadyGranted) {
        return true;
      }

      const status = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      return status === PermissionsAndroid.RESULTS.GRANTED;
    }

    const permission = getPermissionConstant();
    const status = await check(permission);

    if (status === RESULTS.GRANTED || status === RESULTS.LIMITED) {
      return true;
    }

    const requested = await request(permission);
    return requested === RESULTS.GRANTED || requested === RESULTS.LIMITED;
  } catch {
    return false;
  }
};
export const getCurrentLocation = (): Promise<LocationPoint> => {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      position => {
        if (!position || !position.coords) {
          reject(new Error('No position data'));
          return;
        }

        const {latitude, longitude, accuracy} = position.coords;

        resolve({
          latitude: latitude ?? 0,
          longitude: longitude ?? 0,
          accuracy: accuracy ?? null,
          timestamp: position.timestamp || Date.now(),
        });
      },
      error => {
        console.log('LOCATION ERROR CODE:', error.code);
        console.log('LOCATION ERROR MESSAGE:', error.message);
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 10000,
      },
    );
  });
};