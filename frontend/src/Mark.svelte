<script>
  import CircleArrowUp from '@lucide/svelte/icons/circle-arrow-up'
  import Clock from '@lucide/svelte/icons/clock'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import CircleMinus from '@lucide/svelte/icons/circle-minus'
  import CircleDashed from '@lucide/svelte/icons/circle-dashed'

  let { verdict, size = 16 } = $props()
  const marks = { update_now: CircleArrowUp, can_wait: Clock, current: CircleCheck, skip: CircleMinus, unknown: CircleDashed }
  const Shape = $derived(marks[verdict])
</script>

<Shape {size} strokeWidth={2.2} aria-hidden="true" />
