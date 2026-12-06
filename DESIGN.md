# Design Principles (TKB Planner — Paperclip Design Kit)

Tài liệu nguồn sự thật (source of truth) cho mọi quyết định giao diện của dự án. Mọi người và AI agent khi sửa UI đều tuân theo file này.

## 1. Triết lý sản phẩm (Operational Clarity)

- Mỗi màn hình giúp người dùng quét nhanh và trả lời theo đúng thứ tự:
  1. *Chuyện gì đang xảy ra?* (Số môn/TC đã chọn & thời khóa biểu trực tiếp)
  2. *Có cần tôi xử lý không?* (Banner & badge cảnh báo trùng lịch ngay tại chỗ)
  3. *Tôi cần làm gì tiếp theo?* (Tick/bỏ môn hoặc chọn tổ hợp từ Auto Scheduler)
- Ưu tiên **mật độ thông tin rõ ràng** thay vì khoảng trắng trang trí.

## 2. Một nguồn Token duy nhất (Single Token Layer)

- Toàn bộ giá trị trực quan nằm tập trung tại `src/index.css` và `src/motion-tokens.css` theo chuẩn Tailwind v4 (`@theme` + `:root` + `.dark`).
- **3 tầng token:**
  1. **Semantic tier (OKLCH, light/dark):** `--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`.
  2. **Status tier (WCAG-tuned):** `--status-idle`, `--status-running`, `--status-paused`, `--status-review`, `--status-done`, `--status-error`.
  3. **Domain & Motion tier:**
     - Bảng màu 8 môn học `--course-1`..`--course-8` (light & dark OKLCH) cùng `.course-tone-0`..`.course-tone-7`, `.course-conflict`, `.course-preview`.
     - Typography ladder: `--text-nano` (10px), `--text-micro` (11px), `--text-compact` (13px).
     - Layout sizing tokens: `--timetable-grid-min-width`, `--timetable-period-col-width`, `--timetable-row-height`.

## 3. 8 Nguyên tắc cốt lõi

1. **Một thành phần cho một việc:** `Button`, `Card`, `Badge`, `Input`, `EmptyState` nằm trong `src/components/ui/`.
2. **Chỉ dùng Token, cấm Hardcode:** Không viết mã màu hex, `rgb()`, `oklch()`, arbitrary Tailwind brackets (`w-[...]`, `text-[...]`), hay `fontSize` thô trong `src/components/**` và `src/pages/**`. Bắt buộc pass `npm run check:token-gates` (4/4 CLEAN, 0 allowlist).
3. **Nhịp điệu khoảng cách nhất quán:** Chỉ dùng 1 `gap` thống nhất trong mỗi container.
4. **Phân cấp bằng bố cục, không lạm dụng trang trí.**
5. **Trạng thái nhất quán toàn app:** Xung đột dùng `--status-error`, cảnh báo trước khi tick dùng `--status-paused`, xem trước dùng `--status-running`, hợp lệ dùng `--status-done`.
6. **Dữ liệu máy móc mang diện mạo monospace (`font-mono` / Paper Mono):** Mã MH, Nhóm, Tổ, Số TC, Tiết, Phòng, Ngày.
7. **Ngôn ngữ chính xác theo hành động** và báo lỗi rõ nguyên nhân + bước tiếp theo.
8. **Hỗ trợ Light/Dark và `prefers-reduced-motion`.**

## 4. Quy chuẩn Form & Feedback

- **Modal Footer:** Nút phụ (`Đóng`) bên trái, nút chính (`Nạp dữ liệu`) bên phải trên cùng một hàng căn giữa theo chiều dọc.
- **Feedback tại chỗ:** Copy nhanh hiển thị trạng thái ngay trên nút bấm; lỗi nhập liệu & chẩn đoán xếp lịch hiển thị ngay tại vùng thao tác.
