<script setup lang="ts">
/**
 * OKR 风险看板 + 中期干预（O12）
 *
 * 20261106-chenweihua：整页重写，旧版有四类问题（每一条都对着后端源码核过）：
 * 1. 🔴 「风险等级」是前端发明的第四套状态：`calcRiskLevel(...)` 把达成率/信心度/停滞天数
 *    聚合成 `ON_TRACK|AT_RISK|OFF_TRACK` 并画成卡片左边框色。后端既没有这一列也没有这个接口；
 *    真实可依赖的只有两套档位：KR 上的 `confidence`（负责人自报，打卡写入）
 *    与干预扫描里的 `health`（系统算，`HealthChecker`）。聚合推导一并删掉——
 *    界面不能承诺数据层没有的东西。
 * 2. 🔴 干预决策写在组件 `ref` 里，刷新即丢，还能「修改决策」。真实接口是
 *    `POST /okr/intervention/decide/{krId}?type=&reason=`，且后端**拒绝覆盖**已决策的 KR。
 *    现在决策交给 `OkrInterventionPanel`，提交前二次确认，界面上不再有「修改决策」入口。
 * 3. 🔴 三个死按钮（「+ 登记风险」「升级阻塞」「调整目标」）没有任何 handler；
 *    「关闭 KR」调的 `createChangeLog` 后端没有 POST 端点，`status:'DONE'` 也不是后端取值
 *    （真实是 `abandoned`）。登记阻塞的真实入口在 KR 详情页的阻塞面板，
 *    本页改为指向它，不再做第二个录入表单。
 * 4. 大写枚举全部换成后端小写值：`RESOLVED` → `resolved`、`MEDIUM` → 信心度三档。
 *    旧代码的比对恒为 false，「未解决阻塞」数永远是全量、「停滞」判定永远不成立。
 *
 * 权限提醒（20261110-chenweihua 审计 B11 更正）：`okr:intervention:list` / `okr:intervention:edit`
 * 已在 V20261020_31__okr_permissions.sql 入库（menu_id 9698/9699）并绑定超管，
 * 早期注释里「权限码不在种子数据里、非超管必然 403」的说法已经不成立；现在 403 只代表
 * 当前角色没被授予这两个码。这不是前端能修的，页面把后端错误原文显示出来并给出排查入口。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  decideIntervention,
  fetchInterventionDecisions,
  fetchKeyResults,
  fetchObjectives,
  fetchOpenBlockers,
  fetchTeams,
  scanInterventions
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import OkrInterventionPanel from '@/views/okr/components/OkrInterventionPanel.vue';
import OkrScopeSelect from '@/views/okr/components/OkrScopeSelect.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import PageHeader from '@/views/okr/components/PageHeader.vue';
import PageToolbar from '@/views/okr/components/PageToolbar.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { PLACEHOLDER, ellipsis, formatDate } from '@/views/okr/utils/format';
import { notifyError } from '@/views/okr/utils/notify';
import { BLOCKER_SEVERITY_LABEL } from '@/types/api/okr';
import type { BlockerSeverity, Confidence, InterventionType, OkrBlocker, OkrKeyResult } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs, loading: krsLoading } = useOkrPage(fetchKeyResults);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: blockers, loading: blockersLoading } = useOkrPage(() =>
  fetchOpenBlockers(store.cycleId, store.deptId || undefined)
);
const { data: teams } = useOkrPage(() => fetchTeams());

/** 干预清单与决策：后端只认 cycleId，部门范围不参与（权限不足时 error 里就是 403 原文） */
const { data: scanItems, loading: scanLoading, error: scanError } = useOkrPage(() => scanInterventions(store.cycleId));
const { data: decisions } = useOkrPage(() => fetchInterventionDecisions(store.cycleId));

/**
 * 干预接口返回 403 时的排查文案。
 *
 * 20261110-chenweihua（审计 B11）：原文写的是「两个权限码未进种子数据，非超管必然 403」，
 * 这与现网不符 —— okr:intervention:list / okr:intervention:edit 早已在
 * V20261020_31__okr_permissions.sql 里入库（menu_id 9698/9699）并绑定超管。
 * 留着那句话会让人去补一份重复的种子，还会掩盖真正缺码的那一族（okr:plan:*），
 * 所以改成指向真实的排查入口：当前角色有没有被授予这两个码。
 * 文案放在脚本常量里而不是模板上：中文长句在模板换行会被 prettier 补出一个多余空格。
 */
const intervention403Hint =
  'okr:intervention:list / okr:intervention:edit 已在权限种子中（V20261020_31，menu_id 9698/9699）。出现 403 说明当前角色未被授予该权限，请到「系统管理 · 角色」勾选后重新登录。';

const tab = ref<'risk' | 'intervention' | 'blocker'>('risk');

function setTab(value: string | number): void {
  tab.value = value === 'intervention' || value === 'blocker' ? value : 'risk';
}

/* ---------- 字典与范围 ---------- */

const objectiveById = computed(() => {
  const map = new Map<string, string>();
  (objectives.value ?? []).forEach(item => map.set(item.id, item.title));
  return map;
});

const deptByObjective = computed(() => {
  const map = new Map<string, string>();
  (objectives.value ?? []).forEach(item => {
    if (item.deptId) map.set(item.id, item.deptId);
  });
  return map;
});

/**
 * 🔴 后端 `/okr/keyResult/page` 不收 deptId（只有 /goal/page、/blocker/open、/stat/* 收），
 * 而风险清单要跟着范围切换走。这里复刻后端同一条口径而不是另发明一套分组：
 * KR 自身部门为空时回退所属目标部门（见 `MidTermInterventionService.isKeyResultVisible`）。
 */
function effectiveDeptId(kr: OkrKeyResult): string {
  if (kr.deptId) return kr.deptId;
  return deptByObjective.value.get(kr.objectiveId) ?? '';
}

function objectiveTitle(objectiveId: string): string {
  return objectiveById.value.get(objectiveId) ?? objectiveId;
}

function krTitle(keyResultId: string): string {
  return (krs.value ?? []).find(kr => kr.id === keyResultId)?.title ?? `KR ${keyResultId}`;
}

/* ---------- 风险清单（KR × 自报信心度 × 未闭环阻塞） ---------- */

/** 已放弃的 KR 不进风险清单：与统计口径一致，否则本页的「风险数」和统计页对不上 */
const scopedKrs = computed(() =>
  (krs.value ?? []).filter(kr => kr.status !== 'abandoned' && (!store.deptId || effectiveDeptId(kr) === store.deptId))
);

const SEVERITY_ORDER: Confidence[] = ['off_track', 'at_risk', 'on_track'];

function severityWeight(confidence: Confidence | null): number {
  const index = confidence ? SEVERITY_ORDER.indexOf(confidence) : -1;
  // 自报信心度为空 = 本周期还没打过卡，比「已偏航」更需要被看到，排最前
  return confidence && index >= 0 ? index + 1 : 0;
}

const blockersByKr = computed(() => {
  const map = new Map<string, OkrBlocker[]>();
  (blockers.value ?? []).forEach(blocker => {
    const list = map.get(blocker.keyResultId);
    if (list) list.push(blocker);
    else map.set(blocker.keyResultId, [blocker]);
  });
  return map;
});

const riskRows = computed(() =>
  scopedKrs.value
    .map(kr => ({ kr, openBlockers: blockersByKr.value.get(kr.id) ?? [] }))
    .sort((a, b) => {
      const weight = severityWeight(a.kr.confidence) - severityWeight(b.kr.confidence);
      if (weight !== 0) return weight;
      return b.openBlockers.length - a.openBlockers.length;
    })
);

const atRiskCount = computed(() => scopedKrs.value.filter(kr => kr.confidence === 'at_risk').length);
const offTrackCount = computed(() => scopedKrs.value.filter(kr => kr.confidence === 'off_track').length);
const uncheckedCount = computed(() => scopedKrs.value.filter(kr => !kr.confidence).length);

/* ---------- 阻塞看板 ---------- */

/** 后端 `BlockerApplicationService.SEVERITIES` 白名单的展示顺序（不是枚举类，没有天然序） */
const SEVERITY_WEIGHT: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

function severityRank(blocker: OkrBlocker): number {
  return SEVERITY_WEIGHT[blocker.severity ?? ''] ?? 4;
}

const blockerRows = computed(() =>
  (blockers.value ?? [])
    .slice()
    .sort((a, b) => severityRank(a) - severityRank(b) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
);

const overdueCount = computed(() => {
  const today = new Date().toISOString().slice(0, 10);
  return (blockers.value ?? []).filter(blocker => blocker.dueDate !== null && blocker.dueDate < today).length;
});

function severityLabel(severity: string | null): string {
  if (!severity) return '未填严重程度';
  return BLOCKER_SEVERITY_LABEL[severity as BlockerSeverity] ?? severity;
}

/** 风险清单里的阻塞只做一句话摘要，明细与处理都在阻塞看板/KR 详情页 */
function blockerBrief(list: OkrBlocker[]): string {
  return list.map(blocker => `${severityLabel(blocker.severity)}·${ellipsis(blocker.title, 20)}`).join('；');
}

function goKr(keyResultId: string): void {
  router.push({ path: '/okr/key-result/detail', query: { id: keyResultId } });
}

/* ---------- 干预决策（本页唯一的写操作） ---------- */

const pendingId = ref('');

async function decide(payload: { keyResultId: string; type: InterventionType; reason: string }): Promise<void> {
  if (pendingId.value) return;
  pendingId.value = payload.keyResultId;
  try {
    await decideIntervention(payload.keyResultId, payload.type, payload.reason);
    store.notifyWritten(`「${krTitle(payload.keyResultId)}」的干预决策已记录`);
  } catch (error) {
    notifyError(error);
  } finally {
    pendingId.value = '';
  }
}
</script>

<template>
  <div class="okr-page">
    <PageHeader
      title="风险看板"
      description="风险信号只有两个真实来源：负责人自报的信心度（打卡写入）与后端健康检查的档位"
    >
      <PageToolbar>
        <OkrScopeSelect :teams="teams ?? []" />
      </PageToolbar>
    </PageHeader>

    <NAlert v-if="scanError" type="warning" :bordered="false" title="干预接口不可用">
      {{ scanError }}
      <span v-if="scanError.includes('403')">{{ intervention403Hint }}</span>
    </NAlert>

    <NTabs :value="tab" type="line" size="small" @update:value="setTab">
      <NTabPane name="risk" tab="风险清单">
        <section class="okr-page__stats">
          <StatCard
            label="有风险"
            :value="String(atRiskCount)"
            hint="信心度自报为「有风险」"
            accent="var(--okr-warning)"
          />
          <StatCard
            label="已偏航"
            :value="String(offTrackCount)"
            hint="信心度自报为「已偏航」"
            accent="var(--okr-danger)"
          />
          <StatCard label="未填信心度" :value="String(uncheckedCount)" hint="本周期还没打过卡的 KR" />
          <StatCard label="未闭环阻塞" :value="String(blockerRows.length)" hint="状态为未解决或处理中" />
        </section>

        <SectionCard
          :title="`风险清单（${riskRows.length} 条 KR）`"
          subtitle="按信心度严重度排序；已放弃的 KR 不列"
          :loading="krsLoading"
        >
          <ul v-if="riskRows.length" class="okr-page__risks">
            <li v-for="row in riskRows" :key="row.kr.id" class="okr-page__risk">
              <div class="okr-page__risk-main">
                <p class="okr-page__risk-head">
                  <ConfidenceTag :confidence="row.kr.confidence ?? ''" size="tiny" :show-hint="false" />
                  <OkrTitleLink :id="row.kr.id" :label="row.kr.title" type="kr" link-class="okr-page__risk-title" />
                </p>
                <p class="okr-page__risk-meta">
                  所属目标
                  <OkrTitleLink
                    :id="row.kr.objectiveId"
                    :label="objectiveTitle(row.kr.objectiveId)"
                    link-class="okr-page__risk-meta-link"
                  />
                  · 负责人 {{ row.kr.ownerName || PLACEHOLDER }} · 进度 {{ row.kr.progress }}%
                </p>
                <KrWeightBar
                  :weight="row.kr.weight"
                  :achievement="row.kr.progress"
                  :start-value="row.kr.startValue"
                  :target-value="row.kr.targetValue"
                  :current-value="row.kr.currentValue"
                  :direction="row.kr.direction"
                  compact
                />
                <p v-if="row.openBlockers.length" class="okr-page__risk-blocker">
                  未闭环阻塞 {{ row.openBlockers.length }} 个：{{ blockerBrief(row.openBlockers) }}
                </p>
              </div>
              <NButton size="tiny" @click="goKr(row.kr.id)">详情与阻塞处理</NButton>
            </li>
          </ul>
          <EmptyState v-else-if="!krsLoading" size="small" description="当前范围内没有进行中的 KR" />
        </SectionCard>
      </NTabPane>

      <NTabPane name="intervention" tab="中期干预">
        <div class="okr-page__pane">
          <NAlert v-if="!store.cycleId" type="info" :bordered="false">当前周期未解析出来，干预清单无法取数。</NAlert>
          <OkrInterventionPanel
            v-else
            :items="scanItems ?? []"
            :decisions="decisions ?? []"
            :loading="scanLoading"
            :pending-id="pendingId"
            :title-of="krTitle"
            @decide="decide"
          />
        </div>
      </NTabPane>

      <NTabPane name="blocker" tab="阻塞看板">
        <section class="okr-page__stats">
          <StatCard label="未闭环阻塞" :value="String(blockerRows.length)" />
          <StatCard
            label="紧急"
            :value="String(blockerRows.filter(row => row.severity === 'critical').length)"
            accent="var(--okr-danger)"
          />
          <StatCard
            label="已升级"
            :value="String(blockerRows.filter(row => row.escalated === '1').length)"
            hint="升级痕迹是独立标记列，不是第五个状态"
          />
          <StatCard label="已过截止日" :value="String(overdueCount)" accent="var(--okr-warning)" />
        </section>

        <SectionCard
          title="未闭环阻塞"
          subtitle="本页只读：转处理中 / 升级 / 解决 / 关闭都在 KR 详情页的阻塞面板里做"
          :loading="blockersLoading"
        >
          <ul v-if="blockerRows.length" class="okr-page__blockers">
            <li v-for="blocker in blockerRows" :key="blocker.id" class="okr-page__blocker-row">
              <div class="okr-page__blocker-main">
                <p class="okr-page__blocker-head">
                  <span class="okr-page__blocker-severity">{{ severityLabel(blocker.severity) }}</span>
                  <StatusBadge :status="blocker.status" size="tiny" />
                  <NTag v-if="blocker.escalated === '1'" size="small" type="warning" :bordered="false">已升级</NTag>
                  <strong class="okr-page__blocker-title">{{ blocker.title }}</strong>
                </p>
                <p class="okr-page__blocker-meta">
                  KR
                  <OkrTitleLink
                    :id="blocker.keyResultId"
                    :label="krTitle(blocker.keyResultId)"
                    type="kr"
                    link-class="okr-page__risk-meta-link"
                  />
                  · 负责人 {{ blocker.ownerName || PLACEHOLDER }} · 截止
                  {{ blocker.dueDate ? formatDate(blocker.dueDate) : PLACEHOLDER }}
                </p>
                <p v-if="blocker.description" class="okr-page__blocker-desc">
                  {{ ellipsis(blocker.description, 80) }}
                </p>
              </div>
              <NButton size="tiny" @click="goKr(blocker.keyResultId)">去处理</NButton>
            </li>
          </ul>
          <EmptyState v-else-if="!blockersLoading" size="small" description="当前范围没有未闭环的阻塞" />
        </SectionCard>
      </NTabPane>
    </NTabs>
  </div>
</template>

<!-- 20261010-chenweihua:页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/index.css"></style>
