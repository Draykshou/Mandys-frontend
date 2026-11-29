<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Check, CreditCard, MapPin, Wallet } from 'lucide-vue-next'
import useActiveBranch from '@/composables/useActiveBranch'
import useAuth from '@/composables/useAuth'
import useCart from '@/composables/useCart'

definePage({ meta: { public: true } })

type PaymentMethod = 'cash' | 'card' | 'transfer'
type FulfillmentMethod = 'pickup' | 'delivery'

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
const fulfillment = ref<FulfillmentMethod>('pickup')
const deliveryAddress = ref('')
const paymentMethod = ref<PaymentMethod>('cash')
const formError = ref('')
const confirmed = ref(false)

const branchName = computed(
  () => branches.value.find((branch) => branch.id === selectedBranchId.value)?.name ?? '',
)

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

const confirmOrder = () => {
  formError.value = ''

  if (!items.value.length) {
    formError.value = 'Tu carrito está vacío. Agrega productos antes de continuar.'
    return
  }

  if (!customerName.value.trim() || !email.value.trim() || !phone.value.trim()) {
    formError.value = 'Completa tu nombre, correo y teléfono para continuar.'
    return
  }

  if (fulfillment.value === 'delivery' && !deliveryAddress.value.trim()) {
    formError.value = 'Ingresa la dirección para entregar tu pedido.'
    return
  }

  confirmed.value = true
}

const finishOrder = () => {
  clearCart()
  router.push('/')
}
</script>

<template>
  <main class="min-h-screen bg-neutral-100 px-4 py-8 text-secondary-800 sm:py-12">
    <div class="mx-auto max-w-5xl">
      <RouterLink to="/" class="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-800">
        <ArrowLeft :size="17" /> Volver al menú
      </RouterLink>

      <section v-if="confirmed" class="mx-auto max-w-xl rounded-3xl border border-neutral-200 bg-neutral-50 p-8 text-center shadow-sm sm:p-12">
        <div class="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Check :size="32" />
        </div>
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Pedido confirmado</p>
        <h1 class="mt-2 text-3xl font-bold text-secondary-900">¡Gracias, {{ customerName }}!</h1>
        <p class="mt-3 text-sm leading-relaxed text-secondary-600">
          Esta es una confirmación de demostración. Tu método de pago seleccionado es
          {{ paymentMethod === 'cash' ? 'efectivo' : paymentMethod === 'card' ? 'tarjeta al recibir' : 'transferencia' }}.
        </p>
        <p v-if="branchName" class="mt-2 text-sm text-secondary-600">
          {{ fulfillment === 'pickup' ? 'Recoger en' : 'Sucursal' }}: {{ branchName }}
        </p>
        <button type="button" class="mt-8 w-full rounded-xl bg-primary-600 px-6 py-3.5 font-bold text-white hover:bg-primary-700" @click="finishOrder">
          Volver al menú
        </button>
      </section>

      <template v-else>
        <div class="mb-7">
          <p class="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Último paso</p>
          <h1 class="mt-1 text-3xl font-bold tracking-tight text-secondary-900 sm:text-4xl">Confirma tu pedido</h1>
          <p class="mt-2 text-sm text-secondary-600">Revisa tus artículos y dinos cómo prefieres pagar.</p>
        </div>

        <div v-if="branchLoadError" class="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {{ branchLoadError }}
        </div>

        <div class="grid gap-6 lg:grid-cols-[1fr_0.85fr]">
          <form class="space-y-6" @submit.prevent="confirmOrder">
            <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-6">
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
                  <input v-model="phone" type="tel" class="field-control field-control-ok h-11 px-3" autocomplete="tel" required />
                  <span class="block text-xs font-normal text-secondary-500">El perfil de la cuenta no incluye teléfono; ingrésalo para este pedido.</span>
                </label>
              </div>
            </section>

            <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-6">
              <h2 class="text-lg font-bold text-secondary-900">¿Cómo quieres recibirlo?</h2>
              <div class="mt-4 grid gap-3 sm:grid-cols-2">
                <label class="flex cursor-pointer items-start gap-3 rounded-xl border p-4" :class="fulfillment === 'pickup' ? 'border-primary-500 bg-primary-50' : 'border-neutral-200'">
                  <input v-model="fulfillment" type="radio" value="pickup" class="mt-1 accent-primary-600" />
                  <span><span class="block text-sm font-semibold">Recoger en sucursal</span><span class="mt-1 block text-xs text-secondary-500">{{ loadingBranches ? 'Cargando sucursal...' : branchName || 'Selecciona una sucursal desde el menú' }}</span></span>
                </label>
                <label class="flex cursor-pointer items-start gap-3 rounded-xl border p-4" :class="fulfillment === 'delivery' ? 'border-primary-500 bg-primary-50' : 'border-neutral-200'">
                  <input v-model="fulfillment" type="radio" value="delivery" class="mt-1 accent-primary-600" />
                  <span><span class="block text-sm font-semibold">Envío a domicilio</span><span class="mt-1 block text-xs text-secondary-500">Sujeto a disponibilidad</span></span>
                </label>
              </div>
              <label v-if="fulfillment === 'delivery'" class="mt-4 block space-y-2 text-sm font-semibold">
                Dirección de entrega
                <textarea v-model="deliveryAddress" rows="3" class="field-control field-control-ok px-3 py-2" autocomplete="street-address" required></textarea>
              </label>
            </section>

            <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-6">
              <h2 class="text-lg font-bold text-secondary-900">Método de pago</h2>
              <div class="mt-4 space-y-3">
                <label class="flex cursor-pointer items-center gap-3 rounded-xl border p-4" :class="paymentMethod === 'cash' ? 'border-primary-500 bg-primary-50' : 'border-neutral-200'">
                  <input v-model="paymentMethod" type="radio" value="cash" class="accent-primary-600" />
                  <Wallet :size="19" class="text-primary-700" />
                  <span class="text-sm font-semibold">Efectivo al recibir</span>
                </label>
                <label class="flex cursor-pointer items-center gap-3 rounded-xl border p-4" :class="paymentMethod === 'card' ? 'border-primary-500 bg-primary-50' : 'border-neutral-200'">
                  <input v-model="paymentMethod" type="radio" value="card" class="accent-primary-600" />
                  <CreditCard :size="19" class="text-primary-700" />
                  <span class="text-sm font-semibold">Tarjeta al recibir</span>
                </label>
                <label class="flex cursor-pointer items-center gap-3 rounded-xl border p-4" :class="paymentMethod === 'transfer' ? 'border-primary-500 bg-primary-50' : 'border-neutral-200'">
                  <input v-model="paymentMethod" type="radio" value="transfer" class="accent-primary-600" />
                  <MapPin :size="19" class="text-primary-700" />
                  <span class="text-sm font-semibold">Transferencia bancaria</span>
                </label>
              </div>
              <p class="mt-3 text-xs text-secondary-500">Maqueta: no se procesará ningún cobro ni transferencia.</p>
            </section>

            <p v-if="formError" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {{ formError }}
            </p>

            <button type="submit" :disabled="!totalItems" class="w-full rounded-xl bg-primary-600 px-6 py-3.5 font-bold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">
              Confirmar pedido · ${{ totalPrice.toFixed(2) }} MXN
            </button>
          </form>

          <aside class="h-fit rounded-2xl border border-neutral-200 bg-neutral-50 p-5 sm:p-6 lg:sticky lg:top-6">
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
              Tu carrito está vacío. <RouterLink to="/" class="font-semibold text-primary-700 underline">Volver al menú</RouterLink>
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
