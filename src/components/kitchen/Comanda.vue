<script setup lang="ts">
import { cancelOrder, completeOrder, markOrderDelayed, uncompleteOrder } from '@/service/KitchenService';
import type { KitchenOrder } from '@/types/Kitchen'
import type { ToastTipo } from '@/types/Toast';
import { mensajeDeError } from '@/utils/apiError';
import { Check, CircleX, Clock, RotateCcw, TriangleAlert } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import CancelComandaModal from './CancelComandaModal.vue';

const props = defineProps<{
    order: KitchenOrder
    completingIds?: number[]
}>();

const emit = defineEmits<{
    (e: 'result', message: string, type: ToastTipo): void
}>();

const status = ref<string>(props.order.status)
const delayed = ref<boolean>(Boolean(props.order.isDelayed))
const busy = ref<boolean>(false)
const showCancelModal = ref<boolean>(false)

watch(
    () => props.order.status,
    (nextStatus) => {
        status.value = nextStatus
    },
)

watch(
    () => props.order.isDelayed,
    (nextDelayed) => {
        delayed.value = Boolean(nextDelayed)
    },
)

const normalizedStatus = computed(() => status.value.trim().toLowerCase())
const isCompleted = computed(() => normalizedStatus.value === 'preparado')
const isDelayed = computed(() => delayed.value || normalizedStatus.value.startsWith('retrasad'))
const isCancelled = computed(() => normalizedStatus.value.startsWith('cancelad'))

const badgeInfo = computed(() => {
    if (isCompleted.value) {
        return { label: 'Preparado', classes: 'bg-emerald-100 text-emerald-800' }
    }
    if (isCancelled.value) {
        return { label: 'Cancelada', classes: 'bg-red-100 text-red-700' }
    }
    if (isDelayed.value) {
        return { label: 'Retrasada', classes: 'border border-amber-300/80 bg-amber-100 text-amber-900' }
    }
    return { label: 'En preparación', classes: 'bg-tertiary-100 text-tertiary-800' }
})

function formatDate(raw?: string): string {
    if (!raw) return '—'
    const parsed = new Date(raw)
    if (Number.isNaN(parsed.getTime())) return raw
    return new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(parsed)
}

interface DisplayLine {
    key: string
    tipo: 'Platillo' | 'Combo'
    nombre: string
    cantidad: number
    comboNombre?: string
}

function getOrderLines(order: KitchenOrder): DisplayLine[] {
    const lines: DisplayLine[] = [];

    (order.dishes ?? []).forEach((dish, index) => {
        lines.push({
            key: `dish-${dish.dishId}-${index}`,
            tipo: 'Platillo',
            nombre: dish.name,
            cantidad: dish.quantity,
        })
    });

    (order.combos ?? []).forEach((combo, comboIndex) => {
        (combo.dishes ?? []).forEach((dish, dishIndex) => {
            lines.push({
                key: `combo-${combo.comboId}-${comboIndex}-dish-${dish.dishId}-${dishIndex}`,
                tipo: 'Combo',
                nombre: dish.name,
                cantidad: dish.quantity * combo.quantity,
                comboNombre: combo.name,
            })
        })
    });

    return lines
}

const orderLines = computed(() => getOrderLines(props.order))

const handleCompleteOrder = async () => {
    if (busy.value) return
    busy.value = true
    try {
        await completeOrder(props.order.id);
        status.value = 'preparado';
        emit('result', 'Comanda marcada como terminada.', 'exito');
    } catch (err) {
        console.error('No se pudo marcar la comanda como terminada:', err);
        emit('result', mensajeDeError(err, 'No se pudo marcar la comanda como terminada.'), 'error');
    } finally {
        busy.value = false
    }
}

const handleUncompleteOrder = async () => {
    if (busy.value) return
    busy.value = true
    try {
        await uncompleteOrder(props.order.id);
        status.value = 'en preparación';
        emit('result', 'Comanda marcada como pendiente.', 'actualizar');
    } catch (err) {
        console.error('No se pudo marcar la comanda como pendiente:', err);
        emit('result', mensajeDeError(err, 'No se pudo marcar la comanda como pendiente.'), 'error');
    } finally {
        busy.value = false
    }
}

const handleMarkDelayed = async () => {
    if (busy.value || isDelayed.value) return
    busy.value = true
    try {
        await markOrderDelayed(props.order.id);
        delayed.value = true;
        emit('result', 'Comanda marcada como retrasada.', 'actualizar');
    } catch (err) {
        console.error('No se pudo marcar la comanda como retrasada:', err);
        emit('result', mensajeDeError(err, 'No se pudo marcar la comanda como retrasada.'), 'error');
    } finally {
        busy.value = false
    }
}

const handleCancelOrder = async () => {
    if (busy.value || isCancelled.value) return
    busy.value = true
    try {
        await cancelOrder(props.order.id);
        status.value = 'cancelado';
        emit('result', 'Comanda cancelada.', 'eliminar');
    } catch (err) {
        console.error('No se pudo cancelar la comanda:', err);
        emit('result', mensajeDeError(err, 'No se pudo cancelar la comanda.'), 'error');
    } finally {
        busy.value = false
        showCancelModal.value = false
    }
}
</script>

<template>
    <article
        class="flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition-all hover:shadow-md"
        :class="isDelayed ? 'order-delayed-card' : 'border-neutral-200 bg-neutral-100/70'">
        <div>
            <!-- Cabecera de comanda -->
            <div class="flex items-start justify-between gap-3 border-b pb-3"
                :class="isDelayed ? 'border-amber-200/80' : 'border-neutral-200'">
                <div>
                    <h3 class="text-body-lg font-bold text-secondary-900">
                        {{ `Comanda #${order.id}` }}
                    </h3>
                    <p class="mt-1 flex items-center gap-1.5 text-caption text-neutral-600">
                        <Clock :size="14" />
                        {{ formatDate(order.createdAt) }}
                    </p>
                </div>

                <span class="shrink-0 rounded-full px-3 py-1 text-caption font-bold" :class="badgeInfo.classes">
                    {{ badgeInfo.label }}
                </span>
            </div>

            <!-- Líneas de la comanda -->
            <div class="mt-4">
                <p class="mb-2 text-caption font-bold uppercase tracking-wider text-neutral-500">
                    Detalle de preparación
                </p>

                <ul v-if="orderLines.length > 0" class="space-y-2">
                    <li v-for="line in orderLines" :key="line.key"
                        class="flex items-start justify-between gap-3 rounded-xl border px-3 py-2"
                        :class="isDelayed ? 'border-amber-200/70 bg-neutral-50/95' : 'border-neutral-200/80 bg-neutral-50'">
                        <div class="min-w-0">
                            <p class="text-body font-semibold text-secondary-900">
                                {{ line.nombre }}
                            </p>
                            <p v-if="line.comboNombre" class="text-caption text-neutral-500">
                                Combo: {{ line.comboNombre }}
                            </p>
                        </div>
                        <span
                            class="shrink-0 rounded-lg bg-primary-50 px-2 py-0.5 text-caption font-bold text-primary-700">
                            x{{ line.cantidad }}
                        </span>
                    </li>
                </ul>

                <p v-else
                    class="rounded-xl border px-3 py-2 text-caption text-neutral-500"
                    :class="isDelayed ? 'border-amber-200/70 bg-neutral-50/95' : 'border-neutral-200/80 bg-neutral-50'">
                    Sin detalle de ítems en la respuesta.
                </p>
            </div>
        </div>

        <!-- Pie de tarjeta -->
        <div class="mt-4 flex flex-col gap-2 border-t pt-3"
            :class="isDelayed ? 'border-amber-200/80' : 'border-neutral-200'">
            <template v-if="isCancelled">
                <div
                    class="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-label font-bold text-red-700">
                    <CircleX :size="18" />
                    Comanda cancelada
                </div>
            </template>

            <template v-else-if="!isCompleted">
                <button type="button" :disabled="busy"
                    class="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-label font-bold text-neutral-50 shadow-sm transition-colors hover:bg-primary-700 active:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
                    @click="handleCompleteOrder()">
                    <Check :size="18" />
                    Marcar como terminada
                </button>

                <div class="grid grid-cols-2 gap-2">
                    <button type="button" :disabled="busy || isDelayed"
                        class="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-label font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                        @click="handleMarkDelayed()">
                        <TriangleAlert :size="16" />
                        Retrasada
                    </button>

                    <button type="button" :disabled="busy"
                        class="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-label font-bold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                        @click="showCancelModal = true">
                        <CircleX :size="16" />
                        Cancelar
                    </button>
                </div>
            </template>

            <button v-else type="button" :disabled="busy"
                class="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-50 px-4 py-2.5 text-label font-bold text-secondary-800 shadow-sm transition-colors hover:border-tertiary-500 hover:bg-tertiary-50 hover:text-tertiary-700 active:bg-tertiary-800 disabled:cursor-not-allowed disabled:opacity-60"
                @click="handleUncompleteOrder()">
                <RotateCcw :size="18" />
                Marcar como pendiente
            </button>
        </div>

        <CancelComandaModal
            :open="showCancelModal"
            :order-id="order.id"
            :loading="busy"
            @close="showCancelModal = false"
            @confirm="handleCancelOrder"
        />
    </article>
</template>