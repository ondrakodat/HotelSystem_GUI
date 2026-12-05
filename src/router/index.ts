import { createRouter, createWebHistory } from 'vue-router'
import LoginForm from '../components/LoginForm.vue'
import RegisterForm from '../components/RegisterForm.vue'
import ResetPasswordRequest from '../components/ResetPasswordRequest.vue'
import ResetPasswordConfirm from '../components/ResetPasswordConfirm.vue'
import profile from '../components/UserProfile.vue'
import HomePage from '../components/HomePage.vue'
import ReservationForm from '../components/ReservationForm.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition

    if (to.name === 'reservation' || from.name === 'reservation' || to.path === '/profile') {
      return to.hash ? { el: to.hash } : { top: 0 }
    }
  },
  routes: [
    {
      path: '/profile',
      component: profile
    },
    {
      path: '/login',
      component: LoginForm
    },
    {
      path: '/register',
      component: RegisterForm
    },
    {
      path: '/reservation',
      name: 'reservation',
      component: ReservationForm
    },
    {
      path : '/resetPassword',
      component : ResetPasswordRequest
    },
    {
      path: '/resetPasswordConfirm',
      component : ResetPasswordConfirm
    },
    {
      path : '/',
      component : HomePage
    }

  ],
})

export default router
