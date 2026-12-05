import { ApiError, mockRequest } from '~/utils/mockApi'

interface ApiOptions { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: any; query?: Record<string, any> }

export function useApi() {
  const config = useRuntimeConfig()
  const token = useCookie<string | null>('minetrack_token')

  return async function api<T = any>(path: string, opts: ApiOptions = {}): Promise<T> {
    const method = opts.method ?? 'GET'
    try {
      if (config.public.apiBase) {
        const res: any = await $fetch(path, {
          baseURL: config.public.apiBase as string, method, body: opts.body, query: opts.query,
          headers: token.value ? { Authorization: `Bearer ${token.value}` } : {}
        })
        return res?.data as T
      }
      return (await mockRequest({ method, path, body: opts.body, query: opts.query, token: token.value ?? undefined })) as T
    } catch (err: any) {
      const e = err instanceof ApiError
        ? err
        : err?.response
          ? new ApiError(err.response.status, err.data?.message ?? 'Something went wrong.', err.data?.errors ?? {})
          : new ApiError(0, 'Could not reach the server. Check your connection and try again.')
      if (e.status === 401 && token.value && path !== '/auth/login') {
        token.value = null
        await navigateTo('/login?expired=1')
      }
      throw e
    }
  }
}