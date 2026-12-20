/**
 * Konfigurasi Koneksi Tunggal Backend Google Apps Script (Google Sheets & Drive).
 *
 * Cara menghubungkan (pilih salah satu):
 * 1. Rekomendasi Live (Cloudflare Pages / Workers & GitHub):
 *    Tambahkan Environment Variable / Secret: VITE_GAS_URL (dan opsional VITE_GAS_SECRET).
 * 2. Atau tempel langsung URL Web App (/exec) pada DEFAULT_GAS_URL di bawah ini.
 */
export const DEFAULT_GAS_URL = '';
export const DEFAULT_GAS_SECRET = '';

export const GAS_WEBAPP_URL = (import.meta.env.VITE_GAS_URL || DEFAULT_GAS_URL || '').trim();
export const GAS_API_SECRET = (import.meta.env.VITE_GAS_SECRET || DEFAULT_GAS_SECRET || '').trim();
export const HAS_CLOUD_BACKEND = Boolean(GAS_WEBAPP_URL);
