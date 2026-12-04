<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { ArrowLeft, KeyRound, Save, Star, UserRound } from 'lucide-vue-next'
import useAuth from '@/composables/useAuth'
import { getMyAccumulatedPoints } from '@/service/OrdersService'
import { mensajeDeError } from '@/utils/apiError'

const { state, loadUser, updateProfile, changePassword } = useAuth()

const firstName = ref('')
const fatherLastName = ref('')
const motherLastName = ref('')
const email = ref('')
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const loadingProfile = ref(false)
const accumulatedPoints = ref<number | null>(null)
const loadingPoints = ref(false)
const pointsError = ref('')
const savingProfile = ref(false)
const changingPassword = ref(false)
const profileMessage = ref('')
const profileError = ref('')
const passwordMessage = ref('')
const passwordError = ref('')

const syncProfile = () => {
  if (state.value.status !== 'authenticated') return
  firstName.value = state.value.user.firstName
  fatherLastName.value = state.value.user.fatherLastName
  motherLastName.value = state.value.user.motherLastName ?? ''
  email.value = state.value.user.email
}

watch(state, syncProfile, { immediate: true })

onMounted(async () => {
  loadingProfile.value = true
  try {
    await Promise.all([loadUser(), loadAccumulatedPoints()])
  } finally {
    loadingProfile.value = false
  }
  syncProfile()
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

const saveProfile = async () => {
  savingProfile.value = true
  profileMessage.value = ''
  profileError.value = ''

  try {
    await updateProfile({
      firstName: firstName.value.trim(),
      fatherLastName: fatherLastName.value.trim(),
      motherLastName: motherLastName.value.trim() || null,
    })
    profileMessage.value = 'Tus datos se actualizaron correctamente.'
  } catch (error) {
    console.error('No se pudo actualizar el perfil:', error)
    profileError.value = mensajeDeError(error, 'No se pudieron actualizar tus datos.')
  } finally {
    savingProfile.value = false
  }
}

const savePassword = async () => {
  passwordMessage.value = ''
  passwordError.value = ''

  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = 'La nueva contraseña y su confirmación no coinciden.'
    return
  }

  changingPassword.value = true
  try {
    await changePassword({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    })
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordMessage.value = 'Tu contraseña se cambió correctamente.'
  } catch (error) {
    console.error('No se pudo cambiar la contraseña:', error)
    passwordError.value = mensajeDeError(error, 'No se pudo cambiar la contraseña.')
  } finally {
    changingPassword.value = false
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
        <form class="space-y-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-7" @submit.prevent="saveProfile">
          <div>
            <h2 class="text-lg font-bold text-secondary-900">Datos personales</h2>
            <p class="mt-1 text-sm text-secondary-500">Actualiza el nombre asociado a tu cuenta.</p>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="space-y-2 text-sm font-semibold">Nombre
              <input v-model="firstName" class="field-control field-control-ok h-11 px-3" autocomplete="given-name" required />
            </label>
            <label class="space-y-2 text-sm font-semibold">Apellido paterno
              <input v-model="fatherLastName" class="field-control field-control-ok h-11 px-3" autocomplete="family-name" required />
            </label>
            <label class="space-y-2 text-sm font-semibold">Apellido materno
              <input v-model="motherLastName" class="field-control field-control-ok h-11 px-3" autocomplete="additional-name" />
            </label>
            <label class="space-y-2 text-sm font-semibold">Correo de inicio de sesión
              <input :value="email" type="email" class="field-control h-11 cursor-not-allowed border-neutral-200 bg-neutral-100 px-3 text-secondary-500" disabled />
              <span class="block text-xs font-normal text-secondary-500">El backend no permite cambiar el correo desde el perfil.</span>
            </label>
          </div>
          <p v-if="profileMessage" class="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" role="status">{{ profileMessage }}</p>
          <p v-if="profileError" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{{ profileError }}</p>
          <button type="submit" :disabled="savingProfile" class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-60">
            <Save :size="17" /> {{ savingProfile ? 'Guardando...' : 'Guardar cambios' }}
          </button>
        </form>

        <form class="space-y-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-7" @submit.prevent="savePassword">
          <div class="flex items-center gap-2">
            <KeyRound :size="19" class="text-primary-700" />
            <h2 class="text-lg font-bold text-secondary-900">Cambiar contraseña</h2>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="space-y-2 text-sm font-semibold sm:col-span-2">Contraseña actual
              <input v-model="currentPassword" type="password" class="field-control field-control-ok h-11 px-3" autocomplete="current-password" required />
            </label>
            <label class="space-y-2 text-sm font-semibold">Nueva contraseña
              <input v-model="newPassword" type="password" class="field-control field-control-ok h-11 px-3" autocomplete="new-password" minlength="8" required />
            </label>
            <label class="space-y-2 text-sm font-semibold">Confirmar nueva contraseña
              <input v-model="confirmPassword" type="password" class="field-control field-control-ok h-11 px-3" autocomplete="new-password" minlength="8" required />
            </label>
          </div>
          <p v-if="passwordMessage" class="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" role="status">{{ passwordMessage }}</p>
          <p v-if="passwordError" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{{ passwordError }}</p>
          <button type="submit" :disabled="changingPassword" class="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 px-5 py-3 text-sm font-bold text-secondary-800 hover:bg-neutral-100 disabled:opacity-60">
            <KeyRound :size="17" /> {{ changingPassword ? 'Actualizando...' : 'Actualizar contraseña' }}
          </button>
        </form>
      </div>
    </div>
  </main>
</template>
