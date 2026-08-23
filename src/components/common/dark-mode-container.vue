<script setup lang="ts">
defineOptions({ name: 'DarkModeContainer' });

interface Props {
  inverted?: boolean;
}

defineProps<Props>();
</script>

<template>
  <div class="bg-container text-base-text transition-300" :class="{ 'bg-inverted text-#1f1f1f': inverted }">
    <slot></slot>
  </div>
</template>

<style scoped>
.bg-container {
	background-color: rgba(255, 255, 255, 1);
	border: 1px solid rgba(245, 247, 250, 1);
	border-image: none;
	border-top-color: rgba(245, 247, 250, 1);
	border-right-width: 0;
	border-right-color: rgba(0, 0, 0, 0);
	border-right-style: none;
	border-bottom-width: 0;
	border-bottom-color: rgba(0, 0, 0, 0);
	border-bottom-style: none;
	border-left-width: 0;
	border-left-color: rgba(0, 0, 0, 0);
	border-left-style: none;
}
</style>
