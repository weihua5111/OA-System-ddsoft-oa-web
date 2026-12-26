<script setup lang="ts">
// 20261225-chenweihua：内控审计统一面板（规范 §4.1 / §4.2：表面色 + 1px 浅边 + 6px 圆角 + 16px 20px 内边距）。
// 头部 15px/600 标题 + 1px 分隔线，标题与内容间距 12px；右侧只放口径说明文字或一个文字链。
defineProps<{ title: string; extra?: string }>();
</script>

<template>
  <section class="pc">
    <header class="pc-head">
      <h3 class="pc-title">{{ title }}</h3>
      <div class="pc-extra">
        <slot name="extra">
          <span v-if="extra" class="pc-extra-text" :title="extra">{{ extra }}</span>
        </slot>
      </div>
    </header>
    <div class="pc-body"><slot /></div>
  </section>
</template>

<style scoped>
.pc {
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
}
.pc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.pc-title {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--pv-text);
  white-space: nowrap;
}
.pc-extra {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 1 auto;
}
.pc-extra-text {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.pc-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
