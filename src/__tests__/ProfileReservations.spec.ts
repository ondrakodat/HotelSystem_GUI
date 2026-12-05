import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProfileReservations from '../components/ProfileReservations.vue'
import ReservationDetails from '../components/ReservationDetails.vue'
import type { ReservationDto } from '../components/dtos/ReservationDto'
import { RoomType } from '../components/enums/RoomType'
import { addMealPackage } from '../services/addMealPackageService'
import { cancelReservation } from '../services/cancelReservationService'
import { loadUserReservations } from '../services/loadUserReservations'

vi.mock('../services/cancelReservationService')
vi.mock('../services/addMealPackageService')
vi.mock('../services/loadUserReservations')

afterEach(() => vi.useRealTimers())

function createReservation(id: number, arrival: string, departure: string): ReservationDto {
  return {
    id,
    roomType: RoomType.DOUBLE_BED,
    startOfReservation: arrival,
    endOfReservation: departure,
    members: 2,
    totalPrice: 2400,
    paymentStatus: 'UNPAID',
    checkIn: `${arrival}T14:00:00`,
    plannedCheckOut: `${departure}T11:00:00`,
    earlyCheckIn: false,
    lateCheckOut: false,
  }
}

describe('ProfileReservations', () => {
  it('filters past stays using the hotel date and keeps stays departing today current', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-09T23:15:00Z'))
    vi.mocked(loadUserReservations).mockResolvedValueOnce([
      createReservation(3, '2027-01-12', '2027-01-13'),
      createReservation(2, '2027-01-09', '2027-01-10'),
      createReservation(1, '2027-01-08', '2027-01-09'),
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
      ...createReservation(1, '2027-03-27', '2027-03-29'),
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

  it('cancels the stay after confirmation and keeps it in the cancelled filter', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-09T12:00:00Z'))
    const reservation = { ...createReservation(1, '2027-01-12', '2027-01-13'), cancellable: true }
    vi.mocked(loadUserReservations).mockResolvedValueOnce([reservation])
    vi.mocked(cancelReservation).mockResolvedValueOnce({
      ...reservation,
      cancelledAt: '2027-01-09T13:00:00',
      cancellable: false,
    })

    const wrapper = mount(ProfileReservations)
    try {
      await flushPromises()
      const filter = wrapper.get('select')
      await filter.setValue('current')
      await wrapper.get('button').trigger('click')
      expect(cancelReservation).not.toHaveBeenCalled()

      const confirmButton = wrapper.get('.reservation-cancel-actions button:last-child')
      await confirmButton.trigger('click')
      await flushPromises()
      expect(cancelReservation).toHaveBeenCalledWith(1)
      expect(wrapper.text()).toContain('Rezervace č. 1 byla stornována.')
      expect(wrapper.find('.reservation-card').exists()).toBe(false)

      await filter.setValue('cancelled')
      expect(wrapper.get('.reservation-card').text()).toContain('Stornováno')
      expect(wrapper.find('button').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('adds the meal package to the selected stay in the profile', async () => {
    const reservation = { ...createReservation(1, '2027-01-12', '2027-01-13'), servicesAvailable: true }
    vi.mocked(loadUserReservations).mockResolvedValueOnce([reservation])
    vi.mocked(addMealPackage).mockResolvedValueOnce({ ...reservation, mealPackage: true })

    const wrapper = mount(ProfileReservations, { props: { requestedReservation: '1' } })
    try {
      await flushPromises()
      await wrapper.get('.reservation-meal-package button').trigger('click')
      await flushPromises()
      expect(addMealPackage).toHaveBeenCalledWith(1)
      expect(wrapper.get('.reservation-meal-package').text()).toContain('K pobytu je přidán All inclusive')
    } finally {
      wrapper.unmount()
    }
  })
})
