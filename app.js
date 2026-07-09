// ============================================================
//  Weather App v2 — app.js
//  Uses OpenWeatherMap API for accurate real-time weather
//  matching Google's weather data (same data source).
//  Supports cities, towns, villages, and remote localities.
// ============================================================

// ── OpenWeatherMap API Key ──────────────────────────────────
// Get your free key at https://openweathermap.org/api
const OWM_API_KEY = 'your_openweathermap_api_key_here';
// ────────────────────────────────────────────────────────────

let currentUnit = 'C';
let lastLat     = null;
let lastLon     = null;
let lastCityOverride    = '';
let lastCountryOverride = '';
let lastStateOverride   = '';

// ── Clock ──────────────────────────────────────────────────
function updateClock() {
  const now  = new Date();
  const date = now.toLocaleDateString('en-US', { weekday:'short', day:'numeric', month:'short', year:'numeric' });
  const time = now.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
  document.getElementById('datetime').innerHTML = `${date}<br>${time}`;
}
setInterval(updateClock, 1000);
updateClock();

// ── Enter key support ──────────────────────────────────────
document.getElementById('searchInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') searchCity();
});

// ── Unit toggle ────────────────────────────────────────────
function setUnit(unit) {
  currentUnit = unit;
  document.getElementById('btnC').classList.toggle('active', unit === 'C');
  document.getElementById('btnF').classList.toggle('active', unit === 'F');
  if (lastLat !== null) fetchWeather(lastLat, lastLon, lastCityOverride, lastCountryOverride, lastStateOverride);
}

// ── Geolocation ────────────────────────────────────────────
function getLocation() {
  showError('');
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }
  showLoader(true);
  navigator.geolocation.getCurrentPosition(
    async pos => {
      lastLat = pos.coords.latitude;
      lastLon = pos.coords.longitude;
      lastCityOverride    = '';
      lastCountryOverride = '';
      lastStateOverride   = '';
      fetchWeather(lastLat, lastLon, '', '', '');
    },
    () => {
      showLoader(false);
      showError('Location access denied. Please search manually.');
    }
  );
}

// ── Search by city / town / village name ───────────────────
async function searchCity() {
  const input = document.getElementById('searchInput').value.trim();
  if (!input) { showError('Please enter a city, town, or village name.'); return; }
  showError('');
  showLoader(true);

  try {
    // OWM Geocoding API — supports cities, towns, villages worldwide
    const geoRes = await fetch(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(input)}&limit=5&appid=${OWM_API_KEY}`
    ).then(r => r.json());

    if (!geoRes || geoRes.length === 0) {
      // Fallback: try Open-Meteo geocoding for very small localities
      const fallback = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(input)}&count=5&language=en&format=json`
      ).then(r => r.json());

      if (!fallback.results || fallback.results.length === 0) {
        showError('Location not found. Try adding country/state (e.g. "Khed, Maharashtra").');
        showLoader(false);
        return;
      }

      const place = fallback.results[0];
      lastLat             = place.latitude;
      lastLon             = place.longitude;
      lastCityOverride    = place.name;
      lastCountryOverride = place.country_code || '';
      lastStateOverride   = place.admin1       || '';
    } else {
      const place = geoRes[0];
      lastLat             = place.lat;
      lastLon             = place.lon;
      lastCityOverride    = place.local_names?.en || place.name;
      lastCountryOverride = place.country || '';
      lastStateOverride   = place.state   || '';
    }

    fetchWeather(lastLat, lastLon, lastCityOverride, lastCountryOverride, lastStateOverride);
  } catch {
    showError('Network error. Check your connection.');
    showLoader(false);
  }
}

// ── Main weather fetch (OpenWeatherMap — same as Google) ───
async function fetchWeather(lat, lon, cityName, countryCode, stateName) {
  showLoader(true);
  const units = currentUnit === 'C' ? 'metric' : 'imperial';
  const u  = currentUnit === 'C' ? '°C' : '°F';
  const su = currentUnit === 'C' ? 'm/s' : 'mph';

  try {
    // Current weather
    const currentURL =
      `https://api.openweathermap.org/data/2.5/weather` +
      `?lat=${lat}&lon=${lon}&units=${units}&appid=${OWM_API_KEY}`;

    // 5-day / 3-hour forecast
    const forecastURL =
      `https://api.openweathermap.org/data/2.5/forecast` +
      `?lat=${lat}&lon=${lon}&units=${units}&appid=${OWM_API_KEY}`;

    const [current, forecast] = await Promise.all([
      fetch(currentURL).then(r => r.json()),
      fetch(forecastURL).then(r => r.json())
    ]);

    if (current.cod && current.cod !== 200) {
      showError('Weather data unavailable for this location. Try a nearby city.');
      showLoader(false);
      return;
    }

    // Resolve display name
    // Use OWM's own city name if we don't have one from geocoding
    let displayCity    = cityName    || current.name;
    let displayCountry = countryCode || current.sys?.country || '';
    let displayState   = stateName   || '';

    // For very small places OWM returns nearest city — show original search name
    if (cityName) displayCity = cityName;

    // ── Populate current weather ──────────────────────────
    document.getElementById('cityName').textContent    = displayCity    || 'Your Location';
    document.getElementById('weatherDesc').textContent = capitalize(current.weather[0].description);
    document.getElementById('tempMain').textContent    = `${Math.round(current.main.temp)}${u}`;
    document.getElementById('feelsLike').textContent   = `${Math.round(current.main.feels_like)}${u}`;
    document.getElementById('humidity').textContent    = `${current.main.humidity}%`;
    document.getElementById('windSpeed').textContent   = `${current.wind.speed.toFixed(1)} ${su}`;
    document.getElementById('visibility').textContent  =
      current.visibility != null ? `${(current.visibility / 1000).toFixed(1)} km` : 'N/A';
    document.getElementById('pressure').textContent    = `${current.main.pressure} hPa`;
    document.getElementById('cloudiness').textContent  = `${current.clouds.all}%`;
    document.getElementById('mainCondition').textContent = current.weather[0].main;
    document.getElementById('tempMin').textContent     = `${Math.round(current.main.temp_min)}${u}`;
    document.getElementById('tempMax').textContent     = `${Math.round(current.main.temp_max)}${u}`;

    // Country + state subtitle
    let subtitle = displayCountry;
    if (displayState && displayState !== displayCity) subtitle += `  ·  ${displayState}`;
    document.getElementById('countryName').textContent = subtitle;

    // Sunrise / Sunset (in local timezone of the searched place)
    const tzOffset = current.timezone; // seconds offset from UTC
    document.getElementById('sunrise').textContent = utcToLocal(current.sys.sunrise, tzOffset);
    document.getElementById('sunset').textContent  = utcToLocal(current.sys.sunset,  tzOffset);

    // Weather icon (official OWM icon — matches Google)
    const iconCode = current.weather[0].icon;
    document.getElementById('weatherIcon').src =
      `https://openweathermap.org/img/wn/${iconCode}@4x.png`;

    applyTheme(current.weather[0].main, current.weather[0].icon);
    renderForecast(forecast, u, tzOffset);

    document.getElementById('mainContent').style.display = 'block';

  } catch (err) {
    showError('Failed to fetch weather data. Please try again.');
    console.error(err);
  }

  showLoader(false);
}

// ── Convert UTC unix timestamp to local time of searched city
function utcToLocal(unixSec, tzOffsetSec) {
  const d = new Date((unixSec + tzOffsetSec) * 1000);
  const h = d.getUTCHours().toString().padStart(2, '0');
  const m = d.getUTCMinutes().toString().padStart(2, '0');
  const ampm = d.getUTCHours() < 12 ? 'AM' : 'PM';
  const h12  = d.getUTCHours() % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

// ── 5-Day Forecast (one reading per day at ~noon) ──────────
function renderForecast(forecast, u, tzOffset) {
  const grid = document.getElementById('forecastGrid');
  grid.innerHTML = '';

  // Group by day — pick the entry closest to noon local time
  const byDay = {};
  forecast.list.forEach(item => {
    // Convert to local date of searched location
    const localDate = new Date((item.dt + tzOffset) * 1000);
    const key = localDate.toISOString().slice(0, 10); // YYYY-MM-DD
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(item);
  });

  const days = Object.keys(byDay).slice(0, 5);
  days.forEach((day, i) => {
    const entries = byDay[day];
    // Pick entry closest to noon
    const noon = entries.reduce((a, b) => {
      const ah = new Date((a.dt + tzOffset) * 1000).getUTCHours();
      const bh = new Date((b.dt + tzOffset) * 1000).getUTCHours();
      return Math.abs(ah - 12) < Math.abs(bh - 12) ? a : b;
    });

    const label = new Date((noon.dt + tzOffset) * 1000).toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
    });
    const icon = noon.weather[0].icon;
    const desc = capitalize(noon.weather[0].description);

    // Min/max across the whole day
    const maxT = Math.round(Math.max(...entries.map(e => e.main.temp_max)));
    const minT = Math.round(Math.min(...entries.map(e => e.main.temp_min)));

    const card = document.createElement('div');
    card.className = 'forecast-card';
    card.style.animationDelay = `${i * 0.08}s`;
    card.innerHTML = `
      <div class="forecast-day">${label}</div>
      <img class="forecast-icon" src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="${desc}" />
      <div class="forecast-desc">${desc}</div>
      <div class="forecast-temps">
        <span class="forecast-max">${maxT}${u}</span>
        <span class="forecast-min">${minT}${u}</span>
      </div>`;
    grid.appendChild(card);
  });
}

// ── Dynamic background theme ───────────────────────────────
function applyTheme(main, iconCode) {
  const bg = document.getElementById('bgLayer');
  bg.className = 'bg-layer';
  const isNight = iconCode && iconCode.endsWith('n');

  if (isNight)              { bg.classList.add('theme-night');   return; }
  if (main === 'Clear')     { bg.classList.add('theme-sunny');   return; }
  if (main === 'Clouds')    { bg.classList.add('theme-cloudy');  return; }
  if (main === 'Rain' || main === 'Drizzle') { bg.classList.add('theme-rainy'); return; }
  if (main === 'Snow')      { bg.classList.add('theme-snow');    return; }
  if (main === 'Thunderstorm') { bg.classList.add('theme-thunder'); return; }
}

// ── Helpers ────────────────────────────────────────────────
function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function showLoader(show) {
  document.getElementById('loader').style.display      = show ? 'block' : 'none';
  if (show) document.getElementById('mainContent').style.display = 'none';
}

function showError(msg) {
  document.getElementById('errorMsg').textContent = msg;
}

// ── Auto-load on page open ─────────────────────────────────
window.addEventListener('load', () => {
  if (navigator.geolocation) getLocation();
});
