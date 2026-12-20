# ARCHITECTURE.md — Contrato Técnico (`personal-shopper-crm`)

> Documento de referencia para futuras sesiones de desarrollo. Describe el estado real del repositorio sin asumir convenciones externas.

---

## 1. Stack Exacto y Versiones

| Capa | Tecnología | Versión (`package.json`) |
|---|---|---|
| Framework | Next.js (App Router, `proxy.ts`) | `^16.4.6` |
| UI Runtime | React / React DOM | `^19.3.1` |
| Lenguaje | TypeScript (`strict`, `ignoreBuildErrors: false`) | `^5.7.2` |
| Estilos | Tailwind CSS + `class-variance-authority` + `clsx` + `tailwind-merge` + `lucide-react` | `^3.4.17` |
| Estado cliente | Zustand (`kanban.store.ts`, `order-builder.store.ts`) | `^5.0.2` |
| ORM / DB | Prisma + PostgreSQL (Neon en prod, Docker en dev) | `^6.2.1` |
| Validación | Zod | `^3.24.1` |
| Aritmética decimal | `decimal.js` (prohibido `Number` para dinero/tarifas) | `^10.4.3` |
| Auth / Crypto | `jose` (JWT HS256, Edge-compatible) + `bcryptjs` (12 rondas) | `^5.9.6` / `^2.4.3` |
| Correos | `nodemailer` (Gmail SMTP SSL `:465`) + Resend HTTP API (fallback) | `nodemailer` |
| Exportación Excel | `exceljs` (`.xlsx` nativo) + CSV `;` fallback | `exceljs` |
| Almacenamiento | Cloudinary API firmada (prod) / disco local `UPLOAD_DIR` (dev) | Nativo (`node:crypto`) |
| Testing | Vitest (`npm test` → 15 archivos, 76 tests) | `^2.1.8` |

> **Regla Next.js 16 (`AGENTS.md`):** `params` y `searchParams` en páginas/route handlers son siempre `Promise<...>` y deben resolverse con `await`. El middleware se define en `src/proxy.ts` (`export async function proxy`).

---

## 2. Estructura de Carpetas y Convenciones

```text
prisma/
  schema.prisma              # Fuente de verdad del modelo de datos (PostgreSQL)
  seed.ts / seed.prod.ts     # Seeds de desarrollo y producción
  upgrade-v*-to-v*.sql       # Migraciones SQL idempotentes (db:upgrade8 .. db:upgrade17)
src/
  proxy.ts                   # Guard grueso de rutas en Edge (/admin, /bodega, /portal, /login, /registro)
  app/
    admin/                   # Zona ADMIN: Resumen, Órdenes (Kanban/Lista/Detalle), Clientes, Pagos, Paquetes, Equipo, Ajustes, Ayuda
    bodega/                  # Zona WAREHOUSE (+ ADMIN): Recepción, Ficha cliente sin finanzas, Paquetes, Etiqueta 4×6" (ES/EN)
    portal/                  # Zona CLIENT: Panel principal, Pre-alertas, Cotizar WhatsApp, Detalle paquete/orden, Ayuda
    o/[token]/               # Portal público de orden por token sin contraseña (noindex, no-store, no-referrer)
    api/
      upload/route.ts        # POST multipart/form-data (ALL_ROLES, magic bytes, máx 8 MB)
      packages/export/       # GET manifiesto .xlsx / ?format=csv (WAREHOUSE_ROLES; sin columnas financieras para WAREHOUSE)
      files/[name]/route.ts  # GET archivos locales en dev (UUID, CSP sandbox)
  actions/                   # Server Actions ("use server") agrupadas por dominio (auth, orders, warehouse, clients, client-portal, payments, settings, users, etc.)
  services/                  # Lógica de lectura/escritura con Prisma reutilizable por páginas y actions (dashboard, package-list, client-logistics, order-totals, order-transitions, access-token, audit, origins, settings, whatsapp, tours)
  lib/                       # Módulos puros (sin Prisma ni Next) y utilidades de infraestructura (dal, session, auth-session, roles, errors, totals, package-pricing, package-flow, validators, storage, email, rate-limit, constants, tours)
  components/                # UI por dominio (ui/, layout/, auth/, bodega/, clients/, orders/, payments/, portal/, settings/, tour/, brand/, help/)
  stores/                    # Stores Zustand solo para estado interactivo local (kanban, order-builder)
tests/                       # Tests unitarios Vitest de módulos puros, validadores de seguridad e integridad de tours
```

### Convenciones de Nombres
- **Archivos:** `kebab-case` (`package-rate-calculator.tsx`, `client-logistics.service.ts`).
- **Componentes / Tipos:** `PascalCase`.
- **Server Actions / Helpers:** `camelCase` descriptivo por verbo (`registerPackage`, `updatePackagePaymentStatus`, `requestPackageDelivery`).
- **Servicios de datos:** sufijo `.service.ts` cuando encapsulan consultas Prisma o lógica de dominio con DB.
- **Separación puro vs. DB:** las reglas de negocio críticas (`totals.ts`, `package-pricing.ts`, `package-flow.ts`, `order-transitions.ts`, `roles.ts`) son puras para compartirse entre servidor, vista previa en cliente y Vitest.

---

## 3. Autenticación, Autorización y Sesiones

### Sesiones (`src/lib/session.ts`, `src/lib/auth-session.ts`, `src/actions/auth.ts`)
- **Cookie:** `ps_session` (`httpOnly: true`, `sameSite: "lax"`, `secure: true` en producción, `path: "/"`).
- **Formato:** JWT firmado con `HS256` (`jose`) usando `AUTH_SECRET` (mínimo 32 caracteres). Payload mínimo: `{ sub, role, name }`.
- **Duración:** 7 días (`ADMIN` y `CLIENT`); **12 horas** para `WAREHOUSE` (equipos compartidos).
- **Login único (`/login`):** mitiga enumeración por timing usando `DUMMY_BCRYPT_HASH` (12 rondas) y aplica doble rate limit (por IP y por correo). `sanitizeNextPath()` bloquea open redirects y verifica `canAccessPath(role, next)`.

### Autorización en 2 Capas (Defensa en Profundidad)
1. **Capa 1 — `src/proxy.ts` (filtro grueso Edge):** verifica firma del JWT y redirige a `/login` si no hay sesión o a `ROLE_HOME[role]` si entra a una zona ajena. **Nunca se confía solo en el proxy.**
2. **Capa 2 — `src/lib/dal.ts` (puerta real de autorización):**
   - `requireAdmin()` / `requireAdminPage()` y `requireRole(allowed)` / `requireRolePage(allowed)` están envueltas en `React.cache()`.
   - **Validan contra PostgreSQL en cada request** (`isActive`, `deletedAt === null` y `role` real): desactivar o eliminar un empleado revoca su acceso al instante aunque su cookie siga vigente.
   - Constantes de rol en `src/lib/roles.ts` (misma referencia para que `cache()` deduplicue): `ADMIN_ROLES`, `WAREHOUSE_ROLES` (`["WAREHOUSE", "ADMIN"]`), `CLIENT_ROLES`, `ALL_ROLES`.
- **Anti-IDOR:** todas las acciones y vistas de `CLIENT` filtran estrictamente por `clientId: me.id`.
- **Aislamiento financiero de `WAREHOUSE`:** los empleados de bodega nunca reciben precios de órdenes, pagos ni columnas financieras en `/api/packages/export`.
- **Acceso sin contraseña (`/o/[token]`):** `AccessToken` guarda únicamente `SHA-256` (`tokenHash`), expira en 60 días, verifica `purpose === "ORDER_ACCESS"` y `revokedAt === null`, y nunca selecciona `internalNotes` ni datos de empleados.

---

## 4. Flujo Estándar de Datos y Manejo de Errores

### Flujo Estándar (Mutaciones)
```text
UI (ActionForm / ActionButton / Client Component)
  → Server Action ("use server") envuelta en safe()
    → DAL: requireAdmin() / requireRole(...)
    → rateLimit(...) (en acciones expuestas/sensibles)
    → Validación Zod (formToObject() + schema.parse())
    → Reglas de negocio puras (assertTransition, assertPackageTransition, calculateTotals, resolvePackageQuote)
    → prisma.$transaction(async (tx) => { escritura ORM + recalcOrderTotals() + audit(tx, ...) })
    → Efectos secundarios post-commit: revalidatePath(...) + correos (await en Vercel Serverless)
  → ActionResult<T> → UI actualiza Toast / estado / router.refresh()
```

### Contrato de Respuestas y Errores (`src/lib/errors.ts`)
- Tipo único para todas las Server Actions:
  ```ts
  export type ActionResult<T extends object = {}> =
    | ({ ok: true } & T)
    | { ok: false; error: string };
  ```
- `safe(fn)` captura y normaliza errores sin filtrar trazas internas al cliente:
  - **Control de flujo Next.js** (`digest.startsWith("NEXT_")`, como `redirect()` / `notFound()`): se relanza intacto.
  - **`AppError(code, message)`**: devuelve `{ ok: false, error: e.message }` (códigos usados: `FORBIDDEN`, `AUTH`, `VALIDATION`, `GUARD`, `INVALID_TRANSITION`, `NOOP`, `NOT_FOUND`, `DUPLICATE`, `RATE_LIMIT`, `CONFIG`, `EMAIL`).
  - **`ZodError`**: devuelve el primer issue legible (`campo: mensaje`).
  - **Errores Prisma (`P2002`, etc.)**: se traducen manualmente a `AppError("DUPLICATE", ...)` dentro de la action antes de salir de `safe()`.
  - **Cualquier otro error**: se registra con `console.error("[action error]", e)` y devuelve mensaje genérico `"Ocurrió un error inesperado. Inténtalo de nuevo."`.
- **Route Handlers (`/api/*`)**: devuelven `NextResponse.json({ error }, { status: 400 | 401 | 429 | 500 })` o stream binario (`.xlsx`, `.csv`, archivo local).

---

## 5. Reglas Críticas de Negocio (Invariantes que NO Deben Romperse)

1. **Cero conversión entre monedas en Logística (`src/lib/package-pricing.ts`):**
   - Cada bodega cobra estrictamente en su moneda nativa: **Colombia en `€` por `KG`**, **China en `$` por `CBM`**, **Estados Unidos en `$` por `CUFT` (`ft³`)**.
   - **Nunca** se convierten euros a dólares ni se suman monedas distintas en un solo número; totales mixtos se muestran separados mediante `formatMultiCurrencyTotal(usd, eur)` (`"$X + €Y"`).
2. **Prioridad de tarifas en Paquetes (`resolvePackageQuote`):**
   1. Tarifa preferencial manual del paquete (`Package.ratePerKg`)
   2. Tarifa preferencial permanente del cliente para esa bodega (`ClientProfile.preferentialRates[origin]`)
   3. Tarifa general oficial de la bodega (`ShippingOrigin.ratePerKg`)
3. **Cálculo de Órdenes Personal Shopper (`src/lib/totals.ts`, `src/services/order-totals.ts`):**
   - Toda aritmética monetaria usa `Decimal` (`ROUND_HALF_UP`, 2 decimales).
   - Ítems en `REJECTED` o `UNAVAILABLE` se excluyen del subtotal.
   - `recalcOrderTotals(tx, orderId)` es la **única** fuente que escribe `subtotal`, `feeAmount`, `total`, `paidAmount` (suma solo `Payment` en `CONFIRMED`) y `balanceDue = max(total - paidAmount, 0)`.
   - Los pagos de órdenes **nunca se eliminan**: se rechazan (`REJECTED`) para conservar auditoría.
4. **Máquina de estados de Órdenes (`src/services/order-transitions.ts`):**
   - `DRAFT → QUOTED → APPROVED → PURCHASED → IN_TRANSIT → DELIVERED` (con `CANCELLED` reabrible a `DRAFT`).
   - Guardas obligatorias: `QUOTED` requiere ítems activos; `APPROVED` exige `paidAmount >= total * depositPercent / 100`; `PURCHASED` exige todos los ítems activos comprados; `DELIVERED` exige `balanceDue === 0`. Solo `APPROVED` y `DELIVERED` permiten `force: true` (con nota auditada).
5. **Máquina de estados de Paquetes (`src/lib/package-flow.ts`):**
   - `PRE_ALERT → RECEIVED_AT_WAREHOUSE → IN_TRANSIT → READY_FOR_PICKUP → DELIVERED`.
   - `WAREHOUSE` solo puede avanzar hacia adelante; `ADMIN` puede corregir en cualquier sentido.
   - Unicidad compuesta `@@unique([clientId, trackingCode])`: al registrar una guía que ya existía en `PRE_ALERT`, se **completa** ese registro en lugar de duplicarlo.
6. **Seguridad de archivos y exportación (`src/lib/storage.ts`, `src/app/api/packages/export/route.ts`):**
   - Validación real por **magic bytes** (JPG/PNG/WEBP/GIF/PDF, máx 8 MB) y validación estricta de URLs/claves contra `STORAGE_URL_RE` / `STORAGE_KEY_RE`.
   - Neutralización de inyección de fórmulas en Excel (`safeText` / `csvCell` para celdas que comienzan con `=`, `+`, `-`, `@`, `\t`, `\r`).
7. **Correos en Vercel Serverless (`src/lib/email.ts`, `src/actions/warehouse.ts`):**
   - Los envíos de correo (`sendPackageStatusEmail`, `sendPackagePaymentApprovedEmail`, `sendPackageDeliveryEmail`, `sendPaymentReminderEmail`) **deben ejecutarse con `await`** antes de retornar la Server Action, nunca `void`, o Vercel cierra la función antes de completar SMTP.
   - Prioridad de proveedor: Gmail SMTP (`GMAIL_USER` + `GMAIL_APP_PASSWORD`) → Resend (`RESEND_API_KEY`) → no-op silencioso.
8. **Tolerancia a migraciones pendientes (Zero-Downtime):**
   - Las consultas sobre columnas recientes (v14–v17: `pieces`, `paymentStatus`, `deliveryMethod`, `preferentialRates`) usan `try/catch` con fallback a `baseSelect` para no tumbar producción antes de correr el `db:upgradeN`.

---

## 6. Deuda Técnica e Inconsistencias Detectadas

1. **Rate limiter en memoria (`src/lib/rate-limit.ts`):** basado en `Map` por proceso; en Vercel Serverless no comparte estado entre instancias ni sobrevive cold starts. Migrar a Redis (Upstash) cuando aumente el tráfico.
2. **Migraciones manuales + proliferación de fallbacks `try/catch`:** se mantienen 11 archivos `prisma/upgrade-v*-to-v*.sql` sin Prisma Migrate y bloques duplicados `try/catch` en `package-list.service.ts`, `client-logistics.service.ts`, `portal/page.tsx`, `dashboard.service.ts` y `clients/[clientId]/page.tsx`. Una vez sincronizada producción, conviene adoptar `prisma migrate` y retirar fallbacks viejos.
3. **`src/actions/warehouse.ts` monolítico (~1.260 líneas):** concentra búsqueda de clientes, CRUD de paquetes, sub-paquetes, cambios de estado, pagos, lotes, entregas y recordatorios por correo. Conviene dividirlo en módulos por subdominio.
4. **Componente huérfano:** `src/components/bodega/print-label-button.tsx` dejó de usarse al introducirse `src/components/bodega/package-label-view.tsx` (etiqueta bilingüe ES/EN).
5. **Sesiones JWT sin revocación activa (`tokenVersion`):** cambiar contraseña (`changeMyPassword`, `resetClientPassword`, `resetWarehousePassword`) no invalida cookies JWT previamente emitidas hasta que expiran (12 h o 7 días).
6. **Campos legados de conversión en BD:** `Package.quotedUsd`, `Package.rateExchangeToUsd` y `ShippingOrigin.usdExchangeRate` siguen en `schema.prisma` y algunos selects pese a que la regla vigente prohíbe convertir `€ → $`.
7. **Archivos de marketing/propuesta en raíz del repo:** `Mockup-*.jpg`, `Propuesta-Plataforma-Web-GShop.pdf` y `mockups-redes/` están dentro del workspace; conviene ignorarlos o moverlos fuera del código fuente para mantener el repo liviano.
8. **Endpoint local `/api/files/[name]` sin verificación de sesión:** seguro en dev por UUID aleatorio y no usado en prod (donde aplica Cloudinary), pero conviene documentarlo o restringirlo si alguna vez se usa almacenamiento en disco en producción.
9. **Cobertura de tests:** los 76 tests de Vitest validan lógica pura, seguridad básica e integridad de `TOURS`/`data-tour`, pero no existen tests de integración contra Prisma/Server Actions ni tests E2E.
10. **Deprecaciones menores:** `package.json` conserva la clave `prisma.seed` (deprecada de cara a Prisma 7) y `exceljs` incluye dependencias transitivas antiguas con advertencias de `npm audit`.
