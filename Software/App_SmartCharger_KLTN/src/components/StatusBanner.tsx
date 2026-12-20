import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { COLORS, StatusSummary, getCategoryColor } from '../types/charger';
import {
  BoltIcon,
  CheckCircleIcon,
  PauseCircleIcon,
  StandbyIcon,
  TimerIcon,
  WarningIcon,
} from './Icons';

interface Props {
  status: StatusSummary;
}

export const StatusBanner: React.FC<Props> = ({ status }) => {
  const accent = getCategoryColor(status.category);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const isPulsing =
    status.category === 'CHARGING_CC' ||
    status.category === 'CHARGING_CV' ||
    status.category === 'STOPPED_FAULT' ||
    status.category === 'TEMP_LOCKED';

  useEffect(() => {
    if (!isPulsing) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPulsing, pulseAnim]);

  const renderIcon = () => {
    switch (status.category) {
      case 'CHARGING_CC':
      case 'CHARGING_CV':
        return <BoltIcon size={21} color={accent} />;
      case 'STOPPED_FULL':
        return <CheckCircleIcon size={21} color={accent} />;
      case 'STOPPED_FAULT':
      case 'TEMP_LOCKED':
        return <WarningIcon size={21} color={accent} />;
      case 'STOPPED_TIMER':
        return <TimerIcon size={21} color={accent} />;
      case 'STOPPED_USER':
        return <PauseCircleIcon size={21} color={accent} />;
      case 'IDLE':
      default:
        return <StandbyIcon size={21} color={accent} />;
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: `${accent}66`,
          backgroundColor: COLORS.cardSurface,
        },
      ]}
    >
      <View style={[styles.leftBar, { backgroundColor: accent }]} />

      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: `${accent}24`,
            borderColor: `${accent}66`,
          },
        ]}
      >
        {renderIcon()}
      </View>

      <View style={styles.textWrap}>
        <View style={styles.headlineRow}>
          <Animated.View
            style={[
              styles.dot,
              { backgroundColor: accent, opacity: pulseAnim },
            ]}
          />
          <Text style={[styles.headline, { color: accent }]} numberOfLines={1}>
            {status.headline}
          </Text>
        </View>
        <Text style={styles.reason} numberOfLines={2}>
          {status.reasonDetail}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1.2,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 12,
    overflow: 'hidden',
  },
  leftBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  textWrap: {
    flex: 1,
    marginLeft: 12,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 7,
  },
  headline: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  reason: {
    color: COLORS.textPrimary,
    fontSize: 12.8,
    lineHeight: 18,
  },
});
