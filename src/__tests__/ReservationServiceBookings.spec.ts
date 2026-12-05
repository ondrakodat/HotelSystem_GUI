import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ReservationServiceBookings from '../components/ReservationServiceBookings.vue'
import type { ReservationDto } from '../components/dtos/ReservationDto'
import { RoomType } from '../components/enums/RoomType'
import { bookStayService, loadStayServices, loadStayServiceSlots } from '../services/stayServiceBookingService'

vi.mock('../services/stayServiceBookingService')

const reservation: ReservationDto = {
  id: 21,
  roomType: RoomType.DOUBLE_BED,
  startOfReservation: '2027-01-12',
  endOfReservation: '2027-01-14',
  members: 2,
  totalPrice: 2400,
  paymentStatus: 'UNPAID',
  checkIn: '2027-01-12T14:00:00',
  plannedCheckOut: '2027-01-14T11:00:00',
  earlyCheckIn: false,
  lateCheckOut: false,
  servicesAvailable: true,
}

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('ReservationServiceBookings', () => {
  it.each([
    { type: 'HORIZONT', category: 'RESTAURANT', name: 'Restaurace Horizont', guests: 2, success: 'Stůl byl rezervován.' },
    { type: 'MASSAGE', category: 'WELLNESS', name: 'Masáže', guests: 1, success: 'Wellness služba byla rezervována.' },
  ] as const)('books $name using a free slot from the active reservation', async ({ type, category, name, guests, success }) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-10T12:00:00Z'))
    const startsAt = '2027-01-12T17:00:00'
    const endsAt = '2027-01-12T18:30:00'
    vi.mocked(loadStayServices).mockResolvedValueOnce({
      options: [{ type, category, name, bookable: true }],
      bookings: [],
    })
    vi.mocked(loadStayServiceSlots).mockResolvedValueOnce([{ startsAt, endsAt, availableGuests: guests }])
      .mockResolvedValueOnce([])
    vi.mocked(bookStayService).mockResolvedValueOnce({ id: 1, type, startsAt, endsAt, guests })

    const wrapper = mount(ReservationServiceBookings, { props: { reservation } })
    try {
      const details = wrapper.get('details')
      details.element.open = true
      await details.trigger('toggle')
      await flushPromises()
      expect(loadStayServices).toHaveBeenCalledWith(21)

      await wrapper.get('#stay-service-21').setValue(type)
      await flushPromises()
      expect(loadStayServiceSlots).toHaveBeenCalledWith(21, type, '2027-01-12')
      await wrapper.get('#stay-slot-21').setValue(startsAt)
      await wrapper.get('#stay-guests-21').setValue(String(guests))
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      expect(bookStayService).toHaveBeenCalledWith(21, { type, startsAt, guests })
      expect(wrapper.get('.stay-booking-list').text()).toContain(name)
      expect(wrapper.text()).toContain(success)
    } finally {
      wrapper.unmount()
    }
  })
})
