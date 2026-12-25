# Tịch Vân Đài 夕雲臺

Game đối kháng tiên hiệp 3D chạy thẳng trên trình duyệt. Hai đạo nhân, một đấu đài giữa biển mây, ba hiệp trước khi trời sáng.

**[Chơi ngay](https://teau-ngg.github.io/tich-van-dai/)** · cần trình duyệt hỗ trợ WebGL 2 (Chrome, Edge, Safari, Firefox bản mới)

![Trận đấu trong mưa bão](docs/tran-dau.jpg)

## Hai nhân vật

| Bùi Tinh Dã | Mạc Hành Vũ |
| --- | --- |
| ![Bùi Tinh Dã](docs/nhan-vat-a.jpg) | ![Mạc Hành Vũ](docs/nhan-vat-b.jpg) |
| Kiếm tu áo chàm, hộp kiếm chứa hai mươi tám thanh. Đòn nhanh, nối chiêu dài. | Thuật sĩ gọi bão, áo choàng lông ưng, giáp vai trống đồng. Đòn chậm mà nặng, mạnh ở tầm xa. |

Mỗi người có bảy pháp thuật và một tuyệt kỹ. Nhân vật, bối cảnh, chuyển động, hiệu ứng, nhạc và âm thanh đều là thiết kế riêng, sinh ra bằng mã.

## Cách chơi

| Phím | Việc |
| --- | --- |
| ↑ ↓ ← → | Di chuyển, nhấp đúp để lướt |
| W S A D R F E | Bảy pháp thuật |
| Q | Tuyệt kỹ, khi vòng khí đầy |
| Space | Nhảy, bấm lần nữa để nhảy hai lần |
| Z hoặc chuột trái | Đánh thường, bấm liên tiếp để nối chiêu |
| X hoặc chuột phải | Đòn nặng |
| C | Giữ để đỡ, bấm đúng lúc đòn chạm để hoá giải |
| Shift | Né |
| Esc | Tạm dừng |

Đổi phím trong mục Thiết lập. Có hỗ trợ tay cầm và màn hình cảm ứng.

Mặc định đồ hoạ chạy "Theo sức máy": độ nét tự tăng tới mức máy còn mượt và tự giảm khi máy đuối. Lần đầu mở trang, trình duyệt cần một lúc để chuẩn bị hình, các lần sau nhanh hơn nhiều.

## Tự build

Cần Node.js 20.11 trở lên.

```bash
npm install
npm run build   # tạo dist/index.html, một tệp duy nhất, mở là chơi, không cần mạng
npm start       # chạy bản build tại http://localhost:8137
npm run dev     # chạy thẳng mã nguồn
```

Mỗi lần đẩy mã lên nhánh `main`, GitHub Actions tự build và đưa bản mới lên trang chơi.

## Cấu trúc

- `js/`: trò chơi. `engine.js` dựng hình, `character.js` và `outfit.js` lắp nhân vật, `skills.js` pháp thuật, `ai.js` đối thủ máy, `audio.js` nhạc và âm thanh.
- `js/data/body.js`: lưới cơ thể, sinh bởi `tools/sculpt.mjs`.
- `tools/build.mjs`: đóng gói thành một tệp web.

## Phần đi kèm

[three.js](https://threejs.org) theo giấy phép MIT. Phông chữ Alegreya, Charm và Yuji Boku theo giấy phép SIL Open Font 1.1. Nguyên văn giấy phép nằm trong thư mục `licenses`.
