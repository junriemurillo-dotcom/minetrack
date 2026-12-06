<script setup>
import { Crosshair, MapPin, TriangleAlert } from 'lucide-vue-next'
import { useIncidentsStore } from '~/stores/incidents'
import { useSitesStore } from '~/stores/sites'
import { useEquipmentStore } from '~/stores/equipment'

definePageMeta({ permission: 'incident.create' })

const incidents = useIncidentsStore()
const sites = useSitesStore()
const equipment = useEquipmentStore()
onMounted(async () => {
  await Promise.all([sites.list.length ? null : sites.fetchAll(), equipment.fetchAll()])
  if (!form.site_id) form.site_id = sites.currentSiteId || (sites.list.length === 1 ? sites.list[0].id : '')
})

const severities = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['critical', 'Critical']]
const types = ['Equipment failure', 'Injury or near miss', 'Environmental', 'Safety violation', 'Other']

const blank = () => ({ when: '', site_id: '', severity: '', type: '', title: '', description: '', equipment_id: '', latitude: null, longitude: null, accuracy: null, location_source: '' })
const form = reactive(blank())
const errors = ref({})
// After the first submit, messages update while the user types, so a fixed field clears at once.
const tried = ref(false)
watch(form, () => { if (tried.value) errors.value = validateIncident(form) }, { deep: true })
const message = ref('')
const saving = ref(false)
const locating = ref(false)
const locMsg = ref('')
const showMap = ref(false)

const site = computed(() => sites.list.find((s) => s.id === Number(form.site_id)))
const equipmentList = computed(() => equipment.list.filter((e) => !form.site_id || e.site_id === Number(form.site_id)))
const pin = computed(() => (form.latitude !== null ? { lat: form.latitude, lng: form.longitude } : null))
const distance = computed(() => (pin.value && site.value ? distanceM(pin.value.lat, pin.value.lng, site.value.latitude, site.value.longitude) : null))
const outside = computed(() => distance.value !== null && site.value && distance.value > site.value.radius_m)

// Geotagging: only runs when the user presses the button, and the browser asks for permission first.
function useMyLocation() {
  locMsg.value = ''
  if (!('geolocation' in navigator)) { locMsg.value = 'This browser cannot share its location. Drop the pin on the map instead.'; toggleMap(); return }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.latitude = pos.coords.latitude; form.longitude = pos.coords.longitude
      form.accuracy = pos.coords.accuracy; form.location_source = 'gps'; locating.value = false
    },
    (err) => {
      locating.value = false; if (!showMap.value) toggleMap()
      locMsg.value = err.code === 1 ? 'Location permission was denied. Drop the pin on the map instead, or skip this step.' : 'Could not find your location (no signal). Drop the pin on the map instead.'
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  )
}
function pick({ lat, lng }) { form.latitude = lat; form.longitude = lng; form.accuracy = null; form.location_source = 'map' }
// Opening the map keeps a GPS location; only an empty location starts at the site's center.
function toggleMap() {
  if (showMap.value) { showMap.value = false; return }
  if (!pin.value && site.value) pick({ lat: site.value.latitude, lng: site.value.longitude })
  showMap.value = true
}
function clearLocation() { Object.assign(form, { latitude: null, longitude: null, accuracy: null, location_source: '' }) }

async function submit() {
  message.value = ''
  tried.value = true
  errors.value = validateIncident(form)
  if (!isValid(errors.value)) return focusFirst()
  saving.value = true
  try {
    const created = await incidents.create({ ...form, site_id: Number(form.site_id), equipment_id: form.equipment_id || null })
    await navigateTo(`/incidents/${created.id}?created=1`)
  } catch (e) {
    errors.value = e.fieldErrors ?? {}; message.value = e.message; focusFirst()
  } finally { saving.value = false }
}
function focusFirst() { nextTick(() => document.querySelector('[aria-invalid="true"]')?.focus()) }
function resetAll() { tried.value = false; Object.assign(form, blank()); errors.value = {}; message.value = ''; locMsg.value = '' }
const attrs = (f) => ({ id: f, 'aria-invalid': !!errors.value[f], 'aria-describedby': `${f}-error` })
</script>

<template>
  <section>
    <h1>Report an incident</h1>
    <p class="subtitle">Record the details promptly. Fields marked with * are required.</p>

    <div class="danger" role="note"><TriangleAlert :size="20" aria-hidden="true" /><span><strong>Immediate danger?</strong> Make the area safe and call site emergency response first: <strong>555-0100</strong>.</span></div>

    <form class="card" novalidate @submit.prevent="submit">
      <p v-if="message" class="alert alert-error" role="alert">{{ message }}</p>

      <h2 class="step"><span>1</span>Incident details</h2>
      <div class="grid-2">
        <div><label class="field" for="when">Date and time *<input v-model="form.when" type="datetime-local" v-bind="attrs('when')" /></label>
          <p v-if="errors.when" id="when-error" class="error" role="alert">{{ errors.when }}</p></div>
        <div><label class="field" for="site_id">Site *
            <select v-model="form.site_id" v-bind="attrs('site_id')"><option value="">Select a site</option><option v-for="s in sites.list" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
          <p v-if="errors.site_id" id="site_id-error" class="error" role="alert">{{ errors.site_id }}</p></div>
        <div><label class="field" for="severity">Severity *
            <select v-model="form.severity" v-bind="attrs('severity')"><option value="">Select severity</option><option v-for="[v, l] in severities" :key="v" :value="v">{{ l }}</option></select></label>
          <p v-if="errors.severity" id="severity-error" class="error" role="alert">{{ errors.severity }}</p></div>
        <div><label class="field" for="type">Incident type *
            <select v-model="form.type" v-bind="attrs('type')"><option value="">Select incident type</option><option v-for="t in types" :key="t">{{ t }}</option></select></label>
          <p v-if="errors.type" id="type-error" class="error" role="alert">{{ errors.type }}</p></div>
      </div>

      <h2 class="step"><span>2</span>Location</h2>
      <p class="hint">Location is saved only with this report. MineTrack never tracks where you are.</p>
      <div class="loc-actions">
        <button type="button" class="btn" :disabled="locating" @click="useMyLocation"><Crosshair :size="16" />{{ locating ? 'Finding your location…' : 'Use my current location' }}</button>
        <button type="button" class="btn" :aria-expanded="showMap" @click="toggleMap"><MapPin :size="16" />{{ showMap ? 'Hide map' : pin ? 'Adjust the pin on a map' : 'Drop the pin on a map' }}</button>
        <button v-if="pin" type="button" class="btn btn-danger" @click="clearLocation">Clear location</button>
      </div>
      <p v-if="locMsg" class="alert alert-info" role="status">{{ locMsg }}</p>
      <div v-if="pin" class="gps" :class="{ warn: outside }" role="status">
        <MapPin :size="18" aria-hidden="true" />
        <span><strong>{{ fmtCoord(pin.lat, pin.lng) }}</strong><br>
          {{ form.location_source === 'gps' ? `GPS · accuracy ±${Math.round(form.accuracy)} m` : 'Set on the map' }}
          <template v-if="site"> · {{ outside ? `This location is outside ${site.name}. Check the site.` : `inside ${site.name}` }}</template></span>
      </div>
      <p v-else class="hint">No location yet. If you skip this, the site's center is used and the report is marked “approximate location”.</p>
      <p v-if="errors.location" id="location-error" class="error" role="alert">{{ errors.location }}</p>
      <ClientOnly><SiteMap v-if="showMap" mode="pick" :sites="site ? [site] : sites.list" :pin="pin" height="300px" label="Map for setting the incident location. Click the map or drag the pin." @pick="pick" /></ClientOnly>

      <h2 class="step"><span>3</span>Report</h2>
      <label class="field" for="title">Short title <span class="muted">(optional)</span><input id="title" v-model="form.title" type="text" maxlength="60" placeholder="e.g. Hydraulic leak on EX-12" /></label>
      <label class="field" for="description">Description *
        <textarea v-model="form.description" rows="5" placeholder="Describe the event, immediate actions taken and people involved..." v-bind="attrs('description')"></textarea></label>
      <p v-if="errors.description" id="description-error" class="error" role="alert">{{ errors.description }}</p>
      <p v-else class="hint">{{ form.description.trim().length }} / 20 characters minimum</p>

      <label class="field" for="equipment">Equipment involved (optional)
        <select id="equipment" v-model="form.equipment_id"><option value="">None</option><option v-for="item in equipmentList" :key="item.id" :value="item.id">{{ item.name }}</option></select>
      </label>

      <div class="actions">
        <button type="button" class="btn" @click="resetAll">Clear</button>
        <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Submit report' }}</button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.danger { display: flex; gap: 0.75rem; align-items: center; background: var(--dark); color: #fff; border-radius: 12px; padding: 0.85rem 1rem; margin-bottom: 1rem; }
.danger svg { color: var(--accent); flex: none; }
.step { display: flex; align-items: center; gap: 0.6rem; font-size: 1.05rem; font-weight: 600; margin: 1.5rem 0 0; }
.step:first-of-type { margin-top: 0.25rem; }
.step span { width: 24px; height: 24px; border-radius: 50%; background: var(--accent); display: grid; place-items: center; font-size: 0.8rem; }
.loc-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.75rem 0; }
.gps { display: flex; gap: 0.6rem; align-items: center; background: #dcfce7; color: #166534; border-radius: 10px; padding: 0.7rem 0.9rem; margin-bottom: 0.75rem; font-size: 0.92rem; }
.gps.warn { background: #fef3c7; color: #92400e; }
.actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem; }
</style>