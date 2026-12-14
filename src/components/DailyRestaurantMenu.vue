<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  getMenuImageUrl,
  loadDailyRestaurantMenu,
  type DailyRestaurantMenu,
  type MenuCourse,
  type RestaurantType,
} from '../services/restaurantMenuService'
import { getHotelDate } from '../utils/hotelDate'

const props = defineProps<{
  restaurants: { type: RestaurantType; name: string }[]
}>()
const restaurantIndex = defineModel<number>({ required: true })
const restaurant = computed(() => props.restaurants[restaurantIndex.value]!)
const selectedDate = ref(getHotelDate())
const menu = ref<DailyRestaurantMenu | null>(null)
const failed = ref(false)
const retry = ref(0)
const minDate = '0001-01-01'
const maxDate = '9999-12-31'
const minDateTime = Date.parse(minDate)
const maxDateTime = Date.parse(maxDate)

const courseLabels: Record<MenuCourse, string> = {
  STARTER: 'Předkrm',
  SOUP: 'Polévka',
  MAIN: 'Hlavní chod',
  DESSERT: 'Dezert',
}
const shortWeekday = new Intl.DateTimeFormat('cs-CZ', { weekday: 'short', timeZone: 'UTC' })
const longDate = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'full', timeZone: 'UTC' })
const weekRangeFormat = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeZone: 'UTC' })
const price = new Intl.NumberFormat('cs-CZ', {
  style: 'currency',
  currency: 'CZK',
  maximumFractionDigits: 0,
})

const displayedDate = computed(() => longDate.format(new Date(selectedDate.value)))
const weekDays = computed(() => {
  const date = new Date(selectedDate.value)
  const monday = date.getUTCDate() - ((date.getUTCDay() + 6) % 7)
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date)
    day.setUTCDate(monday + index)
    return day
  })
  return days
    .filter((day) => day.getTime() >= minDateTime && day.getTime() <= maxDateTime)
    .map((day) => {
      return {
        date: day.toISOString().slice(0, 10),
        label: shortWeekday.format(day),
        day: day.getUTCDate(),
        accessibleLabel: longDate.format(day),
      }
    })
})

const weekRange = computed(() => {
  const days = weekDays.value
  const firstDay = days[0]
  const lastDay = days[days.length - 1]
  if (!firstDay || !lastDay) return ''

  const start = weekRangeFormat.format(new Date(firstDay.date))
  const end = weekRangeFormat.format(new Date(lastDay.date))
  return `${start} – ${end}`
})

function shiftWeek(weeks: -1 | 1) {
  const date = new Date(selectedDate.value)
  const shifted = date.setUTCDate(date.getUTCDate() + weeks * 7)
  const boundedDate = new Date(Math.min(maxDateTime, Math.max(minDateTime, shifted)))
  selectedDate.value = boundedDate.toISOString().slice(0, 10)
}

function chooseDate(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value && input.validity.valid) {
    selectedDate.value = input.value
  } else {
    input.value = selectedDate.value
  }
}

watch(
  [() => restaurant.value.type, selectedDate, retry],
  async ([type, date], _, onCleanup) => {
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    menu.value = null
    failed.value = false

    try {
      const dailyMenu = await loadDailyRestaurantMenu(type, date, controller.signal)
      if (!controller.signal.aborted) menu.value = dailyMenu
    } catch {
      if (!controller.signal.aborted) failed.value = true
    }
  },
  { immediate: true },
)
</script>

<template>
  <section class="restaurant-menu" aria-labelledby="daily-menu-title">
    <div class="menu-heading">
      <h3 id="daily-menu-title">Denní menu</h3>
      <div class="restaurant-options" role="group" aria-label="Restaurace pro denní menu">
        <button
          v-for="(option, index) in restaurants"
          :key="option.type"
          type="button"
          :aria-pressed="restaurantIndex === index"
          @click="restaurantIndex = index"
        >
          {{ option.name }}
        </button>
      </div>
    </div>

    <div class="menu-calendar">
      <div class="menu-week">
        <div class="week-navigation" role="group" aria-label="Přepínání týdnů">
          <button type="button" :disabled="weekDays[0]?.date === minDate" @click="shiftWeek(-1)">
            Předchozí týden
          </button>
          <button type="button" @click="selectedDate = getHotelDate()">Dnes</button>
          <button
            type="button"
            :disabled="weekDays[weekDays.length - 1]?.date === maxDate"
            @click="shiftWeek(1)"
          >
            Další týden
          </button>
        </div>
        <p class="week-range">{{ weekRange }}</p>
        <div class="week-days" role="group" aria-label="Dny v týdnu">
          <button
            v-for="day in weekDays"
            :key="day.date"
            type="button"
            :aria-pressed="selectedDate === day.date"
            :aria-label="day.accessibleLabel"
            @click="selectedDate = day.date"
          >
            <span>{{ day.label }}</span>
            <strong>{{ day.day }}.</strong>
          </button>
        </div>
      </div>
      <label class="date-picker">
        Vybrat datum
        <input
          type="date"
          :min="minDate"
          :max="maxDate"
          :value="selectedDate"
          @change="chooseDate"
        />
      </label>
    </div>

    <div class="menu-caption">
      <p class="menu-date" aria-live="polite">
        {{ restaurant.name }} <span aria-hidden="true">·</span>
        <time :datetime="selectedDate">{{ displayedDate }}</time>
      </p>
      <p v-if="menu?.sample" class="menu-note">Ukázková nabídka a ceny · ilustrační fotografie</p>
    </div>

    <div v-if="failed" class="menu-status">
      <p role="status">Denní menu se nepodařilo načíst.</p>
      <button type="button" class="retry-button" @click="retry++">Zkusit znovu</button>
    </div>
    <p v-else-if="!menu" class="menu-status" role="status">Načítáme denní menu…</p>
    <p v-else-if="!menu.dishes.length" class="menu-status" role="status">
      Na tento den zatím není zveřejněné menu.
    </p>
    <ul v-else class="dish-list">
      <li v-for="(dish, index) in menu.dishes" :key="index" class="dish">
        <img :src="getMenuImageUrl(dish.imageId)" alt="" loading="lazy" decoding="async" />
        <div class="dish-copy">
          <p class="dish-course">{{ courseLabels[dish.course] }}</p>
          <div class="dish-heading">
            <h4>{{ dish.name }}</h4>
            <p class="dish-price">{{ price.format(dish.priceCzk) }}</p>
          </div>
          <p class="dish-description">{{ dish.description }}</p>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.restaurant-menu {
  margin-top: clamp(3rem, 7vw, 6.5rem);
  padding-top: clamp(1.75rem, 4vw, 3.25rem);
  border-top: 1px solid #c9c4b8;
  scroll-margin-top: 1rem;
}

.menu-heading,
.menu-calendar,
.menu-caption {
  display: flex;
  justify-content: space-between;
  align-items: end;
  flex-wrap: wrap;
  gap: 1rem 2rem;
}

.menu-heading h3 {
  margin: 0;
  font-family: 'Iowan Old Style', Baskerville, 'Times New Roman', serif;
  font-size: clamp(2.85rem, 5.2vw, 5.25rem);
  font-weight: 400;
  letter-spacing: -0.05em;
  line-height: 1;
}

.restaurant-options {
  display: flex;
  padding: 0.2rem;
  border: 1px solid #c9c4b8;
  background: #eae5da;
}

.restaurant-options button,
.week-navigation button,
.week-days button,
.date-picker input,
.retry-button {
  min-height: 2.75rem;
  color: inherit;
  font: inherit;
}

.restaurant-options button,
.week-navigation button,
.week-days button,
.retry-button {
  cursor: pointer;
}

.restaurant-options button {
  padding: 0.45rem 1.1rem;
  border: 0;
  background: transparent;
  font-weight: 650;
}

.restaurant-options button[aria-pressed='true'],
.week-days button[aria-pressed='true'] {
  border-color: #293128;
  color: #fff;
  background: #293128;
}

.restaurant-options button[aria-pressed='false']:hover,
.week-navigation button:enabled:hover,
.week-days button[aria-pressed='false']:hover,
.retry-button:hover {
  background: #e7e2d7;
}

.restaurant-menu :is(button, input):focus-visible {
  outline: 2px solid #98442f;
  outline-offset: 3px;
}

.menu-calendar {
  margin-top: 1.65rem;
}

.menu-week {
  display: grid;
  flex: 1 1 26rem;
  min-width: 0;
  gap: 0.65rem;
}

.week-navigation {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.week-navigation button:disabled {
  color: #77786e;
  cursor: default;
}

.week-range {
  margin: 0;
  color: #565950;
  font-size: 0.85rem;
  font-weight: 650;
}

.week-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: clamp(0.2rem, 0.7vw, 0.65rem);
}

.week-days button {
  display: grid;
  justify-items: center;
  padding: 0.65rem 0.15rem;
  border: 1px solid #c9c4b8;
  background: #f9f6ef;
}

.week-days span {
  font-size: 0.73rem;
  font-weight: 650;
  text-transform: uppercase;
}

.week-days strong {
  font-family: 'Iowan Old Style', Baskerville, 'Times New Roman', serif;
  font-size: clamp(1.2rem, 2.1vw, 1.65rem);
  font-weight: 400;
}

.date-picker {
  display: grid;
  gap: 0.35rem;
  color: #565950;
  font-size: 0.8rem;
  font-weight: 650;
}

.date-picker input {
  padding: 0.4rem 0.65rem;
  border: 1px solid #c9c4b8;
  border-radius: 0;
  color: var(--ink);
  background: #f9f6ef;
  font-size: 0.95rem;
}

.menu-caption {
  align-items: baseline;
  margin: 1.5rem 0 1rem;
  gap: 0.35rem 1rem;
}

.menu-caption p,
.dish-copy p {
  margin: 0;
}

.menu-date {
  font-weight: 700;
}

.menu-date span {
  margin-inline: 0.25rem;
}

.menu-note {
  color: #565950;
  font-size: 0.82rem;
}

.dish-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: clamp(1rem, 2vw, 1.75rem);
  margin: 0;
  padding: 0;
  list-style: none;
}

.dish {
  min-width: 0;
  border: 1px solid #ded8cb;
  background: #f9f6ef;
}

.dish img {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  background: #e7e2d7;
}

.dish-copy {
  display: grid;
  gap: 0.65rem;
  padding: clamp(1rem, 2.5vw, 1.6rem);
}

.dish-course {
  color: #8d3e2a;
  font-size: 0.72rem;
  font-weight: 750;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.dish-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.35rem 0.7rem;
}

.dish-heading h4 {
  flex: 1 1 9rem;
  margin: 0;
  font-family: 'Iowan Old Style', Baskerville, 'Times New Roman', serif;
  font-size: clamp(1.45rem, 2.1vw, 2rem);
  font-weight: 400;
  letter-spacing: -0.025em;
  line-height: 1.08;
}

.dish-price {
  font-size: 0.88rem;
  font-weight: 700;
  white-space: nowrap;
}

.dish-description {
  color: #565950;
  font-size: 0.95rem;
  line-height: 1.55;
}

.menu-status {
  margin: 0;
  padding: 1.5rem;
  border: 1px solid #ded8cb;
  background: #f9f6ef;
}

.menu-status p {
  margin: 0 0 0.75rem;
}

.retry-button,
.week-navigation button {
  border: 1px solid #c9c4b8;
  padding: 0.45rem 0.8rem;
  background: transparent;
}
</style>
