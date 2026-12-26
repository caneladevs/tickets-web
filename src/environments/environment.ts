/**
 * Configuración de la web. La API se consume por ruta relativa (`/api`): en `ng serve` la proxya
 * `proxy.conf.json` al backend local y en producción la resuelve Caddy en el mismo origen, así
 * las cookies httpOnly son siempre first-party. `BrandService` puede pisar estos valores en
 * runtime con `assets/config.json`.
 */
export const environment = {
  production: false,
  url: '/api',
  recaptchaSiteKey: '',
  googleAnalytics: '',
  googleClientId: '',
};
