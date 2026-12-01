<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { createReservation } from '../services/createReservationService'
import { useAuthStore } from '../stores/authStores'
import AuthShell from './AuthShell.vue'
import { RoomType } from './enums/RoomType'

const roomTypes = {
  [RoomType.SINGLE_BED]: 'Jednolůžkový pokoj',
  [RoomType.DOUBLE_BED]: 'Dvoulůžkový pokoj',
  [RoomType.FAMILY]: 'Rodinný pokoj',
  [RoomType.APARTMA]: 'Apartmá',
}
const hotelDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' })
const authStore = useAuthStore()
const roomType = ref<RoomType | ''>('')
const startOfReservation = ref('')
const endOfReservation = ref('')
const members = ref<number | ''>(1)
const earlyCheckIn = ref(false)
const lateCheckOut = ref(false)
const earliestArrival = ref(hotelDate.format(new Date()))
const earliestDeparture = computed(() => {
  const date = new Date(startOfReservation.value || earliestArrival.value)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
})

const errorMessage = ref('')
const isSubmitting = ref(false)
const reservationId = ref<number | null>(null)
const confirmation = ref<HTMLElement | null>(null)
const roomSelect = ref<HTMLSelectElement | null>(null)

async function reserveRoom() {
  if (isSubmitting.value || authStore.isAuthenticated !== true) return

  errorMessage.value = ''
  earliestArrival.value = hotelDate.format(new Date())

  if (!roomType.value) {
    errorMessage.value = 'Vyberte typ pokoje.'
    return
  }

  if (!startOfReservation.value || !endOfReservation.value) {
    errorMessage.value = 'Vyberte datum příjezdu a odjezdu.'
    return
  }

  if (startOfReservation.value < earliestArrival.value) {
    errorMessage.value = 'Datum příjezdu nesmí být v minulosti.'
    return
  }

  if (startOfReservation.value >= endOfReservation.value) {
    errorMessage.value = 'Datum odjezdu musí být později než datum příjezdu.'
    return
  }

  if (members.value === '' || !Number.isInteger(members.value) || members.value < 1) {
    errorMessage.value = 'Zadejte celý počet hostů, alespoň 1.'
    return
  }

  isSubmitting.value = true

  try {
    const reservation = await createReservation({
      roomType: roomType.value,
      startOfReservation: startOfReservation.value,
      endOfReservation: endOfReservation.value,
      members: members.value,
      earlyCheckIn: earlyCheckIn.value,
      lateCheckOut: lateCheckOut.value,
    })
    reservationId.value = reservation.id
    await nextTick()
    confirmation.value?.focus()
  } catch (error) {
    errorMessage.value = error instanceof Error && error.message !== 'Internal server error'
      ? error.message
      : 'Rezervaci se nepodařilo vytvořit. Zkuste to prosím znovu.'
  } finally {
    isSubmitting.value = false
  }
}

async function startNewReservation() {
  roomType.value = ''
  startOfReservation.value = ''
  endOfReservation.value = ''
  members.value = 1
  earlyCheckIn.value = false
  lateCheckOut.value = false
  reservationId.value = null
  await nextTick()
  roomSelect.value?.focus()
}
</script>

<template>
  <AuthShell
    class="reservation-page"
    title="Rezervace pobytu"
    image="/images/Dvouluzkovy/Dvouluzkovy.jpg"
    visual-title=""
    visual-text=""
    wide
  >
    <div v-if="reservationId !== null">
      <p ref="confirmation" class="auth-success" tabindex="-1">
        Rezervace č. {{ reservationId }} byla úspěšně vytvořena.
      </p>
      <button class="auth-submit" type="button" @click="startNewReservation">
        Vytvořit další rezervaci
      </button>
    </div>

    <form v-else class="auth-form" :aria-busy="isSubmitting" @submit.prevent="reserveRoom">
      <p v-if="authStore.isAuthenticated === false" class="auth-message">
        Pro vytvoření rezervace se přihlaste ke svému účtu.
      </p>

      <fieldset
        class="auth-form auth-form--grid reservation-fields"
        aria-label="Údaje o pobytu"
        :disabled="authStore.isAuthenticated !== true || isSubmitting"
      >
        <div class="auth-field auth-field--fixed">
          <label for="reservation-room">Typ pokoje</label>
          <select id="reservation-room" ref="roomSelect" v-model="roomType" required>
            <option value="" disabled>Vyberte pokoj</option>
            <option v-for="(label, type) in roomTypes" :key="type" :value="type">
              {{ label }}
            </option>
          </select>
        </div>

        <div class="auth-field auth-field--fixed">
          <label for="reservation-guests">Počet hostů</label>
          <input
            id="reservation-guests"
            v-model.number="members"
            type="number"
            min="1"
            step="1"
            required
          />
        </div>

        <div class="auth-field auth-field--fixed">
          <label for="reservation-arrival">Příjezd</label>
          <input
            id="reservation-arrival"
            v-model="startOfReservation"
            type="date"
            :min="earliestArrival"
            required
          />
        </div>

        <div class="auth-field auth-field--fixed">
          <label for="reservation-departure">Odjezd</label>
          <input
            id="reservation-departure"
            v-model="endOfReservation"
            type="date"
            :min="earliestDeparture"
            required
          />
        </div>

        <fieldset class="reservation-extras auth-form-wide">
          <legend>Doplňkové služby</legend>
          <div class="reservation-extra-options">
            <label class="remember-option">
              <input v-model="earlyCheckIn" type="checkbox" />
              <span>Dřívější příjezd od 10.00</span>
            </label>
            <label class="remember-option">
              <input v-model="lateCheckOut" type="checkbox" />
              <span>Pozdější odjezd do 15.00</span>
            </label>
          </div>
        </fieldset>
      </fieldset>

      <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>

      <RouterLink
        v-if="authStore.isAuthenticated === false"
        class="auth-submit reservation-login"
        :to="{ path: '/login', query: { next: '/reservation' } }"
      >
        Přihlásit se a pokračovat
      </RouterLink>
      <button
        v-else
        class="auth-submit"
        type="submit"
        :disabled="authStore.isAuthenticated === null || isSubmitting"
      >
        <template v-if="authStore.isAuthenticated === null">Ověřujeme přihlášení…</template>
        <template v-else-if="isSubmitting">Vytváříme rezervaci…</template>
        <template v-else>Vytvořit rezervaci</template>
      </button>
    </form>
  </AuthShell>
</template>

<style scoped>
.reservation-page :deep(.auth-panel) {
  padding-top: clamp(2rem, 5vw, 4.5rem);
}

.reservation-page :deep(.auth-back) {
  margin-bottom: 2.5rem;
}

.reservation-page :deep(.auth-copyright) {
  margin-block: 2.5rem 0;
}

.reservation-page :deep(.auth-title) {
  font-size: clamp(3rem, 5vw, 5.25rem);
}

.reservation-fields,
.reservation-extras {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.reservation-fields:disabled .auth-field,
.reservation-fields:disabled .reservation-extras {
  opacity: 0.72;
}

.reservation-extras {
  margin-bottom: 1.75rem;
}

.reservation-extras legend {
  margin-bottom: 0.75rem;
  padding: 0;
  color: #6e726b;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.reservation-extra-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
}

.reservation-login {
  display: grid;
  place-items: center;
  text-align: center;
  text-decoration: none;
}

@media (max-width: 760px) {
  .reservation-page :deep(.auth-visual) {
    min-height: 12rem;
  }
}
</style>
