const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

export const API_BASE_URL =
  env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const DEV_TOKEN_PREFIX =
  env.VITE_DEV_TOKEN_PREFIX || 'siagadas-dev';

export function buildDefaultDeviceToken(stationCode) {
  return `${DEV_TOKEN_PREFIX}-device-${stationCode.toLowerCase()}`;
}
