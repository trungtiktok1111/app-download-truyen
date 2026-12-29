# Truyện Export Mobile 1.0

Ứng dụng Android độc lập, chuyển từ tiện ích Truyện Export V2.0.
Android 10 (API 29) trở lên, Android System WebView cập nhật. Giao diện tiếng Việt.
Chỉ sử dụng với truyện/tài liệu do người dùng sở hữu hoặc được phép sao chép.

## Tính năng
- Năm màn hình: Thư viện, Mục lục, Chương, Thu thập, Xuất sách.
- Trình duyệt nguồn tích hợp (WebView riêng), hỗ trợ quét mục lục có phân trang động.
- Giữ thứ tự gốc, lưu từng trang, đối chiếu số trang/số chương dự kiến; báo URL trùng,
  số chương trùng, số thiếu, lệch số tiêu đề/URL, trùng nội dung theo SHA-256.
- IndexedDB nội bộ lưu từng chương; mở lại dự án và tải tiếp, lọc lỗi,
  chọn khoảng theo vị trí, thử lại lỗi mạng, tạm dừng khi nguồn giới hạn truy cập.
- Dùng một HTTP GET tại một thời điểm, tối thiểu 1.000 ms giữa thời điểm bắt đầu
  yêu cầu, không sử dụng cookie đăng nhập, không vượt CAPTCHA, tường phí hoặc giới hạn.
- Xuất EPUB, DOCX, TXT, JSON, chia tập, báo cáo đối soát và ghi vào Download/TruyenExport.
- Dữ liệu truyện lưu trên thiết bị, không gửi lên máy chủ của ứng dụng.
- Tách WebView giao diện có cầu nối native và WebView website không có cầu nối.
  Nguồn HTTPS được xác nhận theo dự án, TLS lỗi bị từ chối, chuyển hướng khác nguồn bị chặn.

## Cài đặt APK (sau khi GitHub Actions build thành công)
1. Mở repo GitHub riêng, tab Actions → Build Android APK → lượt chạy thành công.
2. Tải artifact TruyenExportMobile-v1.0-APK, giải nén để lấy APK.
3. Mở APK trên Android, cho phép cài ứng dụng từ nguồn đã tải theo yêu cầu hệ thống.
   Chỉ cài APK do repository của bạn xây dựng. Đây là bản debug thử nghiệm.
4. Mở app, dán link HTTPS trang giới thiệu/danh sách chương vào Thư viện, bấm Tạo / mở từ link.
5. Xác nhận quyền sao chép, chọn Xác nhận & cho phép, rồi Mở website trong app.
6. Đứng ở trang mục lục 1, bấm Về app. Vào Mục lục, điền mốc chương/số trang nếu biết,
   Quét qua các trang. Nếu tự động không nhận diện đúng, chuyển trang trong trình duyệt
   tích hợp rồi thêm/cập nhật trang hiện tại với số trang chính xác.
7. Kiểm tra báo cáo và chọn chương; sang Thu thập, thử một chương, rồi thu thập/tiếp tục.
8. Sang Xuất sách và chọn định dạng, đích mặc định Download/TruyenExport.

## Build
JDK 17, Android SDK 35/build-tools 35.0.0, Gradle 8.9:
```sh
gradle :app:assembleDebug
```
APK: app/build/outputs/apk/debug/app-debug.apk.
Workflow .github/workflows/build-apk.yml tự chạy khi push main/master hoặc chọn Run workflow.
Không lưu keystore hoặc mật khẩu trong mã nguồn. APK debug đầu tiên dùng khóa debug của runner;
các lượt chạy trên runner mới có thể có chữ ký khác. Trước khi cập nhật ứng dụng cài đặt lâu dài,
cần cấu hình một khóa ký ổn định do chủ sở hữu giữ qua GitHub Secrets; không gỡ app đang có dữ liệu
nếu chưa sao lưu. Phiên bản V1.0 chưa hỗ trợ nâng cấp qua chữ ký cố định đã cấu hình sẵn.

## Giới hạn
- Chưa có chạy nền khi Android tắt app; dữ liệu đã lưu được giữ, cần mở lại và tiếp tục.
- Không đồng bộ với tiện ích máy tính; dự án Android lưu riêng. Không chuyển trực tiếp V2.0 PC.
- Chỉ lấy HTML truy cập trực tiếp qua HTTPS; nếu nội dung dựng hoàn toàn bằng JS, báo thiếu vùng.
- Ảnh bìa chỉ nhận diện URL, giữ liên kết trong JSON; chưa nhúng ảnh và bảng phức tạp.
- Không tự xác nhận đầy đủ chỉ dựa trên số chương cuối; đánh số sai phải đối soát.
- APK giới hạn 160 MB mỗi file xuất, hãy chia tập nếu cần. Dữ liệu nội bộ mất khi gỡ app/xóa dữ liệu.
- Kiểm thử ở môi trường xây dựng: Node fixture 1.442 chương/15 trang, controller mock,
  cầu nối chia chunk mock, XML và cú pháp Java 17. Chưa có Android SDK/emulator để
  kiểm tra biên dịch hay cài trên điện thoại tại máy hiện tại. GitHub Actions dùng để build.

## Kiểm thử
```sh
node tests/test.cjs
node tests/integration.cjs
node tests/native-bridge.cjs
```
