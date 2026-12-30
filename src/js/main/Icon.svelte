<script lang="ts" module>
  const shapes = {
    play: "M3 1.5v13l11-6.5z",
    stop: "M3 3h10v10H3z",
    prev: "M3 2h2v12H3zM14 2v12L6 8z",
    next: "M11 2h2v12h-2zM2 2v12l8-6z",
    close: "M3.4 2 8 6.6 12.6 2 14 3.4 9.4 8l4.6 4.6-1.4 1.4L8 9.4 3.4 14 2 12.6 6.6 8 2 3.4z",
    loop: "M4 4h7V1.5L15 5l-4 3.5V6H4v3H2V6a2 2 0 0 1 2-2zm8 8H5v2.5L1 11l4-3.5V10h7V7h2v3a2 2 0 0 1-2 2z",
    gear: "M7 1h2l.4 1.9 1.3.6L12.4 2.4l1.4 1.4-1.1 1.7.6 1.3L15 7v2l-1.7.3-.6 1.4 1 1.6-1.4 1.4-1.6-1-1.4.6L9 15H7l-.3-1.7-1.4-.6-1.6 1-1.4-1.4 1-1.6-.6-1.4L1 9V7l1.7-.3.6-1.4-1-1.6 1.4-1.4 1.6 1 1.4-.6zM8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
    link: "M9 1h6v6h-2V4.4L7.7 9.7 6.3 8.3 11.6 3H9zM2 3h5v2H3v8h8V9h2v6H1V3z",
  };
  export type IconName = keyof typeof shapes;
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props();
</script>

<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d={shapes[name]} /></svg>
