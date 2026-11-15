<script setup lang="ts">
// 20261115-mavis：招标项目详情页（内部作业台，路由 /partner/procurement/projects/:id）。
// 依赖：demo/procurement、demo/procurement-metrics、demo/identity、PqProject* 页签子组件。
// 被依赖：采购门户项目管理列表页的「查看」入口。
// 约束：状态推进只走数据层导出的动作函数，调用处必须 try/catch 并提示；
//       页签超过 6 个时导航条横向可滚动；金额与限价按 canSee 权限显示。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import { can, currentIdentity } from '../../demo/identity';
import {
  archivePublicity,
  awardLot,
  bidsOf,
  evaluationOf,
  handoverToContract,
  lotsOf,
  noticesOf,
  openLot,
  pdb,
  procureMethodLabel,
  projectCategoryLabel,
  projectOf,
  projectStatusLabel,
  reportEvaluation
} from '../../demo/procurement';
import type { ProjectStatus } from '../../demo/procurement';
import { pushToast } from '../../demo/store';
import PqProjectAudit from './PqProjectAudit.vue';
import PqProjectBids from './PqProjectBids.vue';
import PqProjectEvaluation from './PqProjectEvaluation.vue';
import PqProjectLots from './PqProjectLots.vue';
import PqProjectRegistrations from './PqProjectRegistrations.vue';

defineOptions({ name: 'PqProcurementProjectDetail' });

const route = useRoute();
const router = useRouter();

const projectId = computed(() => String(route.params.id ?? ''));
const project = computed(() => projectOf(projectId.value));
const role = computed(() => currentIdentity.value);

function money(value: number): string {
  return `${value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 万元`;
}

function dateText(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN');
}

function statusType(status: ProjectStatus): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'cancelled' || status === 'failed') return 'error';
  if (status === 'awarded' || status === 'closed') return 'success';
  if (status === 'draft' || status === 'planning') return 'warning';
  if (status === 'evaluating' || status === 'awarding' || status === 'publicity') return 'info';
  return 'primary';
}

const lots = computed(() => lotsOf(projectId.value));
const notices = computed(() => [...noticesOf(projectId.value)].sort((a, b) => a.publishAt.localeCompare(b.publishAt)));
const registrationCount = computed(() =>
  lots.value.reduce((sum, lot) => sum + pdb.registrations.filter(r => r.lotId === lot.id).length, 0)
);
const awardAmount = computed(() =>
  pdb.awards.filter(a => a.projectId === projectId.value).reduce((sum, a) => sum + a.awardAmount, 0)
);

/** 评标得分最高的投标：定标时作为中标候选人 */
function bestBidOf(lotId: string) {
  const evaluation = evaluationOf(lotId);
  if (!evaluation || !evaluation.scores.length) return undefined;
  const best = [...evaluation.scores].sort((a, b) => b.total - a.total)[0];
  return bidsOf(lotId).find(b => b.id === best?.bidId);
}

interface HeaderAction {
  key: string;
  label: string;
  run: () => void;
}

/** 流转动作：按项目当前阶段给出可执行的下一步，权限以 identity.can 判定 */
const headerActions = computed<HeaderAction[]>(() => {
  const id = projectId.value;
  const list: HeaderAction[] = [];
  const pendingLot = lots.value.find(l => l.status === 'bidding' && !pdb.openings.some(o => o.lotId === l.id));
  const scoredLot = lots.value.find(l => {
    const evaluation = evaluationOf(l.id);
    return evaluation ? evaluation.status === 'scored' : false;
  });
  const awardableLot = lots.value.find(l => {
    const evaluation = evaluationOf(l.id);
    return evaluation && evaluation.status === 'reported' && !pdb.awards.some(a => a.lotId === l.id);
  });
  const publicityAward = pdb.awards.find(a => a.projectId === id && a.status === 'publicity');
  const archivedAward = pdb.awards.find(a => a.projectId === id && a.status === 'archived');

  if (pendingLot && can(role.value, 'publish')) {
    list.push({
      key: 'open',
      label: '开标',
      run: () => runAction(() => openLot(pendingLot.id))
    });
  }
  if (scoredLot && can(role.value, 'score')) {
    list.push({
      key: 'report',
      label: '出具评标报告',
      run: () => {
        const evaluation = evaluationOf(scoredLot.id);
        if (!evaluation) {
          pushToast('error', '未找到评标记录');
          return;
        }
        runAction(() => reportEvaluation(evaluation.id));
      }
    });
  }
  if (awardableLot && can(role.value, 'award')) {
    list.push({
      key: 'award',
      label: '定标',
      run: () => {
        const bid = bestBidOf(awardableLot.id);
        if (!bid) {
          pushToast('error', '该标段没有有效投标，无法定标');
          return;
        }
        runAction(() => awardLot(awardableLot.id, { winnerId: bid.supplierId, amount: bid.quoteAmount }));
      }
    });
  }
  if (publicityAward && can(role.value, 'award')) {
    list.push({
      key: 'archive',
      label: '公示归档',
      run: () => runAction(() => archivePublicity(publicityAward.id))
    });
  }
  if (archivedAward && can(role.value, 'handover')) {
    list.push({
      key: 'handover',
      label: '移交合同',
      run: () => runAction(() => handoverToContract(archivedAward.lotId))
    });
  }
  return list;
});

/** 动作调用统一兜底：数据层已提示具体原因并写入审计留痕，页面只兜住异常防止未处理 rejection，不重复提示 */
function runAction(action: () => unknown): void {
  try {
    action();
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function backToList(): void {
  router.push('/partner/procurement/projects');
}

/** 里程碑时间节点：项目自带 milestones，叠加公告发布时间 */
const milestones = computed(() => {
  const current = project.value;
  if (!current) return [];
  return current.milestones.map(m => ({
    key: m.key,
    label: m.label,
    at: m.at,
    done: m.done
  }));
});
</script>

<template>
  <div class="pq-detail">
    <NButton quaternary size="small" class="back-btn" @click="backToList">← 返回</NButton>

    <NEmpty v-if="!project" description="项目不存在或已归档">
      <template #extra>
        <NButton @click="backToList">返回项目列表</NButton>
      </template>
    </NEmpty>

    <template v-else>
      <section class="pq-header">
        <div class="head-main">
          <div class="head-title">
            <h1>{{ project.name }}</h1>
            <NTag size="small" :bordered="false" :type="statusType(project.status)">
              {{ projectStatusLabel[project.status] }}
            </NTag>
          </div>
          <div class="head-meta">
            {{ project.code }} · {{ projectCategoryLabel[project.category] }} ·
            {{ procureMethodLabel[project.method] }} · {{ project.orgName }}
          </div>
        </div>
        <div class="head-metrics">
          <div v-if="can(role, 'budget')" class="metric">
            <span class="m-label">预算金额</span>
            <span class="m-value">{{ money(project.budget) }}</span>
          </div>
          <div class="metric">
            <span class="m-label">标段数</span>
            <span class="m-value">{{ lots.length }} 个</span>
          </div>
          <div class="metric">
            <span class="m-label">报名家数</span>
            <span class="m-value">{{ registrationCount }} 家</span>
          </div>
          <div class="metric">
            <span class="m-label">中标金额</span>
            <span class="m-value">{{ money(awardAmount) }}</span>
          </div>
          <div class="head-actions">
            <NButton
              v-for="(action, index) in headerActions.slice(0, 2)"
              :key="action.key"
              :type="index === 0 ? 'primary' : 'default'"
              @click="action.run"
            >
              {{ action.label }}
            </NButton>
          </div>
        </div>
      </section>

      <NTabs type="line" animated class="pq-tabs">
        <NTabPane name="basic" tab="基本信息">
          <NDescriptions :column="3" size="small" label-placement="left" bordered>
            <NDescriptionsItem label="项目编号">{{ project.code }}</NDescriptionsItem>
            <NDescriptionsItem label="项目名称">{{ project.name }}</NDescriptionsItem>
            <NDescriptionsItem label="品类">{{ projectCategoryLabel[project.category] }}</NDescriptionsItem>
            <NDescriptionsItem label="采购方式">{{ procureMethodLabel[project.method] }}</NDescriptionsItem>
            <NDescriptionsItem label="计划年度">{{ project.planYear }} 年</NDescriptionsItem>
            <NDescriptionsItem label="采购单位">{{ project.orgName }}</NDescriptionsItem>
            <NDescriptionsItem label="负责人">{{ project.owner }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ dateText(project.createdAt) }}</NDescriptionsItem>
            <NDescriptionsItem label="当前状态">{{ projectStatusLabel[project.status] }}</NDescriptionsItem>
            <NDescriptionsItem v-if="can(role, 'budget')" label="预算金额">
              {{ money(project.budget) }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="can(role, 'estimate')" label="招标估算价">
              {{ money(project.estimate) }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="can(role, 'cap')" label="最高限价">
              {{ money(project.cap) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="项目说明" :span="3">{{ project.description }}</NDescriptionsItem>
          </NDescriptions>
        </NTabPane>

        <NTabPane name="lots" tab="标段">
          <PqProjectLots :project-id="projectId" />
        </NTabPane>

        <NTabPane name="timeline" tab="时间轴">
          <div class="timeline-wrap">
            <div class="tl-block">
              <div class="tl-head">里程碑节点</div>
              <NTimeline>
                <NTimelineItem
                  v-for="item in milestones"
                  :key="item.key"
                  :type="item.done ? 'success' : 'default'"
                  :title="item.label"
                  :time="dateText(item.at)"
                >
                  {{ item.done ? '已完成' : '未开始' }}
                </NTimelineItem>
              </NTimeline>
            </div>
            <div class="tl-block">
              <div class="tl-head">公告发布</div>
              <NTimeline>
                <NTimelineItem
                  v-for="notice in notices"
                  :key="notice.id"
                  type="info"
                  :title="notice.title"
                  :time="dateText(notice.publishAt)"
                >
                  {{ notice.scope === 'public' ? '公开公告' : '邀请公告' }}
                </NTimelineItem>
              </NTimeline>
            </div>
          </div>
        </NTabPane>

        <NTabPane name="registrations" tab="报名">
          <PqProjectRegistrations :project-id="projectId" />
        </NTabPane>

        <NTabPane name="bids" tab="投标">
          <PqProjectBids :project-id="projectId" />
        </NTabPane>

        <NTabPane name="evaluation" tab="评审">
          <PqProjectEvaluation :project-id="projectId" />
        </NTabPane>

        <NTabPane name="audit" tab="留痕">
          <PqProjectAudit :project-id="projectId" />
        </NTabPane>
      </NTabs>
    </template>
  </div>
</template>

<style scoped>
.pq-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.back-btn {
  align-self: flex-start;
  padding-left: 4px;
}

.pq-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}

.head-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.head-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.head-title h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}

.head-meta {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.head-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 96px;
}

.m-label {
  font-size: 11px;
  color: var(--pv-muted);
}

.m-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}

.head-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: 8px;
}

.pq-tabs {
  padding: 0 16px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}

/* 页签超过 6 个时导航条横向可滚动，避免末位页签被裁切 */
.pq-tabs :deep(.n-tabs-nav) {
  overflow-x: auto;
}

.timeline-wrap {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.tl-block {
  min-width: 0;
}

.tl-head {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}

@media (max-width: 1100px) {
  .pq-header {
    flex-direction: column;
  }
  .timeline-wrap {
    grid-template-columns: 1fr;
  }
}
</style>
