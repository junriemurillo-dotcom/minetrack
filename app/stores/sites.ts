import { defineStore } from 'pinia'

export interface Site { id: number; name: string; code: string; status: string; latitude: number; longitude: number; radius_m: number; address: string
  equipment_count: number; maintenance_count: number; open_incidents: number; on_shift: number }

export const useSitesStore = defineStore('sites', () => {
  const api = useApi()
  const list = ref<Site[]>([])
  const loading = ref(false)
  const error = ref('')
  const selectedId = ref<number | null>(null) // site highlighted on the map and in the list
  // Site switcher in the sidebar: 0 means "all my sites". Kept in a cookie.
  const currentSiteId = useCookie<number>('minetrack_site', { default: () => 0 })

  const selected = computed(() => list.value.find((s) => s.id === selectedId.value) ?? null)
  const currentSite = computed(() => list.value.find((s) => s.id === currentSiteId.value) ?? null)
  /** True when a record belongs to the site picked in the switcher (or when "All sites" is picked). */
  const matchesCurrent = (siteId: number) => !currentSiteId.value || siteId === currentSiteId.value

  async function fetchAll() {
    loading.value = true; error.value = ''
    try {
      list.value = await api<Site[]>('/sites')
      if (currentSiteId.value && !list.value.some((s) => s.id === currentSiteId.value)) currentSiteId.value = 0
    } catch (e: any) { error.value = e.message } finally { loading.value = false }
  }
  function select(id: number | null) { selectedId.value = id }

  return { list, loading, error, selectedId, currentSiteId, selected, currentSite, matchesCurrent, fetchAll, select }
})