<script>
  import CalendarCheck from '@lucide/svelte/icons/calendar-check'
  import Moon from '@lucide/svelte/icons/moon'
  import Sun from '@lucide/svelte/icons/sun'
  import { MediaQuery } from 'svelte/reactivity'
  import { formatDate, t } from './lib/i18n.js'

  let { checkedAt, stale, onreset } = $props()
  const systemDark = new MediaQuery('prefers-color-scheme: dark')
  let override = $state(null)
  const dark = $derived(override ?? systemDark.current)
  const switchLabel = $derived(dark ? t.lightTheme : t.darkTheme)

  function toggleTheme() {
    override = dark === systemDark.current ? !dark : null
    document.documentElement.style.colorScheme = override === null ? '' : dark ? 'dark' : 'light'
  }
</script>

<header>
  <div class="bar">
    <a href="#/" onclick={onreset}>
      <!-- Same picture as the icon in index.html. -->
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="7" /><path d="M9 21l7-10 7 10" /></svg>
      releases-info
    </a>
    {#if checkedAt}
      <span class={['checked', { stale }]} title={stale ? t.stale : undefined}>
        <CalendarCheck size={16} aria-hidden="true" />
        <span>{t.checked}</span>
        <time datetime={checkedAt}>{formatDate(checkedAt, 'long')}</time>
      </span>
    {/if}
    <button class="icon-button" aria-label={switchLabel} title={switchLabel} onclick={toggleTheme}>
      {#if dark}<Sun size={19} aria-hidden="true" />{:else}<Moon size={18} aria-hidden="true" />{/if}
    </button>
  </div>
</header>

<style>
  header { padding-inline: var(--content-inset); container-type: inline-size; background: var(--surface); border-bottom: 1px solid var(--line); }
  .bar { display: flex; align-items: center; gap: 20px; min-height: 62px; }
  a { display: flex; align-items: center; gap: 11px; margin-right: auto; color: var(--ink); font-size: 18px; font-weight: 700; letter-spacing: -.025em; text-decoration: none; }
  rect { fill: #2a5bd0; }
  path { fill: none; stroke: #fff; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
  .checked { display: flex; align-items: center; gap: 4px; color: var(--muted); font-size: 14px; }
  .checked :global(svg) { margin-right: 4px; }
  .stale { color: var(--caution); }
  button { margin-right: -8px; flex: none; }
  @media (max-height: 850px), (max-width: 540px) {
    .bar { min-height: 54px; }
  }
  @container (max-width: 508px) {
    .bar { gap: 12px; }
    a { font-size: 16px; gap: 8px; }
    a svg { width: 26px; height: 26px; }
    .checked { font-size: 13px; }
    .checked span { position: absolute; clip-path: inset(50%); }
  }
  @container (max-width: 328px) {
    .checked :global(svg) { display: none; }
  }
</style>
