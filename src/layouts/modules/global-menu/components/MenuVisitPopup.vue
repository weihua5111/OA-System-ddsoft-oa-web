<script setup lang="ts">
/**
 * 菜单访问弹框展示宿主
 *
 * 依赖：global-menu/composables/use-menu-visit-popup 的模块级状态。
 * 被依赖：App.vue 挂载一次，覆盖所有布局与独立页。
 * 约束：遮罩与 ESC 不允许关闭（需求要求保留手动关闭按钮+倒计时自动关，误触关闭会漏看通知）。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NModal, NSpace, NText } from 'naive-ui';
import { safeOpenUrl } from '@/utils/safeUrl';
import { closeMenuVisitPopup, menuVisitPopupState } from '../composables/use-menu-visit-popup';

/** 剩余秒数；0 表示未开启倒计时或倒计时已结束 */
const remaining = ref(0);
let timer: ReturnType<typeof setInterval> | null = null;

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

/** 每次命中都重新起算倒计时，避免复用的弹框沿用上一次的剩余时间 */
function startCountdown() {
  stopTimer();
  const seconds = Number(menuVisitPopupState.autoClose);
  const validSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  remaining.value = validSeconds;
  if (validSeconds === 0) {
    return;
  }
  timer = setInterval(() => {
    remaining.value -= 1;
    if (remaining.value <= 0) {
      stopTimer();
      closeMenuVisitPopup();
    }
  }, 1000);
}

watch(
  () => menuVisitPopupState.tick,
  () => {
    if (menuVisitPopupState.visible) {
      startCountdown();
    }
  }
);

watch(
  () => menuVisitPopupState.visible,
  visible => {
    if (!visible) {
      stopTimer();
    }
  }
);

onBeforeUnmount(stopTimer);

const closeText = computed(() => (remaining.value > 0 ? `关闭（${remaining.value}s）` : '关闭'));

/** 固定宽度：需求要求固定宽度弹框，与页面宽度无关 */
const popupStyle = { width: '520px' };

function openDetail() {
  if (menuVisitPopupState.url) {
    safeOpenUrl(menuVisitPopupState.url, '_blank');
  }
}

/**
 * 统一收敛关闭动作。
 *
 * 右上角关闭按钮（若主题开启）也走这里；否则 :show 单向绑定会让它点了没反应，看起来像坏掉。
 */
function handleShowChange(show: boolean) {
  if (!show) {
    closeMenuVisitPopup();
  }
}
</script>

<template>
  <NModal
    :show="menuVisitPopupState.visible"
    preset="card"
    title="提示"
    :style="popupStyle"
    :mask-closable="false"
    :close-on-esc="false"
    @update:show="handleShowChange"
  >
    <div class="menu-visit-popup__body">
      <NText class="menu-visit-popup__text">{{ menuVisitPopupState.text }}</NText>
      <NButton v-if="menuVisitPopupState.url" text type="primary" @click="openDetail">查看详情</NButton>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="closeMenuVisitPopup">{{ closeText }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.menu-visit-popup__body {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  /* 弹框文字按用户输入的换行展示，避免长段文字挤成一行 */
  white-space: pre-wrap;
  line-height: 1.7;
}

.menu-visit-popup__text {
  white-space: pre-wrap;
}
</style>
