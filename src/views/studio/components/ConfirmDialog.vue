<script setup lang="ts">
/**
 * 通用二次确认对话框。
 *
 * 依赖：../composables/useFocusTrap、styles/studio.css 的 .studio-cheat-sheet 遮罩基类
 * 被依赖：index.vue（删除项目）
 *
 * 约束：
 *   1. 必须 Teleport 到 body：Studio 首页的卡片容器带 overflow，留在里面会被裁掉。
 *   2. 遮罩类名沿用 .studio-cheat-sheet，令牌块（--st-*）挂在它上面，
 *      换别的类名 Teleport 出去就读不到令牌，退化成硬编码色。
 *      （20260930 排过一次这个坑：全局覆盖层忘了 Teleport，位置计算全是 0×0）
 *   3. 打开时把焦点放到「取消」而不是「确认」：这是危险操作，
 *      让 Enter 落到不删的那一边，要删必须 Tab 或点一下，代价极小。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useFocusTrap } from '../composables/useFocusTrap';
import { usePrefsStore } from '../stores';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    /** 补充说明，通常写「不可撤销」这类后果提示 */
    message?: string;
    confirmText?: string;
    cancelText?: string;
    /** 危险操作（删除）：确认按钮转红，和普通确认区分开 */
    danger?: boolean;
    /** 请求进行中：按钮禁用并换文案，防连点 */
    pending?: boolean;
  }>(),
  {
    message: '',
    confirmText: '确定',
    cancelText: '取消',
    danger: false,
    pending: false
  }
);

const emit = defineEmits<{
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'StudioConfirmDialog' });

const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

const panelRef = ref<HTMLElement | null>(null);
const cancelRef = ref<HTMLButtonElement | null>(null);
const openRef = computed(() => props.open);

useFocusTrap(panelRef, openRef);

watch(openRef, open => {
  if (open) nextTick(() => cancelRef.value?.focus());
});

function cancel() {
  if (props.pending) return;
  emit('cancel');
}

function confirm() {
  if (props.pending) return;
  emit('confirm');
}

function onOverlayClick(event: MouseEvent) {
  if (event.target === event.currentTarget) cancel();
}

function onOverlayKeydown(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    cancel();
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="studio-cheat-sheet"
      :data-theme="resolvedTheme"
      role="presentation"
      @click="onOverlayClick"
      @keydown="onOverlayKeydown"
    >
      <div
        ref="panelRef"
        class="studio-cheat-sheet__panel studio-confirm"
        role="alertdialog"
        aria-modal="true"
        :aria-label="title"
        @click.stop
      >
        <h2 class="studio-confirm__title">{{ title }}</h2>
        <p v-if="message" class="studio-confirm__body">{{ message }}</p>
        <div class="studio-confirm__actions">
          <button ref="cancelRef" type="button" class="studio-text-btn" :disabled="pending" @click="cancel">
            {{ cancelText }}
          </button>
          <button
            type="button"
            class="studio-text-btn"
            :class="danger ? 'is-danger-solid' : 'is-primary'"
            :disabled="pending"
            @click="confirm"
          >
            {{ pending ? '处理中…' : confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.studio-confirm {
  width: min(360px, 92vw);
  padding: 16px 18px 14px;
}

.studio-confirm__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.studio-confirm__body {
  margin: 8px 0 0;
  font-size: var(--st-font-size-sm, 12px);
  line-height: 1.6;
  /* 原先写的是 --st-text-secondary，这个变量全表从未定义，于是回落到硬编码
     #64748b：深色主题下也不跟着切换，12px 正文对比度约 3.6:1，不达 AA 的 4.5:1。
     改用令牌块里真实存在的 --st-text-2（浅色 4.6:1 / 深色 7.4:1）。 */
  color: var(--st-text-2);
}

.studio-confirm__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 16px;
}

/* 危险动作的实心红：Studio 只在这里出现一次实心按钮，不扩散到别处 */
.studio-confirm .studio-text-btn.is-danger-solid {
  color: #ffffff;
  background: #d92d20;
  border-color: #d92d20;
}

.studio-confirm .studio-text-btn.is-danger-solid:hover:not(:disabled) {
  background: #b42318;
  border-color: #b42318;
}
</style>
