# Lavadero en ruta

App web para calcular el mejor recorrido entre clientes y cuánto cobrar en cada parada.
Usa Google Maps (Places + Routes) para buscar direcciones y obtener km reales.

## 1. Clave de Google Maps

1. Entrar a https://console.cloud.google.com y crear un proyecto (pide tarjeta; hay crédito gratis mensual).
2. En **APIs y servicios → Biblioteca** activar:
   - Maps JavaScript API
   - Places API (New)
   - Routes API
3. En **Credenciales → Crear credenciales → Clave de API**, copiar la clave.
4. Abrir la app, pegar la clave y tocar **Conectar**. Queda guardada en ese navegador (no va en el código).

## 2. Publicar con GitHub Pages

1. Crear un repositorio en GitHub (por ejemplo `lavadero-app`) y subir `index.html`.
2. En el repo: **Settings → Pages → Branch: main / root → Save**.
3. La app queda en `https://samuelnar.github.io/lavadero-app/`. Abrirla desde el celular y "Agregar a pantalla de inicio".

## 3. Proteger la clave (importante una vez publicada)

En Google Cloud → Credenciales → tu clave → **Restricciones de aplicación: Sitios web (referentes HTTP)** y agregar:

- `https://samuelnar.github.io/*`

Y en **Restricciones de API** dejar sólo las 3 APIs de arriba. Así nadie más puede usar tu clave.
Conviene también poner un **presupuesto con alerta** en Facturación.

## Datos (Supabase)

Los datos se guardan en Supabase, una fila por usuario, protegida con RLS.

Configuración, una sola vez:

1. Supabase → **SQL Editor** → pegar `supabase.sql` → **Run**.
2. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://samuelnar.github.io/lavadero-app/`
   - Redirect URLs: `https://samuelnar.github.io/lavadero-app/**`
3. En la app: **Entrar para guardar en la nube → Crear cuenta**, confirmar el mail y entrar.

Sin cuenta, la app sigue andando y guarda en el navegador. La clave de Google se guarda
con tu cuenta, así que en el celular alcanza con entrar.
