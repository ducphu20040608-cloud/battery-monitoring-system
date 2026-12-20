import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  COLORS,
  ChargerPhaseCategory,
  getCategoryColor,
} from '../types/charger';

interface Props {
  powerW: number;
  maxPowerW?: number;
  category: ChargerPhaseCategory;
  phasePillText: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const clampedSweep = Math.min(359.5, Math.max(0.1, endAngle - startAngle));
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, startAngle + clampedSweep);
  const largeArc = clampedSweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const PowerRingCard: React.FC<Props> = ({
  powerW,
  maxPowerW = 30,
  category,
  phasePillText,
}) => {
  const accent = getCategoryColor(category);
  const size = 216;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 88;
  const startAngle = 135;
  const totalSweep = 270;

  const fraction =
    category === 'STOPPED_FULL'
      ? 1
      : Math.max(0, Math.min(1, powerW / maxPowerW));
  const activeSweep = totalSweep * fraction;

  const gradStart =
    category === 'STOPPED_FULL'
      ? '#00C853'
      : category === 'STOPPED_FAULT' || category === 'TEMP_LOCKED'
      ? '#FF3B5C'
      : '#2979FF';
  const gradEnd =
    category === 'STOPPED_FULL'
      ? '#00E676'
      : category === 'STOPPED_FAULT' || category === 'TEMP_LOCKED'
      ? '#FFB300'
      : '#00E5FF';

  const trackPath = describeArc(cx, cy, radius, startAngle, startAngle + totalSweep);
  const innerPath = describeArc(cx, cy, radius - 14, startAngle, startAngle + totalSweep);
  const activePath =
    activeSweep > 1
      ? describeArc(cx, cy, radius, startAngle, startAngle + activeSweep)
      : '';

  const arrowY = cy - radius;
  const arrowPoints = `${cx},${arrowY - 5.5} ${cx - 5.5},${arrowY + 3.5} ${cx + 5.5},${arrowY + 3.5}`;

  return (
    <View style={styles.card}>
      <View style={styles.ringBox}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Defs>
            <RadialGradient id="ambientGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={accent} stopOpacity="0.22" />
              <Stop offset="70%" stopColor={accent} stopOpacity="0.04" />
              <Stop offset="100%" stopColor={accent} stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="ringGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={gradStart} />
              <Stop offset="100%" stopColor={gradEnd} />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width={size} height={size} fill="url(#ambientGlow)" />

          <Path
            d={trackPath}
            stroke={COLORS.trackDark}
            strokeWidth={15}
            strokeLinecap="round"
            fill="none"
          />

          <Path
            d={innerPath}
            stroke="#1F2B40"
            strokeWidth={1.3}
            strokeLinecap="round"
            fill="none"
          />

          {activePath !== '' && (
            <>
              <Path
                d={activePath}
                stroke={accent}
                strokeOpacity={0.25}
                strokeWidth={24}
                strokeLinecap="round"
                fill="none"
              />
              <Path
                d={activePath}
                stroke="url(#ringGrad)"
                strokeWidth={15}
                strokeLinecap="round"
                fill="none"
              />
            </>
          )}

          <Polygon
            points={arrowPoints}
            fill={powerW > 0.2 || category === 'STOPPED_FULL' ? '#FFFFFF' : COLORS.textMuted}
          />
        </Svg>

        <View style={styles.centerOverlay} pointerEvents="none">
          <Text style={styles.topLabel}>CÔNG SUẤT NẠP</Text>
          <Text style={styles.powerValue}>{powerW.toFixed(1)}</Text>
          <Text style={[styles.powerUnit, { color: accent }]}>W</Text>
          <View
            style={[
              styles.pill,
              {
                backgroundColor: `${accent}24`,
                borderColor: `${accent}66`,
              },
            ]}
          >
            <Text style={[styles.pillText, { color: accent }]}>
              {phasePillText}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringBox: {
    width: 216,
    height: 216,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 6,
  },
  topLabel: {
    color: COLORS.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginBottom: 1,
  },
  powerValue: {
    color: COLORS.textPrimary,
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    lineHeight: 43,
  },
  powerUnit: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: -2,
  },
  pill: {
    marginTop: 5,
    paddingHorizontal: 11,
    paddingVertical: 3,
    borderRadius: 50,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
