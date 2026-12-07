<script setup lang="ts">
import { ref, watch } from 'vue'
import { Save } from 'lucide-vue-next'
import useAuth from '@/composables/useAuth'
import { mensajeDeError } from '@/utils/apiError'

withDefaults(
  defineProps<{
    card?: boolean
    showHeader?: boolean
  }>(),
  {
    card: true,
    showHeader: true,
  },
)

const emit = defineEmits<{
  success: []
}>()

const { state, updateProfile } = useAuth()

const firstName = ref('')
const fatherLastName = ref('')
const motherLastName = ref('')
const email = ref('')
const savingProfile = ref(false)
const profileMessage = ref('')
const profileError = ref('')

const syncProfile = () => {
  if (state.value.status !== 'authenticated') return
  firstName.value = state.value.user.firstName
  fatherLastName.value = state.value.user.fatherLastName
  motherLastName.value = state.value.user.motherLastName ?? ''
  email.value = state.value.user.email
}

watch(state, syncProfile, { immediate: true })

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
    emit('success')
  } catch (error) {
    console.error('No se pudo actualizar el perfil:', error)
    profileError.value = mensajeDeError(error, 'No se pudieron actualizar tus datos.')
  } finally {
    savingProfile.value = false
  }
}
</script>

<template>
  <form
    class="space-y-5"
    :class="card ? 'rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-7' : ''"
    @submit.prevent="saveProfile"
  >
    <div v-if="showHeader">
      <h2 class="text-lg font-bold text-secondary-900">Datos personales</h2>
      <p class="mt-1 text-sm text-secondary-500">Actualiza el nombre asociado a tu cuenta.</p>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <label class="space-y-2 text-sm font-semibold">
        Nombre
        <input
          v-model="firstName"
          class="field-control field-control-ok h-11 px-3"
          autocomplete="given-name"
          required
        />
      </label>
      <label class="space-y-2 text-sm font-semibold">
        Apellido paterno
        <input
          v-model="fatherLastName"
          class="field-control field-control-ok h-11 px-3"
          autocomplete="family-name"
          required
        />
      </label>
      <label class="space-y-2 text-sm font-semibold">
        Apellido materno
        <input
          v-model="motherLastName"
          class="field-control field-control-ok h-11 px-3"
          autocomplete="additional-name"
        />
      </label>
      <label class="space-y-2 text-sm font-semibold">
        Correo de inicio de sesión
        <input
          :value="email"
          type="email"
          class="field-control h-11 cursor-not-allowed border-neutral-200 bg-neutral-100 px-3 text-secondary-500"
          disabled
        />
        <span class="block text-xs font-normal text-secondary-500">No se permite modificar el correo electrónico.</span>
      </label>
    </div>

    <p
      v-if="profileMessage"
      class="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
      role="status"
    >
      {{ profileMessage }}
    </p>
    <p
      v-if="profileError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ profileError }}
    </p>

    <button
      type="submit"
      :disabled="savingProfile"
      class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-60"
    >
      <Save :size="17" /> {{ savingProfile ? 'Guardando...' : 'Guardar cambios' }}
    </button>
  </form>
</template>
