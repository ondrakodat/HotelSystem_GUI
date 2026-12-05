import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProfileReservations from '../components/ProfileReservations.vue'
import ReservationDetails from '../components/ReservationDetails.vue'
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
      checkIn: '2027-01-09T14:00:00',
      plannedCheckOut: '2027-01-10T11:00:00',
      earlyCheckIn: false,
      lateCheckOut: false,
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

  it('shows the booked times and extras in the expandable detail', () => {
    const reservation: ReservationDto = {
      id: 1,
      roomType: RoomType.DOUBLE_BED,
      startOfReservation: '2027-03-27',
      endOfReservation: '2027-03-29',
      members: 2,
      totalPrice: 2400,
      paymentStatus: 'UNPAID',
      checkIn: '2027-03-27T10:00:00',
      plannedCheckOut: '2027-03-29T15:00:00',
      earlyCheckIn: true,
      lateCheckOut: true,
    }
    const wrapper = mount(ReservationDetails, { props: { reservation } })
    try {
      expect(wrapper.get('summary').text()).toBe('Detail rezervace')
      expect(wrapper.findAll('time').map((time) => time.text())).toEqual(['10:00', '15:00'])
      expect(wrapper.findAll('dd')[2]?.text()).toBe('2')
      expect(wrapper.findAll('li').map((extra) => extra.text())).toEqual([
        'Dřívější příjezd', 'Pozdější odjezd',
      ])
    } finally {
      wrapper.unmount()
    }
  })
})
