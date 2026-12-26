<script setup lang="ts">
// 20261114-chenweihua：门户工作台——身份卡 + 待办清单 + 置顶公告；待办口径全部取 portalMetrics 与域内派生函数，不另建统计。
import { computed } from 'vue';
import { certLevelLabel } from '../demo/opportunity';
import {
  ecoCertsOf,
  enrollmentsOf,
  inquiriesOf,
  isEnrollmentExpired,
  isQuoteExpired,
  partnerName,
  portalMetrics,
  ptdb
} from '../demo/portal';
import PvHelpTip from './PvHelpTip.vue';

const emit = defineEmits<{ locate: [key: string] }>();

const pid = computed(() => ptdb.partnerId);
const metrics = computed(() => portalMetrics(pid.value));
const ecoCert = computed(() => ecoCertsOf(pid.value).find(c => c.status === 'active') ?? null);

interface TodoItem {
  key: string;
  text: string;
  count: number;
}
const todos = computed<TodoItem[]>(() => {
  const m = metrics.value;
  const quoteReady = inquiriesOf(pid.value).filter(x => x.status === 'quoted' && !isQuoteExpired(x)).length;
  const expiredStudy = enrollmentsOf(pid.value).filter(isEnrollmentExpired).length;
  const rows: TodoItem[] = [
    { key: 'inquiry', text: '已报价待接受的询价', count: quoteReady },
    { key: 'overdue', text: '订单确认超时（提交超 7 天）', count: m.confirmOverdue },
    { key: 'order', text: '进行中订单（待确认 / 已确认）', count: m.pendingOrders },
    { key: 'receive', text: '已发货待收货', count: m.toReceive },
    { key: 'qual', text: '资质过期 / 临期需续交', count: m.expiredQuals + m.expiringQuals },
    { key: 'cert', text: '培训证书临期需复训', count: m.expiringCerts },
    { key: 'study', text: '学习过期需重新报名', count: expiredStudy },
    { key: 'message', text: '未读消息', count: m.unread }
  ];
  return rows.filter(t => t.count > 0);
});

const noticeTagType: Record<string, 'default' | 'info' | 'success' | 'warning'> = {
  政策: 'warning',
  产品: 'info',
  活动: 'success',
  系统: 'default'
};
const pinnedNotices = computed(() => ptdb.notices.filter(n => n.pinned));
const latestNotices = computed(() =>
  ptdb.notices
    .filter(n => !n.pinned)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 2)
);
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">门户工作台</h3>
      <PvHelpTip>
        伙伴视角的自助入口：待办按「询价 → 订单 → 资质 → 培训 →
        消息」聚合，点击处理直达对应面板；身份仅限「合格」主档伙伴，可在页头切换。
      </PvHelpTip>
    </div>
    <NGrid cols="1 m:3" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi>
        <div class="id-card">
          <div class="id-name">{{ partnerName(pid) }}</div>
          <div class="id-tags">
            <NTag size="small" type="success" :bordered="false">合格伙伴</NTag>
            <NTag v-if="ecoCert" size="small" type="info" :bordered="false">
              {{ certLevelLabel[ecoCert.level] }}
            </NTag>
            <NTag v-else size="small" :bordered="false">未生态认证</NTag>
          </div>
          <div v-if="ecoCert" class="id-sub">认证有效期至 {{ ecoCert.validTo }}</div>
          <div class="id-sub">伙伴编号 {{ pid }} · 门户数据与平台同源</div>
        </div>
        <div class="notice-box">
          <div class="notice-head">置顶与最新公告</div>
          <button
            v-for="n in [...pinnedNotices, ...latestNotices]"
            :key="n.id"
            class="notice-item"
            @click="emit('locate', 'notice')"
          >
            <NTag size="tiny" :type="noticeTagType[n.category]" :bordered="false">{{ n.category }}</NTag>
            <span class="notice-title">{{ n.title }}</span>
            <span class="notice-date">{{ n.publishedAt }}</span>
          </button>
        </div>
      </NGi>
      <NGi span="2">
        <div class="todo-box">
          <div class="notice-head">我的待办（{{ todos.length }} 类）</div>
          <div v-if="todos.length" class="todo-list">
            <div v-for="t in todos" :key="t.key" class="todo-row">
              <span class="todo-text">{{ t.text }}</span>
              <span class="todo-count">{{ t.count }}</span>
              <NButton size="tiny" quaternary type="primary" @click="emit('locate', t.key)">处理</NButton>
            </div>
          </div>
          <NAlert v-else type="success" title="暂无待办">询价、订单、资质、培训与消息均在口径内，无需处理。</NAlert>
        </div>
      </NGi>
    </NGrid>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.id-card {
  padding: 14px;
  background: var(--pv-primary-softer);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.id-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.id-tags {
  display: flex;
  gap: 6px;
  margin: 8px 0 6px;
}
.id-sub {
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.notice-box {
  margin-top: 12px;
}
.notice-head {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.notice-item {
  display: flex;
  gap: 6px;
  align-items: center;
  width: 100%;
  padding: 6px 8px;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--pv-radius-sm);
  color: var(--pv-text-2);
}
.notice-item:hover {
  background: var(--pv-fill);
}
.notice-title {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.notice-date {
  flex: 0 0 auto;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.todo-box {
  height: 100%;
  padding: 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.todo-list {
  display: flex;
  flex-direction: column;
}
.todo-row {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 7px 4px;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 13px;
}
.todo-row:last-child {
  border-bottom: 0;
}
.todo-text {
  flex: 1;
  color: var(--pv-text-2);
}
.todo-count {
  min-width: 22px;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  border-radius: 4px;
  font-variant-numeric: tabular-nums;
}
</style>
