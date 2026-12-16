<script setup lang="ts">
/**
 * 预览 / 运行态的页级访问闸门：隐藏页不给进、带口令页先输密码。
 *
 * 依赖：core/pageAccess（判定 / 会话放行 / 摘要比对）、core/promptText
 * 被依赖：preview/index.vue
 * 约束：
 *   1. 纯展示 + 索取口令，不读 store —— 放行与否由宿主用同一个 resolvePageAccess 决定，
 *      两处判定共用一份模块级 unlocked 表，不会出现「遮罩还在、交互已开」的错位；
 *   2. 宿主在未放行时不渲染画布内容（v-if 而非遮挡）：隐藏页的节点仍在文档里，
 *      用不透明遮罩盖住仍会留在 DOM 中被读到，等于没拦；
 *   3. 口令只在前端比对摘要，属「防误看」而非加密边界（预览包本身含页内容）。
 * 20261216-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { promptStudioText } from '../core/promptText';
import { markPageUnlocked, matchPagePassword, resolvePageAccess } from '../core/pageAccess';
import type { StudioPage } from '../types';

const props = defineProps<{ page: StudioPage | null }>();

defineOptions({ name: 'StudioPreviewAccessGate' });

const asking = ref(false);
const denied = ref('');
const state = computed(() => resolvePageAccess(props.page ?? undefined));

const blockText = computed(() => {
  const name = props.page?.name ?? '该页面';
  return state.value === 'hidden' ? `「${name}」已隐藏，无法访问` : `「${name}」需要访问密码`;
});

/** 校验通过写进会话放行表，宿主的 resolvePageAccess 立即重算、遮罩自动消失 */
function requestPassword() {
  const page = props.page;
  if (!page?.accessHash || asking.value) return;
  asking.value = true;
  denied.value = '';
  promptStudioText({
    title: `输入「${page.name}」的访问密码`,
    placeholder: '访问密码',
    secret: true,
    okText: '进入'
  }).then(result => {
    asking.value = false;
    if (result.value === null) return;
    if (matchPagePassword(page.accessHash, result.value)) {
      markPageUnlocked(page.id);
      return;
    }
    denied.value = '密码不正确，请重试';
  });
}

// 换页 / 改口令态时重问并清掉上一轮的错误文案
watch(
  () => [props.page?.id, state.value] as const,
  () => {
    denied.value = '';
    if (state.value === 'password') requestPassword();
  },
  { immediate: true }
);
</script>

<template>
  <div class="studio-canvas__state" role="alert">
    <p class="studio-gate__line">
      <span class="studio-gate__icon" :class="state === 'hidden' ? 'i-lucide-eye-off' : 'i-lucide-key-round'" />
      {{ blockText }}
    </p>
    <p v-if="denied" class="studio-gate__denied">{{ denied }}</p>
    <button
      v-if="state === 'password'"
      class="studio-text-btn"
      type="button"
      :disabled="asking"
      @click="requestPassword"
    >
      输入密码
    </button>
  </div>
</template>
