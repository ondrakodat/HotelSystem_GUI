<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { loadUserReservations } from '../services/loadUserReservations'
import { getHotelDate } from '../utils/hotelDate'
import ReservationCancellation from './ReservationCancellation.vue'
import ReservationDetails from './ReservationDetails.vue'
import type { ReservationDto } from './dtos/ReservationDto'
import { roomTypeLabels } from './enums/RoomType'

const props = defineProps<{ requestedReservation?: string }>()
const reservations = ref<ReservationDto[]>([])
const filter = ref<'all' | 'current' | 'past' | 'cancelled'>('all')
const filterSelect = ref<HTMLSelectElement | null>(null)
const cancelledReservationId = ref<number | null>(null)
const loading = ref(true)
const loadFailed = ref(false)
const stayDate = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeZone: 'UTC' })
const price = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK' })
const paymentStatuses = { UNPAID: 'Nezaplaceno' } satisfies Record<ReservationDto['paymentStatus'], string>

const requestedReservationId = computed(() => reservations.value.find(
  (reservation) => String(reservation.id) === props.requestedReservation,
)?.id)

const visibleReservations = computed(() => {
  if (filter.value === 'all') return reservations.value
  if (filter.value === 'cancelled') {
    return reservations.value.filter((reservation) => reservation.cancelledAt)
  }

  const today = getHotelDate()
  return reservations.value.filter((reservation) => {
    if (reservation.cancelledAt) return false
    const hasEnded = reservation.endOfReservation < today
    return filter.value === 'past' ? hasEnded : !hasEnded
  })
})

watch(requestedReservationId, async (id) => {
  if (id === undefined) return

  filter.value = 'all'
  await nextTick()
  if (id === requestedReservationId.value) {
    document.getElementById(`profile-reservation-${id}`)?.focus()
  }
})

function updateReservation(reservation: ReservationDto) {
  reservations.value = reservations.value.map((current) => current.id === reservation.id ? reservation : current)
}

async function updateCancelledReservation(reservation: ReservationDto) {
  updateReservation(reservation)
  cancelledReservationId.value = reservation.id
  await nextTick()
  filterSelect.value?.focus()
}

async function loadReservations() {
  try {
    reservations.value = await loadUserReservations()
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadReservations)
</script>

<template>
  <section aria-labelledby="profile-reservations-title">
    <h3 id="profile-reservations-title" class="profile-section-title">Moje rezervace</h3>

    <div v-if="reservations.length > 0" class="auth-field auth-field--fixed reservation-filter">
      <label for="profile-reservation-filter">Zobrazit rezervace</label>
      <select id="profile-reservation-filter" ref="filterSelect" v-model="filter">
        <option value="all">Všechny</option>
        <option value="current">Aktuální a budoucí</option>
        <option value="past">Minulé</option>
        <option value="cancelled">Stornované</option>
      </select>
    </div>

    <p v-if="cancelledReservationId !== null" class="auth-success" role="status">
      Rezervace č. {{ cancelledReservationId }} byla stornována.
    </p>

    <p v-if="loading" class="auth-message" role="status">Načítání rezervací…</p>
    <p v-else-if="loadFailed" class="auth-error" role="alert">
      Rezervace se nepodařilo načíst. Zkuste obnovit stránku.
    </p>
    <p v-else-if="reservations.length === 0" class="auth-message">Zatím nemáte žádné rezervace.</p>
    <p v-else-if="visibleReservations.length === 0" class="auth-message" role="status">
      Tomuto filtru neodpovídá žádná rezervace.
    </p>

    <ul v-else class="reservation-list">
      <li v-for="reservation in visibleReservations" :key="reservation.id" class="reservation-card">
        <h4
          :id="`profile-reservation-${reservation.id}`"
          :tabindex="reservation.id === requestedReservationId ? -1 : undefined"
        >
          Rezervace č. {{ reservation.id }}
        </h4>
        <p v-if="reservation.cancelledAt" class="reservation-status">
          Stornováno
          <time :datetime="reservation.cancelledAt">
            {{ stayDate.format(new Date(reservation.cancelledAt.slice(0, 10))) }}
          </time>
        </p>
        <p v-if="reservation.roomType" class="reservation-room">
          {{ roomTypeLabels[reservation.roomType] }}
        </p>
        <dl class="reservation-details">
          <div>
            <dt class="profile-label">Příjezd</dt>
            <dd>
              <time :datetime="reservation.startOfReservation">
                {{ stayDate.format(new Date(reservation.startOfReservation)) }}
              </time>
            </dd>
          </div>
          <div>
            <dt class="profile-label">Odjezd</dt>
            <dd>
              <time :datetime="reservation.endOfReservation">
                {{ stayDate.format(new Date(reservation.endOfReservation)) }}
              </time>
            </dd>
          </div>
          <div>
            <dt class="profile-label">Počet hostů</dt>
            <dd>{{ reservation.members }}</dd>
          </div>
          <div>
            <dt class="profile-label">Celková cena</dt>
            <dd>{{ price.format(reservation.totalPrice) }}</dd>
          </div>
          <div>
            <dt class="profile-label">Stav platby</dt>
            <dd>{{ paymentStatuses[reservation.paymentStatus] }}</dd>
          </div>
        </dl>
        <ReservationDetails
          :reservation="reservation"
          :open="reservation.id === requestedReservationId"
          @updated="updateReservation"
        />
        <ReservationCancellation
          v-if="reservation.cancellable && !reservation.cancelledAt"
          :reservation-id="reservation.id"
          @cancelled="updateCancelledReservation"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.reservation-filter {
  max-width: 20rem;
}

.reservation-list {
  display: grid;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.reservation-card {
  padding: 1.25rem;
  border: 1px solid #c4c1b8;
}

.reservation-card h4 {
  margin: 0;
  scroll-margin-top: 6rem;
  font-family: 'Iowan Old Style', Baskerville, serif;
  font-size: 1.4rem;
  font-weight: 400;
}

.reservation-room {
  margin: 0.25rem 0 0;
  color: #5e625b;
}

.reservation-status {
  margin: 0.25rem 0 0;
  color: #5e625b;
  font-weight: 650;
}

.reservation-details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
  gap: 0.75rem 1rem;
  margin: 1rem 0 0;
}

.reservation-details dd {
  margin: 0.2rem 0 0;
  font-weight: 650;
}
</style>
