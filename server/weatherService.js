import axios from "axios";
import NodeCache from "node-cache";

const ttlSeconds = Number(process.env.CACHE_TTL_SECONDS || 120);
const cache = new NodeCache({ stdTTL: ttlSeconds, useClones: false });

/**
 * Gọi Open-Meteo: https://open-meteo.com
 * - Không cần API key.
 * - Trả về: hiện tại (temperature, windspeed, weathercode) + daily 7 ngày.
 */
export async function getWeather({ lat, lon, unit = "metric", tz = "auto" }) {
  const cacheKey = `${lat},${lon},${unit},${tz}`;
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  // Đơn vị: metric -> Celsius; imperial -> Fahrenheit
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_sum",
    timezone: tz === "auto" ? "auto" : tz
  });

  if (unit === "imperial") {
    params.set("temperature_unit", "fahrenheit");
    params.set("wind_speed_unit", "mph");
  } else {
    params.set("temperature_unit", "celsius");
    params.set("wind_speed_unit", "kmh");
  }

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const { data } = await axios.get(url, { timeout: 10_000 });

  // Chuẩn hoá dữ liệu gọn để client dùng
  const normalized = {
    latitude: data.latitude,
    longitude: data.longitude,
    timezone: data.timezone,
    unit,
    current: {
      temperature: data.current?.temperature_2m,
      feels_like: data.current?.apparent_temperature,
      humidity: data.current?.relative_humidity_2m,
      wind_speed: data.current?.wind_speed_10m,
      weather_code: data.current?.weather_code,
      time: data.current?.time
    },
    daily: (data.daily?.time || []).map((d, i) => ({
      date: d,
      t_max: data.daily.temperature_2m_max?.[i],
      t_min: data.daily.temperature_2m_min?.[i],
      wind_max: data.daily.wind_speed_10m_max?.[i],
      precip: data.daily.precipitation_sum?.[i],
      code: data.daily.weather_code?.[i]
    }))
  };

  cache.set(cacheKey, normalized);
  return normalized;
}
// === Thêm bên dưới export getWeather(...) hiện có ===
export async function searchCity(q, limit = 5) {
  const key = `city:${q}:${limit}`;
  const cached = cache.get(key);
  if (cached) return cached;

  // Open-Meteo Geocoding API: https://geocoding-api.open-meteo.com
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=${limit}&language=vi&format=json`;

  const { data } = await axios.get(url, { timeout: 10_000 });
  const results = (data?.results || []).map((x) => ({
  id: `${x.id}`,
  name: x.name,
  country: x.country,
  admin1: x.admin1,
  // làm tròn 6 số thập phân để tránh “dư số”
  lat: Number(x.latitude.toFixed(6)),
  lon: Number(x.longitude.toFixed(6)),
  timezone: x.timezone
}));


  cache.set(key, results);
  return results;
}
export async function reverseGeocode(lat, lon) {
  const key = `rev:${lat},${lon}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const url = `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&language=vi&format=json`;
  const { data } = await axios.get(url, { timeout: 10_000 });

  const r = (data?.results?.[0]) || {};
  const res = {
    name: r.name,
    admin1: r.admin1,
    country: r.country,
    timezone: r.timezone || "auto",
    lat: Number((r.latitude ?? lat).toFixed(6)),
    lon: Number((r.longitude ?? lon).toFixed(6)),
  };

  cache.set(key, res);
  return res;
}
