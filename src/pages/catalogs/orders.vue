<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { X, Banknote, Clock, CircleCheck, Tag, CircleX } from 'lucide-vue-next'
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
const pagandoOrden = ref<boolean>(false) // para cambiar pestaña
const ordenPorPagar = ref<Order | null>(null) // orden guardada

export interface OrderItem {
  customerId: number | null
  subtotalAmount: number
  contenido: {
    name: string
    quantity: number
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
        subtotal: item.subtotal
      })),

      ...orden.dishes.map(item => ({
        name: item.name,
        quantity: item.quantity,
        subtotal: item.subtotal
      })),

      ...orden.combos.map(item => ({
        name: item.name,
        quantity: item.quantity,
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
  
  await cargarClienteOrden()
  
  pagandoOrden.value = true
  console.log('Orden original:', ordenPorPagar.value)
  console.log('Orden transformada:', orderItem.value)
}

const confirmarPago = async () => {
  if (!ordenPorPagar.value) return

  try {
    await payOrder(ordenPorPagar.value.id, cantidadPagada.value)
    mostrarToast('Orden pagada correctamente', 'exito')
    pagandoOrden.value = false
    ordenPorPagar.value = null
    orderItem.value = null
    cantidadPagada.value = 0
    cliente.value = null
    aplicarDescuento.value = false

    // Recargar la vista actual para reflejar el cambio en la tabla de órdenes
    await cargarOrdenes(paginaActual.value, vistaActual.value)
  } catch (err) {
    console.error('Error al pagar la orden:', err)
    mostrarToast(obtenerMensajeError(err, 'No se pudo pagar la orden.'), 'error')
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

      <main v-if="!pagandoOrden" class="flex-1 overflow-y-auto px-8 py-8">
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

        <AppToast :visible="toast.visible" :mensaje="toast.mensaje" :tipo="toast.tipo" :duracion="toast.duracion"
          @cerrar="cerrarToast" />
      </main>



      <main v-else class="flex flex-col overflow-y-auto px-8 py-8">
        <header class="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 class="text-3xl font-bold text-secondary-900">Caja</h1>
            <p class="mt-1 text-neutral-500">pagar orden</p>
          </div>
        </header>
        <div class="flex flex-row w-full gap-6">
          <!-- resumen de la orden -->
          <div class="flex-1 min-w-0">
            <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">
              <div class="flex items-center justify-center border-b border-neutral-100 px-6 py-4">
                <div class="flex items-center gap-2">
                  <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">Resumen de la orden</h3>
                </div>
              </div>
              <div class="max-h-150 overflow-y-auto overflow-x-auto">
                <table class="w-full text-left text-body">
                  <thead>
                    <tr
                      class="border-b border-neutral-100 bg-neutral-100/60 text-caption uppercase tracking-wide text-neutral-500">
                      <th class="px-6 py-3 text-left">Nombre</th>
                      <th class="px-6 py-3 text-left">Cantidad</th>
                      <th class="px-6 py-3 text-left">Subtotal</th>
                    </tr>
                  </thead>

                  <tbody class="divide-y divide-neutral-200 bg-neutral-50">

                    <tr v-for="item in orderItem?.contenido" :key="item.name"
                      class="border-b border-neutral-50 last:border-0 hover:bg-neutral-100/60">

                      <td class="px-6 py-4 text-left">
                        <div class="flex items-center gap-2">
                          <span class="text-primary-800">{{ item.name }}</span>
                        </div>
                      </td>

                      <td class="flex items-center px-6 py-4 text-left gap-4">
                        <span class="mx-2">{{ item.quantity }}</span>
                      </td>

                      <td class="px-6 py-4 text-left">
                        <span>${{ item.subtotal.toFixed(2) }}</span>
                      </td>
                    </tr>

                    <tr v-if="true">
                      <td colspan="3" class="px-6 py-4 text-center text-neutral-500">Agrega productos a la orden</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <div class="flex justify-end mt-4">
              <label class="bg-neutral-50 text-secondary-800 rounded-xl px-4 py-2 inline-block shadow-sm">
                Total:
                <span class="text-primary-800">
                  ${{ orderItem?.subtotalAmount.toFixed(2) }}
                </span>
              </label>
            </div>
          </div>

          <div class="flex-1 min-w-0">
            <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">
              <div class="flex flex-col items-center justify-center border-b border-neutral-100 px-6 py-4">
                <div class="flex items-center gap-2">
                  <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">Venta</h3>
                </div>

                <hr class="my-2 w-full border-neutral-200" />

                <div class="flex flex-col text-center justify-center items-center gap-2">
                  <h3 class="font-bold">Descuento de cliente</h3>

                  <template v-if="cliente">
                    <p class="text-sm">
                      Hola {{ cliente.firstName }} {{ cliente.fatherLastName }}
                    </p>

                    <p class="text-sm">
                      Puntos disponibles:
                      <span class="text-primary-600">{{ cliente.points }}</span>
                    </p>

                    <Button v-if="!aplicarDescuento" label="Aplicar descuento" :icon="Tag" variant="secondary"
                      width="w-64" @click="aplicarDescuento = true" />

                    <Button v-else label="Cancelar descuento" :icon="CircleX" variant="secondary" width="w-64"
                      @click="aplicarDescuento = false" />
                  </template>

                  <p v-else class="text-sm text-neutral-500">
                    Esta orden no tiene un cliente asociado.
                  </p>
                </div>

                <hr class="my-2 w-full border-neutral-200" />

                <div class="flex flex-col pt-4 text-center justify-center items-center gap-2">
                  <h3 class="font-bold">Total de la orden</h3>
                  <p>Total de la orden: <span class="text-primary-600">{{ '$ ' + importeOrden.toFixed(2) }}</span></p>
                  <p>Descuento: <span class="text-primary-600">{{ aplicarDescuento ? '-$ ' + descuentoOrden.toFixed(2) :
                      'Sin descuento'
                      }}</span></p>
                  <p>Importe total: <span class="text-primary-600">{{ '$ ' + importeTotal }}</span></p>
                  <input id="cantidadPagada" v-model.number="cantidadPagada" type="number" min="0" step="0.01"
                    placeholder="0.00"
                    class="w-48 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-center text-secondary-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100 transition-all duration-200" />
                  <p v-if="cambio > 0" class="text-sm font-semibold">
                    Cambio a devolver:
                    <span class="text-primary-600">
                      {{ '$ ' + cambio.toFixed(2) }}
                    </span>
                  </p>
                  <Button :disabled="cantidadPagada < importeTotal" label="Confirmar" :icon="CircleCheck"
                    variant="primary" width="w-48" @click="confirmarPago" />
                </div>

              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>