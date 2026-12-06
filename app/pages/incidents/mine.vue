<script setup>
import { Plus, Bell } from 'lucide-vue-next'
import { useIncidentsStore } from '~/stores/incidents'
import { useAuthStore } from '~/stores/auth'
import { useNotificationsStore } from '~/stores/notifications'

definePageMeta({ permission: 'incident.view_own' })

const auth = useAuthStore()
const store = useIncidentsStore()
const notes = useNotificationsStore()
onMounted(() => { store.fetchAll(); notes.fetchAll() })
const mine = computed(() => store.list.filter((i) => i.reporter_id === auth.user?.id))
const latest = computed(() => notes.list.find((n) => !n.read && n.link.startsWith('/incidents/')))
const fmt = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
</script>

<template>
  <section>
    <div class="page-head">
      <div><h1>My reports</h1><p class="subtitle">Follow what happens after you report.</p></div>
      <NuxtLink v-if="auth.can('incident.create')" to="/incidents/new" class="btn btn-primary"><Plus :size="18" /> Report incident</NuxtLink>
    </div>

    <NuxtLink v-if="latest" :to="latest.link" class="note" @click="notes.markRead(latest.id)"><Bell :size="18" aria-hidden="true" /><span>{{ latest.text }}</span></NuxtLink>

    <p v-if="store.loading">Loading...</p>
    <p v-else-if="store.error" class="error" role="alert">{{ store.error }}</p>
    <p v-else-if="!mine.length" class="card empty">You have not reported any incidents yet.</p>
    <ul class="reports">
      <li v-for="i in mine" :key="i.id" class="card">
        <NuxtLink :to="`/incidents/${i.id}`" class="top">
          <span><strong>{{ i.title }}</strong><span class="muted small block">{{ i.id }} · {{ i.site_name }} · {{ fmt(i.reported_at) }}</span></span>
          <StatusBadge :status="i.status" />
        </NuxtLink>
        <IncidentStepper :status="i.status" compact />
        <p v-if="i.actions.length" class="muted small">{{ i.actions.length - i.open_actions }} of {{ i.actions.length }} corrective actions done</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.reports { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.9rem; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
.top { display: flex; justify-content: space-between; gap: 0.75rem; align-items: flex-start; text-decoration: none; }
.block { display: block; margin-top: 0.15rem; }
.note { display: flex; gap: 0.6rem; align-items: center; background: #fef3c7; border: 1px solid var(--accent); border-radius: 10px; padding: 0.7rem 0.9rem; margin-bottom: 1rem; text-decoration: none; font-weight: 500; }
p.small { margin: 0.4rem 0 0; }
</style>