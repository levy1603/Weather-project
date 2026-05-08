# Weather App

Weather App là một ứng dụng thời tiết full-stack nhẹ, gồm:

- `server`: API Express chuẩn hoá dữ liệu thời tiết và geocoding từ Open-Meteo
- `client`: giao diện tĩnh HTML/CSS/Vanilla JS có tích hợp bản đồ Leaflet

Ứng dụng tập trung vào trải nghiệm chạy local nhanh và gọn:

- tìm thành phố bằng tên
- chọn vị trí trực tiếp trên bản đồ
- xem thời tiết hiện tại
- xem dự báo 7 ngày
- chuyển đổi giữa `metric` và `imperial`
- đổi theme sáng/tối

## Kiến trúc

Trình duyệt gọi vào server Express nội bộ, sau đó server gọi tiếp đến Open-Meteo.

```text
client -> server -> Open-Meteo APIs
```

Server có thêm cơ chế cache trong bộ nhớ để giảm số lần gọi API bên ngoài.



## Yêu cầu

- Khuyến nghị Node.js 18 trở lên
- npm

## Cài đặt



```bash
cd server
npm install

cd ../client
npm install
```

## Chạy ứng dụng

Chạy cả client và server cùng lúc:

```bash
npm run dev
```



## Biến môi trường

Tạo file `server/.env` dựa trên `server/.env.example`:

```env
PORT=5174
CACHE_TTL_SECONDS=120
```

Ghi chú:

- `PORT` dùng để đổi cổng chạy của API server
- `CACHE_TTL_SECONDS` xác định thời gian lưu cache cho dữ liệu thời tiết và geocoding

## Tài liệu API

### `GET /api/health`

Endpoint kiểm tra trạng thái hoạt động của server.

Ví dụ:

```bash
curl http://localhost:5174/api/health
```

Phản hồi:

```json
{ "ok": true }
```

### `GET /api/cities?q=saigon&limit=5`

Tìm kiếm thành phố bằng Open-Meteo geocoding.

Ví dụ:

```bash
curl "http://localhost:5174/api/cities?q=saigon&limit=5"
```

Ví dụ phản hồi:

```json
[
  {
    "id": "1566083",
    "name": "Ho Chi Minh City",
    "country": "Vietnam",
    "admin1": "Ho Chi Minh City",
    "lat": 10.77584,
    "lon": 106.701755,
    "timezone": "Asia/Ho_Chi_Minh"
  }
]
```

### `GET /api/reverse?lat=10.776&lon=106.700`

Reverse geocoding cho một cặp toạ độ latitude/longitude.

Ví dụ:

```bash
curl "http://localhost:5174/api/reverse?lat=10.776&lon=106.700"
```

Ví dụ phản hồi:

```json
{
  "name": "Ho Chi Minh City",
  "admin1": "Ho Chi Minh City",
  "country": "Vietnam",
  "timezone": "Asia/Ho_Chi_Minh",
  "lat": 10.77584,
  "lon": 106.701755
}
```

### `GET /api/weather?lat=10.776&lon=106.700&unit=metric&tz=Asia/Ho_Chi_Minh`

Trả về thời tiết hiện tại và dự báo 7 ngày.

Tham số query:

- `lat`: vĩ độ
- `lon`: kinh độ
- `unit`: `metric` hoặc `imperial`
- `tz`: tên timezone hoặc `auto`

Ví dụ:

```bash
curl "http://localhost:5174/api/weather?lat=10.776&lon=106.700&unit=metric&tz=Asia/Ho_Chi_Minh"
```

Ví dụ cấu trúc phản hồi:

```json
{
  "latitude": 10.78,
  "longitude": 106.7,
  "timezone": "Asia/Ho_Chi_Minh",
  "unit": "metric",
  "current": {
    "temperature": 31.2,
    "feels_like": 36.1,
    "humidity": 68,
    "wind_speed": 14.4,
    "weather_code": 1,
    "time": "2026-05-08T13:00"
  },
  "daily": [
    {
      "date": "2026-05-08",
      "t_max": 33.4,
      "t_min": 27.6,
      "wind_max": 20.1,
      "precip": 1.2,
      "code": 1
    }
  ]
}
```

## Cách client hoạt động

Frontend sẽ:

- giữ thông tin thành phố, toạ độ, đơn vị và timezone trong form
- lấy gợi ý khi người dùng gõ tên thành phố
- cập nhật toạ độ khi click lên bản đồ
- gọi API thời tiết sau khi submit form
- hiển thị thời tiết hiện tại và dự báo 7 ngày

Bản đồ dùng Leaflet và tự đổi tile theo theme đang chọn.

## Dịch vụ bên ngoài

Ứng dụng này phụ thuộc vào Open-Meteo cho:

- dữ liệu dự báo thời tiết
- tìm kiếm thành phố
- reverse geocoding

Cấu hình hiện tại không cần API key.

## Ghi chú phát triển

- Client hiện đang trỏ cố định đến `http://localhost:5174` trong `client/app.js`.
- Nếu deploy production, nên chuyển API base URL này sang cấu hình động.
- Server dùng cache trong bộ nhớ, nên cache sẽ mất khi process khởi động lại.
- Project hiện không có database.

## License

Chưa khai báo.
