<script>
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { formatDate, formatLag, t } from './lib/i18n.js'
  import { findBehind, findVerdict, groupInstallations, isStale } from './lib/products.js'
  import Icon from './Icon.svelte'
  import Mark from './Mark.svelte'

  let { products, chosenId, showChecked } = $props()
  const rows = $derived(products.map(describe))

  /** Show all locations but only the versions that still need attention, if any. */
  function describe(product) {
    const behind = findBehind(product)
    const displayed = behind.length ? behind : product.installations
    return {
      product,
      isChosen: product.id === chosenId,
      verdict: findVerdict(product),
      installed: groupInstallations(displayed).map((item) => ({
        ...item,
        coverage: item.locations.length < product.installations.length && t.installedOn(item.locations.length, product.installations.length),
      })),
      locations: product.installations.map((item) => item.location).join(', '),
      lag: formatLag(product),
    }
  }
</script>

{#snippet release(version, date, coverage)}
  <span class="number">{version}</span>
  {#if coverage}<span class="note">{coverage}</span>{:else if date}<time class="note" datetime={date}>{formatDate(date)}</time>{/if}
{/snippet}

<table>
  <caption class="sr-only">{t.back}</caption>
  <thead>
    <tr>
      <th class="name" scope="col">{t.name}</th>
      <th scope="col">{t.installed}</th>
      <th scope="col">{t.latest}</th>
      <th class="behind" scope="col">{t.behind}</th>
      <th class="status" scope="col">{t.status}</th>
    </tr>
  </thead>
  <tbody>
    {#each rows as { product, isChosen, ...row } (product.id)}
      <tr class={{ isChosen }}>
        <th class="name" scope="row">
          <div class="title">
            <Icon {product} size={34} />
            <div>
              <!-- The link covers the whole row. The chosen row closes the panel. -->
              <a id="to-{product.id}" href={isChosen ? '#/' : `#${product.id}`} aria-current={isChosen ? 'true' : undefined}>{product.name}</a>
              {#if row.locations}<span class="note locations" title={row.locations}>{row.locations}</span>{/if}
              {#if showChecked}
                <span class={['note', { stale: isStale(product) }]}>
                  {#if product.checked_at}{t.checkedShort} {formatDate(product.checked_at)}{:else}{t.neverCheckedShort}{/if}
                </span>
              {/if}
            </div>
          </div>
        </th>
        <td class="installed">
          {#each row.installed as item (item.version)}
            {@render release(item.version, item.released_at, item.coverage)}
          {:else}
            <span class="none">{t.noVersion}</span>
          {/each}
        </td>
        <td>
          {#if product.latest}
            {@render release(product.latest.version, product.latest.released_at)}
          {:else}
            <span class="none">{t.noVersion}</span>
          {/if}
        </td>
        <td class="behind">
          {#each row.lag as text, index}
            <span class={index ? 'note' : 'lag'}>{text}</span>
          {:else}
            <span class="none">—</span>
          {/each}
        </td>
        <td class="status {row.verdict}" title={t.verdicts[row.verdict]}>
          <div class="status-content">
            <span class="label"><Mark verdict={row.verdict} />{t.filters[row.verdict]}</span>
            <ChevronRight size={17} aria-hidden="true" />
          </div>
        </td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table { width: 100%; border-spacing: 0; table-layout: fixed; background: var(--surface); border-radius: 12px; border: 1px solid var(--line); }
  th, td { padding: 12px; vertical-align: middle; text-align: left; overflow-wrap: anywhere; }
  thead th { position: sticky; top: 0; z-index: 1; background: var(--side); color: var(--muted); font-size: 13px; font-weight: 550; padding-block: 10px; }
  thead th:first-child { border-top-left-radius: 11px; }
  thead th:last-child { border-top-right-radius: 11px; }
  tbody th, td { border-top: 1px solid var(--line); }
  tbody tr:last-child .name { border-bottom-left-radius: 11px; }
  tbody tr:last-child .status { border-bottom-right-radius: 11px; }
  .name { width: 28%; padding-left: 20px; }
  .status { width: 20%; padding-right: 18px; }

  .status-content { display: flex; align-items: center; justify-content: space-between; gap: 6px; color: var(--muted); }
  .label { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border-radius: 7px; color: var(--tone); background: color-mix(in srgb, var(--tone) 10%, transparent); font-size: 13px; font-weight: 600; line-height: 18px; }

  tbody tr { position: relative; }
  tbody tr:hover > * { background: var(--hover); }
  tbody tr.isChosen > * { background: var(--selected); }
  tbody tr.isChosen .name { box-shadow: inset 3px 0 var(--accent); }
  tr:hover .status-content, tr.isChosen .status-content { color: var(--accent); }
  a { color: var(--ink); font-size: 16px; font-weight: 635; letter-spacing: -.01em; text-decoration: none; }
  a::after { content: ''; position: absolute; inset: 0; }
  a:focus-visible { outline: none; }
  a:focus-visible::after { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 6px; }

  .title { display: flex; align-items: center; gap: 13px; }
  .title > div { min-width: 0; }
  .number, .lag, .note, .none { display: block; }
  .number, .lag, .none, .title { line-height: 1.4; }
  .number, .lag { font-variant-numeric: tabular-nums; }
  .installed { color: var(--muted); }
  .lag { font-weight: 480; }
  .note { margin-top: 2px; color: var(--muted); font-size: 13px; line-height: 1.4; font-weight: 400; }
  .locations { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .stale { color: var(--caution); }
  .note + .number, .number + .number { margin-top: 8px; }
  .none { color: var(--muted); }

  @container (max-width: 880px) {
    th, td { padding-inline: 8px; }
    .name { padding-left: 14px; }
    .title { gap: 10px; }
    .status { width: 154px; padding-right: 12px; }
    a { font-size: 15px; }
    .label { padding: 4px 7px; gap: 5px; white-space: nowrap; font-size: 12px; }
  }
  @container (max-width: 720px) {
    .status-content :global(> svg) { display: none; }
  }
  /* The gap is also shown in the open review. */
  @container (min-width: 500px) and (max-width: 720px) {
    th, td { padding-inline: 5px; }
    .name { width: 37%; padding-left: 10px; }
    .title { gap: 8px; }
    .locations { font-size: 12px; }
    .behind { display: none; }
    .status { width: 121px; padding-right: 8px; }
    .number { font-size: 14px; }
  }
  @media (min-width: 801px) and (max-height: 850px) {
    th, td { padding-block: 7px; }
    thead th { padding-block: 8px; }
  }

  /* Keep all five values readable in a narrow pane and on a phone. */
  @container (width < 500px) {
    table, thead, tbody { display: block; }
    tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 8px; padding: 10px 14px; }
    th, td, .name, .status { width: auto; padding: 0; border: 0; }
    thead { position: sticky; top: 0; z-index: 1; border-radius: 11px 11px 0 0; background: var(--side); }
    thead tr { padding-block: 9px; }
    thead th { position: static; padding: 0; }
    thead .name, thead .status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    tbody tr { border-top: 1px solid var(--line); row-gap: 7px; }
    tbody tr:last-child { border-radius: 0 0 11px 11px; }
    tbody tr:hover { background: var(--hover); }
    tbody tr.isChosen { background: var(--selected); box-shadow: inset 3px 0 var(--accent); }
    tbody .name { grid-area: 1 / 1 / auto / span 2; }
    tbody tr.isChosen .name { box-shadow: none; }
    tbody .status { grid-area: 1 / 3; align-self: center; justify-self: end; }
  }
  @container (max-width: 400px) {
    tr { padding-inline: 12px; }
    td { font-size: 14px; }
    thead th, .note { font-size: 12px; }
  }
  @container (max-width: 320px) {
    tr { padding-inline: 9px; column-gap: 4px; }
    td { font-size: 13px; }
    .title { gap: 7px; }
    .label { font-size: 12px; padding-inline: 5px; }
  }
</style>
