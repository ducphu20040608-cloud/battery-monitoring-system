/*
 * =================================================================================
 *  PT SMART CHARGE - BO SAC AC QUY THONG MINH 12V 15Ah AGM (ESP32 + SIM7022 NB-IoT)
 * =================================================================================
 *  Phan chia tac vu tren 2 nhan ESP32:
 *    - Core 1 (loop)        : Dieu khien sac Buck CC-CV (50ms), bao ve OCP/OVP/OTP,
 *                             uoc luong % Pin, dem hen gio, OLED SH1106, nut BOOT.
 *    - Core 0 (simMqttTask) : Giao tiep SIM7022 (AT 9600 bps) va dong bo Blynk MQTT.
 *
 *  Danh sach 10 Datastream tren Blynk (V0 - V9):
 *    V0: Dien Ap       | V1: Dong Dien     | V2: Cong Suat   | V3: Cong Tac Dien
 *    V4: Nhiet Do      | V5: Trang Thai    | V6: Phan Tram Pin
 *    V7: Che Do Sac    | V8: Hen Gio Sac   | V9: Tin Hieu SIM
 * =================================================================================
 */

#include <Wire.h>
#include <Adafruit_INA219.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SH110X.h>
#include <OneWire.h>
#include <DallasTemperature.h>

// ================= 1. CAU HINH PHAN CUNG & THONG SO SAC =================

// --- Ket noi Blynk MQTT & NB-IoT ---
#include "secrets.h"
const char* BLYNK_BROKER = "tcp://blynk.cloud:1883";
const char* APN_NAME     = "nbiot";

// --- So do chan GPIO (PCB V2) ---
#define BTN_BOOT_PIN     0    // Nut BOOT (nhan giu 0.4s de BAT/TAT sac)
#define I2C_SDA_PIN      21   // I2C nối INA219 (0x40) va OLED SH1106 (0x3C)
#define I2C_SCL_PIN      22
#define DS18B20_PIN      25   // Cam bien nhiet do 1-Wire
#define PWM_PIN          27   // Xung PWM dieu khien IR2101

#define SIM_RX_PIN       16   // UART2 giao tiep SIM7022
#define SIM_TX_PIN       17
#define SIM_RST_PIN      4    // Chan Reset cung SIM7022 (qua Q6 BC817)
#define SIM_WAKE_PIN     5    // Chan Wakeup SIM7022 (qua Q5 BC817)
#define SIM_STATUS_PIN   13   // Chan doc trang thai SIM7022

// --- Cau hinh PWM Buck 25 kHz ---
#define PWM_FREQ         25000
#define PWM_RES          10     // 10-bit: 0..1023
#define DUTY_MAX         890    // Gioi han ~87% de nap tu bootstrap IR2101
#define DUTY_OFF         0

// --- Cau hinh do luong Shunt R3 (0.007 Ohm) & Bu sut ap diode dau ra ---
const bool  USE_OUTPUT_DIODE  = true;
const float CURRENT_CALIB     = 14.28;  // He so quy doi tu 0.1 Ohm sang 0.007 Ohm
const float DIODE_OFFSET_V    = 0.32;   // Sut ap duong ra: dV = 0.32 + 0.23 * I
const float DIODE_SLOPE_OHM   = 0.23;

// --- Thong so sac binh KENDA KD-12-15 (12V - 15Ah AGM) ---
const float STD_CURRENT_A     = 1.50;   // Sac chuan 0.1C
const float FAST_CURRENT_A    = 2.50;   // Sac nhanh ~0.17C
const float TARGET_VOLTAGE_V  = 14.30;  // Dien ap sac day pha CV
const float FULL_CUTOFF_A     = 0.28;   // Dong cat bao day (~0.02C)
const int   FULL_HOLD_TICKS   = 300;    // 300 x 50ms = 15 giay lien tuc
const unsigned long MAX_CV_MS = 9000000UL; // Toi da 150 phut (2.5h) o pha CV
const float BATT_CAPACITY_AH  = 13.50;  // Dung luong huu dung tham chieu
const float CHARGE_EFFICIENCY = 0.85;   // Hieu suat tich dien AGM (~85%)

// --- Nguong bao ve an toan ---
const float STD_MAX_CURR_A    = 3.20;   // Qua dong (OCP) che do 1.5A
const float FAST_MAX_CURR_A   = 3.80;   // Qua dong (OCP) che do 2.5A
const float STD_MAX_VOLT_V    = 15.50;  // Qua ap Vbus (OVP) che do 1.5A
const float FAST_MAX_VOLT_V   = 15.80;  // Qua ap Vbus (OVP) che do 2.5A
const float MAX_TEMP_C        = 50.0;   // Ngat va khoa sac khi nhiet do >= 50C
const float RECOVER_TEMP_C    = 45.0;   // Mo khoa cho phep sac lai khi <= 45C

// --- Chu ky thoi gian he thong ---
#define CTRL_PERIOD_MS   50UL     // Vong dieu khien CC-CV: 50ms (20Hz)
#define UI_PERIOD_MS     1000UL   // Doc nhiet do & cap nhat OLED: 1000ms (1Hz)
#define BTN_HOLD_MS      400UL    // Thoi gian giu nut BOOT
#define MQTT_RETRY_MS    12000UL  // Chu ky thu ket noi lai SIM7022
#define CSQ_PERIOD_MS    30000UL  // Chu ky cap nhat song CSQ
#define MAX_TIMER_SEC    36000L   // Hen gio toi da 10 gio

// ================= 2. TRANG THAI HE THONG & BIEN TOAN CUC =================

enum ChargerState {
  ST_STANDBY,
  ST_CC,
  ST_CV,
  ST_FULL,
  ST_OVER_CURR,
  ST_OVER_VOLT,
  ST_OVER_TEMP
};

enum StatusCode {
  SC_IDLE = 0,
  SC_CC_STD,
  SC_CC_FAST,
  SC_CV,
  SC_STOP_USER,
  SC_STOP_TIMER,
  SC_STOP_FULL_CURR,
  SC_STOP_FULL_TIME,
  SC_STOP_OVER_I,
  SC_STOP_OVER_V,
  SC_STOP_OVER_T,
  SC_STOP_NO_INA,
  SC_TEMP_LOCKED
};

// Doi tuong phan cung (Core 1)
Adafruit_SH1106G  display(128, 64, &Wire, -1);
Adafruit_INA219   ina219;
OneWire           oneWire(DS18B20_PIN);
DallasTemperature sensors(&oneWire);
TaskHandle_t      simTaskHandle = NULL;

// Trang thai phan cung & van hanh
bool         hasOLED        = false;
bool         hasINA219      = false;
bool         overTempLock   = false;
ChargerState chargerState   = ST_STANDBY;

// Thong so theo che do sac hien tai (1.5A hoac 2.5A)
volatile bool fastChargeMode = false;
float targetCurrentA         = STD_CURRENT_A;
float maxCurrentA            = STD_MAX_CURR_A;
float maxVoltageV            = STD_MAX_VOLT_V;

// Bien do luong & dieu khien (chia se cho Core 0 doc de gui Blynk)
volatile bool  isCharging   = false;
volatile float busVoltage_V = 0.0;
volatile float battVoltage_V= 0.0;
volatile float current_A    = 0.0;
volatile float power_W      = 0.0;
volatile float temp_C       = DEVICE_DISCONNECTED_C;
volatile int   batteryPct   = -1;
volatile int   statusCode   = SC_IDLE;

float         currentAvg_A  = 0.0;  // Dong loc muot EMA
int           currentDuty   = 0;
int           fullTicks     = 0;
unsigned long cvStartMs     = 0;

// Bien uoc luong % Pin (Hybrid OCV + Coulomb)
bool          socInitialized = false;
float         socPct         = -1.0;
float         ocvSum         = 0.0;
int           ocvSamples     = 0;
unsigned long lastCoulombMs  = 0;

// Bien hen gio tat sac
bool               timerEnabled      = false;
volatile long      timerRemainingSec = 0;
unsigned long      timerEndMs        = 0;

// Moc thoi gian lap lich Core 1
unsigned long lastCtrlMs = 0;
unsigned long lastUiMs   = 0;

// Bien giao tiep giua Core 0 (SIM MQTT) va Core 1 (Dieu khien)
// Gia tri -1 nghia la "khong co lenh moi"
volatile bool mqttConnected   = false;
volatile int  csqSignal       = 99;
volatile int  cmdSwitch       = -1;    // -1: Khong, 0: Tat, 1: Bat
volatile bool cmdFromLocal    = false; // true: Tu nut BOOT/Serial, false: Tu Blynk
volatile int  cmdMode         = -1;    // -1: Khong, 0: Chuan 1.5A, 1: Nhanh 2.5A
volatile long cmdTimerSec     = -1;    // -1: Khong, 0: Tat hen gio, >0: So giay
volatile int  syncSwitchState = -1;    // -1: Khong doi nut V3, 0: Ep V3=0, 1: Ep V3=1
volatile bool needQuickSync   = true;  // Yeu cau gui goi dong bo Blynk ngay

// ================= 3. CAC HAM TIEN ICH & HIEN THI =================

const char* statusCodeToText(int code) {
  switch (code) {
    case SC_IDLE:           return "Chưa sạc (Chờ lệnh)";
    case SC_CC_STD:         return "Đang sạc chuẩn (Pha CC 1,5A)";
    case SC_CC_FAST:        return "Đang sạc nhanh (Pha CC 2,5A)";
    case SC_CV:             return "Đang sạc (Pha CV)";
    case SC_STOP_USER:      return "Đã dừng (Theo lệnh)";
    case SC_STOP_TIMER:     return "Đã dừng (Hết thời gian hẹn giờ)";
    case SC_STOP_FULL_CURR: return "Đã dừng (Đầy 100% - Đạt dòng cắt)";
    case SC_STOP_FULL_TIME: return "Đã dừng (Đầy 100% - Hết 2,5h CV)";
    case SC_STOP_OVER_I:    return "Đã dừng (Quá dòng)";
    case SC_STOP_OVER_V:    return "Đã dừng (Quá áp / Tuột kẹp)";
    case SC_STOP_OVER_T:    return "Đã dừng (Quá nhiệt >= 50°C)";
    case SC_STOP_NO_INA:    return "Đã dừng (Lỗi mất INA219)";
    case SC_TEMP_LOCKED:    return "Chưa sạc (Khóa quá nhiệt > 45°C)";
    default:                return "Chưa sạc (Chờ lệnh)";
  }
}

const char* stateToOledText(ChargerState st) {
  switch (st) {
    case ST_STANDBY:   return "STANDBY";
    case ST_CC:        return fastChargeMode ? "CC 2.5A" : "CC 1.5A";
    case ST_CV:        return "SAC CV";
    case ST_FULL:      return "FULL 100%";
    case ST_OVER_CURR: return "!OVER I!";
    case ST_OVER_VOLT: return "!OVER V!";
    case ST_OVER_TEMP: return "!OVER T!";
    default:           return "WAIT";
  }
}

void setStatusCode(int newCode) {
  if (statusCode != newCode) {
    statusCode    = newCode;
    needQuickSync = true;
  }
}

void setPwmDuty(int duty) {
  currentDuty = constrain(duty, DUTY_OFF, DUTY_MAX);
  ledcWrite(PWM_PIN, currentDuty);
}

void updateOLED() {
  if (!hasOLED) return;

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SH110X_WHITE);

  // Hang 1: Trang thai sac & Ket noi SIM
  display.setCursor(0, 0);
  display.print(stateToOledText(chargerState));
  display.setCursor(74, 0);
  display.print(mqttConnected ? "SIM:ON " : "SIM:OF ");
  display.drawLine(0, 10, 127, 10, SH110X_WHITE);

  // Hang 2: Dien ap & Dong dien
  display.setCursor(0, 14);
  display.printf("V: %.2fV", battVoltage_V);
  display.setCursor(66, 14);
  display.printf("I: %.2fA", current_A);

  // Hang 3: Cong suat & Nhiet do
  display.setCursor(0, 26);
  display.printf("P: %.1fW", power_W);
  display.setCursor(66, 26);
  if (temp_C == DEVICE_DISCONNECTED_C) display.print("T: --.-C");
  else                                 display.printf("T: %.1fC", temp_C);

  // Hang 4: % Pin, Hen gio (hoac Duty PWM) & Song CSQ
  display.setCursor(0, 39);
  if (batteryPct < 0) display.print("Pin:--%");
  else                display.printf("Pin:%d%%", batteryPct);

  display.setCursor(50, 39);
  if (timerEnabled && timerRemainingSec > 0) {
    long sec = timerRemainingSec;
    if (sec >= 3600) {
      long h = sec / 3600;
      long m = (sec % 3600) / 60;
      if (h >= 10) display.printf("T:%ldh%02ld",  h, m);
      else         display.printf("T:%ldh%02ldm", h, m);
    } else {
      display.printf("T:%02ld:%02ld", sec / 60, sec % 60);
    }
  } else {
    display.printf("D:%d%%", (currentDuty * 100) / 1023);
  }

  display.setCursor(96, 39);
  if (csqSignal != 99) display.printf("S:%d", csqSignal);
  else                 display.print("S:--");

  // Thanh tien do % Pin
  display.drawRect(0, 52, 128, 11, SH110X_WHITE);
  if (batteryPct > 0) {
    int barW = map(batteryPct, 0, 100, 0, 124);
    display.fillRect(2, 54, barW, 7, SH110X_WHITE);
  }

  display.display();
}

// ================= 4. THUAT TOAN UOC LUONG % PIN (HYBRID SoC) =================

float lerpPct(float v, float v1, float p1, float v2, float p2) {
  return p1 + (v - v1) * (p2 - p1) / (v2 - v1);
}

float ocvToInitialSoc(float vOcv) {
  if (vOcv <= 11.60) return 0.0;
  if (vOcv <= 12.00) return lerpPct(vOcv, 11.60,  0.0, 12.00, 25.0);
  if (vOcv <= 12.30) return lerpPct(vOcv, 12.00, 25.0, 12.30, 50.0);
  if (vOcv <= 12.60) return lerpPct(vOcv, 12.30, 50.0, 12.60, 75.0);
  if (vOcv <= 12.95) return lerpPct(vOcv, 12.60, 75.0, 12.95, 85.0);
  return 85.0;
}

void updateBatterySoC() {
  unsigned long now = millis();
  float dtHours = (now - lastCoulombMs) / 3600000.0;
  lastCoulombMs = now;
  if (dtHours <= 0.0 || dtHours > 0.01) return;

  if (chargerState == ST_FULL) {
    socPct     = 100.0;
    batteryPct = 100;
    return;
  }

  // Khoi tao % Pin ban dau theo dien ap OCV khi moi bat dau sac
  if (!socInitialized) {
    if (battVoltage_V <= 8.0) return;

    float vEst = -1.0;
    if (current_A >= 0.08 && current_A <= 0.30) {
      ocvSum += (battVoltage_V - 0.15 * current_A);
      ocvSamples++;
      if (ocvSamples >= 10) vEst = ocvSum / ocvSamples;
    } else if (current_A > 0.30) {
      vEst = battVoltage_V - 0.40 * current_A;
    }

    if (vEst > 0.0) {
      socPct         = ocvToInitialSoc(vEst);
      batteryPct     = (int)(socPct + 0.5);
      socInitialized = true;
      Serial.printf(">>> [SoC] Dien ap goc=%.2fV -> Pin ban dau=%d%%\n", vEst, batteryPct);
    }
    return;
  }

  // Dem dien luong Coulomb ket hop duong cong giam dong pha CV
  float dPct = ((current_A * dtHours) * CHARGE_EFFICIENCY / BATT_CAPACITY_AH) * 100.0;

  if (chargerState == ST_CC) {
    socPct = min(socPct + dPct, 88.0f);
  } else if (chargerState == ST_CV) {
    float cvSpan = max(targetCurrentA - FULL_CUTOFF_A, 1.22f);
    float cvSoc  = 85.0 + (1.0 - (currentAvg_A - FULL_CUTOFF_A) / cvSpan) * 14.0;
    cvSoc = constrain(cvSoc, 85.0, 99.0);

    float nextSoc = socPct + dPct;
    if (cvSoc > nextSoc) socPct += (cvSoc - socPct) * 0.015;
    else                 socPct = nextSoc;
    socPct = min(socPct, 99.0f);
  }

  int newPct = (int)(socPct + 0.5);
  if (newPct > batteryPct) batteryPct = newPct;
}

// ================= 5. DIEU KHIEN SAC CC-CV & BAO VE (CORE 1) =================

void applyChargeMode(bool isFast) {
  fastChargeMode = isFast;
  targetCurrentA = isFast ? FAST_CURRENT_A : STD_CURRENT_A;
  maxCurrentA    = isFast ? FAST_MAX_CURR_A : STD_MAX_CURR_A;
  maxVoltageV    = isFast ? FAST_MAX_VOLT_V : STD_MAX_VOLT_V;

  if (isCharging && chargerState == ST_CC) {
    setStatusCode(isFast ? SC_CC_FAST : SC_CC_STD);
  } else {
    needQuickSync = true;
  }

  Serial.printf(">>> [CHE DO SAC] %s (Dong %.2fA | OCP %.2fA | OVP %.2fV)\n",
                isFast ? "NHANH 2.5A" : "CHUAN 1.5A",
                targetCurrentA, maxCurrentA, maxVoltageV);
}

void applyTimer(long seconds) {
  if (seconds > 0) {
    timerEnabled      = true;
    timerRemainingSec = seconds;
    timerEndMs        = isCharging ? (millis() + (unsigned long)seconds * 1000UL) : 0;
    Serial.printf(">>> [HEN GIO] Dat hen gio tat sac: %ld giay (%ld phut)\n", seconds, seconds / 60);
  } else {
    timerEnabled      = false;
    timerRemainingSec = 0;
    timerEndMs        = 0;
    Serial.println(">>> [HEN GIO] Da tat hen gio.");
  }
  needQuickSync = true;
}

void stopCharger(ChargerState newState, int blynkCode, const char* reason, bool syncSwitchOff) {
  setPwmDuty(DUTY_OFF);
  isCharging   = false;
  fullTicks    = 0;
  cvStartMs    = 0;
  currentAvg_A = 0.0;
  current_A    = 0.0;
  power_W      = 0.0;
  chargerState = newState;

  if (newState == ST_FULL) {
    socPct     = 100.0;
    batteryPct = 100;
  }

  // Xoa bo hen gio khi da sac day hoac khi vua het thoi gian hen gio
  if (newState == ST_FULL || blynkCode == SC_STOP_TIMER) {
    timerEnabled      = false;
    timerRemainingSec = 0;
    timerEndMs        = 0;
  }

  statusCode = blynkCode;
  if (syncSwitchOff) syncSwitchState = 0;
  needQuickSync = true;

  Serial.printf(">>> [DUNG SAC] %s\n", reason);
  updateOLED();
}

void startCharger(bool syncSwitchOn) {
  if (!hasINA219) {
    stopCharger(ST_STANDBY, SC_STOP_NO_INA, "Khong co INA219 -> Khong cho phep sac!", true);
    return;
  }
  if (overTempLock) {
    int tCode = (temp_C != DEVICE_DISCONNECTED_C && temp_C >= MAX_TEMP_C) ? SC_STOP_OVER_T : SC_TEMP_LOCKED;
    stopCharger(ST_OVER_TEMP, tCode, "Dang khoa qua nhiet -> Cho nguoi <= 45C!", true);
    return;
  }
  if (isCharging) return;

  setPwmDuty(DUTY_OFF);
  fullTicks      = 0;
  currentAvg_A   = 0.0;
  cvStartMs      = 0;
  socInitialized = false;
  socPct         = -1.0;
  batteryPct     = -1;
  ocvSum         = 0.0;
  ocvSamples     = 0;
  lastCoulombMs  = millis();

  if (timerEnabled && timerRemainingSec > 0) {
    timerEndMs = millis() + (unsigned long)timerRemainingSec * 1000UL;
  }

  isCharging   = true;
  chargerState = ST_CC;
  statusCode   = fastChargeMode ? SC_CC_FAST : SC_CC_STD;
  if (syncSwitchOn) syncSwitchState = 1;
  needQuickSync = true;

  Serial.printf(">>> [BAT DAU SAC] Che do %s (%.2fA / %.2fV / Cat %.2fA)\n",
                fastChargeMode ? "NHANH 2.5A" : "CHUAN 1.5A",
                targetCurrentA, TARGET_VOLTAGE_V, FULL_CUTOFF_A);
  updateOLED();
}

void readPowerSensor() {
  if (!hasINA219) return;

  busVoltage_V = ina219.getBusVoltage_V();

  // Khi khong sac (PWM = 0), giu dong va cong suat = 0 de tranh nhieu offset INA219
  if (!isCharging) {
    battVoltage_V = busVoltage_V;
    current_A     = 0.0;
    currentAvg_A  = 0.0;
    power_W       = 0.0;
    return;
  }

  float raw_mA = max(ina219.getCurrent_mA(), 0.0f);
  current_A = (raw_mA * CURRENT_CALIB) / 1000.0;

  // Loc thong thap EMA (alpha = 0.05)
  if (currentAvg_A == 0.0) currentAvg_A = current_A;
  else                     currentAvg_A = 0.95 * currentAvg_A + 0.05 * current_A;

  // Bu sut ap tren diode chong nguoc va day dan
  if (USE_OUTPUT_DIODE && busVoltage_V > 1.0) {
    float vDrop = DIODE_OFFSET_V + DIODE_SLOPE_OHM * current_A;
    battVoltage_V = max(busVoltage_V - vDrop, 0.0f);
  } else {
    battVoltage_V = busVoltage_V;
  }
  power_W = battVoltage_V * current_A;
}

// Vong dieu khien chinh (goi moi 50ms tren Core 1)
void ccCvControlLoop() {
  // 1. Xu ly cac lenh nhan tu Blynk / Nut BOOT / Serial
  if (cmdMode != -1) {
    int m = cmdMode;
    cmdMode = -1;
    applyChargeMode(m == 1);
  }
  if (cmdTimerSec != -1) {
    long sec = cmdTimerSec;
    cmdTimerSec = -1;
    applyTimer(sec);
  }
  if (cmdSwitch != -1) {
    int sw       = cmdSwitch;
    bool isLocal = cmdFromLocal;
    cmdSwitch    = -1;
    cmdFromLocal = false;

    if (sw == 1) startCharger(isLocal);
    else         stopCharger(ST_STANDBY, SC_STOP_USER, "Da dung sac theo lenh dieu khien.", isLocal);
  }

  // 2. Doc dien ap va dong dien tu INA219
  readPowerSensor();
  if (!isCharging) {
    if (currentDuty != DUTY_OFF) setPwmDuty(DUTY_OFF);
    return;
  }

  // 3. Kiem tra dem nguoc hen gio
  if (timerEnabled) {
    long remainMs = (long)(timerEndMs - millis());
    if (remainMs <= 0) {
      stopCharger(ST_STANDBY, SC_STOP_TIMER, "HET THOI GIAN HEN GIO! Tu dong ngat sac.", true);
      return;
    }
    timerRemainingSec = (remainMs + 999L) / 1000L;
  }

  // 4. Bao ve qua dong (OCP) va qua ap (OVP)
  if (current_A > maxCurrentA) {
    stopCharger(ST_OVER_CURR, SC_STOP_OVER_I, "QUA DONG! Khoa MOSFET bao ve mach.", true);
    return;
  }
  if (busVoltage_V > maxVoltageV) {
    stopCharger(ST_OVER_VOLT, SC_STOP_OVER_V, "QUA AP / Tuot kep binh! Tu dong ngat.", true);
    return;
  }

  // 5. Dieu chinh xung PWM theo luat CC-CV
  if (current_A > targetCurrentA + 0.05 || battVoltage_V > TARGET_VOLTAGE_V + 0.04) {
    int stepDown = (current_A > targetCurrentA + 0.35 || battVoltage_V > TARGET_VOLTAGE_V + 0.35) ? 10 : 1;
    setPwmDuty(currentDuty - stepDown);
  } else if (current_A < targetCurrentA - 0.05 && battVoltage_V < TARGET_VOLTAGE_V - 0.04) {
    int stepUp = (current_A < 0.15 && battVoltage_V < TARGET_VOLTAGE_V - 0.50) ? 6 : 1;
    setPwmDuty(currentDuty + stepUp);
  }

  // Cap nhat pha CC / CV
  if (battVoltage_V >= TARGET_VOLTAGE_V - 0.12) {
    chargerState = ST_CV;
    setStatusCode(SC_CV);
    if (cvStartMs == 0) cvStartMs = millis();
  } else {
    chargerState = ST_CC;
    setStatusCode(fastChargeMode ? SC_CC_FAST : SC_CC_STD);
    cvStartMs = 0;
  }

  // 6. Kiem tra 2 dieu kien ngat day binh (theo dong cat 0.28A hoac het 2.5h CV)
  if (battVoltage_V >= (TARGET_VOLTAGE_V - 0.10) && currentAvg_A <= FULL_CUTOFF_A) {
    fullTicks++;
    if (fullTicks >= FULL_HOLD_TICKS) {
      stopCharger(ST_FULL, SC_STOP_FULL_CURR, "AC QUY DA DAY 100% (Dat dong cat)!", true);
      return;
    }
  } else if (fullTicks > 0) {
    fullTicks--;
  }

  if (cvStartMs > 0 && (millis() - cvStartMs >= MAX_CV_MS) && currentAvg_A < 0.45) {
    stopCharger(ST_FULL, SC_STOP_FULL_TIME, "AC QUY DA DAY 100% (Het 2.5h pha CV)!", true);
    return;
  }

  // 7. Cap nhat % Pin
  updateBatterySoC();
}

// Tac vu doc nhiet do, bao ve qua nhiet va cap nhat UI (goi moi 1000ms tren Core 1)
void updateTempAndUI() {
  float t = sensors.getTempCByIndex(0);
  temp_C  = (t > -55.0 && t < 125.0) ? t : DEVICE_DISCONNECTED_C;
  sensors.requestTemperatures();

  // Bao ve qua nhiet (>= 50C khoa, <= 45C mo khoa)
  if (temp_C != DEVICE_DISCONNECTED_C) {
    if (temp_C >= MAX_TEMP_C) {
      if (!overTempLock || isCharging) {
        overTempLock = true;
        stopCharger(ST_OVER_TEMP, SC_STOP_OVER_T, "QUA NHIET DS18B20 (>= 50C)! Khoa sac.", true);
      }
    } else if (overTempLock && temp_C <= RECOVER_TEMP_C) {
      overTempLock = false;
      if (chargerState == ST_OVER_TEMP) {
        chargerState = ST_STANDBY;
        setStatusCode(SC_IDLE);
      }
      Serial.println(">>> [HOI PHUC] Nhiet do <= 45C, cho phep sac lai.");
    }
  }

  String pinStr  = (batteryPct < 0) ? "--%" : (String(batteryPct) + "%");
  String tempStr = (temp_C == DEVICE_DISCONNECTED_C) ? "--.-C" : (String(temp_C, 1) + "C");

  Serial.printf("[%s] V=%.2fV | I=%.3fA | P=%.2fW | T=%s | Pin=%s | Mode=%s | Timer=%lds | CSQ=%d\n",
                stateToOledText(chargerState), battVoltage_V, current_A, power_W,
                tempStr.c_str(), pinStr.c_str(),
                fastChargeMode ? "2.5A" : "1.5A", timerRemainingSec, csqSignal);

  updateOLED();
}

// Quet nut BOOT va doc lenh Serial khong chan (khong dung readStringUntil gay tre 50ms)
void handleLocalControl() {
  static unsigned long btnPressMs = 0;
  static bool btnHandled          = false;
  static String serialBuf         = "";

  // 1. Nut BOOT (giu 400ms de dao trang thai BAT/TAT)
  if (digitalRead(BTN_BOOT_PIN) == LOW) {
    if (btnPressMs == 0) {
      btnPressMs = millis();
    } else if (!btnHandled && (millis() - btnPressMs >= BTN_HOLD_MS)) {
      btnHandled   = true;
      cmdFromLocal = true;
      cmdSwitch    = isCharging ? 0 : 1;
      Serial.println(isCharging ? ">>> [NUT BOOT] Lenh TAT sac tai cho!"
                                : ">>> [NUT BOOT] Lenh BAT sac tai cho!");
    }
  } else {
    btnPressMs = 0;
    btnHandled = false;
  }

  // 2. Doc tung ky tu Serial Monitor (115200)
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == '\n' || c == '\r') {
      serialBuf.trim();
      if (serialBuf.length() > 0) {
        serialBuf.toUpperCase();
        if (serialBuf == "ON" || serialBuf == "1" || serialBuf == "START") {
          if (!isCharging) { cmdFromLocal = true; cmdSwitch = 1; }
        } else if (serialBuf == "OFF" || serialBuf == "0" || serialBuf == "STOP") {
          if (isCharging)  { cmdFromLocal = true; cmdSwitch = 0; }
        } else if (serialBuf == "FAST") {
          cmdMode = 1;
        } else if (serialBuf == "STD" || serialBuf == "NORMAL") {
          cmdMode = 0;
        } else if (serialBuf.startsWith("TIMER ")) {
          long mins   = serialBuf.substring(6).toInt();
          cmdTimerSec = (mins > 0) ? constrain(mins * 60L, 0L, MAX_TIMER_SEC) : 0;
        }
        serialBuf = "";
      }
    } else if (serialBuf.length() < 32) {
      serialBuf += c;
    }
  }
}

// ================= 6. TRUYEN THONG SIM7022 & BLYNK MQTT (CORE 0) =================

String urcBuf = "";

String waitResponse(const char* waitFor, unsigned long timeoutMs = 4000) {
  String resp = "";
  unsigned long start = millis();

  while (millis() - start < timeoutMs) {
    while (Serial2.available()) resp += (char)Serial2.read();
    if (resp.indexOf(waitFor) != -1 || resp.indexOf("ERROR") != -1) {
      vTaskDelay(pdMS_TO_TICKS(15));
      while (Serial2.available()) resp += (char)Serial2.read();
      break;
    }
    vTaskDelay(pdMS_TO_TICKS(5));
  }

  // Giu lai tin nhan downlink (+CMQTTRX...) neu den xen ke luc dang gui lenh AT
  if (resp.indexOf("+CMQTTRX") != -1 || urcBuf.indexOf("+CMQTTRXSTART") != -1) {
    urcBuf += resp + "\n";
  }
  resp.trim();
  return resp;
}

String sendAT(const String& cmd, const char* waitFor = "OK", unsigned long timeoutMs = 2500) {
  while (Serial2.available()) urcBuf += (char)Serial2.read();
  Serial2.print(cmd + "\r\n");
  return waitResponse(waitFor, timeoutMs);
}

void updateSimCsq() {
  String csq = sendAT("AT+CSQ", "OK", 800);
  int idx = csq.indexOf("+CSQ:");
  if (idx != -1) {
    int val = csq.substring(idx + 5).toInt();
    if ((val >= 0 && val <= 31) || val == 99) csqSignal = val;
  }
}

bool resetAndSyncSim7022() {
  Serial.println("[SIM] Reset cung SIM7022 & bat song AT (9600 bps)...");
  digitalWrite(SIM_RST_PIN, HIGH);
  vTaskDelay(pdMS_TO_TICKS(120));
  digitalWrite(SIM_RST_PIN, LOW);

  unsigned long t0 = millis();
  while (millis() - t0 < 1200) {
    while (Serial2.available()) Serial2.read();
    vTaskDelay(pdMS_TO_TICKS(10));
  }

  for (int i = 1; i <= 20; i++) {
    if (sendAT("AT", "OK", 250).indexOf("OK") != -1) {
      Serial.printf("[SIM] SIM7022 phan hoi OK o nhip thu %d!\n", i);
      return true;
    }
  }
  return false;
}

void closeMqttSession() {
  sendAT("AT+CMQTTDISC=0,60", "+CMQTTDISC:", 3000);
  sendAT("AT+CMQTTREL=0",     "OK",          2000);
  sendAT("AT+CMQTTSTOP",      "+CMQTTSTOP:", 4000);
}

bool connectBlynkMQTT() {
  mqttConnected = false;

  bool alive = false;
  for (int i = 0; i < 3; i++) {
    if (sendAT("AT", "OK", 600).indexOf("OK") != -1) { alive = true; break; }
    vTaskDelay(pdMS_TO_TICKS(200));
  }
  if (!alive) alive = resetAndSyncSim7022();
  if (!alive) {
    csqSignal = 99;
    Serial.println("[SIM] LOI: SIM7022 khong phan hoi!");
    return false;
  }

  // Cau hinh IO 3.3V va tat che do ngu PSM/eDRX
  sendAT("AT+QCPMUCFG=0", "OK", 1000);
  sendAT("AT+VIOSET=3",   "OK", 1000);
  sendAT("AT+IPR=9600",   "OK", 1000);
  sendAT("AT+CPSMS=0",    "OK", 1000);
  sendAT("AT+CEDRXS=0",   "OK", 1000);

  // Kiem tra the SIM
  bool simReady = false;
  for (int i = 0; i < 6; i++) {
    if (sendAT("AT+CPIN?", "OK", 1000).indexOf("READY") != -1) { simReady = true; break; }
    vTaskDelay(pdMS_TO_TICKS(500));
  }
  if (!simReady) {
    csqSignal = 99;
    Serial.println("[SIM] LOI: Chua nhan the SIM!");
    return false;
  }

  // Dang ky mang NB-IoT
  bool regOk = false;
  String reg = sendAT("AT+CEREG?", "OK", 1000);
  if (reg.indexOf(",1") != -1 || reg.indexOf(",5") != -1) {
    regOk = true;
    updateSimCsq();
  } else {
    sendAT(String("AT+CGDCONT=1,\"IP\",\"") + APN_NAME + "\"", "OK", 1500);
    sendAT("AT+CFUN=1", "OK", 2000);
    for (int i = 0; i < 20; i++) {
      updateSimCsq();
      reg = sendAT("AT+CEREG?", "OK", 1000);
      if (reg.indexOf(",1") != -1 || reg.indexOf(",5") != -1) { regOk = true; break; }
      vTaskDelay(pdMS_TO_TICKS(2000));
    }
  }
  if (!regOk) {
    Serial.printf("[SIM] Chua vao mang NB-IoT (CSQ=%d)\n", csqSignal);
    return false;
  }

  // Mo phien MQTT va ket noi Blynk Cloud
  closeMqttSession();
  vTaskDelay(pdMS_TO_TICKS(500));

  sendAT("AT+CMQTTSTART", "+CMQTTSTART:", 12000);
  sendAT("AT+CMQTTACCQ=0,\"esp32_charger\",0", "OK", 3000);

  String connCmd = String("AT+CMQTTCONNECT=0,\"") + BLYNK_BROKER
                 + "\",60,1,\"device\",\"" + BLYNK_TOKEN + "\"";
  if (sendAT(connCmd, "+CMQTTCONNECT:", 35000).indexOf("+CMQTTCONNECT: 0,0") == -1) {
    closeMqttSession();
    return false;
  }

  // Dang ky nhan lenh dieu khien tu App Blynk
  String subTopic = "downlink/#";
  if (sendAT("AT+CMQTTSUB=0," + String(subTopic.length()) + ",0", ">", 2000).indexOf(">") != -1) {
    Serial2.print(subTopic);
    waitResponse("+CMQTTSUB:", 5000);
  }

  urcBuf        = "";
  mqttConnected = true;
  needQuickSync = true;
  Serial.printf(">>> [SIM] BLYNK MQTT ONLINE! (CSQ=%d)\n", csqSignal);
  return true;
}

bool mqttPublish(const String& topic, const String& payload) {
  if (!mqttConnected) return false;

  if (sendAT("AT+CMQTTTOPIC=0," + String(topic.length()), ">", 2000).indexOf(">") == -1) return false;
  Serial2.print(topic);
  if (waitResponse("OK", 2000).indexOf("OK") == -1) return false;

  if (sendAT("AT+CMQTTPAYLOAD=0," + String(payload.length()), ">", 2000).indexOf(">") == -1) return false;
  Serial2.print(payload);
  if (waitResponse("OK", 2000).indexOf("OK") == -1) return false;

  String r = sendAT("AT+CMQTTPUB=0,0,60", "+CMQTTPUB:", 6000);
  vTaskDelay(pdMS_TO_TICKS(40));
  return (r.indexOf("+CMQTTPUB: 0,0") != -1);
}

// Ham duy nhat dong goi va gui JSON len Blynk (thay the 4 doan ghep JSON trung lap)
bool publishBlynkBatch(int switchVal, bool includeTimer, long snapTimer) {
  float sendTemp = (temp_C == DEVICE_DISCONNECTED_C) ? 0.0 : temp_C;
  int   sendPct  = (batteryPct < 0) ? 0 : batteryPct;

  String json = "{\"Dien Ap\":"       + String(battVoltage_V, 2)
              + ",\"Dong Dien\":"     + String(current_A, 3)
              + ",\"Cong Suat\":"     + String(power_W, 2)
              + ",\"Nhiet Do\":"      + String(sendTemp, 1)
              + ",\"Phan Tram Pin\":" + String(sendPct)
              + ",\"Tin Hieu SIM\":"  + String(csqSignal)
              + ",\"Trang Thai\":\""  + String(statusCodeToText(statusCode)) + "\"";

  if (cmdMode == -1) {
    json += ",\"Che Do Sac\":" + String(fastChargeMode ? 1 : 0);
  }
  if (switchVal == 0 || switchVal == 1) {
    json += ",\"Cong Tac Dien\":" + String(switchVal);
  }
  if (includeTimer) {
    json += ",\"Hen Gio Sac\":" + String(snapTimer);
  }
  json += "}";

  bool ok = mqttPublish("batch_ds", json);
  if (ok) Serial.println("[MQTT PUB] " + json);
  return ok;
}

String extractMqttPayload(const String& frame) {
  int p = frame.indexOf("+CMQTTRXPAYLOAD:");
  if (p == -1) return "";
  int nl = frame.indexOf('\n', p);
  if (nl == -1) return "";
  int endIdx = frame.indexOf('\n', nl + 1);
  String val = (endIdx != -1) ? frame.substring(nl + 1, endIdx) : frame.substring(nl + 1);
  val.trim();
  return val;
}

void processSimDownlink() {
  while (Serial2.available()) {
    urcBuf += (char)Serial2.read();
  }

  int rxEndPos;
  while ((rxEndPos = urcBuf.indexOf("+CMQTTRXEND:")) != -1) {
    int nextNl = urcBuf.indexOf('\n', rxEndPos);
    int cutPos = (nextNl != -1) ? (nextNl + 1) : (rxEndPos + 12);
    String frame = urcBuf.substring(0, cutPos);
    urcBuf.remove(0, cutPos);

    String payload = extractMqttPayload(frame);
    if (frame.indexOf("Cong Tac Dien") != -1) {
      if (payload.startsWith("1"))      { cmdFromLocal = false; cmdSwitch = 1; }
      else if (payload.startsWith("0")) { cmdFromLocal = false; cmdSwitch = 0; }
    } else if (frame.indexOf("Che Do Sac") != -1) {
      cmdMode = (payload.toInt() != 0) ? 1 : 0;
    } else if (frame.indexOf("Hen Gio Sac") != -1) {
      cmdTimerSec = constrain(payload.toInt(), 0L, MAX_TIMER_SEC);
    }
  }

  if (urcBuf.indexOf("+CMQTTCONNLOST:") != -1) {
    Serial.println("[SIM] Mat ket noi MQTT -> Se tu ket noi lai!");
    urcBuf        = "";
    mqttConnected = false;
    csqSignal     = 99;
  }
  if (urcBuf.length() > 1536) urcBuf = "";
}

void simMqttTask(void* param) {
  Serial2.begin(9600, SERIAL_8N1, SIM_RX_PIN, SIM_TX_PIN);
  vTaskDelay(pdMS_TO_TICKS(500));

  unsigned long lastPubMs   = 0;
  unsigned long lastRetryMs = 0;
  unsigned long lastCsqMs   = 0;
  long lastPubTimerSec      = -1;
  int  pubFailCount         = 0;

  connectBlynkMQTT();
  lastRetryMs = millis();
  lastCsqMs   = millis();

  for (;;) {
    // 1. Kiem tra lenh dieu khien gui xuong tu Blynk
    bool wasConnected = mqttConnected;
    processSimDownlink();
    if (wasConnected && !mqttConnected) lastRetryMs = millis();

    // 2. Dong bo tuc thi khi co su kien BAT/TAT, doi trang thai, che do hoac hen gio
    if (needQuickSync && mqttConnected) {
      int  sw        = syncSwitchState;
      long snapTimer = timerRemainingSec;
      syncSwitchState = -1;
      needQuickSync   = false;

      if (publishBlynkBatch(sw, true, snapTimer)) {
        lastPubMs       = millis();
        lastPubTimerSec = (isCharging && snapTimer > 0) ? snapTimer : -1;
      }
    }

    // 3. Tu ket noi lai neu mat mang (moi 12 giay)
    if (!mqttConnected) {
      if (millis() - lastRetryMs >= MQTT_RETRY_MS) {
        lastRetryMs = millis();
        connectBlynkMQTT();
      }
      vTaskDelay(pdMS_TO_TICKS(20));
      continue;
    }

    // 4. Cap nhat song CSQ dinh ky (moi 30 giay)
    if (millis() - lastCsqMs >= CSQ_PERIOD_MS) {
      lastCsqMs = millis();
      updateSimCsq();
    }

    // 5. Gui du lieu dinh ky len Blynk (3s/lan, hoac theo nhip giay khi dang dem hen gio)
    long snapTimer     = timerRemainingSec;
    bool timerCounting = (isCharging && snapTimer > 0 && cmdTimerSec == -1);
    bool shouldPublish = false;

    if (timerCounting) {
      if (snapTimer > 2 &&
          millis() - lastPubMs >= 1800UL &&
          (snapTimer != lastPubTimerSec || millis() - lastPubMs >= 2500UL)) {
        shouldPublish = true;
      }
    } else if (millis() - lastPubMs >= 3000UL) {
      shouldPublish = true;
    }

    if (shouldPublish) {
      lastPubMs = millis();
      if (publishBlynkBatch(-1, timerCounting, snapTimer)) {
        pubFailCount    = 0;
        lastPubTimerSec = timerCounting ? snapTimer : -1;
      } else {
        pubFailCount++;
        if (pubFailCount >= 5) {
          pubFailCount  = 0;
          mqttConnected = false;
          csqSignal     = 99;
          lastRetryMs   = millis();
        }
      }
    }

    vTaskDelay(pdMS_TO_TICKS(20));
  }
}

// ================= 7. KHOI TAO (SETUP) & VONG LAP CHINH (LOOP) =================

void setup() {
  // Khoa MOSFET ngay khi cap nguon
  ledcAttach(PWM_PIN, PWM_FREQ, PWM_RES);
  setPwmDuty(DUTY_OFF);

  pinMode(BTN_BOOT_PIN,   INPUT_PULLUP);
  pinMode(SIM_RST_PIN,    OUTPUT); digitalWrite(SIM_RST_PIN,  LOW);
  pinMode(SIM_WAKE_PIN,   OUTPUT); digitalWrite(SIM_WAKE_PIN, LOW);
  pinMode(SIM_STATUS_PIN, INPUT);

  Serial.begin(115200);
  delay(400);
  Serial.println("\n=== PT SMART CHARGE - CLEAN FIRMWARE (1.5A/2.5A + TIMER + BLYNK) ===");

  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
  hasINA219 = ina219.begin();
  hasOLED   = display.begin(0x3C, true);

  Serial.println(hasINA219 ? "OK: INA219 (0x40)"      : "CANH BAO: Khong thay INA219!");
  Serial.println(hasOLED   ? "OK: OLED SH1106 (0x3C)" : "CANH BAO: Khong thay OLED!");

  sensors.begin();
  sensors.setWaitForConversion(false);
  sensors.requestTemperatures();
  delay(800); // Cho mau nhiet do dau tien chuyen doi xong (750ms)

  ccCvControlLoop();
  updateTempAndUI();
  lastCtrlMs = millis();
  lastUiMs   = lastCtrlMs;

  xTaskCreatePinnedToCore(simMqttTask, "SIM7022_MQTT", 8192, NULL, 1, &simTaskHandle, 0);
}

void loop() {
  handleLocalControl();

  if (millis() - lastCtrlMs >= CTRL_PERIOD_MS) {
    lastCtrlMs = millis();
    ccCvControlLoop();
  }

  if (millis() - lastUiMs >= UI_PERIOD_MS) {
    if (millis() - lastUiMs < 3000UL) lastUiMs += UI_PERIOD_MS;
    else                              lastUiMs = millis();
    updateTempAndUI();
  }
}

