import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, ChargeSpeedMode } from '../types/charger';
import { BoltIcon } from './Icons';

interface Props {
  mode: ChargeSpeedMode;
  busy: boolean;
  onSelectMode: (mode: ChargeSpeedMode) => void;
}

export const ChargeSpeedCard: React.FC<Props> = ({ mode, busy, onSelectMode }) => {
  const isStd = mode === 'standard';
  const isFast = mode === 'fast';

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Tốc độ sạc</Text>
        {busy ? (
          <ActivityIndicator size="small" color={COLORS.cyanNeon} />
        ) : (
          <Text style={styles.hint}>
            {isFast ? 'Chế độ 0,17C • 2,5 A' : 'Chế độ 0,1C • 1,5 A'}
          </Text>
        )}
      </View>

      <View style={styles.segmentWrap}>
        <Pressable
          disabled={busy}
          onPress={() => onSelectMode('standard')}
          style={[
            styles.option,
            isStd && {
              backgroundColor: `${COLORS.cyanNeon}24`,
              borderColor: COLORS.cyanNeon,
            },
          ]}
        >
          <Text
            style={[
              styles.optTitle,
              { color: isStd ? COLORS.cyanNeon : COLORS.textSecondary },
            ]}
          >
            Sạc chuẩn
          </Text>
          <Text
            style={[
              styles.optSub,
              { color: isStd ? COLORS.textPrimary : COLORS.textMuted },
            ]}
            numberOfLines={1}
          >
            0,1C • 1,5 A
          </Text>
        </Pressable>

        <Pressable
          disabled={busy}
          onPress={() => onSelectMode('fast')}
          style={[
            styles.option,
            isFast && {
              backgroundColor: `${COLORS.amber}24`,
              borderColor: COLORS.amber,
            },
          ]}
        >
          <View style={styles.fastRow}>
            <BoltIcon
              size={14}
              color={isFast ? COLORS.amber : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.optTitle,
                { color: isFast ? COLORS.amber : COLORS.textSecondary, marginLeft: 4 },
              ]}
            >
              Sạc nhanh
            </Text>
          </View>
          <Text
            style={[
              styles.optSub,
              { color: isFast ? COLORS.textPrimary : COLORS.textMuted },
            ]}
            numberOfLines={1}
          >
            0,17C • 2,5 A
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  hint: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  segmentWrap: {
    flexDirection: 'row',
    gap: 10,
  },
  option: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.cardSurfaceAlt,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  fastRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  optSub: {
    fontSize: 10.8,
    marginTop: 2,
  },
});
