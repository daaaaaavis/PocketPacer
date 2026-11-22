import { createRouter, createWebHistory } from 'vue-router'
import TodayView from './views/TodayView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'today', component: TodayView },
    // Lazy-loaded so the demo JSON isn't in the main bundle
    { path: '/data', name: 'data', component: () => import('./views/DataView.vue') },
    { path: '/connect', name: 'connect', component: () => import('./views/ConnectView.vue') },
  ],
})
