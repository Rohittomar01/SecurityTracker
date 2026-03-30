import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
} from 'react-native';
import RNFS from 'react-native-fs';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import {validateSingleCenteredFace} from '../services/faceDetectionService';

const {width} = Dimensions.get('window');
const OVAL_SIZE = width * 0.8;

export type FaceCapturePayload = {
  uri: string;
  base64: string;
  width?: number;
  height?: number;
};

type Props = {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onSuccess: (data: FaceCapturePayload) => void; // 🔥 important
};

export const FaceCaptureModal = ({
  visible,
  title,
  onClose,
  onSuccess,
}: Props) => {
  const device = useCameraDevice('front');
  const {hasPermission, requestPermission} = useCameraPermission();
  const cameraRef = useRef<Camera>(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      requestPermission();
    }
  }, [visible]);

  const capture = async () => {
    if (!cameraRef.current) return;

    try {
      setLoading(true);

      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
        skipMetadata: true,
      });

      const uri = `file://${photo.path}`;

      // ✅ REAL FACE VALIDATION
      const result = await validateSingleCenteredFace(
        uri,
        photo.width,
        photo.height,
      );

      if (!result.ok) {
        setLoading(false);
        Alert.alert('Face Not Valid ❌', result.reason || 'Try again');
        return; // ❌ STOP HERE
      }

      // ✅ Only runs if face valid
      const base64 = await RNFS.readFile(photo.path, 'base64');

      setLoading(false);

      // Send data to parent (register + login)
      onSuccess({
        uri,
        base64,
        width: photo.width,
        height: photo.height,
      });

      // Auto close
      onClose();

    } catch (e) {
      setLoading(false);
      Alert.alert('Error', 'Capture failed');
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide">
      <View style={styles.container}>
        {device && hasPermission ? (
          <Camera
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={true}
            photo={true}
          />
        ) : (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="white" />
          </View>
        )}

        {/* Overlay */}
        <View style={styles.overlay}>
          <View style={styles.titleWrap}>
            <Text style={styles.titleText}>{title || 'Face Capture'}</Text>
            <Text style={styles.subtitleText}>Align one face inside the oval</Text>
          </View>
          <View style={styles.topMask} />
          <View style={styles.middleRow}>
            <View style={styles.sideMask} />
            <View style={styles.oval} />
            <View style={styles.sideMask} />
          </View>
          <View style={styles.bottomMask} />
        </View>

        {/* Buttons */}
        <View style={styles.buttons}>
          <TouchableOpacity
            style={styles.btn}
            onPress={capture}
            disabled={loading}>
            <Text style={styles.btnText}>
              {loading ? 'Checking Face...' : 'Capture'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, {backgroundColor: '#444'}]}
            onPress={onClose}>
            <Text style={styles.btnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  titleWrap: {
    position: 'absolute',
    top: 54,
    left: 20,
    right: 20,
    zIndex: 20,
  },
  titleText: {
    color: '#e9f1ff',
    fontSize: 22,
    fontWeight: '800',
  },
  subtitleText: {
    color: '#9fb2cf',
    marginTop: 4,
    fontSize: 13,
  },
  topMask: {
    flex: 1,
    backgroundColor: '#000000aa',
  },
  bottomMask: {
    flex: 1,
    backgroundColor: '#000000aa',
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideMask: {
    flex: 1,
    backgroundColor: '#000000aa',
  },
  oval: {
    width: OVAL_SIZE,
    height: OVAL_SIZE,
    borderRadius: 500,
    borderWidth: 4,
    borderColor: '#00ffcc',
  },
  buttons: {
    position: 'absolute',
    bottom: 40,
    width: '100%',
    paddingHorizontal: 30,
    gap: 10,
  },
  btn: {
    backgroundColor: '#00bfff',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: {
    color: 'white',
    fontWeight: 'bold',
  },
});
