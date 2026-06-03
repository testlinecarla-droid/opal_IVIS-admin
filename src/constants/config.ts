/**
 * App-wide configuration from environment variables
 */
export const ENV_CONFIG = {
  API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4780/api',
  APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || 'Ivis Opal',
  IS_DEV: process.env.NODE_ENV === 'development',
  IS_PROD: process.env.NODE_ENV === 'production',
} as const;
