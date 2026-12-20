export type TabId = 'monitor' | 'analytics' | 'system';

export type ChargeSpeedMode = 'standard' | 'fast'; // standard = 0.1C (1.5A), fast = 0.17C (2.5A)

export type ChargerPhaseCategory =
  | 'IDLE'
  | 'CHARGING_CC'
  | 'CHARGING_CV'
  | 'STOPPED_FULL'
  | 'STOPPED_TIMER'
  | 'STOPPED_USER'
  | 'STOPPED_FAULT'
  | 'TEMP_LOCKED';

export interface StatusSummary {
  category: ChargerPhaseCategory;
  headline: string;
  reasonDetail: string;
}

export interface SignalQualityInfo {
  label: 'Không kết nối' | 'Yếu' | 'Trung bình' | 'Tốt' | 'Rất tốt';
  bars: 0 | 1 | 2 | 3 | 4;
  color: string;
}

export interface ChargerTelemetry {
  voltageV: number;          // V0 - Dien Ap (V)
  currentA: number;          // V1 - Dong Dien (A)
  powerW: number;            // V2 - Cong Suat (W)
  switchOn: boolean;         // V3 - Cong Tac Dien (0/1)
  tempC: number;             // V4 - Nhiet Do (°C)
  rawStatusText: string;     // V5 - Trang Thai (String)
  batteryPct: number;        // V6 - Phan Tram Pin (0-100%)
  chargeMode: ChargeSpeedMode; // V7 - Che Do Sac (0=standard, 1=fast)
  timerRemainingSec: number; // V8 - Hen Gio Sac (giay con lai, 0=tat)
  simCsq: number;            // V9 - Tin Hieu SIM (0..31, 99=mat song)
  isHardwareOnline: boolean;
  lastUpdatedTime: string;
}

export interface TelemetrySample {
  time: string;
  voltageV: number;
  currentA: number;
  powerW: number;
  tempC: number;
}

export interface ChargerEventLog {
  id: string;
  time: string;
  category: ChargerPhaseCategory;
  title: string;
  detail: string;
  snapshot: string;
}

export interface AppSettings {
  blynkToken: string;
  blynkServer: string;
  pollIntervalSec: number;
}

export interface DemoScenario {
  label: string;
  voltageV: number;
  currentA: number;
  powerW: number;
  switchOn: boolean;
  tempC: number;
  rawStatusText: string;
  batteryPct: number;
  chargeMode: ChargeSpeedMode;
  timerRemainingSec: number;
  simCsq: number;
  isHardwareOnline: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  blynkToken: '',
  blynkServer: 'blynk.cloud',
  pollIntervalSec: 2,
};

export const COLORS = {
  bgBlack: '#05070B',
  cardSurface: '#0E131D',
  cardSurfaceAlt: '#131A28',
  cardBorder: '#1E293E',
  trackDark: '#1A2436',
  navSurface: '#0A0E16',
  cyanNeon: '#00D8FF',
  blueElectric: '#2979FF',
  emerald: '#00E676',
  greenBtn: '#00C853',
  redBtn: '#E53935',
  amber: '#FFB300',
  crimson: '#FF3B5C',
  textPrimary: '#F3F7FF',
  textSecondary: '#8C9BB5',
  textMuted: '#5D6C86',
} as const;

export function getCategoryColor(category: ChargerPhaseCategory): string {
  switch (category) {
    case 'CHARGING_CC':
      return COLORS.cyanNeon;
    case 'CHARGING_CV':
      return COLORS.blueElectric;
    case 'STOPPED_FULL':
      return COLORS.emerald;
    case 'STOPPED_TIMER':
    case 'STOPPED_USER':
      return COLORS.amber;
    case 'STOPPED_FAULT':
    case 'TEMP_LOCKED':
      return COLORS.crimson;
    case 'IDLE':
    default:
      return '#7D8FA8';
  }
}

export function getSignalQuality(
  isOnline: boolean,
  csq: number
): SignalQualityInfo {
  if (!isOnline || csq === 99 || csq < 0) {
    return { label: 'Không kết nối', bars: 0, color: '#6B7994' };
  }
  if (csq <= 9) {
    return { label: 'Yếu', bars: 1, color: COLORS.crimson };
  }
  if (csq <= 14) {
    return { label: 'Trung bình', bars: 2, color: COLORS.amber };
  }
  if (csq <= 19) {
    return { label: 'Tốt', bars: 3, color: COLORS.cyanNeon };
  }
  return { label: 'Rất tốt', bars: 4, color: COLORS.emerald };
}

export function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function classifyChargerStatus(
  rawStatus: string,
  switchOn: boolean,
  voltageV: number,
  currentA: number,
  tempC: number,
  chargeMode: ChargeSpeedMode
): StatusSummary {
  const trimmed = rawStatus.trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.length > 0) {
    if (lower.includes('quá dòng') || lower.includes('qua dong') || lower.includes('over i')) {
      return {
        category: 'STOPPED_FAULT',
        headline: 'ĐÃ DỪNG — CẢNH BÁO',
        reasonDetail: 'Lý do: Quá dòng vượt ngưỡng bảo vệ • Đã khóa PWM',
      };
    }
    if (lower.includes('quá áp') || lower.includes('qua ap') || lower.includes('over v')) {
      return {
        category: 'STOPPED_FAULT',
        headline: 'ĐÃ DỪNG — CẢNH BÁO',
        reasonDetail: 'Lý do: Quá áp hoặc tuột kẹp bình • Đã tự động ngắt',
      };
    }
    if (lower.includes('khóa quá nhiệt') || lower.includes('khoa qua nhiet')) {
      return {
        category: 'TEMP_LOCKED',
        headline: 'CHƯA SẠC — KHÓA QUÁ NHIỆT',
        reasonDetail: 'Lý do: Nhiệt độ chưa hạ xuống ≤ 45 °C để mở khóa nạp',
      };
    }
    if (lower.includes('quá nhiệt') || lower.includes('qua nhiet') || lower.includes('over t')) {
      return {
        category: 'STOPPED_FAULT',
        headline: 'ĐÃ DỪNG — CẢNH BÁO',
        reasonDetail: 'Lý do: Quá nhiệt vỏ bình (≥ 50 °C) • Khóa tới ≤ 45 °C',
      };
    }
    if (lower.includes('ina219') || lower.includes('lỗi') || lower.includes('loi')) {
      return {
        category: 'STOPPED_FAULT',
        headline: 'ĐÃ DỪNG — LỖI CẢM BIẾN',
        reasonDetail: 'Lý do: Không nhận diện được cảm biến dòng – áp INA219',
      };
    }
    if (lower.includes('hẹn giờ') || lower.includes('hen gio')) {
      return {
        category: 'STOPPED_TIMER',
        headline: 'ĐÃ DỪNG — HẾT GIỜ HẸN',
        reasonDetail: 'Lý do: Đã hoàn tất thời gian hẹn giờ tự động ngắt sạc',
      };
    }
    if (lower.includes('đầy') || lower.includes('day 100') || lower.includes('full')) {
      const detail =
        lower.includes('2,5') || lower.includes('2.5') || lower.includes('cv')
          ? 'Lý do: Đầy 100% — Hết thời gian hấp thụ 2,5 giờ pha CV'
          : 'Lý do: Đầy 100% — Đạt dòng cắt cuối kỳ (≤ 0,28 A)';
      return {
        category: 'STOPPED_FULL',
        headline: 'ĐÃ DỪNG — SẠC ĐẦY 100%',
        reasonDetail: detail,
      };
    }
    if (lower.includes('theo lệnh') || lower.includes('theo lenh')) {
      return {
        category: 'STOPPED_USER',
        headline: 'ĐÃ DỪNG',
        reasonDetail: 'Lý do: Người dùng tắt sạc chủ động',
      };
    }
    if (lower.includes('pha cv') || lower.includes('sac cv')) {
      return {
        category: 'CHARGING_CV',
        headline: 'ĐANG SẠC — PHA CV',
        reasonDetail: 'Ổn áp hấp thụ 14,30 V • Dòng giảm dần về 0,28 A',
      };
    }
    if (
      lower.includes('sạc nhanh') ||
      lower.includes('2,5a') ||
      lower.includes('2.5a') ||
      lower.includes('3,0a') ||
      lower.includes('3.0a')
    ) {
      return {
        category: 'CHARGING_CC',
        headline: 'ĐANG SẠC NHANH — PHA CC',
        reasonDetail: 'Chế độ 0,17C (2,50 A) • Giám sát dòng và nhiệt độ liên tục',
      };
    }
    if (
      lower.includes('pha cc') ||
      lower.includes('sac cc') ||
      lower.includes('đang sạc') ||
      lower.includes('dang sac')
    ) {
      return {
        category: 'CHARGING_CC',
        headline: 'ĐANG SẠC CHUẨN — PHA CC',
        reasonDetail: 'Chế độ 0,1C (1,50 A) • Giám sát bảo vệ liên tục',
      };
    }
    if (lower.includes('chưa sạc') || lower.includes('chua sac') || lower.includes('standby')) {
      return {
        category: 'IDLE',
        headline: 'CHƯA SẠC',
        reasonDetail: 'Trạng thái chờ lệnh bật từ ứng dụng hoặc nút BOOT',
      };
    }

    return {
      category: switchOn ? 'CHARGING_CC' : 'IDLE',
      headline: switchOn ? 'ĐANG SẠC' : 'THÔNG BÁO HỆ THỐNG',
      reasonDetail: trimmed,
    };
  }

  if (tempC >= 50.0) {
    return {
      category: 'STOPPED_FAULT',
      headline: 'ĐÃ DỪNG — CẢNH BÁO',
      reasonDetail: 'Lý do: Nhiệt độ đạt ngưỡng quá nhiệt (≥ 50 °C)',
    };
  }
  if (switchOn && voltageV >= 14.18) {
    return {
      category: 'CHARGING_CV',
      headline: 'ĐANG SẠC — PHA CV',
      reasonDetail: 'Ổn áp hấp thụ 14,30 V • Dòng giảm dần',
    };
  }
  if (switchOn || currentA >= 0.08) {
    const isFast = chargeMode === 'fast';
    return {
      category: 'CHARGING_CC',
      headline: isFast ? 'ĐANG SẠC NHANH — PHA CC' : 'ĐANG SẠC CHUẨN — PHA CC',
      reasonDetail: isFast ? 'Chế độ 0,17C (2,50 A)' : 'Chế độ 0,1C (1,50 A)',
    };
  }
  return {
    category: 'IDLE',
    headline: 'CHƯA SẠC',
    reasonDetail: 'Trạng thái chờ lệnh bật sạc',
  };
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    label: 'Chờ lệnh',
    voltageV: 12.48,
    currentA: 0.0,
    powerW: 0.0,
    switchOn: false,
    tempC: 29.4,
    rawStatusText: 'Chưa sạc (Chờ lệnh)',
    batteryPct: 55,
    chargeMode: 'standard',
    timerRemainingSec: 0,
    simCsq: 18,
    isHardwareOnline: true,
  },
  {
    label: 'Sạc chuẩn 1,5A',
    voltageV: 13.42,
    currentA: 1.5,
    powerW: 20.13,
    switchOn: true,
    tempC: 34.2,
    rawStatusText: 'Đang sạc chuẩn (Pha CC 1,5A)',
    batteryPct: 68,
    chargeMode: 'standard',
    timerRemainingSec: 5385,
    simCsq: 22,
    isHardwareOnline: true,
  },
  {
    label: 'Sạc nhanh 2,5A',
    voltageV: 13.65,
    currentA: 2.5,
    powerW: 34.13,
    switchOn: true,
    tempC: 37.5,
    rawStatusText: 'Đang sạc nhanh (Pha CC 2,5A)',
    batteryPct: 74,
    chargeMode: 'fast',
    timerRemainingSec: 3540,
    simCsq: 16,
    isHardwareOnline: true,
  },
  {
    label: 'Đang sạc CV',
    voltageV: 14.3,
    currentA: 0.8,
    powerW: 11.44,
    switchOn: true,
    tempC: 37.6,
    rawStatusText: 'Đang sạc (Pha CV)',
    batteryPct: 91,
    chargeMode: 'standard',
    timerRemainingSec: 1820,
    simCsq: 12,
    isHardwareOnline: true,
  },
  {
    label: 'Sạc đầy 100%',
    voltageV: 14.28,
    currentA: 0.0,
    powerW: 0.0,
    switchOn: false,
    tempC: 32.1,
    rawStatusText: 'Đã dừng (Đầy 100% - Đạt dòng cắt)',
    batteryPct: 100,
    chargeMode: 'standard',
    timerRemainingSec: 0,
    simCsq: 24,
    isHardwareOnline: true,
  },
  {
    label: 'Hết giờ hẹn',
    voltageV: 13.95,
    currentA: 0.0,
    powerW: 0.0,
    switchOn: false,
    tempC: 33.0,
    rawStatusText: 'Đã dừng (Hết thời gian hẹn giờ)',
    batteryPct: 86,
    chargeMode: 'standard',
    timerRemainingSec: 0,
    simCsq: 19,
    isHardwareOnline: true,
  },
  {
    label: 'Quá nhiệt ≥50°C',
    voltageV: 14.12,
    currentA: 0.0,
    powerW: 0.0,
    switchOn: false,
    tempC: 52.4,
    rawStatusText: 'Đã dừng (Quá nhiệt >= 50°C)',
    batteryPct: 84,
    chargeMode: 'fast',
    timerRemainingSec: 0,
    simCsq: 7,
    isHardwareOnline: true,
  },
  {
    label: 'Quá dòng',
    voltageV: 12.1,
    currentA: 0.0,
    powerW: 0.0,
    switchOn: false,
    tempC: 36.5,
    rawStatusText: 'Đã dừng (Quá dòng)',
    batteryPct: 42,
    chargeMode: 'standard',
    timerRemainingSec: 0,
    simCsq: 15,
    isHardwareOnline: true,
  },
];
