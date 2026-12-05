<script setup lang="ts">
import { ref } from 'vue'
import { addMealPackage } from '../services/addMealPackageService'
import type { ReservationDto } from './dtos/ReservationDto'

const props = defineProps<{ reservation: ReservationDto }>()
const emit = defineEmits<{ updated: [reservation: ReservationDto] }>()
const saving = ref(false)
const errorMessage = ref('')

async function saveMealPackage() {
  if (saving.value) return

  saving.value = true
  errorMessage.value = ''
  try {
    emit('updated', await addMealPackage(props.reservation.id))
  } catch (error) {
    errorMessage.value = error instanceof Error && error.message !== 'Internal server error'
      ? error.message
      : 'Stravovací balíček se nepodařilo přidat.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="reservation-meal-package">
    <p v-if="reservation.mealPackage" role="status">K pobytu je přidán All inclusive (snídaně a večeře).</p>
    <button v-else type="button" :disabled="saving" @click="saveMealPackage">
      {{ saving ? 'Přidávám stravování…' : 'Přidat All inclusive (snídaně a večeře)' }}
    </button>
    <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
  </div>
</template>

<style scoped>
.reservation-meal-package {
  margin-top: 1rem;
}

.reservation-meal-package p {
  margin: 0.5rem 0 0;
}

.reservation-meal-package button {
  padding: 0.5rem 0.75rem;
  border: 1px solid #b9b7ae;
  color: var(--auth-ink);
  background: transparent;
  font: inherit;
  cursor: pointer;
}

.reservation-meal-package button:hover:not(:disabled) {
  background: var(--auth-paper-deep);
}

.reservation-meal-package button:disabled {
  opacity: 0.6;
  cursor: wait;
}
</style>
