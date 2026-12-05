<script setup>
import { Download } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'

definePageMeta({ permission: 'production.view' })

const auth = useAuthStore()
const sites = useSitesStore()
const api = useApi()
const rows = ref([])
const loading = ref(false)
const error = ref('')
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

onMounted(async () => {
  if (!sites.list.length) sites.fetchAll()
  loading.value = true
  try { rows.value = await api('/production') } catch (e) { error.value = e.message } finally { loading.value = false }
})

const blank = () => ({ date: today, site_id: sites.currentSiteId || '', shift: '', ore_t: '', waste_t: '', notes: '' })
const form = reactive(blank())
const errors = ref({})
// After the first submit, messages update while the user types, so a fixed field clears at once.
const tried = ref(false)
watch(form, () => { if (tried.value) errors.value = validateProduction(form) }, { deep: true })
const msg = ref('')
async function submit() {
  msg.value = ''
  tried.value = true
  errors.value = validateProduction(form)
  if (!isValid(errors.value)) return nextTick(() => document.querySelector('[aria-invalid="true"]')?.focus())
  try {
    const r = await api('/production', { method: 'POST', body: { ...form } })
    rows.value.unshift(r)
    msg.value = `Logged ${r.ore_t.toLocaleString()} t of ore for ${r.site_name}, ${r.shift} shift.`
    tried.value = false
    Object.assign(form, blank())
  } catch (e) { errors.value = e.fieldErrors ?? {}; msg.value = ''; if (!Object.keys(errors.value).length) error.value = e.message }
}

const shown = computed(() => rows.value.filter((r) => sites.matchesCurrent(r.site_id)))
// Chart: ore per day for the last 14 days, one bar per site
const days = computed(() => [...new Set(shown.value.map((r) => r.date))].sort().slice(-14))
const siteIds = computed(() => [...new Set(shown.value.map((r) => r.site_id))].sort())
const COLORS = ['#f59e0b', '#2b2f36', '#16845b']
const value = (d, s) => shown.value.filter((r) => r.date === d && r.site_id === s).reduce((a, r) => a + r.ore_t, 0)
const max = computed(() => Math.max(1, ...days.value.flatMap((d) => siteIds.value.map((s) => value(d, s)))))
const totalOre = computed(() => shown.value.filter((r) => days.value.includes(r.date)).reduce((a, r) => a + r.ore_t, 0))
const nameOf = (id) => sites.list.find((s) => s.id === id)?.name ?? `Site ${id}`
const short = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function exportCsv() {
  const head = 'date,site,shift,ore_t,waste_t,logged_by,notes'
  const lines = shown.value.map((r) => [r.date, r.site_name, r.shift, r.ore_t, r.waste_t, r.logged_by, `"${(r.notes || '').replace(/"/g, '""')}"`].join(','))
  const url = URL.createObjectURL(new Blob([[head, ...lines].join('\n')], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: `minetrack-production-${today}.csv` }).click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <section>
    <div class="page-head">
      <div><h1>Production log</h1><p class="subtitle">Daily ore and waste tonnage per site and shift.</p></div>
      <button v-if="auth.can('reports.export')" class="btn" @click="exportCsv"><Download :size="16" /> Export CSV</button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div class="top">
      <div class="card">
        <h2>Ore per day, last 14 days</h2>
        <p class="muted small">{{ totalOre.toLocaleString() }} t total</p>
        <div class="chart" role="img" :aria-label="`Bar chart of ore tonnes per day for ${siteIds.map(nameOf).join(', ')}`">
          <div v-for="d in days" :key="d" class="day">
            <div class="bars"><span v-for="(s, k) in siteIds" :key="s" class="bar" :style="{ height: (value(d, s) / max) * 100 + '%', background: COLORS[k % 3] }" :title="`${nameOf(s)}: ${value(d, s)} t`"></span></div>
            <span class="lbl">{{ short(d).split(' ')[1] }}</span>
          </div>
        </div>
        <div class="legend"><span v-for="(s, k) in siteIds" :key="s"><i :style="{ background: COLORS[k % 3] }"></i>{{ nameOf(s) }}</span></div>
      </div>

      <form v-if="auth.can('production.log')" class="card" novalidate @submit.prevent="submit">
        <h2>Log production</h2>
        <p v-if="msg" class="alert alert-success" role="status">{{ msg }}</p>
        <div class="grid-2">
          <div><label class="field" for="date">Date *<input id="date" v-model="form.date" type="date" :max="today" :aria-invalid="!!errors.date" aria-describedby="date-error" /></label>
            <p v-if="errors.date" id="date-error" class="error" role="alert">{{ errors.date }}</p></div>
          <div><label class="field" for="site">Site *<select id="site" v-model="form.site_id" :aria-invalid="!!errors.site_id" aria-describedby="site-error"><option value="">Select a site</option><option v-for="s in sites.list" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
            <p v-if="errors.site_id" id="site-error" class="error" role="alert">{{ errors.site_id }}</p></div>
          <div><label class="field" for="shift">Shift *<select id="shift" v-model="form.shift" :aria-invalid="!!errors.shift" aria-describedby="shift-error"><option value="">Select a shift</option><option>Morning</option><option>Day</option><option>Night</option></select></label>
            <p v-if="errors.shift" id="shift-error" class="error" role="alert">{{ errors.shift }}</p></div>
          <div></div>
          <div><label class="field" for="ore">Ore (tonnes) *<input id="ore" v-model="form.ore_t" type="number" min="0" step="1" :aria-invalid="!!errors.ore_t" aria-describedby="ore-error" /></label>
            <p v-if="errors.ore_t" id="ore-error" class="error" role="alert">{{ errors.ore_t }}</p></div>
          <div><label class="field" for="waste">Waste (tonnes) *<input id="waste" v-model="form.waste_t" type="number" min="0" step="1" :aria-invalid="!!errors.waste_t" aria-describedby="waste-error" /></label>
            <p v-if="errors.waste_t" id="waste-error" class="error" role="alert">{{ errors.waste_t }}</p></div>
        </div>
        <label class="field" for="notes">Notes<input id="notes" v-model="form.notes" type="text" maxlength="200" /></label>
        <button class="btn btn-primary full">Save entry</button>
      </form>
    </div>

    <div class="card">
      <p v-if="loading">Loading...</p>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>Date</th><th>Site</th><th>Shift</th><th>Ore (t)</th><th>Waste (t)</th><th>Strip ratio</th><th>Logged by</th></tr></thead>
          <tbody>
            <tr v-for="r in shown.slice(0, 30)" :key="r.id"><td>{{ r.date }}</td><td>{{ r.site_name }}</td><td>{{ r.shift }}</td>
              <td>{{ r.ore_t.toLocaleString() }}</td><td>{{ r.waste_t.toLocaleString() }}</td><td>{{ r.ore_t ? (r.waste_t / r.ore_t).toFixed(2) : '—' }}</td><td>{{ r.logged_by }}</td></tr>
            <tr v-if="!shown.length"><td colspan="7" class="empty">No production logged yet.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped>
.top { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1.25rem; margin-bottom: 1.25rem; align-items: start; }
.chart { display: flex; gap: 0.35rem; height: 200px; align-items: flex-end; margin-top: 1rem; }
.day { flex: 1; display: flex; flex-direction: column; height: 100%; align-items: center; }
.bars { flex: 1; width: 100%; display: flex; align-items: flex-end; gap: 2px; justify-content: center; }
.bar { flex: 1; max-width: 12px; border-radius: 3px 3px 0 0; min-height: 1px; }
.lbl { font-size: 0.7rem; color: var(--muted); margin-top: 0.25rem; }
.legend { display: flex; gap: 1rem; font-size: 0.82rem; color: var(--muted); margin-top: 0.6rem; }
.legend span { display: inline-flex; gap: 0.35rem; align-items: center; }
.legend i { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
.full { width: 100%; justify-content: center; margin-top: 1rem; }
@media (max-width: 1000px) { .top { grid-template-columns: 1fr; } }
</style>