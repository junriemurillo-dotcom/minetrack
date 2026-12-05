<script setup>
import { Bell } from 'lucide-vue-next'
import { useNotificationsStore } from '~/stores/notifications'
const store = useNotificationsStore()
const open = ref(false)
const route = useRoute()
onMounted(store.fetchAll)
watch(() => route.fullPath, () => { store.fetchAll(); open.value = false })
async function go(n) { await store.markRead(n.id); await navigateTo(n.link) }
const fmt = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
</script>

<template>
  <div class="bell-wrap">
    <button class="bell" :aria-expanded="open" aria-haspopup="true" :aria-label="`Notifications, ${store.unread} unread`" @click="open = !open">
      <Bell :size="20" /><span v-if="store.unread" class="count" aria-hidden="true">{{ store.unread }}</span>
    </button>
    <div v-if="open" class="panel card" role="region" aria-label="Notifications">
      <div class="head"><strong>Notifications</strong><button v-if="store.unread" class="btn btn-sm" @click="store.markRead()">Mark all read</button></div>
      <p v-if="!store.list.length" class="muted small">No notifications yet.</p>
      <ul>
        <li v-for="n in store.list" :key="n.id">
          <button :class="{ unread: !n.read }" @click="go(n)">{{ n.text }}<small>{{ fmt(n.at) }}</small></button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.bell-wrap { position: relative; }
.bell { position: relative; background: #fff; border: 1px solid var(--border); border-radius: 10px; width: 42px; height: 42px; display: grid; place-items: center; cursor: pointer; color: var(--text); }
.count { position: absolute; top: -6px; right: -6px; background: var(--red); color: #fff; border-radius: 999px; font-size: 0.7rem; font-weight: 700; min-width: 20px; height: 20px; display: grid; place-items: center; padding: 0 5px; }
.panel { position: absolute; right: 0; top: 50px; width: min(360px, 90vw); max-height: 420px; overflow-y: auto; z-index: 30; box-shadow: 0 10px 30px rgba(0,0,0,.15); }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
ul { list-style: none; margin: 0; padding: 0; }
li button { width: 100%; text-align: left; background: none; border: 0; border-top: 1px solid var(--border); padding: 0.6rem 0.25rem; font: inherit; font-size: 0.88rem; cursor: pointer; color: var(--text); }
li button.unread { font-weight: 600; }
li button.unread::before { content: '● '; color: var(--accent); }
small { display: block; color: var(--muted); font-weight: 400; margin-top: 0.15rem; }
</style>