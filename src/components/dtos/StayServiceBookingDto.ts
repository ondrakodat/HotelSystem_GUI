export type StayServiceType = 'HORIZONT' | 'PANORAMA' | 'POOL' | 'SAUNA' | 'MASSAGE' | 'FITNESS'

export interface StayServiceOption {
  type: StayServiceType
  category: 'RESTAURANT' | 'WELLNESS'
  name: string
  bookable: boolean
}

export interface StayServiceSlot {
  startsAt: string
  endsAt: string
  availableGuests: number
}

export interface CreateStayServiceBookingDto {
  type: StayServiceType
  startsAt: string
  guests: number
}

export interface StayServiceBookingDto extends CreateStayServiceBookingDto {
  id: number
  endsAt: string
}

export interface StayServicesDto {
  options: StayServiceOption[]
  bookings: StayServiceBookingDto[]
}
