# Changelog

Mọi thay đổi đáng chú ý (thêm mới, chỉnh sửa, sửa lỗi, xóa bỏ) của **TKB Planner** được ghi nhận tại file này theo chuẩn [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/).

## [Unreleased]

### Changed (Thay đổi)
- **Tối ưu UX duyệt kết quả Auto Scheduler song song với bảng lịch:** Khi bấm **Tìm tổ hợp lịch**, khung **Kết quả tổ hợp** thay thế trực tiếp vị trí của khung bộ lọc bên trái để nằm ngang hàng ngay cạnh thời khóa biểu (so sánh trực tiếp giữa các phương án không cần cuộn lên xuống), kèm thanh tóm tắt bộ lọc đang áp dụng và nút **Quay lại bộ lọc** giữ nguyên mọi lựa chọn trước đó.

---

## [1.0.0] - 2026-12-06

### Added (Thêm mới)
- **Chuẩn hóa dữ liệu TKB:** Chuyển đổi dữ liệu thô [tkb.md](tkb.md) (29 nhóm lớp, 131 khung lịch) sang [tkb.csv](tkb.csv) với cột `thoi_khoa_bieu` dạng JSON array chuẩn hóa ngày `YYYY-MM-DD`.
- **Khởi tạo ứng dụng Local TKB Planner:** Dựng nền tảng React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + Vitest, tích hợp đầy đủ Paperclip Design Kit (`DESIGN.md`, OKLCH Light/Dark tokens tại `src/index.css`, fonts `InterVariable` & `Paper Mono`, bộ UI primitives `Button`, `Card`, `Badge`, `Input`, `EmptyState`, và cổng kiểm tra chống hardcode UI `scripts/check-token-gates.mjs`).
- **Chọn môn thủ công & phát hiện trùng lịch thực tế:**
  - Bảng danh sách môn học có tìm kiếm, lọc theo môn/thứ, hiển thị trạng thái đã chọn / cảnh báo trùng sớm (`Sẽ trùng ...`).
  - Thuật toán kiểm tra xung đột chính xác theo `Thứ + Tiết + Ngày thực tế` (loại bỏ trùng giả ở các ca `tiết 3` và `tiết 13–14` luân phiên tuần).
  - Banner cảnh báo chi tiết (`ConflictBanner`) theo Phương án A: cho phép tick tạm để so sánh, bôi đỏ vị trí trùng và cung cấp nút bỏ nhanh từng môn.
- **Thời khóa biểu 3 chế độ xem:**
  - **Lịch cả kỳ (Tháng):** Ma trận học kỳ kiểu PTIT (`Tháng × Tuần × Thứ × Tiết`) chia băng ngang, phân biệt màu riêng cho từng môn học, chú thích màu tương tác (di chuột/bấm để làm nổi bật 1 môn), nút chuyển `Màu theo môn` / `1 màu`, thanh xem chi tiết ngày/tiết/GV/phòng và nhảy nhanh sang tuần cụ thể.
  - **Tổng quan tuần** và **Theo tuần**.
- **Tự động xếp lịch (Auto Scheduler):**
  - Bộ lọc `3 ngày`, `4 ngày`, `5 ngày`, `Không giới hạn` (chế độ *Tối đa* hoặc *Đúng N ngày*) và chọn các Thứ mong muốn.
  - Chọn **nhiều giảng viên theo từng môn** (`Môn A : Thầy/Cô B, C...`, mặc định *Tất cả GV*).
  - Bộ phân loại tiết chính vs tiết thực hành (`slotClassifier.ts`) hỗ trợ cả 2 kiểu dữ liệu `TỔ != "-"`: bỏ qua tiết thực hành khi đếm ngày/lọc Thứ nhưng vẫn bắt buộc kiểm tra trùng lịch cho toàn bộ buổi học.
  - Sinh và xếp hạng nhiều tổ hợp thỏa mãn, hỗ trợ **Xem trước** trực tiếp trên lịch, **Áp dụng**, và chẩn đoán chi tiết khi vô nghiệm.
  - **Lưu trữ bộ lọc & Đặt lại mặc định:** Tự động lưu lựa chọn bộ lọc Auto Scheduler vào `localStorage` (giữ nguyên khi đổi tab hoặc tải lại trang) kèm nút **Đặt lại mặc định**.
- **Import dữ liệu & Tiện ích:** Hộp thoại nạp file `.csv` hoặc dán trực tiếp bảng copy từ cổng đăng ký, nút khôi phục `tkb.csv` mặc định, nút **Copy danh sách**, chuyển đổi giao diện **Sáng / Tối**, và chấm màu đồng bộ trên danh sách **Môn đã chốt**.
- **Kiểm thử tự động:** 6 bộ test Vitest (`17` test cases) bao phủ parser, slotClassifier, conflict, autoScheduler, semesterMatrix và `cn`.

### Fixed (Sửa lỗi)
- **Tràn thẻ lịch sang cột Thứ kế bên trên `TimetableGrid`:** Gộp các khoảng ngày trước/sau Tết của cùng 1 nhóm môn tại cùng `(Thứ, Tiết)` vào 1 thẻ duy nhất, xếp dọc với `overflow-hidden` và chỉ gắn nhãn `"Luân phiên"` khi có từ 2 môn khác nhau chia sẻ cùng tiết mà không trùng ngày.
- **Mất tương phản chữ trên nút `variant="primary"` ở Dark Mode:** Đăng ký các class cỡ chữ tùy biến (`text-nano`, `text-micro`, `text-compact`) vào `extendTailwindMerge` trong `src/lib/cn.ts` để `tailwind-merge` không nhận nhầm và xóa nhầm `text-primary-foreground`.

### Changed (Thay đổi)
- Đặt chế độ **Lịch cả kỳ (Tháng)** với bảng màu phân biệt theo từng môn làm chế độ hiển thị mặc định của thời khóa biểu.
- Điều chỉnh bảng màu 8 môn học (`--course-1` .. `--course-8`) trong `src/index.css` để mọi tông màu môn đều tách biệt rõ ràng với màu đỏ cảnh báo trùng lịch (`--status-error`).
