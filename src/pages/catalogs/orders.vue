<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { X, Banknote, Clock, Receipt, ShoppingBag, Tag, Star, Wallet, Check, UserRound } from 'lucide-vue-next'
import axios from 'axios'

// Componentes externos
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import AppToast from '@/components/AppToast.vue'
import Button from '@/components/ui/Button.vue'
import OrdersTable from '@/components/orders/OrdersTable.vue'

// Servicios y tipos
import { useOrdersHub } from '@/composables/useOrdersHub'
import { useToast } from '@/composables/useToast'
import { getOrdersCash, payOrder } from '@/service/OrderCashService'
import { getCustomerById } from '@/service/CustomersService'
import { formatCurrency } from '@/utils/format'
import type { Order, Orders } from '@/types/Orders'
import type { Customer } from '@/types/catalogs/CustomersDtos'

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------
const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

// ---------------------------------------------------------------------------
// Vistas de la tabla (pendientes / por cobrar)
// ---------------------------------------------------------------------------
type Vista = 'pendientes' | 'porCobrar'

/** `estado` es el valor de `status` que se manda a getOrdersCash en cada vista. */
const VISTAS: Record<Vista, { estado: string; subtitulo: string }> = {
  pendientes: {
    estado: 'en preparación',
    subtitulo: 'Visualiza las órdenes pendientes',
  },
  porCobrar: {
    estado: 'pendiente de pago',
    subtitulo: 'Visualiza las órdenes por cobrar',
  },
}

const vistaActual = ref<Vista>('pendientes')
const subtituloVista = computed(() => VISTAS[vistaActual.value].subtitulo)

// ---------------------------------------------------------------------------
// Estado de la vista
// ---------------------------------------------------------------------------


const REGISTROS_POR_PAGINA = 20

const ordenes = ref<Orders | null>(null)
const paginaActual = ref(1)
const totalPaginas = ref(1)

// ---------------------------------------------------------------------------
// Carga de datos
// ---------------------------------------------------------------------------
/**
 * La vista solo cambia cuando la carga sale bien: así, si falla, se queda la
 * tabla anterior con su botón y no se mezclan filas de una vista con la otra.
 */
const cargarOrdenes = async (pagina = 1, vista: Vista = vistaActual.value) => {
  try {
    const respuesta = await getOrdersCash(pagina, REGISTROS_POR_PAGINA, VISTAS[vista].estado)

    ordenes.value = respuesta
    vistaActual.value = vista
    paginaActual.value = respuesta.page
    totalPaginas.value = respuesta.totalPages
    console.log(respuesta)
  } catch (err) {
    console.error('No se pudieron cargar las órdenes:', err)
    mostrarToast(obtenerMensajeError(err, 'No se pudieron cargar las órdenes.'), 'error')
  }
}

// ---------------------------------------------------------------------------
// Cambio de vista y paginación
// ---------------------------------------------------------------------------
const cambiarVista = async () => {
  const siguiente: Vista = vistaActual.value === 'pendientes' ? 'porCobrar' : 'pendientes'
  await cargarOrdenes(1, siguiente)
}

const cambiarPagina = async (pagina: number) => {
  await cargarOrdenes(pagina)
}

// ---------------------------------------------------------------------------
// Cobro de la orden
// ---------------------------------------------------------------------------
const pagandoOrden = ref<boolean>(false) // modal de cobro visible
const ordenPorPagar = ref<Order | null>(null) // orden guardada

export interface OrderItem {
  customerId: number | null
  subtotalAmount: number
  contenido: {
    name: string
    quantity: number
    unitPrice: number
    subtotal: number
  }[]
}

const convertirOrdenAItem = (orden: Order): OrderItem => {
  return {
    customerId: orden.customerId,
    subtotalAmount: orden.subtotalAmount,
    contenido: [
      ...orden.products.map(item => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal
      })),

      ...orden.dishes.map(item => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal
      })),

      ...orden.combos.map(item => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal
      }))
    ]
  }
}

const orderItem = ref<OrderItem | null>(null)

const cliente = ref<Customer | null>(null)
const aplicarDescuento = ref(false)
const cantidadPagada = ref(0)

const cargarClienteOrden = async () => {
  cliente.value = null
  aplicarDescuento.value = false

  const customerId = orderItem.value?.customerId

  if (!customerId) {
    console.log('La orden no tiene un cliente asociado')
    return
  }

  try {
    cliente.value = await getCustomerById(customerId)
    console.log('Cliente encontrado:', cliente.value)
  } catch (error) {
    console.error('Error al obtener el cliente:', error)
    cliente.value = null
  }
}

const importeOrden = computed(() =>
  orderItem.value?.contenido.reduce((total, item) => total + item.subtotal, 0) ?? 0
)

// Descuento aplicable según los puntos del cliente
const descuentoOrden = computed(() =>
  aplicarDescuento.value
    ? Math.min(importeOrden.value, cliente.value?.points ?? 0)
    : 0
)

// Importe final después de aplicar el descuento
const importeTotal = computed(() =>
  Number((importeOrden.value - descuentoOrden.value).toFixed(2))
)

const cambio = computed(() =>
  Number(Math.max(0, cantidadPagada.value - importeTotal.value).toFixed(2))
)

const pagarOrden = async (orden: Order) => {
  ordenPorPagar.value = orden
  orderItem.value = convertirOrdenAItem(orden)
  cantidadPagada.value = 0

  await cargarClienteOrden()

  pagandoOrden.value = true
  console.log('Orden original:', ordenPorPagar.value)
  console.log('Orden transformada:', orderItem.value)
}

// Pago insuficiente: bloquea el botón de confirmar
const pagoInsuficiente = computed(() => cantidadPagada.value < importeTotal.value)

const procesandoPago = ref(false)

const pagarExacto = () => {
  cantidadPagada.value = importeTotal.value
}

const cerrarModalPago = () => {
  if (procesandoPago.value) return
  pagandoOrden.value = false
}

const confirmarPago = async () => {
  if (!ordenPorPagar.value || pagoInsuficiente.value || procesandoPago.value) return

  procesandoPago.value = true

  try {
    await payOrder(ordenPorPagar.value.id, cantidadPagada.value)
    mostrarToast(
      cambio.value > 0
        ? 'Orden pagada correctamente. Cambio a devolver: ' + formatCurrency(cambio.value)
        : 'Orden pagada correctamente',
      'exito'
    )
    pagandoOrden.value = false

    // Recargar la vista actual para reflejar el cambio en la tabla de órdenes
    await cargarOrdenes(paginaActual.value, vistaActual.value)
  } catch (err) {
    console.error('Error al pagar la orden:', err)
    mostrarToast(obtenerMensajeError(err, 'No se pudo pagar la orden.'), 'error')
  } finally {
    procesandoPago.value = false
  }
}

// ---------------------------------------------------------------------------
// Contenido de la orden (modal)
// ---------------------------------------------------------------------------
interface LineaOrden {
  clave: string
  nombre: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

const ordenActual = ref<Order | null>(null)
const modalContenidoVisible = ref(false)

// Une products, dishes y combos de la orden en una sola lista de líneas.
// La clave lleva el tipo porque un producto y un platillo pueden tener el mismo id.
const lineasOrden = computed<LineaOrden[]>(() => {
  const orden = ordenActual.value
  if (!orden) return []

  return [
    ...orden.products.map((producto) => ({
      clave: `producto-${producto.productId}`,
      nombre: producto.name,
      cantidad: producto.quantity,
      precioUnitario: producto.unitPrice,
      subtotal: producto.subtotal,
    })),
    ...orden.dishes.map((platillo) => ({
      clave: `platillo-${platillo.dishId}`,
      nombre: platillo.name,
      cantidad: platillo.quantity,
      precioUnitario: platillo.unitPrice,
      subtotal: platillo.subtotal,
    })),
    ...orden.combos.map((combo) => ({
      clave: `combo-${combo.comboId}`,
      nombre: combo.name,
      cantidad: combo.quantity,
      precioUnitario: combo.unitPrice,
      subtotal: combo.subtotal,
    })),
  ]
})

const verContenido = (orden: Order) => {
  ordenActual.value = orden
  modalContenidoVisible.value = true
}

const cerrarModalContenido = () => {
  modalContenidoVisible.value = false
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const obtenerMensajeError = (err: unknown, mensajePorDefecto: string) => {
  if (axios.isAxiosError(err)) {
    const mensaje = err.response?.data?.message
    if (typeof mensaje === 'string' && mensaje.trim() !== '') {
      return mensaje
    }
  }
  return mensajePorDefecto
}

// ---------------------------------------------------------------------------
// SignalR (actualización en tiempo real)
// ---------------------------------------------------------------------------
const { connect: conectarHubOrdenes } = useOrdersHub(() => {
  void cargarOrdenes(paginaActual.value, vistaActual.value)
})

onMounted(async () => {
  await cargarOrdenes()
  await conectarHubOrdenes()
})
</script>

<template>
  <AppHeader />
  <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
    <AppSidebar />

    <div class="flex flex-1 flex-col overflow-hidden">

      <main class="flex-1 overflow-y-auto px-8 py-8">
        <header class="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 class="text-3xl font-bold text-secondary-900">{{ vistaActual === 'pendientes' ? 'Órdenes pendientes' :
              'Órdenes por cobrar' }}</h1>
            <p class="mt-1 text-neutral-500">{{ subtituloVista }}</p>
          </div>

          <Button v-if="vistaActual === 'pendientes'" label="Por cobrar" :icon="Banknote" variant="primary" width="w-48"
            @click="cambiarVista" />
          <Button v-else label="Pendientes" :icon="Clock" variant="primary" width="w-48" @click="cambiarVista" />
        </header>

        <OrdersTable :ordenes="ordenes?.items ?? []" :total-registros="ordenes?.totalCount ?? 0" :pagina="paginaActual"
          :total-paginas="totalPaginas" :tamano-pagina="REGISTROS_POR_PAGINA"
          :mostrar-pagar="vistaActual === 'porCobrar'" @ver-contenido="verContenido" @pagar="pagarOrden"
          @cambiar-pagina="cambiarPagina" />

        <!-- Modal: contenido de la orden -->
        <div v-if="modalContenidoVisible && ordenActual" class="fixed inset-0 z-50 flex items-center justify-center p-4"
          style="background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);" @click.self="cerrarModalContenido">
          <div class="flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-neutral-50 shadow-2xl"
            style="max-height: 85vh;">
            <div class="flex items-start justify-between gap-4 border-b border-neutral-200 px-6 py-4">
              <div>
                <h3 class="text-3xl font-bold text-secondary-900">Contenido de la orden</h3>
                <p class="text-neutral-500">
                  Orden #{{ ordenActual.id }} de {{ ordenActual.branchName }}
                </p>
              </div>
              <button type="button" class="action-button" title="Cerrar" aria-label="Cerrar"
                @click="cerrarModalContenido">
                <X class="size-[1.125rem]" />
              </button>
            </div>

            <div class="min-h-0 flex-1 overflow-y-auto p-6">
              <div class="max-h-[50vh] overflow-auto rounded-xl border border-neutral-200 bg-white">
                <table class="w-full min-w-[30rem] border-collapse text-left text-body">
                  <thead>
                    <tr>
                      <th
                        class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-left text-label text-secondary-900">
                        Nombre
                      </th>
                      <th
                        class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-center text-label text-secondary-900">
                        Cantidad
                      </th>
                      <th
                        class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-right text-label text-secondary-900">
                        Costo por unidad
                      </th>
                      <th
                        class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-right text-label text-secondary-900">
                        Subtotal
                      </th>
                    </tr>
                  </thead>

                  <tbody class="divide-y divide-neutral-200">
                    <tr v-for="linea in lineasOrden" :key="linea.clave">
                      <td class="px-4 py-3 text-primary-800">{{ linea.nombre }}</td>
                      <td class="px-4 py-3 text-center text-secondary-800">{{ linea.cantidad }}</td>
                      <td class="px-4 py-3 text-right text-secondary-800">{{ formatCurrency(linea.precioUnitario) }}
                      </td>
                      <td class="px-4 py-3 text-right text-secondary-800">{{ formatCurrency(linea.subtotal) }}</td>
                    </tr>

                    <tr v-if="lineasOrden.length === 0">
                      <td colspan="4" class="px-4 py-8 text-center text-neutral-500">
                        Esta orden no tiene elementos.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="flex justify-end border-t border-neutral-200 px-6 py-4">
              <p class="text-label font-bold text-secondary-900">
                Importe total:
                <span class="font-semibold text-secondary-800">{{ formatCurrency(ordenActual.totalAmount) }}</span>
              </p>
            </div>
          </div>
        </div>

        <!-- ===================== Modal: cobro de la orden ===================== -->
        <Teleport to="body">
          <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0"
            leave-active-class="transition duration-150 ease-in" leave-to-class="opacity-0">
            <div v-if="pagandoOrden"
              class="fixed inset-0 z-50 flex items-center justify-center bg-secondary-900/60 p-4 backdrop-blur-sm"
              @click.self="cerrarModalPago">

              <div role="dialog" aria-modal="true"
                class="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-neutral-50 shadow-2xl">

                <!-- Encabezado -->
                <header class="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
                  <div class="flex items-center gap-3">
                    <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-600">
                      <Receipt :size="22" />
                    </span>
                    <div>
                      <h2 class="text-lg font-bold leading-tight text-secondary-800">Cobrar orden</h2>
                      <p class="text-sm text-neutral-500">
                        Orden #{{ ordenPorPagar?.id }}: revisa el resumen y registra el pago
                      </p>
                    </div>
                  </div>

                  <button
                    class="rounded-lg p-2 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-secondary-800"
                    title="Cerrar" @click="cerrarModalPago">
                    <X :size="20" />
                  </button>
                </header>

                <!-- Contenido -->
                <div class="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-5">

                  <!-- Resumen de la orden -->
                  <section class="flex min-h-0 flex-col md:col-span-3">
                    <h3 class="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
                      <ShoppingBag :size="16" /> Resumen de la orden
                    </h3>

                    <div class="flex-1 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                      <div
                        class="grid grid-cols-12 gap-2 bg-neutral-100 px-4 py-2 text-xs font-semibold uppercase text-neutral-500">
                        <span class="col-span-6">Nombre</span>
                        <span class="col-span-2 text-center">Cant.</span>
                        <span class="col-span-4 text-right">Subtotal</span>
                      </div>

                      <ul class="max-h-80 divide-y divide-neutral-100 overflow-y-auto">
                        <li v-for="(item, indice) in orderItem?.contenido" :key="`${item.name}-${indice}`"
                          class="grid grid-cols-12 items-center gap-2 px-4 py-3">
                          <div class="col-span-6 min-w-0">
                            <p class="truncate text-sm font-semibold text-secondary-800">{{ item.name }}</p>
                            <p class="text-xs text-neutral-500">{{ formatCurrency(item.unitPrice) }} c/u</p>
                          </div>

                          <span class="col-span-2 text-center text-sm font-semibold text-secondary-800">
                            {{ item.quantity }}
                          </span>

                          <span class="col-span-4 text-right text-sm font-bold text-primary-600">
                            {{ formatCurrency(item.subtotal) }}
                          </span>
                        </li>

                        <li v-if="!orderItem?.contenido.length" class="px-4 py-8 text-center text-sm text-neutral-500">
                          Esta orden no tiene elementos.
                        </li>
                      </ul>
                    </div>
                  </section>

                  <!-- Descuento, totales y pago -->
                  <section class="flex flex-col gap-5 md:col-span-2">

                    <!-- Descuento de cliente -->
                    <div>
                      <h3
                        class="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
                        <Tag :size="16" /> Descuento de cliente
                      </h3>

                      <div v-if="cliente" class="rounded-2xl border border-neutral-200 bg-white p-4">
                        <div class="flex items-center gap-3">
                          <span
                            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-600">
                            <UserRound :size="20" />
                          </span>
                          <div class="min-w-0">
                            <p class="truncate text-sm font-semibold text-secondary-800">
                              {{ cliente.firstName }} {{ cliente.fatherLastName }}
                            </p>
                            <p class="flex items-center gap-1 text-xs text-neutral-500">
                              <Star :size="12" class="text-primary-600" />
                              Puntos disponibles:
                              <span class="font-semibold text-primary-600">{{ cliente.points }}</span>
                            </p>
                          </div>
                        </div>

                        <button
                          class="mt-3 w-full rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                          :class="aplicarDescuento
                            ? 'border-primary-600 bg-primary-600 text-neutral-50 hover:bg-primary-700'
                            : 'border-neutral-300 bg-white text-secondary-800 hover:bg-neutral-100'"
                          :disabled="!(cliente.points && cliente.points > 0)"
                          @click="aplicarDescuento = !aplicarDescuento">
                          {{ aplicarDescuento ? 'Cancelar descuento' : 'Aplicar descuento' }}
                        </button>
                      </div>

                      <p v-else
                        class="rounded-2xl border border-dashed border-neutral-300 bg-white p-4 text-center text-sm text-neutral-500">
                        Esta orden no tiene un cliente asociado.
                      </p>
                    </div>

                    <!-- Totales -->
                    <div class="rounded-2xl bg-secondary-800 p-4 text-neutral-50">
                      <div class="flex items-center justify-between text-sm text-neutral-300">
                        <span>Total de la orden</span>
                        <span>{{ formatCurrency(importeOrden) }}</span>
                      </div>
                      <div class="mt-1 flex items-center justify-between text-sm text-neutral-300">
                        <span>Descuento</span>
                        <span>{{ aplicarDescuento ? '- ' + formatCurrency(descuentoOrden) : 'Sin descuento' }}</span>
                      </div>
                      <div class="my-3 border-t border-secondary-500"></div>
                      <div class="flex items-end justify-between">
                        <span class="text-sm font-semibold">Importe total</span>
                        <span class="text-2xl font-bold">{{ formatCurrency(importeTotal) }}</span>
                      </div>
                    </div>

                    <!-- Pago -->
                    <div>
                      <h3
                        class="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
                        <Wallet :size="16" /> Pago
                      </h3>

                      <div class="flex gap-2">
                        <div class="relative flex-1">
                          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">$</span>
                          <input v-model.number="cantidadPagada" type="number" min="0" step="0.01" placeholder="0.00"
                            class="w-full rounded-xl border bg-white py-2 pl-7 pr-3 text-right text-sm font-semibold text-secondary-900 outline-none transition-all duration-200 focus:ring-2"
                            :class="pagoInsuficiente
                              ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                              : 'border-neutral-300 focus:border-primary-600 focus:ring-primary-100'" />
                        </div>
                        <button
                          class="shrink-0 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-secondary-800 transition-colors hover:bg-neutral-100"
                          @click="pagarExacto">
                          Exacto
                        </button>
                      </div>

                      <div class="mt-3 flex items-center justify-between text-sm">
                        <span class="text-neutral-500">Cambio</span>
                        <span class="font-bold" :class="cambio > 0 ? 'text-green-600' : 'text-secondary-800'">
                          {{ formatCurrency(cambio) }}
                        </span>
                      </div>
                      <p v-if="pagoInsuficiente" class="mt-1 text-xs font-medium text-red-600">
                        La cantidad pagada no cubre el importe total.
                      </p>
                    </div>
                  </section>
                </div>

                <!-- Acciones -->
                <footer class="flex justify-between gap-3 border-t border-neutral-200 bg-neutral-100/60 px-6 py-4">
                  <button
                    class="rounded-xl border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-secondary-800 transition-colors hover:bg-neutral-100 disabled:opacity-40"
                    :disabled="procesandoPago" @click="cerrarModalPago">
                    Cancelar
                  </button>

                  <button
                    class="flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-neutral-50 transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40"
                    :disabled="pagoInsuficiente || procesandoPago" @click="confirmarPago">
                    <Check :size="18" />
                    {{ procesandoPago ? 'Procesando...' : 'Confirmar pago' }}
                  </button>
                </footer>
              </div>
            </div>
          </Transition>
        </Teleport>

        <AppToast :visible="toast.visible" :mensaje="toast.mensaje" :tipo="toast.tipo" :duracion="toast.duracion"
          @cerrar="cerrarToast" />
      </main>
    </div>
  </div>
</template>