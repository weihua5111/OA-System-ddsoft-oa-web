<script setup lang="ts">
import { ref } from 'vue';

interface Props {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'warning' | 'info' | 'error' | 'success';
}

const props = withDefaults(defineProps<Props>(), {
  title: '提示',
  confirmText: '确定',
  cancelText: '取消',
  type: 'warning'
});

const emit = defineEmits<{
  confirm: [];
  cancel: [];
}>();

const visible = ref(false);

const handleConfirm = () => {
  visible.value = false;
  emit('confirm');
};

const handleCancel = () => {
  visible.value = false;
  emit('cancel');
};

const show = () => {
  visible.value = true;
};

defineExpose({ show });
</script>

<template>
  <!-- 蒙版直接 Teleport 到 body，确保脱离父组件层叠上下文 -->
  <Teleport to="body">
    <Transition name="design-confirm-fade">
      <div
        v-if="visible"
        class="design-confirm-overlay"
        role="button"
        tabindex="0"
        @click.self="handleCancel"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="design-confirm-box">
          <div class="design-confirm-header">
            <span class="design-confirm-title">{{ title }}</span>
            <span
              class="design-confirm-close"
              role="button"
              tabindex="0"
              @click="handleCancel"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              &times;
            </span>
          </div>
          <div class="design-confirm-content">{{ message }}</div>
          <div class="design-confirm-btns">
            <button class="design-confirm-btn design-confirm-btn-default" @click="handleCancel">
              {{ cancelText }}
            </button>
            <button class="design-confirm-btn design-confirm-btn-primary" @click="handleConfirm">
              {{ confirmText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.design-confirm-overlay {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 9999999 !important;
  display: flex;
  align-items: center;
  justify-content: center;
}

.design-confirm-box {
  width: 420px;
  max-width: 90vw;
  background-color: #fff;
  border-radius: 4px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
}

.design-confirm-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.design-confirm-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.design-confirm-close {
  font-size: 20px;
  color: #909399;
  cursor: pointer;
  line-height: 1;
}

.design-confirm-close:hover {
  color: #409eff;
}

.design-confirm-content {
  font-size: 14px;
  line-height: 1.6;
  color: #606266;
  margin-bottom: 20px;
}

.design-confirm-btns {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.design-confirm-btn {
  padding: 10px 20px;
  font-size: 14px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.design-confirm-btn-default {
  background-color: #fff;
  color: #606266;
  border-color: #dcdfe6;
}

.design-confirm-btn-default:hover {
  color: #409eff;
  border-color: #c6e2ff;
}

.design-confirm-btn-primary {
  background-color: #409eff;
  color: #fff;
  border-color: #409eff;
}

.design-confirm-btn-primary:hover {
  background-color: #66b1ff;
  border-color: #66b1ff;
}

/* 过渡动画 */
.design-confirm-fade-enter-active,
.design-confirm-fade-leave-active {
  transition: opacity 0.2s ease;
}

.design-confirm-fade-enter-from,
.design-confirm-fade-leave-to {
  opacity: 0;
}
</style>
