export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // MineTrack is a signed-in dashboard, so it runs as a single-page app (no server rendering).
  // This also lets Leaflet and the mock API use browser features directly.
  ssr: false,
  modules: ['@pinia/nuxt'],
  css: ['@fontsource-variable/inter', 'leaflet/dist/leaflet.css', '~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      // Empty = use the mock API. Set NUXT_PUBLIC_API_BASE to connect the backend.
      apiBase: ''
    }
  },
  app: {
    head: {
      title: 'MineTrack',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'description', content: 'Mining operations and safety management system' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ]
    }
  }
})