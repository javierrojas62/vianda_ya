# ViandaYa

Aplicación web para que un local de comidas reciba los pedidos de viandas del día. Los clientes ven el menú y piden en dos clics; el local gestiona los pedidos, el menú, los clientes y ve estadísticas de ventas.

Hecha con **Svelte 5 + Vite**, **Bootstrap 5** y **Supabase** (autenticación, base de datos y tiempo real).

## Funcionalidades

### Cliente

- Registro con nombre, apellido, teléfono y dirección de entrega, e ingreso con mail y contraseña.
- La cuenta queda **en revisión** hasta que el local la aprueba.
- Ve el menú del día y su precio, elige la cantidad y hace el pedido.
- Puede cambiar la cantidad o cancelar el pedido mientras esté *pendiente*. Si ya pidió, se respeta el precio con el que hizo el pedido.

### Local

El panel del local tiene cuatro pestañas:

- **Pedidos de hoy**: lista de pedidos con hora, cliente, dirección y teléfono; totales de viandas (pendientes y entregadas) y recaudación. Se actualiza en **tiempo real** cuando un cliente pide, modifica o cancela. Permite marcar pedidos como entregados.
- **Menú**: precio de la vianda, catálogo de platos (activar/desactivar, agregar nuevos) y asignación del plato para los próximos 10 días hábiles.
- **Clientes**: búsqueda, aprobación/desaprobación de cuentas y edición de datos. Los clientes sin aprobar aparecen primero.
- **Estadísticas** (últimos 4 meses): ventas de la semana con variación respecto a la anterior, ventas y viandas del mes, ticket promedio, sugerencia de cuántas viandas cocinar según el promedio del mismo día de la semana, gráfico de ventas de las últimas 8 semanas, mejores clientes y platos más pedidos.

## Requisitos

- Node.js 20 o superior
- Un proyecto de [Supabase](https://supabase.com/)

## Instalación y uso

```bash
npm install
```

Crear el archivo `.env.local` en la raíz con los datos del proyecto de Supabase (Vite solo expone las variables que empiezan con `VITE_`):

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
```

> El archivo `.env.local` está en `.gitignore`, no se sube al repositorio.

Scripts disponibles:

| Comando           | Descripción                                   |
| ----------------- | --------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo con recarga en caliente |
| `npm run build`   | Genera la versión de producción en `dist/`     |
| `npm run preview` | Sirve localmente la versión de producción      |

## Base de datos (Supabase)

La app usa estas tablas del esquema `public`:

| Tabla      | Uso                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------- |
| `perfiles` | Datos de cada usuario (`nombre`, `apellido`, `telefono`, `direccion`, `rol`, `aprobado`). `rol` es `cliente` o `local`. |
| `platos`   | Catálogo de platos del local (`nombre`, `activo`, `imagen`). `imagen` es la ruta de la foto en el bucket `platos`. |
| `menu_dia` | Plato de cada día (`fecha` única, `descripcion`, `stock`). `stock` vacío = sin límite.       |
| `pedidos`  | Pedidos (`cliente_id`, `fecha`, `cantidad`, `precio_unitario`, `estado`, `created_at`). `estado`: `pendiente`, `entregado` o `cancelado`. |
| `ajustes`  | Configuración general, fila `id = 1` con `precio_vianda`, `hora_desde` y `hora_hasta` (horario de pedidos). |

Además se necesita:

- Un **trigger** que cree la fila en `perfiles` al registrarse un usuario, tomando los datos enviados en `options.data` del `signUp`.
- Que `pedidos` complete `fecha` y `precio_unitario` por defecto al insertar (el cliente solo envía `cliente_id` y `cantidad`).
- **Realtime** habilitado en la tabla `pedidos` para que el panel del local se actualice solo.
- El **stock diario**: correr [`supabase/stock.sql`](supabase/stock.sql) en el SQL Editor (agrega la columna, la función `stock_disponible` y el trigger que rechaza pedidos sin stock).
- **Fotos, edición de platos y horario**: correr [`supabase/platos_y_horario.sql`](supabase/platos_y_horario.sql) (crea el bucket `platos`, sus permisos, y los triggers que actualizan menús al renombrar, impiden borrar platos en uso y rechazan pedidos fuera de horario).
- **Pedidos anticipados**: correr [`supabase/pedidos_anticipados.sql`](supabase/pedidos_anticipados.sql) (permite pedir para hoy o días futuros con menú; el horario solo limita los pedidos del día).
- **WhatsApp del local**: correr [`supabase/whatsapp.sql`](supabase/whatsapp.sql) (agrega `ajustes.whatsapp`, que se carga desde la pestaña Menú).
- **Cambiar la contraseña de un cliente** (pestaña Clientes): deployar la Edge Function con `supabase functions deploy cambiar-clave-cliente` y revisar que la **Site URL** en *Authentication → URL Configuration* sea la dirección de la app, porque el mail de "elegí tu contraseña" vuelve ahí.
- Políticas **RLS** acordes a cada rol (el cliente solo ve y modifica sus pedidos; el local accede a todo).

Las fechas se manejan en formato `AAAA-MM-DD` con la zona horaria de Argentina (`America/Argentina/San_Juan`).

## Estructura del proyecto

```
src/
├── main.js                 # Punto de entrada: monta la app e importa Bootstrap
├── App.svelte              # Barra superior, sesión y ruteo según el rol
├── app.css                 # Estilos globales
└── lib/
    ├── supabase.js         # Cliente de Supabase
    ├── utils.js            # Fechas y formato de moneda (ARS)
    ├── Auth.svelte         # Ingreso y registro
    ├── Cliente.svelte      # Vista del cliente: menú del día y pedido
    ├── Local.svelte        # Panel del local con pestañas
    ├── PedidosHoy.svelte   # Pedidos del día en tiempo real
    ├── MenuDia.svelte      # Precio, platos y menú de los próximos días
    ├── Clientes.svelte     # Aprobación y edición de clientes
    ├── Intro.svelte        # Pantalla de bienvenida con el logo animado
    ├── liquid-glass/       # Motor WebGL del efecto "Liquid Glass Logo" de ReactDrops (licencia en cada archivo)
    └── Estadisticas.svelte # Indicadores y gráficos de ventas
```

## Entorno recomendado

[VS Code](https://code.visualstudio.com/) con la extensión oficial de [Svelte](https://marketplace.visualstudio.com/items?itemName=svelte.svelte-vscode).
