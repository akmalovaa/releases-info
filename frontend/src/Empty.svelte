<script>
  import FileText from '@lucide/svelte/icons/file-text'
  import Terminal from '@lucide/svelte/icons/terminal'
  import { t } from './lib/i18n.js'
</script>

<main>
  <h1>{t.emptyTitle}</h1>
  <p>{t.emptyNote}</p>
  <section>
    <h2><FileText size={18} aria-hidden="true" />{t.sampleTitle}</h2>
    <p>{t.sampleHint}</p>
    <pre>cp -i examples/nginx.md services/</pre>
  </section>
  <section>
    <h2><Terminal size={18} aria-hidden="true" />{t.agentTitle}</h2>
    <p>{t.agentHint}</p>
    <pre>{t.emptyPhrase}</pre>
  </section>
</main>

<style>
  main { width: min(620px, 100% - 32px); margin: clamp(24px, 9vh, 96px) auto 48px; }
  p { color: var(--muted); margin: 8px 0 0; text-wrap: pretty; overflow-wrap: anywhere; }
  section { background: var(--surface); padding: clamp(16px, 4vw, 22px); border: 1px solid var(--line); border-radius: 12px; margin-top: 20px; }
  h2 { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 650; margin: 0; }
  h2 :global(svg) { color: var(--accent); }
  /* One click selects the whole command. */
  pre { margin: 10px 0 0; padding: 14px 16px; border-radius: 8px; background: var(--side); line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; user-select: all; }
</style>
