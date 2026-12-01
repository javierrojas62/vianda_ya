# ViandaYa · Configuración de Supabase

Todo lo que necesita la base para que la app funcione. Volver al [README](../README.md).

Las fechas se manejan en formato `AAAA-MM-DD` con la zona horaria de Argentina (`America/Argentina/San_Juan`).

## Tablas (esquema `public`)

| Tabla              | Uso |
| ------------------ | --- |
| `perfiles`         | Datos de cada usuario (`nombre`, `apellido`, `telefono`, `direccion`, `rol`, `aprobado`). `rol` es `cliente` o `local`. |
| `platos`           | Catálogo de platos del local (`nombre`, `activo`, `imagen`). `imagen` es la ruta de la foto en el bucket `platos`. |
| `menu_dia`         | Plato de cada día (`fecha` única, `descripcion`, `stock`). `stock` vacío = sin límite. |
| `pedidos`          | Pedidos web (`cliente_id`, `fecha`, `cantidad`, `precio_unitario`, `estado`, `created_at`). `estado`: `pendiente`, `entregado` o `cancelado`. |
| `ventas_mostrador` | Ventas sin cliente registrado (`fecha`, `cantidad`, `precio_unitario`, `created_at`). Solo las ve y carga el local. |
| `ajustes`          | Configuración general, fila `id = 1` con `precio_vianda`, `hora_desde`, `hora_hasta` (horario de pedidos) y `whatsapp`. |

## Valores por defecto

- `pedidos` completa `fecha` (hoy) y `precio_unitario` (el `precio_vianda` actual) al insertar. El cliente solo manda `cliente_id`, `cantidad` y, si pide por adelantado, `fecha`.
- `ventas_mostrador` completa `fecha` (hoy) y `precio_unitario` (el `precio_vianda` actual) al insertar. El local solo manda `cantidad`.

## Funciones y triggers

- **Alta de perfil**: al registrarse un usuario se crea su fila en `perfiles` con los datos que manda el `signUp` en `options.data` (`nombre`, `apellido`, `telefono`, `direccion`).
- **`stock_disponible(p_fecha)`**: devuelve el stock del día menos los pedidos no cancelados y las ventas de mostrador (`null` si el día no tiene límite). La usa la vista del cliente.
- **Control de stock**: rechaza con `SIN_STOCK` los pedidos y las ventas de mostrador que superen lo que queda del día (stock − pedidos no cancelados − mostrador).
- **Horario**: rechaza con `FUERA_DE_HORARIO` los pedidos **para hoy** hechos fuera de `hora_desde`–`hora_hasta`. Los pedidos para días futuros con menú se aceptan siempre.
- **Platos**: al renombrar un plato se actualizan los menús que lo usan, y no se puede borrar un plato que está en el menú de hoy o de un día próximo.

La app traduce `SIN_STOCK` y `FUERA_DE_HORARIO` a mensajes claros.

## Realtime

Tienen que estar en la publicación `supabase_realtime`:

- `pedidos`: el panel del local se actualiza cuando un cliente pide, modifica o cancela.
- `ventas_mostrador`: el panel se actualiza cuando otra compu del local registra o deshace una venta.

## Storage: fotos de los platos

- Bucket `platos`, con URLs públicas para mostrar las fotos. Solo el local sube y borra.
- La app achica cada foto en el navegador antes de subirla (máx. 800 px, WebP) y borra la anterior al reemplazarla.

## Políticas RLS

Activadas en todas las tablas, acordes a cada rol:

- **Cliente**: solo ve y modifica sus pedidos y su perfil.
- **Local** (`perfiles.rol = 'local'`): accede a todo (pedidos, clientes, menú, platos y ajustes).
- `ventas_mostrador`: select, insert y delete solo para el local.

## Edge Function `cambiar-clave-cliente`

Le permite al local, desde la pestaña Clientes, **ponerle una contraseña nueva a un cliente** o **mandarle un mail para que la elija él**. Usa la clave `service_role` (que solo existe dentro de la función) y antes comprueba que quien llama sea el local.

Recibe `{ clienteId, accion, clave }`, con `accion` igual a `'clave'` o `'mail'`. Errores que devuelve y la app traduce: `CLAVE_CORTA`, `CLAVE_DEBIL`, `SOLO_LOCAL`, `NO_ES_CLIENTE`, `SIN_MAIL`, `MUCHOS_MAILS`.

Deploy con la [CLI de Supabase](https://supabase.com/docs/guides/cli), logueada y vinculada al proyecto:

```bash
supabase functions deploy cambiar-clave-cliente --no-verify-jwt --use-api
```

- `--no-verify-jwt`: el token del usuario lo valida la función misma (para poder responder `SOLO_LOCAL` en vez de un 401 genérico).
- `--use-api`: deploya por la API de Supabase, sin necesitar Docker.

## Auth: Site URL y Redirect URLs

En **Authentication → URL Configuration**:

- **Site URL**: `https://TU-PROYECTO.vercel.app` <!-- placeholder: reemplazar por la URL de Vercel -->
  Es a donde vuelven los mails de confirmación de cuenta y el de "elegí tu contraseña" que manda la Edge Function.
- **Redirect URLs**:
  - `https://TU-PROYECTO.vercel.app/**`
  - `http://localhost:5173/**` (desarrollo con `npm run dev`)

  "Olvidé mi contraseña" vuelve a la dirección desde la que se pidió (`window.location.origin`), por eso tienen que estar las dos.
