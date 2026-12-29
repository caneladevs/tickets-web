# tickets-web

Web pública de compra de entradas de CANELATICKETS. Angular 21 standalone y zoneless, PrimeNG 21. Las convenciones completas están en `../tickets-backend/CLAUDE.md`; este repo tiene un `CLAUDE.md` corto que apunta allá.

## Requisitos

- Node 26 (`.nvmrc`; `nvm use`) y pnpm 12 (`packageManager` en `package.json`).
- La API (`tickets-backend`) corriendo en `http://localhost:3001`: en desarrollo `proxy.conf.json` proxya `/api` hacia allá, así las cookies httpOnly son first-party.
- Angular y PrimeNG quedan fijos en 21: PrimeNG 22 pasa a licencia comercial y exige Angular 22. Dependabot ignora esos majors.

## Comandos

```bash
pnpm install
pnpm start                      # http://localhost:4300
pnpm build                      # dist/tickets-web/browser
pnpm test --watch=false         # Vitest
pnpm exec prettier --check "src/**/*.{ts,html,scss}"
```

## Configuración en runtime

`public/assets/config.json` (lo lee `BrandService` antes de la primera navegación): nombre y logo de la marca, email de contacto, `apiUrl` (si la API no está en el mismo origen), `recaptchaSiteKey`, `googleAnalytics`, `googleClientId` y `colores` para pisar tokens CSS. Lo que no está ahí sale de `src/environments/environment.ts`, que se versiona porque no tiene secretos.

## Estructura

```
src/app/
  app.config.ts            providers: router, HttpClient con interceptor de loader, PrimeNG (preset y traducción), reCAPTCHA v3, BrandService
  app.routes.ts            rutas públicas bajo PublicLayoutComponent (home, evento/:enlace, contacto, sesion, mi-perfil, compra, error)
  core/                    locale de PrimeNG en español y preset del tema
  interceptors/            loaderInterceptor
  shared/                  ServerService (única puerta HTTP), BrandService, RecaptchaService, LoaderService, layout público, guards
  views/                   una carpeta por pantalla; en F0 son placeholders
src/common/globals.ts      constantes públicas (estados de ubicación y venta); los ids definitivos salen de configuracion en F2
```

## Docker

`Dockerfile` compila la app y la sirve con Caddy en `:8080` (estáticos y fallback SPA). TLS y el enrutado de `/api` los hace el Caddy del borde definido en `tickets-backend/deploy/`.

### Vista previa al compartir un evento

WhatsApp, Facebook y similares no ejecutan la aplicación: leen el HTML que entrega el servidor. En `/evento/:enlace`, Caddy usa `docker/evento.html` para escribir en `index.html` el título, la descripción y la imagen que arma la API en `/api/publico/compartir/:enlace`.

- `API_URL` (por defecto `http://api:3001`) es la dirección interna de la API desde este contenedor.
- El backend necesita `WEB_URL` con el dominio público: de ahí salen las direcciones absolutas.
- Si la API no responde o el evento no existe, se entrega la página normal.
- Con `pnpm start` no se ve: el servidor de desarrollo no pasa por Caddy.
