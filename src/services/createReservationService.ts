import { apiFetch } from './apifetchWithCsrfService'
import type { CreateReservationDto } from '../components/dtos/CreateReservationDto'

export async function createReservation(reservationDto: CreateReservationDto): Promise<{ id: number }> {
  const response = await apiFetch('/reservation/create', {
    method: 'PUT',
    requiresAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reservationDto),
  })

  const reservation: { id: number } = await response.json()
  console.info('Rezervace vytvořena', { status: response.status, reservationId: reservation.id })
  return reservation
}
