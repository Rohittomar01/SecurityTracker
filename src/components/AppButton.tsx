import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import {colors, radii} from '../utils/theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  style?: StyleProp<ViewStyle>;
};

const getStylesForVariant = (variant: Variant) => {
  switch (variant) {
    case 'secondary':
      return {
        backgroundColor: colors.primarySoft,
        borderColor: colors.primary,
        textColor: colors.primary,
      };
    case 'danger':
      return {
        backgroundColor: colors.danger,
        borderColor: colors.danger,
        textColor: '#ffffff',
      };
    case 'ghost':
      return {
        backgroundColor: colors.surface,
        borderColor: colors.border,
        textColor: colors.textPrimary,
      };
    case 'primary':
    default:
      return {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        textColor: '#ffffff',
      };
  }
};

export const AppButton = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
}: Props) => {
  const theme = getStylesForVariant(variant);
  const isDisabled = disabled || loading;

  return (
    <Pressable
      style={({pressed}) => [
        styles.button,
        {
          backgroundColor: theme.backgroundColor,
          borderColor: theme.borderColor,
          opacity: pressed || isDisabled ? 0.86 : 1,
          transform: [{scale: pressed ? 0.99 : 1}],
        },
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}>
      {loading ? (
        <ActivityIndicator color={theme.textColor} />
      ) : (
        <Text style={[styles.title, {color: theme.textColor}]}>{title}</Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 3},
    elevation: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
