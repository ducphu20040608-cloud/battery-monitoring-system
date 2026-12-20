import { ChargeSpeedMode } from '../types/charger';

export interface BlynkDataResponse {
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

function normalizeServer(server: string): string {
  return server
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json, text/plain' },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function findValueCaseInsensitive(
  obj: Record<string, unknown>,
  targetKey: string
): unknown {
  const lower = targetKey.toLowerCase();
  for (const key of Object.keys(obj)) {
    if (key.toLowerCase() === lower) {
      return obj[key];
    }
  }
  return undefined;
}

function parseNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function parseStr(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value === 'null' ? fallback : value;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

export async function fetchBlynkTelemetry(
  server: string,
  token: string
): Promise<BlynkDataResponse> {
  if (!token.trim()) throw new Error('Hãy nhập Auth Token trong Cài đặt.');
  const host = normalizeServer(server);
  const encToken = encodeURIComponent(token.trim());

  const [dataRes, onlineRes] = await Promise.all([
    fetchWithTimeout(`https://${host}/external/api/getAll?token=${encToken}`),
    fetchWithTimeout(
      `https://${host}/external/api/isHardwareConnected?token=${encToken}`
    ).catch(() => null),
  ]);

  if (!dataRes.ok) {
    const errText = await dataRes.text().catch(() => '');
    throw new Error(`HTTP ${dataRes.status}${errText ? `: ${errText.slice(0, 80)}` : ''}`);
  }

  const rawJson = (await dataRes.json()) as Record<string, unknown>;
  let isOnline = false;
  if (onlineRes && onlineRes.ok) {
    const onlineText = (await onlineRes.text()).trim().toLowerCase();
    isOnline = onlineText === 'true';
  }

  const voltageV = parseNum(findValueCaseInsensitive(rawJson, 'v0'), 0);
  const currentA = parseNum(findValueCaseInsensitive(rawJson, 'v1'), 0);
  const powerW = parseNum(findValueCaseInsensitive(rawJson, 'v2'), voltageV * currentA);
  const switchVal = parseNum(findValueCaseInsensitive(rawJson, 'v3'), 0);
  const tempC = parseNum(findValueCaseInsensitive(rawJson, 'v4'), 0);
  const rawStatusText = parseStr(findValueCaseInsensitive(rawJson, 'v5'), '');
  const batteryPct = Math.max(
    0,
    Math.min(100, Math.round(parseNum(findValueCaseInsensitive(rawJson, 'v6'), 0)))
  );
  const modeVal = parseNum(findValueCaseInsensitive(rawJson, 'v7'), 0);
  const timerSec = Math.max(
    0,
    Math.round(parseNum(findValueCaseInsensitive(rawJson, 'v8'), 0))
  );
  const rawCsq = findValueCaseInsensitive(rawJson, 'v9');
  const simCsq =
    rawCsq === undefined ? 99 : Math.round(parseNum(rawCsq, 99));

  return {
    voltageV,
    currentA,
    powerW,
    switchOn: switchVal !== 0,
    tempC,
    rawStatusText,
    batteryPct,
    chargeMode: modeVal !== 0 ? 'fast' : 'standard',
    timerRemainingSec: timerSec,
    simCsq,
    isHardwareOnline: isOnline,
  };
}

async function updateBlynkPin(
  server: string,
  token: string,
  pin: string,
  value: string | number
): Promise<void> {
  if (!token.trim()) throw new Error('Hãy nhập Auth Token trong Cài đặt.');
  const host = normalizeServer(server);
  const encToken = encodeURIComponent(token.trim());
  const encVal = encodeURIComponent(String(value));

  const res = await fetchWithTimeout(
    `https://${host}/external/api/update?token=${encToken}&${pin}=${encVal}`
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${errText ? `: ${errText.slice(0, 80)}` : ''}`);
  }
}

export const setBlynkChargeSwitch = (
  server: string,
  token: string,
  turnOn: boolean
): Promise<void> => updateBlynkPin(server, token, 'v3', turnOn ? 1 : 0);

export const setBlynkChargeMode = (
  server: string,
  token: string,
  mode: ChargeSpeedMode
): Promise<void> => updateBlynkPin(server, token, 'v7', mode === 'fast' ? 1 : 0);

export const setBlynkChargeTimer = (
  server: string,
  token: string,
  seconds: number
): Promise<void> =>
  updateBlynkPin(server, token, 'v8', Math.max(0, Math.min(36000, Math.round(seconds))));
