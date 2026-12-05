<script setup>
import { Tractor, TriangleAlert, Plus, ChevronRight, Clock, ClipboardList, CircleCheck } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'
import { useEquipmentStore } from '~/stores/equipment'
import { useIncidentsStore, OPEN_STATUSES } from '~/stores/incidents'

const auth = useAuthStore()
const sites = useSitesStore()
const equipment = useEquipmentStore()
const incidents = useIncidentsStore()
const api = useApi()
const route = useRoute()

const isStaff = computed(() => auth.can('incident.view_site'))
const shift = ref(null)
const production = ref([])
const loadError = ref('')

onMounted(async () => {
  try {
    const jobs = [incidents.fetchAll(), api('/shift').then((s) => (shift.value = s))]
    if (auth.can('equipment.view')) jobs.push(equipment.fetchAll())
    if (auth.can('production.view')) jobs.push(api('/production').then((p) => (production.value = p)))
    await Promise.all(jobs)
  } catch { loadError.value = 'Could not load dashboard data.' }
})

// Everything below follows the site picked in the sidebar switcher.
const eqList = computed(() => equipment.list.filter((e) => sites.matchesCurrent(e.site_id)))
const incList = computed(() => incidents.list.filter((i) => sites.matchesCurrent(i.site_id)))
const openList = computed(() => incList.value.filter((i) => OPEN_STATUSES.includes(i.status)))
const highOpen = computed(() => openList.value.filter((i) => ['high', 'critical'].includes(i.severity)).length)
const overdue = computed(() => openList.value.reduce((n, i) => n + i.overdue_actions, 0))
const mine = computed(() => incidents.list.filter((i) => i.reporter_id === auth.user?.id))
const recent = computed(() => (isStaff.value ? incList.value : mine.value).slice(0, 5))

// Ore production for the last 7 days (data visualization)
const days = computed(() => {
  const out = []
  for (let k = 6; k >= 0; k--) {
    const d = new Date(); d.setDate(d.getDate() - k)
    const key = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
    const rows = production.value.filter((r) => r.date === key && sites.matchesCurrent(r.site_id))
    out.push({ key, label: d.toLocaleDateString('en-US', { weekday: 'short' }), ore: rows.reduce((s, r) => s + r.ore_t, 0) })
  }
  return out
})
const maxOre = computed(() => Math.max(1, ...days.value.map((d) => d.ore)))
const weekTotal = computed(() => days.value.reduce((s, d) => s + d.ore, 0))

const percent = computed(() => (shift.value ? Math.round((shift.value.checked_in / shift.value.total) * 100) : 0))
const fmtDate = (t) => new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
const placeText = computed(() => {
  const one = sites.currentSite ?? (sites.list.length === 1 ? sites.list[0] : null)
  return one ? `at ${one.name}` : 'across your sites'
})
const firstName = computed(() => auth.user?.full_name.split(' ')[0])
</script>

<template>
  <section>
    <div class="page-head">
      <div>
        <h1>Welcome, {{ firstName }}</h1>
        <p class="subtitle">Here's what's happening {{ placeText }} today.</p>
      </div>
      <NuxtLink v-if="auth.can('incident.create')" to="/incidents/new" class="btn btn-primary"><Plus :size="18" /> Report incident</NuxtLink>
    </div>

    <p v-if="route.query.denied" class="alert alert-error" role="alert">You do not have access to {{ route.query.denied }}. Ask an Admin if you need it.</p>
    <p v-if="loadError || incidents.error" class="error" role="alert">{{ loadError || incidents.error }}</p>
    <p v-if="auth.user?.must_change_password" class="alert alert-info">You signed in with a temporary password. <NuxtLink to="/profile">Set a new password</NuxtLink>.</p>

    <div v-if="isStaff" class="stats">
      <StatCard v-if="auth.can('equipment.view')" label="Active equipment" :value="equipment.loading ? '…' : eqList.filter((e) => e.status === 'active').length" :note="'of ' + eqList.length + ' total'" color="green"><Tractor :size="22" /></StatCard>
      <StatCard v-if="auth.can('equipment.view')" label="In maintenance" :value="equipment.loading ? '…' : eqList.filter((e) => e.status === 'maintenance').length" note="Needs attention" color="amber"><Tractor :size="22" /></StatCard>
      <StatCard label="Open incidents" :value="incidents.loading ? '…' : openList.length" :note="highOpen + ' high priority'" color="red"><TriangleAlert :size="22" /></StatCard>
      <StatCard label="Overdue actions" :value="incidents.loading ? '…' : overdue" :note="overdue ? 'Follow up today' : 'None overdue'" :color="overdue ? 'red' : 'green'"><Clock :size="22" /></StatCard>
    </div>
    <div v-else class="stats">
      <StatCard label="My open reports" :value="mine.filter((i) => OPEN_STATUSES.includes(i.status)).length" note="Being handled" color="amber"><ClipboardList :size="22" /></StatCard>
      <StatCard label="Resolved or closed" :value="mine.filter((i) => ['resolved', 'closed'].includes(i.status)).length" :note="'of ' + mine.length + ' reports'" color="green"><CircleCheck :size="22" /></StatCard>
    </div>

    <div class="panels">
      <div class="card">
        <div class="panel-head">
          <div>
            <h2>{{ isStaff ? 'Recent incidents' : 'My recent reports' }}</h2>
            <p class="sub">{{ isStaff ? 'Latest safety reports at your sites' : 'Follow what happens after you report' }}</p>
          </div>
          <NuxtLink :to="isStaff ? '/incidents' : '/incidents/mine'" class="link">View all <ChevronRight :size="16" /></NuxtLink>
        </div>
        <p v-if="incidents.loading" class="sub">Loading...</p>
        <p v-else-if="!recent.length" class="empty">No incidents reported.</p>
        <ul class="list">
          <li v-for="item in recent" :key="item.id">
            <span class="sev-bar" :class="item.severity" aria-hidden="true"></span>
            <NuxtLink :to="`/incidents/${item.id}`" class="info">
              <p class="title">{{ item.title }}</p>
              <p class="sub">{{ item.id }} · {{ item.site_name }} · {{ fmtDate(item.reported_at) }}</p>
            </NuxtLink>
            <div class="tags"><SeverityLabel :severity="item.severity" /><StatusBadge :status="item.status" /></div>
          </li>
        </ul>
      </div>

      <div class="side">
        <div v-if="auth.can('production.view')" class="card">
          <h2>Ore production</h2>
          <p class="sub">Last 7 days · {{ weekTotal.toLocaleString() }} t total</p>
          <div class="chart" role="img" :aria-label="'Ore tonnes per day: ' + days.map((d) => `${d.label} ${d.ore}`).join(', ')">
            <div v-for="d in days" :key="d.key" class="col">
              <span class="val">{{ d.ore ? (d.ore / 1000).toFixed(1) + 'k' : '0' }}</span>
              <span class="bar" :style="{ height: Math.round((d.ore / maxOre) * 100) + '%' }"></span>
              <span class="day">{{ d.label }}</span>
            </div>
          </div>
          <NuxtLink to="/production" class="link small-link">Open production log <ChevronRight :size="16" /></NuxtLink>
        </div>

        <div v-if="shift" class="card">
          <h2>Today's shift</h2>
          <p class="sub">{{ shift.name }} overview</p>
          <div class="shift-box"><strong>{{ shift.start }} — {{ shift.end }}</strong><span class="badge b-green">Active</span></div>
          <div class="checked"><span>Team checked in</span><strong>{{ shift.checked_in }} / {{ shift.total }}</strong></div>
          <div class="progress" role="progressbar" aria-label="Team checked in" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent">
            <div class="progress-fill" :style="{ width: percent + '%' }"></div>
          </div>
          <div class="site-row">
            <span class="avatar" aria-hidden="true">{{ shift.site.slice(0, 2).toUpperCase() }}</span>
            <div><p class="title">{{ shift.site }}</p><p class="sub">{{ shift.weather }}</p></div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.panels { display: grid; gap: 1.25rem; grid-template-columns: 3fr 2fr; }
.side { display: grid; gap: 1.25rem; align-content: start; }
.sub { margin: 0.2rem 0 0; font-size: 0.85rem; color: var(--muted); }
.title { margin: 0; font-weight: 600; }
.panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.link { display: inline-flex; align-items: center; color: #92600a; font-weight: 600; text-decoration: none; }
.small-link { margin-top: 0.75rem; font-size: 0.9rem; }
.list { list-style: none; margin: 1rem 0 0; padding: 0; }
.list li { display: flex; align-items: center; gap: 0.9rem; padding: 0.8rem 0; border-top: 1px solid var(--border); }
.info { flex: 1; text-decoration: none; min-width: 0; }
.info:hover .title { text-decoration: underline; }
.tags { display: flex; flex-direction: column; align-items: flex-end; gap: 0.3rem; }
.sev-bar { width: 4px; align-self: stretch; border-radius: 4px; background: var(--green); }
.sev-bar.medium { background: var(--accent); } .sev-bar.high, .sev-bar.critical { background: var(--red); }
.chart { display: flex; align-items: flex-end; gap: 0.5rem; height: 150px; margin-top: 1rem; }
.col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 0.25rem; }
.bar { width: 100%; max-width: 34px; background: var(--accent); border-radius: 6px 6px 0 0; min-height: 2px; }
.val { font-size: 0.7rem; color: var(--muted); }
.day { font-size: 0.75rem; color: var(--muted); }
.shift-box { display: flex; justify-content: space-between; align-items: center; background: #f3f4f6; border-radius: 10px; padding: 0.9rem 1rem; margin: 1rem 0; }
.checked { display: flex; justify-content: space-between; margin-bottom: 0.5rem; }
.progress { height: 8px; background: #e5e7eb; border-radius: 999px; overflow: hidden; }
.progress-fill { height: 100%; background: var(--accent); }
.site-row { display: flex; align-items: center; gap: 0.75rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--border); }
.avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--dark); color: #fff; font-weight: 600; display: grid; place-items: center; }
@media (max-width: 1000px) { .panels { grid-template-columns: 1fr; } }
</style>