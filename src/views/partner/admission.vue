<script setup lang="ts">
// 20261113-chenweihua：准入审核（演示，决策 D4；审批只预留，当前人工审核 + 留痕）。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NSpace, NTag } from 'naive-ui';
import { type Admission, db, pushToast, reviewAdmission } from './demo/store';
import { roleLabel } from './demo/theme';
import { ADMISSION_PASS_SCORE, admissionScorecardOf, admissionVerdict } from './demo/admission-score';
import PvAdmissionScorecard from './components/PvAdmissionScorecard.vue';
import PvBadge from './components/PvBadge.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

// 20261114-chenweihua：文件名 admission.vue 是单词，ESLint 要求组件名多词；按「模块 + 页面」口径显式声明。
defineOptions({ name: 'PartnerAdmission' });

const router = useRouter();
const keyword = ref('');
const statusFilter = ref<string | null>('submitted');
const roleFilter = ref<string | null>(null);
const reviewing = ref<Admission | null>(null);
const opinion = ref('');
const roleOptions = Object.keys(roleLabel).map(k => ({ label: roleLabel[k], value: k }));
const sourceLabel: Record<string, string> = {
  manual: '人工录入',
  import: '批量导入',
  invite: '邀请注册',
  portal: '门户自主'
};
/*
  20261114-chenweihua：审核弹框尺寸保持内联（naive-ui 弹框 teleport 到 body，scoped 类够不到），
  但从模板里的静态 style 字面量改成脚本常量再绑定，避开 vue/no-static-inline-styles。
*/
const reviewModalStyle = {
  width: '100vw',
  height: '100dvh',
  maxWidth: '100vw',
  borderRadius: 0,
  display: 'flex',
  flexDirection: 'column'
};

const counts = computed(() => ({
  submitted: db.admissions.filter(a => a.status === 'submitted').length,
  approved: db.admissions.filter(a => a.status === 'approved').length,
  rejected: db.admissions.filter(a => a.status === 'rejected').length,
  draft: db.admissions.filter(a => a.status === 'draft').length
}));
const filtered = computed(() =>
  db.admissions.filter(
    a =>
      (!statusFilter.value || a.status === statusFilter.value) &&
      (!roleFilter.value || a.roleType === roleFilter.value) &&
      (!keyword.value || a.partnerName.includes(keyword.value) || a.admissionNo.includes(keyword.value))
  )
);
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 顶部指标卡：key 就是状态筛选值（null＝全部），点卡片即筛选，选中态回填 active */
const statCards = computed<
  {
    key: string | null;
    label: string;
    value: number;
    icon: string;
    tone: 'primary' | 'success' | 'warning' | 'danger' | 'default';
  }[]
>(() => [
  { key: null, label: '全部申请', value: db.admissions.length, icon: 'mdi:book-open-outline', tone: 'primary' },
  {
    key: 'submitted',
    label: '待审核',
    value: counts.value.submitted,
    icon: 'mdi:clipboard-clock-outline',
    tone: 'warning'
  },
  { key: 'approved', label: '已通过', value: counts.value.approved, icon: 'mdi:check-circle-outline', tone: 'success' },
  { key: 'rejected', label: '已驳回', value: counts.value.rejected, icon: 'mdi:close-circle-outline', tone: 'danger' },
  { key: 'draft', label: '草稿', value: counts.value.draft, icon: 'mdi:file-edit-outline', tone: 'default' }
]);

/** 折叠区只有「申请角色」一个下拉，值仍由本页 ref 持有，组件只回写 */
const filterDefs = [{ key: 'role', label: '申请角色', options: roleOptions }];
const filterValues = computed(() => ({ role: roleFilter.value }));
function onFilterChange(key: string, value: string | null): void {
  if (key === 'role') roleFilter.value = value;
}
/** 检索条「重置」：关键词与角色一起清空（状态由指标卡控制，不在此列） */
function resetAll(): void {
  keyword.value = '';
  roleFilter.value = null;
}

function openReview(a: Admission): void {
  reviewing.value = a;
  opinion.value = '';
}
/**
 * 20261115-chenweihua：准入通过前先过评分卡门禁（X4 财务风险 / 总分不达标都拦下），
 * 拦截时点名原因且不关弹窗，符合演示层「校验失败不关窗」的统一口径。
 */
function decide(approved: boolean): void {
  if (!reviewing.value) return;
  if (approved) {
    const verdict = admissionVerdict(admissionScorecardOf(reviewing.value.partnerId));
    if (!verdict.pass) {
      pushToast('warning', `准入被拦截：${verdict.reason}`);
      return;
    }
  }
  reviewAdmission(
    reviewing.value.id,
    approved,
    opinion.value || (approved ? '资质齐全，同意准入。' : '不符合准入要求。')
  );
  reviewing.value = null;
}
/**
 * 20261115-chenweihua：准入评分配色抽成函数，避开 no-nested-ternary；阈值与配色与原表达式一致。
 */
function scoreColor(score?: number): string {
  const s = score ?? 0;
  if (s >= 80) return '#2FA36B';
  if (s >= 60) return '#E0A030';
  return '#D64545';
}
/** 20261115-chenweihua：评分列改用评分卡加权总分（单一口径），申请自带分只作历史留档 */
function cardScoreOf(a: Admission): number {
  return admissionScorecardOf(a.partnerId).total;
}
function cardGradeOf(a: Admission): string {
  return admissionScorecardOf(a.partnerId).grade;
}
const columns: DataTableColumns<Admission> = [
  { title: '申请编号', key: 'admissionNo', width: 140 },
  {
    title: '伙伴',
    key: 'partnerName',
    minWidth: 200,
    render: a =>
      h('a', { class: 'link-name', onClick: () => router.push(`/partner/detail/${a.partnerId}`) }, a.partnerName)
  },
  { title: '申请角色', key: 'roleType', width: 110, render: a => h(PvBadge, { kind: 'role', value: a.roleType }) },
  {
    title: '来源',
    key: 'source',
    width: 100,
    render: a => h(NTag, { size: 'small', bordered: false }, () => sourceLabel[a.source])
  },
  {
    title: '评分',
    key: 'score',
    width: 90,
    sorter: (a, b) => cardScoreOf(a) - cardScoreOf(b),
    render: a =>
      h(
        'span',
        {
          class: 'score',
          style: { color: scoreColor(cardScoreOf(a)) }
        },
        `${cardScoreOf(a)} (${cardGradeOf(a)})`
      )
  },
  { title: '提交日期', key: 'submitDate', width: 120 },
  { title: '状态', key: 'status', width: 100, render: a => h(PvBadge, { kind: 'admission', value: a.status }) },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    render: a =>
      h(NSpace, { size: 4 }, () =>
        a.status === 'submitted'
          ? [h(NButton, { size: 'tiny', type: 'primary', onClick: () => openReview(a) }, () => '审核')]
          : [h(NButton, { size: 'tiny', quaternary: true, onClick: () => openReview(a) }, () => '查看')]
      )
  }
];
</script>

<template>
  <!-- 20261226-chenweihua：审核通过/驳回口径由检索条右侧整块提示并入页头疑问号（PvPage desc），不再占版面 -->
  <PvPage
    title="准入审核"
    desc="提交即建档 + 查重 · 人工审核通过→合格并生效角色。审批引擎（Flowable）已预留 process_inst_id，对接后由流程回调替换人工操作。 审核通过会自动将伙伴置为「合格」并生效对应角色；驳回退回「潜在」可再次申请。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / 申请编号"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      />
    </template>
    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="statusFilter === c.key"
          @click="statusFilter = c.key"
        />
      </NGi>
    </NGrid>
    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="filtered"
      :row-key="(r: Admission) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
    />

    <!--
      20261113-chenweihua：审核面板由右抽屉改为全屏弹框，与 PvEntity 详情弹框同一套规范。
      尺寸只用内联 style：naive-ui 弹框会 teleport 到 body，组件的 scoped 样式够不到它；
      但 .rv 这些类是本组件模板里的节点，data-v 属性照常带上，正文样式不受影响。
      卡片改成纵向 flex，正文 flex:1 + min-height:0 + overflow:auto，
      标题栏钉在顶部、评分卡与审核动作随正文滚动，不会被挤出视口。
    -->
    <NModal
      :show="!!reviewing"
      preset="card"
      title="准入审核"
      closable
      :style="reviewModalStyle"
      content-style="flex: 1; min-height: 0; overflow: auto"
      @update:show="
        (v: boolean) => {
          if (!v) reviewing = null;
        }
      "
    >
      <!-- 关闭动效期间弹框仍挂着内容节点，此时 reviewing 已置空，必须用 v-if 兜住 -->
      <div v-if="reviewing" class="rv">
        <div class="rv-head">
          <h3>{{ reviewing.partnerName }}</h3>
          <PvBadge kind="admission" :value="reviewing.status" />
        </div>
        <NDescriptions :column="1" size="small" bordered label-placement="left">
          <NDescriptionsItem label="申请编号">{{ reviewing.admissionNo }}</NDescriptionsItem>
          <NDescriptionsItem label="申请角色">{{ roleLabel[reviewing.roleType] }}</NDescriptionsItem>
          <NDescriptionsItem label="来源">{{ sourceLabel[reviewing.source] }}</NDescriptionsItem>
          <NDescriptionsItem label="提交日期">{{ reviewing.submitDate }}</NDescriptionsItem>
          <NDescriptionsItem label="评分卡总分">
            {{ admissionScorecardOf(reviewing.partnerId).total }} / 100（{{
              admissionScorecardOf(reviewing.partnerId).grade
            }}）
          </NDescriptionsItem>
          <NDescriptionsItem label="申请自报分">{{ reviewing.score ?? '—' }} / 100</NDescriptionsItem>
        </NDescriptions>
        <!-- 20261115-chenweihua：评分卡面板独立成组件，六维明细/财务健康度/阻断项统一从数据层取 -->
        <PvAdmissionScorecard :partner-id="reviewing.partnerId" />
        <p class="rv-tip">
          评分卡口径：资质完整性 / 财务状况 / 产能保障 / 质量体系 / 价格竞争力 / 地理位置加权， 通过线
          {{ ADMISSION_PASS_SCORE }} 分；财务高风险或总分不达标将拦截「通过准入」。
        </p>
        <template v-if="reviewing.status === 'submitted'">
          <h4>审核意见</h4>
          <NInput
            :value="opinion"
            type="textarea"
            :rows="3"
            placeholder="填写审核意见（审批预留：对接后由流程节点记录）"
            @update:value="(v: unknown) => (opinion = v as string)"
          />
          <div class="rv-actions">
            <NButton type="error" @click="decide(false)">驳回</NButton>
            <NButton type="primary" @click="decide(true)">通过准入</NButton>
          </div>
        </template>
        <template v-else>
          <h4>审核记录</h4>
          <div class="rv-record">
            {{ reviewing.reviewBy }} · {{ reviewing.reviewTime }}
            <p>{{ reviewing.reviewOpinion }}</p>
          </div>
        </template>
      </div>
    </NModal>
  </PvPage>
</template>

<style scoped>
:deep(.link-name) {
  color: var(--pv-primary);
  font-weight: 500;
  cursor: pointer;
}
:deep(.link-name:hover) {
  text-decoration: underline;
}
:deep(.score) {
  font-weight: 600;
}
.rv {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rv-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.rv-head h3 {
  margin: 0;
  font-size: 16px;
  color: var(--pv-text);
}
.rv-score p {
  font-size: 12px;
  color: var(--pv-faint);
  margin: 8px 0 0;
  line-height: 1.6;
}
/* 20261115-chenweihua：评分卡口径说明 */
.rv-tip {
  margin: 0;
  font-size: 12px;
  color: var(--pv-faint);
  line-height: 1.6;
}
.rv-bar {
  height: 8px;
  background: var(--pv-fill);
  border-radius: 2px;
  overflow: hidden;
}
.rv-bar span {
  display: block;
  height: 100%;
  border-radius: 2px;
  transition: width 0.5s;
}
.rv h4 {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--pv-primary);
}
.rv-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 6px;
}
.rv-record {
  background: var(--pv-fill);
  border-radius: 4px;
  padding: 12px 12px;
  font-size: 13px;
  color: var(--pv-muted);
}
.rv-record p {
  margin: 6px 0 0;
  color: var(--pv-text);
}
</style>
