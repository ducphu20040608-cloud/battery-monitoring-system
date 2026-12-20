import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { COLORS, TelemetrySample } from '../types/charger';

type MetricKey = 'voltageV' | 'currentA' | 'powerW' | 'tempC';

interface MetricMeta {
  key: MetricKey;
  label: string;
  unit: string;
  color: string;
  minY: number;
  maxY: number;
  refValue: number;
  refLabel: string;
  decimals: number;
}

const METRICS: MetricMeta[] = [
  {
    key: 'voltageV',
    label: 'Điện áp',
    unit: 'V',
    color: COLORS.cyanNeon,
    minY: 10,
    maxY: 16,
    refValue: 14.3,
    refLabel: 'CV 14,3V',
    decimals: 2,
  },
  {
    key: 'currentA',
    label: 'Dòng nạp',
    unit: 'A',
    color: COLORS.blueElectric,
    minY: 0,
    maxY: 4.0,
    refValue: 2.5,
    refLabel: 'CC 1,5A / 2,5A',
    decimals: 2,
  },
  {
    key: 'powerW',
    label: 'Công suất',
    unit: 'W',
    color: COLORS.emerald,
    minY: 0,
    maxY: 45,
    refValue: 36,
    refLabel: 'Tối đa ~36W',
    decimals: 1,
  },
  {
    key: 'tempC',
    label: 'Nhiệt độ',
    unit: '°C',
    color: COLORS.amber,
    minY: 15,
    maxY: 60,
    refValue: 50,
    refLabel: 'Ngắt 50°C',
    decimals: 1,
  },
];

interface Props {
  samples: TelemetrySample[];
}

export const LiveChartCard: React.FC<Props> = ({ samples }) => {
  const [selectedKey, setSelectedKey] = useState<MetricKey>('voltageV');
  const [chartWidth, setChartWidth] = useState(300);

  const meta = METRICS.find((m) => m.key === selectedKey) ?? METRICS[0];
  const height = 164;
  const padL = 34;
  const padR = 10;
  const padT = 14;
  const padB = 20;
  const plotW = Math.max(80, chartWidth - padL - padR);
  const plotH = height - padT - padB;

  const values = samples.map((s) => s[selectedKey]);
  const latestVal = values.length > 0 ? values[values.length - 1] : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 0;
  const minVal = values.length > 0 ? Math.min(...values) : 0;

  const mapY = (v: number): number => {
    const clamped = Math.max(meta.minY, Math.min(meta.maxY, v));
    const ratio = (clamped - meta.minY) / (meta.maxY - meta.minY);
    return padT + plotH * (1 - ratio);
  };

  const points = values.map((v, idx) => {
    const x =
      values.length <= 1
        ? padL + plotW
        : padL + (idx / (values.length - 1)) * plotW;
    return { x, y: mapY(v) };
  });

  const linePath =
    points.length > 0
      ? points
          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(' ')
      : '';

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const refY = mapY(meta.refValue);
  const midVal = (meta.minY + meta.maxY) / 2;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 100 && w !== chartWidth) setChartWidth(w);
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Đồ thị thời gian thực</Text>
          <Text style={styles.subTitle}>
            {samples.length} mẫu gần nhất • Ngưỡng {meta.refLabel}
          </Text>
        </View>
        <Text style={[styles.liveNum, { color: meta.color }]}>
          {latestVal.toFixed(meta.decimals)} {meta.unit}
        </Text>
      </View>

      {/* Metric selector pills */}
      <View style={styles.pillRow}>
        {METRICS.map((m) => {
          const active = m.key === selectedKey;
          return (
            <Pressable
              key={m.key}
              onPress={() => setSelectedKey(m.key)}
              style={[
                styles.pill,
                active && {
                  backgroundColor: `${m.color}28`,
                  borderColor: m.color,
                },
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: active ? m.color : COLORS.textSecondary },
                ]}
              >
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* SVG Plot Area */}
      <View style={styles.chartWrap} onLayout={onLayout}>
        <Svg width={chartWidth} height={height}>
          <Defs>
            <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={meta.color} stopOpacity="0.34" />
              <Stop offset="100%" stopColor={meta.color} stopOpacity="0.02" />
            </LinearGradient>
          </Defs>

          {/* Horizontal grid lines */}
          {[meta.maxY, midVal, meta.minY].map((gv, i) => {
            const gy = mapY(gv);
            return (
              <Line
                key={i}
                x1={padL}
                y1={gy}
                x2={padL + plotW}
                y2={gy}
                stroke={COLORS.cardBorder}
                strokeWidth={1}
              />
            );
          })}

          {/* Reference design threshold line */}
          <Line
            x1={padL}
            y1={refY}
            x2={padL + plotW}
            y2={refY}
            stroke={meta.key === 'tempC' ? COLORS.crimson : meta.color}
            strokeOpacity={0.55}
            strokeWidth={1.2}
            strokeDasharray="4 4"
          />

          {/* Filled area + Line */}
          {areaPath !== '' && <Path d={areaPath} fill="url(#areaGrad)" />}
          {linePath !== '' && (
            <Path
              d={linePath}
              stroke={meta.color}
              strokeWidth={2.3}
              fill="none"
            />
          )}

          {/* Latest sample glowing dot */}
          {points.length > 0 && (
            <>
              <Circle
                cx={points[points.length - 1].x}
                cy={points[points.length - 1].y}
                r={7}
                fill={meta.color}
                fillOpacity={0.3}
              />
              <Circle
                cx={points[points.length - 1].x}
                cy={points[points.length - 1].y}
                r={3.5}
                fill="#FFFFFF"
              />
            </>
          )}
        </Svg>

        {/* Y-axis labels */}
        <Text style={[styles.axisLabel, { top: padT - 7 }]}>
          {meta.maxY}
        </Text>
        <Text style={[styles.axisLabel, { top: mapY(midVal) - 7 }]}>
          {Number.isInteger(midVal) ? midVal : midVal.toFixed(1)}
        </Text>
        <Text style={[styles.axisLabel, { top: padT + plotH - 7 }]}>
          {meta.minY}
        </Text>

        {samples.length < 2 && (
          <View style={styles.emptyOverlay}>
            <Text style={styles.emptyText}>
              Đang thu thập dữ liệu theo thời gian thực...
            </Text>
          </View>
        )}
      </View>

      {/* Summary min/max strip */}
      <View style={styles.statsRow}>
        <Text style={styles.statText}>
          Thấp nhất: <Text style={styles.statVal}>{minVal.toFixed(meta.decimals)} {meta.unit}</Text>
        </Text>
        <Text style={styles.statText}>
          Cao nhất: <Text style={styles.statVal}>{maxVal.toFixed(meta.decimals)} {meta.unit}</Text>
        </Text>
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
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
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
  liveNum: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pillRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  pill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.cardSurfaceAlt,
    alignItems: 'center',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chartWrap: {
    width: '100%',
    height: 164,
    position: 'relative',
  },
  axisLabel: {
    position: 'absolute',
    left: 0,
    width: 30,
    textAlign: 'right',
    color: COLORS.textMuted,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  emptyOverlay: {
    position: 'absolute',
    top: 0,
    left: 34,
    right: 10,
    bottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    paddingTop: 10,
    marginTop: 4,
  },
  statText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
  },
  statVal: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
