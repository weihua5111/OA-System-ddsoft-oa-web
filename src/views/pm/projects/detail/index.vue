<script setup lang="ts">
// 20261127-chenweihua：项目详情外壳——顶栏信息+状态操作+17 个懒加载 tab；tab 写 query 保证刷新保持
import { computed, defineAsyncComponent, provide, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { pmProjectApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import { usePmCaps } from '@/views/pm/composables/usePmCaps';
import PvPage from '@/views/partner/components/PvPage.vue';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import type { PmProject } from '@/types/api/pm';
import HealthDetailModal from './components/HealthDetailModal.vue';
import ReviewModal from './components/ReviewModal.vue';

const props = defineProps<{ id: string }>();

const route = useRoute();
const router = useRouter();
const message = useMessage();
const pmStore = usePmStore();

const TABS = [
  { key: 'overview', label: '概览', comp: defineAsyncComponent(() => import('./tabs/OverviewTab.vue')) },
  { key: 'tasks', label: '任务', comp: defineAsyncComponent(() => import('./tabs/TasksTab.vue')) },
  { key: 'kanban', label: '看板', comp: defineAsyncComponent(() => import('./tabs/KanbanTab.vue')) },
  { key: 'gantt', label: '甘特', comp: defineAsyncComponent(() => import('./tabs/GanttTab.vue')) },
  { key: 'calendar', label: '日历', comp: defineAsyncComponent(() => import('./tabs/CalendarTab.vue')) },
  { key: 'iterations', label: '迭代', comp: defineAsyncComponent(() => import('./tabs/IterationsTab.vue')) },
  { key: 'milestones', label: '里程碑', comp: defineAsyncComponent(() => import('./tabs/MilestonesTab.vue')) },
  { key: 'members', label: '成员', comp: defineAsyncComponent(() => import('./tabs/MembersTab.vue')) },
  { key: 'risks', label: '风险', comp: defineAsyncComponent(() => import('./tabs/RisksTab.vue')) },
  { key: 'issues', label: '问题', comp: defineAsyncComponent(() => import('./tabs/IssuesTab.vue')) },
  { key: 'changes', label: '变更', comp: defineAsyncComponent(() => import('./tabs/ChangesTab.vue')) },
  { key: 'worklogs', label: '工时', comp: defineAsyncComponent(() => import('./tabs/WorklogsTab.vue')) },
  { key: 'budget', label: '预算', comp: defineAsyncComponent(() => import('./tabs/BudgetTab.vue')) },
  { key: 'docs', label: '文档', comp: defineAsyncComponent(() => import('./tabs/DocsTab.vue')) },
  { key: 'baselines', label: '基线', comp: defineAsyncComponent(() => import('./tabs/BaselinesTab.vue')) },
  { key: 'settings', label: '设置', comp: defineAsyncComponent(() => import('./tabs/SettingsTab.vue')) },
  { key: 'activity', label: '活动', comp: defineAsyncComponent(() => import('./tabs/ActivityTab.vue')) }
];

const activeTab = computed(() => {
  const q = String(route.query.tab || 'overview');
  return TABS.some(t => t.key === q) ? q : 'overview';
});

function onTabChange(key: string | number) {
  router.replace({ query: { ...route.query, tab: String(key) } });
}

const project = ref<PmProject | null>(null);
const loading = ref(false);
const loadError = ref(false);

async function load(force = false) {
  loading.value = true;
  loadError.value = false;
  try {
    const p = await pmStore.loadProject(props.id, force);
    if (p) {
      project.value = p;
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.id,
  () => load(),
  { immediate: true }
);

// 子 tab 可选 inject：项目对象 + 强制刷新（设置页保存后同步顶栏）
provide('pmProject', project);
provide('pmReloadProject', () => load(true));

const STATUS_META: Record<string, { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
  draft: { label: '草稿', type: 'default' },
  pending_review: { label: '待评审', type: 'warning' },
  reviewing: { label: '评审中', type: 'warning' },
  approved: { label: '已通过', type: 'info' },
  rejected: { label: '已驳回', type: 'error' },
  active: { label: '进行中', type: 'success' },
  paused: { label: '已暂停', type: 'warning' },
  completed: { label: '已完成', type: 'success' },
  cancelled: { label: '已取消', type: 'default' },
  archived: { label: '已归档', type: 'default' }
};

const statusMeta = computed(
  () => STATUS_META[project.value?.status || ''] || { label: project.value?.status || '未知', type: 'default' as const }
);
const status = computed(() => project.value?.status || '');

/**
 * 20261128-chenweihua：按钮按「我在该项目的权限点」裁剪。
 * 后端 78 处 permission.require 已鉴权，前端不做二次判定会退化成「全按钮可见、点击 403」。
 * caps 未就绪时 can() 返回 false（fail-closed），不会先亮出无权按钮。
 */
const { can, reload: reloadCaps } = usePmCaps(() => props.id);

const showSubmit = computed(() => (status.value === 'draft' || status.value === 'rejected') && can('project:edit'));
const showReview = computed(
  () => (status.value === 'pending_review' || status.value === 'reviewing') && can('project:review')
);
const showStart = computed(() => status.value === 'approved' && can('project:edit'));
const showArchive = computed(() => status.value === 'active' && can('project:archive'));
const showUnarchive = computed(() => status.value === 'archived' && can('project:archive'));
const showDelete = computed(
  () => ['draft', 'rejected', 'cancelled', 'archived'].includes(status.value) && can('project:remove')
);

const busy = ref('');
const reviewShow = ref(false);
const healthShow = ref(false);

async function doAction(action: string) {
  busy.value = action;
  try {
    let ok = false;
    if (action === 'submit') {
      ok = (await pmProjectApi.submitReview(props.id)) !== null;
    } else if (action === 'start') {
      ok = (await pmProjectApi.start(props.id)) !== null;
    } else if (action === 'archive') {
      ok = (await pmProjectApi.archive(props.id)) !== null;
    } else if (action === 'unarchive') {
      ok = (await pmProjectApi.unarchive(props.id)) !== null;
    } else if (action === 'delete') {
      ok = (await pmProjectApi.remove(props.id)) !== null;
    }
    // 20261127-chenweihua：flat request 失败返回 null（全局已提示）；Void 成功返回 R 对象（非 null）
    if (ok) {
      message.success('操作成功');
      if (action === 'delete') {
        pmStore.invalidate(props.id);
        router.push('/pm/projects');
        return;
      }
      await load(true);
    }
  } finally {
    busy.value = '';
  }
}

async function onReviewed() {
  reviewShow.value = false;
  await load(true);
  reloadCaps();
}

const desc = computed(() => {
  const p = project.value;
  if (!p) return '';
  return [p.projectCode, p.managerName ? `负责人 ${p.managerName}` : '', p.typeCode ? `类型 ${p.typeCode}` : '']
    .filter(Boolean)
    .join(' · ');
});
</script>

<template>
  <PvPage :title="project?.name || '项目详情'" :desc="desc">
    <template #actions>
      <template v-if="project">
        <NTag size="small" :type="statusMeta.type" :bordered="false">{{ statusMeta.label }}</NTag>
        <PmHealthBadge :health="project.health" :manual="project.healthManual" @detail="healthShow = true" />
        <NButton v-if="showSubmit" size="small" type="primary" :loading="busy === 'submit'" @click="doAction('submit')">
          提交评审
        </NButton>
        <NButton v-if="showReview" size="small" type="primary" @click="reviewShow = true">评审</NButton>
        <NButton v-if="showStart" size="small" type="primary" :loading="busy === 'start'" @click="doAction('start')">
          启动
        </NButton>
        <NPopconfirm v-if="showArchive" @positive-click="doAction('archive')">
          <template #trigger>
            <NButton size="small" :loading="busy === 'archive'">归档</NButton>
          </template>
          归档后项目转为只读，确认归档？
        </NPopconfirm>
        <NPopconfirm v-if="showUnarchive" @positive-click="doAction('unarchive')">
          <template #trigger>
            <NButton size="small" :loading="busy === 'unarchive'">取消归档</NButton>
          </template>
          取消归档后项目恢复为进行中，确认？
        </NPopconfirm>
        <NPopconfirm v-if="showDelete" @positive-click="doAction('delete')">
          <template #trigger>
            <NButton size="small" type="error" quaternary :loading="busy === 'delete'">删除</NButton>
          </template>
          删除会级联进入回收站，确认删除该项目？
        </NPopconfirm>
      </template>
    </template>

    <NSpin v-if="loading" class="detail-spin" />
    <NResult v-else-if="loadError" status="error" title="项目加载失败" description="项目不存在、无权限或后端服务异常">
      <template #footer>
        <NButton @click="load(true)">重试</NButton>
      </template>
    </NResult>
    <div v-else-if="project" class="pv-panel detail-panel">
      <NTabs type="line" animated :value="activeTab" @update:value="onTabChange">
        <NTabPane v-for="t in TABS" :key="t.key" :name="t.key" :tab="t.label" display-directive="show:lazy">
          <component :is="t.comp" :project-id="id" />
        </NTabPane>
      </NTabs>
    </div>

    <ReviewModal v-model:show="reviewShow" :project-id="id" @done="onReviewed" />
    <HealthDetailModal v-model:show="healthShow" :project-id="id" />
  </PvPage>
</template>

<style scoped>
.detail-spin {
  display: flex;
  justify-content: center;
  padding: 80px 0;
}
.detail-panel {
  padding: 8px 16px 16px;
}
</style>
