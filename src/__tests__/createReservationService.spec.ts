import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RoomType } from '../components/enums/RoomType'
import { createReservation } from '../services/createReservationService'
import { clearCsrfToken } from '../services/csrfService'
import { useAuthStore } from '../stores/authStores'

const reservation = {
  roomType: RoomType.DOUBLE_BED,
  startOfReservation: '2030-12-03',
  endOfReservation: '2030-12-05',
  members: 2,
  earlyCheckIn: false,
  lateCheckOut: false,
}

describe('createReservation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useAuthStore().login('guest@example.test')
    clearCsrfToken()
    document.cookie = 'XSRF-TOKEN=old-token; Path=/'
  })

  afterEach(() => vi.restoreAllMocks())

  it('renews an expired session and retries the same reservation once', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {})
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockImplementationOnce(async () => {
        document.cookie = 'XSRF-TOKEN=fresh-token; Path=/'
        return new Response(null, { status: 200 })
      })
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ id: 42 }, { status: 201 }))

    await expect(createReservation(reservation)).resolves.toEqual({ id: 42 })
    expect(log).toHaveBeenCalledExactlyOnceWith('Rezervace vytvořena', {
      status: 201,
      reservationId: 42,
    })

    const [refreshUrl, refreshRequest] = fetchMock.mock.calls[5]!
    expect(refreshUrl).toBe('/api/auth/refresh')
    expect(refreshRequest?.method).toBe('POST')
    expect(refreshRequest?.credentials).toBe('include')
    expect(new Headers(refreshRequest?.headers).get('X-XSRF-TOKEN')).toBe('fresh-token')

    const requests = fetchMock.mock.calls.filter(([url]) => url === '/api/reservation/create')
    expect(requests).toHaveLength(2)
    expect(requests[1]![1]?.body).toBe(requests[0]![1]?.body)
    expect(new Headers(requests[1]![1]?.headers).get('X-XSRF-TOKEN')).toBe('fresh-token')
  })

  it('clears local sign-in state when the refresh token has expired', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))

    await expect(createReservation(reservation)).rejects.toThrow('Přihlaste se znovu.')
    expect(useAuthStore().isAuthenticated).toBe(false)
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/reservation/create')).toHaveLength(1)
  })

  it('keeps a forbidden response when the user is still signed in', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {})
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response('Access denied', { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))

    await expect(createReservation(reservation)).rejects.toThrow('Access denied')
    expect(log).not.toHaveBeenCalled()
    expect(useAuthStore().isAuthenticated).toBe(true)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/csrf',
      '/api/reservation/create',
      '/api/person/profile',
    ])
  })
})
