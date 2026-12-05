<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'
import { resetMockData } from '~/utils/mockApi'

const auth = useAuthStore()
const sites = useSitesStore()
const u = computed(() => auth.user)
const isMock = !useRuntimeConfig().public.apiBase
onMounted(() => { if (!sites.list.length) sites.fetchAll() })

const phone = ref(auth.user?.phone ?? '')
const phoneErr = ref('')
const phoneMsg = ref('')
async function savePhone() {
  phoneErr.value = ''; phoneMsg.value = ''
  try { await auth.updateProfile({ phone: phone.value }); phoneMsg.value = 'Mobile number saved.' } catch (e) { phoneErr.value = e.fieldErrors?.phone ?? e.message }
}

const pw = reactive({ current: '', password: '', confirm: '' })
const pwErr = ref({})
const pwMsg = ref('')
async function savePassword() {
  pwMsg.value = ''
  pwErr.value = validatePassword(pw)
  if (!isValid(pwErr.value)) return
  try { await auth.changePassword({ ...pw }); pwMsg.value = 'Password changed.'; Object.assign(pw, { current: '', password: '', confirm: '' }) }
  catch (e) { pwErr.value = e.fieldErrors ?? { current: e.message } }
}

async function resetDemo() {
  if (!window.confirm('Reset all demo data to the original mock files? Changes made in this browser will be lost.')) return
  resetMockData(); auth.logout(); window.location.href = '/login'
}
const siteNames = computed(() => (u.value?.site_ids ?? []).map((id) => sites.list.find((s) => s.id === id)?.name).filter(Boolean).join(', '))
const permLabels = computed(() => PERMISSIONS.filter((p) => auth.can(p.key)).map((p) => p.label))
</script>

<template>
  <section>
    <h1>Profile and settings</h1>
    <p class="subtitle">Your account, access and password.</p>
    <div class="layout">
      <div class="card">
        <h2>{{ u?.full_name }}</h2>
        <dl class="kv">
          <div><dt>Employee ID</dt><dd>{{ u?.employee_id }}</dd></div>
          <div><dt>Email</dt><dd>{{ u?.email }}</dd></div>
          <div><dt>Position</dt><dd>{{ u?.position }}</dd></div>
          <div><dt>Role</dt><dd>{{ auth.roleName }}</dd></div>
          <div><dt>Sites</dt><dd>{{ siteNames || '—' }}</dd></div>
        </dl>
        <form novalidate @submit.prevent="savePhone">
          <label class="field" for="phone">Mobile number<input id="phone" v-model="phone" type="tel" :aria-invalid="!!phoneErr" aria-describedby="phone-error" /></label>
          <p v-if="phoneErr" id="phone-error" class="error" role="alert">{{ phoneErr }}</p>
          <p v-if="phoneMsg" class="alert alert-success" role="status">{{ phoneMsg }}</p>
          <button class="btn mt">Save number</button>
        </form>
        <h3>What you can do</h3>
        <p class="muted small">Set by your role and by the Admin. Ask an Admin to change it.</p>
        <ul class="perms"><li v-for="p in permLabels" :key="p">{{ p }}</li></ul>
      </div>

      <div class="stack">
        <form class="card" novalidate @submit.prevent="savePassword">
          <h2>Change password</h2>
          <p v-if="pwMsg" class="alert alert-success" role="status">{{ pwMsg }}</p>
          <label class="field" for="cur">Current password<input id="cur" v-model="pw.current" type="password" autocomplete="current-password" :aria-invalid="!!pwErr.current" aria-describedby="cur-error" /></label>
          <p v-if="pwErr.current" id="cur-error" class="error" role="alert">{{ pwErr.current }}</p>
          <label class="field" for="npw">New password<input id="npw" v-model="pw.password" type="password" autocomplete="new-password" :aria-invalid="!!pwErr.password" aria-describedby="npw-error" /></label>
          <p v-if="pwErr.password" id="npw-error" class="error" role="alert">{{ pwErr.password }}</p>
          <label class="field" for="cpw">Confirm new password<input id="cpw" v-model="pw.confirm" type="password" autocomplete="new-password" :aria-invalid="!!pwErr.confirm" aria-describedby="cpw-error" /></label>
          <p v-if="pwErr.confirm" id="cpw-error" class="error" role="alert">{{ pwErr.confirm }}</p>
          <button class="btn btn-primary mt">Change password</button>
        </form>
        <div v-if="isMock && auth.can('users.manage')" class="card">
          <h2>Demo data</h2>
          <p class="muted small">MineTrack is running on the mock API. Reset to start the demo again from the original mock files.</p>
          <button class="btn btn-danger" @click="resetDemo">Reset demo data</button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; align-items: start; }
.kv { margin: 0.75rem 0; }
.kv div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.5rem 0; border-top: 1px solid var(--border); }
.kv dt { color: var(--muted); } .kv dd { margin: 0; font-weight: 600; text-align: right; }
h3 { margin: 1.5rem 0 0; font-size: 1rem; }
.perms { columns: 2; padding-left: 1.1rem; font-size: 0.9rem; }
.mt { margin-top: 1rem; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .perms { columns: 1; } }
</style>