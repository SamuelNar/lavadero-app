# Lavadero en ruta

App web para un lavadero a domicilio: cargás los clientes del día, calcula el mejor recorrido
con km reales (Google Maps) y el precio de cada lavado según tus costos.

**App:** https://samuelnar.github.io/lavadero-app/

## Stack

- React 19 + Vite + TypeScript + Tailwind 4
- TanStack Query, React Router (HashRouter, para GitHub Pages)
- Supabase: Postgres, login con mail y contraseña, RLS
- Google Maps: Maps JavaScript API, Places API (New), Routes API
- Deploy: GitHub Actions → GitHub Pages en cada push a `main`

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # completar VITE_GOOGLE_MAPS_KEY si la tenés
npm run dev
```

## Base de datos

El esquema está en `supabase/migrations/`. Para aplicar una migración nueva: Supabase → SQL Editor → pegar → Run
(o `supabase db push` con la CLI).

| Tabla | Qué guarda |
|---|---|
| `lavaderos` | el negocio y su código de invitación |
| `miembros` | quién pertenece a cada lavadero (`dueño` / `miembro`) |
| `configuracion` | costos y punto de salida |
| `servicios` | tipo de lavado: gasto en productos, ganancia deseada, minutos |
| `clientes` | nombre, celular, dirección, ubicación, notas |
| `jornadas` | cada día: km, recorrido, totales; `planificada` → `cerrada` |
| `lavados` | cada parada: orden, desglose del precio, estado, pago |

Todas las tablas tienen RLS: sólo los miembros de un lavadero ven y editan sus datos.
Alta: `crear_lavadero(nombre)` / `unirse_lavadero(codigo)`.

### Cómo se calcula el precio

```
precio = productos + ganancia del servicio
       + (fijos + mantenimiento) / días de trabajo / lavados del día
       + km del recorrido × costo por km / paradas
costo por km = nafta / rinde + desgaste
```
Se redondea para arriba. Al cerrar el día, el desglose queda guardado en `lavados`.

## Configuración pendiente

### Supabase → Authentication → URL Configuration
- Site URL: `https://samuelnar.github.io/lavadero-app/`
- Redirect URLs: `https://samuelnar.github.io/lavadero-app/**`

### Clave de Google Maps
1. https://console.cloud.google.com → proyecto → activar **Maps JavaScript API**, **Places API (New)** y **Routes API**.
2. Credenciales → Crear clave de API.
3. Restringirla: *Sitios web* → `https://samuelnar.github.io/*` y `http://localhost:5173/*`; *APIs* → sólo esas 3.
4. GitHub → repo → Settings → Secrets and variables → Actions → **New repository secret** `GOOGLE_MAPS_KEY`.
5. Volver a correr el deploy (Actions → Deploy → Run workflow) o hacer un push.

Sin clave la app funciona igual con km estimados (línea recta × 1,3) y carga de ubicaciones por coordenadas.

## Prototipo

La primera versión en un solo HTML quedó en `public/prototipo/`.
