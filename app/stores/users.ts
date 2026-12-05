import { defineStore } from 'pinia'
import type { User } from './auth'

export interface AdminUser extends User { status_reason: string | null; last_active: string | null; created_at: string; extra_permissions: string[]; removed_permissions: string[] }

// Admin only (permission users.manage).
export const useUsersStore = defineStore('users', () => {
  const api = useApi()
  const list = ref<AdminUser[]>([])
  const roles = ref<Record<string, string[]>>({})
  const audit = ref<{ id: number; at: string; by: string; text: string }[]>([])
  const loading = ref(false)
  const error = ref('')

  const pending = computed(() => list.value.filter((u) => u.status === 'pending'))
  const counts = computed(() => ({
    pending: pending.value.length,
    active: list.value.filter((u) => u.status === 'active').length,
    suspended: list.value.filter((u) => u.status === 'suspended').length
  }))

  function replace(u: AdminUser) { const i = list.value.findIndex((x) => x.id === u.id); if (i !== -1) list.value[i] = u; else list.value.push(u) }

  async function fetchAll() {
    loading.value = true; error.value = ''
    try {
      const [u, r, a] = await Promise.all([api<AdminUser[]>('/users'), api<any>('/roles'), api<any[]>('/audit')])
      list.value = u; roles.value = r.roles; audit.value = a
    } catch (e: any) { error.value = e.message } finally { loading.value = false }
  }
  async function updateAccess(id: number, access: Record<string, any>) {
    replace(await api<AdminUser>(`/users/${id}/access`, { method: 'PATCH', body: access }))
    audit.value = await api('/audit')
  }
  async function createUser(form: Record<string, any>) {
    const res = await api<{ user: AdminUser; temporary_password: string }>('/users', { method: 'POST', body: form })
    replace(res.user); audit.value = await api('/audit')
    return res.temporary_password
  }
  async function saveRole(role: string, permissions: string[]) {
    roles.value = await api(`/roles/${role}`, { method: 'PATCH', body: { permissions } })
    list.value = await api<AdminUser[]>('/users'); audit.value = await api('/audit')
  }
  return { list, roles, audit, loading, error, pending, counts, fetchAll, updateAccess, createUser, saveRole }
})