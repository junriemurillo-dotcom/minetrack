<script setup>
import { useEquipmentStore } from '~/stores/equipment'
import { useSitesStore } from '~/stores/sites'
import { useAuthStore } from '~/stores/auth'

definePageMeta({ permission: 'equipment.view' })

const auth = useAuthStore()
const store = useEquipmentStore()
const sites = useSitesStore()
onMounted(() => store.fetchAll())

const search = ref('')
const status = ref('')
const msg = ref('')
const err = ref('')
const items = computed(() => {
  const text = search.value.trim().toLowerCase()
  return store.list.filter((item) => sites.matchesCurrent(item.site_id) && item.name.toLowerCase().includes(text) && (!status.value || item.status === status.value))
})
async function change(item, value) {
  msg.value = ''; err.value = ''
  try { await store.setStatus(item.id, value); msg.value = `${item.name} is now ${value.replace('_', ' ')}.` }
  catch (e) { err.value = e.message }
}
</script>

<template>
  <section>
    <h1>Equipment</h1>
    <p class="subtitle">Monitor your fleet, inspections and maintenance status.</p>

    <div class="card">
      <div class="filters">
        <label class="field" for="search">Search equipment<input id="search" v-model="search" type="search" placeholder="Search by name..." /></label>
        <label class="field" for="status">Status
          <select id="status" v-model="status"><option value="">All statuses</option><option value="active">Active</option><option value="maintenance">Maintenance</option><option value="out_of_service">Out of service</option></select>
        </label>
      </div>
      <p v-if="msg" class="alert alert-success" role="status">{{ msg }}</p>
      <p v-if="err" class="alert alert-error" role="alert">{{ err }}</p>

      <p v-if="store.loading">Loading...</p>
      <p v-else-if="store.error" class="error" role="alert">Could not load equipment: {{ store.error }}</p>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>Name</th><th>Type</th><th>Site</th><th>Status</th><th>Last inspection</th><th v-if="auth.can('equipment.manage')">Change status</th></tr></thead>
          <tbody>
            <tr v-for="item in items" :key="item.id">
              <td class="name">{{ item.name }}</td>
              <td>{{ item.type }}</td>
              <td>{{ item.site_name }}</td>
              <td><StatusBadge :status="item.status" kind="equipment" /></td>
              <td>{{ item.last_inspection }}</td>
              <td v-if="auth.can('equipment.manage')">
                <label class="sr-only" :for="`st${item.id}`">Status of {{ item.name }}</label>
                <select :id="`st${item.id}`" class="mini-select" :value="item.status" @change="change(item, $event.target.value)">
                  <option value="active">Active</option><option value="maintenance">Maintenance</option><option value="out_of_service">Out of service</option>
                </select>
              </td>
            </tr>
            <tr v-if="items.length === 0"><td :colspan="auth.can('equipment.manage') ? 6 : 5" class="empty">No equipment found.</td></tr>
          </tbody>
        </table>
        <p class="muted small">Showing {{ items.length }} of {{ store.list.length }} equipment records.</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.name { font-weight: 600; }
.mini-select { padding: 0.35rem 0.5rem; border: 1px solid var(--muted); border-radius: 8px; font: inherit; font-size: 0.88rem; background: #fff; }
</style>