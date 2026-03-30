import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, radii} from '../utils/theme';

type Tone = 'success' | 'danger' | 'warning' | 'info';

type Props = {
  text: string;
  tone?: Tone;
};

const toneColorMap: Record<Tone, {bg: string; text: string; border: string}> = {
  success: {bg: '#0f2a1f', text: colors.success, border: '#1f5b44'},
  danger: {bg: '#33181b', text: colors.danger, border: '#6a3037'},
  warning: {bg: '#35290f', text: colors.warning, border: '#6e5520'},
  info: {bg: '#10243a', text: colors.primary, border: '#265178'},
};

export const StatusPill = ({text, tone = 'info'}: Props) => {
  const palette = toneColorMap[tone];

  return (
    <View style={[styles.container, {backgroundColor: palette.bg, borderColor: palette.border}]}>
      <Text style={[styles.text, {color: palette.text}]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.25,
    textTransform: 'uppercase',
  },
});
