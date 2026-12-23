// Weather from Open-Meteo (free, no API key). Refreshes every 20 minutes.
const { EventEmitter } = require('events');
const { net } = require('electron');

class WeatherService extends EventEmitter {
  constructor() {
    super();
    this.timer = null;
    this.state = null;
    this.location = null;
    this.units = 'c';
  }

  configure(location, units) {
    const changed = JSON.stringify(location) !== JSON.stringify(this.location) || units !== this.units;
    this.location = location;
    this.units = units;
    if (changed && this.timer) this.refresh();
  }

  start() {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => this.refresh(), 20 * 60 * 1000);
  }

  stop() { clearInterval(this.timer); this.timer = null; }

  async refresh() {
    if (!this.location) {
      this.state = { needsLocation: true };
      this.emit('update', this.state);
      return;
    }
    const { lat, lon } = this.location;
    const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
      latitude: lat, longitude: lon, timezone: 'auto', forecast_days: '7',
      current: 'temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,cloud_cover,visibility',
      hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum',
      temperature_unit: this.units === 'f' ? 'fahrenheit' : 'celsius',
      wind_speed_unit: this.units === 'f' ? 'mph' : 'kmh',
    });
    try {
      const res = await net.fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      this.state = shape(j, this.location, this.units);
      this.state.air = await this.air(lat, lon);
    } catch (err) {
      // keep showing the last good forecast if we have one
      this.state = this.state && !this.state.needsLocation && !this.state.error
        ? { ...this.state, stale: true } : { error: String(err.message || err) };
      // offline at boot is common (Wi-Fi not up yet): try again soon instead of in 20 minutes
      clearTimeout(this.retry);
      this.retry = setTimeout(() => this.timer && this.refresh(), 60 * 1000);
    }
    this.emit('update', this.state);
  }

  /** Air quality and UV (separate Open-Meteo endpoint). Optional: the weather still shows if this fails. */
  async air(lat, lon) {
    const url = 'https://air-quality-api.open-meteo.com/v1/air-quality?' + new URLSearchParams({
      latitude: lat, longitude: lon, timezone: 'auto',
      current: 'european_aqi,us_aqi,pm2_5,pm10,uv_index,ozone',
    });
    try {
      const res = await net.fetch(url);
      if (!res.ok) return null;
      const c = (await res.json()).current || {};
      const r = v => (typeof v === 'number' ? Math.round(v) : null);
      return { aqi: r(c.european_aqi), usAqi: r(c.us_aqi), pm25: r(c.pm2_5), pm10: r(c.pm10), ozone: r(c.ozone), uv: typeof c.uv_index === 'number' ? +c.uv_index.toFixed(1) : null };
    } catch {
      return null;
    }
  }

  async search(query) {
    const q = String(query || '').trim();
    if (q.length < 2) return [];
    const url = 'https://geocoding-api.open-meteo.com/v1/search?' +
      new URLSearchParams({ name: q, count: '6', language: 'en', format: 'json' });
    try {
      const res = await net.fetch(url);
      const j = await res.json();
      return (j.results || []).map(r => ({
        name: r.name, admin: r.admin1 || '', country: r.country || '', lat: r.latitude, lon: r.longitude,
      }));
    } catch {
      return [];
    }
  }
}

const round = v => (typeof v === 'number' ? Math.round(v) : null);

function shape(j, location, units) {
  const c = j.current || {};
  const d = j.daily || {};
  const h = j.hourly || {};
  // hourly: next 6 hours starting with the current hour (times are local to the location)
  const nowLocal = c.time ? c.time.slice(0, 13) : null;
  let start = h.time ? h.time.findIndex(t => t.slice(0, 13) === nowLocal) : -1;
  if (start < 0) start = 0;
  const hourly = (h.time || []).slice(start + 1, start + 7).map((t, i) => ({
    time: t, temp: Math.round(h.temperature_2m[start + 1 + i]), code: h.weather_code[start + 1 + i], isDay: !!h.is_day[start + 1 + i],
  }));
  // the next 24 hours, starting now, for the temperature chart
  const next24 = (h.time || []).slice(start, start + 25).map((t, i) => ({
    time: t, temp: +h.temperature_2m[start + i].toFixed(1), code: h.weather_code[start + i], isDay: !!h.is_day[start + i],
    rain: h.precipitation_probability ? h.precipitation_probability[start + i] ?? 0 : 0,
  }));
  const daily = (d.time || []).map((t, i) => ({
    date: t, code: d.weather_code[i], max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]),
  }));
  return {
    location: location.name,
    units,
    temp: Math.round(c.temperature_2m),
    feels: Math.round(c.apparent_temperature),
    code: c.weather_code,
    isDay: !!c.is_day,
    humidity: c.relative_humidity_2m,
    wind: Math.round(c.wind_speed_10m),
    windUnit: units === 'f' ? 'mph' : 'km/h',
    windDir: c.wind_direction_10m ?? null,         // degrees, where the wind comes from
    gusts: round(c.wind_gusts_10m),
    pressure: round(c.pressure_msl),
    clouds: c.cloud_cover ?? null,
    visibility: c.visibility ?? null,              // metres
    rainToday: d.precipitation_sum ? d.precipitation_sum[0] : null, // mm
    sunrise: d.sunrise ? d.sunrise[0] : null,       // local time at the location, "YYYY-MM-DDTHH:MM"
    sunset: d.sunset ? d.sunset[0] : null,
    tomorrowSunrise: d.sunrise ? d.sunrise[1] : null,
    localTime: c.time || null,
    utcOffset: j.utc_offset_seconds || 0,
    high: daily[0] ? daily[0].max : null,
    low: daily[0] ? daily[0].min : null,
    hourly,
    next24,
    daily,
    fetchedAt: Date.now(),
  };
}

module.exports = new WeatherService();
