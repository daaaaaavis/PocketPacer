import { computed, ref } from 'vue'
import { activeData } from './source'
import { DEMO_CITY, loadSavedLocation, locationFromActivities, saveLocation, type SavedLocation, type WeatherLocation } from './weather'

/**
 * The weather location, shared by the Options menu (where it is chosen) and the Today page (which
 * fetches the forecast for it). A city the user picked (saved in this browser) wins over the latest
 * activity's location and the demo default.
 */
const saved = ref<SavedLocation | null>(loadSavedLocation())
const fromActivities = computed(() => locationFromActivities(activeData.value.activities))

export const weatherLocation = computed<WeatherLocation>(() => saved.value ?? fromActivities.value ?? DEMO_CITY)

export const weatherLocationSource = computed(() =>
  saved.value ? 'Your saved city' : fromActivities.value ? 'From your latest activity' : 'Demo default',
)

export function selectWeatherLocation(location: SavedLocation) {
  saved.value = location
  saveLocation(location)
}

/** True while an AI request runs: the city can't change mid-request (the answer is saved per forecast). */
export const aiBusy = ref(false)
