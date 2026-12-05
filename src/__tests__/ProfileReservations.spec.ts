import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProfileReservations from '../components/ProfileReservations.vue'
import type { ReservationDto } from '../components/dtos/ReservationDto'
import { RoomType } from '../components/enums/RoomType'
import { loadUserReservations } from '../services/loadUserReservations'

vi.mock('../services/loadUserReservations')

afterEach(() => vi.useRealTimers())

describe('ProfileReservations', () => {
  it('filters past stays using the hotel date and keeps stays departing today current', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-09T23:15:00Z'))
    const reservation = {
      roomType: RoomType.DOUBLE_BED,
      members: 2,
      totalPrice: 2400,
      paymentStatus: 'UNPAID',
    } satisfies Partial<ReservationDto>
    vi.mocked(loadUserReservations).mockResolvedValueOnce([
      { ...reservation, id: 3, startOfReservation: '2027-01-12', endOfReservation: '2027-01-13' },
      { ...reservation, id: 2, startOfReservation: '2027-01-09', endOfReservation: '2027-01-10' },
      { ...reservation, id: 1, startOfReservation: '2027-01-08', endOfReservation: '2027-01-09' },
    ])

    const wrapper = mount(ProfileReservations)
    try {
      await flushPromises()
      const filter = wrapper.get('select')
      const reservationHeadings = () => wrapper.findAll('li h4').map((heading) => heading.text())
      expect(reservationHeadings()).toEqual(['Rezervace č. 3', 'Rezervace č. 2', 'Rezervace č. 1'])

      await filter.setValue('current')
      expect(reservationHeadings()).toEqual(['Rezervace č. 3', 'Rezervace č. 2'])

      await filter.setValue('past')
      expect(reservationHeadings()).toEqual(['Rezervace č. 1'])
    } finally {
      wrapper.unmount()
    }
  })
})
