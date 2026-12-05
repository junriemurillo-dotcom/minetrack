<script setup>
import { Clock, Check } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: false })

const auth = useAuthStore()
const api = useApi()
const sites = ref([])
onMounted(async () => { sites.value = await api('/sites/public') })

const POSITIONS = ['Equipment Operator', 'Haul Truck Driver', 'Driller', 'Blaster', 'Mechanic', 'Geologist', 'Crusher Operator', 'Safety Officer', 'Site Supervisor', 'Other']
const form = reactive({ full_name: '', employee_id: '', email: '', phone: '', site_id: '', position: '', password: '', confirm: '', consent: false })
const errors = ref({})
// After the first submit, messages update while the user types, so a fixed field clears at once.
const tried = ref(false)
watch(form, () => { if (tried.value) errors.value = validateRegister(form) }, { deep: true })
const message = ref('')
const saving = ref(false)
const done = ref(null)

async function submit() {
  message.value = ''
  tried.value = true
  errors.value = validateRegister(form)
  if (!isValid(errors.value)) return focusFirst()
  saving.value = true
  try {
    done.value = await auth.register({ ...form })
  } catch (e) {
    errors.value = e.fieldErrors ?? {}
    message.value = e.message
    focusFirst()
  } finally { saving.value = false }
}
function focusFirst() { nextTick(() => document.querySelector('[aria-invalid="true"]')?.focus()) }
const attrs = (f) => ({ id: f, 'aria-invalid': !!errors.value[f], 'aria-describedby': `${f}-error` })
</script>

<template>
  <main class="wrap">
    <div v-if="!done" class="box">
      <p class="eyebrow">Operations portal</p>
      <h1>Create your account</h1>
      <p class="subtitle">Your account will be active after an Admin approves it. Fields marked * are required.</p>
      <p v-if="message" class="alert alert-error" role="alert">{{ message }}</p>

      <form novalidate @submit.prevent="submit">
        <div class="grid-2">
          <div><label class="field" for="full_name">Full name *<input v-model="form.full_name" type="text" autocomplete="name" v-bind="attrs('full_name')" /></label>
            <p v-if="errors.full_name" id="full_name-error" class="error" role="alert">{{ errors.full_name }}</p></div>
          <div><label class="field" for="employee_id">Employee ID *<input v-model="form.employee_id" type="text" placeholder="MT-2026-0001" v-bind="attrs('employee_id')" /></label>
            <p v-if="errors.employee_id" id="employee_id-error" class="error" role="alert">{{ errors.employee_id }}</p></div>
          <div><label class="field" for="email">Work email *<input v-model="form.email" type="email" autocomplete="email" v-bind="attrs('email')" /></label>
            <p v-if="errors.email" id="email-error" class="error" role="alert">{{ errors.email }}</p></div>
          <div><label class="field" for="phone">Mobile number<input v-model="form.phone" type="tel" placeholder="09XX XXX XXXX" autocomplete="tel" v-bind="attrs('phone')" /></label>
            <p v-if="errors.phone" id="phone-error" class="error" role="alert">{{ errors.phone }}</p></div>
          <div><label class="field" for="site_id">Assigned site *
              <select v-model="form.site_id" v-bind="attrs('site_id')"><option value="">Select a site</option><option v-for="s in sites" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
            <p v-if="errors.site_id" id="site_id-error" class="error" role="alert">{{ errors.site_id }}</p></div>
          <div><label class="field" for="position">Position *
              <select v-model="form.position" v-bind="attrs('position')"><option value="">Select a position</option><option v-for="p in POSITIONS" :key="p">{{ p }}</option></select></label>
            <p v-if="errors.position" id="position-error" class="error" role="alert">{{ errors.position }}</p></div>
          <div><label class="field" for="password">Password *<input v-model="form.password" type="password" autocomplete="new-password" v-bind="attrs('password')" /></label>
            <p v-if="errors.password" id="password-error" class="error" role="alert">{{ errors.password }}</p>
            <p v-else class="hint">8+ characters with a letter and a number</p></div>
          <div><label class="field" for="confirm">Confirm password *<input v-model="form.confirm" type="password" autocomplete="new-password" v-bind="attrs('confirm')" /></label>
            <p v-if="errors.confirm" id="confirm-error" class="error" role="alert">{{ errors.confirm }}</p></div>
        </div>

        <label class="consent" for="consent">
          <input id="consent" v-model="form.consent" type="checkbox" :aria-invalid="!!errors.consent" aria-describedby="consent-error" />
          <span>I agree that MineTrack stores my name, employee ID and contact details for site safety records, following the Data Privacy Act of 2012 (RA 10173). *</span>
        </label>
        <p v-if="errors.consent" id="consent-error" class="error" role="alert">{{ errors.consent }}</p>

        <button class="btn btn-primary full" :disabled="saving">{{ saving ? 'Submitting…' : 'Create account' }}</button>
      </form>
      <p class="foot">Already have an account? <NuxtLink to="/login">Sign in</NuxtLink></p>
    </div>

    <div v-else class="box done" role="status">
      <div class="ok"><Clock :size="30" /></div>
      <h1>Account submitted</h1>
      <p class="muted">{{ done.full_name }} · {{ done.employee_id }}</p>
      <StatusBadge status="pending" kind="account" />
      <ol class="steps">
        <li><span class="n d"><Check :size="13" /></span><span><strong>Account created</strong><br><span class="muted small">Status: pending, no role yet</span></span></li>
        <li><span class="n">2</span><span><strong>An Admin reviews your request</strong><br><span class="muted small">They check your employee ID, then assign your role and site</span></span></li>
        <li><span class="n">3</span><span><strong>Sign in</strong><br><span class="muted small">After approval, sign in with your email and password</span></span></li>
      </ol>
      <NuxtLink to="/login" class="btn full">Back to sign in</NuxtLink>
    </div>
  </main>
</template>

<style scoped>
.wrap { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem 1rem; background: var(--dark); }
.box { background: #fff; border-radius: 14px; padding: 1.75rem 2rem; width: 100%; max-width: 640px; }
.eyebrow { color: #92400e; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0; }
h1 { font-size: 1.6rem; font-weight: 600; }
.consent { display: flex; gap: 0.6rem; align-items: flex-start; margin-top: 1.1rem; font-size: 0.88rem; }
.consent input { margin-top: 0.2rem; width: 18px; height: 18px; accent-color: #b45309; flex: none; }
.full { width: 100%; justify-content: center; margin-top: 1.25rem; text-decoration: none; }
.foot { text-align: center; margin: 1rem 0 0; font-size: 0.92rem; }
.foot a { color: #92400e; font-weight: 600; }
.done { max-width: 440px; text-align: center; }
.ok { width: 64px; height: 64px; border-radius: 50%; background: #dcfce7; color: #166534; display: grid; place-items: center; margin: 0 auto 0.75rem; }
.steps { list-style: none; padding: 0; margin: 1.25rem 0 0; text-align: left; }
.steps li { display: flex; gap: 0.75rem; padding: 0.7rem 0; border-top: 1px solid var(--border); }
.n { width: 24px; height: 24px; border-radius: 50%; background: #f3f4f6; display: grid; place-items: center; font-size: 0.8rem; font-weight: 700; flex: none; }
.n.d { background: var(--green); color: #fff; }
</style>