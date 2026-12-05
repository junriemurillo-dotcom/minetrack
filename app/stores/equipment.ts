import { defineStore } from 'pinia'

export interface Equipment { id: number; name: string; type: string; site_id: number; site_name: string; status: string; last_inspection: string }

export const useEquipmentStore = defineStore('equipment', () => {
  const api = useApi()
  const list = ref<Equipment[]>([])
  const loading = ref(false)
  const error = ref('')

  const activeCount = computed(() => list.value.filter((e) => e.status === 'active').length)
  const maintenanceCount = computed(() => list.value.filter((e) => e.status === 'maintenance').length)

  async function fetchAll() {
    loading.value = true; error.value = ''
    try { list.value = await api<Equipment[]>('/equipment') } catch (e: any) { error.value = e.message } finally { loading.value = false }
  }
  async function setStatus(id: number, status: string) {
    const updated = await api<Equipment>(`/equipment/${id}`, { method: 'PATCH', body: { status } })
    const i = list.value.findIndex((e) => e.id === id)
    if (i !== -1) list.value[i] = updated
  }
  return { list, loading, error, activeCount, maintenanceCount, fetchAll, setStatus }
})