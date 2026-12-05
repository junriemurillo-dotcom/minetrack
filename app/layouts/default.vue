<script setup>
import { LayoutDashboard, FileText, TriangleAlert, ClipboardList, Menu, X } from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const open = ref(false)
watch(() => route.fullPath, () => { open.value = false })

// Bottom navigation on phones, in the Figma mobile design.
const bottom = computed(() => [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  auth.can('incident.create') && { label: 'Report', to: '/incidents/new', icon: FileText },
  auth.can('incident.view_site')
    ? { label: 'Incidents', to: '/incidents', icon: TriangleAlert }
    : { label: 'My reports', to: '/incidents/mine', icon: ClipboardList }
].filter(Boolean))
</script>

<template>
  <div>
    <a href="#main" class="skip">Skip to content</a>
    <div class="mobile-bar" aria-hidden="true"></div>
    <button class="menu-btn" :aria-label="open ? 'Close menu' : 'Open menu'" :aria-expanded="open" aria-controls="sidebar" @click="open = !open">
      <X v-if="open" :size="22" /><Menu v-else :size="22" />
    </button>
    <AppSidebar :open="open" @navigate="open = false" />
    <div class="topbar"><NotificationBell /></div>
    <main id="main" class="content" tabindex="-1">
      <slot />
    </main>
    <nav class="bottom-nav" aria-label="Quick navigation">
      <NuxtLink v-for="b in bottom" :key="b.to" :to="b.to" :class="{ on: route.path === b.to }"><component :is="b.icon" :size="20" aria-hidden="true" />{{ b.label }}</NuxtLink>
      <button :aria-expanded="open" aria-controls="sidebar" @click="open = !open"><Menu :size="20" aria-hidden="true" />More</button>
    </nav>
  </div>
</template>

<style scoped>
.content { padding: 1.5rem; max-width: 1400px; }
.topbar { position: fixed; top: 0.9rem; right: 1.25rem; z-index: 20; }
.menu-btn { display: none; }
.bottom-nav { display: none; }
.mobile-bar { display: none; }
.skip { position: absolute; left: -9999px; }
.skip:focus { left: 1rem; top: 1rem; z-index: 50; background: #fff; padding: 0.5rem 1rem; border-radius: 8px; }
.content :deep(.page-head) { padding-right: 3.5rem; }

@media (min-width: 768px) {
  .content { margin-left: 280px; }
}
@media (max-width: 767px) {
  .menu-btn { display: grid; place-items: center; position: fixed; top: 0.75rem; left: 0.75rem; z-index: 30; width: 44px; height: 44px;
    background: var(--dark); color: #fff; border: 0; border-radius: 8px; cursor: pointer; }
  .topbar { top: 0.75rem; right: 0.75rem; }
  .mobile-bar { display: block; position: fixed; top: 0; left: 0; right: 0; height: 68px; background: var(--bg); box-shadow: 0 1px 0 var(--border); z-index: 15; }
  .content { padding: 4.5rem 1rem 6rem; }
  .content :deep(.page-head) { padding-right: 0; }
  .bottom-nav { display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; background: var(--dark); justify-content: space-around; padding: 0.5rem 0 0.7rem; }
  .bottom-nav a, .bottom-nav button { display: flex; flex-direction: column; align-items: center; gap: 0.2rem; color: #d1d5db; text-decoration: none;
    font: inherit; font-size: 0.72rem; background: none; border: 0; cursor: pointer; min-width: 64px; }
  .bottom-nav .on { color: var(--accent); font-weight: 600; }
}
</style>