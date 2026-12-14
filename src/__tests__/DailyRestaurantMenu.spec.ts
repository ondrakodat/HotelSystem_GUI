import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DailyRestaurantMenu from '../components/DailyRestaurantMenu.vue'
import { loadDailyRestaurantMenu, type RestaurantType } from '../services/restaurantMenuService'

vi.mock('../services/restaurantMenuService')
enableAutoUnmount(afterEach)

const restaurants: { type: RestaurantType; name: string }[] = [
  { type: 'HORIZONT', name: 'Restaurace Horizont' },
  { type: 'PANORAMA', name: 'Restaurace Panorama' },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-30T23:30:00Z'))
  vi.mocked(loadDailyRestaurantMenu).mockImplementation(async (_restaurant, date) => ({
    date,
    sample: false,
    dishes: [],
  }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('DailyRestaurantMenu week navigation', () => {
  it('displays the dates of the visible week across the new year and after navigation', async () => {
    const wrapper = mount(DailyRestaurantMenu, { props: { restaurants, modelValue: 0 } })
    const range = wrapper.get('.week-range')

    expect(range.text()).toBe('28. 12. 2026 – 3. 1. 2027')

    await wrapper.get('.week-navigation button:last-child').trigger('click')

    expect(range.text()).toBe('4. 1. 2027 – 10. 1. 2027')
  })

  it('keeps the selected weekday when changing weeks and returns to the current hotel date', async () => {
    const wrapper = mount(DailyRestaurantMenu, { props: { restaurants, modelValue: 1 } })
    const [previousWeek, today, nextWeek] = wrapper.findAll('.week-navigation button')

    expect(wrapper.get('time').attributes('datetime')).toBe('2026-12-31')

    await nextWeek!.trigger('click')
    expect(wrapper.get('time').attributes('datetime')).toBe('2027-01-07')
    expect(wrapper.get('.week-days button[aria-pressed="true"]').text()).toContain('7.')
    expect(loadDailyRestaurantMenu).toHaveBeenLastCalledWith(
      'PANORAMA',
      '2027-01-07',
      expect.any(AbortSignal),
    )

    await previousWeek!.trigger('click')
    expect(wrapper.get('time').attributes('datetime')).toBe('2026-12-31')

    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'))
    await today!.trigger('click')
    expect(wrapper.get('time').attributes('datetime')).toBe('2027-01-01')
    expect(loadDailyRestaurantMenu).toHaveBeenLastCalledWith(
      'PANORAMA',
      '2027-01-01',
      expect.any(AbortSignal),
    )
  })

  it('keeps week navigation within the dates supported by the menu', async () => {
    const wrapper = mount(DailyRestaurantMenu, { props: { restaurants, modelValue: 0 } })
    const [previousWeek, , nextWeek] = wrapper.findAll<HTMLButtonElement>('.week-navigation button')
    const dateInput = wrapper.get<HTMLInputElement>('input[type="date"]')

    await dateInput.setValue('0001-01-01')
    expect(previousWeek!.element.disabled).toBe(true)
    expect(nextWeek!.element.disabled).toBe(false)

    await dateInput.setValue('9999-12-25')
    await nextWeek!.trigger('click')
    expect(dateInput.element.value).toBe('9999-12-31')
    expect(nextWeek!.element.disabled).toBe(true)
    expect(previousWeek!.element.disabled).toBe(false)
    expect(loadDailyRestaurantMenu).toHaveBeenLastCalledWith(
      'HORIZONT',
      '9999-12-31',
      expect.any(AbortSignal),
    )
  })
})
