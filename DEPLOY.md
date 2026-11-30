# Guía de despliegue a Producción (Neon + Cloudinary + Vercel)

La app está lista para producción **sin usuarios de prueba**. Sigue estos 4 pasos:

## 1. Crear la base de datos en Neon
1. Entra a [neon.tech](https://neon.tech) y crea un proyecto PostgreSQL.
2. En **Connection Details**, copia:
   - **Pooled connection** → `DATABASE_URL`
   - **Direct connection** (desmarca *Connection pooling*) → `DIRECT_URL`

## 2. Configurar Cloudinary
1. Entra a [cloudinary.com](https://cloudinary.com) → **Dashboard**.
2. Copia:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - *(Opcional)* `CLOUDINARY_FOLDER=gshop`

> En producción (Vercel), todas las fotos de productos, comprobantes, PDFs y logos subidos desde Ajustes se guardan y eliminan automáticamente en Cloudinary. En local, si dejas vacías esas variables, usa la carpeta `./uploads`.

## 3. Inicializar la BD de Neon (una sola vez, sin datos de prueba)
En tu terminal local (con `DATABASE_URL`, `DIRECT_URL`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` apuntando a Neon):

```powershell
npx prisma db push
npm run db:seed:prod
```

Esto crea:
- Todas las tablas y restricciones en Neon.
- **Únicamente tu usuario administrador real** (cero clientes de prueba, cero órdenes ficticias, cero usuarios demo).
- Configuración base (`Go Shop`), los 4 orígenes iniciales (*Estados Unidos, China, Colombia, Otro*) y las plantillas de WhatsApp.

## 4. Desplegar en Vercel
1. Sube tu repositorio a GitHub e impórtalo en [vercel.com](https://vercel.com).
2. En **Settings → Environment Variables**, agrega:
   - `DATABASE_URL` *(pooled de Neon)*
   - `DIRECT_URL` *(direct de Neon)*
   - `AUTH_SECRET` *(cadena aleatoria de 32+ caracteres, ej. `openssl rand -base64 48`)*
   - `APP_URL` *(ej. `https://tu-app.vercel.app`)*
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `CLOUDINARY_FOLDER` = `gshop`
3. **Build Command** (ya configurado en `package.json`): `npm run build` (ejecuta `prisma generate && next build`).
4. Haz **Deploy**, entra a `/login` con tu `ADMIN_EMAIL` / `ADMIN_PASSWORD`, completa tus datos en **Ajustes** (WhatsApp, logo, almacenes, cuentas de pago) y crea tus empleados de bodega en **Equipo**.
