<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronsUpDown, IdCard, KeyRound, LogOut, UserRound } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import useAuth from '@/composables/useAuth'
import ChangePasswordForm from '@/components/ChangePasswordForm.vue'
import EditProfileForm from '@/components/EditProfileForm.vue'
import EmployeeCodeModal from '@/components/EmployeeCodeModal.vue'
import LogoutConfirmToast from '@/components/LogoutConfirmToast.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

withDefaults(
  defineProps<{
    abierto?: boolean
  }>(),
  {
    abierto: true,
  },
)

const emit = defineEmits<{
  'editar-perfil': []
  'cambiar-contrasena': []
  'codigo-empleado': []
}>()

const router = useRouter()
const { state: auth, logout } = useAuth()

const menuAbierto = ref(false)
const menuRef = ref<HTMLElement | null>(null)
const mostrarEditarPerfil = ref(false)
const mostrarCambioContrasena = ref(false)
const mostrarCodigoEmpleado = ref(false)

/** Datos reales de la sesión (useAuth); sin valores mock. */
const nombreUsuario = computed(() => {
  const user = auth.value.user
  if (!user) return ''
  return [user.firstName, user.fatherLastName, user.motherLastName].filter(Boolean).join(' ')
})

const rolUsuario = computed(() => auth.value.user?.role ?? '')

const emailUsuario = computed(() => auth.value.user?.email ?? '')

const iniciales = computed(() => {
  const partes = nombreUsuario.value.split(' ').filter(Boolean)
  if (partes.length > 0) {
    return `${partes[0]?.[0] ?? ''}${partes[1]?.[0] ?? ''}`.toUpperCase()
  }
  return emailUsuario.value ? (emailUsuario.value[0]?.toUpperCase() ?? '') : ''
})

function alternarMenu() {
  menuAbierto.value = !menuAbierto.value
}

function cerrarMenu() {
  menuAbierto.value = false
}

function manejarClickFuera(event: MouseEvent) {
  if (!menuAbierto.value) return
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    cerrarMenu()
  }
}

function manejarTecla(event: KeyboardEvent) {
  if (event.key === 'Escape' && menuAbierto.value) {
    cerrarMenu()
  }
}

function seleccionarEditarPerfil() {
  cerrarMenu()
  mostrarEditarPerfil.value = true
  emit('editar-perfil')
}

function seleccionarCambiarContrasena() {
  cerrarMenu()
  mostrarCambioContrasena.value = true
  emit('cambiar-contrasena')
}

function seleccionarCodigoEmpleado() {
  cerrarMenu()
  mostrarCodigoEmpleado.value = true
  emit('codigo-empleado')
}

function seleccionarCerrarSesion() {
  cerrarMenu()
  pedirConfirmacionSalida()
}

const confirmandoSalida = ref(false)

/** El botón de salir solo abre el toast; la sesión sigue activa. */
function pedirConfirmacionSalida() {
  confirmandoSalida.value = true
}

/** "Cerrar sesión": cierra de inmediato, sin esperar el conteo. */
async function confirmarSalida() {
  confirmandoSalida.value = false
  await logout()
  router.push('/login')
}

/** "Permanecer" o X: cancela el conteo y sigue operando. */
function permanecer() {
  confirmandoSalida.value = false
}

onMounted(() => {
  document.addEventListener('click', manejarClickFuera)
  document.addEventListener('keydown', manejarTecla)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', manejarClickFuera)
  document.removeEventListener('keydown', manejarTecla)
})
</script>

<template>
  <div ref="menuRef" class="relative w-full">
    <!-- Menú desplegable -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-95 translate-y-1"
      enter-to-class="opacity-100 scale-100 translate-y-0"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100 translate-y-0"
      leave-to-class="opacity-0 scale-95 translate-y-1"
    >
      <div
        v-if="menuAbierto"
        role="menu"
        aria-label="Opciones de usuario"
        class="absolute z-50 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 p-1.5 shadow-lg"
        :class="abierto ? 'bottom-full left-0 right-0 mb-2' : 'bottom-0 left-full ml-2 w-56'"
      >
        <div
          v-if="!abierto"
          class="mb-1 border-b border-neutral-200 px-2.5 py-2 leading-tight"
        >
          <p class="truncate text-label font-bold text-secondary-800">
            {{ nombreUsuario || 'Cargando…' }}
          </p>
          <p v-if="rolUsuario" class="truncate text-caption text-neutral-500">
            {{ rolUsuario }}
          </p>
        </div>

        <button
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-label text-secondary-700 transition-colors hover:bg-neutral-100"
          @click="seleccionarEditarPerfil"
        >
          <UserRound :size="16" class="shrink-0 text-secondary-500" />
          <span>Editar datos</span>
        </button>

        <button
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-label text-secondary-700 transition-colors hover:bg-neutral-100"
          @click="seleccionarCambiarContrasena"
        >
          <KeyRound :size="16" class="shrink-0 text-secondary-500" />
          <span>Cambiar Contraseña</span>
        </button>

        <button
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-label text-secondary-700 transition-colors hover:bg-neutral-100"
          @click="seleccionarCodigoEmpleado"
        >
          <IdCard :size="16" class="shrink-0 text-secondary-500" />
          <span>Código Empleado</span>
        </button>

        <div class="my-1 border-t border-neutral-200" role="separator" />

        <button
          type="button"
          role="menuitem"
          class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-label text-primary-600 transition-colors hover:bg-primary-50"
          @click="seleccionarCerrarSesion"
        >
          <LogOut :size="16" class="shrink-0" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </Transition>

    <!-- Botón disparador -->
    <button
      type="button"
      aria-haspopup="menu"
      :aria-expanded="menuAbierto"
      :aria-label="nombreUsuario ? `Menú de ${nombreUsuario}` : 'Menú de usuario'"
      :title="abierto ? undefined : (nombreUsuario || 'Menú de usuario')"
      class="flex w-full rounded-xl bg-neutral-100 text-left transition-colors hover:bg-neutral-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      :class="abierto ? 'flex-row items-center gap-3 p-3' : 'flex-col items-center justify-center p-2'"
      @click="alternarMenu"
    >
      <span
        class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-label font-bold text-primary-700"
      >
        {{ iniciales }}
        <span
          class="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-neutral-50 bg-tertiary-500"
        />
      </span>
      <span v-if="abierto" class="min-w-0 flex-1 leading-tight">
        <span class="block truncate text-body font-bold text-secondary-800">
          {{ nombreUsuario || 'Cargando…' }}
        </span>
        <span v-if="rolUsuario" class="block truncate text-label text-neutral-500">
          {{ rolUsuario }}
        </span>
        <span v-if="emailUsuario" class="block truncate text-label text-neutral-400">
          {{ emailUsuario }}
        </span>
      </span>
      <ChevronsUpDown
        v-if="abierto"
        :size="16"
        class="shrink-0 text-secondary-500"
      />
    </button>

    <BaseModal
      :open="mostrarEditarPerfil"
      title="Datos personales"
      subtitle="Actualiza el nombre asociado a tu cuenta."
      :icon="UserRound"
      size="md"
      @close="mostrarEditarPerfil = false"
    >
      <EditProfileForm :card="false" :show-header="false" />

      <template #footer="{ close }">
        <button
          type="button"
          class="ml-auto rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200"
          @click="close"
        >
          Cerrar
        </button>
      </template>
    </BaseModal>

    <BaseModal
      :open="mostrarCambioContrasena"
      title="Cambiar contraseña"
      subtitle="Actualiza la contraseña de acceso a tu cuenta."
      :icon="KeyRound"
      size="md"
      @close="mostrarCambioContrasena = false"
    >
      <ChangePasswordForm :card="false" :show-header="false" />

      <template #footer="{ close }">
        <button
          type="button"
          class="ml-auto rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-semibold text-secondary-700 transition-colors hover:bg-neutral-200"
          @click="close"
        >
          Cerrar
        </button>
      </template>
    </BaseModal>

    <EmployeeCodeModal
      :open="mostrarCodigoEmpleado"
      @close="mostrarCodigoEmpleado = false"
    />

    <LogoutConfirmToast
      :visible="confirmandoSalida"
      :turno="rolUsuario || emailUsuario"
      @permanecer="permanecer"
      @cerrar="permanecer"
      @confirmar="confirmarSalida"
    />
  </div>
</template>
