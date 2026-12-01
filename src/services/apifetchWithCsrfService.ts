import { useAuthStore } from '../stores/authStores'
import { clearCsrfToken, csrfToken, getCsrfToken } from './csrfService'
import { RateLimitError } from './rateLimitError'

const API_URL = '/api'
let refreshInFlight: Promise<void> | undefined

function isAuthenticationFailure(status: number) {
  return status === 401 || status === 403
}

function fetchProfile() {
  return fetch(`${API_URL}/person/profile`, { credentials: 'include' })
}

async function renewSession() {
  // Another request or tab may have renewed the session while this request waited.
  const profile = await fetchProfile()
  if (profile.ok) return
  if (!isAuthenticationFailure(profile.status)) await requireOk(profile)

  const token = await getCsrfToken()
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'X-XSRF-TOKEN': token },
    credentials: 'include',
  })

  if (response.status === 401) {
    clearCsrfToken()
    useAuthStore().logout()
    throw new Error('Platnost přihlášení vypršela. Přihlaste se znovu.')
  }

  await requireOk(response)
}

function refreshSession() {
  if (!refreshInFlight) {
    // The server rotates the refresh token. Serialize renewals across tabs when supported.
    const renewal = navigator.locks
      ? navigator.locks.request('hotel-auth-refresh', renewSession)
      : renewSession()
    refreshInFlight = renewal.finally(() => { refreshInFlight = undefined })
  }
  return refreshInFlight
}

async function sendRequest(path: string, options: RequestInit) {
  const headers = new Headers(options.headers)
  const method = (options.method ?? 'GET').toUpperCase()
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    headers.set('X-XSRF-TOKEN', csrfToken ?? await getCsrfToken())
  }
  return fetch(`${API_URL}${path}`, { ...options, headers, credentials: 'include' })
}

async function requireOk(response: Response) {
  if (response.ok) return response

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get('Retry-After'))
    throw new RateLimitError(Number.isFinite(retryAfter) ? Math.max(0, retryAfter) : 0)
  }

  const body = await response.text()
  let message: string
  try {
    const error = JSON.parse(body)
    message = typeof error === 'string'
      ? error
      : error.message || error.detail || error.error || Object.values(error).join(', ')
  } catch {
    message = body || 'Nastala neočekávaná chyba.'
  }
  throw new Error(message)
}

export async function apiFetch(
  path: string,
  { requiresAuth, ...options }: RequestInit & { requiresAuth?: boolean } = {},
): Promise<Response> {
  const response = await sendRequest(path, options)
  if (requiresAuth && isAuthenticationFailure(response.status)) {
    const sessionExpired = response.status === 401
      || isAuthenticationFailure((await fetchProfile()).status)
    if (sessionExpired) {
      await refreshSession()
      return requireOk(await sendRequest(path, options))
    }
  }
  return requireOk(response)
}
