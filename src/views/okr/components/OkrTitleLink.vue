<script setup lang="ts">
/**
 * OKR 标题跳转链接
 *
 * 20261010-chenweihua:全站凡是展示 OKR 标题的地方都套这个组件，
 * 跳转规则只在这里写一份 —— 散落在各页面的 router.push 迟早会出现
 * 「某个页面忘了接」或「参数拼错」的漏网之鱼。
 *
 * 同时承担可访问性：渲染真实 <a href>，浏览器因此自带
 * 「复制链接地址」「在新标签打开」等原生右键菜单，
 * 手写 div+click 做不到这一点。
 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';

const props = withDefaults(
  defineProps<{
    /** Objective ID 或 KR ID，决定跳哪个详情页 */
    id: string;
    /** 展示文本，通常是 title 字段 */
    label: string;
    /** 目标类型；默认 objective */
    type?: 'objective' | 'kr';
    /** 传给 DOM 的 class，便于页面按需覆盖排版 */
    linkClass?: string;
  }>(),
  { type: 'objective', linkClass: '' }
);

const router = useRouter();

const targetPath = computed(() => (props.type === 'kr' ? '/okr/key-result/detail' : '/okr/objective/detail'));

/** 空id 不渲染链接，避免跳到详情页再被兜底逻辑改成另一个目标（点了却没到想去的地方） */
const clickable = computed(() => Boolean(props.id));

function go(): void {
  if (!clickable.value) return;
  router.push({ path: targetPath.value, query: { id: props.id } });
}
</script>

<template>
  <a
    v-if="clickable"
    class="okr-title-link"
    :class="[linkClass]"
    :href="`${targetPath}?id=${encodeURIComponent(id)}`"
    @click.prevent="go"
  >
    <slot>{{ label }}</slot>
  </a>
  <!-- 无 id 时退回纯文本，避免出现「点了没反应」的假链接 -->
  <span v-else :class="linkClass">
    <slot>{{ label }}</slot>
  </span>
</template>

<style scoped>
.okr-title-link {
  color: var(--okr-text);
  cursor: pointer;
  text-decoration: none;
  /* 键盘 Tab 到这里时必须有可见反馈，否则键盘用户无法知道这里可点 */
  border-radius: 2px;
  transition: color 0.15s ease;
}

.okr-title-link:hover {
  color: var(--okr-primary, #18a058);
  text-decoration: underline;
}

.okr-title-link:focus-visible {
  outline: 2px solid var(--okr-primary, #18a058);
  outline-offset: 2px;
}
</style>
