<script setup lang="ts">
import { computed, nextTick, reactive, ref, toRefs, watch } from 'vue'
import { useRoute } from 'vue-router'
import { createReservation } from '../services/createReservationService'
import {
  clearReservationDraft,
  emptyReservationDraft,
  loadReservationDraft,
  saveReservationDraft,
} from '../services/reservationDraftService'
import { useAuthStore } from '../stores/authStores'
import { getHotelDate } from '../utils/hotelDate'
import AuthShell from './AuthShell.vue'
import { RESERVATION_NOTE_MAX_LENGTH } from './dtos/CreateReservationDto'
import { isRoomType, roomTypeLabels } from './enums/RoomType'

const authStore = useAuthStore()
const route = useRoute()
const draft = reactive(loadReservationDraft())
const { roomType, startOfReservation, endOfReservation, members, earlyCheckIn, lateCheckOut, note, mealPackage } = toRefs(draft)
const earliestArrival = ref(getHotelDate())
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

watch(draft, (value) => {
  if (reservationId.value === null) saveReservationDraft(value)
})

watch(() => route.query.roomType, (value) => {
  if (isRoomType(value)) roomType.value = value
}, { immediate: true })

async function reserveRoom() {
  if (isSubmitting.value || authStore.isAuthenticated !== true) return

  errorMessage.value = ''
  earliestArrival.value = getHotelDate()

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
      note: note.value.trim() || undefined,
      mealPackage: mealPackage.value,
    })
    reservationId.value = reservation.id
    clearReservationDraft()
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
  Object.assign(draft, emptyReservationDraft())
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
      <div class="reservation-confirmation-actions">
        <RouterLink
          class="auth-submit reservation-link"
          :to="{ path: '/profile', query: { reservation: reservationId } }"
        >
          Zobrazit rezervaci
        </RouterLink>
        <button class="auth-submit reservation-new" type="button" @click="startNewReservation">
          Vytvořit další rezervaci
        </button>
      </div>
    </div>

    <form v-else class="auth-form" :aria-busy="isSubmitting" @submit.prevent="reserveRoom">
      <p v-if="authStore.isAuthenticated === false" class="auth-message">
        Vyplňte údaje o pobytu. Po přihlášení můžete pokračovat v rozpracované rezervaci.
      </p>

      <fieldset
        class="auth-form auth-form--grid reservation-fields"
        aria-label="Údaje o pobytu"
        :disabled="isSubmitting"
      >
        <div class="auth-field auth-field--fixed">
          <label for="reservation-room">Typ pokoje</label>
          <select id="reservation-room" ref="roomSelect" v-model="roomType" required>
            <option value="" disabled>Vyberte pokoj</option>
            <option v-for="(label, type) in roomTypeLabels" :key="type" :value="type">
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
            <label class="remember-option">
              <input id="reservation-meal-package" v-model="mealPackage" type="checkbox" />
              <span>All inclusive (snídaně a večeře)</span>
            </label>
          </div>
        </fieldset>

        <div class="auth-field auth-field--fixed auth-form-wide reservation-note">
          <label for="reservation-note">Poznámka k rezervaci (nepovinná)</label>
          <textarea
            id="reservation-note"
            v-model="note"
            rows="3"
            :maxlength="RESERVATION_NOTE_MAX_LENGTH"
            aria-describedby="reservation-note-length"
          ></textarea>
          <p id="reservation-note-length" class="reservation-note-length">
            {{ note.length }} / {{ RESERVATION_NOTE_MAX_LENGTH }} znaků
          </p>
        </div>
      </fieldset>

      <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>

      <RouterLink
        v-if="authStore.isAuthenticated === false"
        class="auth-submit reservation-link"
        :to="{ path: '/login', query: { next: '/reservation', roomType: roomType || undefined } }"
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

.reservation-note textarea {
  display: block;
  width: 100%;
  margin-top: 0.5rem;
  padding: 0.75rem;
  border: 1px solid #aaa9a1;
  border-radius: 0;
  color: var(--auth-ink);
  background: transparent;
  font: inherit;
  resize: vertical;
}

.reservation-note textarea:focus {
  outline: 1px solid var(--auth-coral);
  border-color: var(--auth-coral);
}

.reservation-note-length {
  margin: 0.4rem 0 0;
  color: #6e726b;
  font-size: 0.76rem;
  text-align: end;
}

.reservation-link {
  display: grid;
  place-items: center;
  text-align: center;
  text-decoration: none;
}

.reservation-confirmation-actions {
  display: grid;
  gap: 0.75rem;
}

.reservation-new {
  color: var(--auth-ink);
  background: transparent;
}

@media (max-width: 760px) {
  .reservation-page :deep(.auth-visual) {
    min-height: 12rem;
  }
}
</style>
