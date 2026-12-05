import { defineStore } from 'pinia'
import { roleLabel } from '~/utils/permissions'

export interface User {
  id: number; full_name: string; email: string; employee_id: string; role: string | null; role_label: string
  site_ids: number[]; status: string; position: string; phone: string; permissions: string[]; must_change_password: boolean
}

export const useAuthStore = defineStore('auth', () => {
  const api = useApi()

  // STATE – the token is kept in a cookie for one 8-hour shift, so a refresh keeps the user signed in.
  // The user (with role, sites and permissions) is loaded from the API with the token.
  const token = useCookie<string | null>('minetrack_token', { default: () => null, maxAge: 60 * 60 * 8, sameSite: 'lax' })
  const user = ref<User | null>(null)

  // GETTERS
  const isLoggedIn = computed(() => !!token.value && !!user.value)
  const role = computed(() => user.value?.role ?? '')
  const roleName = computed(() => roleLabel(user.value?.role ?? undefined))
  const permissions = computed(() => user.value?.permissions ?? [])
  const siteIds = computed(() => user.value?.site_ids ?? [])
  const can = (permission: string) => permissions.value.includes(permission)

  // ACTIONS
  async function login(email: string, password: string) {
    const res = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } })
    token.value = res.token
    user.value = res.user
  }
  async function register(form: Record<string, any>) {
    return api<User>('/auth/register', { method: 'POST', body: form })
  }
  async function fetchMe() {
    user.value = await api<User>('/auth/me')
  }
  async function changePassword(form: { current: string; password: string; confirm: string }) {
    user.value = await api<User>('/auth/password', { method: 'POST', body: form })
  }
  async function updateProfile(form: { phone: string }) {
    user.value = await api<User>('/auth/me', { method: 'PATCH', body: form })
  }
  function logout() {
    token.value = null
    user.value = null
  }

  return { token, user, isLoggedIn, role, roleName, permissions, siteIds, can, login, register, fetchMe, changePassword, updateProfile, logout }
})