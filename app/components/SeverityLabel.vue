<script setup>
defineProps({ severity: String })
const COLORS = { low: '#16845b', medium: '#d97706', high: '#b91c1c', critical: '#7f1d1d' }
</script>

<template>
  <span class="sev"><i :style="{ background: COLORS[severity] }" aria-hidden="true"></i>{{ severity }}</span>
</template>