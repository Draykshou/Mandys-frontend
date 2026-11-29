<script setup lang="ts">
import { ArrowLeft, ClipboardList } from 'lucide-vue-next'

</script>

<template>
  <main class="min-h-screen bg-neutral-100 px-4 py-8 text-secondary-800 sm:py-12">
    <div class="mx-auto max-w-3xl">
      <RouterLink to="/" class="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-800">
        <ArrowLeft :size="17" /> Volver al menú
      </RouterLink>
      <section class="rounded-2xl border border-neutral-200 bg-neutral-50 p-7 sm:p-10">
        <span class="flex h-12 w-12 items-center justify-center rounded-full bg-primary-100 text-primary-700">
          <ClipboardList :size="24" />
        </span>
        <h1 class="mt-5 text-3xl font-bold text-secondary-900">Historial de pedidos</h1>
        <p class="mt-3 text-sm leading-relaxed text-secondary-600">
          El backend todavía no expone una consulta de historial para clientes. Sus rutas actuales de consulta de pedidos están limitadas a personal de sucursal, así que esta pantalla no puede mostrar pedidos de tu cuenta todavía.
        </p>
        <p class="mt-3 text-sm text-secondary-600">
          Cuando la API agregue una ruta para consultar los pedidos propios del cliente, podremos conectarla aquí.
        </p>
        <RouterLink to="/" class="mt-7 inline-flex rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white hover:bg-primary-700">
          Explorar el menú
        </RouterLink>
      </section>
    </div>
  </main>
</template>
