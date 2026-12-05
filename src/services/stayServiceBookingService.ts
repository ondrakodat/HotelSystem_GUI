import type {
  CreateStayServiceBookingDto,
  StayServiceBookingDto,
  StayServiceSlot,
  StayServicesDto,
  StayServiceType,
} from '../components/dtos/StayServiceBookingDto'
import { apiFetch } from './apifetchWithCsrfService'

export async function loadStayServices(reservationId: number): Promise<StayServicesDto> {
  const response = await apiFetch(`/reservation/${reservationId}/services`, { requiresAuth: true })
  return response.json()
}

export async function loadStayServiceSlots(
  reservationId: number, type: StayServiceType, date: string,
): Promise<StayServiceSlot[]> {
  const query = new URLSearchParams({ type, date })
  const response = await apiFetch(`/reservation/${reservationId}/services/slots?${query}`, { requiresAuth: true })
  return response.json()
}

export async function bookStayService(
  reservationId: number, booking: CreateStayServiceBookingDto,
): Promise<StayServiceBookingDto> {
  const response = await apiFetch(`/reservation/${reservationId}/services`, {
    method: 'PUT',
    requiresAuth: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(booking),
  })
  return response.json()
}
