import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { COLORS, ChargerPhaseCategory } from '../types/charger';
import { BoltIcon } from './Icons';

interface Props {
  batteryPct: number;
  isCharging: boolean;
  category: ChargerPhaseCategory;
}

export const BatteryHeroCard: React.FC<Props> = ({
  batteryPct,
  isCharging,
  category,
}) => {
  const safePct = Math.max(0, Math.min(100, Math.round(batteryPct)));
  const fillWidthPct = `${safePct}%` as const;

  const accent =
    safePct >= 80 || category === 'STOPPED_FULL'
      ? COLORS.emerald
      : safePct >= 35
      ? COLORS.cyanNeon
      : COLORS.amber;

  const levelNote =
    category === 'STOPPED_FULL' || safePct >= 100
      ? 'Ắc quy đã đầy'
      : isCharging
      ? 'Đang tích điện vào bình 12V – 15Ah'
      : safePct <= 25
      ? 'Mức năng lượng thấp • Nên sạc'
      : 'Bình ắc quy KENDA 12V – 15Ah AGM';

  // Inner SVG battery icon width = 26 max
  const iconFillW = Math.round((safePct / 100) * 24);

  return (
    <View style={[styles.card, { borderColor: `${accent}55` }]}>
      <View style={styles.topRow}>
        <View style={styles.leftGroup}>
          <View style={[styles.iconBox, { backgroundColor: `${accent}1F`, borderColor: `${accent}55` }]}>
            <Svg width={36} height={20} viewBox="0 0 36 20" fill="none">
              <Rect
                x="1"
                y="2"
                width="30"
                height="16"
                rx="3.5"
                stroke={accent}
                strokeWidth={1.8}
              />
              <Rect x="32.5" y="6.5" width="2.5" height="7" rx="1.2" fill={accent} />
              {iconFillW > 0 && (
                <Rect
                  x="4"
                  y="5"
                  width={iconFillW}
                  height="10"
                  rx="2"
                  fill={accent}
                />
              )}
            </Svg>
          </View>

          <View style={styles.titleCol}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>MỨC PIN ẮC QUY</Text>
              {isCharging && (
                <View style={styles.boltWrap}>
                  <BoltIcon size={13} color={accent} />
                </View>
              )}
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {levelNote}
            </Text>
          </View>
        </View>

        <View style={styles.pctWrap}>
          <Text style={[styles.pctNumber, { color: accent }]}>{safePct}</Text>
          <Text style={[styles.pctUnit, { color: accent }]}>%</Text>
        </View>
      </View>

      {/* Wide prominent progress bar with quarter markers */}
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            {
              width: fillWidthPct,
              backgroundColor: accent,
            },
          ]}
        />
        <View style={[styles.tick, { left: '25%' }]} />
        <View style={[styles.tick, { left: '50%' }]} />
        <View style={[styles.tick, { left: '75%' }]} />
      </View>

      <View style={styles.scaleRow}>
        <Text style={styles.scaleText}>0%</Text>
        <Text style={styles.scaleText}>25%</Text>
        <Text style={styles.scaleText}>50%</Text>
        <Text style={styles.scaleText}>75%</Text>
        <Text style={styles.scaleText}>100%</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1.2,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 10,
  },
  iconBox: {
    width: 48,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  titleCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  boltWrap: {
    marginLeft: 5,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 11.2,
    marginTop: 2,
  },
  pctWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  pctNumber: {
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 35,
    fontVariant: ['tabular-nums'],
  },
  pctUnit: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 2,
    marginBottom: 4,
  },
  barTrack: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.trackDark,
    overflow: 'hidden',
    position: 'relative',
  },
  barFill: {
    height: '100%',
    borderRadius: 6,
  },
  tick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: 'rgba(5, 7, 11, 0.55)',
  },
  scaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  scaleText: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
});
