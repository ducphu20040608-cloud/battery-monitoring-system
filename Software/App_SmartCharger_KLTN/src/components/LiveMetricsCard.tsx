import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, ChargeSpeedMode } from '../types/charger';

interface Props {
  voltageV: number;
  currentA: number;
  chargeMode: ChargeSpeedMode;
}

interface MetricBlockProps {
  tag: string;
  label: string;
  valueText: string;
  fraction: number;
  color: string;
}

const MetricBlock: React.FC<MetricBlockProps> = ({
  tag,
  label,
  valueText,
  fraction,
  color,
}) => {
  const clampedPct = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%` as const;

  return (
    <View style={styles.blockWrap}>
      <View style={styles.rowHeader}>
        <View style={[styles.tagBox, { backgroundColor: `${color}2E` }]}>
          <Text style={[styles.tagText, { color }]}>{tag}</Text>
        </View>
        <Text style={styles.label}>{label}</Text>
      </View>

      <Text style={[styles.bigValue, { color: COLORS.textPrimary }]}>
        {valueText}
      </Text>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: clampedPct,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
};

export const LiveMetricsCard: React.FC<Props> = ({
  voltageV,
  currentA,
  chargeMode,
}) => {
  const maxCurrentScale = chargeMode === 'fast' ? 3.8 : 3.2;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Điện áp & Dòng nạp</Text>

      <MetricBlock
        tag="V"
        label="Điện áp bình"
        valueText={`${voltageV.toFixed(2)} V`}
        fraction={(voltageV - 10.0) / 5.5}
        color={COLORS.cyanNeon}
      />

      <MetricBlock
        tag="I"
        label="Dòng điện nạp"
        valueText={`${currentA.toFixed(2)} A`}
        fraction={currentA / maxCurrentScale}
        color={COLORS.blueElectric}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 180,
    backgroundColor: COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 13,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  title: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  blockWrap: {
    width: '100%',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  tagBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  bigValue: {
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginBottom: 5,
  },
  track: {
    width: '100%',
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.trackDark,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
});
