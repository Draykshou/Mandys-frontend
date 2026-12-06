<script setup lang="ts">
import { completeOrder, uncompleteOrder } from '@/service/KitchenService';
import type { KitchenOrder } from '@/types/Kitchen'
import type { ToastTipo } from '@/types/Toast';
import { mensajeDeError } from '@/utils/apiError';
import { Check, Clock, RotateCcw } from 'lucide-vue-next';
import { computed, ref } from 'vue';

const props = defineProps<{
    order: KitchenOrder
    completingIds?: number[]
}>();

const emit = defineEmits<{
    (e: 'result', message: string, type: ToastTipo): void
}>();

const isCompleted = ref<boolean>(props.order.status === "preparado")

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
    try {
        await completeOrder(props.order.id);
        isCompleted.value=!isCompleted.value;
        emit('result', 'Comanda marcada como terminada.', 'exito');
    } catch (err) {
        console.error('No se pudo marcar la comanda como terminada:', err);
        emit('result', mensajeDeError(err, 'No se pudo marcar la comanda como terminada.'), 'error');
    }
}

const handleUncompleteOrder = async () => {
    try {
        await uncompleteOrder(props.order.id);
        isCompleted.value=!isCompleted.value;
        emit('result', 'Comanda marcada como pendiente.', 'actualizar');
    } catch (err) {
        console.error('No se pudo marcar la comanda como pendiente:', err);
        emit('result', mensajeDeError(err, 'No se pudo marcar la comanda como pendiente.'), 'error');
    }
}
</script>

<template>
    <article
        class="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-100/70 p-5 shadow-xs transition-all hover:shadow-md">
        <div>
            <!-- Cabecera de comanda -->
            <div class="flex items-start justify-between gap-3 border-b border-neutral-200 pb-3">
                <div>
                    <h3 class="text-body-lg font-bold text-secondary-900">
                        {{ `Comanda #${order.id}` }}
                    </h3>
                    <p class="mt-1 flex items-center gap-1.5 text-caption text-neutral-600">
                        <Clock :size="14" />
                        {{ formatDate(order.createdAt) }}
                    </p>
                </div>

                <span class="shrink-0 rounded-full px-3 py-1 text-caption font-bold" :class="isCompleted
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-tertiary-100 text-tertiary-800'
                    ">
                    {{ isCompleted ? "Preparado" : "En preparación" }}
                </span>
            </div>

            <!-- Líneas de la comanda -->
            <div class="mt-4">
                <p class="mb-2 text-caption font-bold uppercase tracking-wider text-neutral-500">
                    Detalle de preparación
                </p>

                <ul v-if="orderLines.length > 0" class="space-y-2">
                    <li v-for="line in orderLines" :key="line.key"
                        class="flex items-start justify-between gap-3 rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 py-2">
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
                    class="rounded-xl bg-neutral-50 px-3 py-2 text-caption text-neutral-500 border border-neutral-200/80">
                    Sin detalle de ítems en la respuesta.
                </p>
            </div>
        </div>

        <!-- Pie de tarjeta -->
        <div class="mt-4 flex flex-col gap-3 border-t border-neutral-200 pt-3">
            <button v-if="!isCompleted" type="button"
                class="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-label font-bold text-neutral-50 shadow-sm transition-colors hover:bg-primary-700 active:bg-primary-800 "
                @click="handleCompleteOrder()">
                <Check :size="18" />
                Marcar como terminada
            </button>

            <button v-else type="button"
                class="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-50 px-4 py-2.5 text-label font-bold text-secondary-800 shadow-sm transition-colors hover:border-tertiary-500 hover:bg-tertiary-50 hover:text-tertiary-700 active:bg-tertiary-800"
                @click="handleUncompleteOrder()">
                <RotateCcw :size="18" />
                Marcar como pendiente
            </button>
        </div>
    </article>
</template>