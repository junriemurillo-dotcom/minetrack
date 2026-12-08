<script setup>
import {
  LayoutDashboard, Warehouse, Tractor, Users, Factory, TriangleAlert, ClipboardList, ClipboardCheck,
  FileText, User, LogOut, ChevronRight, ShieldCheck
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useSitesStore } from '~/stores/sites'

const props = defineProps({ open: Boolean })
const emit = defineEmits(['navigate'])

const auth = useAuthStore()
const sites = useSitesStore()
const route = useRoute()

// Each menu item names the permission it needs, so the menu always matches the
// role and any permission the Admin granted or removed.
const menu = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Sites', to: '/sites', icon: Warehouse, perm: 'sites.view' },
  { label: 'Equipment', to: '/equipment', icon: Tractor, perm: 'equipment.view' },
  { label: 'Personnel', to: '/personnel', icon: Users, perm: 'personnel.view' },
  { label: 'Production', to: '/production', icon: Factory, perm: 'production.view' },
  { label: 'Incidents', to: '/incidents', icon: TriangleAlert, perm: 'incident.view_site', match: (p) => p === '/incidents' || /^\/incidents\/INC-/.test(p) },
  { label: 'Report incident', to: '/incidents/new', icon: FileText, perm: 'incident.create' },
  { label: 'My reports', to: '/incidents/mine', icon: ClipboardList, perm: 'incident.view_own' },
  { label: 'Inspections', to: '/inspections', icon: ClipboardCheck, perm: 'inspection.view' },
  { label: 'Profile', to: '/profile', icon: User }
]
const adminMenu = [{ label: 'Users & access', to: '/admin/users', icon: ShieldCheck, perm: 'users.manage' }]

const allowed = (item) => !item.perm || auth.can(item.perm)
const visibleMenu = computed(() => menu.filter(allowed))
const visibleAdmin = computed(() => adminMenu.filter(allowed))
const isActive = (item) => (item.match ? item.match(route.path) : route.path === item.to)

const initials = computed(() => (auth.user?.full_name || '').split(' ').filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('').slice(0, 2))

onMounted(() => { if (!sites.list.length) sites.fetchAll() })

// Full page load on sign-out, so no data from this user stays in memory for the next one.
function logout() {
  auth.logout()
  window.location.href = '/login'
}
</script>

<template>
  <aside id="sidebar" class="sidebar" :class="{ open: props.open }" aria-label="Main navigation">
    <div class="logo">
      <span class="logo-box"><Factory :size="22" /></span>
      <span class="logo-text">MineTrack</span>
    </div>

    <div class="site">
      <span class="dot" aria-hidden="true"></span>
      <div class="site-text">
        <label class="site-label" for="site-switch">Current site:</label>
        <select v-if="sites.list.length > 1" id="site-switch" v-model.number="sites.currentSiteId" class="site-select">
          <option :value="0">All my sites</option>
          <option v-for="s in sites.list" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <p v-else class="site-name">{{ sites.list[0]?.name ?? '—' }}</p>
      </div>
    </div>

    <nav>
      <NuxtLink v-for="item in visibleMenu" :key="item.to" :to="item.to" :class="{ active: isActive(item) }"
        :aria-current="isActive(item) ? 'page' : undefined" @click="emit('navigate')">
        <component :is="item.icon" :size="20" aria-hidden="true" />
        <span>{{ item.label }}</span>
        <ChevronRight class="chev" :size="16" aria-hidden="true" />
      </NuxtLink>
      <template v-if="visibleAdmin.length">
        <p class="section">Administration</p>
        <NuxtLink v-for="item in visibleAdmin" :key="item.to" :to="item.to" :class="{ active: isActive(item) }"
          :aria-current="isActive(item) ? 'page' : undefined" @click="emit('navigate')">
          <component :is="item.icon" :size="20" aria-hidden="true" />
          <span>{{ item.label }}</span>
          <ChevronRight class="chev" :size="16" aria-hidden="true" />
        </NuxtLink>
      </template>
    </nav>

    <div class="user">
      <span class="avatar" aria-hidden="true">{{ initials }}</span>
      <div class="user-text">
        <p class="user-name">{{ auth.user?.full_name }}</p>
        <p class="user-role">{{ auth.roleName }}</p>
      </div>
      <button class="logout" aria-label="Log out" @click="logout">
        <LogOut :size="20" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: fixed; top: 0; left: 0; bottom: 0; width: 280px;
  background: var(--dark); color: #fff; padding: 1.25rem;
  display: flex; flex-direction: column; gap: 1.1rem; z-index: 25;
}
.logo { display: flex; align-items: center; gap: 0.75rem; }
.logo-box { width: 40px; height: 40px; border-radius: 10px; background: var(--accent); color: var(--text); display: grid; place-items: center; }
.logo-text { font-size: 1.5rem; font-weight: 700; }
.site { display: flex; align-items: center; gap: 0.75rem; background: var(--dark-light); border-radius: 12px; padding: 0.65rem 0.75rem; }
.site-text { flex: 1; min-width: 0; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; flex: none; }
.site-label { display: block; margin: 0; font-size: 0.7rem; letter-spacing: 0.08em; color: #d1d5db; text-transform: uppercase; }
.site-name { margin: 0; font-weight: 600; text-transform: uppercase; }
.site-select { width: 100%; background: transparent; color: #fff; border: 0; font: inherit; font-weight: 600; text-transform: uppercase; padding: 0; cursor: pointer; }
.site-select option { color: var(--text); text-transform: none; }
nav { display: flex; flex-direction: column; gap: 0.15rem; overflow-y: auto; }
nav a { display: flex; align-items: center; gap: 0.75rem; padding: 0.6rem 0.85rem; border-radius: 10px; color: #d1d5db; text-decoration: none; font-weight: 500; }
nav a:hover { background: var(--dark-light); }
nav a .chev { margin-left: auto; display: none; }
nav a.active { background: var(--accent); color: var(--text); font-weight: 600; }
nav a.active .chev { display: block; }
.section { margin: 0.75rem 0.85rem 0.25rem; font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; color: #9ca3af; }
.user { margin-top: auto; padding-top: 1rem; border-top: 1px solid var(--dark-light); display: flex; align-items: center; gap: 0.75rem; }
.avatar { width: 40px; height: 40px; border-radius: 50%; background: #e8dcc8; color: var(--text); font-weight: 600; display: grid; place-items: center; flex: none; }
.user-text { flex: 1; min-width: 0; }
.user-name { margin: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.user-role { margin: 0; font-size: 0.85rem; color: #d1d5db; }
.logout { background: none; border: 0; color: #d1d5db; cursor: pointer; padding: 0.25rem; }

@media (max-width: 767px) {
  .sidebar { transform: translateX(-100%); visibility: hidden; transition: transform 0.2s, visibility 0s 0.2s; padding-top: 4rem; padding-bottom: 5rem; }
  .sidebar.open { transform: translateX(0); visibility: visible; transition: transform 0.2s; }
}
</style>