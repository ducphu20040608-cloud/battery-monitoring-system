# PT Smart Charge — Ứng dụng Giám sát & Điều khiển Bộ sạc Thông minh (KLTN)

Ứng dụng di động **React Native (Expo + TypeScript)** dành cho đề tài Khóa luận Tốt nghiệp — Trần Huỳnh Đức Phú & Mau Gia Thiện (Khoa Công nghệ Điện tử, IUH).

## 1. Kiến trúc truyền thông (10/10 Datastream Blynk Free)
```text
ESP32 + SIM7022 (NB-IoT) ── MQTT (TCP 1883) ──▶ Blynk.Cloud (V0–V9) ◀── HTTPS REST API ── PT Smart Charge
```
- **V0 (`Dien Ap`):** Điện áp ắc quy (V)
- **V1 (`Dong Dien`):** Dòng nạp (A)
- **V2 (`Cong Suat`):** Công suất nạp (W)
- **V3 (`Cong Tac Dien`):** Bật / tắt sạc 2 chiều (`0` / `1`)
- **V4 (`Nhiet Do`):** Nhiệt độ vỏ bình DS18B20 (°C)
- **V5 (`Trang Thai`):** Chuỗi trạng thái & lý do dừng (CC 1,5A / CC 2,5A / CV / Đầy 100% / Hết giờ hẹn / Quá dòng / Quá áp / Quá nhiệt)
- **V6 (`Phan Tram Pin`):** Mức pin ước lượng SoC (`0–100 %`)
- **V7 (`Che Do Sac`):** Tốc độ sạc (`0` = Sạc chuẩn 0,1C – 1,5 A | `1` = Sạc nhanh 0,17C – 2,5 A)
- **V8 (`Hen Gio Sac`):** Hẹn giờ ngắt sạc & thời gian sạc còn lại (giây, `0` = Tắt)
- **V9 (`Tin Hieu SIM`):** Chỉ số CSQ từ SIM7022 (App quy đổi thành: *Không kết nối / Yếu / Trung bình / Tốt / Rất tốt*)

## 2. Chạy ứng dụng

Cài Node.js và npm. Chạy từ thư mục gốc của kho.

```sh
cd Software/App_SmartCharger_KLTN
npm ci
npx tsc --noEmit
node --test blynk.test.cjs
npx expo start
```

Dùng Expo Go tương thích SDK 58 để quét mã QR. Mở Cài đặt, kiểm tra máy chủ Blynk và nhập Auth Token của cùng thiết bị với [firmware ESP32](../../firmware_clean/README.md). Cấu hình mặc định để trống token. Chỉ nhập token trên thiết bị tin cậy vì ứng dụng lưu cấu hình bằng AsyncStorage. Có thể dùng chế độ demo để xem giao diện khi chưa kết nối bo.

## 3. Cấu trúc mã nguồn

- [MainAppScreen](src/screens/MainAppScreen.tsx) điều phối ba tab, chu kỳ lấy dữ liệu, bộ đếm giờ và chế độ demo.
- [blynkApi](src/services/blynkApi.ts) đọc dữ liệu qua HTTPS và gửi lệnh V3, V7, V8.
- [charger](src/types/charger.ts) định nghĩa cấu hình và trạng thái.
- [components](src/components/) chứa biểu đồ, nhật ký, thẻ thông số và hộp cài đặt.

[Xem giao diện và giao thức](../README.md)
