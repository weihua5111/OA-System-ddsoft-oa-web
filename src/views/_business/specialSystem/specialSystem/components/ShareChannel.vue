<script setup lang="ts">
/**
 * 分享渠道组件
 * 显示单个分享渠道按钮
 */
import { defineOptions } from 'vue';

const props = defineProps<Props>();

const emit = defineEmits<{
  click: [id: string];
}>();

defineOptions({ name: 'ShareChannel' });

interface Props {
  id: string;
  name: string;
  icon: string;
  color: string;
}

function handleClick() {
  emit('click', props.id);
}
</script>

<template>
  <div
    class="share-channel"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <div class="share-icon" :style="{ backgroundColor: color }">
      <img v-if="icon.startsWith('/')" :src="icon" :alt="name" />
      <span v-else class="icon-text">{{ name.charAt(0) }}</span>
    </div>
    <span class="share-name">{{ name }}</span>
  </div>
</template>

<style scoped>
.share-channel {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 70px;
  margin: 0 6px 20px;
  cursor: pointer;
  transition: transform 0.2s;
}

.share-channel:hover {
  transform: scale(1.05);
}

.share-icon {
  width: 54px;
  height: 54px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
  overflow: hidden;
}

.share-icon img {
  width: 28px;
  height: 28px;
}

.icon-text {
  font-size: 24px;
  color: #fff;
  font-weight: 600;
}

.share-name {
  font-size: 12px;
  color: #343433;
  text-align: center;
}
</style>
