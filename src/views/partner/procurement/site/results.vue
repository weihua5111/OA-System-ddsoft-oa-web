<script setup lang="ts">
// 20261115-mavis：对外结果公示列表（中标候选人、公示期、异议数量）。
// 依赖：demo/procurement-portal.ts（publicResults）、components/PqSiteShell.vue。
// 被依赖：路由 /procurement/results。
// 约束：只展示公示信息，不展示废标原因与评审明细；公示剩余天数按公示截止日计算。
import { computed, ref } from 'vue';
import { publicResults } from '../../demo/procurement-portal';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteResults' });

const keyword = ref('');

const results = computed(() => {
  const q = keyword.value.trim();
  const all = publicResults();
  if (!q) return all;
  return all.filter(r => `${r.projectName}${r.lotTitle}${r.candidateName}`.includes(q));
});

/** 公示状态的中文口径（与内部状态机一致） */
function statusText(status: string): string {
  const map: Record<string, string> = {
    approving: '待审批',
    approved: '已批准',
    notified: '已通知',
    publicity: '公示中',
    objected: '异议处理中',
    archived: '已归档'
  };
  return map[status] ?? status;
}

function statusTagType(status: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'publicity') return 'info';
  if (status === 'archived') return 'success';
  if (status === 'objected') return 'warning';
  if (status === 'approving') return 'default';
  return 'success';
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>结果公示</h1>
        <p>中标候选人公示期不少于 3 日，公示期内可提出异议</p>
      </header>

      <section class="filters">
        <NInput
          :value="keyword"
          placeholder="搜索项目、标段或中标候选人"
          clearable
          @update:value="(v: unknown) => (keyword = v as string)"
        />
      </section>

      <section class="list-wrap">
        <div v-if="results.length" class="list">
          <div v-for="r in results" :key="r.awardId" class="item">
            <div class="item-main">
              <div class="item-title">{{ r.projectName }}</div>
              <div class="item-sub">{{ r.lotTitle }}</div>
              <div class="item-meta">
                <span>中标候选人：{{ r.candidateName }}</span>
                <span v-if="r.publicityStart">公示起：{{ r.publicityStart.slice(0, 10) }}</span>
                <span v-if="r.publicityEnd">公示止：{{ r.publicityEnd.slice(0, 10) }}</span>
                <span v-if="r.objectionCount">异议 {{ r.objectionCount }} 条</span>
              </div>
            </div>
            <div class="item-side">
              <NTag size="small" :bordered="false" :type="statusTagType(r.status)">
                {{ statusText(r.status) }}
              </NTag>
              <div v-if="r.daysLeft > 0" class="left">剩余 {{ r.daysLeft }} 天</div>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无公示记录" class="empty" />
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  gap: 8px;
  padding: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.filters .n-input {
  flex: 1 1 auto;
  max-width: 360px;
}
.list-wrap {
  padding: 4px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.list {
  display: flex;
  flex-direction: column;
}
.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.item:last-child {
  border-bottom: 0;
}
.item-main {
  min-width: 0;
}
.item-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-faint);
}
.item-side {
  flex: 0 0 auto;
  text-align: right;
}
.left {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.empty {
  padding: 32px 0;
}
</style>
