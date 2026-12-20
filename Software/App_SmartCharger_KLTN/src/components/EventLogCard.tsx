import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, ChargerEventLog, getCategoryColor } from '../types/charger';
import { TrashIcon } from './Icons';

interface Props {
  logs: ChargerEventLog[];
  onClear: () => void;
}

export const EventLogCard: React.FC<Props> = ({ logs, onClear }) => {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Nhật ký sự kiện & cảnh báo</Text>
          <Text style={styles.subTitle}>
            Tự động lưu mốc chuyển pha, ngắt đầy và bảo vệ
          </Text>
        </View>
        {logs.length > 0 && (
          <Pressable onPress={onClear} style={styles.clearBtn} hitSlop={8}>
            <TrashIcon size={14} color={COLORS.textSecondary} />
            <Text style={styles.clearText}>Xóa</Text>
          </Pressable>
        )}
      </View>

      {logs.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Chưa có sự kiện nào được ghi nhận trong phiên này.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {logs.map((item) => {
            const accent = getCategoryColor(item.category);
            return (
              <View key={item.id} style={styles.logItem}>
                <View style={[styles.dot, { backgroundColor: accent }]} />
                <View style={styles.logBody}>
                  <View style={styles.logTop}>
                    <Text style={[styles.logTitle, { color: accent }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.logTime}>{item.time}</Text>
                  </View>
                  <Text style={styles.logDetail}>{item.detail}</Text>
                  <Text style={styles.logSnap}>{item.snapshot}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '800',
  },
  subTitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.cardSurfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  clearText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyBox: {
    paddingVertical: 22,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
  },
  list: {
    gap: 10,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.cardSurfaceAlt,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
    marginRight: 10,
  },
  logBody: {
    flex: 1,
  },
  logTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  logTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    flex: 1,
    marginRight: 8,
  },
  logTime: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  logDetail: {
    color: COLORS.textPrimary,
    fontSize: 12,
    lineHeight: 17,
  },
  logSnap: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
});
