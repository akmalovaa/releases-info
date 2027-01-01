<script>
  import X from '@lucide/svelte/icons/x'
  import ExternalLink from '@lucide/svelte/icons/external-link'
  import ShieldAlert from '@lucide/svelte/icons/shield-alert'
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert'
  import Lightbulb from '@lucide/svelte/icons/lightbulb'
  import Bookmark from '@lucide/svelte/icons/bookmark'
  import { formatDate, formatLag, t } from './lib/i18n.js'
  import { findBehind, findMissing, findOldest, findVerdict, groupInstallations, isStale } from './lib/products.js'
  import { isSameVersion } from '../shared/versions.js'
  import Icon from './Icon.svelte'
  import Mark from './Mark.svelte'
  import RichText from './RichText.svelte'

  let { product } = $props()
  const verdict = $derived(findVerdict(product))
  const review = $derived(product.status === 'outdated' ? product.review : null)
  const missing = $derived(findMissing(product))
  const sections = { security: ShieldAlert, breaking: TriangleAlert, highlights: Lightbulb }

  const behind = $derived(findBehind(product))
  const lag = $derived(formatLag(product))

  const LONG_VERSION = 16
  const hasLong = $derived([...product.installations, product.latest].some((item) => item?.version.length > LONG_VERSION))

  function showHost(url) {
    const { host, pathname } = new URL(url)
    return host + pathname.replace(/\/$/, '')
  }

  function showReleaseDate(date) {
    return date ? `${t.from} ${formatDate(date)}` : t.noDate
  }
</script>

<article>
  <header>
    <Icon {product} size={42} />
    <div>
      <h2 tabindex="-1">{product.name}</h2>
      {#if product.description}<p class="description">{product.description}</p>{/if}
    </div>
    <a class="icon-button" href="#/" aria-label={t.close} title={t.close}><X size={20} aria-hidden="true" /></a>
  </header>
  <div class="recommendation {verdict}">
    <p class="verdict"><Mark {verdict} size={18} />{t.verdicts[verdict]}</p>
    {#if review}
      <p class="headline"><RichText text={review.headline} /></p>
    {:else if missing}
      <p class="headline">{t.missing[missing]} {t.askAgent}</p>
    {/if}
  </div>

  <dl class={{ long: hasLong }}>
    <div>
      <dt>{t.installed}</dt>
      {#each groupInstallations(product.installations) as item (item.version)}
        <dd class="number installed">{item.version}</dd>
        <dd class="about"><span class="place">{item.locations.join(', ')}</span>{showReleaseDate(item.released_at)}{#if behind.length && product.latest && isSameVersion(item.version, product.latest.version)}<span class="done">{t.alreadyLatest}</span>{/if}</dd>
      {:else}
        <dd class="number none">{t.noVersion}</dd>
      {/each}
    </div>
    {#if product.status !== 'current'}
      <div>
        <dt>{t.latest}</dt>
        {#if product.latest}
          <dd class="number">
            {#if product.latest.url}
              <a class="release" href={product.latest.url} target="_blank" rel="noreferrer"><span>{product.latest.version}</span><ExternalLink size={16} aria-hidden="true" /></a>
            {:else}
              {product.latest.version}
            {/if}
          </dd>
          <dd class="about">{#if product.branch && missing !== 'branch'}<span class="place">{t.inBranch} {product.branch}</span>{/if}{showReleaseDate(product.latest.released_at)}</dd>
        {:else}
          <dd class="number none">{t.noVersion}</dd>
        {/if}
      </div>
    {/if}
    {#if lag.length}
      <div class="lag">
        <dt>{t.behind}</dt>
        <dd>{lag.join(' · ')}</dd>
      </div>
    {/if}
  </dl>

  {#if review}
    {#each Object.entries(sections) as [section, SymbolIcon] (section)}
      {#if review[section].length}
        <section class={section}>
          <h3><SymbolIcon size={18} aria-hidden="true" />{t[section]}</h3>
          <ul>{#each review[section] as point}<li><RichText text={point} /></li>{/each}</ul>
        </section>
      {/if}
    {/each}
  {/if}

  {#if product.notes.length}
    <section class="notes">
      <h3><Bookmark size={18} aria-hidden="true" />{t.notes}</h3>
      <ul>{#each product.notes as note}<li><RichText text={note} /></li>{/each}</ul>
    </section>
  {/if}

  <footer>
    {#if review}
      <details>
        <summary>{t.sources} ({review.sources.length})</summary>
        <p>{t.covers(findOldest(product).version, product.latest.version)}</p>
        <ul>{#each review.sources as url}<li><a href={url} target="_blank" rel="noreferrer">{showHost(url)}</a></li>{/each}</ul>
      </details>
    {/if}
    {#if product.releases_url}
      <p><a href={product.releases_url} target="_blank" rel="noreferrer">{t.releases} <ExternalLink size={13} aria-hidden="true" /></a></p>
    {/if}
    <p>{t.checked}: {product.checked_at ? formatDate(product.checked_at) : t.neverChecked}{#if isStale(product)}<span class="stale">{t.stale}</span>{/if}</p>
  </footer>
</article>

<style>
  article { padding: 0 clamp(18px, 5cqi, 32px) 48px; }
  header { display: flex; align-items: center; gap: 14px; padding: 24px 0; position: sticky; top: 0; background: var(--surface); z-index: 1; }
  header div { min-width: 0; overflow-wrap: anywhere; }
  header a { flex: none; align-self: flex-start; margin: -4px -8px 0 auto; }
  h2 { font-size: 24px; font-weight: 680; letter-spacing: -.02em; line-height: 1.2; margin: 0; }
  h2:focus { outline: none; }
  .description { margin: 2px 0 0; color: var(--muted); font-size: 14px; line-height: 1.45; text-wrap: pretty; }
  .recommendation { padding: 15px 17px; border-radius: 10px; background: color-mix(in srgb, var(--tone) 8%, transparent); }
  .verdict { display: flex; align-items: center; gap: 8px; margin: 0; font-weight: 650; color: var(--tone); }
  .headline { margin: 7px 0 0; font-size: 16px; line-height: 1.5; text-wrap: pretty; overflow-wrap: anywhere; }

  /* Installed and latest side by side, so that the versions can be compared at a glance. */
  dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin: 0; padding: 20px 0; border-bottom: 1px solid var(--line); }
  dt { color: var(--muted); font-size: 13px; }
  dd { margin: 0; }
  .number { margin-top: 2px; font-size: 23px; font-variant-numeric: tabular-nums; line-height: 1.3; letter-spacing: -.01em; overflow-wrap: anywhere; }
  .installed { color: var(--muted); }
  .release { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; color: inherit; text-decoration: none; }
  .release :global(svg) { color: var(--accent); }
  .release:hover { text-decoration: underline; }
  .none { color: var(--muted); font-size: 18px; font-weight: 400; letter-spacing: 0; }
  .about { margin-top: 4px; color: var(--muted); font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
  .about + .number { margin-top: 14px; }
  .place { display: block; color: var(--ink); }
  .done { display: block; color: var(--good); }
  .lag { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 12px; margin-top: -6px; font-size: 14px; }
  /* Long versions need the full width. */
  .long { grid-template-columns: minmax(0, 1fr); }
  .long .number { font-size: 18px; line-height: 1.4; letter-spacing: 0; }

  section { margin-top: 24px; }
  h3 { display: flex; gap: 8px; align-items: center; margin: 0 0 10px; font-size: 17px; font-weight: 650; line-height: 1.4; }
  .security :global(svg) { color: var(--urgent); }
  .breaking :global(svg) { color: var(--caution); }
  .highlights :global(svg) { color: var(--good); }
  .notes :global(svg) { color: var(--accent); }
  ul { max-width: 40em; margin: 0; padding-left: 18px; }
  li { padding-left: 2px; overflow-wrap: anywhere; text-wrap: pretty; }
  li::marker { color: var(--muted); }
  li + li { margin-top: 8px; }

  footer { margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 14px; overflow-wrap: anywhere; }
  footer p { margin: 8px 0 0; }
  footer ul { margin: 8px 0 16px; }
  footer li + li { margin-top: 4px; }
  summary { width: fit-content; cursor: pointer; }
  summary:hover { color: var(--ink); }
  .stale { display: block; color: var(--caution); }

  /* The width of the panel, not of the window. */
  @container (max-width: 520px) {
    header { padding-block: 18px; gap: 12px; }
    h2 { font-size: 22px; }
    .number { font-size: 20px; }
    .recommendation { padding: 14px; }
  }
  @media (max-height: 480px) { header { position: static; } }
</style>
