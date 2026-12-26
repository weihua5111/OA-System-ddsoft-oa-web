<script setup lang="ts">
// 20261114-chenweihua：供应商绩效记分卡页（五维评分 → 加权总分 → 绩效等级 → 评估流程 → 分层联动建议）。
// 依赖：demo/performance（数据层与口径常量）、demo/store（伙伴主档）、components/Pv* 组件。被依赖：路由 /partner/scorecard。
// 约束：阈值与等级映射只在数据层；页面只读派生结果，写操作全部走数据层动作函数；
//       分层联动只给建议，不在此处改分层。
import { computed, ref, watch } from 'vue';
import type { PerformanceGrade, ScorecardStatus, ScorecardView, TrendDirection } from './demo/performance';
import {
  GRADE_THRESHOLDS,
  PASS_SCORE_THRESHOLD,
  SCORECARD_DIMENSIONS,
  SCORECARD_PERIOD,
  SCORECARD_WEIGHTS,
  TREND_FLAT_DELTA,
  createScorecard,
  dimensionDesc,
  dimensionLabel,
  gradeLabel,
  partnerNameOf,
  pdb,
  performanceMetrics,
  scorecardStatusLabel,
  scorecardView,
  trendLabel
} from './demo/performance';
import { db } from './demo/store';
import PvPage from './components/PvPage.vue';
import PvScorecardRadar from './components/PvScorecardRadar.vue';
import PvScorecardReview from './components/PvScorecardReview.vue';
import PvScorecardTable from './components/PvScorecardTable.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';

defineOptions({ name: 'PartnerScorecardPage' });

const keyword = ref('');
const statusFilter = ref<string | null>(null);
const gradeFilter = ref<string | null>(null);
const trendFilter = ref<string | null>(null);
const selectedId = ref<string | null>(null);

const modalShow = ref(false);
const form = ref({ partnerId: '', period: SCORECARD_PERIOD });

const metrics = computed(() => performanceMetrics());

/** 全部记分卡的派生视图（口径统一由数据层给出） */
const views = computed<ScorecardView[]>(() => pdb.cards.map(c => scorecardView(c)));

const filtered = computed(() =>
  views.value.filter(v => {
    const name = partnerNameOf(v.card.partnerId);
    const hitKeyword =
      !keyword.value || `${name}${v.card.period}${v.grade}${v.suggestion.text}`.includes(keyword.value);
    const hitStatus = !statusFilter.value || v.card.status === statusFilter.value;
    const hitGrade = !gradeFilter.value || v.grade === gradeFilter.value;
    const hitTrend = !trendFilter.value || v.trend.direction === trendFilter.value;
    return hitKeyword && hitStatus && hitGrade && hitTrend;
  })
);

/** 选中的记分卡：默认跟随筛选结果的第一条 */
const selected = computed<ScorecardView | null>(() => {
  const hit = filtered.value.find(v => v.card.id === selectedId.value);
  return hit ?? filtered.value[0] ?? null;
});

watch(filtered, list => {
  if (!list.some(v => v.card.id === selectedId.value)) selectedId.value = list[0]?.card.id ?? null;
});

/** 雷达图数据：本期与上期五维得分 */
const radarPoints = computed(() => {
  const card = selected.value?.card;
  return SCORECARD_DIMENSIONS.map(d => ({
    label: dimensionLabel[d],
    value: card?.scores[d] ?? 0
  }));
});
const radarPrevious = computed(() => {
  const card = selected.value?.card;
  return SCORECARD_DIMENSIONS.map(d => ({
    label: dimensionLabel[d],
    value: card?.prevScores[d] ?? 0
  }));
});

const statCards = computed(() => [
  {
    key: 'all',
    label: '评估伙伴数',
    value: metrics.value.evaluatedPartners,
    icon: 'mdi:account-group-outline',
    tone: 'primary' as const
  },
  {
    key: 'published',
    label: '已发布记分卡数',
    value: metrics.value.publishedCount,
    icon: 'mdi:check-decagram-outline',
    tone: 'success' as const
  },
  {
    key: 'avg',
    label: '平均加权总分（已发布）',
    value: metrics.value.avgTotal.toFixed(1),
    icon: 'mdi:chart-line',
    tone: 'info' as const
  },
  {
    key: 'reviewing',
    label: '需复核数',
    value: metrics.value.pendingReviewCount,
    icon: 'mdi:clock-alert-outline',
    tone: 'warning' as const
  },
  {
    key: 'unqualified',
    label: `不合格伙伴数（低于 ${PASS_SCORE_THRESHOLD} 分）`,
    value: metrics.value.unqualifiedCount,
    icon: 'mdi:alert-octagon-outline',
    tone: 'danger' as const
  }
]);

/** 指标卡点击即筛选（平均分卡只清筛选） */
function pickCard(key: string): void {
  if (key === 'all') {
    statusFilter.value = null;
    gradeFilter.value = null;
    trendFilter.value = null;
  } else if (key === 'published') {
    statusFilter.value = 'published';
    gradeFilter.value = null;
    trendFilter.value = null;
  } else if (key === 'reviewing') {
    statusFilter.value = 'reviewing';
    gradeFilter.value = null;
    trendFilter.value = null;
  } else if (key === 'unqualified') {
    statusFilter.value = 'published';
    gradeFilter.value = 'E';
    trendFilter.value = null;
  } else {
    statusFilter.value = null;
    gradeFilter.value = null;
    trendFilter.value = null;
  }
}

const searchFilters = computed(() => [
  {
    key: 'status',
    label: '状态',
    options: (Object.keys(scorecardStatusLabel) as ScorecardStatus[]).map(s => ({
      label: scorecardStatusLabel[s],
      value: s
    }))
  },
  {
    key: 'grade',
    label: '等级',
    options: (Object.keys(gradeLabel) as PerformanceGrade[]).map(g => ({ label: gradeLabel[g], value: g }))
  },
  {
    key: 'trend',
    label: '环比',
    options: (Object.keys(trendLabel) as TrendDirection[]).map(t => ({ label: trendLabel[t], value: t }))
  }
]);

const searchValues = computed(() => ({
  status: statusFilter.value,
  grade: gradeFilter.value,
  trend: trendFilter.value
}));

function onFilter(key: string, value: string | null): void {
  if (key === 'status') statusFilter.value = value;
  else if (key === 'grade') gradeFilter.value = value;
  else trendFilter.value = value;
}

function resetSearch(): void {
  keyword.value = '';
  statusFilter.value = null;
  gradeFilter.value = null;
  trendFilter.value = null;
}

function openCreate(): void {
  form.value = { partnerId: '', period: SCORECARD_PERIOD };
  modalShow.value = true;
}

async function submitCreate(): Promise<void> {
  const ok = await createScorecard({ partnerId: form.value.partnerId, period: form.value.period });
  if (ok) {
    modalShow.value = false;
    selectedId.value = pdb.cards[0]?.id ?? null;
  }
}

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
</script>

<template>
  <PvPage
    title="供应商绩效记分卡"
    desc="五维评分（质量/交付/成本/服务/合规）按权重加权成总分，总分映射到绩效等级；记分卡走「评分 → 复核 → 发布」后才生效。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / 周期 / 建议"
        :filters="searchFilters"
        :values="searchValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="resetSearch"
      >
        <template #actions>
          <span class="sc-hint">复核人不得与评分人相同；未完成复核不得发布</span>
        </template>
      </PvSearchBar>
    </template>
    <template #actions>
      <NButton type="primary" @click="openCreate">＋ 新建记分卡</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.key">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="
            (c.key === 'all' && !statusFilter && !gradeFilter) ||
            (c.key === 'published' && statusFilter === 'published' && !gradeFilter) ||
            (c.key === 'reviewing' && statusFilter === 'reviewing') ||
            (c.key === 'unqualified' && statusFilter === 'published' && gradeFilter === 'E')
          "
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NAlert type="info" :bordered="false" class="sc-alert">
      <template #header>总分与等级怎么算出来的</template>
      加权总分 = Σ(各维度得分 × 权重)，权重合计必须等于 100%（不满足会被拦下）；等级按阈值表判定：
      {{ GRADE_THRESHOLDS.map(t => `${t.grade} ≥ ${t.min}`).join('，') }}，合格线
      {{ PASS_SCORE_THRESHOLD }} 分，低于即为不合格。环比方向的分差绝对值不超过 {{ TREND_FLAT_DELTA }} 分视为持平。
      默认权重：{{
        SCORECARD_DIMENSIONS.map(d => `${dimensionLabel[d]} ${(SCORECARD_WEIGHTS[d] * 100).toFixed(0)}%`).join(' / ')
      }}。 分层建议不自动生效，分层调整仍在分层治理页走二次确认。
    </NAlert>

    <div class="sc-row">
      <NCard title="五维雷达（本期 vs 上期）" size="small" :bordered="false" class="sc-radar-card">
        <PvScorecardRadar :points="radarPoints" :previous="radarPrevious" />
        <ul class="sc-dim-desc">
          <li v-for="d in SCORECARD_DIMENSIONS" :key="d">
            <strong>{{ dimensionLabel[d] }}</strong>
            {{ dimensionDesc[d] }}
          </li>
        </ul>
      </NCard>

      <NCard title="评估流程（评分 → 复核 → 发布）" size="small" :bordered="false" class="sc-review-card">
        <PvScorecardReview :view="selected" />
      </NCard>
    </div>

    <PvScorecardTable :rows="filtered" :selected-id="selected?.card.id" @select="(id: string) => (selectedId = id)" />

    <NModal
      :show="modalShow"
      preset="card"
      class="sc-modal"
      title="新建记分卡"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <NForm label-placement="left" label-width="72" size="small">
        <NFormItem label="评估伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            placeholder="请选择评估伙伴"
            filterable
            @update:value="(v: string | number | null) => (form.partnerId = String(v ?? ''))"
          />
        </NFormItem>
        <NFormItem label="评估周期">
          <NInput
            :value="form.period"
            placeholder="如 2026-Q3"
            @update:value="(v: string | null) => (form.period = v ?? '')"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">创建</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.sc-alert {
  border-radius: var(--pv-radius);
  line-height: 1.7;
}
.sc-row {
  display: grid;
  grid-template-columns: minmax(320px, 1fr) minmax(360px, 1.2fr);
  gap: 12px;
}
@media (max-width: 1100px) {
  .sc-row {
    grid-template-columns: 1fr;
  }
}
.sc-dim-desc {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.sc-dim-desc strong {
  margin-right: 6px;
  color: var(--pv-text-2);
}
.sc-hint {
  font-size: 12px;
  color: var(--pv-faint);
}
.sc-modal {
  width: 520px;
}
</style>
