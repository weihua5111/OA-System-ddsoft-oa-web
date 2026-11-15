<script setup lang="ts">
// 20261115-mavis：渠道商工作台（授权状态、库存上报、POS 提报、促销申请摘要与待办；返利对账跳既有门户）。
// 依赖：demo/procurement-portal.ts（dealerWorkspace）、demo/identity.ts（身份与权限）。
// 被依赖：路由 /procurement/workbench/dealer。
// 约束：只展示本主体数据；授权/库存/POS/促销的台账由采购方侧维护，本页只读追踪，不虚构提交动作；
//       返利、对账、目录、订单等既有能力一律跳转既有伙伴自助门户，不重做。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { dealerWorkspace } from '../../demo/procurement-portal';
import { ROLE_LABEL, can, currentIdentity, identitiesOf } from '../../demo/identity';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteWorkbenchDealer' });

const router = useRouter();

const role = computed(() => currentIdentity.value);
const isGuest = computed(() => role.value === 'guest');
const allowed = computed(() => can(role.value, 'viewDealer'));
const partyId = computed(() => identitiesOf(role.value)[0]?.partyId ?? '');

const workspace = computed(() => dealerWorkspace(partyId.value));
const todos = computed(() => (workspace.value ? workspace.value.todos.filter(t => t.status === 'open') : []));

function fmtDate(value?: string): string {
  return value ? value.slice(0, 10) : '—';
}

function go(link: string): void {
  router.push(link);
}

interface StatCell {
  key: string;
  label: string;
  value: string;
  note: string;
}

const stats = computed<StatCell[]>(() => {
  const ws = workspace.value;
  if (!ws) return [];
  return [
    {
      key: 'auth',
      label: '授权状态',
      value: ws.authStatus,
      note: ws.authNo ? `授权编号 ${ws.authNo}` : '暂无授权编号'
    },
    {
      key: 'stock',
      label: '库存上报',
      value: `${ws.stockReportCount} 次`,
      note: ws.lastStockAt ? `最近上报 ${fmtDate(ws.lastStockAt)}` : '尚未上报'
    },
    { key: 'pos', label: 'POS 提报', value: `${ws.posImportCount} 批`, note: '销售数据提报批次' },
    { key: 'campaign', label: '促销申请', value: `${ws.campaignCount} 项`, note: '促销 / 联合营销申请' },
    { key: 'rebate', label: '待结算返利', value: `${ws.rebatePending} 笔`, note: '结算进度以既有门户为准' },
    { key: 'statement', label: '对账单', value: `${ws.statementCount} 份`, note: '对账明细在既有门户查看' }
  ];
});

const entries = [
  { key: 'rebate', label: '返利与对账', desc: '返利结算、对账单与差异处理', link: '/partner/partner-portal' },
  { key: 'catalog', label: '目录与订单', desc: '目录询价、下单与订单跟踪', link: '/partner/partner-portal' },
  { key: 'qual', label: '资质与培训', desc: '资质维护、培训课程与通知', link: '/partner/partner-portal' }
];
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <section v-if="isGuest" class="panel guest">
        <h1>渠道商工作台</h1>
        <p class="desc">渠道商登录后可查看授权状态、库存与 POS 提报记录、促销申请进度和待办事项。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/login')">登录</NButton>
          <NButton quaternary @click="go('/procurement')">回到首页</NButton>
        </div>
      </section>

      <section v-else-if="!allowed" class="panel guest">
        <h1>渠道商工作台</h1>
        <p class="desc">当前身份（{{ ROLE_LABEL[role] }}）没有渠道商权限，请切换到渠道商身份。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/workbench')">返回工作台</NButton>
        </div>
      </section>

      <template v-else-if="workspace">
        <header class="head">
          <div>
            <h1>渠道商工作台</h1>
            <p>
              {{ workspace.partnerName }} · 等级 {{ workspace.grade }} ·
              授权与提报台账由采购方维护，如需变更请联系对口采购员
            </p>
          </div>
          <NTag size="small" :bordered="false" type="info">{{ workspace.authStatus }}</NTag>
        </header>

        <section class="panel">
          <div class="panel-head">
            <h2>业务摘要</h2>
          </div>
          <NGrid cols="2 s:3 m:6" :x-gap="12" :y-gap="12" responsive="screen">
            <NGi v-for="s in stats" :key="s.key">
              <div class="stat">
                <div class="stat-label">{{ s.label }}</div>
                <div class="stat-value">{{ s.value }}</div>
                <div class="stat-note">{{ s.note }}</div>
              </div>
            </NGi>
          </NGrid>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>我的待办</h2>
            <span class="count">{{ todos.length }} 项</span>
          </div>
          <div v-if="todos.length" class="todo-list">
            <div v-for="t in todos" :key="t.id" class="todo">
              <div class="todo-main">
                <span class="todo-title">{{ t.title }}</span>
                <span class="todo-meta">截止 {{ fmtDate(t.dueAt) }}</span>
              </div>
              <NButton size="small" type="primary" tertiary @click="go(t.link)">去处理</NButton>
            </div>
          </div>
          <NEmpty v-else description="没有待处理事项" class="empty" />
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>既有门户入口</h2>
            <span class="count">以下能力在伙伴自助门户办理，不在本页重复建设</span>
          </div>
          <NGrid cols="1 s:2 m:3" :x-gap="12" :y-gap="12" responsive="screen">
            <NGi v-for="e in entries" :key="e.key">
              <RouterLink :to="e.link" class="menu-card">
                <div class="menu-title">{{ e.label }}</div>
                <div class="menu-desc">{{ e.desc }}</div>
              </RouterLink>
            </NGi>
          </NGrid>
        </section>
      </template>

      <section v-else class="panel">
        <NEmpty description="未找到当前身份对应的渠道商档案" class="empty" />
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
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
/* 20261115-chenweihua：标题与说明改一行显示（基线对齐），右侧状态标签位置不变 */
.head > div {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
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
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.guest h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.desc {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.guest-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.count {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat {
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-value {
  margin-top: 4px;
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-faint);
}
.todo-list {
  display: flex;
  flex-direction: column;
}
.todo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.todo:last-child {
  border-bottom: 0;
}
.todo-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.todo-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.todo-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
.menu-card {
  display: block;
  height: 100%;
  padding: 12px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  text-decoration: none;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.menu-card:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.menu-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.menu-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.empty {
  padding: 24px 0;
}
</style>
