export function convertWaterCmToDisplay(waterCm, unit) {
  const num = Number(waterCm);
  if (Number.isNaN(num)) {
    return '0';
  }
  if (unit === 'm') {
    return (num / 100).toFixed(2);
  }
  return String(num);
}

export function convertDisplayToWaterCm(displayValue, unit) {
  const num = Number(displayValue);
  if (Number.isNaN(num)) {
    return Number.NaN;
  }
  if (unit === 'm') {
    return Math.round(num * 10000) / 100;
  }
  return Math.round(num * 100) / 100;
}

export function validateTelemetryInput({
  rainfall_mm,
  water_level_cm,
  battery_pct,
  token,
}) {
  const errors = [];

  if (!token || !String(token).trim()) {
    errors.push('Token perangkat wajib diisi sebelum mengirim data sensor.');
  }

  const rain = Number(rainfall_mm);
  if (rainfall_mm === '' || rainfall_mm === null || Number.isNaN(rain) || rain < 0) {
    errors.push('Curah hujan (rainfall_mm) harus bernilai >= 0.');
  }

  const water = Number(water_level_cm);
  if (water_level_cm === '' || water_level_cm === null || Number.isNaN(water) || water < 0) {
    errors.push('Tinggi muka air (water_level_cm) harus bernilai >= 0.');
  }

  let battery = null;
  if (battery_pct !== '' && battery_pct !== null && battery_pct !== undefined) {
    const parsedBatt = Number(battery_pct);
    if (!Number.isInteger(parsedBatt) || parsedBatt < 0 || parsedBatt > 100) {
      errors.push('Baterai (battery_pct) harus bilangan bulat antara 0 sampai 100.');
    } else {
      battery = parsedBatt;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    payload:
      errors.length === 0
        ? {
            rainfall_mm: Math.round(rain * 100) / 100,
            water_level_cm: Math.round(water * 100) / 100,
            battery_pct: battery,
          }
        : null,
  };
}

export function computeFluctuatedReadings(station, rng = Math.random) {
  const baseRain = Number(station?.last_rainfall_mm ?? 0);
  const baseWater = Number(station?.last_water_level_cm ?? 65);
  const baseBattery =
    station?.last_battery_pct !== null && station?.last_battery_pct !== undefined
      ? Number(station.last_battery_pct)
      : 95;
  const clampedBattery = Math.min(100, Math.max(0, Math.round(baseBattery)));

  if (station?.flatline_locked) {
    return {
      rainfall_mm: Math.max(0, Math.round(baseRain * 100) / 100),
      water_level_cm: Math.max(0, Math.round(baseWater * 100) / 100),
      battery_pct: clampedBattery,
    };
  }

  const rainDelta = (rng() * 1.6 - 0.8);
  const waterDelta = (rng() * 6.0 - 3.0);

  const nextRain = Math.max(0, Math.round((baseRain + rainDelta) * 100) / 100);
  const nextWater = Math.max(0, Math.round((baseWater + waterDelta) * 100) / 100);

  return {
    rainfall_mm: nextRain,
    water_level_cm: nextWater,
    battery_pct: clampedBattery,
  };
}
