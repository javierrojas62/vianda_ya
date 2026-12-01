# ViandaYa

App web para que un local de comidas reciba los pedidos de viandas sin depender del WhatsApp ni del cuaderno.
Los clientes ven el menú y piden en dos clics; el local ve los pedidos en tiempo real, controla el stock y sabe cuánto cocinar.

## Demo en vivo

👉 **[viendaya.vercel.app](https://viendaya.vercel.app/)**

## Funcionalidades

### Cliente

- **Registro** con nombre, apellido, teléfono y dirección; la cuenta queda **en revisión** hasta que el local la aprueba.
- **Menú del día** con foto del plato, precio y viandas disponibles.
- **Pedidos anticipados**: puede pedir para hoy o para cualquier día que ya tenga menú cargado.
- **Stock en tiempo real**: ve cuántas viandas quedan; si se agotan, no se puede pedir.
- **Horario de pedidos**: los pedidos para hoy se aceptan solo dentro del horario del local (para otros días, cuando quiera).
- Puede **cambiar la cantidad o cancelar** su pedido mientras esté pendiente (si es para hoy, dentro del horario). Se respeta el precio con el que pidió.
- **Próximos pedidos** y **menú de la semana** a mano, e info del local con botón para **escribir por WhatsApp**.
- **Olvidé mi contraseña** (link por mail) y cambio de contraseña pidiendo la actual.

### Local

El panel tiene cuatro pestañas:

- **Pedidos**: pedidos del día con hora, cliente, dirección y teléfono, actualizados en **tiempo real**. Marca pedidos como entregados, muestra viandas, pendientes, entregadas, recaudación y cuántas quedan. También deja mirar los pedidos anticipados de los próximos días.
  - **Venta de mostrador**: registra las viandas que salen sin cliente registrado; descuentan stock y suman a la recaudación (se pueden deshacer).
- **Menú**: precio de la vianda, horario de pedidos, WhatsApp del local, catálogo de platos (con **foto**, renombrar, activar/desactivar, borrar) y plato y **stock** de los próximos 10 días hábiles.
- **Clientes**: búsqueda, aprobación o bloqueo de cuentas, edición de datos y **cambio de contraseña de un cliente** (escrita a mano o generada al azar).
- **Estadísticas** (últimos 4 meses): ventas de la semana y del mes con variación, viandas del mes, ticket promedio, gráfico de las últimas 8 semanas, mejores clientes, platos más vendidos, promedio por día de la semana y **predicción** de cuántas viandas cocinar el próximo día hábil (avisa si el stock cargado queda corto).

### Para todos

- **Modo claro y oscuro** (se recuerda la elección).
- **Diseño adaptable**: celular, tablet, notebook y monitor grande.
- **Cierre de sesión por inactividad**: 5 minutos para clientes y 8 horas para el local.
- Indicador de **conexión con Supabase** en la barra superior.
- Pantalla de bienvenida con el logo animado (se saltea tocando, y no se muestra si el sistema pide reducir movimiento).
- Accesibilidad: contraste AA, foco visible y navegación con teclado.

## Stack tecnológico

- **[Svelte 5](https://svelte.dev/)** (runes) + **[Vite](https://vite.dev/)**
- **[Bootstrap 5](https://getbootstrap.com/)** + **[Bootstrap Icons](https://icons.getbootstrap.com/)**
- **[Supabase](https://supabase.com/)**: PostgreSQL, Auth, Realtime, Storage y Edge Functions
- **Liquid Glass Logo** de ReactDrops: motor WebGL2 de la intro. Es código de terceros, con su licencia al principio de cada archivo en `src/lib/liquid-glass/`.
- Deploy en **[Vercel](https://vercel.com/)**

## Seguridad

- **RLS** en todas las tablas: el cliente solo ve y modifica sus pedidos; el local accede a todo.
- Las reglas de negocio se validan **en la base con triggers** (stock, horario, precio), no solo en la pantalla.
- Sesión con **JWT de corta duración** que Supabase renueva, más **cierre por inactividad** del lado de la app.
- La clave `service_role` se usa **solo dentro de la Edge Function** que cambia contraseñas; nunca llega al navegador.

## Cómo correrlo

Necesitás **Node.js 20 o superior** y un **proyecto de Supabase propio**, configurado como se explica en [docs/supabase.md](docs/supabase.md).

```bash
npm install
```

Creá `.env.local` en la raíz (está en `.gitignore`):

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
```

```bash
npm run dev       # desarrollo en http://localhost:5173
npm run build     # versión de producción en dist/
npm run preview   # sirve dist/ localmente
```

## Estructura del proyecto

```
├── docs/
│   ├── supabase.md             # Configuración de la base: tablas, triggers, RLS, Edge Function
│   └── capturas/               # Imágenes del README
├── public/                     # Logo, favicon y robots.txt
├── index.html                  # Aplica el tema guardado antes de dibujar (sin parpadeo)
└── src/
    ├── main.js                 # Punto de entrada: monta la app e importa Bootstrap
    ├── App.svelte              # Barra superior, sesión, tema, inactividad y ruteo según el rol
    ├── app.css                 # Tema sobre Bootstrap (paleta, modo oscuro, accesibilidad)
    └── lib/
        ├── supabase.js         # Cliente de Supabase (sesión en cookies)
        ├── utils.js            # Fecha de hoy, moneda (ARS), horas y fotos
        ├── fechas.js           # Cálculos con fechas AAAA-MM-DD: sumar días, días hábiles, nombres
        ├── inactividad.js      # Cierre de sesión por inactividad
        ├── Auth.svelte         # Ingreso, registro y "olvidé mi contraseña"
        ├── CambiarClave.svelte # Cambio de contraseña (y la nueva al volver del mail)
        ├── EstadoConexion.svelte # Indicador de conexión con Supabase
        ├── Intro.svelte        # Pantalla de bienvenida con el logo animado
        ├── Cliente.svelte      # Vista del cliente: menú, pedido y próximos pedidos
        ├── Local.svelte        # Panel del local con pestañas
        ├── PedidosHoy.svelte   # Pedidos del día en tiempo real y venta de mostrador
        ├── MenuDia.svelte      # Precio, horario, WhatsApp, platos y menú de los próximos días
        ├── Clientes.svelte     # Aprobación, edición y contraseña de clientes
        ├── Estadisticas.svelte # Indicadores, gráficos y predicción
        ├── componentes/        # Piezas de cada pantalla: reciben datos por props y avisan con callbacks
        │   ├── cliente/
        │   │   ├── TarjetaPedido.svelte    # Plato del día elegido: stock, horario, cantidad, pedir/cancelar
        │   │   ├── ChipsDias.svelte        # Días con menú (celular y tablet)
        │   │   ├── ProximosPedidos.svelte  # Pedidos del cliente de hoy en adelante
        │   │   ├── MenuSemana.svelte       # Platos de los próximos días con foto
        │   │   └── InfoLocal.svelte        # Horario, entregas, precio y WhatsApp
        │   ├── estadisticas/
        │   │   ├── Prediccion.svelte       # Viandas a cocinar el próximo día hábil
        │   │   ├── TarjetaKpi.svelte       # Un indicador con su variación
        │   │   ├── GraficoSemanas.svelte   # Ventas de las últimas 8 semanas
        │   │   ├── BarrasHorizontales.svelte # Rankings: platos más pedidos y promedio por día
        │   │   └── MejoresClientes.svelte  # Top 5 de clientes
        │   └── menu/
        │       ├── MenuProximosDias.svelte # Plato y stock de los próximos 10 días hábiles
        │       ├── PrecioVianda.svelte     # Precio de la vianda
        │       ├── HorarioPedidos.svelte   # Horario de pedidos
        │       ├── WhatsappLocal.svelte    # WhatsApp del local
        │       └── ListaPlatos.svelte      # Catálogo de platos con foto
        └── liquid-glass/       # Motor WebGL2 del "Liquid Glass Logo" de ReactDrops (licencia en cada archivo)
```
