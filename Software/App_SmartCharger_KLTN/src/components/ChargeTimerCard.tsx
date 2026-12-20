import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, formatCountdown } from '../types/charger';
import { TimerIcon } from './Icons';

interface Props {
  remainingSec: number;
  isCharging: boolean;
  isFinishing?: boolean;
  busy: boolean;
  onSetTimerSeconds: (seconds: number) => void;
}

const PRESETS: { label: string; seconds: number }[] = [
  { label: 'Tắt', seconds: 0 },
  { label: '30p', seconds: 1800 },
  { label: '1h', seconds: 3600 },
  { label: '2h', seconds: 7200 },
  { label: '3h', seconds: 10800 },
];

export const ChargeTimerCard: React.FC<Props> = ({
  remainingSec,
  isCharging,
  isFinishing = false,
  busy,
  onSetTimerSeconds,
}) => {
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customMinText, setCustomMinText] = useState('45');

  const isTimerActive = remainingSec > 0 || isFinishing;

  const handleConfirmCustom = () => {
    const mins = parseInt(customMinText, 10);
    if (Number.isFinite(mins) && mins > 0) {
      onSetTimerSeconds(Math.min(600, mins) * 60);
    }
    setShowCustomModal(false);
  };

  return (
    <View
      style={[
        styles.card,
        isTimerActive && { borderColor: `${COLORS.amber}70` },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <TimerIcon
            size={17}
            color={isTimerActive ? COLORS.amber : COLORS.textSecondary}
          />
          <Text style={styles.title}>Hẹn giờ ngắt sạc</Text>
        </View>
        {busy ? (
          <ActivityIndicator size="small" color={COLORS.amber} />
        ) : (
          <Text
            style={[
              styles.stateTag,
              { color: isTimerActive ? COLORS.amber : COLORS.textMuted },
            ]}
          >
            {isFinishing
              ? 'Đang ngắt sạc...'
              : isTimerActive
              ? isCharging
                ? 'Đang đếm ngược'
                : 'Đã đặt sẵn'
              : 'Chưa bật'}
          </Text>
        )}
      </View>

      {/* Prominent Remaining Time Display when timer is active */}
      {isTimerActive && (
        <View style={styles.countdownBox}>
          <Text style={styles.countdownLabel}>
            {isFinishing
              ? 'Hết giờ • Đang xác nhận ngắt'
              : isCharging
              ? 'Thời gian sạc còn lại'
              : 'Tự ngắt sau khi bật sạc'}
          </Text>
          <Text style={styles.countdownValue}>
            {formatCountdown(remainingSec)}
          </Text>
        </View>
      )}

      {/* Preset buttons + Custom */}
      <View style={styles.presetRow}>
        {PRESETS.map((p) => {
          const selected =
            p.seconds === 0
              ? !isTimerActive
              : isTimerActive && Math.abs(remainingSec - p.seconds) <= 60;
          return (
            <Pressable
              key={p.label}
              disabled={busy}
              onPress={() => onSetTimerSeconds(p.seconds)}
              style={[
                styles.presetBtn,
                selected && {
                  backgroundColor: p.seconds === 0 ? '#243148' : `${COLORS.amber}28`,
                  borderColor: p.seconds === 0 ? COLORS.textSecondary : COLORS.amber,
                },
              ]}
            >
              <Text
                style={[
                  styles.presetText,
                  {
                    color: selected
                      ? p.seconds === 0
                        ? COLORS.textPrimary
                        : COLORS.amber
                      : COLORS.textSecondary,
                  },
                ]}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          disabled={busy}
          onPress={() => setShowCustomModal(true)}
          style={styles.presetBtn}
        >
          <Text style={[styles.presetText, { color: COLORS.cyanNeon }]}>Khác</Text>
        </Pressable>
      </View>

      {/* Custom Timer Modal */}
      <Modal
        visible={showCustomModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomModal(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Đặt hẹn giờ tùy chỉnh</Text>
            <Text style={styles.dialogSub}>
              Nhập số phút muốn tự động ngắt sạc (1 – 600 phút):
            </Text>
            <TextInput
              style={styles.input}
              value={customMinText}
              onChangeText={(t) => setCustomMinText(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="Ví dụ: 90"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.dialogActions}>
              <Pressable
                style={styles.btnGhost}
                onPress={() => setShowCustomModal(false)}
              >
                <Text style={styles.btnGhostText}>HỦY</Text>
              </Pressable>
              <Pressable style={styles.btnConfirm} onPress={handleConfirmCustom}>
                <Text style={styles.btnConfirmText}>ĐẶT GIỜ</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  stateTag: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  countdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: `${COLORS.amber}16`,
    borderWidth: 1,
    borderColor: `${COLORS.amber}55`,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  countdownLabel: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  countdownValue: {
    color: COLORS.amber,
    fontSize: 20,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.8,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.cardSurfaceAlt,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.74)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  dialog: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 18,
  },
  dialogTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  dialogSub: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    marginBottom: 12,
  },
  input: {
    backgroundColor: COLORS.bgBlack,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '700',
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  btnGhost: {
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  btnGhostText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
    fontSize: 13,
  },
  btnConfirm: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  btnConfirmText: {
    color: '#160E00',
    fontWeight: '800',
    fontSize: 13,
  },
});
