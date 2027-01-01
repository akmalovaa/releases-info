<script>
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import { t } from './lib/i18n.js'

  let { counts, filters, query = $bindable(), filter = $bindable() } = $props()
  let input
</script>

<div class="heading">
  <h1>{t.title}</h1>
  <div class="search">
    <Search size={17} aria-hidden="true" />
    <input type="search" bind:this={input} bind:value={query} aria-label={t.searchHint} title={t.searchHint} placeholder={t.search} />
    {#if query}
      <button class="icon-button" aria-label={t.clear} onclick={() => { query = ''; input.focus() }}>
        <X size={16} aria-hidden="true" />
      </button>
    {/if}
  </div>
</div>

<div class="filters" role="group" aria-label={t.status}>
  {#each filters as key (key)}
    <button class={key} aria-pressed={filter === key} onclick={() => filter = key}>
      {t.filters[key]} <span>{counts[key] ?? 0}</span>
    </button>
  {/each}
</div>

<style>
  .heading, .search, .filters, button { display: flex; align-items: center; }
  .heading { justify-content: space-between; gap: 16px; }
  .search { padding-left: 12px; height: 38px; width: 234px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); border-radius: 9px; }
  .search:focus-within { outline: 2px solid var(--accent); outline-offset: 1px; }
  .search button { flex: none; justify-content: center; }
  input { min-width: 0; width: 100%; height: 100%; padding: 0 9px; font-size: 14px; outline: none; color: var(--ink); background: none; border: 0; }
  input::placeholder { color: var(--muted); opacity: 1; }
  input::-webkit-search-cancel-button { display: none; }

  .filters { flex-wrap: wrap; column-gap: 26px; margin: 14px 0 18px; border-bottom: 1px solid var(--line); }
  .filters button { position: relative; gap: 8px; min-height: 46px; color: var(--muted); font-size: 14px; font-weight: 550; }
  .filters button:hover, .filters [aria-pressed=true] { color: var(--ink); }
  .filters [aria-pressed=true]::after { content: ''; position: absolute; inset: auto 0 -1px; height: 2px; background: var(--accent); }
  .all { --tone: var(--accent); }
  .filters span { min-width: 22px; padding: 1px 6px; border-radius: 6px; color: var(--tone); background: color-mix(in srgb, var(--tone) 12%, transparent); font-size: 13px; font-weight: 650; font-variant-numeric: tabular-nums; line-height: 18px; }

  @media (min-width: 801px) and (max-height: 850px) {
    .filters { margin-block: 8px 12px; }
    .filters button { min-height: 40px; }
  }
  @container (max-width: 680px) {
    h1 { font-size: 23px; }
    .search { width: 190px; }
    .filters { margin-block: 10px 14px; column-gap: 16px; }
    .filters button { gap: 5px; }
  }
  @container (max-width: 500px) {
    .heading { flex-direction: column; align-items: stretch; gap: 12px; }
    .search { width: 100%; height: 40px; }
    input { font-size: 16px; }
    .filters { justify-content: space-between; column-gap: 8px; margin-block: 4px 12px; }
    .filters button { font-size: 13px; gap: 4px; min-height: 42px; }
    .filters span { min-width: 18px; padding: 0 4px; font-size: 12px; }
  }
  @container (max-width: 320px) {
    .filters { column-gap: 4px; }
    .filters button { font-size: 12px; gap: 3px; }
    .filters span { min-width: 15px; padding-inline: 3px; }
  }
</style>
