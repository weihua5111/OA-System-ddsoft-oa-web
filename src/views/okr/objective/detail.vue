<script setup lang="ts">
/**
 * OKR 目标详情（O4）
 *
 * 20261106-chenweihua：接线真实接口，四处纠正：
 * 1. 🔴 取数改按 id 单查（`fetchObjectiveById` + `fetchKeyResultsByObjective`）。
 *    旧写法先把**全部周期**的目标与 KR 拉回前端再 find，
 *    数据量涨上去之后详情页就是全仓最慢的一页，而且筛选口径与列表页不一致。
 * 2. 🔴 无 id / id 查不到 → 提示后回列表，不再「兜底到第一个有 KR 的目标」并改写 URL。
 *    那是 mock 时代为了首屏不空的取巧：接了真接口，兜底出来的详情**是另一条目标的数据**，
 *    用户分享的链接会看到与作者不同的内容，比空白页更糟。
 * 3. 目标实体没有 objectiveLevel：层级是服务端按 parentId 算出的数字 `level`，
 *    类型列是 `objectiveType`（与 KR 同一套 committed/aspirational 码）。
 * 4. 状态兜底码统一小写（后端枚举是小写，旧代码写 'DRAFT' 会命中不到色表）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createKeyResult, fetchKeyResultsByObjective, fetchObjectiveById } from '@/service/api/okr';
import { useAuthStore } from '@/store/modules/auth';
import { useOkrStore } from '@/store/modules/okr';
import KrFormDrawer from '@/views/okr/components/KrFormDrawer.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import KrTable from '@/views/okr/components/KrTable.vue';
import OkrRelationPanel from '@/views/okr/components/OkrRelationPanel.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import { calcObjectiveScore, scoreLevelOf } from '@/views/okr/utils/score';
import { parseAttachments } from '@/views/okr/utils/attach';
import { parsePeople, peopleNames } from '@/views/okr/utils/people';
import { TOP_PARENT_ID } from '@/views/okr/utils/tree';
import {
  PLACEHOLDER,
  formatDate,
  formatMetricValue,
  formatValueRange,
  formatWeight,
  scoreLevelColor
} from '@/views/okr/utils/format';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import { OKR_RELATE_MODULES } from '@/views/okr/utils/relateTarget';
import { KR_TYPE_LABEL, METRIC_TYPE_LABEL, OBJECTIVE_STATUS_LABEL } from '@/types/api/okr';
import type { OkrKeyResult, OkrKeyResultCmd, OkrObjective } from '@/types/api/okr';

const route = useRoute();
const router = useRouter();
const store = useOkrStore();
const authStore = useAuthStore();

const objective = ref<OkrObjective | null>(null);
const krs = ref<OkrKeyResult[]>([]);
/** 上级目标（面包屑用）；顶层或父不可见时为 null */
const parent = ref<OkrObjective | null>(null);
const loading = ref(true);
const krLoading = ref(false);
const error = ref('');

/** 20261107-chenweihua：本目标下的「新建 KR」弹框 */
const showKrForm = ref(false);
const krSubmitting = ref(false);

const queryId = computed(() => {
  const raw = route.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  return typeof id === 'string' ? id : '';
});

/** 顶层判定：后端顶层的 parentId 是 '0'，不是 null 也不是空串 */
function isTop(parentId: string | null | undefined): boolean {
  return !parentId || parentId === TOP_PARENT_ID;
}

async function load(): Promise<void> {
  const id = queryId.value;
  if (!id) {
    notifyWarn('未指定目标，已返回目标列表');
    await router.replace('/okr/objective');
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const res = await fetchObjectiveById(id);
    objective.value = res.data ?? null;
    if (!objective.value) {
      error.value = '目标不存在或已删除';
      return;
    }
    krLoading.value = true;
    krs.value = (await fetchKeyResultsByObjective(id)).data ?? [];
    // 父目标单独取一次：只为面包屑，取不到（无权限/已删）不影响本页主体
    if (isTop(objective.value.parentId)) {
      parent.value = null;
    } else {
      parent.value = (await fetchObjectiveById(objective.value.parentId)).data ?? null;
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '目标加载失败';
    objective.value = null;
  } finally {
    loading.value = false;
    krLoading.value = false;
  }
}

onMounted(load);
// 列表页/详情页任一写操作后重取（store.notifyWritten 里已 bump）
watch(() => store.version, load);

/** 加权汇总分（0-1）；null = 该目标下没有可评分的 KR */
const score = computed(() => calcObjectiveScore(krs.value));

const scorePercent = computed(() => (score.value === null ? 0 : score.value * 100));

const scoreText = computed(() => (score.value === null ? PLACEHOLDER : `${Math.round(score.value * 100)}%`));

const scoreColor = computed(() => scoreLevelColor(scoreLevelOf(score.value)));

function goKr(kr: OkrKeyResult): void {
  router.push({ path: '/okr/key-result/detail', query: { id: kr.id } });
}

function goParent(): void {
  if (parent.value) router.push({ path: '/okr/objective/detail', query: { id: parent.value.id } });
}

/** 枚举列在后端可为 null，缺失时显示占位符而不是 undefined */
function metricLabel(kr: OkrKeyResult): string {
  return kr.metricType ? METRIC_TYPE_LABEL[kr.metricType] : PLACEHOLDER;
}

function krTypeLabel(kr: OkrKeyResult): string {
  return kr.krType ? KR_TYPE_LABEL[kr.krType] : PLACEHOLDER;
}

/** 目标附件（attach_json 解析后只保留有 url 的项） */
const attachments = computed(() => parseAttachments(objective.value?.attachJson));

/** 参与人 / 抄送人名单（只读展示） */
const participantList = computed(() => parsePeople(objective.value?.participantJson));
const ccList = computed(() => parsePeople(objective.value?.ccJson));
const participantNames = computed(() => peopleNames(participantList.value));
const ccNames = computed(() => peopleNames(ccList.value));

/**
 * 谁能新建本目标的 KR：负责人或参与人。
 *
 * 🔴 前端隐藏入口只是体验层，真正的闸门在 `KeyResultApplicationService.create`：
 * 直接调接口同样会被拒。两边共用「负责人 ∪ 参与人」这一口径。
 */
const canCreateKr = computed(() => {
  const obj = objective.value;
  if (!obj) return false;
  const currentUserId = String(authStore.userInfo.user?.userId ?? '');
  if (!currentUserId) return false;
  if (currentUserId === obj.ownerId) return true;
  return participantList.value.some(person => person.id === currentUserId);
});

/** 可挂载 KR 的目标：只允许挂到本目标；已放弃的目标不再接受新 KR */
const attachableObjectives = computed(() => {
  const obj = objective.value;
  if (!obj || obj.status === 'abandoned') return [];
  return [obj];
});

function openCreateKr(): void {
  showKrForm.value = true;
}

async function submitCreateKr(payload: OkrKeyResultCmd): Promise<void> {
  krSubmitting.value = true;
  try {
    await createKeyResult(payload);
    showKrForm.value = false;
    // notifyWritten 会 bump store.version，本页 watch 随之重取 KR 列表
    store.notifyWritten('KR 已创建');
  } catch (e) {
    notifyError(e);
  } finally {
    krSubmitting.value = false;
  }
}

/** 目标类型列可为 null（后端未填），缺失时不显示该徽章，见模板上的 v-if */
const objectiveTypeLabel = computed(() => {
  const type = objective.value?.objectiveType;
  return type ? KR_TYPE_LABEL[type] : PLACEHOLDER;
});
</script>

<template>
  <div class="okr-page">
    <p v-if="error" class="okr-page__error">{{ error }}</p>

    <SectionCard :loading="loading">
      <template v-if="objective">
        <nav class="okr-detail__crumb" aria-label="上级目标">
          <NButton v-if="parent" text size="tiny" type="primary" @click="goParent">
            {{ parent.title }}
          </NButton>
          <span v-else-if="!isTop(objective.parentId)" class="okr-detail__crumb-muted">上级目标不可见</span>
          <span v-else class="okr-detail__crumb-muted">顶层目标</span>
        </nav>

        <div class="okr-detail__head">
          <div class="okr-detail__main">
            <div class="okr-detail__badges">
              <StatusBadge :status="objective.status" />
              <span class="okr-detail__tag">{{ OBJECTIVE_STATUS_LABEL[objective.status] }}</span>
              <span class="okr-detail__tag">第 {{ objective.level }} 级</span>
              <span v-if="objective.objectiveType" class="okr-detail__tag">
                {{ objectiveTypeLabel }}
              </span>
              <span class="okr-detail__tag">权重 {{ formatWeight(objective.weight) }}</span>
              <span v-if="objective.projectNo" class="okr-detail__tag">项目 {{ objective.projectNo }}</span>
            </div>
            <h1 class="okr-detail__title">{{ objective.title }}</h1>
            <p v-if="objective.description" class="okr-detail__desc">{{ objective.description }}</p>
            <!-- 20261107-chenweihua：附件挂在描述下方，点击用浏览器原生打开（OSS 直链可直接预览/下载） -->
            <p v-if="attachments.length" class="okr-detail__attach">
              <span class="okr-detail__attach-label">附件：</span>
              <a
                v-for="file in attachments"
                :key="file.url"
                class="okr-detail__attach-link"
                :href="file.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ file.name || file.url }}
              </a>
            </p>
            <p class="okr-detail__meta">
              负责人 {{ objective.ownerName || PLACEHOLDER }} · 目标编号 {{ objective.objectiveNo || PLACEHOLDER }} ·
              创建 {{ formatDate(objective.createTime) }} · 更新 {{ formatDate(objective.updateTime) }}
            </p>
            <!-- 20261107-chenweihua：参与人可新建 KR，抄送人仅通知 -->
            <p v-if="participantList.length || ccList.length" class="okr-detail__meta">
              <template v-if="participantList.length">参与人 {{ participantNames }}</template>
              <template v-if="participantList.length && ccList.length">&nbsp;·&nbsp;</template>
              <template v-if="ccList.length">抄送人 {{ ccNames }}</template>
            </p>
            <NAlert v-if="objective.abandonReason" type="warning" :bordered="false">
              放弃原因：{{ objective.abandonReason }}
            </NAlert>
          </div>
          <div class="okr-detail__side">
            <ProgressRing
              :value="scorePercent"
              :size="96"
              :value-text="scoreText"
              :color="scoreColor"
              label="加权汇总分"
            />
            <NSpace>
              <!-- 20261107-chenweihua：只给负责人/参与人显示；只挂到本目标 -->
              <NButton v-if="canCreateKr" size="small" type="primary" @click="openCreateKr">新建 KR</NButton>
              <NButton
                size="small"
                @click="router.push({ path: '/okr/checkin', query: { objectiveId: objective.id } })"
              >
                去打卡
              </NButton>
              <!-- 20261110-chenweihua：OKR 关系图谱入口，对所有能看详情的人可见 -->
              <NButton size="small" @click="router.push({ path: '/okr/graph', query: { id: objective.id } })">
                关系图谱
              </NButton>
              <NButton size="small" @click="router.back()">返回</NButton>
            </NSpace>
          </div>
        </div>
      </template>
      <EmptyState v-else-if="!loading" description="目标不存在或已删除" />
    </SectionCard>

    <SectionCard title="关键结果（KR）" subtitle="汇总分 = Σ(KR 得分 × KR 权重)，前端计算不落库" :loading="krLoading">
      <KrTable v-if="krs.length" :rows="krs" :on-row-click="goKr" />
      <EmptyState v-else description="该目标下暂无 KR" />
      <template #extra>
        <NButton size="small" @click="router.push('/okr/key-result')">查看全部 KR</NButton>
      </template>
    </SectionCard>

    <!-- 20261110-chenweihua：目标侧的通用关联，不给 task（fe_okr_task_link 只有 keyResultId，任务挂不到目标上） -->
    <OkrRelationPanel
      v-if="objective"
      source-type="objective"
      :source-id="objective.id"
      :modules="OKR_RELATE_MODULES"
      :exclude-ids="[objective.id]"
    />

    <SectionCard title="KR 指标口径" subtitle="对照检查指标是否可衡量（承诺型必须达成，挑战型允许不达成）">
      <div v-if="krs.length" class="okr-detail__metrics">
        <div v-for="kr in krs" :key="kr.id" class="okr-detail__metric" @click="goKr(kr)">
          <span class="okr-detail__metric-title">{{ kr.title }}</span>
          <span class="okr-detail__metric-meta">
            {{ metricLabel(kr) }} · {{ krTypeLabel(kr) }} · 权重 {{ formatWeight(kr.weight) }}
          </span>
          <span class="okr-detail__metric-range">
            {{ formatValueRange(kr.startValue, kr.targetValue, kr.unit) }} · 当前
            {{ formatMetricValue(kr.currentValue, kr.unit) }}
          </span>
        </div>
      </div>
      <EmptyState v-else description="该目标下暂无 KR" />
    </SectionCard>

    <!-- 本目标的新建 KR：所属目标固定为本目标，表单内不再给切换入口 -->
    <KrFormDrawer
      :show="showKrForm"
      title="新建 KR"
      :submitting="krSubmitting"
      :attachable-objectives="attachableObjectives"
      @update:show="showKrForm = $event"
      @submit="submitCreateKr"
    />
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  /* 20261107-chenweihua:四周间距交给布局层 page-host（p-16px）统一注入，
     详情页根元素不再叠加 24px，避免内容区内外两层留白 */
  padding: 0;
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__error {
  margin: 0;
  font-size: 12px;
  color: var(--okr-danger);
}

.okr-detail__crumb {
  display: flex;
  align-items: center;
  margin-bottom: var(--okr-space-field);
}

.okr-detail__crumb-muted {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-section);
}

.okr-detail__main {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  min-width: 0;
}

.okr-detail__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-field);
}

.okr-detail__tag {
  padding: 2px 8px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-surface-muted);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-detail__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-detail__desc {
  margin: 0;
  max-width: 760px;
  font-size: 13px;
  line-height: 22px;
  color: var(--okr-text-secondary);
}

.okr-detail__meta {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

/* 附件一排展示，文件多时换行而不是把描述区撑宽 */
.okr-detail__attach {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-inline);
  margin: 0;
  font-size: 12px;
  line-height: 20px;
}

.okr-detail__attach-label {
  color: var(--okr-text-tertiary);
}

.okr-detail__attach-link {
  color: var(--okr-primary);
  text-decoration: none;
}

.okr-detail__attach-link:hover {
  text-decoration: underline;
}

.okr-detail__side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--okr-space-field);
  flex-shrink: 0;
}

.okr-detail__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--okr-space-gap);
}

.okr-detail__metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.okr-detail__metric:hover {
  border-color: var(--okr-border-strong);
}

.okr-detail__metric-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-detail__metric-meta {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__metric-range {
  font-size: 12px;
  color: var(--okr-text-secondary);
  font-variant-numeric: tabular-nums;
}
</style>
