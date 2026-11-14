<script setup lang="ts">
// 20261114-chenweihua：授权结构一致性整改面板——把数据层校验出的异常按授权聚合并支持定位到清单行。
// 依赖：demo/authorization（authIssues / partnerName）。被依赖：authorization.vue。
// 约束：异常判定口径全部来自数据层 authIssuesOf，本组件只做展示与定位，不重复实现规则。
import { computed } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { authIssues, partnerName } from '../demo/authorization';

const props = defineProps<{ locateId?: string }>();
const emit = defineEmits<{ (e: 'locate', authId: string): void }>();

const issues = computed(() => authIssues());
</script>

<template>
  <section class="panel">
    <h3 class="p-title">授权结构一致性校验（{{ issues.length }} 条异常授权）</h3>
    <p class="p-desc">
      为什么必须校验：过期仍标「生效中」会让渠道凭失效授权继续下单；零额度是录入事故，任何下单都会超额。
      历史异常列在这里整改，新建授权与续期动作在入口就拦截同类问题。
    </p>
    <div v-if="!issues.length" class="ok-line">全部授权通过结构校验，无待整改异常。</div>
    <div v-for="x in issues" :key="x.auth.id" class="issue-row" :class="{ active: x.auth.id === props.locateId }">
      <div class="issue-head">
        <strong>{{ x.auth.authNo }}</strong>
        <span class="issue-product">{{ partnerName(x.auth.partnerId) }}</span>
        <NButton size="tiny" quaternary type="primary" @click="emit('locate', x.auth.id)">定位到清单</NButton>
      </div>
      <div class="issue-tags">
        <NTag v-for="msg in x.issues" :key="msg" size="small" type="error" :bordered="false">{{ msg }}</NTag>
      </div>
    </div>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.ok-line {
  font-size: 13px;
  color: var(--pv-success);
  padding: 8px 0;
}
.issue-row {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 10px 12px;
  margin-bottom: 8px;
}
.issue-row.active {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.issue-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--pv-text);
}
.issue-product {
  color: var(--pv-muted);
}
.issue-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
