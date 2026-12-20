# Software · PT Smart Charge

Ứng dụng React Native giao tiếp với Blynk.Cloud qua HTTPS REST API. ESP32 kết nối cùng thiết bị Blynk qua MQTT trên mạng NB-IoT. [Mã nguồn Expo và hướng dẫn chạy](App_SmartCharger_KLTN/README.md) sử dụng React Native và TypeScript.

| Giám sát | Biểu đồ & Log |
|:---:|:---:|
| <img src="monitor.jpg" width="300" alt="Pha CC nhanh, mức pin 51% và công suất 31,1 W"> | <img src="chart.jpg" width="300" alt="Đồ thị điện áp và nhật ký dừng sạc"> |

*Ảnh từ hình 4.8 và 4.9 trong báo cáo cuối kỳ, chụp ở các thời điểm khác nhau.*

## Theo dõi một phiên sạc

1. Trong **Hệ thống**, kiểm tra kết nối và đối chiếu các kênh V0–V9. Khi ứng dụng báo ngoại tuyến, số trên màn hình có thể là mẫu cũ.
2. Ở **Giám sát**, chọn chế độ chuẩn hoặc nhanh, đặt hẹn giờ nếu cần và điều khiển công tắc. Đọc trạng thái phản hồi V5 để xác nhận pha CC hoặc CV. Ví dụ trong ảnh, bộ sạc đang ở CC nhanh, công suất 31,1 W và SoC ước lượng 51%.
3. Trong **Biểu đồ & Log**, chuyển giữa điện áp, dòng nạp, công suất và nhiệt độ để xem xu hướng cùng cực trị. Nhật ký lưu sự kiện chuyển pha, dừng và cảnh báo. Khi V3 về 0, xem V5 để biết người dùng đã dừng, hết giờ, đầy bình hay bộ điều khiển phát hiện lỗi.

## Hệ thống và ánh xạ Blynk

<img src="data.jpg" width="320" alt="Ánh xạ V0 đến V9 trên màn hình Hệ thống">

*Trích phần ánh xạ dữ liệu ở trang 71 của báo cáo. Đã loại phần thông tin xác thực.*

Tạo kênh với **đúng tên không dấu** dưới đây. Firmware gửi JSON theo tên datastream trên topic `batch_ds` và nhận lệnh qua `downlink/#`.

| Kênh | Tên | Kiểu | Chiều và ý nghĩa |
|---|---|---|---|
| V0 | `Dien Ap` | Double | Bo → app · Điện áp bình ước lượng (V) |
| V1 | `Dong Dien` | Double | Bo → app · Dòng nạp (A) |
| V2 | `Cong Suat` | Double | Bo → app · V0 × V1 (W) |
| V3 | `Cong Tac Dien` | Integer | Hai chiều · 0 tắt, 1 bật |
| V4 | `Nhiet Do` | Double | Bo → app · Nhiệt độ (°C), 0 khi mất đầu dò |
| V5 | `Trang Thai` | String | Bo → app · Thông báo pha sạc hoặc lý do dừng |
| V6 | `Phan Tram Pin` | Integer | Bo → app · SoC 0–100%, gửi 0 khi chưa khởi tạo |
| V7 | `Che Do Sac` | Integer | Hai chiều · 0 chuẩn, 1 nhanh |
| V8 | `Hen Gio Sac` | Integer | Hai chiều · 0 hủy, 1–36.000 giây đếm ngược |
| V9 | `Tin Hieu SIM` | Integer | Bo → app · CSQ 0–31, 99 khi chưa xác định |

Firmware gửi dữ liệu thường khoảng 3 giây một lần và ưu tiên đồng bộ khi có sự kiện. Khi đang đếm giờ, khoảng cách giữa các lần gửi định kỳ tối thiểu 1,8 giây. Modem đọc CSQ mỗi 30 giây. Ứng dụng có thể truy vấn cùng một mẫu nhiều lần.

Xem [thuật toán và giới hạn cảm biến](../firmware_clean/README.md) trước khi diễn giải giá trị 0 ở V4 hoặc V6.
