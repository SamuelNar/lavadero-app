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
3. La app queda en `https://TU-USUARIO.github.io/lavadero-app/`. Abrirla desde el celular y "Agregar a pantalla de inicio".

## 3. Proteger la clave (importante una vez publicada)

En Google Cloud → Credenciales → tu clave → **Restricciones de aplicación: Sitios web (referentes HTTP)** y agregar:

- `https://TU-USUARIO.github.io/*`

Y en **Restricciones de API** dejar sólo las 3 APIs de arriba. Así nadie más puede usar tu clave.
Conviene también poner un **presupuesto con alerta** en Facturación.

## Datos

Se guardan en el navegador de cada dispositivo. Para pasarlos de la compu al celular:
**Guardar copia de mis datos** → mandarse el archivo → **Cargar copia** en el otro.
