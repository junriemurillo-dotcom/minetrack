import { useAuthStore } from '~/stores/auth'

const PUBLIC = ['/login', '/register']

// Runs before every route (Section II-C.4, layer 2).
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()

  // A token from an earlier visit: load the user, role and permissions again.
  if (auth.token && !auth.user) {
    try { await auth.fetchMe() } catch { auth.logout() }
  }

  // Static hosts may add a trailing slash (/register/), so compare without it.
  const path = to.path.length > 1 ? to.path.replace(/\/+$/, '') : to.path
  if (PUBLIC.includes(path)) return auth.isLoggedIn ? navigateTo('/') : undefined
  if (!auth.isLoggedIn) return navigateTo('/login')

  // Each page declares the permission it needs with definePageMeta({ permission: '...' }).
  const needed = to.meta.permission as string | string[] | undefined
  if (needed) {
    const list = Array.isArray(needed) ? needed : [needed]
    if (!list.some((p) => auth.can(p))) return navigateTo({ path: '/', query: { denied: to.path } })
  }
})