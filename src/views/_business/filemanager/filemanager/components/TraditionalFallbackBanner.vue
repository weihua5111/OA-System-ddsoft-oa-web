<script setup lang="ts">
/**
 * 传统视图兜底提示条（20261228-chenweihua）：过渡阶段保留完整人工操作，
 * 提供低权重提示与返回 AI 原生入口，不读写业务状态、不改变传统页权限口径。
 */
import { useRouter } from 'vue-router';

defineOptions({ name: 'TraditionalFallbackBanner' });

const router = useRouter();

function backToAi(): void {
  router.push('/filemanager/filemanager').catch(() => undefined);
}
</script>

<template>
  <div class="fm-trad-banner" role="status" data-testid="filemanager-traditional-banner">
    <span>当前为传统视图（人工兜底），上传、分享、权限与回收站均可完整办理。</span>
    <button type="button" class="fm-trad-back" data-testid="filemanager-back-ai" @click="backToAi">
      返回 AI 原生
    </button>
  </div>
</template>

<style scoped>
.fm-trad-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line-color);
  background: var(--fill-2);
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.5;
}
.fm-trad-back {
  flex: 0 0 auto;
  height: 24px;
  padding: 0 10px;
  border: 1px solid rgb(var(--primary-color));
  border-radius: 5px;
  background: transparent;
  color: rgb(var(--primary-color));
  font-size: 11.5px;
  cursor: pointer;
}
.fm-trad-back:hover {
  background: rgb(var(--primary-color));
  color: #fff;
}
</style>
