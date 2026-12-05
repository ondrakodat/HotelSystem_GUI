import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import HomePage from '../components/HomePage.vue'
import LoginForm from '../components/LoginForm.vue'
import ReservationForm from '../components/ReservationForm.vue'
import UserProfile from '../components/UserProfile.vue'
import type { ReservationDto } from '../components/dtos/ReservationDto'
import { RoomType } from '../components/enums/RoomType'
import { loginPerson } from '../services/authService'
import { createReservation } from '../services/createReservationService'
import { loadUserProfile } from '../services/loadUserProfile'
import { loadUserReservations } from '../services/loadUserReservations'
import { clearReservationDraft } from '../services/reservationDraftService'
import { useAuthStore } from '../stores/authStores'

// Vite transforms the catalog page's static media URLs into imports during tests.
vi.mock('/images/Hotel_pozadi.jpg', () => ({ default: '/images/Hotel_pozadi.jpg' }))
vi.mock('/images/Lobby.jpg', () => ({ default: '/images/Lobby.jpg' }))
vi.mock('/videos/Pozadi_Stranky.mp4', () => ({ default: '/videos/Pozadi_Stranky.mp4' }))
vi.mock('../services/authService')
vi.mock('../services/createReservationService')
vi.mock('../services/loadUserProfile')
vi.mock('../services/loadUserReservations')

const email = 'guest@example.test'
const emptyPage = { template: '<main />' }

async function mountHotel(path: string, signedIn: boolean) {
  const pinia = createPinia()
  const authStore = useAuthStore(pinia)
  if (signedIn) authStore.login(email)
  else authStore.logout()

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: HomePage },
      { path: '/profile', component: UserProfile },
      { path: '/reservation', name: 'reservation', component: ReservationForm },
      { path: '/login', component: LoginForm },
      { path: '/register', component: emptyPage },
      { path: '/resetPassword', component: emptyPage },
    ],
  })
  await router.push(path)
  const wrapper = mount(RouterView, { attachTo: document.body, global: { plugins: [pinia, router] } })
  return { wrapper, router, authStore }
}

afterEach(() => {
  clearReservationDraft()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('Reservation navigation', () => {
  it('preselects the room from the catalog and opens the created reservation in the profile', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-09T12:00:00Z'))
    const reservation: ReservationDto = {
      id: 42,
      roomType: RoomType.APARTMA,
      startOfReservation: '2027-01-12',
      endOfReservation: '2027-01-14',
      members: 1,
      totalPrice: 11380,
      paymentStatus: 'UNPAID',
      checkIn: '2027-01-12T14:00:00',
      plannedCheckOut: '2027-01-14T11:00:00',
      earlyCheckIn: false,
      lateCheckOut: false,
      note: 'Prosíme o dětskou postýlku.\nPřijedeme kolem 18 hodin.',
      mealPackage: true,
    }
    vi.mocked(createReservation).mockResolvedValueOnce({ id: reservation.id })
    vi.mocked(loadUserProfile).mockResolvedValueOnce({ email, firstname: 'Alex', lastname: 'Test' })
    vi.mocked(loadUserReservations).mockResolvedValueOnce([{ ...reservation, id: 41 }, reservation])

    const { wrapper, router } = await mountHotel('/', true)
    try {
      const links = wrapper.findAll('#pokoje a[href^="/reservation"]')
      expect(links.map((link) => link.attributes('href'))).toEqual([
        '/reservation?roomType=SINGLE_BED',
        '/reservation?roomType=DOUBLE_BED',
        '/reservation?roomType=APARTMA',
      ])

      await wrapper.get('a[href="/reservation?roomType=APARTMA"]').trigger('click')
      await flushPromises()
      expect(wrapper.get<HTMLSelectElement>('#reservation-room').element.value).toBe(RoomType.APARTMA)

      await wrapper.get('#reservation-arrival').setValue(reservation.startOfReservation)
      await wrapper.get('#reservation-departure').setValue(reservation.endOfReservation)
      expect(wrapper.get('#reservation-note').attributes('maxlength')).toBe('500')
      await wrapper.get('#reservation-note').setValue(`  ${reservation.note}  `)
      await wrapper.get('#reservation-meal-package').setValue(true)
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(createReservation).toHaveBeenCalledWith(expect.objectContaining({
        roomType: RoomType.APARTMA,
        note: reservation.note,
        mealPackage: true,
      }))

      await wrapper.get('a[href="/profile?reservation=42"]').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.fullPath).toBe('/profile?reservation=42')
      expect(wrapper.findAll('details[open]')).toHaveLength(1)
      expect(wrapper.get('details[open]').element.closest('li')?.querySelector('h4')?.textContent?.trim())
        .toBe('Rezervace č. 42')
      expect(wrapper.get('details[open] .reservation-note-text').element.textContent).toBe(reservation.note)
      expect(wrapper.get('details[open] .reservation-meal-package').text()).toContain('snídaně a večeře')
      expect(document.activeElement?.id).toBe('profile-reservation-42')

      await router.push('/reservation')
      expect(wrapper.get<HTMLInputElement>('#reservation-arrival').element.value).toBe('')
      expect(wrapper.get<HTMLSelectElement>('#reservation-room').element.value).toBe('')
      expect(wrapper.get<HTMLTextAreaElement>('#reservation-note').element.value).toBe('')
    } finally {
      wrapper.unmount()
    }
  })

  it('restores the draft after leaving the form and after email login', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-09T12:00:00Z'))
    const { wrapper, router, authStore } = await mountHotel('/reservation?roomType=DOUBLE_BED', false)
    vi.mocked(loginPerson).mockImplementationOnce(async () => {
      authStore.login(email)
      return new Response()
    })

    try {
      expect(wrapper.get<HTMLFieldSetElement>('.reservation-fields').element.disabled).toBe(false)
      await wrapper.get('#reservation-arrival').setValue('2027-01-12')
      await wrapper.get('#reservation-departure').setValue('2027-01-14')
      await wrapper.get('#reservation-guests').setValue('2')
      await wrapper.get('.reservation-extras input').setValue(true)
      await wrapper.get('#reservation-note').setValue('Přijedeme kolem 18 hodin.')
      await wrapper.get('#reservation-meal-package').setValue(true)
      await wrapper.get('form').trigger('submit')
      expect(createReservation).not.toHaveBeenCalled()

      await router.push('/')
      await router.push('/reservation')
      expect(wrapper.get<HTMLInputElement>('#reservation-arrival').element.value).toBe('2027-01-12')
      expect(wrapper.get<HTMLSelectElement>('#reservation-room').element.value).toBe(RoomType.DOUBLE_BED)

      await wrapper.get('a[href^="/login"]').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({ next: '/reservation', roomType: RoomType.DOUBLE_BED })

      await wrapper.get('#email').setValue(email)
      await wrapper.get('#password').setValue('test-password')
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(router.currentRoute.value.fullPath).toBe('/reservation?roomType=DOUBLE_BED')
      expect(wrapper.get<HTMLSelectElement>('#reservation-room').element.value).toBe(RoomType.DOUBLE_BED)
      expect(wrapper.get<HTMLInputElement>('#reservation-arrival').element.value).toBe('2027-01-12')
      expect(wrapper.get<HTMLInputElement>('#reservation-departure').element.value).toBe('2027-01-14')
      expect(wrapper.get<HTMLInputElement>('#reservation-guests').element.value).toBe('2')
      expect(wrapper.get<HTMLInputElement>('.reservation-extras input').element.checked).toBe(true)
      expect(wrapper.get<HTMLTextAreaElement>('#reservation-note').element.value).toBe('Přijedeme kolem 18 hodin.')
      expect(wrapper.get<HTMLInputElement>('#reservation-meal-package').element.checked).toBe(true)

      await router.push('/reservation?roomType=STUDIO')
      expect(wrapper.get<HTMLSelectElement>('#reservation-room').element.value).toBe(RoomType.DOUBLE_BED)
    } finally {
      wrapper.unmount()
    }
  })
})
