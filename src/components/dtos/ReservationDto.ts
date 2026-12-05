import type { RoomType } from '../enums/RoomType'

export interface ReservationDto {
  id: number
  roomType: RoomType | null
  startOfReservation: string
  endOfReservation: string
  members: number
  totalPrice: number
  paymentStatus: 'UNPAID'
  checkIn: string
  plannedCheckOut: string
  earlyCheckIn: boolean
  lateCheckOut: boolean
  note?: string | null
  mealPackage?: boolean
  servicesAvailable?: boolean
  cancelledAt?: string | null
  cancellable?: boolean
}
