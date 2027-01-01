<script>
  import { splitText } from './lib/products.js'

  let { text } = $props()
</script>

{#each splitText(text) as part}{#if part.kind === 'code'}<code>{part.text}</code>{:else if part.kind === 'cve'}<span>{part.text}</span>{:else}{part.text}{/if}{/each}

<style>
  code { padding: .1em .3em; border-radius: 4px; background: var(--hover); overflow-wrap: anywhere; }
  /* Quieter than the text: what the vulnerability does matters more than its number. */
  span { color: var(--muted); white-space: nowrap; }
</style>
