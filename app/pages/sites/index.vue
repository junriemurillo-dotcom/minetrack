<script setup>
import { MapPin } from 'lucide-vue-next'
import { useSitesStore } from '~/stores/sites'
import { useIncidentsStore, OPEN_STATUSES } from '~/stores/incidents'

definePageMeta({ permission: 'sites.view' })

const sites = useSitesStore()
const incidents = useIncidentsStore()
const showIncidents = ref(true)
const mapRef = ref(null)
onMounted(() => Promise.all([sites.fetchAll(), incidents.fetchAll()]))

const shown = computed(() => sites.list.filter((s) => sites.matchesCurrent(s.id)))
const openIncidents = computed(() => incidents.list.filter((i) => OPEN_STATUSES.includes(i.status) && sites.matchesCurrent(i.site_id)))
function choose(id) { sites.select(id); mapRef.value?.focusSite(id) }
</script>

<template>
  <section>
    <div class="page-head">
      <div><h1>Mine sites</h1><p class="subtitle">See every site on the map, with its equipment and open incidents.</p></div>
    </div>

    <p v-if="sites.error" class="error" role="alert">{{ sites.error }}</p>
    <div class="layout">
      <div class="card map-card">
        <label class="toggle"><input v-model="showIncidents" type="checkbox" /> Show open incidents ({{ openIncidents.length }})</label>
        <ClientOnly>
          <LazySiteMap ref="mapRef" :sites="shown" :incidents="openIncidents" :selected-id="sites.selectedId" :show-incidents="showIncidents" height="560px" @select="sites.select" />
        </ClientOnly>
        <div class="legend" aria-label="Map legend">
          <span><i class="pin"></i>Mine site (name shown)</span>
          <span><i class="dot" style="background:#b91c1c"></i>Incident, high</span>
          <span><i class="dot" style="background:#d97706"></i>Incident, medium</span>
          <span><i class="dot" style="background:#16845b"></i>Incident, low</span>
        </div>
      </div>

      <div>
        <p class="count">{{ shown.length }} site{{ shown.length === 1 ? '' : 's' }}</p>
        <p v-if="sites.loading">Loading...</p>
        <ul class="site-list">
          <li v-for="s in shown" :key="s.id">
            <button class="card site" :class="{ sel: s.id === sites.selectedId }" :aria-pressed="s.id === sites.selectedId" @click="choose(s.id)">
              <span class="row"><strong>{{ s.name }}</strong><StatusBadge :status="s.status" kind="equipment" /></span>
              <span class="muted small"><MapPin :size="12" aria-hidden="true" /> {{ fmtCoord(s.latitude, s.longitude) }} · {{ s.address }}</span>
              <span class="mini"><span><b>{{ s.equipment_count }}</b> equipment</span><span><b>{{ s.open_incidents }}</b> open incidents</span><span><b>{{ s.on_shift }}</b> on shift</span></span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: 1fr 340px; gap: 1.25rem; align-items: start; }
.map-card { padding: 0.75rem; }
.toggle { display: inline-flex; gap: 0.5rem; align-items: center; font-weight: 600; font-size: 0.9rem; margin: 0 0 0.6rem 0.25rem; }
.toggle input { width: 18px; height: 18px; accent-color: #b45309; }
.legend { display: flex; flex-wrap: wrap; gap: 1rem; font-size: 0.82rem; color: var(--muted); margin: 0.6rem 0.25rem 0; }
.legend span { display: inline-flex; align-items: center; gap: 0.4rem; }
.legend .dot { width: 12px; height: 12px; border-radius: 50%; display: inline-block; }
.legend .pin { width: 12px; height: 12px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: #f59e0b; border: 1.5px solid #1f2937; display: inline-block; }
.count { font-weight: 600; margin: 0 0 0.5rem; }
.site-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.7rem; }
.site { width: 100%; text-align: left; font: inherit; color: var(--text); cursor: pointer; display: grid; gap: 0.35rem; }
.site.sel { border: 2px solid var(--accent); }
.row { display: flex; justify-content: space-between; gap: 0.5rem; }
.mini { display: flex; flex-wrap: wrap; gap: 0.9rem; font-size: 0.85rem; color: var(--muted); }
.mini b { color: var(--text); }
@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
</style>