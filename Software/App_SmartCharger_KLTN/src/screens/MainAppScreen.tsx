import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppSettings,
  COLORS,
  ChargeSpeedMode,
  ChargerEventLog,
  ChargerPhaseCategory,
  ChargerTelemetry,
  DEFAULT_SETTINGS,
  DEMO_SCENARIOS,
  TabId,
  TelemetrySample,
  classifyChargerStatus,
  getSignalQuality,
} from '../types/charger';
import {
  fetchBlynkTelemetry,
  setBlynkChargeMode,
  setBlynkChargeSwitch,
  setBlynkChargeTimer,
} from '../services/blynkApi';
import {
  ChartNavIcon,
  ChipNavIcon,
  GaugeNavIcon,
  PowerIcon,
  RefreshIcon,
  SettingsIcon,
  SignalBarsIcon,
} from '../components/Icons';
import { StatusBanner } from '../components/StatusBanner';
import { BatteryHeroCard } from '../components/BatteryHeroCard';
import { PowerRingCard } from '../components/PowerRingCard';
import { ChargeSpeedCard } from '../components/ChargeSpeedCard';
import { TempMonitorCard } from '../components/TempMonitorCard';
import { LiveMetricsCard } from '../components/LiveMetricsCard';
import { ChargeTimerCard } from '../components/ChargeTimerCard';
import { LiveChartCard } from '../components/LiveChartCard';
import { EventLogCard } from '../components/EventLogCard';
import { SystemSpecsTab } from '../components/SystemSpecsTab';
import { SettingsModal } from '../components/SettingsModal';

const SETTINGS_KEY = '@pt_smart_charge_settings_v2';
const LOGS_KEY = '@pt_smart_charge_logs_v2';
const MAX_SAMPLES = 40;
const MAX_LOGS = 30;

function formatNow(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const MainAppScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('monitor');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [telemetry, setTelemetry] = useState<ChargerTelemetry>({
    voltageV: 0,
    currentA: 0,
    powerW: 0,
    switchOn: false,
    tempC: 0,
    rawStatusText: '',
    batteryPct: 0,
    chargeMode: 'standard',
    timerRemainingSec: 0,
    simCsq: 99,
    isHardwareOnline: false,
    lastUpdatedTime: '--:--:--',
  });

  const [samples, setSamples] = useState<TelemetrySample[]>([]);
  const [logs, setLogs] = useState<ChargerEventLog[]>([]);

  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoIndex, setDemoIndex] = useState(1);
  const [isToggling, setIsToggling] = useState(false);
  const [isModeBusy, setIsModeBusy] = useState(false);
  const [isTimerBusy, setIsTimerBusy] = useState(false);
  const [isStartingCharge, setIsStartingCharge] = useState(false);
  const [isTimerFinishing, setIsTimerFinishing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const lastHeadlineRef = useRef<string>('');
  const lastCategoryRef = useRef<ChargerPhaseCategory>('IDLE');
  // Moc dong bo hen gio tu ESP32 theo bo loc tre nho nhat (kieu NTP):
  // - Khong bao gio bi do khi 1 goi NB-IoT den cham
  // - Dong bo thoi diem bat dau dem ngay khi bam BAT SAC de khop sat man hinh OLED
  const cloudTimerAnchorRef = useRef<{
    lastCloudSec: number;
    estimatedEndMs: number;
    lastFreshRxMs: number;
    lateStreak: number;
    minLateEndMs: number;
  } | null>(null);
  const timerCmdGraceRef = useRef<{ expectedSec: number; untilMs: number } | null>(
    null
  );
  const startGraceUntilMsRef = useRef<number>(0);
  const lastPollFinishMsRef = useRef<number>(0);
  const fastPollUntilMsRef = useRef<number>(0);
  const isFastPollRef = useRef<boolean>(false);
  const finishPollTriggeredRef = useRef<boolean>(false);

  // Load saved settings & event logs
  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(SETTINGS_KEY),
      AsyncStorage.getItem(LOGS_KEY),
    ])
      .then(([rawSettings, rawLogs]) => {
        if (!active) return;
        if (rawSettings) {
          const parsed = JSON.parse(rawSettings) as Partial<AppSettings>;
          setSettings({
            blynkToken: parsed.blynkToken || DEFAULT_SETTINGS.blynkToken,
            blynkServer: parsed.blynkServer || DEFAULT_SETTINGS.blynkServer,
            pollIntervalSec:
              typeof parsed.pollIntervalSec === 'number'
                ? Math.max(2, Math.min(10, parsed.pollIntervalSec))
                : DEFAULT_SETTINGS.pollIntervalSec,
          });
        }
        if (rawLogs) {
          const parsedLogs = JSON.parse(rawLogs) as ChargerEventLog[];
          if (Array.isArray(parsedLogs)) setLogs(parsedLogs.slice(0, MAX_LOGS));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSettingsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const appendSample = useCallback((v: number, i: number, p: number, t: number) => {
    const sample: TelemetrySample = {
      time: formatNow(),
      voltageV: v,
      currentA: i,
      powerW: p,
      tempC: t,
    };
    setSamples((prev) => {
      const next = [...prev, sample];
      return next.length > MAX_SAMPLES ? next.slice(next.length - MAX_SAMPLES) : next;
    });
  }, []);

  const pullLiveData = useCallback(
    async (silent = true) => {
      if (!silent) setIsRefreshing(true);
      try {
        const data = await fetchBlynkTelemetry(
          settings.blynkServer,
          settings.blynkToken
        );
        const nowMs = Date.now();
        const nowStr = formatNow();
        const nextStatus = classifyChargerStatus(
          data.rawStatusText,
          data.switchOn,
          data.voltageV,
          data.currentA,
          data.tempC,
          data.chargeMode
        );
        const isNextActivelyCharging =
          data.isHardwareOnline &&
          data.switchOn &&
          (nextStatus.category === 'CHARGING_CC' ||
            nextStatus.category === 'CHARGING_CV');

        // Bu tre truyen toi thieu 1 chieu SIM7022 NB-IoT + Blynk Cloud (~0.8s)
        const MIN_ONEWAY_UPLINK_MS = 800;
        const pollSpanMs =
          lastPollFinishMsRef.current > 0
            ? Math.min(nowMs - lastPollFinishMsRef.current, 2000)
            : 1000;
        lastPollFinishMsRef.current = nowMs;

        const inStartGrace =
          !isNextActivelyCharging &&
          data.isHardwareOnline &&
          data.switchOn &&
          nowMs < startGraceUntilMsRef.current;

        if (
          startGraceUntilMsRef.current > 0 &&
          (isNextActivelyCharging ||
            !data.isHardwareOnline ||
            !data.switchOn ||
            nowMs >= startGraceUntilMsRef.current)
        ) {
          startGraceUntilMsRef.current = 0;
          setIsStartingCharge(false);
        }

        isFastPollRef.current =
          ((isNextActivelyCharging || inStartGrace) &&
            data.timerRemainingSec > 0) ||
          nowMs < fastPollUntilMsRef.current;

        const graceNow = timerCmdGraceRef.current;
        const inGraceWindow = Boolean(graceNow && nowMs < graceNow.untilMs);
        if (
          !inGraceWindow &&
          !inStartGrace &&
          finishPollTriggeredRef.current &&
          (!isNextActivelyCharging ||
            data.timerRemainingSec <= 0 ||
            data.timerRemainingSec > 4)
        ) {
          finishPollTriggeredRef.current = false;
          setIsTimerFinishing(false);
        }

        setTelemetry((prev) => {
          let resolvedTimerSec = data.timerRemainingSec;
          const grace = timerCmdGraceRef.current;

          if (inStartGrace) {
            // Dang cho ESP32 phan hoi "Dang sac" (~1-2s sau khi bam BAT SAC):
            // giu nguyen bo dem da canh dong bo voi OLED, khong reset/do
            resolvedTimerSec = prev.timerRemainingSec;
          } else if (grace && nowMs < grace.untilMs) {
            const confirmed =
              grace.expectedSec === 0
                ? data.timerRemainingSec === 0
                : data.timerRemainingSec > 0 &&
                  Math.abs(data.timerRemainingSec - grace.expectedSec) <= 8;

            if (confirmed) {
              timerCmdGraceRef.current = null;
              if (isNextActivelyCharging && data.timerRemainingSec > 0) {
                const existing = cloudTimerAnchorRef.current;
                if (existing && existing.lastCloudSec === data.timerRemainingSec) {
                  // Giu nguyen moc vua dat khi Blynk tra lai gia tri chinh App vua ghi
                  resolvedTimerSec = Math.min(
                    prev.timerRemainingSec > 0
                      ? prev.timerRemainingSec
                      : data.timerRemainingSec,
                    Math.max(
                      1,
                      Math.ceil((existing.estimatedEndMs - nowMs) / 1000)
                    )
                  );
                } else {
                  const rawEndMs =
                    nowMs -
                    pollSpanMs / 2 -
                    MIN_ONEWAY_UPLINK_MS +
                    data.timerRemainingSec * 1000;
                  cloudTimerAnchorRef.current = {
                    lastCloudSec: data.timerRemainingSec,
                    estimatedEndMs: Math.round(rawEndMs),
                    lastFreshRxMs: nowMs,
                    lateStreak: 0,
                    minLateEndMs: Infinity,
                  };
                  resolvedTimerSec = Math.max(
                    1,
                    Math.ceil((rawEndMs - nowMs) / 1000)
                  );
                }
              } else {
                cloudTimerAnchorRef.current = null;
                resolvedTimerSec = data.timerRemainingSec;
              }
            } else {
              // Cho ESP32 nhan lenh V8 qua NB-IoT, giu gia tri vua chon
              resolvedTimerSec = prev.timerRemainingSec;
            }
          } else {
            if (grace && nowMs >= grace.untilMs) {
              timerCmdGraceRef.current = null;
            }

            if (!isNextActivelyCharging || data.timerRemainingSec <= 0) {
              // Khong sac / OFFLINE / da het gio -> lay chinh xac 100% gia tri tu mach
              cloudTimerAnchorRef.current = null;
              resolvedTimerSec = data.timerRemainingSec;
            } else if (
              finishPollTriggeredRef.current &&
              data.timerRemainingSec <= 4
            ) {
              // Da cham 00:00:00, dang cho goi xac nhan ngat tu ESP32 (~0.8s) -> giu 00:00:00
              resolvedTimerSec = 0;
            } else {
              const anchor = cloudTimerAnchorRef.current;
              if (!anchor || data.timerRemainingSec !== anchor.lastCloudSec) {
                // Co goi tin V8 moi tu ESP32 gui len -> tinh moc ket thuc theo bo loc tre toi thieu (NTP)
                const rawEndMs = Math.round(
                  nowMs -
                    pollSpanMs / 2 -
                    MIN_ONEWAY_UPLINK_MS +
                    data.timerRemainingSec * 1000
                );

                let nextEndMs = rawEndMs;
                let nextLateStreak = 0;
                let nextMinLate = Infinity;

                if (anchor && Math.abs(rawEndMs - anchor.estimatedEndMs) <= 6000) {
                  if (rawEndMs <= anchor.estimatedEndMs) {
                    // Goi tin den nhanh hon -> sat moc OLED that hon -> keo xuong ngay
                    nextEndMs = rawEndMs;
                  } else {
                    // Goi tin den cham hon do jitter NB-IoT -> KHONG day lui moc gay do dong ho!
                    // Chi dieu chinh nhe neu 3 goi lien tiep deu cho thay App nhanh hon OLED > 0.7s
                    nextEndMs = anchor.estimatedEndMs;
                    if (rawEndMs - anchor.estimatedEndMs > 700) {
                      nextLateStreak = anchor.lateStreak + 1;
                      nextMinLate = Math.min(anchor.minLateEndMs, rawEndMs);
                      if (nextLateStreak >= 3) {
                        const nudge = Math.min(
                          500,
                          nextMinLate - anchor.estimatedEndMs
                        );
                        nextEndMs = anchor.estimatedEndMs + Math.max(0, nudge);
                        nextLateStreak = 0;
                        nextMinLate = Infinity;
                      }
                    }
                  }
                }

                cloudTimerAnchorRef.current = {
                  lastCloudSec: data.timerRemainingSec,
                  estimatedEndMs: nextEndMs,
                  lastFreshRxMs: nowMs,
                  lateStreak: nextLateStreak,
                  minLateEndMs: nextMinLate,
                };

                const compensatedSec = Math.max(
                  1,
                  Math.ceil((nextEndMs - nowMs) / 1000)
                );

                // Neu dang dem nguoc binh thuong thi khong nhay nguoc len;
                // chi cho tang neu dat hen gio moi tu ben ngoai (> +5s)
                if (
                  prev.timerRemainingSec > 0 &&
                  compensatedSec > prev.timerRemainingSec &&
                  compensatedSec - prev.timerRemainingSec <= 5
                ) {
                  resolvedTimerSec = prev.timerRemainingSec;
                } else {
                  resolvedTimerSec = compensatedSec;
                }
              } else {
                // Blynk tra ve gia tri cu giua 2 nhip MQTT cua ESP32 -> giu nguyen & lam moi trang thai song
                resolvedTimerSec = prev.timerRemainingSec;
              }
            }
          }

          return {
            ...data,
            timerRemainingSec: resolvedTimerSec,
            lastUpdatedTime: nowStr,
          };
        });
        appendSample(data.voltageV, data.currentA, data.powerW, data.tempC);
        setErrorMsg(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi kết nối mạng';
        setErrorMsg(`Không thể kết nối Blynk.Cloud (${msg})`);
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [settings.blynkServer, settings.blynkToken, appendSample]
  );

  // Real-time polling loop
  useEffect(() => {
    if (!settingsLoaded || isDemoMode) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (cancelled) return;
      await pullLiveData(true);
      if (!cancelled) {
        // Khi dang dem hen gio (hoac vua bam lenh), poll nhanh 1s/lan de khop sat OLED
        const delayMs = isFastPollRef.current
          ? 1000
          : settings.pollIntervalSec * 1000;
        timer = setTimeout(tick, delayMs);
      }
    };

    tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [settingsLoaded, isDemoMode, settings.pollIntervalSec, pullLiveData]);

  const applyDemoScenario = useCallback(
    (index: number) => {
      const safeIdx = Math.max(0, Math.min(DEMO_SCENARIOS.length - 1, index));
      const sc = DEMO_SCENARIOS[safeIdx];
      setDemoIndex(safeIdx);
      setTelemetry({
        voltageV: sc.voltageV,
        currentA: sc.currentA,
        powerW: sc.powerW,
        switchOn: sc.switchOn,
        tempC: sc.tempC,
        rawStatusText: sc.rawStatusText,
        batteryPct: sc.batteryPct,
        chargeMode: sc.chargeMode,
        timerRemainingSec: sc.timerRemainingSec,
        simCsq: sc.simCsq,
        isHardwareOnline: sc.isHardwareOnline,
        lastUpdatedTime: `${formatNow()} (Mô phỏng)`,
      });
      appendSample(sc.voltageV, sc.currentA, sc.powerW, sc.tempC);
      setErrorMsg(null);
    },
    [appendSample]
  );

  const handleToggleDemo = (enabled: boolean) => {
    cloudTimerAnchorRef.current = null;
    timerCmdGraceRef.current = null;
    startGraceUntilMsRef.current = 0;
    finishPollTriggeredRef.current = false;
    setIsStartingCharge(false);
    setIsTimerFinishing(false);
    setIsDemoMode(enabled);
    if (enabled) {
      applyDemoScenario(1);
    } else {
      setErrorMsg(null);
    }
  };

  const status = useMemo(
    () =>
      classifyChargerStatus(
        telemetry.rawStatusText,
        telemetry.switchOn,
        telemetry.voltageV,
        telemetry.currentA,
        telemetry.tempC,
        telemetry.chargeMode
      ),
    [
      telemetry.rawStatusText,
      telemetry.switchOn,
      telemetry.voltageV,
      telemetry.currentA,
      telemetry.tempC,
      telemetry.chargeMode,
    ]
  );

  // Chi dem nguoc tren App khi mach THUC SU ONLINE va dang o pha sac (CC/CV)
  // (hoac vua bam BAT SAC thanh cong trong cua so dong bo dau tien voi OLED)
  const isActivelyCharging =
    telemetry.isHardwareOnline &&
    telemetry.switchOn &&
    (status.category === 'CHARGING_CC' || status.category === 'CHARGING_CV');
  const isTimerCounting =
    isActivelyCharging ||
    (isStartingCharge && telemetry.isHardwareOnline && telemetry.switchOn);

  // Hien thi dem nguoc tung giay sat OLED (cap nhat moi 200ms theo moc ket thuc estimatedEndMs)
  // Chi tam dung neu mat goi tin V8 > 15s (tranh bi do khi NB-IoT chao dao song yeu)
  useEffect(() => {
    if (!isTimerCounting || telemetry.timerRemainingSec <= 0) return;

    if (isDemoMode) {
      const interval = setInterval(() => {
        setTelemetry((prev) => {
          if (!prev.isHardwareOnline || !prev.switchOn || prev.timerRemainingSec <= 0) {
            return prev;
          }
          return { ...prev, timerRemainingSec: prev.timerRemainingSec - 1 };
        });
      }, 1000);
      return () => clearInterval(interval);
    }

    const maxStaleMs = 15000;
    const interval = setInterval(() => {
      const anchor = cloudTimerAnchorRef.current;
      if (!anchor) return;
      const nowMs = Date.now();
      if (nowMs - anchor.lastFreshRxMs > maxStaleMs) return;

      const rawRemaining = Math.ceil((anchor.estimatedEndMs - nowMs) / 1000);

      if (rawRemaining <= 0) {
        if (!finishPollTriggeredRef.current) {
          finishPollTriggeredRef.current = true;
          fastPollUntilMsRef.current = nowMs + 4000;
          isFastPollRef.current = true;
          setIsTimerFinishing(true);
          setTimeout(() => pullLiveData(true), 350);
          setTimeout(() => pullLiveData(true), 950);
        }
        setTelemetry((prev) =>
          prev.timerRemainingSec === 0
            ? prev
            : { ...prev, timerRemainingSec: 0 }
        );
        return;
      }

      setTelemetry((prev) => {
        if (!prev.isHardwareOnline || !prev.switchOn || prev.timerRemainingSec <= 0) {
          return prev;
        }
        if (rawRemaining < prev.timerRemainingSec) {
          return { ...prev, timerRemainingSec: rawRemaining };
        }
        return prev;
      });
    }, 200);

    return () => clearInterval(interval);
  }, [
    isTimerCounting,
    isDemoMode,
    telemetry.timerRemainingSec > 0,
    pullLiveData,
  ]);

  const signalQuality = useMemo(
    () => getSignalQuality(telemetry.isHardwareOnline, telemetry.simCsq),
    [telemetry.isHardwareOnline, telemetry.simCsq]
  );

  // Auto-log state transitions & vibrate on fault
  useEffect(() => {
    if (telemetry.lastUpdatedTime === '--:--:--') return;

    const sig = `${status.headline}|${status.reasonDetail}`;
    if (sig !== lastHeadlineRef.current) {
      if (
        status.category === 'STOPPED_FAULT' &&
        lastCategoryRef.current !== 'STOPPED_FAULT'
      ) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {}
        );
      }

      const entry: ChargerEventLog = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: formatNow(),
        category: status.category,
        title: status.headline,
        detail: status.reasonDetail,
        snapshot: `V: ${telemetry.voltageV.toFixed(2)}V  •  I: ${telemetry.currentA.toFixed(2)}A  •  T: ${telemetry.tempC.toFixed(1)}°C  •  Pin: ${telemetry.batteryPct}%`,
      };

      setLogs((prev) => {
        const next = [entry, ...prev].slice(0, MAX_LOGS);
        AsyncStorage.setItem(LOGS_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });

      lastHeadlineRef.current = sig;
      lastCategoryRef.current = status.category;
    }
  }, [
    status,
    telemetry.lastUpdatedTime,
    telemetry.voltageV,
    telemetry.currentA,
    telemetry.tempC,
    telemetry.batteryPct,
  ]);

  const handleToggleCharging = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    if (isDemoMode) {
      if (telemetry.switchOn) {
        applyDemoScenario(0);
      } else {
        applyDemoScenario(telemetry.chargeMode === 'fast' ? 2 : 1);
      }
      return;
    }

    if (isToggling) return;
    const targetOn = !telemetry.switchOn;

    // Chan lenh BAT sac khi mach dang OFFLINE (chua ket noi duoc voi ESP32)
    if (targetOn && !telemetry.isHardwareOnline) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      setErrorMsg(
        'Mạch đang OFFLINE — Chưa kết nối được với thiết bị, không thể bật sạc!'
      );
      return;
    }

    setIsToggling(true);
    setErrorMsg(null);

    try {
      await setBlynkChargeSwitch(
        settings.blynkServer,
        settings.blynkToken,
        targetOn
      );
      const nowMs = Date.now();
      fastPollUntilMsRef.current = nowMs + 5000;
      isFastPollRef.current = true;
      finishPollTriggeredRef.current = false;
      setIsTimerFinishing(false);

      if (targetOn && telemetry.timerRemainingSec > 0) {
        // Canh bat dau dem ngay tai ~0.8s sau khi gui lenh (dung thoi diem ESP32 nhan lenh & OLED bat dau dem)
        startGraceUntilMsRef.current = nowMs + 4500;
        setIsStartingCharge(true);
        cloudTimerAnchorRef.current = {
          lastCloudSec: telemetry.timerRemainingSec,
          estimatedEndMs: nowMs + 800 + telemetry.timerRemainingSec * 1000,
          lastFreshRxMs: nowMs,
          lateStreak: 0,
          minLateEndMs: Infinity,
        };
      } else {
        startGraceUntilMsRef.current = 0;
        setIsStartingCharge(false);
        cloudTimerAnchorRef.current = null;
      }

      setTelemetry((prev) => ({ ...prev, switchOn: targetOn }));
      setTimeout(() => {
        pullLiveData(true);
      }, 700);
      setTimeout(() => {
        pullLiveData(true);
      }, 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối mạng';
      setErrorMsg(`Gửi lệnh thất bại: ${msg}`);
    } finally {
      setIsToggling(false);
    }
  };

  const handleSelectChargeMode = async (mode: ChargeSpeedMode) => {
    Haptics.selectionAsync().catch(() => {});
    if (isDemoMode) {
      if (telemetry.switchOn) {
        applyDemoScenario(mode === 'fast' ? 2 : 1);
      } else {
        setTelemetry((prev) => ({ ...prev, chargeMode: mode }));
      }
      return;
    }
    if (isModeBusy || telemetry.chargeMode === mode) return;
    setIsModeBusy(true);
    setErrorMsg(null);
    try {
      await setBlynkChargeMode(settings.blynkServer, settings.blynkToken, mode);
      setTelemetry((prev) => ({ ...prev, chargeMode: mode }));
      setTimeout(() => pullLiveData(true), 600);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối mạng';
      setErrorMsg(`Đổi tốc độ sạc thất bại: ${msg}`);
    } finally {
      setIsModeBusy(false);
    }
  };

  const handleSetTimerSeconds = async (seconds: number) => {
    Haptics.selectionAsync().catch(() => {});
    if (isDemoMode) {
      setTelemetry((prev) => ({ ...prev, timerRemainingSec: seconds }));
      return;
    }
    if (isTimerBusy) return;

    if (seconds > 0 && !telemetry.isHardwareOnline) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      setErrorMsg(
        'Mạch đang OFFLINE — Chưa kết nối được với ESP32, không thể đặt hẹn giờ!'
      );
      return;
    }

    setIsTimerBusy(true);
    setErrorMsg(null);
    try {
      await setBlynkChargeTimer(
        settings.blynkServer,
        settings.blynkToken,
        seconds
      );
      const nowMs = Date.now();
      finishPollTriggeredRef.current = false;
      setIsTimerFinishing(false);
      timerCmdGraceRef.current = {
        expectedSec: seconds,
        untilMs: nowMs + 7000,
      };
      cloudTimerAnchorRef.current =
        isTimerCounting && seconds > 0
          ? {
              lastCloudSec: seconds,
              estimatedEndMs: nowMs + seconds * 1000 + 800,
              lastFreshRxMs: nowMs,
              lateStreak: 0,
              minLateEndMs: Infinity,
            }
          : null;
      setTelemetry((prev) => ({ ...prev, timerRemainingSec: seconds }));
      setTimeout(() => pullLiveData(true), 1200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối mạng';
      setErrorMsg(`Đặt hẹn giờ thất bại: ${msg}`);
    } finally {
      setIsTimerBusy(false);
    }
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const handleClearLogs = () => {
    setLogs([]);
    AsyncStorage.removeItem(LOGS_KEY).catch(() => {});
  };

  const phasePillText = useMemo(() => {
    switch (status.category) {
      case 'CHARGING_CC':
        return telemetry.chargeMode === 'fast' ? 'PHA CC • 2,50 A' : 'PHA CC • 1,50 A';
      case 'CHARGING_CV':
        return 'PHA CV • 14,30 V';
      case 'STOPPED_FULL':
        return 'ĐẦY 100%';
      case 'STOPPED_TIMER':
        return 'HẾT GIỜ HẸN';
      case 'STOPPED_FAULT':
        return 'NGẮT BẢO VỆ';
      case 'TEMP_LOCKED':
        return 'KHÓA QUÁ NHIỆT';
      case 'STOPPED_USER':
        return 'ĐÃ DỪNG';
      case 'IDLE':
      default:
        return 'CHỜ LỆNH';
    }
  }, [status.category, telemetry.chargeMode]);

  const isTempLocked =
    status.category === 'TEMP_LOCKED' ||
    (status.category === 'STOPPED_FAULT' && telemetry.tempC >= 50.0);

  // Nút bật/tắt 2 màu rõ ràng: Xanh lá (BẬT SẠC) / Đỏ (TẮT SẠC)
  const buttonBg = isTempLocked
    ? '#5A1622'
    : telemetry.switchOn
    ? COLORS.redBtn
    : COLORS.greenBtn;
  const buttonBorder = isTempLocked
    ? COLORS.crimson
    : telemetry.switchOn
    ? '#FF6F60'
    : '#5EFC82';
  const buttonTextColor = isTempLocked
    ? '#FFC4CE'
    : telemetry.switchOn
    ? '#FFFFFF'
    : '#021A0B';
  const buttonLabel = isToggling
    ? 'ĐANG GỬI LỆNH...'
    : isTempLocked
    ? 'ĐANG KHÓA QUÁ NHIỆT (CHỜ ≤ 45°C)'
    : telemetry.switchOn
    ? 'TẮT SẠC'
    : 'BẬT SẠC';

  const onlineDotColor = telemetry.isHardwareOnline ? COLORS.emerald : '#6B7994';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Fixed Top Header: PT Smart Charge + ONLINE/OFFLINE + Signal Quality */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.appTitle} numberOfLines={1}>
            PT Smart Charge
          </Text>
          <View style={styles.statusMetaRow}>
            <View style={styles.onlineBadge}>
              <View
                style={[styles.onlineDot, { backgroundColor: onlineDotColor }]}
              />
              <Text
                style={[
                  styles.onlineText,
                  {
                    color: telemetry.isHardwareOnline
                      ? onlineDotColor
                      : COLORS.textSecondary,
                  },
                ]}
              >
                {telemetry.isHardwareOnline ? 'ONLINE' : 'OFFLINE'}
              </Text>
            </View>

            <Text style={styles.metaDivider}>|</Text>

            <View style={styles.signalBadge}>
              <SignalBarsIcon
                bars={signalQuality.bars}
                color={signalQuality.color}
                size={14}
              />
              <Text style={[styles.signalText, { color: signalQuality.color }]}>
                Mạng: {signalQuality.label}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={() => {
              if (!isDemoMode) pullLiveData(false);
            }}
            style={styles.iconBtn}
            hitSlop={8}
          >
            <RefreshIcon size={19} color={COLORS.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => setShowSettings(true)}
            style={styles.iconBtn}
            hitSlop={8}
          >
            <SettingsIcon size={19} color={COLORS.textSecondary} />
          </Pressable>
        </View>
      </View>

      {/* Scrollable Tab Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              if (!isDemoMode) pullLiveData(false);
            }}
            tintColor={COLORS.cyanNeon}
          />
        }
      >
        {isDemoMode && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.demoRow}
          >
            {DEMO_SCENARIOS.map((sc, idx) => {
              const selected = idx === demoIndex;
              return (
                <Pressable
                  key={sc.label}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    applyDemoScenario(idx);
                  }}
                  style={[
                    styles.demoChip,
                    selected && {
                      backgroundColor: COLORS.cyanNeon,
                      borderColor: COLORS.cyanNeon,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.demoChipText,
                      { color: selected ? '#031018' : COLORS.textSecondary },
                    ]}
                  >
                    {sc.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {errorMsg && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {activeTab === 'monitor' && (
          <>
            {/* 1. Thông báo trạng thái đang sạc / chưa sạc / đã dừng + lý do */}
            <StatusBanner status={status} />

            {/* 2. Mức pin nổi bật riêng (không gộp chung điện áp / dòng điện) */}
            <BatteryHeroCard
              batteryPct={telemetry.batteryPct}
              isCharging={isActivelyCharging}
              category={status.category}
            />

            {/* 3. Đồng hồ vòng cung Công suất kiểu Anker */}
            <PowerRingCard
              powerW={telemetry.powerW}
              maxPowerW={telemetry.chargeMode === 'fast' ? 45 : 30}
              category={status.category}
              phasePillText={phasePillText}
            />

            {/* 4. Chọn tốc độ sạc (Chuẩn 1,5 A / Nhanh 2,5 A) */}
            <ChargeSpeedCard
              mode={telemetry.chargeMode}
              busy={isModeBusy}
              onSelectMode={handleSelectChargeMode}
            />

            {/* 5. Hai thẻ song song: Nhiệt độ & Điện áp / Dòng nạp */}
            <View style={styles.twoColRow}>
              <TempMonitorCard tempC={telemetry.tempC} />
              <View style={{ width: 12 }} />
              <LiveMetricsCard
                voltageV={telemetry.voltageV}
                currentA={telemetry.currentA}
                chargeMode={telemetry.chargeMode}
              />
            </View>

            {/* 6. Hẹn giờ ngắt sạc & Thời gian sạc còn lại */}
            <ChargeTimerCard
              remainingSec={telemetry.timerRemainingSec}
              isCharging={isTimerCounting}
              isFinishing={isTimerFinishing}
              busy={isTimerBusy}
              onSetTimerSeconds={handleSetTimerSeconds}
            />

            {/* 7. Nút Bật / Tắt sạc 2 màu Xanh lá / Đỏ */}
            <Pressable
              onPress={handleToggleCharging}
              disabled={isToggling}
              style={({ pressed }) => [
                styles.powerBtn,
                {
                  backgroundColor: buttonBg,
                  borderColor: buttonBorder,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              {isToggling ? (
                <ActivityIndicator size="small" color={buttonTextColor} />
              ) : (
                <PowerIcon size={22} color={buttonTextColor} />
              )}
              <Text style={[styles.powerBtnText, { color: buttonTextColor }]}>
                {buttonLabel}
              </Text>
            </Pressable>

            <View style={styles.metaFooter}>
              <Text style={styles.footerText}>PT Smart Charge • V0–V9</Text>
              <Text style={styles.footerText}>
                Cập nhật: {telemetry.lastUpdatedTime}
              </Text>
            </View>
          </>
        )}

        {activeTab === 'analytics' && (
          <>
            <LiveChartCard samples={samples} />
            <EventLogCard logs={logs} onClear={handleClearLogs} />
          </>
        )}

        {activeTab === 'system' && (
          <SystemSpecsTab
            telemetry={telemetry}
            settings={settings}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}
      </ScrollView>

      {/* Bottom 3-Tab Navigation Bar */}
      <View style={styles.bottomNav}>
        <Pressable
          style={styles.navItem}
          onPress={() => setActiveTab('monitor')}
        >
          <GaugeNavIcon
            size={21}
            color={activeTab === 'monitor' ? COLORS.cyanNeon : COLORS.textMuted}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === 'monitor' && styles.navLabelActive,
            ]}
          >
            Giám sát
          </Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => setActiveTab('analytics')}
        >
          <ChartNavIcon
            size={21}
            color={activeTab === 'analytics' ? COLORS.cyanNeon : COLORS.textMuted}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === 'analytics' && styles.navLabelActive,
            ]}
          >
            Biểu đồ & Log
          </Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => setActiveTab('system')}
        >
          <ChipNavIcon
            size={21}
            color={activeTab === 'system' ? COLORS.cyanNeon : COLORS.textMuted}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === 'system' && styles.navLabelActive,
            ]}
          >
            Hệ thống
          </Text>
        </Pressable>
      </View>

      <SettingsModal
        visible={showSettings}
        settings={settings}
        isDemoMode={isDemoMode}
        onToggleDemo={handleToggleDemo}
        onClose={() => setShowSettings(false)}
        onSave={handleSaveSettings}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgBlack,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#101622',
  },
  headerLeft: {
    flex: 1,
    paddingRight: 8,
  },
  appTitle: {
    color: COLORS.textPrimary,
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  statusMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    flexWrap: 'wrap',
    gap: 6,
  },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 5,
  },
  onlineText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metaDivider: {
    color: COLORS.cardBorder,
    fontSize: 11,
  },
  signalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  signalText: {
    fontSize: 11,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardSurface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 18,
    gap: 12,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  demoChip: {
    backgroundColor: COLORS.cardSurfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 50,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  demoChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: `${COLORS.crimson}24`,
    borderWidth: 1,
    borderColor: `${COLORS.crimson}66`,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    color: '#FFB4C2',
    fontSize: 12,
  },
  twoColRow: {
    flexDirection: 'row',
    width: '100%',
  },
  powerBtn: {
    height: 58,
    borderRadius: 18,
    borderWidth: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  powerBtnText: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  metaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  footerText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: COLORS.navSurface,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    paddingTop: 8,
    paddingBottom: 6,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  navLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  navLabelActive: {
    color: COLORS.cyanNeon,
  },
});
