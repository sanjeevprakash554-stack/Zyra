/*
 * Single Source of Truth for the Tool / Product Name.
 * Change NAME (or set VITE_APP_NAME in .env) and it updates across the entire app.
 */
const APP_NAME = import.meta.env.VITE_APP_NAME || 'Zyra';

export const BRAND = {
  NAME: APP_NAME,
  LOGO_LETTER: APP_NAME.charAt(0).toUpperCase(),
  TAGLINE: 'Organization & HR Portal',
  DEMO_DOMAIN: `${APP_NAME.toLowerCase().replace(/[^a-z0-9]/g, '')}.demo`,
};
