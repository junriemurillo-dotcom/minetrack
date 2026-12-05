<script setup>
import { UserPlus, Check, Pencil, X } from 'lucide-vue-next'
import { useUsersStore } from '~/stores/users'
import { useSitesStore } from '~/stores/sites'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ permission: 'users.manage' })

const store = useUsersStore()
const sites = useSitesStore()
const auth = useAuthStore()
onMounted(() => Promise.all([store.fetchAll(), sites.list.length ? null : sites.fetchAll()]))

const tab = ref('users')
const filter = ref('all')
const search = ref('')
const rows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return [...store.list]
    .filter((u) => (filter.value === 'all' || u.status === filter.value) && (!q || u.full_name.toLowerCase().includes(q) || u.employee_id.toLowerCase().includes(q)))
    .sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0) || a.full_name.localeCompare(b.full_name))
})
const siteNames = (ids) => ids.map((id) => sites.list.find((s) => s.id === id)?.name).filter(Boolean).join(', ') || '—'
const fmt = (t) => (t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')

// ---------- review / edit access drawer ----------
const editing = ref(null)
const access = reactive({ role: '', site_ids: [], permissions: [], status: 'active' })
const accessErr = ref({})
const accessMsg = ref('')
const rejecting = ref(false)
const reason = ref('')
function open(u) {
  editing.value = u; accessErr.value = {}; accessMsg.value = ''; rejecting.value = false; reason.value = ''
  Object.assign(access, { role: u.role ?? '', site_ids: [...u.site_ids], permissions: [...u.permissions], status: u.status === 'suspended' ? 'suspended' : 'active' })
}
// Choosing a role fills the toggles with that role's defaults; the Admin can then adjust single permissions.
function pickRole(role) { access.role = role; access.permissions = [...(store.roles[role] ?? [])]; delete accessErr.value.role }
const defaults = computed(() => store.roles[access.role] ?? [])
const source = (key) => {
  const inRole = defaults.value.includes(key), on = access.permissions.includes(key)
  if (inRole && on) return 'from role'
  if (inRole && !on) return 'removed by Admin'
  if (on) return 'extra, granted by Admin'
  return 'not in role'
}
function togglePerm(key) { access.permissions = access.permissions.includes(key) ? access.permissions.filter((p) => p !== key) : [...access.permissions, key] }
async function saveAccess() {
  accessErr.value = validateAccess(access)
  if (!isValid(accessErr.value)) return
  try {
    await store.updateAccess(editing.value.id, { ...access, site_ids: [...access.site_ids], permissions: [...access.permissions] })
    accessMsg.value = editing.value.status === 'pending' ? `${editing.value.full_name} was approved.` : 'Access saved.'
    editing.value = store.list.find((x) => x.id === editing.value.id)
    if (editing.value.id === auth.user?.id) auth.fetchMe()
  } catch (e) { accessErr.value = Object.keys(e.fieldErrors ?? {}).length ? e.fieldErrors : { form: e.message } }
}
async function reject() {
  if (!reason.value.trim()) { accessErr.value = { reason: 'Give a reason for rejecting.' }; return }
  try { await store.updateAccess(editing.value.id, { status: 'rejected', reason: reason.value }); editing.value = null }
  catch (e) { accessErr.value = e.fieldErrors ?? { form: e.message } }
}

// ---------- add user ----------
const adding = ref(false)
const blank = () => ({ full_name: '', employee_id: '', email: '', phone: '', position: '', role: '', site_ids: [] })
const nu = reactive(blank())
const nuErr = ref({})
const temp = ref('')
async function createUser() {
  nuErr.value = {}
  try { temp.value = await store.createUser({ ...nu, site_ids: [...nu.site_ids], site_id: nu.site_ids[0] ?? '' }) }
  catch (e) { nuErr.value = e.fieldErrors ?? { form: e.message } }
}
function closeAdd() { adding.value = false; temp.value = ''; Object.assign(nu, blank()); nuErr.value = {} }

// ---------- roles & permissions ----------
const roleDraft = ref({})
watch(() => store.roles, (r) => { roleDraft.value = JSON.parse(JSON.stringify(r)) }, { immediate: true, deep: true })
const roleMsg = ref('')
const roleErr = ref('')
function toggleRole(role, key) {
  const list = roleDraft.value[role]
  roleDraft.value[role] = list.includes(key) ? list.filter((p) => p !== key) : [...list, key]
}
async function saveRoles() {
  roleMsg.value = ''; roleErr.value = ''
  try {
    for (const r of ROLES) if (JSON.stringify([...roleDraft.value[r.value]].sort()) !== JSON.stringify([...store.roles[r.value]].sort())) await store.saveRole(r.value, roleDraft.value[r.value])
    roleMsg.value = 'Role permissions saved. Users get the change the next time their profile loads.'
    auth.fetchMe()
  } catch (e) { roleErr.value = e.message }
}
</script>

<template>
  <section>
    <div class="page-head">
      <div><h1>Users &amp; access</h1><p class="subtitle">Approve new accounts, assign roles and sites, and grant permissions.</p></div>
      <button class="btn btn-primary" @click="adding = true"><UserPlus :size="18" /> Add user</button>
    </div>

    <div class="tabs" role="tablist">
      <button role="tab" :aria-selected="tab === 'users'" @click="tab = 'users'">Users</button>
      <button role="tab" :aria-selected="tab === 'roles'" @click="tab = 'roles'">Roles &amp; permissions</button>
      <button role="tab" :aria-selected="tab === 'audit'" @click="tab = 'audit'">Audit log</button>
    </div>
    <p v-if="store.error" class="alert alert-error" role="alert">{{ store.error }}</p>
    <p v-if="store.loading">Loading...</p>

    <!-- USERS -->
    <div v-else-if="tab === 'users'">
      <div class="chip-stats">
        <button class="chip-stat" style="border-left-color:#f59e0b" :aria-pressed="filter === 'pending'" @click="filter = filter === 'pending' ? 'all' : 'pending'"><strong>{{ store.counts.pending }}</strong><span>Pending approval</span></button>
        <button class="chip-stat" style="border-left-color:#16845b" :aria-pressed="filter === 'active'" @click="filter = filter === 'active' ? 'all' : 'active'"><strong>{{ store.counts.active }}</strong><span>Active</span></button>
        <button class="chip-stat" style="border-left-color:#b91c1c" :aria-pressed="filter === 'suspended'" @click="filter = filter === 'suspended' ? 'all' : 'suspended'"><strong>{{ store.counts.suspended }}</strong><span>Suspended</span></button>
      </div>
      <div class="card">
        <div class="filters"><label class="field" for="uq">Search<input id="uq" v-model="search" type="search" placeholder="Name or employee ID…" /></label></div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Name</th><th>Role</th><th>Sites</th><th>Status</th><th>Last active</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr v-for="u in rows" :key="u.id" :class="{ pend: u.status === 'pending' }">
                <td><strong>{{ u.full_name }}</strong><br><span class="muted small">{{ u.employee_id }} · {{ u.position }}</span></td>
                <td>{{ u.role ? u.role_label : '—' }}<span v-if="u.extra_permissions.length || u.removed_permissions.length" class="muted small"><br>custom permissions</span></td>
                <td>{{ siteNames(u.site_ids) }}</td>
                <td><StatusBadge :status="u.status" kind="account" /></td>
                <td>{{ fmt(u.last_active) }}</td>
                <td>
                  <button v-if="u.status === 'pending'" class="btn btn-primary btn-sm" @click="open(u)"><Check :size="14" /> Review</button>
                  <button v-else-if="u.status !== 'rejected'" class="btn btn-sm" @click="open(u)"><Pencil :size="14" /> Edit access</button>
                  <span v-else class="muted small">{{ u.status_reason }}</span>
                </td>
              </tr>
              <tr v-if="!rows.length"><td colspan="6" class="empty">No users match.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ROLES -->
    <div v-else-if="tab === 'roles'" class="card">
      <p class="muted">Default permissions for each role. Changes apply to everyone with that role, except permissions the Admin set for one person.</p>
      <p v-if="roleMsg" class="alert alert-success" role="status">{{ roleMsg }}</p>
      <p v-if="roleErr" class="alert alert-error" role="alert">{{ roleErr }}</p>
      <div class="table-wrap">
        <table class="data matrix">
          <thead><tr><th>Permission</th><th v-for="r in ROLES" :key="r.value">{{ r.label }}</th></tr></thead>
          <tbody>
            <tr v-for="p in PERMISSIONS" :key="p.key">
              <td>{{ p.label }}<br><code class="muted small">{{ p.key }}</code></td>
              <td v-for="r in ROLES" :key="r.value" class="c">
                <input type="checkbox" :aria-label="`${p.label} for ${r.label}`" :checked="roleDraft[r.value]?.includes(p.key)"
                  :disabled="r.value === 'admin' && p.key === 'users.manage'" @change="toggleRole(r.value, p.key)" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <button class="btn btn-primary mt" @click="saveRoles">Save role permissions</button>
    </div>

    <!-- AUDIT -->
    <div v-else class="card">
      <p class="muted">Every account and permission change, with who made it and when.</p>
      <table class="data">
        <thead><tr><th>When</th><th>By</th><th>Change</th></tr></thead>
        <tbody><tr v-for="a in store.audit" :key="a.id"><td class="nowrap">{{ fmt(a.at) }}</td><td>{{ a.by }}</td><td>{{ a.text }}</td></tr></tbody>
      </table>
    </div>

    <!-- DRAWER -->
    <div v-if="editing" class="overlay" @click.self="editing = null">
      <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div class="dhead">
          <div><p class="eyebrow">{{ editing.status === 'pending' ? 'Review request' : 'Edit access' }}</p><h2 id="drawer-title">{{ editing.full_name }}</h2></div>
          <button class="btn btn-sm" aria-label="Close" @click="editing = null"><X :size="16" /></button>
        </div>
        <p class="muted small">{{ editing.employee_id }} · {{ editing.email }} · {{ editing.position }}<br>Registered {{ fmt(editing.created_at) }}</p>
        <p v-if="accessMsg" class="alert alert-success" role="status">{{ accessMsg }}</p>
        <p v-if="accessErr.form" class="alert alert-error" role="alert">{{ accessErr.form }}</p>

        <label class="field" for="role">Role *
          <select id="role" :value="access.role" :aria-invalid="!!accessErr.role" aria-describedby="role-error" @change="pickRole($event.target.value)">
            <option value="">Choose a role</option><option v-for="r in ROLES" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select></label>
        <p v-if="accessErr.role" id="role-error" class="error" role="alert">{{ accessErr.role }}</p>

        <fieldset class="plain"><legend class="field">Site access *</legend>
          <label v-for="s in sites.list" :key="s.id" class="pill-check"><input v-model="access.site_ids" type="checkbox" :value="s.id" @change="delete accessErr.site_ids" />{{ s.name }}</label>
        </fieldset>
        <p v-if="accessErr.site_ids" class="error" role="alert">{{ accessErr.site_ids }}</p>

        <template v-if="access.role">
          <p class="field">Permissions</p>
          <div v-for="p in PERMISSIONS" :key="p.key" class="toggle-row">
            <label :for="`p-${p.key}`">{{ p.label }}<small>{{ source(p.key) }}</small></label>
            <input :id="`p-${p.key}`" type="checkbox" role="switch" class="switch" :checked="access.permissions.includes(p.key)" @change="togglePerm(p.key)" />
          </div>
        </template>

        <label v-if="editing.status !== 'pending'" class="field" for="ast">Account status
          <select id="ast" v-model="access.status"><option value="active">Active</option><option value="suspended">Suspended (cannot sign in)</option></select></label>

        <div v-if="rejecting" class="reject">
          <label class="field" for="reason">Reason for rejecting *<input id="reason" v-model="reason" type="text" :aria-invalid="!!accessErr.reason" aria-describedby="reason-error" /></label>
          <p v-if="accessErr.reason" id="reason-error" class="error" role="alert">{{ accessErr.reason }}</p>
          <div class="row"><button class="btn" @click="rejecting = false">Cancel</button><button class="btn btn-danger" @click="reject">Reject request</button></div>
        </div>
        <div v-else class="row">
          <button v-if="editing.status === 'pending'" class="btn" @click="rejecting = true">Reject</button>
          <button class="btn btn-primary" @click="saveAccess">{{ editing.status === 'pending' ? 'Approve & save' : 'Save changes' }}</button>
        </div>
        <p class="hint">Every change is saved to the audit log with your name and the time.</p>
      </aside>
    </div>

    <!-- ADD USER -->
    <div v-if="adding" class="modal-wrap" @click.self="closeAdd">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
        <h2 id="add-title">Add user</h2>
        <template v-if="!temp">
          <p class="muted small">For workers without email access. The account is active right away with a one-time password.</p>
          <p v-if="nuErr.form" class="alert alert-error" role="alert">{{ nuErr.form }}</p>
          <div class="grid-2">
            <div><label class="field" for="n1">Full name *<input id="n1" v-model="nu.full_name" :aria-invalid="!!nuErr.full_name" /></label><p v-if="nuErr.full_name" class="error" role="alert">{{ nuErr.full_name }}</p></div>
            <div><label class="field" for="n2">Employee ID *<input id="n2" v-model="nu.employee_id" placeholder="MT-2026-0001" :aria-invalid="!!nuErr.employee_id" /></label><p v-if="nuErr.employee_id" class="error" role="alert">{{ nuErr.employee_id }}</p></div>
            <div><label class="field" for="n3">Email (used to sign in) *<input id="n3" v-model="nu.email" type="email" :aria-invalid="!!nuErr.email" /></label><p v-if="nuErr.email" class="error" role="alert">{{ nuErr.email }}</p></div>
            <div><label class="field" for="n4">Mobile number<input id="n4" v-model="nu.phone" :aria-invalid="!!nuErr.phone" /></label><p v-if="nuErr.phone" class="error" role="alert">{{ nuErr.phone }}</p></div>
            <div><label class="field" for="n5">Position *<input id="n5" v-model="nu.position" :aria-invalid="!!nuErr.position" /></label><p v-if="nuErr.position" class="error" role="alert">{{ nuErr.position }}</p></div>
            <div><label class="field" for="n6">Role *<select id="n6" v-model="nu.role" :aria-invalid="!!nuErr.role"><option value="">Choose a role</option><option v-for="r in ROLES" :key="r.value" :value="r.value">{{ r.label }}</option></select></label><p v-if="nuErr.role" class="error" role="alert">{{ nuErr.role }}</p></div>
          </div>
          <fieldset class="plain"><legend class="field">Site access *</legend>
            <label v-for="s in sites.list" :key="s.id" class="pill-check"><input v-model="nu.site_ids" type="checkbox" :value="s.id" />{{ s.name }}</label></fieldset>
          <p v-if="nuErr.site_ids || nuErr.site_id" class="error" role="alert">{{ nuErr.site_ids || nuErr.site_id }}</p>
          <div class="row"><button class="btn" @click="closeAdd">Cancel</button><button class="btn btn-primary" @click="createUser">Create account</button></div>
        </template>
        <template v-else>
          <p class="alert alert-success" role="status">Account created for {{ nu.full_name }}.</p>
          <p>Give this one-time password to the user. They must set a new password after signing in.</p>
          <p class="temp">{{ temp }}</p>
          <div class="row"><button class="btn btn-primary" @click="closeAdd">Done</button></div>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pend td { background: #fffbeb; }
.matrix td.c, .matrix th { text-align: center; }
.matrix td:first-child { text-align: left; }
.matrix input { width: 18px; height: 18px; accent-color: #16845b; }
.nowrap { white-space: nowrap; }
.dhead { display: flex; justify-content: space-between; align-items: flex-start; }
.eyebrow { margin: 0; font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
fieldset.plain { border: 0; padding: 0; margin: 0; }
.row { display: flex; gap: 0.5rem; justify-content: flex-end; margin-top: 1.25rem; }
.mt { margin-top: 1rem; }
.temp { font-family: ui-monospace, monospace; font-size: 1.4rem; font-weight: 700; background: #f3f4f6; padding: 0.75rem; border-radius: 8px; text-align: center; letter-spacing: 0.05em; }
</style>