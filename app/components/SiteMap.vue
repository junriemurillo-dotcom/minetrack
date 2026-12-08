<script setup>
// Leaflet's CSS is loaded here, so it downloads only when a map is shown (not on every page).
import 'leaflet/dist/leaflet.css'
// Interactive map (Leaflet + OpenStreetMap tiles). Used in two ways:
//  - mode "sites": site pins and incident markers with popups (Sites page)
//  - mode "pick": one draggable pin to set an incident's location (incident form)
const props = defineProps({
  sites: { type: Array, default: () => [] },
  incidents: { type: Array, default: () => [] },
  selectedId: { type: Number, default: null },
  showIncidents: { type: Boolean, default: true },
  mode: { type: String, default: 'sites' },
  pin: { type: Object, default: null }, // { lat, lng } in pick mode
  height: { type: String, default: '520px' },
  label: { type: String, default: 'Map of mine sites' }
})
const emit = defineEmits(['select', 'pick'])

const el = ref(null)
let L, map, layer, pinMarker
const SEV = { low: '#16845b', medium: '#d97706', high: '#b91c1c', critical: '#7f1d1d' }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function sitePin(site, selected) {
  const fill = site.status === 'active' ? '#f59e0b' : '#9ca3af'
  return L.divIcon({
    className: 'mt-pin', iconSize: [34, 44], iconAnchor: [17, 42], popupAnchor: [0, -38],
    html: `<svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 2C9 2 2.5 8.4 2.5 16.4 2.5 27 17 42 17 42s14.5-15 14.5-25.6C31.5 8.4 25 2 17 2z" fill="${fill}" stroke="#1f2937" stroke-width="${selected ? 3.5 : 2}"/><circle cx="17" cy="16" r="5.5" fill="#1f2937"/></svg><span class="mt-label">${esc(site.name)}</span>`
  })
}
const incidentIcon = (sev) => L.divIcon({ className: 'mt-inc', iconSize: [26, 26], iconAnchor: [13, 13],
  html: `<span style="background:${SEV[sev] || '#6b7280'}">!</span>` })

function draw() {
  if (!map) return
  layer.clearLayers()
  if (props.mode === 'pick') {
    for (const s of props.sites) L.circle([s.latitude, s.longitude], { radius: s.radius_m, color: '#b45309', weight: 1, fillOpacity: 0.08 }).addTo(layer)
    if (props.pin) {
      pinMarker = L.marker([props.pin.lat, props.pin.lng], { draggable: true, title: 'Incident location (drag to adjust)', icon: incidentIcon('high') }).addTo(layer)
      pinMarker.on('dragend', () => { const p = pinMarker.getLatLng(); emit('pick', { lat: p.lat, lng: p.lng }) })
      map.setView([props.pin.lat, props.pin.lng], Math.max(map.getZoom(), 15))
    } else if (props.sites[0]) map.setView([props.sites[0].latitude, props.sites[0].longitude], 14)
    return
  }
    const bounds = []
  for (const s of props.sites) {
    bounds.push([s.latitude, s.longitude])
    L.circle([s.latitude, s.longitude], { radius: s.radius_m, color: '#b45309', weight: 1, fillOpacity: 0.06, interactive: false }).addTo(layer)
    const m = L.marker([s.latitude, s.longitude], { icon: sitePin(s, s.id === props.selectedId), title: s.name, alt: s.name, riseOnHover: true }).addTo(layer)
    m.bindPopup(`<strong>${esc(s.name)}</strong><br><span class="mt-sub">${s.latitude.toFixed(4)}° N, ${s.longitude.toFixed(4)}° E</span>
      <table class="mt-kv"><tr><td>Equipment</td><td>${s.equipment_count} (${s.maintenance_count} in maintenance)</td></tr>
      <tr><td>Open incidents</td><td>${s.open_incidents}</td></tr><tr><td>On shift today</td><td>${s.on_shift}</td></tr></table>`)
    m.on('click', () => emit('select', s.id))
    if (s.id === props.selectedId) setTimeout(() => m.openPopup(), 0)
  }
  if (props.showIncidents) {
    for (const i of props.incidents) {
      bounds.push([i.latitude, i.longitude])
      const m = L.marker([i.latitude, i.longitude], { icon: incidentIcon(i.severity), title: `${i.id}: ${i.title} (${i.severity})`, alt: i.title, zIndexOffset: props.incidents.length === 1 ? 1000 : 0 }).addTo(layer)
      m.bindPopup(`<strong>${esc(i.id)}</strong> · ${esc(i.severity)} severity<br>${esc(i.title)}<br><a href="/incidents/${esc(i.id)}">Open incident</a>`)
    }
  }
  if (bounds.length && !map._mtFitted) { map.fitBounds(bounds, { paddingTopLeft: [30, 50], paddingBottomRight: [30, 20], maxZoom: 14 }); map._mtFitted = true }
}

onMounted(async () => {
  L = (await import('leaflet')).default
  map = L.map(el.value, { zoomControl: true, scrollWheelZoom: props.mode === 'sites' })
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map)
  layer = L.layerGroup().addTo(map)
  if (props.mode === 'pick') {
    map.on('click', (e) => emit('pick', { lat: e.latlng.lat, lng: e.latlng.lng }))
  }
  map.setView([8.95, 125.56], 11)
  draw()
})
onBeforeUnmount(() => map?.remove())
watch(() => [props.sites, props.incidents, props.selectedId, props.showIncidents, props.pin], draw, { deep: true })

function focusSite(id) {
  const s = props.sites.find((x) => x.id === id)
  if (s && map) map.flyTo([s.latitude, s.longitude], 14, { duration: 0.5 })
}
defineExpose({ focusSite })
</script>

<template>
  <div ref="el" class="map" :style="{ height }" role="region" :aria-label="label"></div>
</template>

<style>
.map { width: 100%; border-radius: 12px; z-index: 0; background: #e7efdc; }
.mt-pin { position: relative; }
.mt-pin .mt-label { position: absolute; left: 36px; top: 6px; white-space: nowrap; font-weight: 700; font-size: 13px; color: #1f2937;
  text-shadow: 0 0 3px #fff, 0 0 3px #fff, 0 0 3px #fff; }
.mt-inc span { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: #fff; font-weight: 800; font-size: 13px; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.4); }
.mt-sub { color: #4b5563; font-size: 12px; }
.mt-kv { margin-top: 6px; border-collapse: collapse; font-size: 13px; }
.mt-kv td { padding: 3px 10px 3px 0; border-top: 1px solid #e5e7eb; }
.leaflet-container { font-family: inherit; }
</style>