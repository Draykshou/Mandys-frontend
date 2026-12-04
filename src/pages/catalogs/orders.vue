<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { X } from 'lucide-vue-next'
import axios from 'axios'

// Componentes externos
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'
import AppToast from '@/components/AppToast.vue'
import OrdersTable from '@/components/orders/OrdersTable.vue'

// Servicios y tipos
import { useToast } from '@/composables/useToast'
import { getOrdersCash } from '@/service/OrderCashService'
import { formatCurrency } from '@/utils/format'
import type { Order, Orders } from '@/types/Orders'

// ---------------------------------------------------------------------------
// Avisos
// ---------------------------------------------------------------------------
const { state: toast, mostrar: mostrarToast, cerrar: cerrarToast } = useToast()

// ---------------------------------------------------------------------------
// Encabezado de la vista (solo informativo)
// ---------------------------------------------------------------------------
const encabezado = {
  titulo: 'Órdenes',
  subtitulo: 'Visualiza las órdenes pendientes',
}

// ---------------------------------------------------------------------------
// Estado de la vista
// ---------------------------------------------------------------------------
/** Valor de `status` que el servicio reconoce para las órdenes pendientes. */
const ESTADO_PENDIENTE = 'en preparación'
const REGISTROS_POR_PAGINA = 20

const ordenes = ref<Orders | null>(null)
const paginaActual = ref(1)
const totalPaginas = ref(1)

// ---------------------------------------------------------------------------
// Carga de datos
// ---------------------------------------------------------------------------
const cargarOrdenes = async (pagina = 1) => {
  try {
    const respuesta = await getOrdersCash(pagina, REGISTROS_POR_PAGINA)

    ordenes.value = respuesta
    paginaActual.value = respuesta.page
    totalPaginas.value = respuesta.totalPages
  } catch (err) {
    console.error('No se pudieron cargar las órdenes:', err)
    mostrarToast(obtenerMensajeError(err, 'No se pudieron cargar las órdenes.'), 'error')
  }
}

// ---------------------------------------------------------------------------
// Paginación
// ---------------------------------------------------------------------------
const cambiarPagina = async (pagina: number) => {
  await cargarOrdenes(pagina)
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

onMounted(() => cargarOrdenes())
</script>

<template>
  <AppHeader/>
  <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
    <AppSidebar/>

    <div class="flex flex-1 flex-col overflow-hidden">

      <main class="flex-1 overflow-y-auto px-8 py-8">
        <header class="mb-6">
          <h1 class="text-3xl font-bold text-secondary-900">{{ encabezado.titulo }}</h1>
          <p class="mt-1 text-neutral-500">{{ encabezado.subtitulo }}</p>
        </header>

        <OrdersTable
          :ordenes="ordenes?.items ?? []"
          :total-registros="ordenes?.totalCount ?? 0"
          :pagina="paginaActual"
          :total-paginas="totalPaginas"
          :tamano-pagina="REGISTROS_POR_PAGINA"
          @ver-contenido="verContenido"
          @cambiar-pagina="cambiarPagina"
        />

        <!-- Modal: contenido de la orden -->
        <div
          v-if="modalContenidoVisible && ordenActual"
          class="fixed inset-0 z-50 flex items-center justify-center p-4"
          style="background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);"
          @click.self="cerrarModalContenido"
        >
          <div
            class="flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-neutral-50 shadow-2xl"
            style="max-height: 85vh;"
          >
            <div class="flex items-start justify-between gap-4 border-b border-neutral-200 px-6 py-4">
              <div>
                <h3 class="text-3xl font-bold text-secondary-900">Contenido de la orden</h3>
              </div>
              <button
                type="button"
                class="action-button"
                title="Cerrar"
                aria-label="Cerrar"
                @click="cerrarModalContenido"
              >
                <X class="size-[1.125rem]" />
              </button>
            </div>

            <div class="min-h-0 flex-1 overflow-y-auto p-6">
              <div class="max-h-[50vh] overflow-auto rounded-xl border border-neutral-200 bg-white">
                <table class="w-full min-w-[30rem] border-collapse text-left text-body">
                  <thead>
                    <tr>
                      <th class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-left text-label text-secondary-900">
                        Nombre
                      </th>
                      <th class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-center text-label text-secondary-900">
                        Cantidad
                      </th>
                      <th class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-right text-label text-secondary-900">
                        Costo por unidad
                      </th>
                      <th class="sticky top-0 border-b border-neutral-200 bg-neutral-100 px-4 py-3 text-right text-label text-secondary-900">
                        Subtotal
                      </th>
                    </tr>
                  </thead>

                  <tbody class="divide-y divide-neutral-200">
                    <tr v-for="linea in lineasOrden" :key="linea.clave">
                      <td class="px-4 py-3 text-primary-800">{{ linea.nombre }}</td>
                      <td class="px-4 py-3 text-center text-secondary-800">{{ linea.cantidad }}</td>
                      <td class="px-4 py-3 text-right text-secondary-800">{{ formatCurrency(linea.precioUnitario) }}</td>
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

        <AppToast
          :visible="toast.visible"
          :mensaje="toast.mensaje"
          :tipo="toast.tipo"
          :duracion="toast.duracion"
          @cerrar="cerrarToast"
        />
      </main>
    </div>
  </div>
</template>
