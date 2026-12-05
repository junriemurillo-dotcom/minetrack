<script setup>
// One badge for every status: always text plus a color pair with at least 6:1 contrast.
const props = defineProps({ status: String, kind: { type: String, default: 'incident' } })
const MAP = {
  incident: { reported: ['Reported', 'b-gray'], under_review: ['Under review', 'b-blue'], in_progress: ['Action in progress', 'b-amber'],
    resolved: ['Resolved', 'b-green'], closed: ['Closed', 'b-purple'], rejected: ['Rejected', 'b-gray'] },
  equipment: { active: ['Active', 'b-green'], maintenance: ['Maintenance', 'b-amber'], out_of_service: ['Out of service', 'b-red'] },
  account: { active: ['Active', 'b-green'], pending: ['Pending', 'b-amber'], suspended: ['Suspended', 'b-red'], rejected: ['Rejected', 'b-gray'] },
  attendance: { present: ['Present', 'b-green'], late: ['Late', 'b-amber'], absent: ['Absent', 'b-red'], off_shift: ['Off shift', 'b-gray'], not_recorded: ['Not recorded', 'b-gray'] },
  inspection: { pass: ['Passed', 'b-green'], fail: ['Failed', 'b-red'] },
  severity: { low: ['Low', 'b-green'], medium: ['Medium', 'b-amber'], high: ['High', 'b-red'], critical: ['Critical', 'b-red'] },
  action: { done: ['Done', 'b-green'], open: ['Open', 'b-amber'], overdue: ['Overdue', 'b-red'] }
}
const info = computed(() => MAP[props.kind]?.[props.status] ?? [props.status, 'b-gray'])
</script>

<template>
  <span class="badge" :class="info[1]">{{ info[0] }}</span>
</template>