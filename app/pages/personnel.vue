<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'

definePageMeta({ permission: 'personnel.view' })

const auth = useAuthStore()
const sites = useSitesStore()
const api = useApi()
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const date = ref(today)
const people = ref([])
const loading = ref(false)
const error = ref('')
const msg = ref('')

async function load() {
  loading.value = true; error.value = ''
  try { people.value = await api('/personnel', { query: { date: date.value } }) } catch (e) { error.value = e.message } finally { loading.value = false }
}
onMounted(load)
watch(date, load)

const shown = computed(() => people.value.filter((p) => sites.matchesCurrent(p.site_id)))
const present = computed(() => shown.value.filter((p) => ['present', 'late'].includes(p.status)).length)
async function setStatus(p, status) {
  msg.value = ''; error.value = ''
  try { await api('/attendance', { method: 'PATCH', body: { person_id: p.id, date: date.value, status } }); p.status = status; msg.value = `Saved: ${p.full_name} is ${status.replace('_', ' ')}.` }
  catch (e) { error.value = e.message }
}
</script>

<template>
  <section>
    <h1>Personnel &amp; attendance</h1>
    <p class="subtitle">Track team assignments and daily attendance.</p>

    <div class="card">
      <div class="filters">
        <label class="field" for="date">Attendance date<input id="date" v-model="date" type="date" :max="today" /></label>
        <p class="onsite"><strong>{{ present }}</strong> of {{ shown.length }} on site</p>
      </div>
      <p v-if="msg" class="alert alert-success" role="status">{{ msg }}</p>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
      <p v-if="loading">Loading...</p>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>Name</th><th>Position</th><th>Site</th><th>Shift</th><th>Status</th><th v-if="auth.can('personnel.manage')">Record</th></tr></thead>
          <tbody>
            <tr v-for="p in shown" :key="p.id">
              <td><strong>{{ p.full_name }}</strong></td><td>{{ p.position }}</td><td>{{ p.site_name }}</td><td>{{ p.shift }}</td>
              <td><StatusBadge :status="p.status" kind="attendance" /></td>
              <td v-if="auth.can('personnel.manage')">
                <label class="sr-only" :for="`a${p.id}`">Attendance of {{ p.full_name }}</label>
                <select :id="`a${p.id}`" class="mini-select" :value="p.status === 'not_recorded' ? '' : p.status" @change="setStatus(p, $event.target.value)">
                  <option value="" disabled>Choose</option><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="off_shift">Off shift</option>
                </select>
              </td>
            </tr>
            <tr v-if="!shown.length"><td colspan="6" class="empty">No personnel at this site.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped>
.onsite { margin: 0 0 0.6rem; font-size: 1rem; }
.onsite strong { font-size: 1.6rem; color: #92400e; }
.mini-select { padding: 0.35rem 0.5rem; border: 1px solid var(--muted); border-radius: 8px; font: inherit; font-size: 0.88rem; background: #fff; }
</style>