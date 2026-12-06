<script setup lang="ts">
import { ref } from 'vue'
import { KeyRound } from 'lucide-vue-next'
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

const { changePassword } = useAuth()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const changingPassword = ref(false)
const passwordMessage = ref('')
const passwordError = ref('')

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
    emit('success')
  } catch (error) {
    console.error('No se pudo cambiar la contraseña:', error)
    passwordError.value = mensajeDeError(error, 'No se pudo cambiar la contraseña.')
  } finally {
    changingPassword.value = false
  }
}
</script>

<template>
  <form
    class="space-y-5"
    :class="card ? 'rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-7' : ''"
    @submit.prevent="savePassword"
  >
    <div v-if="showHeader" class="flex items-center gap-2">
      <KeyRound :size="19" class="text-primary-700" />
      <h2 class="text-lg font-bold text-secondary-900">Cambiar contraseña</h2>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <label class="space-y-2 text-sm font-semibold sm:col-span-2">
        Contraseña actual
        <input
          v-model="currentPassword"
          type="password"
          class="field-control field-control-ok h-11 px-3"
          autocomplete="current-password"
          required
        />
      </label>
      <label class="space-y-2 text-sm font-semibold">
        Nueva contraseña
        <input
          v-model="newPassword"
          type="password"
          class="field-control field-control-ok h-11 px-3"
          autocomplete="new-password"
          minlength="8"
          required
        />
      </label>
      <label class="space-y-2 text-sm font-semibold">
        Confirmar nueva contraseña
        <input
          v-model="confirmPassword"
          type="password"
          class="field-control field-control-ok h-11 px-3"
          autocomplete="new-password"
          minlength="8"
          required
        />
      </label>
    </div>

    <p
      v-if="passwordMessage"
      class="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
      role="status"
    >
      {{ passwordMessage }}
    </p>
    <p
      v-if="passwordError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ passwordError }}
    </p>

    <button
      type="submit"
      :disabled="changingPassword"
      class="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 px-5 py-3 text-sm font-bold text-secondary-800 hover:bg-neutral-100 disabled:opacity-60"
    >
      <KeyRound :size="17" /> {{ changingPassword ? 'Actualizando...' : 'Actualizar contraseña' }}
    </button>
  </form>
</template>
