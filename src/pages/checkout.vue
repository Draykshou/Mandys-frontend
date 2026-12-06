<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import { ArrowLeft, Check, Wallet } from 'lucide-vue-next'
import useActiveBranch from '@/composables/useActiveBranch'
import useAuth from '@/composables/useAuth'
import useCart from '@/composables/useCart'
import { createOrder } from '@/service/OrdersService'

definePage({ meta: { public: true } })

const router = useRouter()
const { state: authState, loadUser } = useAuth()
const { items, totalItems, totalPrice, clearCart } = useCart()
const {
  branches,
  selectedBranchId,
  loadingBranches,
  branchLoadError,
  loadBranches,
} = useActiveBranch()

const customerName = ref('')
const email = ref('')
const phone = ref('')
const phonePattern = /^\d{10}$/
const paymentMethod = ref<'cash'>('cash')
const formError = ref('')
const confirmed = ref(false)
const submitting = ref(false)

const handlePhoneInput = (event: Event) => {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  const digits = input.value.replace(/\D/g, '').slice(0, 10)
  input.value = digits
  phone.value = digits
}

const branchName = computed(
  () => branches.value.find((branch) => branch.id === selectedBranchId.value)?.name ?? '',
)

const getServerErrorMessage = (data: unknown): string | undefined => {
  if (typeof data === 'string') return data
  if (data === null || typeof data !== 'object') return undefined

  const body = data as {
    message?: unknown
    title?: unknown
    detail?: unknown
    errors?: unknown
  }
  for (const value of [body.message, body.title, body.detail]) {
    if (typeof value === 'string' && value.trim()) return value
  }
  return body.errors === undefined ? undefined : JSON.stringify(body.errors)
}

onMounted(async () => {
  await loadUser()

  if (authState.value.status === 'authenticated') {
    const user = authState.value.user
    customerName.value = [user.firstName, user.fatherLastName, user.motherLastName]
      .filter(Boolean)
      .join(' ')
    email.value = user.email
  }

  if (branches.value.length > 0) return

  const preferredBranchId =
    authState.value.status === 'authenticated'
      ? authState.value.user.branchId ?? undefined
      : undefined

  try {
    await loadBranches(preferredBranchId)
  } catch (error) {
    console.error('No se pudo cargar la sucursal del pedido:', error)
  }
})

const confirmOrder = async () => {
  formError.value = ''

  if (submitting.value) return

  if (!items.value.length) {
    formError.value = 'Tu carrito está vacío. Agrega productos antes de continuar.'
    return
  }

  if (!customerName.value.trim() || !email.value.trim() || !phone.value.trim()) {
    formError.value = 'Completa tu nombre, correo y teléfono para continuar.'
    return
  }

  if (!phonePattern.test(phone.value)) {
    formError.value = 'El teléfono debe tener exactamente 10 dígitos.'
    return
  }

  const branchId = selectedBranchId.value
  if (typeof branchId !== 'number' || !Number.isInteger(branchId) || branchId <= 0) {
    formError.value = 'Selecciona una sucursal válida antes de confirmar tu pedido.'
    return
  }

  submitting.value = true
  try {
    await loadUser()

    if (authState.value.status !== 'authenticated') {
      formError.value = 'Inicia sesión con una cuenta de cliente antes de enviar tu pedido.'
      return
    }

    if (authState.value.user.role !== 'Cliente') {
      formError.value = 'Solo una cuenta de cliente puede enviar pedidos desde el menú.'
      return
    }

    await createOrder(branchId, {
      products: items.value
        .filter(({ item }) => item.kind === 'product')
        .map(({ item, quantity }) => ({ productId: item.catalogId, quantity })),
      dishes: items.value
        .filter(({ item }) => item.kind === 'dish')
        .map(({ item, quantity }) => ({ dishId: item.catalogId, quantity })),
      combos: items.value
        .filter(({ item }) => item.kind === 'combo')
        .map(({ item, quantity }) => ({ comboId: item.catalogId, quantity })),
      cardPayment: null,
      customerId: null,
      pointsToSpend: null,
      amountPaid: null,
    })
    confirmed.value = true
  } catch (error) {
    const axiosError = isAxiosError(error) ? error : null
    const responseData = axiosError?.response?.data
    console.error('No se pudo registrar el pedido:', axiosError
      ? {
          status: axiosError.response?.status ?? null,
          url: axiosError.config?.url ?? null,
          responseBody: responseData ?? null,
          error: axiosError.message,
        }
      : error)

    if (axiosError?.response?.status === 401) {
      formError.value = 'Tu sesión expiró. Inicia sesión nuevamente antes de enviar el pedido.'
    } else if (axiosError?.response?.status === 403) {
      formError.value = 'El servidor no permite que esta cuenta registre pedidos.'
    } else if (axiosError?.response?.status === 400) {
      const serverMessage = getServerErrorMessage(responseData)
      formError.value = serverMessage
        ? `El servidor rechazó el pedido: ${serverMessage}`
        : 'El servidor rechazó el pedido (400). Consulta el cuerpo de respuesta en la consola.'
    } else {
      formError.value = 'No se pudo registrar tu pedido. Revisa tu conexión e inténtalo de nuevo.'
    }
  } finally {
    submitting.value = false
  }
}

const finishOrder = () => {
  clearCart()
  router.push('/')
}
</script>

<template>
  <main class="min-h-screen bg-neutral-100 px-3 py-6 text-secondary-800 sm:px-4 sm:py-12">
    <div class="mx-auto max-w-5xl">
      <RouterLink to="/" class="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 transition-colors hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">
        <ArrowLeft :size="17" /> Volver al menú
      </RouterLink>

      <section v-if="confirmed" class="mx-auto max-w-xl rounded-3xl border border-neutral-200 bg-neutral-50 p-6 text-center shadow-sm sm:p-12">
        <div class="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Check :size="32" />
        </div>
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Pedido confirmado</p>
        <h1 class="mt-2 text-3xl font-bold text-secondary-900">¡Gracias, {{ customerName }}!</h1>
        <p class="mt-3 text-sm leading-relaxed text-secondary-600">Tu pedido fue registrado correctamente.</p>
        <p v-if="branchName" class="mt-2 text-sm text-secondary-600">
          Recoger en: {{ branchName }}
        </p>
        <button type="button" class="palette-outline mt-8 w-full rounded-xl bg-primary-600 px-6 py-3.5 font-bold text-white hover:bg-primary-700" @click="finishOrder">
          Volver al menú
        </button>
      </section>

      <template v-else>
        <div class="mb-7">
          <p class="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Último paso</p>
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-secondary-900 sm:text-4xl">Confirma tu pedido</h1>
          <p class="mt-2 text-sm text-secondary-600">Revisa tus artículos y tus datos para enviar el pedido.</p>
        </div>

        <div v-if="branchLoadError" class="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {{ branchLoadError }}
        </div>

        <div class="grid gap-4 lg:grid-cols-[1fr_0.85fr] lg:gap-6">
          <form class="min-w-0 space-y-6" @submit.prevent="confirmOrder">
            <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:p-6">
              <h2 class="text-lg font-bold text-secondary-900">Datos de contacto</h2>
              <div class="mt-4 grid gap-4 sm:grid-cols-2">
                <label class="space-y-2 text-sm font-semibold sm:col-span-2">
                  Nombre completo
                  <input v-model="customerName" class="field-control field-control-ok h-11 px-3" autocomplete="name" required />
                </label>
                <label class="space-y-2 text-sm font-semibold">
                  Correo electrónico
                  <input v-model="email" type="email" class="field-control field-control-ok h-11 px-3" autocomplete="email" required />
                </label>
                <label class="space-y-2 text-sm font-semibold">
                  Teléfono
                  <input v-model="phone" type="tel" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" class="field-control field-control-ok h-11 px-3" autocomplete="tel" required @input="handlePhoneInput" />
                  <span class="block text-xs font-normal text-secondary-500">El perfil de la cuenta no incluye teléfono; ingrésalo para este pedido.</span>
                </label>
              </div>
            </section>

            <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:p-6">
              <h2 class="text-lg font-bold text-secondary-900">Método de entrega</h2>
              <div class="mt-4">
                <div class="rounded-xl border border-primary-500 bg-primary-50 p-4">
                  <span><span class="block text-sm font-semibold">Recoger en sucursal</span><span class="mt-1 block text-xs text-secondary-500">{{ loadingBranches ? 'Cargando sucursal...' : branchName || 'Selecciona una sucursal desde el menú' }}</span></span>
                </div>
              </div>
            </section>

            <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:p-6">
              <h2 class="text-lg font-bold text-secondary-900">Método de pago</h2>
              <div class="mt-4">
                <label class="flex cursor-pointer items-center gap-3 rounded-xl border p-4" :class="paymentMethod === 'cash' ? 'border-primary-500 bg-primary-50' : 'border-neutral-200'">
                  <input v-model="paymentMethod" type="radio" value="cash" class="accent-primary-600" />
                  <Wallet :size="19" class="text-primary-700" />
                  <span class="text-sm font-semibold">Pagar en efectivo en sucursal</span>
                </label>
              </div>
            </section>

            <p v-if="formError" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {{ formError }}
            </p>

            <button type="submit" :disabled="!totalItems || submitting" class="palette-outline w-full rounded-xl bg-primary-600 px-6 py-3.5 font-bold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">
              {{ submitting ? 'Registrando pedido...' : `Confirmar pedido · $${totalPrice.toFixed(2)} MXN` }}
            </button>
          </form>

          <aside class="h-fit min-w-0 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:p-6 lg:sticky lg:top-6">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-bold text-secondary-900">Resumen del pedido</h2>
              <span class="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700">{{ totalItems }} {{ totalItems === 1 ? 'artículo' : 'artículos' }}</span>
            </div>
            <div v-if="items.length" class="mt-5 space-y-4">
              <div v-for="{ item, quantity } in items" :key="item.id" class="flex justify-between gap-4 border-b border-neutral-200 pb-4">
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-secondary-900">{{ item.name }}</p>
                  <p class="mt-1 text-xs text-secondary-500">{{ item.tag }} · Cantidad: {{ quantity }}</p>
                </div>
                <span class="shrink-0 text-sm font-semibold text-secondary-800">${{ (item.price * quantity).toFixed(2) }}</span>
              </div>
            </div>
            <div v-else class="mt-5 rounded-xl bg-neutral-100 p-4 text-sm text-secondary-500">
              Tu carrito está vacío. <RouterLink to="/" class="palette-outline inline-flex rounded-lg px-2 py-1 font-semibold text-primary-700 hover:bg-primary-50">Volver al menú</RouterLink>
            </div>
            <div class="mt-5 flex justify-between text-base font-bold text-secondary-900">
              <span>Total</span>
              <span>${{ totalPrice.toFixed(2) }} MXN</span>
            </div>
          </aside>
        </div>
      </template>
    </div>
  </main>
</template>
