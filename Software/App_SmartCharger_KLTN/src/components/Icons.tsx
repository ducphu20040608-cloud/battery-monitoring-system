import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export const BoltIcon: React.FC<IconProps> = ({ size = 20, color = '#00D8FF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"
      fill={color}
      stroke={color}
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
  </Svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 20, color = '#00E676' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={2} />
    <Polyline
      points="8 12.5 10.8 15.3 16.5 9.5"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const WarningIcon: React.FC<IconProps> = ({ size = 20, color = '#FF3B5C' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3L2.5 20H21.5L12 3Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <Line x1="12" y1="9.5" x2="12" y2="14" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Circle cx="12" cy="17" r="1.2" fill={color} />
  </Svg>
);

export const PauseCircleIcon: React.FC<IconProps> = ({ size = 20, color = '#FFB300' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={2} />
    <Line x1="9.5" y1="8.5" x2="9.5" y2="15.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1="14.5" y1="8.5" x2="14.5" y2="15.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

export const TimerIcon: React.FC<IconProps> = ({ size = 18, color = '#FFB300' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Line x1="9" y1="2.5" x2="15" y2="2.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Circle cx="12" cy="13.5" r="8" stroke={color} strokeWidth={2} />
    <Polyline
      points="12 9 12 13.5 15 15.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const StandbyIcon: React.FC<IconProps> = ({ size = 20, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M17.5 6.8A7.5 7.5 0 1 1 6.5 6.8"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
    />
    <Line x1="12" y1="3.5" x2="12" y2="11.5" stroke={color} strokeWidth={2.1} strokeLinecap="round" />
  </Svg>
);

export const PowerIcon: React.FC<IconProps> = ({ size = 22, color = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M18.36 6.64A9 9 0 1 1 5.64 6.64"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
    />
    <Line x1="12" y1="2.5" x2="12" y2="11.5" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);

export const ThermometerIcon: React.FC<IconProps> = ({ size = 18, color = '#00D8FF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="17.5" r="1.7" fill={color} />
  </Svg>
);

export const SignalBarsIcon: React.FC<{ bars: 0 | 1 | 2 | 3 | 4; color: string; size?: number }> = ({
  bars,
  color,
  size = 15,
}) => (
  <Svg width={size} height={size} viewBox="0 0 20 16" fill="none">
    <Rect x="1" y="11" width="3" height="4" rx="1" fill={bars >= 1 ? color : '#27344B'} />
    <Rect x="6" y="8" width="3" height="7" rx="1" fill={bars >= 2 ? color : '#27344B'} />
    <Rect x="11" y="5" width="3" height="10" rx="1" fill={bars >= 3 ? color : '#27344B'} />
    <Rect x="16" y="1.5" width="3" height="13.5" rx="1" fill={bars >= 4 ? color : '#27344B'} />
  </Svg>
);

export const RefreshIcon: React.FC<IconProps> = ({ size = 19, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Polyline
      points="20 3.5 20 8.5 15 8.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 19, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth={2} />
    <Path
      d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const GaugeNavIcon: React.FC<IconProps> = ({ size = 20, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.93 19.07A10 10 0 1 1 19.07 19.07"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Line x1="12" y1="12" x2="16.2" y2="8.2" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Circle cx="12" cy="12" r="1.8" fill={color} />
  </Svg>
);

export const ChartNavIcon: React.FC<IconProps> = ({ size = 20, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="3 17 8.5 11.5 13 15 21 7"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="3" y1="20" x2="21" y2="20" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

export const ChipNavIcon: React.FC<IconProps> = ({ size = 20, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="6" y="6" width="12" height="12" rx="2.5" stroke={color} strokeWidth={2} />
    <Rect x="9.5" y="9.5" width="5" height="5" rx="1" fill={color} />
    <Line x1="9" y1="3" x2="9" y2="6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="15" y1="3" x2="15" y2="6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="9" y1="18" x2="9" y2="21" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="15" y1="18" x2="15" y2="21" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="3" y1="9" x2="6" y2="9" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="3" y1="15" x2="6" y2="15" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="18" y1="9" x2="21" y2="9" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Line x1="18" y1="15" x2="21" y2="15" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 15, color = '#8C9BB5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polyline points="3 6 5 6 21 6" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Path
      d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6h12Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
  </Svg>
);
