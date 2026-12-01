import { apiFetch } from './apifetchWithCsrfService'
import type { CreateReservationDto } from '../components/dtos/CreateReservationDto'

export async function createReservation(reservationDto: CreateReservationDto): Promise<{ id: number }> {
  const response = await apiFetch('/reservation/create', {
    method: 'PUT',
    requiresAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reservationDto),
  })

  return response.json()
}
