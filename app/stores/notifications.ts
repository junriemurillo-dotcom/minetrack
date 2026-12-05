import { defineStore } from 'pinia'

export const useNotificationsStore = defineStore('notifications', () => {
  const api = useApi()
  const list = ref<{ id: number; text: string; link: string; at: string; read: boolean }[]>([])
  const unread = computed(() => list.value.filter((n) => !n.read).length)
  async function fetchAll() { try { list.value = await api('/notifications') } catch { /* shown as empty */ } }
  async function markRead(id?: number) { await api('/notifications/read', { method: 'POST', body: { id } }); await fetchAll() }
  return { list, unread, fetchAll, markRead }
})