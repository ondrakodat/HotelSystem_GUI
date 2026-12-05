import type { ReservationDto } from '../components/dtos/ReservationDto'
import { apiFetch } from './apifetchWithCsrfService'

export async function cancelReservation(id: number): Promise<ReservationDto> {
  const response = await apiFetch(`/reservation/${id}/cancel`, { method: 'PUT', requiresAuth: true })
  return response.json()
}
