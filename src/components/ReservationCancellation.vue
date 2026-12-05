<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { cancelReservation } from '../services/cancelReservationService'
import type { ReservationDto } from './dtos/ReservationDto'

const props = defineProps<{ reservationId: number }>()
const emit = defineEmits<{ cancelled: [reservation: ReservationDto] }>()
const confirming = ref(false)
const cancelling = ref(false)
const errorMessage = ref('')
const cancelButton = ref<HTMLButtonElement | null>(null)
const keepButton = ref<HTMLButtonElement | null>(null)

async function setConfirmation(open: boolean) {
  confirming.value = open
  errorMessage.value = ''
  await nextTick()
  const button = open ? keepButton.value : cancelButton.value
  button?.focus()
}

async function confirmCancellation() {
  if (cancelling.value) return

  cancelling.value = true
  errorMessage.value = ''
  try {
    emit('cancelled', await cancelReservation(props.reservationId))
  } catch (error) {
    errorMessage.value = error instanceof Error && error.message !== 'Internal server error'
      ? error.message
      : 'Rezervaci se nepodařilo stornovat. Zkuste to prosím znovu.'
  } finally {
    cancelling.value = false
  }
}
</script>

<template>
  <div class="reservation-cancellation" :aria-busy="cancelling">
    <button v-if="!confirming" ref="cancelButton" type="button" @click="setConfirmation(true)">
      Stornovat rezervaci
    </button>

    <template v-else>
      <p>Opravdu chcete pobyt stornovat?</p>
      <div class="reservation-cancel-actions">
        <button ref="keepButton" type="button" :disabled="cancelling" @click="setConfirmation(false)">
          Ponechat rezervaci
        </button>
        <button type="button" :disabled="cancelling" @click="confirmCancellation">
          {{ cancelling ? 'Stornování…' : 'Potvrdit storno' }}
        </button>
      </div>
      <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
    </template>
  </div>
</template>

<style scoped>
.reservation-cancellation {
  margin-top: 1rem;
}

.reservation-cancellation > p {
  margin: 0 0 0.5rem;
}

.reservation-cancel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.reservation-cancellation button {
  padding: 0.5rem 0.75rem;
  border: 1px solid #b9b7ae;
  color: var(--auth-ink);
  background: transparent;
  font: inherit;
  cursor: pointer;
}

.reservation-cancellation button:hover:not(:disabled) {
  background: var(--auth-paper-deep);
}

.reservation-cancellation button:disabled {
  opacity: 0.6;
  cursor: wait;
}
</style>
