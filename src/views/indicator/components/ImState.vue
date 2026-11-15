<script setup lang="ts">
/**
 * 指标在线动态监测 — 统一状态占位（规划文档 FE-P0-14 / H6·I3）
 *
 * 依赖：naive-ui NSkeleton / NEmpty / NResult
 * 被依赖：模块内异步区块（加载 / 空 / 出错 / 无权限）
 * 约束：① 四态样式统一，模块内不再各写各的空态；② 文案必须说清"为什么空"和"下一步做什么"，
 *       不出现"暂无数据"这种无信息量文案；③ 不做入场动画，只用骨架屏占位。
 */
withDefaults(
  defineProps<{
    /** loading=骨架屏 / empty=空 / error=出错 / forbidden=无权限 */
    status: 'loading' | 'empty' | 'error' | 'forbidden';
    /** 主文案 */
    text?: string;
    /** 补充说明 */
    hint?: string;
    /** 骨架屏行数 */
    rows?: number;
  }>(),
  { text: '', hint: '', rows: 3 }
);
</script>

<template>
  <div class="im-state">
    <template v-if="status === 'loading'">
      <NSkeleton text :repeat="rows" />
    </template>
    <template v-else-if="status === 'forbidden'">
      <NResult
        status="403"
        :title="text || '没有访问权限'"
        :description="hint || '当前角色无权查看该内容，请联系管理员授权。'"
      />
    </template>
    <template v-else-if="status === 'error'">
      <NResult
        status="500"
        :title="text || '数据加载失败'"
        :description="hint || '请稍后重试，或切换到演示数据继续查看。'"
      />
    </template>
    <template v-else>
      <!-- NEmpty 有默认插槽时不再渲染 description，主文案必须自己写进插槽 -->
      <NEmpty>
        <div class="im-state__desc">
          <span class="im-state__title">{{ text || '没有符合条件的数据' }}</span>
          <span v-if="hint" class="im-state__hint">{{ hint }}</span>
        </div>
      </NEmpty>
    </template>
  </div>
</template>

<style scoped>
.im-state {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px 12px;
}

.im-state__desc {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.im-state__title {
  font-size: 13px;
  color: rgb(var(--base-text-color) / 0.85);
}

.im-state__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
