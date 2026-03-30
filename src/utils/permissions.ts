import {Platform, PermissionsAndroid} from 'react-native';
import {PERMISSIONS, RESULTS, check, request} from 'react-native-permissions';

export const ensureCameraPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      const status = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
      );
      return status === PermissionsAndroid.RESULTS.GRANTED;
    }

    const status = await check(PERMISSIONS.IOS.CAMERA);
    if (status === RESULTS.GRANTED || status === RESULTS.LIMITED) {
      return true;
    }
    const requested = await request(PERMISSIONS.IOS.CAMERA);
    return requested === RESULTS.GRANTED || requested === RESULTS.LIMITED;
  } catch {
    return false;
  }
};
