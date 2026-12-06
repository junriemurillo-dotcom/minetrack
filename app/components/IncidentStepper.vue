<script setup>
import { Check } from 'lucide-vue-next'
const props = defineProps({ status: String, compact: Boolean })
const STEPS = [
  { value: 'reported', label: 'Reported' }, { value: 'under_review', label: 'Under review' },
  { value: 'in_progress', label: 'Action in progress' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }
]
const index = computed(() => STEPS.findIndex((s) => s.value === props.status))
</script>

<template>
  <div v-if="status === 'rejected'" class="alert alert-info">This report was rejected (for example, a duplicate). See the activity for the reason.</div>
  <ol v-else-if="!compact" class="stepper" :aria-label="`Progress: step ${index + 1} of 5, ${STEPS[index]?.label}`">
    <li v-for="(s, i) in STEPS" :key="s.value" :class="{ done: i < index || status === 'closed', current: i === index && status !== 'closed' }">
      <span class="c"><Check v-if="i < index || status === 'closed'" :size="14" /><template v-else>{{ i + 1 }}</template></span>
      <span>{{ s.label }}</span>
    </li>
  </ol>
  <div v-else>
    <div class="bar" aria-hidden="true">
      <i v-for="(s, i) in STEPS" :key="s.value" :class="{ f: i < index || status === 'closed', c: i === index && status !== 'closed' }"></i>
    </div>
    <p class="cap">Step {{ index + 1 }} of 5 · {{ STEPS[index]?.label }}</p>
  </div>
</template>

<style scoped>
.stepper { list-style: none; margin: 0 0 1.25rem; padding: 0.9rem 1rem; display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem;
  background: #fff; border: 1px solid var(--border); border-radius: 12px; }
.stepper li { display: flex; align-items: center; gap: 0.5rem; color: var(--muted); font-weight: 600; font-size: 0.9rem; }
.stepper li + li::before { content: ''; width: 28px; height: 2px; background: var(--border); margin-right: 0.25rem; }
.stepper li.done + li::before, .stepper li.done::before { background: var(--green); }
.c { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: #f3f4f6; font-size: 0.8rem; }
.done { color: var(--text); } .done .c { background: var(--green); color: #fff; }
.current { color: var(--text); } .current .c { background: var(--accent); box-shadow: 0 0 0 4px #fde68a; }
.bar { display: flex; gap: 4px; margin-top: 0.6rem; }
.bar i { flex: 1; height: 6px; border-radius: 9px; background: #e5e7eb; }
.bar i.f { background: var(--green); } .bar i.c { background: var(--accent); }
.cap { font-size: 0.78rem; color: var(--muted); margin: 0.35rem 0 0; }
</style>