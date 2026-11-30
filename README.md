# Personal Shopper CRM

Sistema web a medida para un Personal Shopper: clientes (CRM), órdenes y cotizaciones con calculadora automática, pagos parciales/totales con comprobante, seguimiento de envíos, aviso por WhatsApp y un portal público para que el cliente siga su orden y apruebe la cotización producto por producto.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS (componentes estilo shadcn/ui) · PostgreSQL + Prisma 6 · Zustand · Vitest.

---

## Puesta en marcha (5 pasos)

Requisitos: **Node.js 20+** y **Docker** (solo para levantar PostgreSQL; si ya tienes un Postgres, salta el paso 2 y ajusta `DATABASE_URL` en `.env`).

```bash
npm install                 # 1. dependencias (también genera el cliente de Prisma)
npm run db:up               # 2. levanta PostgreSQL en Docker (puerto 5432)
npm run db:setup            # 3. crea las tablas y carga datos de demostración
npm run dev                 # 4. arranca la app
```

5. Abre **http://localhost:3000** e inicia sesión:

| Rol | Usuario | Contraseña | Entra a |
|---|---|---|---|
| Administrador | `admin@example.com` | `Admin123!` | `/admin` |
| Bodega | `bodega@example.com` | `Bodega123!` | `/bodega` |
| Cliente (demo) | `maria@example.com` / `luis@example.com` | `Cliente123!` | `/portal` |

Al terminar el paso 3, la consola imprime un **enlace de portal de demostración** (`/o/<token>`) de una orden en estado *Cotizado*: ábrelo en otra pestaña (o en el móvil) para probar la vista del cliente y la aprobación por producto.

El archivo `.env` ya viene listo para desarrollo. **Antes de producción** cambia `AUTH_SECRET` (`openssl rand -base64 48`), `APP_URL` y la contraseña del admin.

### Comandos útiles
| Comando | Qué hace |
|---|---|
| `npm test` | Tests unitarios (calculadora de totales y máquina de estados) |
| `npm run typecheck` | Verifica tipos con `tsc` |
| `npm run db:studio` | Explorador visual de la base de datos |
| `npm run db:seed` | Vuelve a ejecutar el seed (no duplica admin/ajustes; solo crea demo si no hay órdenes) |
| `SEED_DEMO=false npm run db:seed` | Seed sin datos de demostración |

> Si `npm run typecheck` muestra errores, son fáciles de corregir; `next.config.mjs` tiene `typescript.ignoreBuildErrors: true` para que el proyecto arranque igualmente. Cuando el typecheck quede limpio, ponlo en `false`.

---

## Qué incluye

**Panel de administración (`/admin`)**
- **Resumen:** órdenes activas, facturado del mes, cobrado del mes, saldo por cobrar (agrupado por moneda), órdenes por estado, alertas (cotizaciones respondidas, pagos por verificar) y accesos directos.
- **Clientes:** listado con búsqueda, ficha con contacto, dirección de entrega, tallas, gustos, notas internas e historial de órdenes.
- **Órdenes:** tablero **Kanban** con arrastrar y soltar (actualización optimista con Zustand + selector accesible por tarjeta) y vista de lista. Estados: `DRAFT → QUOTED → APPROVED → PURCHASED → IN_TRANSIT → DELIVERED` y `CANCELLED`.
- **Calculadora de presupuesto:** ítems + tarifa del shopper (% o fija) + flete + impuestos + comisiones − descuento = total, con vista previa en vivo al crear la orden. El servidor recalcula siempre.
- **Productos:** título, enlace, tienda, talla/color/variante, cantidad, precio, notas y hasta **3 fotos** por producto.
- **Pagos:** parciales o totales, multimoneda con tasa de cambio, método (Zelle, Binance Pay, PayPal, transferencia, pago móvil, efectivo), referencia y comprobante adjunto. Barra de pagado vs. pendiente. Los pagos no se borran: se rechazan y queda el historial.
- **Envío:** transportista, número de guía, enlace de rastreo, entrega estimada.
- **Documentos:** facturas/recibos/guías, visibles u ocultos para el cliente.
- **WhatsApp:** botón que abre `wa.me` con la plantilla del estado actual (`{nombre}`, `{numero}`, `{estado}`, `{link}`); aparece también tras cada cambio de estado. Plantillas editables en **Ajustes**.
- **Ajustes:** tarifa y moneda por defecto, % de anticipo requerido para aprobar, vigencia de la cotización, cuentas para cobrar y plantillas de mensajes.

**Portal del cliente (`/o/<token>`)**
- Enlace tokenizado por orden (sin contraseña). Stepper de progreso, fotos reales de los productos, desglose transparente del presupuesto.
- **Aprobar o rechazar cada producto** antes de pagar (el total se recalcula al instante con los rechazados fuera).
- Cuentas para pagar, pagos recibidos, facturas/recibos para descargar y número de guía con enlace de rastreo.

---

## Reglas de negocio importantes

- Los totales (`subtotal`, `feeAmount`, `total`, `paidAmount`, `balanceDue`) **solo** los escribe `recalcOrderTotals` dentro de una transacción.
- Productos y tarifas **solo se editan en `DRAFT`**. Si la orden está cotizada y quieres cambiarla, «Volver a borrador» invalida la cotización.
- `QUOTED → APPROVED` exige haber cobrado el % de anticipo de Ajustes (por defecto 100 %). `APPROVED → PURCHASED` exige todos los productos comprados (o «sin stock»). `→ DELIVERED` exige saldo 0. El admin puede **forzar** con una nota; queda en la auditoría.
- Cada cambio de estado crea `StatusHistory` + `AuditLog` y usa **bloqueo optimista** (`Order.version`).

## Seguridad
- Sesión del admin: JWT firmado (jose) en cookie `httpOnly`, `sameSite=lax`, `secure` en producción; contraseñas con bcrypt.
- `middleware.ts` es solo el filtro grueso; la autorización real está en `lib/dal.ts` (`requireAdmin`) en **cada** Server Action y ruta API.
- Portal: token aleatorio de 256 bits, en BD solo el **hash SHA-256**; expira (60 días), revocable; el mismo 404 para inválido/vencido; el portal nunca selecciona notas internas ni auditoría; cabeceras `no-referrer`, `noindex`, `no-store`.
- Anti-IDOR: las acciones del portal filtran siempre por la orden del token.
- Validación con zod en todas las entradas; límite de intentos en login y portal.

## Limitaciones conocidas / a cambiar para producción
1. **Archivos:** se guardan en disco (`UPLOAD_DIR`) con nombres UUID. Para producción sustituye `src/lib/storage.ts` por **Uploadthing o Cloudinary** (o monta un volumen persistente); mantén la misma firma (`saveFile` / `removeFile`). En despliegues serverless (Vercel) el disco no persiste.
2. **Rate limit** en memoria (una instancia). Con varias instancias usa Redis/Upstash en `src/lib/rate-limit.ts`.
3. Las URLs de archivos no están firmadas (se confía en el UUID no adivinable). Para control estricto usa URLs firmadas del proveedor.
4. No hay cabecera CSP estricta (Next inyecta scripts inline); añádela con nonces si lo necesitas.
5. Idioma único: español. Moneda: lista en `src/lib/constants.ts` y enum `Currency` del schema.
6. Aún no incluido (fase 2): que el cliente suba su propio comprobante de pago (el modelo ya soporta pagos `PENDING`), listar sus órdenes dentro de `/portal` y recuperar contraseña por correo (hoy la restablece el administrador solo para empleados; para clientes habría que añadir el flujo con envío de correo).

## Estructura
```
prisma/            schema.prisma + seed.ts
src/middleware.ts  filtro de rutas /admin
src/app/           login, admin/* (dashboard, clients, orders, payments, settings), o/[token] (portal), api/upload, api/files
src/actions/       Server Actions (auth, clients, orders, order-items, payments, documents, links, portal, settings)
src/services/      lógica de negocio (totales, transiciones, tokens, WhatsApp, dashboard, auditoría)
src/lib/           prisma, dal, session, validators, totals (puro), storage, utils, constants
src/stores/        Zustand (kanban, constructor de orden)
src/components/    ui (estilo shadcn), orders, payments, portal, layout
tests/             Vitest
```

## Solución de problemas
- **`P1001: Can't reach database`** → ¿está corriendo Docker? `docker compose ps`; revisa `DATABASE_URL`.
- **Puerto 5432 ocupado** → cambia el puerto en `docker-compose.yml` y en `DATABASE_URL`.
- **`AUTH_SECRET debe tener al menos 32 caracteres`** → edita `.env`.
- **Los enlaces de WhatsApp no abren chat** → el teléfono del cliente debe llevar código de país y solo dígitos.
- **Reiniciar todo desde cero** → `docker compose down -v && npm run db:up && npm run db:setup`.


---

## Novedades v2: Bodega, código de cliente y cotización por WhatsApp

### Roles y zonas
| Zona | ADMIN | WAREHOUSE | CLIENT | Público |
|---|---|---|---|---|
| `/admin/**` (finanzas, órdenes, clientes, ajustes, equipo) | ✅ | ❌ | ❌ | ❌ |
| `/bodega/**` (buscar clientes, registrar/actualizar paquetes) | ✅ | ✅ | ❌ | ❌ |
| `/portal/**` (sus paquetes, su código, cotizar) | ❌ | ❌ | ✅ | ❌ |
| `/registro`, `/login`, `/cotizar`, `/o/<token>` | ✅ | ✅ | ✅ | ✅ |

Quien entra a una zona que no es la suya es redirigido a la suya. El rol se valida en **tres capas**: `middleware.ts` (filtro), los `layout.tsx` de cada zona (`requireRolePage`) y **cada Server Action** (`requireRole` / `requireAdmin`), que consulta la base de datos en cada llamada: si desactivas a un empleado, pierde el acceso al instante aunque su cookie siga vigente. Los empleados de bodega los crea el administrador en **Equipo** (`/admin/users`); el rol nunca se lee de un formulario.

### Código de cliente
Cada cliente recibe un código único automático (`GS-1001`, `GS-1002`…) al registrarse (o al crearlo el admin). Sale de una secuencia de PostgreSQL, así que es seguro con registros simultáneos. El prefijo se cambia en `ShopSettings.clientCodePrefix`.

### Bodega (`/bodega`)
- **Buscador** por código (`GS-1042`, `gs 1042`, `1042`) o cédula (`V12345678` o solo dígitos). Coincidencias exactas por índice único; si no hay, busca por nombre/teléfono. Con un único resultado, **Enter** abre la ficha.
- **Ficha reducida** del cliente (sin órdenes, pagos ni notas internas) + formulario de paquete: guía, courier, peso, largo×ancho×alto, tipo de envío (aéreo/marítimo/expreso), llegada estimada y observaciones. Tras guardar, el foco vuelve a la guía para escanear la siguiente.
- **Paquetes**: filtros y **cambio de estado individual o masivo** (hasta 200). Bodega solo avanza el flujo (*Recibido → En tránsito → Listo para retirar → Entregado*); el administrador puede corregir en cualquier sentido. Al pasar a *Listo para retirar* aparece el botón **Avisar** (WhatsApp).
- Cada cambio queda en `PackageStatusHistory` y en `AuditLog`.

### Portal del cliente (`/portal`)
Muestra su **Código de Cliente**, los paquetes activos y el historial con estado, peso, dimensiones, tipo de envío, fecha estimada de llegada y fecha de entrega, y una línea de tiempo. Las observaciones internas de bodega **no** se muestran. El seguimiento de **órdenes** por enlace (`/o/<token>`) sigue funcionando igual.

### Cotización por WhatsApp (`/cotizar` y `/portal/cotizar`)
Formulario de hasta 10 productos (enlace, cantidad, detalles) + observaciones. Al pulsar **Solicitar cotización por WhatsApp** se arma el mensaje con saltos de línea, se codifica con `encodeURIComponent` y se abre `https://wa.me/<número del negocio>?text=…`. El número sale de **Ajustes → WhatsApp del negocio**. Dentro del portal el nombre y el código del cliente van prellenados.

### Actualizar una base de datos que ya tiene datos
Instalación nueva: nada especial (`npm run db:setup`). Si ya tenías la v1 con clientes y órdenes:
```bash
npx prisma db execute --file prisma/upgrade-v1-to-v2.sql --schema prisma/schema.prisma   # asigna códigos a los clientes existentes
npm run db:push
npm run db:seed        # crea el empleado de bodega de demo (y solo crea datos de demo si no hay órdenes)
```
Los clientes antiguos quedan con código asignado y `cédula` vacía: complétala desde **Admin → Clientes** (en la app es obligatoria al crear un cliente nuevo; en la base de datos es opcional para no romper los registros anteriores).

### Tests nuevos
`npm test` incluye ahora: estados de paquetes (bodega vs. admin), `parseClientCode`, normalización de cédula y construcción del mensaje/URL de WhatsApp.

### Límites conocidos de la v2
- Nombre y estado/ciudad: el selector de estados es el de Venezuela (`VE_STATES` en `src/lib/constants.ts`).
- La búsqueda por nombre usa `contains`; con decenas de miles de clientes conviene un índice `pg_trgm`.
- Las fotos de paquetes no están incluidas (se pueden añadir reutilizando `/api/upload` con `requireRole(["ADMIN","WAREHOUSE"])`).


---

## Novedades v3 y v4: portal del cliente, perfil y marca Go Shop

> El proyecto es de un **agente de compras / personal shopper**, no un casillero: el cliente no registra paquetes (no hay pre-alertas). Es el personal shopper (admin o bodega) quien compra y registra los envíos; el cliente los **consulta**, cotiza, gestiona su perfil y, cuando se lo indiques, usa las **direcciones de tus almacenes** y pide por WhatsApp su etiqueta de envío.

### Marca (v4)
- **Logo** (`public/brand/logo.png`, versión para fondos oscuros `logo-white.png`) en: barra del portal del cliente, menú del admin, cabecera de bodega, login/registro, `/cotizar` y el seguimiento por enlace (`/o/<token>`). El **favicon** (`src/app/icon.svg`, `apple-icon.png`) es el círculo naranja con el avión. El logo recortado sale de tu PNG; si tienes la versión **vectorial (SVG)** o de mayor resolución, sustituye esos archivos (mismo nombre) y se verá más nítido.
- **Paleta**: naranja `#E17602` (acciones destacadas, foco, acentos), durazno `#FFC388` (insignias y resaltes), negro `#000000` (botones principales, menú, panel de login) y blanco. El texto sobre naranja es negro (cumple contraste). Los tokens están en `src/app/globals.css` (`--brand`, `--accent`, `--primary`…).
- **Tipografías**: *Boston* (títulos) y *Century Gothic* (texto). Al ser fuentes con licencia, el proyecto usa las instaladas en el dispositivo y, si no hay, **Adventor** (libre, muy parecida a Century Gothic). Para usar las originales en toda la web, sigue `public/fonts/LEEME-FUENTES.txt`.
- El nombre del negocio, el lema (*Agente de Compras*), el soporte y el WhatsApp se editan en **Admin → Ajustes**. El prefijo del Código de Cliente es `GS` (iniciales de Go Shop; editable para clientes nuevos).

### Pantallas
- **Registro (`/registro`)** y **login (`/login`)** en *split-screen*: a la izquierda panel negro con el logo, una ilustración de logística y los beneficios; a la derecha el formulario (en móvil la ilustración pasa a una franja superior). El registro pide nombre, apellido, cédula, teléfono, correo, estado, ciudad, dirección exacta y contraseña, y **asigna el Código de Cliente** (p. ej. `GS-1042`).
- **Dashboard del cliente (`/portal`)**: barra superior con logo, lema y soporte (+ WhatsApp); «BIENVENIDO(A), NOMBRE», badge `ID CLI: 1042`, contador de **paquetes activos**, **Logout**, **Perfil y datos** y ⚙; **contadores por estado** clicables (*Por recibir · En aduana / China · En tránsito · En Venezuela · Entregados*); botón **Cotizar por WhatsApp** (abre `wa.me` con *«Hola, soy el cliente #GS-1042 y me gustaría solicitar una cotización»*) y **Cotización detallada** (formulario con enlaces de productos); **Consulta tu paquete aquí** (estado, tipo de envío, medidas, peso y búsqueda por tracking, nº de lote o nombre); lista de envíos o «No se encontraron envíos»; **Datos de envío** (direcciones de tus almacenes con su código y botón para pedir la etiqueta por WhatsApp, ver más abajo) y **Datos de entrega** (su código con botón de copiar y sus datos de perfil).
- **Perfil y datos** (modal accesible con `<dialog>`): editar nombre, apellido, correo, teléfono, estado, ciudad y dirección exacta, y cambiar la contraseña. Validación en el navegador y en el servidor. La cédula y el código no se editan desde el portal; si cambia el correo se pide la contraseña actual.

### Estados de paquete
| Enum | Lo que ve el cliente | Cuándo |
|---|---|---|
| `PRE_ALERT` | Por recibir | El shopper ya compró y espera que llegue a bodega |
| `RECEIVED_AT_WAREHOUSE` | En aduana / China | Llegó a la bodega de origen |
| `IN_TRANSIT` | En tránsito | En camino a Venezuela |
| `READY_FOR_PICKUP` | En Venezuela / Destino | Listo para retirar |
| `DELIVERED` | Entregado | Entregado al cliente |

**Solo el equipo** crea paquetes. En **Admin → Paquetes** (o en la ficha de bodega) se registra con el **Código de Cliente** y se elige el **estado inicial**; con «Por recibir» el peso y las medidas son opcionales. Cuando el paquete llega, se registra la **misma guía** para ese cliente y se **completa** ese registro (peso, medidas, estado) en lugar de duplicarlo.

### Admin: todo por Código de Cliente
**Admin → Paquetes**: registrar con solo `GS-1042` (o `1042`), filtrar por estado y tipo de envío, buscar por código, guía, lote o nombre, y **Reasignar** un paquete a otro cliente escribiendo su código (queda en historial y auditoría). La bodega también encuentra clientes por código o cédula.

### Cambios en la base de datos
| Cambio | Detalle |
|---|---|
| `PackageStatus` | valor `PRE_ALERT` («Por recibir») |
| `Package` | `lotNumber`, `description`, `store`, `declaredValue`; `weightKg`, medidas, `receivedAt` y `receivedById` opcionales |
| `ShopSettings` | `tagline`, `supportPhone`; `clientCodePrefix` por defecto `GS` |
| `WarehouseAddress` | almacenes: `label`, `country`, `addressTemplate` (con variables), `isActive`, `sortOrder` |

### Actualizar desde una versión anterior
```bash
npm install
npm run db:push
npm run db:seed
```
- **Si venías de la v3** (la tabla `WarehouseAddress` tenía otra forma y solo datos de ejemplo), bórrala antes del `db:push`: `npx prisma db execute --schema prisma/schema.prisma --stdin <<< 'DROP TABLE IF EXISTS "WarehouseAddress";'`
- Los clientes existentes **conservan su código**. Para unificar el prefijo de **todos**: `UPDATE "ClientProfile" SET "clientCode" = 'GS-' || "clientNumber";`.
- El seed no pisa ajustes existentes: pon el nombre (*Go Shop*), el lema, el soporte y el WhatsApp en **Admin → Ajustes**.

### Cómo se interpretan los filtros del cliente
- **Medidas (L × An × Al)**: paquetes con **al menos** esas medidas en cada dimensión que rellenes.
- **Peso total**: `10-50` = entre 10 y 50 kg; `10` = desde 10 kg; `-50` = hasta 50 kg.
- Los paquetes sin pesar («Por recibir») no aparecen cuando filtras por peso o medidas.

### Tests
`npm test`: estados de paquetes (incluye «Por recibir»), filtro de peso, validaciones de perfil/contraseña, registro de paquete por código (peso y medidas obligatorios salvo «Por recibir») y resolución de códigos.


### Direcciones de los almacenes y etiquetas por WhatsApp (v5/v7)
**Admin → Ajustes → «Direcciones de los almacenes»**: por cada almacén (China, EE.UU.…) escribes la dirección con variables; el cliente la ve en su panel dentro de **Datos de envío**, con sus datos ya sustituidos y un botón **Copiar dirección**.

| Variable | Se sustituye por |
|---|---|
| `{code}` (obligatoria en la dirección) | Código de Cliente, p. ej. `GS-1042` |
| `{name}` · `{phone}` | nombre y teléfono del cliente |
| `{city}` · `{state}` · `{address}` | datos de entrega en Venezuela |
| `{date}` | fecha de hoy |

Ejemplo: `{name} {code}` en la primera línea y `Suite {code}` en otra hacen que el almacén identifique a quién pertenece cada paquete.

**Las etiquetas de envío no se generan en la app.** Junto a cada dirección hay un botón **«Solicitar etiqueta por WhatsApp»** que abre tu WhatsApp con el mensaje ya escrito (*«Hola, soy el cliente #GS-1042 y necesito mi etiqueta de envío para el almacén de China (Guangzhou)»*); tú le envías la etiqueta por el chat. El número es el «WhatsApp del negocio» de Ajustes (si está vacío, el botón no aparece).

> Las direcciones del seed son de **ejemplo**: cámbialas por las reales. Si venías de la v5, `npm run db:push` te pedirá confirmar que se eliminan las columnas `instructions` y `labelTemplate` de `WarehouseAddress` (ya no se usan); acepta.

### Formularios y registro (v5)
- **Inputs que no encajaban**: la fuente de respaldo (Adventor) traía métricas verticales muy ajustadas y distintas entre Windows y Mac, lo que cortaba o pegaba el texto; se normalizaron (`ascent/descent/line-gap-override` en `globals.css`). Además los controles ahora miden 44 px de alto, usan 16 px en móvil (evita el zoom de iOS), los `<select>` tienen flecha propia con espacio para el texto, y se quitaron los anchos fijos (los filtros usan una rejilla fluida).
- **Select de ciudad (registro y Perfil y datos)**: Estado → Ciudad dependiente, con las principales ciudades de cada estado y la opción **«Otra ciudad o localidad…»** (muestra un campo de texto) para lo que no esté en la lista. Así se gana rapidez y se evitan errores de escritura sin obligar a nadie a elegir una ciudad incorrecta. La lista está en `src/lib/ve-geo.ts` y se puede ampliar. El formulario de clientes del admin se mantiene con texto libre (admite otros países).


---

## Tutoriales guiados y Centro de ayuda (v6)

Tanto el **cliente** como el **administrador** (y el personal de **bodega**) tienen tutoriales conducidos dentro de la app: una capa que oscurece la pantalla, **resalta el botón o la sección real** y explica cada paso con *Anterior / Siguiente / Salir*. Funciona con el teclado (←, →, Esc), es accesible (`role="dialog"`, foco atrapado, barra de progreso) y en móvil la explicación aparece como una tarjeta fija abajo. No usa librerías externas.

### Cómo lo ve cada usuario
- **Primera visita**: aparece un aviso «¿Primera vez por aquí?» con *Empezar recorrido* / *Ahora no*. Se muestra una sola vez por usuario (se guarda en la base de datos: `User.toursSeen`, así no reaparece en otro dispositivo).
- **Botón negro «Ayuda»** (abajo a la derecha, en todas las pantallas): «Tutorial de esta pantalla» (el que corresponde a donde estás), «Recorrido general» y «Centro de ayuda».
- **Centro de ayuda**: `/portal/ayuda` (cliente) y `/admin/ayuda` (admin, también en el menú lateral). Tarjetas con todos los tutoriales (duración, número de pasos, *Visto*), glosario de estados o flujo de órdenes, preguntas frecuentes y, para el cliente, un botón directo a WhatsApp. Ambos tienen «Volver a mostrar el aviso de bienvenida».
- Los recorridos **siguen al usuario entre pantallas** (p. ej. desde la ayuda hasta «Nuevo cliente») y, si un elemento aún no existe (por ejemplo, todavía no hay órdenes), ese paso se muestra centrado con una nota, sin romper el recorrido.

### Tutoriales incluidos
| Zona | Tutorial | Pasos |
|---|---|---|
| Cliente | Conoce tu panel · Cómo pedir una cotización · Direcciones del almacén y etiqueta de envío · Cómo editar mis datos | 12 · 6 · 3 · 3 |
| Admin | Recorrido por el panel · Registrar un cliente · Crear una orden y su presupuesto · Tablero de órdenes y estados · **Gestionar una orden de principio a fin** · Paquetes por Código de Cliente · Configurar tu negocio | 14 · 5 · 6 · 4 · 10 · 3 · 4 |
| Bodega | Buscar al cliente · Registrar el paquete · Actualizar estados en lote | 2 · 3 · 2 |

El tutorial de la ficha de una orden y el de «Registrar el paquete» dependen de una pantalla con un id (una orden, un cliente): se inician desde esa pantalla con **Ayuda → «Tutorial de esta pantalla»** (el Centro de ayuda lo indica en la tarjeta).

### Cómo editar o añadir tutoriales
1. Los textos y pasos están en `src/lib/tours.ts` (datos simples: título, texto, selector, ruta).
2. Para resaltar un elemento nuevo, ponle `data-tour="mi-elemento"` en el código y usa `target: dt("mi-elemento")` en el paso.
3. Las preguntas frecuentes y glosarios están en `src/lib/help-content.ts`.
4. `npm test` incluye una **prueba de integridad** (`tests/tours.test.ts`): comprueba que todos los `data-tour` usados por los tutoriales existen en el código, que las rutas de los pasos son páginas reales y que cada pantalla detecta su tutorial. Si renombras un botón o mueves una página, esa prueba avisa antes de que se rompa el recorrido.

### Cambio en la base de datos
`User.toursSeen String[] @default([])` (se añade solo con `npm run db:push`).


---

## Actualización v8: órdenes ↔ paquetes, múltiples orígenes y corrección de moneda de referencia

### 1. Órdenes y paquetes conectados
- **Base de datos:** `Package.orderId` (opcional, hacia `Order`) **ya existía** desde la v2; en la v8 se añade su índice y se usa en toda la interfaz. Un paquete sin orden sigue siendo válido (paquete independiente).
- **Registrar y editar (`/admin/packages` y `/bodega/clientes/…`):** en cuanto se escribe el Código de Cliente (o en la ficha de bodega, ya conocido) aparece **«Vincular a una orden (opcional)»** con las órdenes **activas** del cliente (cotizadas, aprobadas, compradas o en tránsito): `#10 · Aprobado · Vestido ×1, Bolso ×1 (+2 más)`. Solo se muestran títulos y cantidades, nunca precios. Cada fila de la tabla tiene ahora **«Editar»** (origen, orden, peso, medidas, notas). Se puede buscar por `#10`.
- **Seguimiento público de la orden (`/o/<token>`):** nueva sección **«Paquetes asociados en bodega»** con guía, origen, peso, dimensiones, fecha estimada y la barra de progreso de cada paquete, más el botón **«Ir a mi portal completo»**. Si la orden aún no tiene paquetes vinculados, muestra los paquetes activos del cliente que no pertenezcan a otra orden.
- **Portal (`/portal`):** si el paquete viene de una orden, la tarjeta muestra el enlace **«Orden #10»**. Al pulsarlo se abre el detalle y la cotización de esa orden (se comprueba que la orden es del cliente de la sesión y se genera un enlace de seguimiento de 1 día; nunca se acepta un id ajeno).
- **Ficha de la orden (admin):** nuevo bloque «Paquetes en bodega».
- **Reasignar** un paquete a otro cliente lo **desvincula** de la orden anterior (la orden era del otro cliente).
- **Sincronización:** cada registro, edición, cambio de estado (individual o en lote) o reasignación ejecuta `revalidatePath` sobre `/portal`, `/portal/paquetes/[packageId]`, `/o/[token]`, `/admin/packages`, `/bodega…` y la ficha de la orden afectada.

### 2. Origen del paquete (USA, China, Otro)
- **`Package.origin`** (`PackageOrigin`: `USA`, `CHINA`, `OTHER`), con valor por defecto **`CHINA`** en la base de datos: los paquetes existentes no cambian (hasta ahora el paso 2 decía «En aduana / China»). **Ajustes → «Origen por defecto al registrar paquetes»** controla lo que se preselecciona en el formulario.
- **Helper centralizado** `getPackageStatusLabel(status, origin)` en `src/lib/package-labels.ts`:

| Paso | USA | China | Otro |
|---|---|---|---|
| 1 | Por recibir | Por recibir | Por recibir |
| 2 | **En bodega / Aduana USA** | **En aduana / China** | **En bodega / Aduana origen** |
| 3 | En tránsito | En tránsito | En tránsito |
| 4 | En Venezuela / Destino | En Venezuela / Destino | En Venezuela / Destino |
| 5 | Entregado | Entregado | Entregado |

- **Formulario de registro:** selector **«Origen / Almacén»** junto a **«Estado al registrar»**; al cambiar el origen, las opciones del estado actualizan el texto del paso 2 al instante.
- **Portal:** cada tarjeta muestra el badge **«Origen: USA / China»** y usa el helper en la etiqueta de estado y en los 5 pasos de la línea de tiempo. Los **5 contadores** se mantienen (el segundo ahora dice **«En aduana / Origen»** para englobar todos los orígenes) y hay un nuevo filtro **Origen** (Todos / Estados Unidos / China / Otro). En operaciones en lote y filtros se usan las etiquetas neutras.

### 3. Corrección: «Referencia en USD: $1,370,000.00»
- **Causa:** el desglose mostraba la referencia siempre que existieran `localCurrency` y `exchangeRate`, sin comprobar que la moneda fuera distinta de la base. Con USD → USD y una tasa de 1000 multiplicaba el total por 1000.
- **Corrección:** `src/lib/currency-reference.ts`. La referencia solo existe si hay una moneda **distinta de la base** y una tasa **> 0 y ≠ 1**; en caso contrario no se muestra ni se guarda. Se aplica en la vista de orden (admin y cliente), en la vista previa del constructor (que ahora también muestra la referencia válida) y al guardar la orden. El bolívar se muestra como **«Bs.»**.

### 4. Migración segura
Este proyecto trabaja con `prisma db push` (no tiene carpeta `prisma/migrations`). Para bases con datos:
```bash
npm install
npm run db:upgrade8     # prisma/upgrade-v7-to-v8.sql: enum + columnas con DEFAULT 'CHINA' + índice + limpieza de referencias de moneda inválidas
npm run db:push         # debe quedar «ya sincronizado»
npm test
```
El SQL es idempotente y no borra datos. Si prefieres migraciones versionadas de Prisma, haz un *baseline* de tu base actual y luego `npx prisma migrate dev --name v8_origin_order_links`.

### Cómo probar el flujo completo
1. `npm run db:seed` (o usa tus datos). Entra como **admin** → **Paquetes** → «Registrar paquete con el Código de Cliente»: escribe `GS-1001` y comprueba que aparece el selector con las órdenes activas; elige **Origen: Estados Unidos** y revisa que el estado 2 diga «En bodega / Aduana USA»; guarda.
2. Entra como cliente (`maria@example.com` / `Cliente123!`) → **Mis envíos**: verás «Origen: USA», el estado con el texto correcto y el enlace **Orden #N**. Pruébalo y comprueba que abre el seguimiento de la orden.
3. En esa vista pública aparece **«Paquetes asociados en bodega»** con la barra de progreso y el botón **«Ir a mi portal completo»**.
4. Como **bodega** (`bodega@example.com`), mueve el paquete de estado: refresca el portal y el seguimiento y verás el cambio.
5. En una orden en USD, pon moneda de referencia **USD** y tasa **1000**: no debe aparecer ninguna línea «Referencia». Con **VES** y tasa **36.5** debe aparecer «Referencia en VES: Bs. …».
