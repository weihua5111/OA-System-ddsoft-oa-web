<script setup lang="ts">
// 20261114-chenweihua：价盘一致性整改面板——把数据层校验出的异常按 SKU 聚合并支持定位到清单行。
// 依赖：demo/pricebook（consistencyIssues）。被依赖：pricebook.vue。
// 约束：异常判定口径全部来自数据层 consistencyIssuesOf，本组件只做展示与定位，不重复实现规则。
import { computed } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { consistencyIssues } from '../demo/pricebook';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{ locateId?: string }>();
const emit = defineEmits<{ (e: 'locate', priceId: string): void }>();

const issues = computed(() => consistencyIssues());
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：校验口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">价盘一致性校验（{{ issues.length }} 个异常 SKU）</h3>
      <PvHelpTip>
        为什么必须校验：层级倒挂会让渠道拿货比目录价还贵、授权价失去意义；促销价击穿授权价下限等于向非授权渠道串货供价；
        过期仍生效、促销缺期、未绑政策都会直接造成结算争议。历史异常列在这里整改，新建与变更动作在入口就拦截同类问题。
      </PvHelpTip>
    </div>
    <div v-if="!issues.length" class="ok-line">全部价盘通过一致性校验，无待整改异常。</div>
    <div v-for="x in issues" :key="x.price.id" class="issue-row" :class="{ active: x.price.id === props.locateId }">
      <div class="issue-head">
        <strong>{{ x.price.sku }}</strong>
        <span class="issue-product">{{ x.price.product }}</span>
        <NButton size="tiny" quaternary type="primary" @click="emit('locate', x.price.id)">定位到清单</NButton>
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
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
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
