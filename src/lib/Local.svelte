<script>
  import PedidosHoy from './PedidosHoy.svelte'

  // Carga diferida: Menú, Clientes y Estadísticas se descargan al abrir su pestaña
  let cargadas = {}
  const cargarPestaña = {
    menu: () => (cargadas.menu ??= import('./MenuDia.svelte')),
    clientes: () => (cargadas.clientes ??= import('./Clientes.svelte')),
    estadisticas: () => (cargadas.estadisticas ??= import('./Estadisticas.svelte'))
  }

  let pestaña = $state('pedidos')

  const pestañas = [
    { id: 'pedidos', texto: 'Pedidos', icono: 'bi-receipt' },
    { id: 'menu', texto: 'Menú', icono: 'bi-journal-text' },
    { id: 'clientes', texto: 'Clientes', icono: 'bi-people' },
    { id: 'estadisticas', texto: 'Estadísticas', icono: 'bi-bar-chart-line' }
  ]
</script>

<div class="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
  <div>
    <p class="text-secondary mb-1">Panel del local</p>
    <h1 class="h3 fw-bold mb-0">{pestañas.find((p) => p.id === pestaña).texto}</h1>
  </div>

  <ul class="nav nav-pills flex-nowrap overflow-auto bg-surface rounded-pill p-1 shadow-sm pestañas">
    {#each pestañas as p (p.id)}
      <li class="nav-item">
        <button
          class="nav-link rounded-pill"
          class:active={pestaña === p.id}
          aria-current={pestaña === p.id ? 'page' : undefined}
          aria-label={p.texto}
          onclick={() => (pestaña = p.id)}
        >
          <!-- En el celular las pestañas inactivas muestran solo el ícono: entran las 4 sin scroll -->
          <i class="bi {p.icono}" class:me-1={pestaña === p.id}></i><span
            class="d-sm-inline"
            class:d-none={pestaña !== p.id}
            class:ms-1={pestaña !== p.id}>{p.texto}</span>
        </button>
      </li>
    {/each}
  </ul>
</div>

{#if pestaña === 'pedidos'}
  <PedidosHoy />
{:else}
  {#await cargarPestaña[pestaña]()}
    <div class="text-center py-5"><div class="spinner-border text-primary" role="status"></div></div>
  {:then { default: Vista }}
    <Vista />
  {:catch}
    <div class="alert alert-danger">No se pudo cargar esta sección. Revisá tu conexión y recargá la página.</div>
  {/await}
{/if}

<style>
  /* sin barra de scroll visible si igual hiciera falta deslizar */
  .pestañas { scrollbar-width: none; }
  .pestañas::-webkit-scrollbar { display: none; }
</style>
