<!-- ActionButton.vue -->
<script setup lang="ts">
import type { Component } from 'vue'

type ButtonVariant = 'neutral' | 'primary' | 'secondary'

interface Props {
  label: string
  icon?: Component
  variant?: ButtonVariant
  width?: string
  iconSize?: number
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'neutral',
  width: 'w-36',
  iconSize: 20,
  disabled: false
})

const emit = defineEmits<{
  click: []
}>()

const variants: Record<ButtonVariant, string> = {
  neutral: `
    bg-neutral-50 text-secondary-900 border border-neutral-300
    hover:border-primary-600 hover:text-primary-600
    active:bg-primary-100 active:border-primary-700 active:text-primary-700
  `,

  primary: `
    bg-primary-600 text-neutral-50
    hover:bg-neutral-50 hover:border hover:border-primary-600 hover:text-primary-600
    active:bg-primary-200 active:border-primary-700 active:text-primary-700
  `,

  secondary: `
    bg-secondary-900 text-neutral-50
    hover:bg-neutral-50 hover:border hover:border-secondary-900 hover:text-secondary-900
    active:bg-secondary-200 active:border-secondary-700 active:text-secondary-700
  `
}

const iconVariants: Record<ButtonVariant, string> = {
  neutral: `
    text-secondary-900
    group-hover:text-primary-600
    group-active:text-primary-700
  `,

  primary: `
    text-neutral-50
    group-hover:text-primary-600
    group-active:text-primary-700
  `,

  secondary: `
    text-neutral-50
    group-hover:text-secondary-900
    group-active:text-secondary-700
  `
}
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    :class="[
      'group flex flex-row gap-2 items-center justify-center rounded-xl p-2',
      width,
      'text-xl shadow-sm transition-all duration-300',
      disabled
        ? 'opacity-40 cursor-not-allowed shadow-none'
        : 'hover:shadow-md active:shadow-md',
      variants[variant]
    ]"
    @click="emit('click')"
  >
    <component
      v-if="icon"
      :is="icon"
      :size="iconSize"
      :class="[
        iconVariants[variant],
        'transition-colors duration-300'
      ]"
    />

    {{ label }}
  </button>
</template>