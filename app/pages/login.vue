<script setup>
import { Factory } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: false })

const auth = useAuthStore()
const route = useRoute()
const form = reactive({ email: '', password: '' })
const errors = ref({})
const message = ref(route.query.expired ? 'Your session ended. Please sign in again.' : '')
const saving = ref(false)

// Demo accounts for the presentation (mock API only). Password for all: minetrack123
const demo = [
  ['Admin', 'junrie@minetrack.ph'], ['Site Supervisor', 'prince@minetrack.ph'],
  ['Safety Officer', 'chonadel@minetrack.ph'], ['Worker', 'grace@minetrack.ph']
]
const showDemo = !useRuntimeConfig().public.apiBase

async function submit() {
  message.value = ''
  errors.value = validateLogin(form)
  if (!isValid(errors.value)) return focusFirst()
  saving.value = true
  try {
    await auth.login(form.email.trim(), form.password)
    await navigateTo('/')
  } catch (e) {
    errors.value = e.fieldErrors ?? {}
    message.value = e.message
  } finally { saving.value = false }
}
function focusFirst() { nextTick(() => document.querySelector('[aria-invalid="true"]')?.focus()) }
function fill(email) { form.email = email; form.password = 'minetrack123'; errors.value = {}; message.value = '' }
</script>

<template>
  <main class="login">
    <div class="box">
      <div class="brand"><span class="logo-box"><Factory :size="22" /></span>MineTrack</div>
      <p class="eyebrow">Operations portal</p>
      <h1>Welcome back</h1>
      <p class="subtitle">Sign in to access your site workspace.</p>

      <p v-if="message" class="alert alert-error" role="alert">{{ message }}</p>

      <form novalidate @submit.prevent="submit">
        <label class="field" for="email">Work email
          <input id="email" v-model="form.email" type="email" autocomplete="username" :aria-invalid="!!errors.email" aria-describedby="email-error" />
        </label>
        <p v-if="errors.email" id="email-error" class="error" role="alert">{{ errors.email }}</p>

        <label class="field" for="password">Password
          <input id="password" v-model="form.password" type="password" autocomplete="current-password" :aria-invalid="!!errors.password" aria-describedby="password-error" />
        </label>
        <p v-if="errors.password" id="password-error" class="error" role="alert">{{ errors.password }}</p>

        <button class="btn btn-primary full" :disabled="saving">{{ saving ? 'Signing in…' : 'Sign in' }}</button>
      </form>
      <p class="foot">No account yet? <NuxtLink to="/register">Create an account</NuxtLink></p>

      <details v-if="showDemo" class="demo">
        <summary>Demo accounts (password: minetrack123)</summary>
        <div class="demo-list">
          <button v-for="[label, email] in demo" :key="email" type="button" class="btn btn-sm" @click="fill(email)">{{ label }}</button>
        </div>
      </details>
      <p class="note">Authorized personnel only. Activity is logged.</p>
    </div>
  </main>
</template>

<style scoped>
.login { min-height: 100vh; display: grid; place-items: center; padding: 1rem; background: var(--dark); }
.box { background: var(--panel); padding: 2rem; border-radius: 14px; width: 100%; max-width: 400px; }
.brand { display: flex; align-items: center; gap: 0.6rem; font-size: 1.3rem; font-weight: 700; margin-bottom: 1.25rem; }
.logo-box { width: 38px; height: 38px; border-radius: 10px; background: var(--accent); display: grid; place-items: center; }
.eyebrow { color: #92400e; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; margin: 0; }
h1 { font-size: 1.75rem; font-weight: 600; }
.subtitle { margin-bottom: 0.5rem; }
.full { width: 100%; justify-content: center; margin-top: 1.25rem; }
.foot { text-align: center; margin: 1rem 0 0; font-size: 0.92rem; }
.foot a { color: #92400e; font-weight: 600; }
.demo { margin-top: 1rem; font-size: 0.85rem; background: #faf9f7; border-radius: 8px; padding: 0.5rem 0.75rem; }
.demo summary { cursor: pointer; font-weight: 600; }
.demo-list { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.5rem; }
.note { text-align: center; font-size: 0.8rem; color: var(--muted); margin: 1rem 0 0; }
</style>