import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppSettings, COLORS, DEFAULT_SETTINGS } from '../types/charger';

interface Props {
  visible: boolean;
  settings: AppSettings;
  isDemoMode: boolean;
  onToggleDemo: (enabled: boolean) => void;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

export const SettingsModal: React.FC<Props> = ({
  visible,
  settings,
  isDemoMode,
  onToggleDemo,
  onClose,
  onSave,
}) => {
  const [token, setToken] = useState(settings.blynkToken);
  const [server, setServer] = useState(settings.blynkServer);
  const [pollSec, setPollSec] = useState(String(settings.pollIntervalSec));

  useEffect(() => {
    if (visible) {
      setToken(settings.blynkToken);
      setServer(settings.blynkServer);
      setPollSec(String(settings.pollIntervalSec));
    }
  }, [visible, settings]);

  const handleSave = () => {
    const parsedPoll = parseInt(pollSec, 10);
    onSave({
      blynkToken: token.trim() || DEFAULT_SETTINGS.blynkToken,
      blynkServer: server.trim() || DEFAULT_SETTINGS.blynkServer,
      pollIntervalSec: Number.isFinite(parsedPoll)
        ? Math.max(2, Math.min(10, parsedPoll))
        : 2,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>Cấu hình ứng dụng</Text>

          <Text style={styles.fieldLabel}>Blynk Auth Token</Text>
          <TextInput
            style={styles.input}
            value={token}
            secureTextEntry
            onChangeText={setToken}
            placeholder="Nhập Auth Token"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.fieldLabel}>Server (mặc định: blynk.cloud)</Text>
          <TextInput
            style={styles.input}
            value={server}
            onChangeText={setServer}
            placeholder="blynk.cloud"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.fieldLabel}>Chu kỳ cập nhật (2–10 giây)</Text>
          <TextInput
            style={styles.input}
            value={pollSec}
            onChangeText={(t) => setPollSec(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="2"
            placeholderTextColor={COLORS.textMuted}
          />

          <View style={styles.demoSwitchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.demoLabel}>Chế độ mô phỏng (Test UI)</Text>
              <Text style={styles.demoHint}>
                Bật để thử 7 kịch bản (CC, CV, đầy, lỗi) khi chưa cấp điện mạch
              </Text>
            </View>
            <Switch
              value={isDemoMode}
              onValueChange={onToggleDemo}
              trackColor={{ false: COLORS.trackDark, true: `${COLORS.cyanNeon}88` }}
              thumbColor={isDemoMode ? COLORS.cyanNeon : '#94A3B8'}
            />
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.btnGhost} onPress={onClose}>
              <Text style={styles.btnGhostText}>HỦY</Text>
            </Pressable>
            <Pressable style={styles.btnPrimary} onPress={handleSave}>
              <Text style={styles.btnPrimaryText}>LƯU</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.74)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dialog: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 20,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 12,
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 5,
    marginTop: 8,
  },
  input: {
    backgroundColor: COLORS.bgBlack,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  demoSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  demoLabel: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  demoHint: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  btnGhost: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnGhostText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
    fontSize: 13,
  },
  btnPrimary: {
    backgroundColor: COLORS.cyanNeon,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnPrimaryText: {
    color: '#031018',
    fontWeight: '800',
    fontSize: 13,
  },
});
