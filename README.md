# Battery Monitoring System

**PT Smart Charge** là hệ thống giám sát và điều khiển sạc ắc quy AGM 12 V, 15 Ah. ESP32 điều chỉnh dòng và điện áp qua bộ biến đổi Buck, hiển thị trên OLED và trao đổi dữ liệu với ứng dụng qua SIM7022 cùng Blynk.Cloud.

[Phần cứng](Hardware/README.md) · [Firmware và lưu đồ](firmware_clean/README.md) · [Ứng dụng và giao thức](Software/README.md)

| Mô hình thực nghiệm | Giám sát tại bo |
|:---:|:---:|
| ![Bộ sạc, điện thoại và ắc quy](Hardware/test.jpg) | ![OLED trong pha sạc dòng không đổi](Hardware/rev1/oled.jpg) |

## Hệ thống hoạt động thế nào?

```mermaid
flowchart LR
  A["Adapter 19,5 V"] --> B["Bảo vệ đầu vào"]
  B --> C["Buck và shunt 7 mΩ"]
  C --> D["Diode và cầu chì"] --> E["AGM 12 V"]
  C --> F["INA219"] --> G["ESP32"]
  E -.-> H["DS18B20"] --> G
  G -->|PWM| I["IR2101"] --> C
  G --> J["OLED"]
  G <-->|UART| K["SIM7022"]
  K <-->|NB-IoT / MQTT| L["Blynk.Cloud"]
  L <-->|HTTPS| M["PT Smart Charge"]
```

Người dùng chọn dòng chuẩn **1,50 A** hoặc dòng nhanh **2,50 A**. Khi điện áp ước tính tại bình tiến gần **14,30 V**, bộ điều khiển chuyển từ pha giữ dòng (CC) sang pha giữ áp (CV). Dòng giảm dần là một trong các điều kiện để kết thúc sạc. Điện thoại hiển thị lý do dừng, giúp phân biệt đầy bình, hết giờ và lỗi.

| Thư mục | Nội dung |
|---|---|
| [Hardware](Hardware/) | [STEP Rev 1](Hardware/rev1/Rev1.step), hai phiên bản KiCad, bo bảo vệ, sơ đồ PDF, kích thước, đường đồng và ảnh thực nghiệm |
| [firmware_clean](firmware_clean/) | Sketch Arduino cho ESP32, cấu hình mẫu, thuật toán và lệnh Serial |
| [Software](Software/) | [Mã nguồn React Native](Software/App_SmartCharger_KLTN/), ba màn hình ứng dụng và bảng ánh xạ 10 kênh Blynk |

> **Phạm vi thử nghiệm** — Các giá trị trên là cấu hình của nguyên mẫu. Trước khi thử với bình thật, cần kiểm tra giới hạn của đúng loại bình, hiệu chuẩn cảm biến, kiểm tra nhiệt và xác nhận mạch bảo vệ độc lập. Xem [các giới hạn đã biết](firmware_clean/README.md#giới-hạn).
