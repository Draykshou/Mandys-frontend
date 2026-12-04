<script lang="ts" setup>
// UI externa
import AppHeader from '@/components/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar.vue'

</script>

<template>
  <AppHeader/>
  <div class="flex h-screen bg-neutral-100 text-secondary-800 pt-16">
    <AppSidebar/>

    <div class="overflow-hidden mx-auto">

      <main class="flex justify-center gap-8 overflow-y-auto p-8">
        
      </main>
    </div>
  </div>
</template>