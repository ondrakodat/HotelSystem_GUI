<script setup lang="ts">
import { computed } from 'vue'
import ReservationMealPackage from './ReservationMealPackage.vue'
import ReservationServiceBookings from './ReservationServiceBookings.vue'
import type { ReservationDto } from './dtos/ReservationDto'

const props = defineProps<{ reservation: ReservationDto; open?: boolean }>()
const emit = defineEmits<{ updated: [reservation: ReservationDto] }>()
const nights = computed(() => {
  const arrival = Date.parse(props.reservation.startOfReservation)
  const departure = Date.parse(props.reservation.endOfReservation)
  return (departure - arrival) / 86_400_000
})
</script>

<template>
  <details class="reservation-detail" :open="open">
    <summary>Detail rezervace</summary>

    <dl class="reservation-times">
      <div>
        <dt class="profile-label">Příjezd od</dt>
        <dd>
          <time :datetime="reservation.checkIn">{{ reservation.checkIn.slice(11, 16) }}</time>
        </dd>
      </div>
      <div>
        <dt class="profile-label">Odjezd do</dt>
        <dd>
          <time :datetime="reservation.plannedCheckOut">
            {{ reservation.plannedCheckOut.slice(11, 16) }}
          </time>
        </dd>
      </div>
      <div>
        <dt class="profile-label">Počet nocí</dt>
        <dd>{{ nights }}</dd>
      </div>
    </dl>

    <p class="reservation-extras-title">Doplňkové služby</p>
    <ul v-if="reservation.earlyCheckIn || reservation.lateCheckOut" class="reservation-extras">
      <li v-if="reservation.earlyCheckIn">Dřívější příjezd</li>
      <li v-if="reservation.lateCheckOut">Pozdější odjezd</li>
    </ul>
    <p v-else class="reservation-extras">Bez doplňkových služeb.</p>

    <ReservationMealPackage
      v-if="reservation.mealPackage || reservation.servicesAvailable"
      :reservation="reservation"
      @updated="emit('updated', $event)"
    />

    <div v-if="reservation.note" class="reservation-note">
      <p class="reservation-extras-title">Poznámka k rezervaci</p>
      <p class="reservation-note-text">{{ reservation.note }}</p>
    </div>

    <ReservationServiceBookings v-if="reservation.servicesAvailable !== undefined" :reservation="reservation" />
  </details>
</template>

<style scoped>
.reservation-detail {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #c4c1b8;
}

summary {
  width: fit-content;
  font-weight: 650;
  cursor: pointer;
}

.reservation-times {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
  gap: 0.75rem 1rem;
  margin: 0.75rem 0;
}

.reservation-times dd {
  margin: 0.2rem 0 0;
}

.reservation-extras-title {
  margin: 0 0 0.25rem;
  font-weight: 650;
}

.reservation-extras {
  margin: 0;
}

ul.reservation-extras {
  padding-inline-start: 1.25rem;
}

.reservation-note {
  margin-top: 1rem;
}

.reservation-note-text {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
