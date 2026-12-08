import type { StayServiceType } from '../components/dtos/StayServiceBookingDto'
import { apiFetch } from './apifetchWithCsrfService'

export type RestaurantType = Extract<StayServiceType, 'HORIZONT' | 'PANORAMA'>
export type MenuCourse = 'STARTER' | 'SOUP' | 'MAIN' | 'DESSERT'

export interface DailyRestaurantMenu {
  date: string
  sample: boolean
  dishes: {
    course: MenuCourse
    name: string
    description: string
    priceCzk: number
    imageId: string
  }[]
}

export async function loadDailyRestaurantMenu(
  restaurant: RestaurantType,
  date: string,
  signal: AbortSignal,
): Promise<DailyRestaurantMenu> {
  const query = new URLSearchParams({ date })
  const response = await apiFetch(`/restaurants/${restaurant}/menu?${query}`, { signal })
  return response.json()
}

export function getMenuImageUrl(imageId: string) {
  return `/api/restaurants/menu-images/${encodeURIComponent(imageId)}`
}
