export const ENV = {
  API_HOST: import.meta.env.VITE_API_HOST || 'http://localhost:5000',
  APP_HOST: import.meta.env.VITE_APP_HOST || window.location.origin,
  DATA_MODE: import.meta.env.VITE_DATA_MODE || 'demo',
  WORKING_DAYS_PER_MONTH: Number(import.meta.env.VITE_WORKING_DAYS) || 26,
};
