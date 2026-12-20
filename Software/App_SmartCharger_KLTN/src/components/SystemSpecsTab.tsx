import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AppSettings,
  COLORS,
  ChargerTelemetry,
  formatCountdown,
  getSignalQuality,
} from '../types/charger';

interface Props {
  telemetry: ChargerTelemetry;
  settings: AppSettings;
  onOpenSettings: () => void;
}

const SpecRow: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <View style={styles.specRow}>
    <Text style={styles.specLabel}>{label}</Text>
    <Text style={[styles.specValue, accent ? { color: accent } : null]}>
      {value}
    </Text>
  </View>
);

export const SystemSpecsTab: React.FC<Props> = ({
  telemetry,
  settings,
  onOpenSettings,
}) => {
  const signal = getSignalQuality(telemetry.isHardwareOnline, telemetry.simCsq);
  const maskedToken = settings.blynkToken ? '••••••••' : 'Chưa cấu hình';

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Thông số nạp & Bảo vệ phần cứng</Text>
        <SpecRow label="Đối tượng nạp" value="KENDA KD-12-15 (12V – 15Ah AGM)" />
        <SpecRow label="Nguồn đầu vào" value="Sony 19,5 V – 4,7 A (2×10A10)" />
        <SpecRow label="Sạc chuẩn (0,1C)" value="1,50 A • OCP > 3,20 A • OVP > 15,5 V" accent={COLORS.cyanNeon} />
        <SpecRow label="Sạc nhanh (0,17C)" value="2,50 A • OCP > 3,80 A • OVP > 15,8 V" accent={COLORS.amber} />
        <SpecRow label="Điện áp CV & Cắt đầy" value="14,30 V • ≤ 0,28 A (15 s) / 2,5 h" accent={COLORS.emerald} />
        <SpecRow label="Bảo vệ quá nhiệt (OTP)" value="Khóa ≥ 50 °C • Mở ≤ 45 °C" accent={COLORS.crimson} />
        <SpecRow label="Hẹn giờ tắt sạc" value="Đếm ngược độc lập trên ESP32 (Core 1)" />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Ánh xạ Datastream Blynk.Cloud (V0–V9)</Text>
        <SpecRow label="V0 — Dien Ap" value={`${telemetry.voltageV.toFixed(2)} V`} />
        <SpecRow label="V1 — Dong Dien" value={`${telemetry.currentA.toFixed(3)} A`} />
        <SpecRow label="V2 — Cong Suat" value={`${telemetry.powerW.toFixed(2)} W`} />
        <SpecRow label="V3 — Cong Tac Dien" value={telemetry.switchOn ? '1 (ON)' : '0 (OFF)'} />
        <SpecRow label="V4 — Nhiet Do" value={`${telemetry.tempC.toFixed(1)} °C`} />
        <SpecRow label="V5 — Trang Thai" value={telemetry.rawStatusText || 'Chưa có'} />
        <SpecRow label="V6 — Phan Tram Pin" value={`${telemetry.batteryPct}%`} />
        <SpecRow
          label="V7 — Che Do Sac"
          value={telemetry.chargeMode === 'fast' ? '1 (Nhanh 2,5 A)' : '0 (Chuẩn 1,5 A)'}
        />
        <SpecRow
          label="V8 — Hen Gio Sac"
          value={
            telemetry.timerRemainingSec > 0
              ? formatCountdown(telemetry.timerRemainingSec)
              : '0 (Tắt)'
          }
        />
        <SpecRow label="V9 — Tin Hieu SIM" value={signal.label} accent={signal.color} />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Kiến trúc kết nối PT Smart Charge</Text>
        <SpecRow label="Thiết bị → Cloud" value="ESP32 + SIM7022 (NB-IoT MQTT)" />
        <SpecRow label="App → Cloud" value="React Native (HTTPS REST API)" />
        <SpecRow label="Máy chủ" value={settings.blynkServer} />
        <SpecRow label="Auth Token" value={maskedToken} />
        <SpecRow label="Chu kỳ cập nhật" value={`${settings.pollIntervalSec} giây / lần`} />

        <Pressable style={styles.editBtn} onPress={onOpenSettings}>
          <Text style={styles.editBtnText}>CHỈNH SỬA CẤU HÌNH KẾT NỐI</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 15,
  },
  sectionTitle: {
    color: COLORS.cyanNeon,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6.5,
    borderBottomWidth: 1,
    borderBottomColor: '#161F30',
  },
  specLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    flex: 1,
    paddingRight: 8,
  },
  specValue: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  editBtn: {
    marginTop: 14,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: `${COLORS.cyanNeon}80`,
    backgroundColor: `${COLORS.cyanNeon}1C`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtnText: {
    color: COLORS.cyanNeon,
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
