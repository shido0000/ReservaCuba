# ReservaCuba

Plataforma SaaS multi-tenant de reservas para negocios en Cuba (barberías, salones, restaurantes, clínicas, canchas deportivas y alquileres). Cada negocio cuenta con su subdominio, branding dinámico y reglas operativas independientes.

> **Modo de persistencia actual:** Debido a que la configuración de Firebase fue declinada en este entorno, la aplicación ejecuta un motor multi-tenant persistente en `localStorage` con la misma estructura de colecciones, validación atómica de solapamientos, retenciones (`holdExpira`) y control RBAC. Los archivos `firestore.rules` y `firebase-blueprint.json` se entregan listos para conectar un proyecto real de Firebase.

## Negocios de demostración incluidos

- **`barberia-malecon`** (`/?tenant=barberia-malecon`): Barbería El Malecón (CUP, plan Profesional, 2 sucursales, 5 servicios, 4 recursos).
- **`paladar-vedado`** (`/?tenant=paladar-vedado`): Paladar Terraza Vedado (USD, plan Empresa, 2 sucursales, 4 experiencias, 4 recursos).

Contraseña de cuentas demo: `demo1234` (o mediante los botones de acceso rápido por rol en `/login`).

## Configuración de dominio wildcard (`*.reservacuba.app`)

1. Configurar un balanceador HTTPS en Google Cloud apuntando al servicio de Cloud Run.
2. Emitir un certificado TLS wildcard para `reservacuba.app` y `*.reservacuba.app`.
3. Crear los registros DNS `A` o `CNAME` (`@` y `*`) apuntando al balanceador.
4. En desarrollo local usar `?tenant=<slug>` como respaldo automático de resolución.

## Despliegue en Cloud Run

```bash
npm run build
gcloud run deploy reservacuba \
  --source . \
  --region us-central1 \
  --allow-unauthenticated
```

## Despliegue de reglas Firestore

```bash
firebase deploy --only firestore:rules
```
