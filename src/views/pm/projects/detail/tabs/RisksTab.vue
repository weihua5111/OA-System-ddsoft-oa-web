<script setup lang="ts">
// 20261127-chenweihua：风险 tab——矩阵热力 + 登记册。矩阵格点击=概率×影响组合筛选（API 无此参数，
// 前端过滤）；一次拉全量（分页上限 1000）保证矩阵计数与表格同源，表格前端分页。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NPopconfirm, NSpace, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmRiskApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import { requestErrorText } from '@/utils/info';
import type { PmRisk } from '@/types/api/pm';
import { pmSettle } from '../../components/pm-data';
import RiskMatrixGrid from '../components/risk/RiskMatrixGrid.vue';
import RiskFormModal from '../components/risk/RiskFormModal.vue';
import {
  RISK_LEVEL_CN,
  RISK_STATUS_OPTIONS,
  RISK_STRATEGY_OPTIONS,
  cnOf,
  riskLevelTagType,
  riskStatusTagType
} from '../components/risk/riskShared';

const props = defineProps<{ projectId: string }>();
const message = useMessage();
const dialog = useDialog();
const router = useRouter();
const pmStore = usePmStore();

const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmRisk[]>([]);
const statusFilter = ref<string | null>(null);
const cellFilter = ref<{ probability: number; impact: number } | null>(null);
const modalShow = ref(false);
const editing = ref<PmRisk | null>(null);
const red = ref(15);
const yellow = ref(8);

const filtered = computed(() =>
  rows.value.filter(r => {
    if (statusFilter.value && r.status !== statusFilter.value) return false;
    if (
      cellFilter.value &&
      (Number(r.probability) !== cellFilter.value.probability || Number(r.impact) !== cellFilter.value.impact)
    ) {
      return false;
    }
    return true;
  })
);

const tablePagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() => pmRiskApi.page({ projectId: props.projectId, pageNum: 1, pageSize: 1000 }));
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data?.rows ?? [];
}

async function loadThresholds() {
  // 阈值来自项目配置（缺省 15/8）；配置读取失败不阻塞登记册主体
  try {
    const config = await pmStore.loadConfig(props.projectId);
    red.value = Number(config?.riskThresholds?.red ?? 15);
    yellow.value = Number(config?.riskThresholds?.yellow ?? 8);
  } catch {
    red.value = 15;
    yellow.value = 8;
  }
}

function openCreate() {
  editing.value = null;
  modalShow.value = true;
}

function openEdit(row: PmRisk) {
  editing.value = row;
  modalShow.value = true;
}

function goIssues() {
  router.push(`/pm/projects/detail/${props.projectId}?tab=issues`);
}

function confirmToIssue(row: PmRisk) {
  dialog.warning({
    title: '转为问题',
    content: `将风险 ${row.riskCode ?? ''} 一键转为问题日志，并建立双向关联（风险挂问题、问题挂风险），确认转换？`,
    positiveText: '确认转换',
    negativeText: '取消',
    onPositiveClick: async () => {
      const res = await pmSettle(() => pmRiskApi.toIssue(String(row.id)));
      if (!res.ok) {
        message.error(requestErrorText(res.error, '转问题失败'));
        return;
      }
      message.success('已转为问题，双向关联已建立，可在「问题」tab 查看');
      await load();
    }
  });
}

async function doRemove(row: PmRisk) {
  const res = await pmSettle(() => pmRiskApi.remove(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '删除失败'));
    return;
  }
  message.success('风险已删除');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板），与 task 簇 taskColumns 同口径
const columns: DataTableColumns<PmRisk> = [
  { title: '编号', key: 'riskCode', width: 88 },
  { title: '描述', key: 'description', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '分类', key: 'category', width: 90, render: r => r.category || '—' },
  { title: '概率', key: 'probability', width: 64, align: 'center' },
  { title: '影响', key: 'impact', width: 64, align: 'center' },
  {
    title: '评分',
    key: 'score',
    width: 64,
    align: 'center',
    render: r => h('strong', { class: 'risk-score' }, r.score ?? '—')
  },
  {
    title: '等级',
    key: 'level',
    width: 72,
    render: r =>
      h(
        NTag,
        { size: 'small', bordered: false, type: riskLevelTagType(r.level) },
        () => RISK_LEVEL_CN[r.level ?? ''] ?? '—'
      )
  },
  { title: '应对策略', key: 'strategy', width: 90, render: r => cnOf(RISK_STRATEGY_OPTIONS, r.strategy) },
  { title: '责任人', key: 'ownerName', width: 90, render: r => r.ownerName || '—' },
  {
    title: '状态',
    key: 'status',
    width: 84,
    render: r =>
      h(NTag, { size: 'small', bordered: false, type: riskStatusTagType(r.status) }, () =>
        cnOf(RISK_STATUS_OPTIONS, r.status)
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: r =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(r) }, () => '编辑'),
        r.issueId
          ? h(NButton, { size: 'tiny', quaternary: true, onClick: goIssues }, () => '查看问题')
          : h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'warning', onClick: () => confirmToIssue(r) },
              () => '转问题'
            ),
        h(
          NPopconfirm,
          { onPositiveClick: () => doRemove(r) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '确认删除该风险？'
          }
        )
      ])
  }
];

onMounted(() => {
  load();
  loadThresholds();
});
</script>

<template>
  <div class="risks-tab pv-panel">
    <div class="risks-top">
      <div class="matrix-block">
        <div class="block-title">风险矩阵</div>
        <RiskMatrixGrid
          :risks="rows"
          :red="red"
          :yellow="yellow"
          :selected="cellFilter"
          @select="cellFilter = $event"
        />
      </div>
      <div class="top-side">
        <div class="block-title">登记册</div>
        <div class="toolbar">
          <NSelect
            v-model:value="statusFilter"
            :options="RISK_STATUS_OPTIONS"
            placeholder="全部状态"
            clearable
            class="status-select"
          />
          <NTag v-if="cellFilter" size="small" closable :bordered="false" type="info" @close="cellFilter = null">
            概率{{ cellFilter.probability }} × 影响{{ cellFilter.impact }}
          </NTag>
          <span class="toolbar-hint">共 {{ rows.length }} 项，当前 {{ filtered.length }} 项</span>
          <NButton size="small" quaternary :loading="loading" @click="load">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
          <NButton size="small" type="primary" @click="openCreate">登记风险</NButton>
        </div>
      </div>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="风险登记册加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && rows.length === 0" description="暂无风险登记，识别项目风险后登记入册">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">登记风险</NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          :columns="columns"
          :data="filtered"
          :pagination="tablePagination"
          :bordered="false"
          :scroll-x="1160"
          size="small"
          :row-key="(r: PmRisk) => String(r.id)"
        />
      </div>
    </NSpin>

    <RiskFormModal
      v-model:show="modalShow"
      :project-id="projectId"
      :risk="editing"
      :red="red"
      :yellow="yellow"
      @saved="load"
    />
  </div>
</template>

<style scoped>
.risks-top {
  display: flex;
  gap: 32px;
  align-items: flex-start;
  padding-bottom: 16px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}
.block-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}
.top-side {
  flex: 1;
  min-width: 0;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.status-select {
  width: 160px;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.table-body {
  min-height: 200px;
}
.risks-tab :deep(.risk-score) {
  font-weight: 600;
  color: var(--text-1);
}
.risks-tab :deep(.n-data-table .n-data-table-td) {
  padding-top: 12px;
  padding-bottom: 12px;
}
</style>
