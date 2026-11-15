<script setup lang="ts">
// 20261115-mavis：生态伙伴工作台（商机报备、联合营销、分润进度、工单与培训摘要及待办；办理跳既有页面）。
// 依赖：demo/procurement-portal.ts（partnerWorkspace）、demo/identity.ts（身份与权限）。
// 被依赖：路由 /procurement/workbench/partner。
// 约束：只展示本主体数据；报备与联合方案的提交在既有「联合营销与报备」页办理，本页只读追踪不重做；
//       分润、工单、培训明细以既有门户为准。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { partnerWorkspace } from '../../demo/procurement-portal';
import { ROLE_LABEL, can, currentIdentity, identitiesOf } from '../../demo/identity';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteWorkbenchPartner' });

const router = useRouter();

const role = computed(() => currentIdentity.value);
const isGuest = computed(() => role.value === 'guest');
const allowed = computed(() => can(role.value, 'viewPartner'));
const partyId = computed(() => identitiesOf(role.value)[0]?.partyId ?? '');

const workspace = computed(() => partnerWorkspace(partyId.value));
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
      key: 'deal',
      label: '商机报备',
      value: `${ws.dealCount} 条`,
      note: ws.lastDealAt ? `最近报备 ${fmtDate(ws.lastDealAt)}` : '尚未报备'
    },
    { key: 'campaign', label: '联合营销', value: `${ws.campaignCount} 项`, note: '联合方案与促销活动' },
    {
      key: 'commission',
      label: '分润进度',
      value: `${ws.commissionCount} 笔`,
      note: `待结算 ${ws.commissionPending} 笔`
    },
    { key: 'ticket', label: '未结工单', value: `${ws.ticketOpen} 件`, note: '工单明细在既有门户查看' },
    { key: 'training', label: '已完成培训', value: `${ws.trainingDone} 门`, note: '课程与证书在既有门户查看' }
  ];
});

const entries = [
  { key: 'deal', label: '商机报备与联合方案', desc: '报备提交、冲突校验与联合营销申请', link: '/partner/marketing' },
  { key: 'prm', label: '伙伴生态 PRM', desc: '伙伴档案、绩效与分润台账', link: '/partner/prm' },
  { key: 'portal', label: '伙伴自助门户', desc: '工单、培训、资质与通知', link: '/partner/partner-portal' }
];
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <section v-if="isGuest" class="panel guest">
        <h1>生态伙伴工作台</h1>
        <p class="desc">生态伙伴登录后可查看商机报备、联合营销、分润进度与待办事项。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/login')">登录</NButton>
          <NButton quaternary @click="go('/procurement')">回到首页</NButton>
        </div>
      </section>

      <section v-else-if="!allowed" class="panel guest">
        <h1>生态伙伴工作台</h1>
        <p class="desc">当前身份（{{ ROLE_LABEL[role] }}）没有生态伙伴权限，请切换到生态伙伴身份。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/workbench')">返回工作台</NButton>
        </div>
      </section>

      <template v-else-if="workspace">
        <header class="head">
          <div>
            <h1>生态伙伴工作台</h1>
            <p>{{ workspace.partnerName }} · 等级 {{ workspace.grade }} · 报备与联合方案在既有页面提交，本页追踪进度</p>
          </div>
          <NTag size="small" :bordered="false" type="info">生态伙伴</NTag>
        </header>

        <section class="panel">
          <div class="panel-head">
            <h2>业务摘要</h2>
          </div>
          <NGrid cols="2 s:3 m:5" :x-gap="12" :y-gap="12" responsive="screen">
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
            <h2>办理入口</h2>
            <span class="count">以下能力在既有页面办理，不在本页重复建设</span>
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
        <NEmpty description="未找到当前身份对应的生态伙伴档案" class="empty" />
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
