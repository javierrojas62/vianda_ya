<!-- chips de los días con menú, solo en celular y tablet (en compu se elige desde las listas laterales) -->
<script>
  import { textoDia } from '../../fechas.js'

  let { menus, pedidos, seleccionada, hoy, onElegirDia } = $props()
</script>

<div class="dias d-flex d-lg-none gap-2 overflow-auto pb-2 mb-3">
  {#each menus as m (m.fecha)}
    <button
      class="btn btn-sm rounded-pill text-nowrap text-capitalize"
      class:btn-primary={m.fecha === seleccionada}
      class:btn-outline-secondary={m.fecha !== seleccionada}
      class:bg-surface={m.fecha !== seleccionada}
      aria-pressed={m.fecha === seleccionada}
      onclick={() => onElegirDia(m.fecha)}
    >
      {m.fecha === hoy ? 'Hoy' : textoDia(m.fecha).corto}
      {#if pedidos[m.fecha]}
        <i class="bi bi-check-circle-fill ms-1" class:text-success={m.fecha !== seleccionada}></i>
      {/if}
    </button>
  {/each}
</div>

<style>
  .dias { scrollbar-width: thin; }
</style>
