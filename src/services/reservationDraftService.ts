import { RESERVATION_NOTE_MAX_LENGTH, type CreateReservationDto } from '../components/dtos/CreateReservationDto'
import { isRoomType, type RoomType } from '../components/enums/RoomType'

const storageKey = 'hotel-reservation-draft'

export interface ReservationDraft extends Omit<CreateReservationDto, 'roomType' | 'members'> {
  roomType: RoomType | ''
  members: number | ''
  note: string
  mealPackage: boolean
}

export function emptyReservationDraft(): ReservationDraft {
  return {
    roomType: '',
    startOfReservation: '',
    endOfReservation: '',
    members: 1,
    earlyCheckIn: false,
    lateCheckOut: false,
    note: '',
    mealPackage: false,
  }
}

function readDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return ''
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : ''
}

export function loadReservationDraft(): ReservationDraft {
  const emptyDraft = emptyReservationDraft()
  try {
    const stored = sessionStorage.getItem(storageKey)
    if (!stored) return emptyDraft

    const saved: Partial<Record<keyof ReservationDraft, unknown>> = JSON.parse(stored) ?? {}
    return {
      roomType: isRoomType(saved.roomType) ? saved.roomType : '',
      startOfReservation: readDate(saved.startOfReservation),
      endOfReservation: readDate(saved.endOfReservation),
      members: saved.members === '' || (typeof saved.members === 'number' && Number.isFinite(saved.members))
        ? saved.members
        : emptyDraft.members,
      earlyCheckIn: saved.earlyCheckIn === true,
      lateCheckOut: saved.lateCheckOut === true,
      note: typeof saved.note === 'string' ? saved.note.slice(0, RESERVATION_NOTE_MAX_LENGTH) : '',
      mealPackage: saved.mealPackage === true,
    }
  } catch {
    return emptyDraft
  }
}

export function saveReservationDraft(draft: ReservationDraft) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(draft))
  } catch {
    // The form still works when browser storage is unavailable.
  }
}

export function clearReservationDraft() {
  try {
    sessionStorage.removeItem(storageKey)
  } catch {
    // The form can be reset even when browser storage is unavailable.
  }
}
