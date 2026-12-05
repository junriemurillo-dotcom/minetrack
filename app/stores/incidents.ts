import { defineStore } from 'pinia'

export interface IncidentAction { id: number; task: string; assignee_id: number | null; assignee_name: string; due: string; done_at: string | null; done_note: string | null }
export interface Incident {
  id: string; title: string; site_id: number; site_name: string; severity: string; type: string; status: string
  reporter_id: number; reporter_name: string; occurred_at: string; reported_at: string
  latitude: number; longitude: number; accuracy_m: number | null; location_source: string; description: string; equipment_id: number | null
  actions: IncidentAction[]; activity: { at: string; by: string; text: string; status?: string }[]; reviewer_name: string | null
  open_actions: number; overdue_actions: number; next_due: string | null; assignees: string[]
}

export const STATUSES = [
  { value: 'reported', label: 'Reported' },
  { value: 'under_review', label: 'Under review' },
  { value: 'in_progress', label: 'Action in progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
  { value: 'rejected', label: 'Rejected' }
]
export const OPEN_STATUSES = ['reported', 'under_review', 'in_progress']

export const useIncidentsStore = defineStore('incidents', () => {
  const api = useApi()
  const list = ref<Incident[]>([])
  const current = ref<Incident | null>(null)
  const loading = ref(false)
  const error = ref('')

  const open = computed(() => list.value.filter((i) => OPEN_STATUSES.includes(i.status)))
  const countsByStatus = computed(() => Object.fromEntries(STATUSES.map((s) => [s.value, list.value.filter((i) => i.status === s.value).length])))
  const overdueCount = computed(() => list.value.reduce((n, i) => n + (OPEN_STATUSES.includes(i.status) ? i.overdue_actions : 0), 0))

  function replace(updated: Incident) {
    const i = list.value.findIndex((x) => x.id === updated.id)
    if (i !== -1) list.value[i] = updated; else list.value.unshift(updated)
    if (current.value?.id === updated.id) current.value = updated
    return updated
  }

  async function fetchAll(query: Record<string, any> = {}) {
    loading.value = true; error.value = ''
    try { list.value = await api<Incident[]>('/incidents', { query }) } catch (e: any) { error.value = e.message } finally { loading.value = false }
  }
  async function fetchOne(id: string) {
    loading.value = true; error.value = ''; current.value = null
    try { current.value = await api<Incident>(`/incidents/${id}`) } catch (e: any) { error.value = e.message } finally { loading.value = false }
  }
  // Each action saves through the API, then replaces the incident in the store, so the
  // board, dashboard, map and detail page all show the new data without reloading.
  const create = async (form: Record<string, any>) => replace(await api<Incident>('/incidents', { method: 'POST', body: form }))
  const updateStatus = async (id: string, status: string, note: string) =>
    replace(await api<Incident>(`/incidents/${id}/status`, { method: 'PATCH', body: { status, note } }))
  const addAction = async (id: string, action: Record<string, any>) =>
    replace(await api<Incident>(`/incidents/${id}/actions`, { method: 'POST', body: action }))
  const completeAction = async (id: string, actionId: number, note: string) =>
    replace(await api<Incident>(`/incidents/${id}/actions/${actionId}`, { method: 'PATCH', body: { note } }))

  return { list, current, loading, error, open, countsByStatus, overdueCount, fetchAll, fetchOne, create, updateStatus, addAction, completeAction }
})