const $ = (sel) => document.querySelector(sel);
const fmt = (n, unit) => (n ?? "—") + (n == null ? "" : ` ${unit}`);

const currentEl = $("#current");
const dailyEl = $("#daily");
const errorEl = $("#error");

const API_BASE = "http://localhost:5174"; // server Express
// ===== THEME (Dark/Light) =====
const THEME_KEY = "weather.theme";
const themeBtn = document.querySelector("#themeBtn");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  if (themeBtn) themeBtn.textContent = theme === "light" ? "☀️ Light" : "🌙 Dark";
}

function getSystemTheme() {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}
// ===== MAP VISIBILITY TOGGLE =====
const MAP_VIS_KEY = "weather.map.visible";
const mapWrap = document.querySelector("#mapWrap");
const mapToggleBtn = document.querySelector("#mapToggleBtn");

function setMapVisible(visible) {
  if (!mapWrap) return;
  if (visible) {
    mapWrap.classList.remove("hidden");
    if (mapToggleBtn) mapToggleBtn.textContent = "Ẩn bản đồ";

    // Khởi tạo map nếu chưa có (lazy init)
    if (!map) {
      const lat0 = normCoord($("#lat").value) || 10.776;
      const lon0 = normCoord($("#lon").value) || 106.7;
      initMap(lat0, lon0);
    }

    // Khi vừa hiện lại, cần invalidateSize để Leaflet tính lại kích thước
    setTimeout(() => map && map.invalidateSize(), 50);
  } else {
    mapWrap.classList.add("hidden");
    if (mapToggleBtn) mapToggleBtn.textContent = "Hiện bản đồ";
  }
  localStorage.setItem(MAP_VIS_KEY, visible ? "1" : "0");
}

mapToggleBtn?.addEventListener("click", () => {
  const visible = !mapWrap.classList.contains("hidden");
  setMapVisible(!visible);
});

// ===== MAP =====
let map, marker, darkTiles, lightTiles;

function makeTile(url, attribution) {
  return L.tileLayer(url, { attribution, maxZoom: 19 });
}

function initMap(lat = 10.776, lon = 106.7) {
  if (map) return; // chỉ init 1 lần
  map = L.map('map', { center: [lat, lon], zoom: 11, zoomControl: true });

  // 2 bộ tile: dark/light để khớp theme
  darkTiles = makeTile(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap'
  );
  lightTiles = makeTile(
    "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap'
  );

  // Chọn layer theo theme hiện tại
  const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
  (currentTheme === "light" ? lightTiles : darkTiles).addTo(map);

  marker = L.marker([lat, lon], { draggable: false }).addTo(map);

  // Click trên bản đồ -> cập nhật lat/lon + marker + reverse tz + submit
  map.on('click', async (e) => {
    const { lat, lng } = e.latlng;
    const nlat = normCoord(lat), nlon = normCoord(lng);
    $("#lat").value = nlat;
    $("#lon").value = nlon;
    marker.setLatLng([nlat, nlon]);

    try {
      const res = await fetch(`${API_BASE}/api/reverse?lat=${nlat}&lon=${nlon}`);
      if (res.ok) {
        const info = await res.json();
        $("#tz").value = info.timezone || $("#tz").value;
        const cityInput = document.querySelector("#city");
        if (cityInput && info.name) {
          cityInput.value = `${info.name}${info.admin1 ? ", " + info.admin1 : ""} — ${info.country || ""}`.trim();
        }
      }
    } catch (_) { /* im lặng nếu reverse lỗi */ }

    // gọi luôn dữ liệu thời tiết
    $("#query-form").dispatchEvent(new Event("submit"));
  });
}
if (marker && map && typeof lat === "number" && typeof lon === "number") {
  marker.setLatLng([lat, lon]);
  map.setView([lat, lon], map.getZoom());
}

// Đồng bộ tile khi đổi theme
function setMapTheme(theme) {
  if (!map) return;
  if (theme === "light") {
    if (map.hasLayer(darkTiles)) map.removeLayer(darkTiles);
    if (!map.hasLayer(lightTiles)) lightTiles.addTo(map);
  } else {
    if (map.hasLayer(lightTiles)) map.removeLayer(lightTiles);
    if (!map.hasLayer(darkTiles)) darkTiles.addTo(map);
  }
}

// init: ưu tiên localStorage, nếu chưa có thì theo hệ thống
const initialTheme = localStorage.getItem(THEME_KEY) || getSystemTheme();
applyTheme(initialTheme);

// toggle
themeBtn?.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
setMapTheme(next);          // đổi tile dark/light
if (!mapWrap.classList.contains("hidden")) {
  setTimeout(() => map && map.invalidateSize(), 50);
}
});

// Số lẻ thập phân chuẩn cho lat/lon (đổi tùy ý)
const LATLON_DECIMALS = 6;

// Chuẩn hóa chuỗi số -> Number với dấu chấm, làm tròn N chữ số
function normCoord(value, decimals = LATLON_DECIMALS) {
  if (value == null) return "";
  // thay dấu phẩy -> chấm để tránh locale
  const n = Number.parseFloat(String(value).trim().replace(",", "."));
  if (Number.isNaN(n)) return "";
  return Number(n.toFixed(decimals));
}

const cityInput = $("#city");
const suggestEl = $("#city-suggest");

function debounce(fn, ms = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

function renderSuggest(items) {
  if (!items?.length) {
    suggestEl.classList.add("hidden");
    suggestEl.innerHTML = "";
    return;
  }
  suggestEl.innerHTML = items
    .map(
      (x) => `<li data-lat="${x.lat}" data-lon="${x.lon}" data-tz="${
        x.timezone
      }">
        <strong>${x.name}</strong>${x.admin1 ? `, ${x.admin1}` : ""} — ${
        x.country
      }
      </li>`
    )
    .join("");
  suggestEl.classList.remove("hidden");
}
const fetchSuggest = debounce(async (q) => {
  if (!q || q.length < 2) {
    renderSuggest([]);
    return;
  }
  try {
    const res = await fetch(
      `${API_BASE}/api/cities?q=${encodeURIComponent(q)}&limit=7`
    );
    const data = await res.json();
    renderSuggest(data);
  } catch (e) {
    console.error(e);
    renderSuggest([]);
  }
}, 350);

function codeToEmoji(code) {
  // map gọn cho minh hoạ
  const map = {
    0: "☀️",
    1: "🌤️",
    2: "⛅",
    3: "☁️",
    45: "🌫️",
    48: "🌫️",
    51: "🌦️",
    61: "🌧️",
    63: "🌧️",
    65: "🌧️",
    71: "❄️",
    80: "🌧️",
    95: "⛈️",
  };
  return map[code] || "🌡️";
}

function renderCurrent(d, unit) {
  currentEl.innerHTML = `
    <h2>Thời tiết hiện tại</h2>
    <div class="grid">
      <div class="tile"><strong>Nhiệt độ:</strong> ${fmt(
        d.temperature,
        unit === "metric" ? "°C" : "°F"
      )}</div>
      <div class="tile"><strong>Cảm giác:</strong> ${fmt(
        d.feels_like,
        unit === "metric" ? "°C" : "°F"
      )}</div>
      <div class="tile"><strong>Độ ẩm:</strong> ${fmt(d.humidity, "%")}</div>
      <div class="tile"><strong>Gió:</strong> ${fmt(
        d.wind_speed,
        unit === "metric" ? "km/h" : "mph"
      )}</div>
      <div class="tile"><strong>Mã thời tiết:</strong> ${
        d.weather_code
      } ${codeToEmoji(d.weather_code)}</div>
    </div>
    <small class="muted">Cập nhật: ${d.time || "—"}</small>
  `;
  currentEl.classList.remove("hidden");
}

function renderDaily(days, unit) {
  if (!days?.length) {
    dailyEl.classList.add("hidden");
    return;
  }
  const unitTemp = unit === "metric" ? "°C" : "°F";
  const unitWind = unit === "metric" ? "km/h" : "mph";
  dailyEl.innerHTML = `
    <h2>Dự báo 7 ngày</h2>
    <div class="grid">
      ${days
        .map(
          (x) => `
        <div class="tile">
          <div><strong>${x.date}</strong> ${codeToEmoji(x.code)}</div>
          <div>Tối đa: ${fmt(x.t_max, unitTemp)}</div>
          <div>Tối thiểu: ${fmt(x.t_min, unitTemp)}</div>
          <div>Gió max: ${fmt(x.wind_max, unitWind)}</div>
          <div>Mưa: ${fmt(x.precip, "mm")}</div>
        </div>`
        )
        .join("")}
    </div>
  `;
  dailyEl.classList.remove("hidden");
}

$("#query-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";

  const lat = normCoord($("#lat").value);
  const lon = normCoord($("#lon").value);

  const unit = $("#unit").value;
  const tz = $("#tz").value || "auto";

  try {
    const url = `${API_BASE}/api/weather?lat=${lat}&lon=${lon}&unit=${unit}&tz=${encodeURIComponent(
      tz
    )}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error((await res.json()).error || "Request failed");
    const data = await res.json();

    renderCurrent(data.current, data.unit);
    renderDaily(data.daily, data.unit);
  } catch (err) {
    console.error(err);
    errorEl.textContent = err.message || "Đã có lỗi xảy ra.";
  }
});
cityInput?.addEventListener("input", (e) => {
  fetchSuggest(e.target.value.trim());
});

document.addEventListener("click", (e) => {
  // click ngoài thì ẩn gợi ý
  if (!suggestEl.contains(e.target) && e.target !== cityInput) {
    suggestEl.classList.add("hidden");
  }
});

suggestEl.addEventListener("click", (e) => {
  const li = e.target.closest("li");
  if (!li) return;
  const lat = li.getAttribute("data-lat");
  const lon = li.getAttribute("data-lon");
  const tz = li.getAttribute("data-tz");

  // điền vào form & gọi ngay
  $("#lat").value = normCoord(lat);
  $("#lon").value = normCoord(lon);
  $("#tz").value = tz || $("#tz").value;

  // hiện tên đã chọn vào ô city
  cityInput.value = li.textContent.trim();

  suggestEl.classList.add("hidden");
  $("#query-form").dispatchEvent(new Event("submit"));
});
// document.addEventListener("DOMContentLoaded", () => {
//   const saved = localStorage.getItem(MAP_VIS_KEY);
//   // Mặc định: bật; nếu đã lưu "0" thì tắt
//   const shouldShow = saved !== "0";
//   setMapVisible(shouldShow);
// });

document.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem(MAP_VIS_KEY);
  // Mặc định: ẨN; chỉ hiện nếu người dùng đã bật trước đó (saved === "1")
  const shouldShow = saved === "1";
  setMapVisible(shouldShow);
});

// auto load lần đầu
$("#query-form").dispatchEvent(new Event("submit"));
