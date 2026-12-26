# CLAUDE.md

Este repo es `tickets-web`, la web pública de compra de entradas de CANELATICKETS (Angular 21 standalone, zoneless, signals, PrimeNG 21). La API está en `caneladevs/tickets-backend`, clonada al lado como `../tickets-backend`; arrancala primero.

Las convenciones completas viven en `../tickets-backend/CLAUDE.md` y en `../tickets-backend/.claude/skills/` (en especial `tickets-frontend-modulo` y `tickets-auth-permisos`). Leerlas antes de tocar código. La web vieja, fuente de verdad funcional, está en `../../ticketera/ticketera-web`.

## Comandos

```bash
pnpm install
pnpm start                      # http://localhost:4300, /api proxyado a localhost:3001 (proxy.conf.json)
pnpm build
pnpm test --watch=false
pnpm exec prettier --check "src/**/*.{ts,html,scss}"
```

## Reglas que aplican a todo cambio

- Misma infraestructura que el admin: `ServerService` same-origin a `/api`, sesión por cookie httpOnly, envelope sin `status`, `ServerService` agrega `status` desde el código HTTP.
- Vistas públicas: `home`, `evento/:enlace`, `compra` (ubicaciones, checkout, pendiente, finalizada, cancelada), `sesion` (login, registro, Google, recuperar clave), `perfil`, `contacto`. Las rutas de compra exigen sesión (`authGuard`).
- Identificadores en URLs: `uuid` o el `enlace` del evento; nunca `id`.
- reCAPTCHA v3 en registro, login, recuperación y contacto. Google Analytics por `assets/config.json`.
- Accesible y usable en celular primero: la mayoría de las compras son desde el teléfono.
- **No actualizar PrimeNG a 22 ni Angular a 22**: PrimeNG 22 pasa a licencia comercial.
- Sin marcas de herramienta de IA en commits ni PR (regla 19 del CLAUDE.md del backend).
