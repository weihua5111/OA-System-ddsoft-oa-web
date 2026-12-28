<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 周期预约规则说明卡：口径与后端周期展开/跳过结果契约一致。
 */
import RsvIcon from '../components/RsvIcon.vue';

defineProps<{
  maxCount: number;
}>();
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="book" :size="16" />
        规则说明
      </span>
    </div>
    <div class="rsv-panel__body">
      <ul class="rules">
        <li>周期模式与所选星期决定每期落在哪一天，系统从开始日期向后展开。</li>
        <li>单次最多生成 {{ maxCount }} 期；选择结束日期时会按结束日期折算期数。</li>
        <li>遇不可约日期或名额已满会被跳过，并在提交结果中逐条列出原因。</li>
        <li>周期预约会生成多张独立子单，可在「我的预约」中查看与操作。</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.rules {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
</style>
