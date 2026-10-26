<script setup lang="ts">
/**
 * 可拖动弹窗组件
 * 基于 NModal 实现可拖动效果
 */
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { NButton, NModal, NSpace } from 'naive-ui';
import { $t } from '@/locales';

const props = defineProps<{
  visible: boolean;
  title: string;
  width?: number | string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

const modalRef = ref<InstanceType<typeof NModal> | null>(null);
const dialogRef = ref<HTMLElement | null>(null);
const headerRef = ref<HTMLElement | null>(null);
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });

function handleMousedown(e: MouseEvent) {
  if (!headerRef.value || !dialogRef.value) return;

  const header = headerRef.value;
  const dialog = dialogRef.value;

  // 检查是否点击的是标题栏区域
  const target = e.target as HTMLElement;
  if (!header.contains(target) && target !== header) return;

  isDragging.value = true;
  const rect = dialog.getBoundingClientRect();
  dragOffset.value = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };

  document.addEventListener('mousemove', handleMousemove);
  document.addEventListener('mouseup', handleMouseup);
}

function handleMousemove(e: MouseEvent) {
  if (!isDragging.value || !dialogRef.value) return;

  const x = e.clientX - dragOffset.value.x;
  const y = e.clientY - dragOffset.value.y;

  dialogRef.value.style.left = `${x}px`;
  dialogRef.value.style.top = `${y}px`;
}

function handleMouseup() {
  isDragging.value = false;
  document.removeEventListener('mousemove', handleMousemove);
  document.removeEventListener('mouseup', handleMouseup);
}

onUnmounted(() => {
  document.removeEventListener('mousemove', handleMousemove);
  document.removeEventListener('mouseup', handleMouseup);
});
</script>

<script lang="ts"></script>

<template>
  <NModal
    ref="modalRef"
    :show="visible"
    preset="card"
    :title="title"
    :width="width || 800"
    :mask-closable="false"
    :block-scroll="false"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header>
      <div ref="headerRef" class="draggable-header">
        <span>{{ title }}</span>
      </div>
    </template>

    <div ref="dialogRef" class="draggable-dialog-content">
      <slot />
    </div>

    <template #footer>
      <slot name="footer">
        <NSpace justify="end">
          <NButton @click="emit('update:visible', false)">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary">{{ $t('portal.common.ok') }}</NButton>
        </NSpace>
      </slot>
    </template>
  </NModal>
</template>

<style scoped>
.draggable-header {
  cursor: move;
  user-select: none;
  display: flex;
  align-items: center;
}

.draggable-dialog-content {
  position: relative;
}
</style>
