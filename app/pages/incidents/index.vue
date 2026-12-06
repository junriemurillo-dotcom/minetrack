<script setup>
import { Plus, Search, MapPin } from 'lucide-vue-next'
import { useIncidentsStore, STATUSES, OPEN_STATUSES } from '~/stores/incidents'
import { useSitesStore } from '~/stores/sites'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ permission: 'incident.view_site' })

const auth = useAuthStore()
const store = useIncidentsStore()
const sites = useSitesStore()
onMounted(() => store.fetchAll())

const search = ref('')
const severity = ref('')
const status = ref('open') // open | all | one status | overdue
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

const scoped = computed(() => store.list.filter((i) => sites.matchesCurrent(i.site_id)))
const counts = computed(() => ({
  ...Object.fromEntries(STATUSES.map((s) => [s.value, scoped.value.filter((i) => i.status === s.value).length])),
  overdue: scoped.value.filter((i) => OPEN_STATUSES.includes(i.status) && i.overdue_actions > 0).length
}))
const CARDS = [
  { key: 'reported', label: 'Reported', color: '#6b7280' }, { key: 'under_review', label: 'Under review', color: '#1e40af' },
  { key: 'in_progress', label: 'Action in progress', color: '#f59e0b' }, { key: 'resolved', label: 'Resolved', color: '#16845b' },
  { key: 'closed', label: 'Closed', color: '#5b21b6' }, { key: 'overdue', label: 'With overdue actions', color: '#b91c1c' }
]
const rows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return scoped.value.filter((i) =>
    (!q || i.id.toLowerCase().includes(q) || i.title.toLowerCase().includes(q)) &&
    (!severity.value || i.severity === severity.value) &&
    (status.value === 'all' || (status.value === 'open' && OPEN_STATUSES.includes(i.status)) ||
     (status.value === 'overdue' && OPEN_STATUSES.includes(i.status) && i.overdue_actions > 0) || i.status === status.value))
})
const toggle = (k) => (status.value = status.value === k ? 'all' : k)
const fmt = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
</script>

<template>
  <section>
    <div class="page-head">
      <div>
        <h1>Incidents</h1>
        <p class="subtitle">Monitor every report from submission to closure{{ sites.currentSite ? ` at ${sites.currentSite.name}` : ' across your sites' }}.</p>
      </div>
      <NuxtLink v-if="auth.can('incident.create')" to="/incidents/new" class="btn btn-primary"><Plus :size="18" /> Report incident</NuxtLink>
    </div>

    <div class="chip-stats" role="group" aria-label="Filter by status">
      <button v-for="c in CARDS" :key="c.key" class="chip-stat" :style="{ borderLeftColor: c.color }" :aria-pressed="status === c.key" @click="toggle(c.key)">
        <strong>{{ counts[c.key] }}</strong><span>{{ c.label }}</span>
      </button>
    </div>

    <div class="card">
      <div class="filters">
        <label class="field" for="q">Search<input id="q" v-model="search" type="search" placeholder="ID or title…" /></label>
        <label class="field" for="sev">Severity
          <select id="sev" v-model="severity"><option value="">All</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select>
        </label>
        <label class="field" for="st">Status
          <select id="st" v-model="status">
            <option value="open">Open (not resolved)</option><option value="all">All</option>
            <option v-for="s in STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option><option value="overdue">With overdue actions</option>
          </select>
        </label>
        <NuxtLink v-if="auth.can('sites.view')" to="/sites" class="btn"><MapPin :size="16" /> View on map</NuxtLink>
      </div>

      <p v-if="store.loading">Loading...</p>
      <p v-else-if="store.error" class="error" role="alert">{{ store.error }}</p>
      <div v-else class="table-wrap">
        <table class="data">
          <caption class="sr-only">Incidents, {{ rows.length }} shown</caption>
          <thead><tr><th>ID</th><th>Title</th><th>Site</th><th>Severity</th><th>Status</th><th>Assigned to</th><th>Next due</th><th>Reported</th></tr></thead>
          <tbody>
            <tr v-for="i in rows" :key="i.id" class="clickable" @click="navigateTo(`/incidents/${i.id}`)">
              <td class="nowrap"><NuxtLink :to="`/incidents/${i.id}`" @click.stop><strong>{{ i.id }}</strong></NuxtLink></td>
              <td>{{ i.title }}</td>
              <td>{{ i.site_name }}</td>
              <td><SeverityLabel :severity="i.severity" /></td>
              <td><StatusBadge :status="i.status" /></td>
              <td>{{ i.assignees.join(', ') || '—' }}</td>
              <td><span v-if="i.next_due" :class="{ overdue: i.next_due < today }">{{ fmt(i.next_due) }}{{ i.next_due < today ? ' · overdue' : '' }}</span><span v-else>—</span></td>
              <td>{{ fmt(i.reported_at) }}</td>
            </tr>
            <tr v-if="!rows.length"><td colspan="8" class="empty">No incidents match these filters.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>