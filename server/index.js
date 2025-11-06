import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { getWeather, searchCity, reverseGeocode } from "./weatherService.js";


const app = express();
const PORT = process.env.PORT || 5174;

app.use(helmet());
app.use(cors({ origin: true }));
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
// GET /api/cities?q=saigon
app.get("/api/cities", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json([]);
    const list = await searchCity(q, Number(req.query.limit || 5));
    res.json(list);
  } catch (e) {
    console.error(e?.response?.data || e.message);
    res.status(500).json({ error: "Không tìm được thành phố" });
  }
});
// GET /api/reverse?lat=...&lon=...
app.get("/api/reverse", async (req, res) => {
  try {
    const lat = Number(req.query.lat), lon = Number(req.query.lon);
    if (Number.isNaN(lat) || Number.isNaN(lon)) return res.status(400).json({ error: "lat/lon không hợp lệ" });
    const info = await reverseGeocode(lat, lon);
    res.json(info);
  } catch (e) {
    console.error(e?.response?.data || e.message);
    res.status(500).json({ error: "Reverse geocoding lỗi" });
  }
});

/**
 * GET /api/weather?lat=...&lon=...&unit=metric|imperial&tz=Asia/Ho_Chi_Minh|auto
 */
app.get("/api/weather", async (req, res) => {
  try {
    const { lat, lon, unit = "metric", tz = "auto" } = req.query;
    if (!lat || !lon) {
      return res
        .status(400)
        .json({ error: "Thiếu lat/lon. Ví dụ: ?lat=10.776&lon=106.700" });
    }
    const data = await getWeather({
      lat: Number(lat),
      lon: Number(lon),
      unit,
      tz
    });
    res.json(data);
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Không lấy được dữ liệu thời tiết" });
  }
});

app.listen(PORT, () => {
  console.log(`Weather API server listening on http://localhost:${PORT}`);
});
