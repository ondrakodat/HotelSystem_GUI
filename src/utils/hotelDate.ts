const hotelCalendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' })

export function getHotelDate() {
  return hotelCalendar.format(new Date())
}
