<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ArrowLeft, Star, UserRound } from 'lucide-vue-next'
import ChangePasswordForm from '@/components/ChangePasswordForm.vue'
import EditProfileForm from '@/components/EditProfileForm.vue'
import useAuth from '@/composables/useAuth'
import { getMyAccumulatedPoints } from '@/service/OrdersService'

definePage({ meta: { roles: ['Cliente'] } })

const { state, loadUser } = useAuth()

const loadingProfile = ref(false)
const accumulatedPoints = ref<number | null>(null)
const loadingPoints = ref(false)
const pointsError = ref('')

onMounted(async () => {
  loadingProfile.value = true
  try {
    await Promise.all([loadUser(), loadAccumulatedPoints()])
  } finally {
    loadingProfile.value = false
  }
})

const loadAccumulatedPoints = async () => {
  loadingPoints.value = true
  pointsError.value = ''
  try {
    accumulatedPoints.value = await getMyAccumulatedPoints()
  } catch (error) {
    console.error('No se pudieron cargar los puntos acumulados:', error)
    pointsError.value = 'No se pudieron cargar los puntos de tus pedidos.'
  } finally {
    loadingPoints.value = false
  }
}
</script>

<template>
  <main class="min-h-screen bg-neutral-100 px-4 py-8 text-secondary-800 sm:py-12">
    <div class="mx-auto max-w-3xl">
      <RouterLink to="/" class="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-800">
        <ArrowLeft :size="17" /> Volver al menú
      </RouterLink>
      <div class="mb-7 flex items-center gap-3">
        <span class="flex h-12 w-12 items-center justify-center rounded-full bg-primary-100 text-primary-700"><UserRound :size="24" /></span>
        <div>
          <p class="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Cuenta</p>
          <h1 class="text-3xl font-bold tracking-tight text-secondary-900">Mi cuenta</h1>
        </div>
      </div>

      <section v-if="state.status === 'authenticated'" class="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-primary-200 bg-primary-50 p-5 sm:p-6">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700">
          <Star :size="23" />
        </span>
        <div class="min-w-36">
          <p class="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Puntos acumulados</p>
          <p class="mt-1 text-2xl font-bold text-secondary-900">
            {{ loadingPoints ? 'Cargando...' : accumulatedPoints?.toLocaleString('es-MX') ?? '—' }}
          </p>
          <p v-if="pointsError" class="mt-1 text-xs text-red-700" role="alert">{{ pointsError }}</p>
        </div>
        <div class="ml-auto border-l border-primary-200 pl-4">
          <p class="text-xs font-bold uppercase tracking-[0.16em] text-secondary-600">Puntos disponibles</p>
          <p class="mt-1 text-xl font-bold text-secondary-900">{{ state.user.points.toLocaleString('es-MX') }}</p>
        </div>
      </section>

      <div v-if="loadingProfile" class="rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center text-sm text-secondary-500">
        Cargando tus datos...
      </div>

      <div v-else class="space-y-6">
        <EditProfileForm />

        <ChangePasswordForm />
      </div>
    </div>
  </main>
</template>
