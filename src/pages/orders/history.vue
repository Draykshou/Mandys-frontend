<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { isAxiosError } from 'axios'
import { ArrowLeft, ChevronLeft, ChevronRight, ClipboardList, CreditCard, LoaderCircle, RotateCw, X } from 'lucide-vue-next'
import { getMyOrders, getOrderById, type Order, type PagedOrders } from '@/service/OrdersService'

definePage({ meta: { roles: ['Cliente'] } })

const page = ref(1)
const pageSize = 10
const orders = ref<PagedOrders | null>(null)
const loading = ref(false)
const loadError = ref('')
const selectedOrder = ref<Order | null>(null)
const loadingOrderId = ref<number | null>(null)
const detailError = ref('')

const hasOrders = computed(() => (orders.value?.items.length ?? 0) > 0)

const logRequestError = (message: string, error: unknown) => {
  if (isAxiosError(error)) {
    const baseURL = error.config?.baseURL ?? ''
    const requestPath = error.config?.url ?? ''
    const url = `${baseURL.replace(/\/+$/, '')}/${requestPath.replace(/^\/+/, '')}`
    console.error(message, { status: error.response?.status ?? null, url, error })
    return
  }
  console.error(message, error)
}

const loadOrders = async () => {
  loading.value = true
  loadError.value = ''
  try {
    orders.value = await getMyOrders(page.value, pageSize)
  } catch (error) {
    logRequestError('No se pudo cargar el historial de pedidos:', error)
    loadError.value = 'No se pudo cargar tu historial. Inténtalo de nuevo.'
  } finally {
    loading.value = false
  }
}

const changePage = async (nextPage: number) => {
  if (nextPage < 1 || nextPage > (orders.value?.totalPages ?? 0)) return
  page.value = nextPage
  selectedOrder.value = null
  await loadOrders()
}

const showOrder = async (orderId: number) => {
  loadingOrderId.value = orderId
  detailError.value = ''
  try {
    selectedOrder.value = await getOrderById(orderId)
  } catch (error) {
    logRequestError(`No se pudo cargar el pedido ${orderId}:`, error)
    detailError.value = 'No se pudieron cargar los detalles de este pedido.'
  } finally {
    loadingOrderId.value = null
  }
}

const closeDetails = () => {
  selectedOrder.value = null
  detailError.value = ''
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount)

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date))

const paymentLabel = (method: string | null | undefined) => {
  if (!method?.trim()) return 'Sin especificar'

  const labels: Record<string, string> = {
    cash: 'Efectivo',
    card: 'Tarjeta',
    transfer: 'Transferencia',
  }
  return labels[method.toLowerCase()] ?? method
}

onMounted(loadOrders)
</script>

<template>
  <main class="min-h-screen bg-neutral-100 px-4 py-8 text-secondary-800 sm:py-12">
    <div class="mx-auto max-w-4xl">
      <RouterLink to="/" class="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-800">
        <ArrowLeft :size="17" /> Volver al menú
      </RouterLink>
      <div class="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">Tu cuenta</p>
          <h1 class="mt-1 text-3xl font-bold text-secondary-900 sm:text-4xl">Historial de pedidos</h1>
          <p class="mt-2 text-sm text-secondary-600">Consulta tus pedidos anteriores y sus detalles.</p>
        </div>
        <button type="button" class="inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2.5 text-sm font-semibold hover:bg-neutral-100 disabled:opacity-50" :disabled="loading" @click="loadOrders">
          <RotateCw :size="16" :class="{ 'animate-spin': loading }" /> Actualizar
        </button>
      </div>

      <div v-if="loading && !orders" class="flex items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-10 text-sm text-secondary-500">
        <LoaderCircle :size="18" class="animate-spin" /> Cargando tus pedidos...
      </div>

      <div v-else-if="loadError" class="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p class="text-sm text-red-800">{{ loadError }}</p>
        <button type="button" class="mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white hover:bg-primary-700" @click="loadOrders">Reintentar</button>
      </div>

      <section v-else-if="!hasOrders" class="rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center sm:p-12">
        <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-100 text-primary-700">
          <ClipboardList :size="26" />
        </span>
        <h2 class="mt-4 text-xl font-bold text-secondary-900">Aún no tienes pedidos</h2>
        <p class="mt-2 text-sm text-secondary-600">Cuando hagas un pedido, aparecerá aquí.</p>
        <RouterLink to="/" class="mt-6 inline-flex rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white hover:bg-primary-700">
          Explorar el menú
        </RouterLink>
      </section>

      <template v-else>
        <section class="space-y-3">
          <article v-for="order in orders?.items" :key="order.id" class="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 shadow-sm sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-secondary-500">Pedido #{{ order.id }}</p>
                <p class="mt-1 font-bold text-secondary-900">{{ formatDate(order.createdAt) }}</p>
                <p class="mt-1 text-sm text-secondary-600">{{ order.branchName }} · {{ order.status }}</p>
                <p class="mt-1 text-xs font-semibold text-primary-700">+{{ order.pointsEarned }} puntos</p>
              </div>
              <div class="text-right">
                <p class="text-lg font-bold text-primary-700">{{ formatCurrency(order.totalAmount) }}</p>
                <p class="mt-1 inline-flex items-center gap-1 text-xs text-secondary-500"><CreditCard :size="14" /> {{ paymentLabel(order.paymentMethod) }}</p>
              </div>
            </div>
            <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3">
              <p class="text-xs text-secondary-500">{{ order.products.length + order.dishes.length + order.combos.length }} tipo(s) de artículo</p>
              <button type="button" class="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-bold text-primary-700 hover:bg-primary-50 disabled:opacity-60" :disabled="loadingOrderId === order.id" @click="showOrder(order.id)">
                <LoaderCircle v-if="loadingOrderId === order.id" :size="15" class="animate-spin" />
                {{ loadingOrderId === order.id ? 'Cargando...' : 'Ver detalle' }}
              </button>
            </div>
          </article>
        </section>

        <nav v-if="(orders?.totalPages ?? 0) > 1" class="mt-6 flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
          <button type="button" class="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-neutral-100 disabled:opacity-40" :disabled="page <= 1 || loading" @click="changePage(page - 1)">
            <ChevronLeft :size="17" /> Anterior
          </button>
          <span class="text-sm text-secondary-600">Página {{ page }} de {{ orders?.totalPages }}</span>
          <button type="button" class="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-neutral-100 disabled:opacity-40" :disabled="page >= (orders?.totalPages ?? 0) || loading" @click="changePage(page + 1)">
            Siguiente <ChevronRight :size="17" />
          </button>
        </nav>
      </template>
    </div>

    <div v-if="selectedOrder || detailError" class="fixed inset-0 z-50 flex items-center justify-center bg-secondary-900/50 p-4" @click.self="closeDetails">
      <section class="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-neutral-50 p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="order-details-title">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-primary-700">Detalle de pedido</p>
            <h2 id="order-details-title" class="mt-1 text-2xl font-bold text-secondary-900">#{{ selectedOrder?.id }}</h2>
          </div>
          <button type="button" class="rounded-lg p-2 text-secondary-500 hover:bg-neutral-100" aria-label="Cerrar detalle" @click="closeDetails"><X :size="20" /></button>
        </div>
        <p v-if="detailError" class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{{ detailError }}</p>
        <template v-if="selectedOrder">
          <div class="mt-4 flex flex-wrap justify-between gap-3 border-b border-neutral-200 pb-4 text-sm">
            <span class="text-secondary-600">{{ formatDate(selectedOrder.createdAt) }}</span>
            <span class="font-semibold text-secondary-800">{{ selectedOrder.status }}</span>
          </div>
          <div v-for="(line, index) in [...selectedOrder.products, ...selectedOrder.dishes, ...selectedOrder.combos]" :key="`${line.name}-${index}`" class="flex justify-between gap-4 border-b border-neutral-100 py-3 text-sm">
            <div>
              <p class="font-semibold text-secondary-900">{{ line.name }}</p>
              <p class="mt-1 text-xs text-secondary-500">{{ line.quantity }} × {{ formatCurrency(line.unitPrice) }}</p>
            </div>
            <p class="font-semibold text-secondary-800">{{ formatCurrency(line.subtotal) }}</p>
          </div>
          <div class="mt-4 space-y-2 text-sm">
            <div class="flex justify-between text-secondary-600"><span>Subtotal</span><span>{{ formatCurrency(selectedOrder.subtotalAmount) }}</span></div>
            <div v-if="selectedOrder.pointsSpent > 0" class="flex justify-between text-secondary-600"><span>Puntos utilizados</span><span>{{ selectedOrder.pointsSpent }}</span></div>
            <div class="flex justify-between text-secondary-600"><span>Puntos ganados</span><span>+{{ selectedOrder.pointsEarned }}</span></div>
            <div class="flex justify-between border-t border-neutral-200 pt-3 text-base font-bold text-secondary-900"><span>Total</span><span>{{ formatCurrency(selectedOrder.totalAmount) }}</span></div>
            <p class="pt-1 text-xs text-secondary-500">Pago: {{ paymentLabel(selectedOrder.paymentMethod) }}<span v-if="selectedOrder.cardLast4"> ···· {{ selectedOrder.cardLast4 }}</span></p>
          </div>
        </template>
      </section>
    </div>
  </main>
</template>
