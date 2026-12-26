<script setup lang="ts">
/**
 * FDE 场景与资产回流。20261225-chenweihua：
 * 以已注册 Agent 为「场景」单元，用既有接口度量「现场交付 → 沉淀资产 → 回流平台」的闭环：
 * 每个场景复用了多少平台资产、运行质量如何、哪些技能与能力被最多场景复用。
 * 数据全部来自既有接口，不新增后端表；缺失数据源只降级展示，不补假数据。
 */
import { computed, h, resolveComponent } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import { AI_PERMS } from '../perms';
import { formatNumber, statusLabel, statusTagType } from '../shared';
import SceneLedgerPanel from './SceneLedgerPanel.vue';
import { buildAssetReuseRanking, buildFdeSceneRows, reuseRatio, summarizeCapabilityHealth } from './model';
import type { FdeSceneRow } from './model';
import { useCenterData } from './useCenterData';

defineOptions({ name: 'AiCenterFdeDeliveryPage' });

interface KpiItem {
  key: string;
  label: string;
  value: string;
  sub: string;
  to?: string;
}

interface HealthCell {
  label: string;
  value: number;
}

const router = useRouter();
const { hasAuth } = useAuth();
const { loading, dashboard, usage, capabilities, aclRules, agents, skills, warnings, reload } = useCenterData();

const canView = computed(() => hasAuth(AI_PERMS.overviewList.code));
const canViewRun = computed(() => hasAuth(AI_PERMS.runList.code));
const canViewApproval = computed(() => hasAuth(AI_PERMS.approvalList.code));

/** 渲染函数内的 Naive 组件由 unplugin-vue-components 在编译期按需导入，不手动 import；双引号写法用于命中插件匹配，勿改为单引号 */
// prettier-ignore
const SceneTag = resolveComponent("NTag");
// prettier-ignore
const SceneButton = resolveComponent("NButton");

const scenes = computed<FdeSceneRow[]>(() => buildFdeSceneRows(agents.value, usage.value));
const ranking = computed(() => buildAssetReuseRanking(agents.value, skills.value, capabilities.value));
const healthCells = computed<HealthCell[]>(() => {
  const s = summarizeCapabilityHealth(capabilities.value, aclRules.value);
  return [
    { label: '能力总数', value: s.total },
    { label: '已启用', value: s.enabled },
    { label: '需审批', value: s.approvalRequired },
    { label: '被引用', value: s.referenced },
    { label: 'ACL 允许', value: s.aclAllow },
    { label: 'ACL 拒绝', value: s.aclDeny }
  ];
});

const warningText = computed(() => warnings.value.map(w => `${w.source}（${w.message}）`).join('；'));

const kpis = computed<KpiItem[]>(() => {
  const published = agents.value.filter(agent => agent.status === 'PUBLISHED').length;
  const usageSummary = usage.value?.summary;
  const pending = dashboard.value?.summary?.pendingApprovals ?? 0;
  return [
    {
      key: 'scenes',
      label: '场景总数',
      value: formatNumber(agents.value.length),
      sub: `已发布 ${published} 个`
    },
    {
      key: 'reuse',
      label: '资产复用率',
      value: `${reuseRatio(agents.value)}%`,
      sub: '至少引用 1 项技能/能力/知识的场景占比'
    },
    {
      key: 'calls',
      label: '近 30 天场景调用',
      value: usageSummary ? formatNumber(usageSummary.calls) : '-',
      sub: `失败 ${formatNumber(usageSummary?.failedRuns ?? 0)} 次`
    },
    {
      key: 'approvals',
      label: '待我审批',
      value: dashboard.value ? formatNumber(pending) : '-',
      sub: '写操作待确认',
      to: canViewApproval.value ? '/ai/approval' : undefined
    }
  ];
});

function onKpiClick(item: KpiItem): void {
  if (item.to) router.push(item.to);
}

function sceneRowKey(row: FdeSceneRow): string {
  return row.agentId;
}

function goRunList(): void {
  router.push('/ai/run');
}

const sceneColumns = computed<DataTableColumns<FdeSceneRow>>(() => [
  { title: '场景', key: 'name', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 92,
    render: row =>
      h(SceneTag, { size: 'small', type: statusTagType(row.status) }, { default: () => statusLabel(row.status) })
  },
  { title: '复用技能', key: 'skills', width: 88, align: 'center' },
  { title: '复用能力', key: 'tools', width: 88, align: 'center' },
  { title: '知识库', key: 'knowledge', width: 80, align: 'center' },
  { title: '近 30 天调用', key: 'calls', width: 110, align: 'right', render: row => formatNumber(row.calls) },
  {
    title: '成功率',
    key: 'successRate',
    width: 92,
    align: 'right',
    render: row =>
      row.successRate === null
        ? '-'
        : h('span', { class: row.successRate < 90 ? 'fde-rate is-warn' : 'fde-rate' }, `${row.successRate}%`)
  },
  {
    title: '操作',
    key: 'actions',
    width: 112,
    render: () =>
      canViewRun.value
        ? h(
            SceneButton,
            { size: 'tiny', text: true, type: 'primary', onClick: goRunList },
            { default: () => '查看运行记录' }
          )
        : '-'
  }
]);
</script>

<template>
  <div class="fde-page">
    <NResult
      v-if="!canView"
      status="403"
      title="无访问权限"
      description="场景与资产回流需要 AI 运营概览权限（ai:overview:list）"
    />
    <template v-else>
      <header class="fde-head">
        <h1 class="fde-title">FDE 场景与资产回流</h1>
        <span class="fde-desc">
          以已注册 Agent 为场景单元：复用资产越多、运行越稳，说明现场交付沉淀为平台资产的比例越高
        </span>
        <NButton class="fde-refresh" size="small" :loading="loading" @click="reload">刷新</NButton>
      </header>

      <div class="fde-kpis">
        <component
          :is="item.to ? 'button' : 'div'"
          v-for="item in kpis"
          :key="item.key"
          class="fde-kpi"
          :class="{ 'is-link': !!item.to }"
          :type="item.to ? 'button' : undefined"
          @click="onKpiClick(item)"
        >
          <span class="fde-kpi-label">{{ item.label }}</span>
          <span class="fde-kpi-value">{{ item.value }}</span>
          <span class="fde-kpi-sub">{{ item.sub }}</span>
        </component>
      </div>

      <p v-if="warnings.length > 0" class="fde-warn" :title="warningText">部分数据源不可用：{{ warningText }}</p>

      <div class="fde-grid">
        <section class="fde-panel">
          <div class="fde-panel-head">
            <h2 class="fde-panel-title">场景交付台账</h2>
            <span class="fde-panel-extra">共 {{ scenes.length }} 个场景</span>
          </div>
          <div class="fde-table-wrap">
            <NSpin v-if="loading" size="small" class="fde-spin" />
            <NDataTable
              v-else
              :columns="sceneColumns"
              :data="scenes"
              size="small"
              :bordered="false"
              :max-height="560"
              :row-key="sceneRowKey"
              :pagination="{ pageSize: 10 }"
            >
              <template #empty>
                <NEmpty description="暂无已注册场景，请先在智能体管理中创建并发布 Agent" />
              </template>
            </NDataTable>
          </div>
        </section>

        <div class="fde-rail">
          <section class="fde-panel">
            <div class="fde-panel-head">
              <h2 class="fde-panel-title">资产复用排行</h2>
              <span class="fde-panel-extra">被场景引用的技能与能力</span>
            </div>
            <ol v-if="ranking.length > 0" class="fde-rank">
              <li v-for="(item, idx) in ranking" :key="item.key" class="fde-rank-row">
                <span class="fde-rank-no">{{ idx + 1 }}</span>
                <span class="fde-rank-name" :title="item.name">{{ item.name }}</span>
                <span class="fde-badge" :class="item.kind === '技能' ? 'is-skill' : 'is-tool'">{{ item.kind }}</span>
                <span class="fde-rank-refs">被 {{ item.refs }} 个场景引用</span>
              </li>
            </ol>
            <NEmpty v-else description="暂无被场景引用的资产" />
          </section>

          <section class="fde-panel">
            <div class="fde-panel-head">
              <h2 class="fde-panel-title">能力健康</h2>
              <span class="fde-panel-extra">来自能力目录与调用权限</span>
            </div>
            <div class="fde-health">
              <div v-for="cell in healthCells" :key="cell.label" class="fde-health-cell">
                <div class="fde-health-num">{{ formatNumber(cell.value) }}</div>
                <div class="fde-health-label">{{ cell.label }}</div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section class="fde-panel fde-ledger-wrap">
        <SceneLedgerPanel />
      </section>
    </template>
  </div>
</template>

<style scoped src="./styles/fde-delivery.css"></style>
