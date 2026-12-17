export const MULTI_SENSOR_DAS1_CODES = ['DAS1-T01', 'DAS1-T02', 'DAS1-T03'];

export const LOW_BATTERY_PCT = 12;

export const NORMAL_BASELINE_READINGS = {
  rainfall_mm: 0,
  water_level_cm: 65,
  battery_pct: 95,
};

export const FLATLINE_FALLBACK_RAIN_MM = 12.5;
export const FLATLINE_FALLBACK_WATER_CM = 95;
export const FLATLINE_BURST_COUNT = 5;
export const FLATLINE_STEP_SECONDS = 10;

function roundTwo(value) {
  return Math.round(Number(value) * 100) / 100;
}

function resolveBattery(station) {
  if (station?.last_battery_pct === null || station?.last_battery_pct === undefined) {
    return NORMAL_BASELINE_READINGS.battery_pct;
  }
  return Math.min(100, Math.max(0, Math.round(Number(station.last_battery_pct))));
}

export function buildAwasReadingsForStation(station) {
  const t = station?.threshold_cache;
  const awasRain = Number(t?.awas_rain_mm ?? 55);
  const awasWater = Number(t?.awas_water_cm ?? 250);

  return {
    rainfall_mm: roundTwo(Math.max(65, awasRain + 10)),
    water_level_cm: roundTwo(Math.max(270, awasWater + 20)),
    battery_pct: resolveBattery(station),
  };
}

export function buildLowBatteryReadingsForStation(station) {
  return {
    rainfall_mm: roundTwo(Math.max(0, Number(station?.last_rainfall_mm ?? 0))),
    water_level_cm: roundTwo(Math.max(0, Number(station?.last_water_level_cm ?? NORMAL_BASELINE_READINGS.water_level_cm))),
    battery_pct: LOW_BATTERY_PCT,
  };
}

export function buildFlatlineBurstItems(
  station,
  nowMs = Date.now(),
  count = FLATLINE_BURST_COUNT,
  stepSeconds = FLATLINE_STEP_SECONDS
) {
  const currentRain = Number(station?.last_rainfall_mm ?? 0);
  const currentWater = Number(station?.last_water_level_cm ?? 0);

  const lockedRain = currentRain > 0 ? roundTwo(currentRain) : FLATLINE_FALLBACK_RAIN_MM;
  const lockedWater = currentWater > 0 ? roundTwo(currentWater) : FLATLINE_FALLBACK_WATER_CM;
  const batteryPct = resolveBattery(station);

  const readings = {
    rainfall_mm: lockedRain,
    water_level_cm: lockedWater,
    battery_pct: batteryPct,
  };

  const items = [];
  for (let i = 0; i < count; i += 1) {
    const offsetMs = (count - 1 - i) * stepSeconds * 1000;
    items.push({
      readings,
      recordedAt: new Date(nowMs - offsetMs).toISOString(),
    });
  }
  return { readings, items };
}

export function isStationModifiedFromNormal(station) {
  if (!station) {
    return false;
  }
  return (
    Number(station.last_rainfall_mm ?? 0) !== NORMAL_BASELINE_READINGS.rainfall_mm ||
    Number(station.last_water_level_cm ?? 65) !== NORMAL_BASELINE_READINGS.water_level_cm ||
    Number(station.last_battery_pct ?? 95) !== NORMAL_BASELINE_READINGS.battery_pct ||
    Boolean(station.flatline_locked)
  );
}
