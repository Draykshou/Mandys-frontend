<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { animate } from 'animejs'
import { formatCurrency, formatDateTime } from '@/utils/format'
import type { Order } from '@/types/Orders'

// ---------------------------------------------------------------------------
// Props y eventos
// ---------------------------------------------------------------------------
const props = withDefaults(
  defineProps<{
    ordenes: Order[]
    totalRegistros: number
    pagina: number
    totalPaginas: number
    tamanoPagina?: number
    /** Muestra la última columna con el botón "Pagar" (vista de órdenes por cobrar). */
    mostrarPagar?: boolean
  }>(),
  { tamanoPagina: 20, mostrarPagar: false },
)

const emit = defineEmits<{
  verContenido: [orden: Order]
  pagar: [orden: Order]
  cambiarPagina: [pagina: number]
}>()

// ---------------------------------------------------------------------------
// Paginación
// ---------------------------------------------------------------------------
const cantidadColumnas = computed(() => 8 + (props.mostrarPagar ? 1 : 0))

const rangoMostrado = computed(() => {
  if (props.ordenes.length === 0) return '0'
  const inicio = (props.pagina - 1) * props.tamanoPagina + 1
  const fin = inicio + props.ordenes.length - 1
  return `${inicio}–${fin}`
})

// ---------------------------------------------------------------------------
// Animación de entrada de las filas
// ---------------------------------------------------------------------------
const alAntesDeEntrar = (el: Element) => {
  const elemento = el as HTMLElement
  elemento.style.opacity = '0'
  elemento.style.transform = 'translateY(20px)'
}

const alEntrar = (el: Element, hecho: () => void) => {
  const elemento = el as HTMLElement
  const indice = Number(elemento.dataset.index) || 0

  animate(el, {
    opacity: 1,
    y: 0,
    delay: indice * 50,
    duration: 600,
    ease: 'outElastic',
    onComplete: hecho,
  })
}
</script>

<template>
  <section class="overflow-hidden rounded-(--radius-card) border border-neutral-200 bg-neutral-50 shadow-sm">
    <div class="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
      <div class="flex items-center gap-2">
        <h3 class="text-title text-secondary-900" style="font-size: 1.125rem">Órdenes</h3>
        <span class="chip bg-neutral-100 text-secondary-600 rounded-xl" style="padding: 0.125rem 0.625rem">
          {{ totalRegistros }} registros
        </span>
      </div>
      <span class="text-caption">Página {{ pagina }} de {{ totalPaginas }}</span>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full text-left text-body">
        <thead>
          <tr class="border-b border-neutral-100 bg-neutral-100/60 text-caption uppercase tracking-wide text-neutral-500">
            <th class="px-6 py-3 text-left">cliente</th>
            <th class="px-6 py-3 text-left">fecha y hora</th>
            <th class="px-6 py-3 text-left">Subtotal</th>
            <th class="px-6 py-3 text-left">Puntos gastados</th>
            <th class="px-6 py-3 text-left">Puntos ganados</th>
            <th class="px-6 py-3 text-left">Descuento</th>
            <th class="px-6 py-3 text-left">Descuento aplicado</th>
            <th class="px-6 py-3 text-left">Importe total</th>
            <th class="px-6 py-3 text-left">Importe pagado</th>
            <th class="px-6 py-3 text-left">Cambio</th>
            <th class="px-6 py-3 text-left">Contenido</th>
            <th v-if="mostrarPagar" class="px-6 py-3 text-left">Pago</th>
          </tr>
        </thead>

        <TransitionGroup tag="tbody" @before-enter="alAntesDeEntrar" @enter="alEntrar">
          <tr
            v-for="(orden, indice) in ordenes"
            :key="orden.id"
            :data-index="indice"
            class="border-b last:border-0 transition-colors"
            :class="orden.isDelayed ? 'order-delayed-row' : 'border-neutral-50 hover:bg-neutral-100/60'"
          >
            <td
              class="border-l-4 px-6 py-4 text-left"
              :class="orden.isDelayed ? 'border-l-amber-400' : 'border-l-transparent'"
            >
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-secondary-800">{{ orden.customerName || 'Sin nombre' }}</span>
                <span
                  v-if="orden.isDelayed"
                  class="rounded-full border border-amber-300/80 bg-amber-100 px-2 py-0.5 text-caption font-semibold text-amber-900"
                >
                  Retrasada
                </span>
              </div>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ formatDateTime(orden.createdAt) }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ formatCurrency(orden.subtotalAmount) }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ orden.pointsSpent }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ orden.pointsEarned }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ orden.discountPercentage === 0 ? 'No aplica' : '% ' + orden.discountPercentage }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ orden.discountAmount === 0 ? 'No aplica' : '$ ' + orden.discountAmount }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ formatCurrency(orden.totalAmount) }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ formatCurrency(orden.amountPaid) }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <span class="text-secondary-800">{{ formatCurrency(orden.changeAmount) }}</span>
            </td>
            <td class="px-6 py-4 text-left">
              <button
                type="button"
                class="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 text-caption font-semibold text-secondary-700 transition-colors hover:border-primary-600 hover:bg-primary-50 hover:text-primary-700 active:bg-primary-100"
                @click="emit('verContenido', orden)"
              >
                Ver
              </button>
            </td>
            <td v-if="mostrarPagar" class="px-6 py-4 text-left">
              <button
                type="button"
                class="rounded-xl bg-primary-600 px-3.5 py-1.5 text-caption font-semibold text-neutral-50 transition-colors hover:bg-primary-700 active:bg-primary-800"
                @click="emit('pagar', orden)"
              >
                Pagar
              </button>
            </td>
          </tr>
          <tr v-if="ordenes.length === 0">
            <td :colspan="cantidadColumnas" class="px-6 py-10 text-center text-neutral-500">
              No hay registros para mostrar.
            </td>
          </tr>
        </TransitionGroup>
      </table>
    </div>

    <div class="flex items-center justify-between border-t border-neutral-100 px-6 py-4">
      <p class="text-body text-neutral-600">
        Mostrando <span class="font-semibold text-secondary-700">{{ rangoMostrado }}</span> de
        <span class="font-semibold text-secondary-700">{{ totalRegistros }}</span> registros
      </p>

      <div class="flex items-center gap-3">
        <div class="flex items-center gap-1">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-control border border-neutral-200 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
            :disabled="pagina === 1"
            aria-label="Página anterior"
            @click="emit('cambiarPagina', pagina - 1)"
          >
            <ChevronLeft class="size-5" />
          </button>

          <button
            v-for="numeroPagina in totalPaginas"
            :key="numeroPagina"
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-control text-label"
            :class="numeroPagina === pagina ? 'bg-primary-600 text-neutral-50' : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-100'"
            @click="emit('cambiarPagina', numeroPagina)"
          >
            {{ numeroPagina }}
          </button>

          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-control border border-neutral-200 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
            :disabled="pagina === totalPaginas"
            aria-label="Página siguiente"
            @click="emit('cambiarPagina', pagina + 1)"
          >
            <ChevronRight class="size-5" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>