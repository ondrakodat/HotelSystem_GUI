import type { RoomType } from '../enums/RoomType'

export const RESERVATION_NOTE_MAX_LENGTH = 500

export interface CreateReservationDto {
  roomType: RoomType
  startOfReservation: string
  endOfReservation: string
  members: number
  earlyCheckIn: boolean
  lateCheckOut: boolean
  note?: string
  mealPackage?: boolean
}
