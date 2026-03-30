import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../utils/theme';

type Props = {
  label: string;
  value: string;
  valueColor?: string;
};

export const MetricRow = ({label, value, valueColor}: Props) => {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, valueColor ? {color: valueColor} : null]}>
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1b2433',
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  value: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
});
