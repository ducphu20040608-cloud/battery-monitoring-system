# Hardware · Từ Rev 0 đến Rev 1

| [Rev 0](rev0/) | [Rev 1](rev1/) |
|:---:|:---:|
| ![KiCad Rev 0](rev0/pcb.png) | ![KiCad Rev 1](rev1/pcb.png) |
| [Sơ đồ nguyên lý](rev0/schematic.pdf) · [PCB](rev0/a.kicad_pcb) | [Sơ đồ nguyên lý](rev1/schematic.pdf) · [PCB](rev1/a.kicad_pcb) |

## Vì sao có Rev 1?

Bản đầu tích hợp ESP32, SIM7022, tầng Buck và INA219. Rev 1 thay đổi cách nối dây công suất, đo nhiệt độ tại bình và hiển thị tại chỗ. Bảng dưới đối chiếu hai sơ đồ KiCad. Cột cuối giải thích mục đích kỹ thuật suy ra từ thay đổi, chưa có phép đo so sánh hai bo.

| Hạng mục | Rev 0 | Rev 1 | Ý nghĩa |
|---|---|---|---|
| VIN1 và VOUT1 | Terminal 2 chân | XT60PW-M | Dùng đầu cắm phân cực, thuận tiện khi ghép bo bảo vệ và tháo lắp mô hình |
| Nhiệt độ | U5 LM75 trên bo | J4, R32 4,7 kΩ và D9 | Đưa đầu dò DS18B20 tới vỏ bình, phù hợp với GPIO25 trong firmware |
| Hiển thị | Chưa có J5 | J5 đưa I²C ra ngoài | OLED dùng chung bus với INA219 |
| R7 từ VOUT tới GND | 10 Ω trên sơ đồ | DNP, không lắp | Nếu lắp 10 Ω ở 14,30 V, riêng R7 sẽ hút 1,43 A và tiêu tán khoảng 20,45 W. Dòng qua shunt khi đó có thể làm sai điều kiện báo đầy 0,28 A |
| Cơ khí | Chưa có H1, H2 | Thêm H1, H2 | Có điểm cố định bo khi lắp vỏ |
| Anten | Đường nối ban đầu | R22 và R26 0 Ω, C18 DNP | Chừa vị trí để hiệu chỉnh mạng phối hợp anten |

## Kích thước và đường đồng

Số liệu lấy từ hai tệp PCB. Kích thước bao tính theo cực trị đường tâm Edge.Cuts, kể cả phần khoét ở góc trên bên phải. Đơn vị mm.

| Thông số | Rev 0 | Rev 1 |
|---|---:|---:|
| Rộng × cao | 101,00 × 66,00 | 101,22 × 65,32 |
| Số lớp đồng / độ dày bo | 2 / 1,60 | 2 / 1,60 |
| Tổng đoạn đi dây thẳng | 888 | 817 |
| Số via | 108 | 363 |
| Via phổ biến nhất, đường kính ngoài / lỗ | 0,60 / 0,30 (94 via) | 0,60 / 0,30 (292 via) |

| Bề rộng line (mm) | Số đoạn Rev 0 | Số đoạn Rev 1 |
|---:|---:|---:|
| 0,20 | 32 | 21 |
| 0,25 | 556 | 386 |
| 0,50 | 96 | 205 |
| 0,80 | 27 | 17 |
| 1,00 | 99 | 92 |
| 2,00 | 0 | 7 |
| 2,50 | 78 | 89 |

Mỗi đoạn là một đối tượng `segment` trên F.Cu hoặc B.Cu. Một đường nối có thể gồm nhiều đoạn. Thống kê loại trừ vùng đổ đồng và pad. Khả năng tải dòng còn phụ thuộc độ dày đồng, chiều dài, nhiệt độ và điểm thắt trên từng nhánh.

| Lớp trên | Lớp dưới, cùng hướng nhìn |
|:---:|:---:|
| ![Đồng lớp trên](rev1/front.png) | ![Đồng lớp dưới](rev1/back.png) |

Vòng dòng xung đi qua C22, Q2 và D4. Hai đầu R3 là điểm lấy mẫu vi sai cho INA219. Khi kiểm tra layout, chú ý tách cặp đường đo khỏi nút chuyển mạch trước cuộn cảm L2 (33 µH).

## Bo đã lắp và mạch mở rộng

| Bo chính | [Bo bảo vệ](extension/) |
|:---:|:---:|
| ![Bo chính đã lắp](rev1/board.jpg) | ![Bo mở rộng](extension/board.jpg) |

Theo báo cáo thực nghiệm, nhánh vào dùng hai diode 10A10 nối tiếp. Nhánh ra dùng MBR2045CT có tản nhiệt và cầu chì 10 A. Firmware bù sụt áp diode khi ước lượng điện áp tại bình. Cần đối chiếu mã linh kiện thực lắp với bản vẽ trước khi thay thế.

## Mở và kiểm tra thiết kế

Mở `a.kicad_pro` của từng phiên bản hoặc [machmorong.kicad_pro](extension/machmorong.kicad_pro) bằng KiCad 10. Footprint đã được lưu trong PCB. Rev 0 vẫn phụ thuộc vào các mô hình tùy chỉnh trên máy thiết kế. Với Rev 1, cài thư viện 3D chuẩn KiCad 10 hoặc mở bản STEP toàn bo bên dưới. Ảnh và sơ đồ PDF được xuất từ từng dự án. Khi gia công cần xuất lại Gerber và drill từ đúng phiên bản.

KiCad DRC trên bản gốc ghi nhận 0 lỗi và 0 pad chưa nối ở cả hai bo chính. Rev 0 có 44 cảnh báo, Rev 1 có 64. Cần rà soát đầu đường hở, lỗ trùng, via chỉ nối một lớp, cấu trúc pad và khác biệt thư viện. Đặc biệt, hãy kiểm tra R7 trước khi cấp nguồn cho Rev 0. Kết quả DRC chưa xác nhận khả năng vận hành.


## Mô hình 3D Rev 1

[STEP toàn bo](rev1/Rev1.step) · [Các tệp STEP cục bộ](rev1/models/) · [PCB KiCad](rev1/a.kicad_pcb)

![Góc nhìn nghiêng Rev 1](rev1/assembly.png)

| Vị trí | Mô hình và mức độ khớp |
|---|---|
| VIN1, VOUT1 | [AMASS XT60PW-M](https://www.lcsc.com/product-detail/C98732.html), đầu đực nằm ngang. [STEP EasyEDA](https://modules.easyeda.com/qAxj6KHrDKw4blvCG8QJPs7Y/d22c67b9ac914fc88e11c9408076081e) xoay Z 90°, dịch (3,60, 7,10, 0) mm trong hệ tọa độ footprint. Khoảng cách hai chân 7,20 mm. |
| L2 | KiCad L_Chilisin_BMRF00171770, thân 17,15 × 17,15 × 6,8 mm, tâm pad cách 14,70 mm. Dùng để ước lượng không gian của cuộn cảm 33 µH. |
| R3 | KiCad R_2512_6332Metric, thân danh nghĩa 6,3 × 3,2 mm. Mô phỏng kích thước shunt 7 mΩ. |

L2 và R3 dùng mô hình tương đương theo vỏ. Cần đo chiều cao và kiểm tra khoảng hở trên linh kiện thật trước khi chốt vỏ. Những mô hình đã gán sẵn được giữ theo thiết kế ban đầu, một số đại diện cho linh kiện cùng kiểu vỏ. H1, H2 là lỗ bắt vít và FID1–FID3 là điểm chuẩn quang học nên để trống mô hình. Bản STEP giúp xem cơ khí độc lập với thư viện KiCad.

Khi kiểm tra bản trong kho bằng KiCad 10, DRC ghi nhận 0 lỗi, 0 pad chưa nối và 115 cảnh báo, gồm 71 cảnh báo tra cứu thư viện footprint. Bản Git không dùng đường dẫn thư viện riêng trên máy thiết kế. Việc bổ sung mô hình chỉ thay đổi hiển thị 3D, không chỉnh đường đồng hay pad.
