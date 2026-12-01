import type { RoomType } from '../enums/RoomType'

export interface CreateReservationDto {
  roomType: RoomType
  startOfReservation: string
  endOfReservation: string
  members: number
  earlyCheckIn: boolean
  lateCheckOut: boolean
}
