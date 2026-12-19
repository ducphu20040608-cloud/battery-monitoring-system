# Firmware · ESP32

[firmware_clean.ino](firmware_clean.ino) tách vòng điều khiển sạc trên lõi 1 khỏi tác vụ modem `simMqttTask` trên lõi 0. Lệnh qua nút BOOT, Serial và Blynk cùng đi qua hàng lệnh dạng biến chờ. Nếu có nhiều lệnh cùng loại trước một chu kỳ, giá trị sau có thể ghi đè giá trị trước.

## Biên dịch

1. Mở sketch trong Arduino IDE, chọn **ESP32 Dev Module**. Mã sử dụng API LEDC theo chân GPIO (`ledcAttach`, `ledcWrite`).
2. Cài Adafruit INA219, Adafruit GFX Library, Adafruit SH110X, Adafruit BusIO, OneWire và DallasTemperature.
3. Sao chép [secrets.h.example](secrets.h.example) thành `secrets.h` ngay bên cạnh sketch. Điền token thiết bị Blynk trong bản cục bộ. Git bỏ qua tệp này. Kiểm tra APN mặc định `nbiot` với SIM sử dụng và tạo [10 datastream](../Software/README.md).
4. Chọn Verify hoặc chạy từ thư mục gốc của kho.

```sh
arduino-cli compile --fqbn esp32:esp32:esp32 firmware_clean
```

## Kết nối và lệnh tại chỗ

| Chức năng | GPIO trên ESP32 |
|---|---|
| I²C, INA219 (0x40) và OLED SH1106 128 × 64 (0x3C) | SDA 21, SCL 22 |
| DS18B20, 1-Wire | 25 |
| PWM tới IR2101 | 27 |
| UART2 tới SIM7022, 9.600 baud | RX 16, TX 17 |
| Reset, Wake, Status modem | 4, 5, 13 |
| BOOT | 0, giữ 400 ms để đổi trạng thái |

Serial Monitor dùng 115200 baud và kết thúc lệnh bằng CR hoặc LF. `STD` và `FAST` chọn chế độ. `ON` và `OFF` bật hoặc dừng sạc. `TIMER 30` đặt 30 **phút**, tương đương 1.800 **giây** trên V8. `TIMER 0` hủy hẹn giờ.

## Lưu đồ điều khiển

```mermaid
flowchart TD
  A["Khởi tạo PWM, I²C, cảm biến và modem"] --> B["Chờ chu kỳ điều khiển 50 ms"]
  B --> C["Xử lý chế độ, hẹn giờ và lệnh bật hoặc tắt"]
  C --> D{"Đang sạc sau khi kiểm tra INA219 và khóa nhiệt?"}
  D -->|Không| E["PWM bằng 0"] --> B
  D -->|Có| F["Đọc INA219, lọc dòng và bù sụt áp"]
  F --> G{"Hết giờ, quá dòng hoặc quá áp?"}
  G -->|Có| H["Dừng PWM, ghi trạng thái và đồng bộ V3"]
  G -->|Không| I["Điều chỉnh PWM theo dòng và áp"]
  I --> J{"Điện áp bình từ 14,18 V?"}
  J -->|Có| K["CV và đếm thời gian giữ áp"]
  J -->|Không| L["CC và xóa mốc CV"]
  K --> M{"Đủ điều kiện kết thúc?"}
  L --> M
  M -->|Có| N["Báo đầy, đặt SoC 100%"] --> H
  M -->|Không| B
  H --> B
```

Nhánh nhiệt chạy theo lịch 1 giây cùng phần cập nhật OLED. Khi nhiệt độ hợp lệ đạt 50 °C, firmware dừng PWM và khóa sạc. Ở 45 °C trở xuống, khóa được gỡ và cần lệnh bật mới.

| Cấu hình | Chuẩn | Nhanh |
|---|---:|---:|
| Dòng mục tiêu | 1,50 A | 2,50 A |
| Dừng khi dòng vượt | 3,20 A | 3,80 A |
| Dừng khi điện áp bus vượt | 15,50 V | 15,80 V |
| Điện áp CV tại bình | 14,30 V | 14,30 V |

### Điều chỉnh và kết thúc sạc

- PWM 25 kHz, 10 bit, giới hạn 890/1023. Khi dòng hoặc áp vượt mục tiêu hơn 0,05 A hoặc 0,04 V, mã giảm 1 bước, hoặc 10 bước nếu sai lệch vượt 0,35 A hoặc 0,35 V. Khi cả hai dưới dải điều chỉnh, mã tăng 1 bước, hoặc 6 bước lúc dòng dưới 0,15 A và áp dưới 13,80 V.
- Với diode đầu ra, ở điện áp bus trên 1 V, firmware ước lượng điện áp bình bằng `max(0, Vbus − 0,32 − 0,23 × I)`. Dòng dùng hệ số hiệu chỉnh 14,28 cho shunt 7 mΩ. Bộ lọc EMA giữ 95% giá trị trước và nhận 5% mẫu mới.
- Điều kiện đầy theo dòng cần điện áp từ 14,20 V và dòng lọc tối đa 0,28 A. Bộ đếm tăng khi đạt và giảm khi trượt. Mốc 300 tương ứng khoảng 15 giây nếu mọi chu kỳ đều đạt.
- Điều kiện đầy theo thời gian cần ít nhất 150 phút trong CV **và** dòng lọc dưới 0,45 A. Hẹn giờ người dùng là một nguyên nhân dừng riêng.
- SoC khởi tạo từ điện áp ước lượng, tích phân dòng ở CC và hiệu chỉnh theo dòng ở CV. Dung lượng hữu dụng 13,50 Ah và hiệu suất 85% là giả thiết của thuật toán.

## Giới hạn

INA219 được kiểm tra khi khởi tạo. Khi DS18B20 mất kết nối, chương trình bỏ qua so sánh nhiệt và gửi 0 lên V4. Cần kiểm chứng phản ứng khi lỗi cảm biến và dùng bảo vệ phần cứng độc lập. Mốc 50 ms là chu kỳ lập lịch. Kết nối MQTT hiện dùng TCP cổng 1883, chưa có TLS. Tránh truyền token trên mạng không tin cậy.
