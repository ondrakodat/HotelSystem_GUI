import type { ReservationDto } from '../components/dtos/ReservationDto'
import { apiFetch } from './apifetchWithCsrfService'

export async function loadUserReservations(): Promise<ReservationDto[]> {
  const response = await apiFetch('/reservation/mine', { requiresAuth: true })
  return response.json()
}
