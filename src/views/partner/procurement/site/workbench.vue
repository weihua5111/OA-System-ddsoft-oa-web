<script setup lang="ts">
// 20261115-mavis：对外采购门户的角色工作台总入口（按当前身份渲染欢迎条、待办清单、分区卡与快捷入口）。
// 依赖：demo/identity.ts（currentIdentity / identitiesOf / ROLE_LABEL / idb）、demo/procurement-portal.ts（workspaceMenus）；被依赖：路由 /procurement/workbench。
// 约束：访客身份不渲染空工作台，只给登录与注册引导；待办与分区一律取数据层，页面不自行造数。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LABEL, currentIdentity, idb, identitiesOf } from '../../demo/identity';
import { workspaceMenus } from '../../demo/procurement-portal';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteWorkbench' });

const router = useRouter();

const role = computed(() => currentIdentity.value);
const isGuest = computed(() => role.value === 'guest');
const identity = computed(() => identitiesOf(role.value)[0]);
const partyId = computed(() => identity.value?.partyId ?? '');

/** 当前身份代表的企业或主体名称 */
const partyName = computed(() => {
  const id = partyId.value;
  if (!id) return '';
  const party = idb.parties.find(p => p.id === id);
  return party ? party.name : '';
});

const roleLabel = computed(() => ROLE_LABEL[role.value]);

const menus = computed(() => workspaceMenus(role.value));

/** 当前主体的未办事项 */
const todos = computed(() =>
  idb.todos.filter(t => t.role === role.value && t.partyId === partyId.value && t.status === 'open')
);

const quickLinks = [
  { label: '采购公告', link: '/procurement/notices' },
  { label: '结果公示', link: '/procurement/results' },
  { label: '制度与办事指南', link: '/procurement/rules' },
  { label: '公开数据看板', link: '/procurement/dashboard' }
];

function fmtDate(value: string): string {
  return value.slice(0, 10);
}

function go(link: string): void {
  router.push(link);
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <section v-if="isGuest" class="panel guest">
        <h1>采购门户工作台</h1>
        <p class="desc">登录后可按身份查看待办、标段与办理进度。当前以访客身份浏览，只能看到公开信息。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/login')">登录</NButton>
          <NButton @click="go('/procurement/register')">注册</NButton>
          <NButton quaternary @click="go('/procurement')">回到首页</NButton>
        </div>
      </section>

      <template v-else>
        <section class="panel welcome">
          <div class="welcome-text">
            <h1>{{ roleLabel }}工作台</h1>
            <p class="desc">
              {{ partyName || roleLabel }}，当前有 {{ todos.length }} 项待办。投标、报名与评审事项按截止时间排列。
            </p>
          </div>
          <NTag size="small" :bordered="false" type="info">{{ roleLabel }}</NTag>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>我的待办</h2>
            <span class="count">{{ todos.length }} 项未处理</span>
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
          <NEmpty v-else description="当前没有待处理事项" class="empty" />
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>功能分区</h2>
          </div>
          <NGrid v-if="menus.length" cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
            <NGi v-for="m in menus" :key="m.key">
              <RouterLink :to="m.link" class="menu-card">
                <div class="menu-title">{{ m.label }}</div>
                <div class="menu-desc">进入{{ m.label }}处理页</div>
              </RouterLink>
            </NGi>
          </NGrid>
          <NEmpty v-else description="当前身份没有可用的工作台分区" class="empty" />
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>快捷入口</h2>
          </div>
          <div class="quick">
            <NButton v-for="q in quickLinks" :key="q.link" size="small" @click="go(q.link)">
              {{ q.label }}
            </NButton>
          </div>
        </section>
      </template>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.guest h1,
.welcome h1 {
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
.welcome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.welcome-text {
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 10px;
  margin-bottom: 4px;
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
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.empty {
  padding: 24px 0;
}
</style>
