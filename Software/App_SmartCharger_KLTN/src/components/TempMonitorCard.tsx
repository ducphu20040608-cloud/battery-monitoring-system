import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { COLORS } from '../types/charger';
import { ThermometerIcon } from './Icons';

interface Props {
  tempC: number;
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
  const sweep = Math.min(359.5, Math.max(0.1, endAngle - startAngle));
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, startAngle + sweep);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const TempMonitorCard: React.FC<Props> = ({ tempC }) => {
  const isOverheat = tempC >= 50.0;
  const tempColor =
    tempC <= 0.1
      ? COLORS.textSecondary
      : isOverheat
      ? COLORS.crimson
      : tempC >= 40.0
      ? COLORS.amber
      : COLORS.cyanNeon;

  const tempStatusLabel =
    tempC <= 0.1
      ? 'Đang đọc...'
      : isOverheat
      ? 'Quá nhiệt ≥ 50°C'
      : tempC >= 40.0
      ? 'Nhiệt độ ấm'
      : 'Nhiệt độ ổn định';

  const size = 118;
  const cx = size / 2;
  const cy = size / 2;
  const r = 46;
  const startAngle = 155;
  const totalSweep = 230;

  const fraction = Math.max(0, Math.min(1, tempC / 65.0));
  const activeSweep = totalSweep * fraction;
  const tipPos = polarToCartesian(cx, cy, r, startAngle + activeSweep);

  return (
    <View
      style={[
        styles.card,
        isOverheat && { borderColor: `${COLORS.crimson}AA` },
      ]}
    >
      <Text style={styles.title}>Nhiệt độ</Text>

      <View style={styles.gaugeWrap}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Path
            d={describeArc(cx, cy, r, startAngle, startAngle + totalSweep * 0.58)}
            stroke={COLORS.cyanNeon}
            strokeOpacity={0.22}
            strokeWidth={9}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={describeArc(
              cx,
              cy,
              r,
              startAngle + totalSweep * 0.61,
              startAngle + totalSweep * 0.76
            )}
            stroke={COLORS.amber}
            strokeOpacity={0.25}
            strokeWidth={9}
            strokeLinecap="butt"
            fill="none"
          />
          <Path
            d={describeArc(
              cx,
              cy,
              r,
              startAngle + totalSweep * 0.79,
              startAngle + totalSweep
            )}
            stroke={COLORS.crimson}
            strokeOpacity={0.3}
            strokeWidth={9}
            strokeLinecap="round"
            fill="none"
          />

          {activeSweep > 1 && (
            <>
              <Path
                d={describeArc(cx, cy, r, startAngle, startAngle + activeSweep)}
                stroke={tempColor}
                strokeWidth={9}
                strokeLinecap="round"
                fill="none"
              />
              <Circle
                cx={tipPos.x}
                cy={tipPos.y}
                r={7.5}
                fill={tempColor}
                fillOpacity={0.38}
              />
              <Circle cx={tipPos.x} cy={tipPos.y} r={3.8} fill="#FFFFFF" />
            </>
          )}
        </Svg>

        <View style={styles.centerInfo} pointerEvents="none">
          <ThermometerIcon size={17} color={tempColor} />
          <Text style={styles.tempText}>
            {tempC <= 0.1 ? '--.-°C' : `${tempC.toFixed(1)}°C`}
          </Text>
        </View>
      </View>

      <Text style={[styles.statusLabel, { color: tempColor }]} numberOfLines={1}>
        {tempStatusLabel}
      </Text>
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
    paddingHorizontal: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  gaugeWrap: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerInfo: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  tempText: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  statusLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },
});
