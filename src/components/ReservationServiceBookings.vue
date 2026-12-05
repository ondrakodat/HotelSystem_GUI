<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { bookStayService, loadStayServices, loadStayServiceSlots } from '../services/stayServiceBookingService'
import { getHotelDate } from '../utils/hotelDate'
import type { ReservationDto } from './dtos/ReservationDto'
import type { StayServicesDto, StayServiceSlot, StayServiceType } from './dtos/StayServiceBookingDto'

const props = defineProps<{ reservation: ReservationDto }>()
const overview = ref<StayServicesDto>()
const loading = ref(false)
const loadFailed = ref(false)
const type = ref<StayServiceType | ''>('')
const today = getHotelDate()
const firstDate = props.reservation.startOfReservation < today ? today : props.reservation.startOfReservation
const date = ref(firstDate)
const slots = ref<StayServiceSlot[]>([])
const startsAt = ref('')
const guests = ref<number | ''>(1)
const loadingSlots = ref(false)
const slotError = ref('')
const refreshSlots = ref(0)
const booking = ref(false)
const bookingError = ref('')
const bookingSuccess = ref('')
const stayDate = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeZone: 'UTC' })

const options = computed(() => overview.value?.options.filter((option) => option.bookable) ?? [])
const restaurantOptions = computed(() => options.value.filter((option) => option.category === 'RESTAURANT'))
const wellnessOptions = computed(() => options.value.filter((option) => option.category === 'WELLNESS'))
const isWellness = computed(() => wellnessOptions.value.some((option) => option.type === type.value))
const selectedSlot = computed(() => slots.value.find((slot) => slot.startsAt === startsAt.value))

function serviceName(service: StayServiceType) {
  return overview.value?.options.find((option) => option.type === service)?.name ?? service
}

async function loadOverview() {
  if (overview.value || loading.value) return

  loading.value = true
  loadFailed.value = false
  try {
    overview.value = await loadStayServices(props.reservation.id)
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

function handleToggle(event: Event) {
  if ((event.currentTarget as HTMLDetailsElement).open) void loadOverview()
}

watch([type, date, refreshSlots, () => props.reservation.servicesAvailable], async ([service, day, , available], _, onCleanup) => {
  slots.value = []
  startsAt.value = ''
  slotError.value = ''
  loadingSlots.value = false
  if (!service || !available || !day || day < firstDate || day > props.reservation.endOfReservation) return

  let latest = true
  onCleanup(() => { latest = false })
  loadingSlots.value = true
  try {
    const result = await loadStayServiceSlots(props.reservation.id, service, day)
    if (latest) slots.value = result
  } catch {
    if (latest) slotError.value = 'Volné termíny se nepodařilo načíst.'
  } finally {
    if (latest) loadingSlots.value = false
  }
})

watch(startsAt, () => { guests.value = 1 })

async function saveBooking() {
  const slot = selectedSlot.value
  if (!overview.value || !type.value || !slot || booking.value || guests.value === ''
    || !Number.isInteger(guests.value) || guests.value < 1 || guests.value > slot.availableGuests) return

  booking.value = true
  bookingError.value = ''
  bookingSuccess.value = ''
  try {
    const saved = await bookStayService(props.reservation.id, { type: type.value, startsAt: slot.startsAt, guests: guests.value })
    overview.value.bookings = [...overview.value.bookings.filter((item) => item.id !== saved.id), saved]
      .sort((first, second) => first.startsAt.localeCompare(second.startsAt))
    bookingSuccess.value = isWellness.value ? 'Wellness služba byla rezervována.' : 'Stůl byl rezervován.'
  } catch (error) {
    bookingError.value = error instanceof Error && error.message !== 'Internal server error'
      ? error.message
      : 'Službu se nepodařilo rezervovat.'
  } finally {
    refreshSlots.value++
    booking.value = false
  }
}
</script>

<template>
  <details class="stay-service-bookings" @toggle="handleToggle">
    <summary>Restaurace a wellness</summary>
    <p v-if="loading" class="auth-message" role="status">Načítání služeb…</p>
    <div v-else-if="loadFailed">
      <p class="auth-error" role="alert">Rezervace služeb se nepodařilo načíst.</p>
      <button class="stay-booking-retry" type="button" @click="loadOverview">Zkusit znovu</button>
    </div>

    <template v-else-if="overview">
      <ul v-if="overview.bookings.length > 0" class="stay-booking-list">
        <li v-for="item in overview.bookings" :key="item.id">
          <strong>{{ serviceName(item.type) }}</strong>
          <span>
            <time :datetime="item.startsAt">
              {{ stayDate.format(new Date(item.startsAt.slice(0, 10))) }} · {{ item.startsAt.slice(11, 16) }}
            </time>
            – {{ item.endsAt.slice(11, 16) }} · {{ item.guests }} os.
          </span>
        </li>
      </ul>
      <p v-if="reservation.cancelledAt && overview.bookings.length > 0" class="auth-message">
        Rezervace služeb byly stornovány spolu s pobytem.
      </p>

      <form v-if="reservation.servicesAvailable && options.length > 0" @submit.prevent="saveBooking">
        <fieldset class="auth-form auth-form--grid stay-booking-fields" aria-label="Rezervace služby" :disabled="booking">
          <div class="auth-field auth-field--fixed">
            <label :for="`stay-service-${reservation.id}`">Služba</label>
            <select :id="`stay-service-${reservation.id}`" v-model="type" required>
              <option value="" disabled>Vyberte restauraci nebo wellness</option>
              <optgroup v-if="restaurantOptions.length" label="Restaurace">
                <option v-for="option in restaurantOptions" :key="option.type" :value="option.type">{{ option.name }}</option>
              </optgroup>
              <optgroup v-if="wellnessOptions.length" label="Wellness">
                <option v-for="option in wellnessOptions" :key="option.type" :value="option.type">{{ option.name }}</option>
              </optgroup>
            </select>
          </div>
          <div class="auth-field auth-field--fixed">
            <label :for="`stay-date-${reservation.id}`">Datum</label>
            <input :id="`stay-date-${reservation.id}`" v-model="date" type="date" :min="firstDate"
              :max="reservation.endOfReservation" required />
          </div>

          <p v-if="loadingSlots" class="auth-message auth-form-wide" role="status">Načítání volných termínů…</p>
          <div v-else-if="slotError" class="auth-form-wide">
            <p class="auth-error" role="alert">{{ slotError }}</p>
            <button class="stay-booking-retry" type="button" @click="refreshSlots++">Zkusit znovu</button>
          </div>
          <p v-else-if="type && date && slots.length === 0" class="auth-message auth-form-wide">
            Pro tento den nejsou volné termíny.
          </p>
          <template v-if="slots.length > 0">
            <div class="auth-field auth-field--fixed">
              <label :for="`stay-slot-${reservation.id}`">Čas</label>
              <select :id="`stay-slot-${reservation.id}`" v-model="startsAt" required>
                <option value="" disabled>Vyberte čas</option>
                <option v-for="slot in slots" :key="slot.startsAt" :value="slot.startsAt">
                  {{ slot.startsAt.slice(11, 16) }}–{{ slot.endsAt.slice(11, 16) }}
                </option>
              </select>
            </div>
            <div v-if="selectedSlot" class="auth-field auth-field--fixed">
              <label :for="`stay-guests-${reservation.id}`">Počet hostů</label>
              <input :id="`stay-guests-${reservation.id}`" v-model.number="guests" type="number" min="1"
                :max="selectedSlot.availableGuests" step="1" required />
            </div>
          </template>
          <button v-if="selectedSlot" class="auth-submit auth-form-wide" type="submit">
            <template v-if="booking">Rezervuji…</template>
            <template v-else-if="isWellness">Rezervovat wellness</template>
            <template v-else>Rezervovat stůl</template>
          </button>
        </fieldset>
      </form>
      <p v-else-if="reservation.servicesAvailable" class="auth-message">Rezervace služeb jsou momentálně nedostupné.</p>
      <p v-else-if="overview.bookings.length === 0" class="auth-message">K pobytu zatím nejsou rezervované služby.</p>
      <p v-if="bookingSuccess" class="auth-success" role="status">{{ bookingSuccess }}</p>
      <p v-if="bookingError" class="auth-error" role="alert">{{ bookingError }}</p>
    </template>
  </details>
</template>

<style scoped>
.stay-service-bookings {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #c4c1b8;
}

summary {
  width: fit-content;
  font-weight: 650;
  cursor: pointer;
}

.stay-booking-list {
  display: grid;
  gap: 0.5rem;
  margin: 0.75rem 0;
  padding: 0;
  list-style: none;
}

.stay-booking-list li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid #c4c1b8;
}

.stay-booking-fields {
  min-width: 0;
  margin: 1rem 0 0;
  padding: 0;
  border: 0;
}

.stay-booking-retry {
  padding: 0.5rem 0.75rem;
  border: 1px solid #b9b7ae;
  color: var(--auth-ink);
  background: transparent;
  font: inherit;
  cursor: pointer;
}
</style>
