<script>
  import { pickTint } from './lib/products.js'

  let { product, size } = $props()
  let failedUrl = $state(null)
  const letter = $derived([...product.name][0].toUpperCase())
</script>

<!-- The name is always next to the icon, so screen readers skip it. -->
<span class="tile" style:--size="{size}px" aria-hidden="true">
  {#if product.icon && product.icon !== failedUrl}
    <img src={product.icon} alt="" referrerpolicy="no-referrer" onerror={() => (failedUrl = product.icon)} />
  {:else}
    <span class="letter tint-{pickTint(product.id)}">{letter}</span>
  {/if}
</span>

<style>
  /* Light in both themes: many logos have black parts that disappear on a dark page. */
  .tile { flex: none; display: block; width: var(--size); height: var(--size); overflow: hidden; border-radius: 22%; background: #fff; box-shadow: 0 0 0 1px var(--line); }
  img { display: block; width: 100%; height: 100%; padding: 12%; object-fit: contain; }
  .letter { display: grid; place-items: center; height: 100%; color: #fff; font-size: calc(var(--size) * .54); font-weight: 600; line-height: 1; }
  /* No red, orange or green: these colors mean urgency. */
  .tint-0 { background: #3565c4; }
  .tint-1 { background: #6a51bd; }
  .tint-2 { background: #96499f; }
  .tint-3 { background: #24758f; }
  .tint-4 { background: #5b6478; }
</style>
