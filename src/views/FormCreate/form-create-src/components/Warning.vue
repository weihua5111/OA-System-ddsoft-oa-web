<script>
import { defineComponent } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

export default defineComponent({
  name: 'Warning',
  props: {
    tooltip: String
  },
  computed: {
    // tooltip 可能来自大模型返回或配置化内容，允许内嵌 HTML；
    // 先消毒再进 v-html，避免把脚本执行权交给内容来源
    safeTooltip() {
      return sanitizeRichTextHtml(this.tooltip);
    }
  },
  data() {
    return {};
  }
});
</script>

<template>
  <ElTooltip effect="dark" placement="top-start" popper-class="_fd-warning-pop">
    <template #content>
      <!-- eslint-disable-next-line v-html-sanitize/require-sanitized-v-html -- safeTooltip 为 computed，内部已消毒 -->
      <span v-html="safeTooltip"></span>
    </template>
    <template v-if="$slots.default">
      <span class="_fd-warning-text">
        <slot></slot>
      </span>
    </template>
    <template v-else>
      <i class="fc-icon icon-question"></i>
    </template>
  </ElTooltip>
</template>

<style>
._fd-warning-pop {
  max-width: 400px;
}

._fd-warning-text {
  text-decoration: underline;
  text-decoration-style: dashed;
  text-underline-offset: 3px;
  cursor: help;
}
</style>
