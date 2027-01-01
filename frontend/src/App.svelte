<script>
  import { tick } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import Details from './Details.svelte'
  import Empty from './Empty.svelte'
  import Header from './Header.svelte'
  import ProductTable from './ProductTable.svelte'
  import Toolbar from './Toolbar.svelte'
  import { loadServices } from './lib/api.js'
  import { t } from './lib/i18n.js'
  import { commonCheckDate, filterServices, isStale, sortByUrgency } from './lib/products.js'

  const REFRESH_MS = 15_000
  const isPhone = new MediaQuery('max-width: 800px')

  let view = $state('loading')
  let products = $state([])
  let problems = $state([])
  let isOffline = $state(false)
  let selectedId = $state(location.hash.slice(1))
  let filter = $state('all')
  let query = $state('')
  const checkedAt = $derived(commonCheckDate(products))
  const list = $derived(filterServices(products, query, filter))
  const chosen = $derived(list.rows.find((product) => product.id === selectedId))

  // Filtering out a row closes its review without taking focus away from the search field.
  $effect(() => {
    if (!chosen && products.some((product) => product.id === selectedId)) {
      history.replaceState(history.state, '', '#/')
      selectedId = '/'
    }
  })

  function resetFilters() {
    filter = 'all'
    query = ''
  }

  async function refresh() {
    const loaded = await loadServices()
    isOffline = !loaded
    if (isOffline) return
    products = sortByUrgency(loaded.products)
    problems = loaded.problems
    view = 'list'
  }

  /** Resizing the list can move the selected row out of view. */
  async function followHash() {
    const previousId = chosen?.id
    selectedId = location.hash.slice(1)
    // Back/forward navigation can point to a service outside the current filter.
    if (selectedId && selectedId !== '/' && !chosen) resetFilters()
    await tick()
    if (chosen) {
      if (isPhone.current) document.querySelector('aside h2')?.focus({ preventScroll: true })
      else document.getElementById(`to-${selectedId}`)?.closest('tr')?.scrollIntoView({ block: 'nearest' })
    } else if (previousId) document.getElementById(`to-${previousId}`)?.focus()
  }

  function closeOnEscape(event) {
    if (event.key !== 'Escape') return
    if (event.target.type === 'search' && query) query = ''
    else if (chosen) location.hash = '/'
  }

  $effect(() => {
    refresh()
    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, REFRESH_MS)
    return () => clearInterval(timer)
  })
</script>

<svelte:window onhashchange={followHash} onkeydown={closeOnEscape} />
<svelte:document onvisibilitychange={() => !document.hidden && refresh()} />

{#if view === 'loading'}
  {#if isOffline}
    <main class="message" role="alert"><h1>{t.offline}</h1><p>{t.offlineRetry}</p></main>
  {:else}
    <main class="message"><p>{t.loading}</p></main>
  {/if}
{:else}
  <div class={['screen', { chosen }]}>
    <Header {checkedAt} stale={checkedAt && isStale(products[0])} onreset={resetFilters} />
    {#if isOffline}<p class="alert banner" role="alert">{t.offline} {t.offlineData}</p>{/if}
    {#if problems.length}
      <div class="alert banner" role="alert">
        {t.brokenFiles}
        <ul>{#each problems as problem (problem.file)}<li><strong>{problem.file}</strong>: {problem.message}</li>{/each}</ul>
      </div>
    {/if}
    {#if !products.length && !problems.length}
      <Empty />
    {:else if products.length}
      <div class="panes">
        <!-- On a phone the panel covers the table, so the table must not take the focus. -->
        <main inert={Boolean(chosen) && isPhone.current}>
          <div class="list">
            <Toolbar bind:query bind:filter counts={list.counts} filters={list.filters} />
            {#if list.rows.length}
              <ProductTable products={list.rows} chosenId={chosen?.id} showChecked={!checkedAt} />
            {:else}
              <div class="nothing" role="status">
                <p>{t.noMatches}</p>
                <button onclick={resetFilters}>{t.reset}</button>
              </div>
            {/if}
          </div>
        </main>
        {#if chosen}
          <aside aria-label={chosen.name}>
            {#key chosen.id}
              <div class="reading"><Details product={chosen} /></div>
            {/key}
          </aside>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .message { width: min(480px, 100% - 40px); margin: 18vh auto 0; }
  .message p { color: var(--muted); }

  .screen {
    --content-inset: max(var(--gutter), (100% - var(--content)) / 2);
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }
  .panes {
    --panel: 0px;
    --list-end: var(--content-inset);
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  @media (width > 800px) {
    /* Use the right gutter first, then narrow the list. Keep the header and left edge fixed. */
    .chosen .panes {
      --panel: clamp(420px, 36vw, 640px);
      --list-end: max(clamp(16px, 2vw, 32px), var(--content-inset) - var(--panel));
    }
  }
  .banner { margin: 0; padding: 10px 24px; border-radius: 0; }
  .banner ul { max-height: 30vh; margin: 6px 0 0; padding-left: 20px; overflow-y: auto; overflow-wrap: anywhere; }
  main:not(.message), .reading { height: 100%; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent; }
  main:not(.message) {
    margin-inline-end: var(--panel);
    padding-inline: var(--content-inset) var(--list-end);
    container-type: inline-size;
    scroll-padding-top: 42px;
  }
  .list { padding-block: 32px 28px; }
  .nothing { text-align: center; padding: 56px 0; color: var(--muted); }
  .nothing p { margin: 0 0 8px; }
  .nothing button { color: var(--accent); font-weight: 600; }
  .nothing button:hover { text-decoration: underline; }

  aside { position: absolute; inset: 0 0 0 auto; z-index: 2; width: var(--panel); container-type: inline-size; background: var(--surface); border-left: 1px solid var(--line); animation: open .18s ease-out; }
  .reading { overscroll-behavior: contain; }
  @keyframes open { from { transform: translateX(32px); opacity: 0; } }

  @media (max-height: 850px) {
    .list { padding-block: 20px; }
  }
  @media (max-width: 800px) {
    .screen { --content-inset: 16px; }
    .list { padding-block: 20px 32px; }
    aside { width: 100%; border: 0; }
  }
  @media (prefers-reduced-motion: reduce) { aside { animation: none; } }
</style>
