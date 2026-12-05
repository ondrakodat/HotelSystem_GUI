import type { ReservationDto } from '../components/dtos/ReservationDto'
import { apiFetch } from './apifetchWithCsrfService'

export async function addMealPackage(id: number): Promise<ReservationDto> {
  const response = await apiFetch(`/reservation/${id}/meal-package`, { method: 'PUT', requiresAuth: true })
  return response.json()
}
