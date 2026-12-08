<script setup>
import { Plus, Check, MapPin } from 'lucide-vue-next'
import { useIncidentsStore, STATUSES } from '~/stores/incidents'
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'
import { useEquipmentStore } from '~/stores/equipment'

definePageMeta({ permission: 'incident.view_own' })

const route = useRoute()
const auth = useAuthStore()
const store = useIncidentsStore()
const sites = useSitesStore()
const equipment = useEquipmentStore()
const api = useApi()
const id = computed(() => String(route.params.id))
const inc = computed(() => store.current)

const canAct = computed(() => auth.can('incident.assign_action') || auth.can('incident.update_status'))
const assignees = ref([])
const TEAMS = ['Maintenance team', 'Area crew', 'Contractor']

onMounted(async () => {
  await store.fetchOne(id.value)
  if (!sites.list.length) sites.fetchAll()
  if (auth.can('equipment.view') && !equipment.list.length) equipment.fetchAll()
  if (inc.value && auth.can('incident.assign_action')) assignees.value = await api(`/incidents/${id.value}/assignees`).catch(() => [])
})

const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const site = computed(() => sites.list.find((s) => s.id === inc.value?.site_id))
const eq = computed(() => equipment.list.find((e) => e.id === inc.value?.equipment_id))
const isClosed = computed(() => ['closed', 'rejected'].includes(inc.value?.status))
const actionState = (a) => (a.done_at ? 'done' : a.due < today ? 'overdue' : 'open')
const canComplete = (a) => !a.done_at && !isClosed.value && (auth.can('incident.assign_action') || (a.assignee_id === auth.user?.id && auth.can('incident.complete_action')))

// ---- Take action: change status ----
const statusForm = reactive({ status: '', note: '' })
const statusErrors = ref({})
const statusMsg = ref('')
const statusOptions = computed(() => STATUSES.filter((s) => s.value !== inc.value?.status && (s.value !== 'closed' || auth.can('incident.close'))))
async function saveStatus() {
  statusMsg.value = ''
  statusErrors.value = validateStatusChange(statusForm, { current: inc.value.status, openActions: inc.value.open_actions })
  if (!isValid(statusErrors.value)) return
  try {
    await store.updateStatus(inc.value.id, statusForm.status, statusForm.note)
    statusMsg.value = 'Status updated. The reporter was notified.'
    Object.assign(statusForm, { status: '', note: '' })
  } catch (e) { statusErrors.value = e.fieldErrors ?? {}; if (!Object.keys(statusErrors.value).length) statusErrors.value = { status: e.message } }
}

// ---- Take action: add corrective action ----
const actionForm = reactive({ task: '', assignee: '', due: '' })
const actionErrors = ref({})
const actionMsg = ref('')
async function addAction() {
  actionMsg.value = ''
  actionErrors.value = validateAction(actionForm)
  if (!isValid(actionErrors.value)) return
  const person = assignees.value.find((p) => `u${p.id}` === actionForm.assignee)
  try {
    await store.addAction(inc.value.id, { task: actionForm.task, assignee: person ? person.full_name : actionForm.assignee, assignee_id: person?.id ?? null, due: actionForm.due })
    actionMsg.value = 'Corrective action added.'
    Object.assign(actionForm, { task: '', assignee: '', due: '' })
    if (auth.can('equipment.view')) equipment.fetchAll()
  } catch (e) { actionErrors.value = e.fieldErrors ?? { task: e.message } }
}

// ---- Mark an action done ----
const doneFor = ref(null)
const doneNote = ref('')
const doneError = ref('')
async function complete(a) {
  doneError.value = ''
  if (doneNote.value.trim().length < 5) { doneError.value = 'Add a short note about what was done.'; return }
  try { await store.completeAction(inc.value.id, a.id, doneNote.value); doneFor.value = null; doneNote.value = '' }
  catch (e) { doneError.value = e.fieldErrors?.note ?? e.message }
}

const fmt = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const fmtDay = (t) => new Date(t + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const DOT = { reported: '#6b7280', under_review: '#1e40af', in_progress: '#f59e0b', resolved: '#16845b', closed: '#5b21b6', rejected: '#374151' }
</script>

<template>
  <section>
    <p class="crumbs"><NuxtLink :to="auth.can('incident.view_site') ? '/incidents' : '/incidents/mine'">{{ auth.can('incident.view_site') ? 'Incidents' : 'My reports' }}</NuxtLink> › {{ id }}</p>
    <p v-if="store.loading">Loading...</p>
    <p v-else-if="store.error" class="alert alert-error" role="alert">{{ store.error }}</p>

    <template v-else-if="inc">
      <p v-if="route.query.created" class="alert alert-success" role="status">Incident report {{ inc.id }} submitted. The Safety Officers for {{ inc.site_name }} were notified{{ ['high', 'critical'].includes(inc.severity) ? ', and so were the Admin and Site Supervisor because the severity is ' + inc.severity : '' }}.</p>
      <h1>{{ inc.title }}</h1>
      <p class="subtitle meta"><StatusBadge :status="inc.severity" kind="severity" /> <StatusBadge :status="inc.status" /> <span>{{ inc.id }} · {{ inc.site_name }} · reported {{ fmt(inc.reported_at) }}</span></p>
      <IncidentStepper :status="inc.status" />

      <div class="grid3" :class="{ two: !canAct }">
        <div class="card">
          <h2>Report details</h2>
          <dl class="kv">
            <div><dt>Reported by</dt><dd>{{ inc.reporter_name }}</dd></div>
            <div><dt>Happened</dt><dd>{{ fmt(inc.occurred_at) }}</dd></div>
            <div><dt>Type</dt><dd>{{ inc.type }}</dd></div>
            <div v-if="inc.equipment_id"><dt>Equipment</dt><dd>{{ eq?.name ?? 'Equipment #' + inc.equipment_id }} <StatusBadge v-if="eq" :status="eq.status" kind="equipment" /></dd></div>
            <div><dt>Location</dt><dd>{{ fmtCoord(inc.latitude, inc.longitude) }}<br><span class="muted small">{{ inc.location_source === 'site' ? 'Approximate (site center)' : inc.accuracy_m ? `GPS, ±${inc.accuracy_m} m` : 'Set on the map' }}</span></dd></div>
            <div v-if="inc.reviewer_name"><dt>Reviewer</dt><dd>{{ inc.reviewer_name }}</dd></div>
          </dl>
          <ClientOnly><LazySiteMap v-if="site" :sites="[site]" :incidents="[inc]" height="220px" :label="`Map showing where ${inc.id} was reported`" /></ClientOnly>
          <p class="desc"><span class="muted">Description:</span> {{ inc.description }}</p>
        </div>

        <div class="card">
          <h2>Corrective actions</h2>
          <p v-if="!inc.actions.length" class="muted small">No actions yet. {{ canAct ? 'Add the first one in the Take action panel.' : 'A Safety Officer will add them after reviewing the report.' }}</p>
          <ul class="acts">
            <li v-for="a in inc.actions" :key="a.id" :class="actionState(a)">
              <div class="top"><strong>{{ a.task }}</strong><StatusBadge :status="actionState(a)" kind="action" /></div>
              <p class="muted small">{{ a.assignee_name }} · due {{ fmtDay(a.due) }}<template v-if="a.done_at"> · done {{ fmt(a.done_at) }}</template></p>
              <p v-if="a.done_note" class="small">“{{ a.done_note }}”</p>
              <template v-if="canComplete(a)">
                <button v-if="doneFor !== a.id" class="btn btn-sm" @click="doneFor = a.id; doneNote = ''; doneError = ''"><Check :size="14" /> Mark done</button>
                <div v-else class="done-form">
                  <label class="field" :for="`dn${a.id}`">What was done? *<input :id="`dn${a.id}`" v-model="doneNote" type="text" :aria-invalid="!!doneError" :aria-describedby="`dne${a.id}`" /></label>
                  <p v-if="doneError" :id="`dne${a.id}`" class="error" role="alert">{{ doneError }}</p>
                  <div class="row"><button class="btn btn-sm" @click="doneFor = null">Cancel</button><button class="btn btn-sm btn-primary" @click="complete(a)">Save</button></div>
                </div>
              </template>
            </li>
          </ul>

          <h2 class="mt">Activity</h2>
          <ol class="timeline">
            <li v-for="(e, k) in inc.activity" :key="k"><span class="dot" :style="{ background: DOT[e.status] || '#9ca3af' }" aria-hidden="true"></span>
              <span><strong>{{ e.by }}</strong> — {{ e.text }}<br><span class="muted small">{{ fmt(e.at) }}</span></span></li>
          </ol>
        </div>

        <div v-if="canAct" class="card take">
          <h2>Take action</h2>
          <p class="muted small">Visible to Safety Officers and Admins</p>
          <p v-if="isClosed" class="alert alert-info">This incident is {{ inc.status }}. No more changes can be made.</p>
          <template v-else>
            <form v-if="auth.can('incident.assign_action')" novalidate @submit.prevent="addAction">
              <h3>Add corrective action</h3>
              <p v-if="actionMsg" class="alert alert-success" role="status">{{ actionMsg }}</p>
              <label class="field" for="task">What needs to be done? *<input id="task" v-model="actionForm.task" type="text" :aria-invalid="!!actionErrors.task" aria-describedby="task-error" /></label>
              <p v-if="actionErrors.task" id="task-error" class="error" role="alert">{{ actionErrors.task }}</p>
              <div class="grid-2">
                <div><label class="field" for="assignee">Responsible *
                  <select id="assignee" v-model="actionForm.assignee" :aria-invalid="!!actionErrors.assignee" aria-describedby="assignee-error">
                    <option value="">Choose</option>
                    <optgroup label="People"><option v-for="p in assignees" :key="p.id" :value="`u${p.id}`">{{ p.full_name }} ({{ p.role_label }})</option></optgroup>
                    <optgroup label="Teams"><option v-for="t in TEAMS" :key="t" :value="t">{{ t }}</option></optgroup>
                  </select></label>
                  <p v-if="actionErrors.assignee" id="assignee-error" class="error" role="alert">{{ actionErrors.assignee }}</p></div>
                <div><label class="field" for="due">Due date *<input id="due" v-model="actionForm.due" type="date" :min="today" :aria-invalid="!!actionErrors.due" aria-describedby="due-error" /></label>
                  <p v-if="actionErrors.due" id="due-error" class="error" role="alert">{{ actionErrors.due }}</p></div>
              </div>
              <button class="btn full"><Plus :size="16" /> Add action</button>
            </form>

            <form v-if="auth.can('incident.update_status')" novalidate class="mt" @submit.prevent="saveStatus">
              <h3>Change status</h3>
              <p v-if="statusMsg" class="alert alert-success" role="status">{{ statusMsg }}</p>
              <label class="field" for="status">New status *
                <select id="status" v-model="statusForm.status" :aria-invalid="!!statusErrors.status" aria-describedby="status-error">
                  <option value="">Choose</option><option v-for="s in statusOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
                </select></label>
              <p v-if="statusErrors.status" id="status-error" class="error" role="alert">{{ statusErrors.status }}</p>
              <label class="field" for="note">Note for the record *<textarea id="note" v-model="statusForm.note" rows="3" :aria-invalid="!!statusErrors.note" aria-describedby="note-error"></textarea></label>
              <p v-if="statusErrors.note" id="note-error" class="error" role="alert">{{ statusErrors.note }}</p>
              <button class="btn btn-primary full">Save update</button>
            </form>
          </template>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.crumbs { margin: 0 0 0.35rem; font-size: 0.85rem; color: var(--muted); }
.crumbs a { color: #92400e; font-weight: 600; }
.meta { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.grid3 { display: grid; grid-template-columns: 1.05fr 1.1fr 0.95fr; gap: 1.1rem; align-items: start; }
.grid3.two { grid-template-columns: 1fr 1fr; }
h3 { font-size: 1rem; margin: 0.75rem 0 0; }
.kv { margin: 0.75rem 0; }
.kv div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.5rem 0; border-top: 1px solid var(--border); font-size: 0.92rem; }
.kv dt { color: var(--muted); } .kv dd { margin: 0; text-align: right; font-weight: 600; }
.desc { font-size: 0.92rem; margin: 0.75rem 0 0; }
.acts { list-style: none; padding: 0; margin: 0.75rem 0 0; }
.acts li { border: 1px solid var(--border); border-radius: 10px; padding: 0.7rem 0.8rem; margin-bottom: 0.5rem; }
.acts li.overdue { border-color: #fca5a5; }
.acts .top { display: flex; justify-content: space-between; gap: 0.5rem; align-items: flex-start; }
.acts p { margin: 0.25rem 0 0; }
.acts .btn { margin-top: 0.5rem; }
.done-form .row { display: flex; gap: 0.5rem; justify-content: flex-end; }
.mt { margin-top: 1.25rem; }
.timeline { list-style: none; padding: 0; margin: 0.6rem 0 0; }
.timeline li { display: flex; gap: 0.6rem; padding: 0.45rem 0; font-size: 0.88rem; }
.timeline .dot { width: 10px; height: 10px; border-radius: 50%; margin-top: 0.35rem; flex: none; }
.take { border: 2px solid var(--accent); }
.full { width: 100%; justify-content: center; margin-top: 1rem; }
@media (max-width: 1100px) { .grid3, .grid3.two { grid-template-columns: 1fr; } }
</style>