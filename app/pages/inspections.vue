<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'
import { useEquipmentStore } from '~/stores/equipment'

definePageMeta({ permission: 'inspection.view' })

const auth = useAuthStore()
const sites = useSitesStore()
const equipment = useEquipmentStore()
const api = useApi()
const list = ref([])
const loading = ref(false)
const error = ref('')
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const CHECKS = [['brakes', 'Brakes'], ['lights_horn', 'Lights and horn'], ['hydraulics', 'Hydraulics (no leaks)'], ['tyres_tracks', 'Tyres or tracks'], ['fire_extinguisher', 'Fire extinguisher']]

onMounted(async () => {
  loading.value = true
  try { await equipment.fetchAll(); list.value = await api('/inspections') } catch (e) { error.value = e.message } finally { loading.value = false }
})

const blank = () => ({ equipment_id: '', date: today, checks: Object.fromEntries(CHECKS.map(([k]) => [k, ''])), notes: '' })
const form = reactive(blank())
const errors = ref({})
// After the first submit, messages update while the user types, so a fixed field clears at once.
const tried = ref(false)
watch(form, () => { if (tried.value) errors.value = validateInspection(form) }, { deep: true })
const msg = ref('')
async function submit() {
  msg.value = ''
  tried.value = true
  errors.value = validateInspection(form)
  if (!isValid(errors.value)) return nextTick(() => document.querySelector('[aria-invalid="true"]')?.focus())
  try {
    const r = await api('/inspections', { method: 'POST', body: JSON.parse(JSON.stringify(form)) })
    list.value.unshift(r)
    msg.value = r.result === 'pass' ? `${r.equipment_name} passed the inspection and is Active.` : `${r.equipment_name} failed the inspection and was set to Maintenance.`
    tried.value = false
    Object.assign(form, blank())
    equipment.fetchAll()
  } catch (e) { errors.value = e.fieldErrors ?? {}; if (!Object.keys(errors.value).length) error.value = e.message }
}
const eqShown = computed(() => equipment.list.filter((e) => sites.matchesCurrent(e.site_id)))
const shown = computed(() => list.value.filter((r) => eqShown.value.some((e) => e.id === r.equipment_id)))
const failed = (r) => CHECKS.filter(([k]) => r.checks[k] === 'fail').map(([, l]) => l).join(', ')
</script>

<template>
  <section>
    <h1>Inspections</h1>
    <p class="subtitle">Pre-start equipment inspections. A failed inspection sends the equipment to maintenance; a passed one returns it to service.</p>
    <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>

    <div class="layout">
      <form v-if="auth.can('inspection.record')" class="card" novalidate @submit.prevent="submit">
        <h2>Record an inspection</h2>
        <p v-if="msg" class="alert alert-success" role="status">{{ msg }}</p>
        <label class="field" for="eq">Equipment *<select id="eq" v-model="form.equipment_id" :aria-invalid="!!errors.equipment_id" aria-describedby="eq-error"><option value="">Select equipment</option><option v-for="e in eqShown" :key="e.id" :value="e.id">{{ e.name }} ({{ e.site_name }})</option></select></label>
        <p v-if="errors.equipment_id" id="eq-error" class="error" role="alert">{{ errors.equipment_id }}</p>
        <label class="field" for="idate">Date *<input id="idate" v-model="form.date" type="date" :max="today" :aria-invalid="!!errors.date" aria-describedby="idate-error" /></label>
        <p v-if="errors.date" id="idate-error" class="error" role="alert">{{ errors.date }}</p>

        <fieldset class="checks" :aria-invalid="!!errors.checks" aria-describedby="checks-error">
          <legend>Checklist *</legend>
          <div v-for="[k, label] in CHECKS" :key="k" class="check-row">
            <span>{{ label }}</span>
            <label class="pf"><input v-model="form.checks[k]" type="radio" :name="k" value="pass" /> Pass</label>
            <label class="pf"><input v-model="form.checks[k]" type="radio" :name="k" value="fail" /> Fail</label>
          </div>
        </fieldset>
        <p v-if="errors.checks" id="checks-error" class="error" role="alert">{{ errors.checks }}</p>
        <label class="field" for="inotes">Notes<input id="inotes" v-model="form.notes" type="text" maxlength="200" /></label>
        <button class="btn btn-primary full">Save inspection</button>
      </form>

      <div class="card">
        <h2>Recent inspections</h2>
        <p v-if="loading">Loading...</p>
        <div v-else class="table-wrap">
          <table class="data">
            <thead><tr><th>Date</th><th>Equipment</th><th>Result</th><th>Failed items</th><th>Inspector</th></tr></thead>
            <tbody>
              <tr v-for="r in shown" :key="r.id"><td>{{ r.date }}</td><td><strong>{{ r.equipment_name }}</strong></td>
                <td><StatusBadge :status="r.result" kind="inspection" /></td><td>{{ failed(r) || '—' }}</td><td>{{ r.inspector }}</td></tr>
              <tr v-if="!shown.length"><td colspan="5" class="empty">No inspections recorded.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: 380px 1fr; gap: 1.25rem; align-items: start; }
.checks { border: 1px solid var(--border); border-radius: 10px; margin: 1rem 0 0; padding: 0.5rem 0.9rem 0.7rem; }
.checks[aria-invalid='true'] { border: 2px solid var(--red); }
legend { font-weight: 600; font-size: 0.9rem; padding: 0 0.3rem; }
.check-row { display: grid; grid-template-columns: 1fr auto auto; gap: 0.75rem; align-items: center; padding: 0.4rem 0; border-top: 1px solid var(--border); font-size: 0.92rem; }
.check-row:first-of-type { border-top: 0; }
.pf { display: inline-flex; gap: 0.3rem; align-items: center; }
.pf input { accent-color: #b45309; }
.full { width: 100%; justify-content: center; margin-top: 1rem; }
.layout > * { min-width: 0; }
@media (max-width: 1000px) { .layout { grid-template-columns: minmax(0, 1fr); } }
</style>