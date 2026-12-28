<script setup lang="ts">
// 20261225-chenweihua：FE-W12-01 AI 建议中心。
// 场景 / 状态 / 关键词筛选 + 分页；详情抽屉含字段级 diff 与依据；采纳、修改采纳（弹窗填修改后内容与说明）、拒绝（必填原因）。
// 数据出口：copilotApi.suggestion；建议均标注「AI 生成」标识。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import GlobalApprovalPanel from '../components/copilot/GlobalApprovalPanel.vue';
import { copilotApi } from '../api/copilot-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiSuggestion, SuggestionScene, SuggestionStatus } from '../demo/ext/copilot-ext';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditCopilotSuggestions' });

const trail = useDepthTrail();

const loading = ref(false);
const err = ref('');
const rows = ref<AiSuggestion[]>([]);
const total = ref(0);
const stats = reactive({ pending: 0, adopted: 0, modified: 0, rejected: 0 });

const query = reactive({
  scene: null as SuggestionScene | null,
  status: null as SuggestionStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

// 场景标签映射（与 demo 内 sceneLabel 同口径，供下拉与渲染共用）
const sceneOfMap: Record<SuggestionScene, string> = {
  RISK_ID: '风险识别',
  WP_DRAFT: '底稿编制',
  ISSUE_CLASSIFY: '问题定性',
  REMEDY_SUGG: '整改建议',
  REPORT_POLISH: '报告润色',
  WARN_JUDGE: '预警研判'
};

const SCENE_OPTIONS = (Object.keys(sceneOfMap) as SuggestionScene[]).map(s => ({
  label: sceneOfMap[s],
  value: s
}));

const STATUS_MAP: Record<SuggestionStatus, { label: string; type: 'warning' | 'success' | 'info' | 'error' }> = {
  PENDING: { label: '待处置', type: 'warning' },
  ADOPTED: { label: '已采纳', type: 'success' },
  MODIFIED: { label: '修改采纳', type: 'info' },
  REJECTED: { label: '已拒绝', type: 'error' }
};
const STATUS_OPTIONS = Object.entries(STATUS_MAP).map(([value, v]) => ({ label: v.label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await copilotApi.suggestion.page({
      scene: query.scene || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    const stat = await copilotApi.suggestion.page({ pageNum: 1, pageSize: 500 });
    const all = stat.rows || [];
    stats.pending = all.filter(x => x.status === 'PENDING').length;
    stats.adopted = all.filter(x => x.status === 'ADOPTED').length;
    stats.modified = all.filter(x => x.status === 'MODIFIED').length;
    stats.rejected = all.filter(x => x.status === 'REJECTED').length;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.scene = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AiSuggestion | null });

async function openDetail(row: AiSuggestion): Promise<void> {
  try {
    detail.item = await copilotApi.suggestion.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 采纳 ----------------

async function adopt(row: AiSuggestion): Promise<void> {
  try {
    await copilotApi.suggestion.adopt(row.id);
    trail.log(row.id, '采纳建议', `采纳编号 ${row.code} 的 AI 建议（演示内存态，刷新复位）`);
    toastOk('已采纳该建议');
    if (detail.item?.id === row.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 修改采纳弹窗 ----------------

const modifyModal = reactive({
  show: false,
  item: null as AiSuggestion | null,
  content: '',
  note: '',
  saving: false
});

function openModify(row: AiSuggestion): void {
  modifyModal.item = row;
  modifyModal.content = row.summary;
  modifyModal.note = '';
  modifyModal.show = true;
}

async function submitModify(): Promise<void> {
  if (!modifyModal.item) return;
  if (!modifyModal.content.trim()) {
    toastError('请填写修改后内容');
    return;
  }
  modifyModal.saving = true;
  try {
    await copilotApi.suggestion.modifiedAdopt(modifyModal.item.id, {
      modifiedContent: modifyModal.content.trim(),
      modifiedNote: modifyModal.note.trim()
    });
    trail.log(
      modifyModal.item.id,
      '修改采纳',
      `修改后内容：${modifyModal.content.trim().slice(0, 80)}${modifyModal.note.trim() ? `；说明：${modifyModal.note.trim()}` : ''}`
    );
    toastOk('已修改采纳');
    modifyModal.show = false;
    if (detail.item?.id === modifyModal.item?.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modifyModal.saving = false;
  }
}

// ---------------- 拒绝弹窗 ----------------

const rejectModal = reactive({
  show: false,
  item: null as AiSuggestion | null,
  reason: '',
  saving: false
});

function openReject(row: AiSuggestion): void {
  rejectModal.item = row;
  rejectModal.reason = '';
  rejectModal.show = true;
}

async function submitReject(): Promise<void> {
  if (!rejectModal.item) return;
  if (!rejectModal.reason.trim()) {
    toastError('拒绝须填写原因');
    return;
  }
  rejectModal.saving = true;
  try {
    await copilotApi.suggestion.reject(rejectModal.item.id, rejectModal.reason.trim());
    trail.log(rejectModal.item.id, '拒绝建议', `拒绝原因：${rejectModal.reason.trim()}`);
    toastOk('已拒绝该建议');
    rejectModal.show = false;
    if (detail.item?.id === rejectModal.item?.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    rejectModal.saving = false;
  }
}

// ---------------- 人工登记 / 删除 / 导出（C09 演示内存态） ----------------

const createModal = reactive({
  show: false,
  saving: false,
  model: {
    scene: 'RISK_ID' as SuggestionScene,
    refType: '项目' as AiSuggestion['refType'],
    refCode: '',
    summary: '',
    basis: '',
    confidence: 80
  }
});
const createFields = [
  { key: 'scene', label: '所属场景', type: 'select' as const, required: true, options: SCENE_OPTIONS },
  {
    key: 'refType',
    label: '关联对象类型',
    type: 'select' as const,
    required: true,
    options: [
      { label: '项目', value: '项目' },
      { label: '底稿', value: '底稿' },
      { label: '问题', value: '问题' }
    ]
  },
  { key: 'refCode', label: '关联对象编号', required: true, placeholder: '如 PRJ-2026-001 / WP-01' },
  { key: 'summary', label: '建议摘要', type: 'textarea' as const, required: true },
  { key: 'basis', label: '生成依据', type: 'textarea' as const, placeholder: '留空则标注为人工登记待复核' },
  { key: 'confidence', label: '置信度(%)', type: 'number' as const, min: 0, max: 100, required: true }
];

function openCreate(): void {
  createModal.model = {
    scene: 'RISK_ID',
    refType: '项目',
    refCode: '',
    summary: '',
    basis: '',
    confidence: 80
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  createModal.saving = true;
  try {
    const item = await copilotApi.suggestion.create({ ...createModal.model });
    trail.log(item.id, '人工登记建议', `登记编号 ${item.code}（演示内存态，刷新复位）`);
    toastOk('AI 建议已登记（演示内存态，刷新复位）');
    createModal.show = false;
    query.pageNum = 1;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function removeRow(row: AiSuggestion): Promise<void> {
  try {
    await copilotApi.suggestion.remove(row.id);
    trail.log(row.id, '删除建议', `删除编号 ${row.code}（演示内存态）`);
    toastOk('建议已删除（演示内存态，刷新复位）');
    if (detail.item?.id === row.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const checkedKeys = ref<Array<string | number>>([]);

function onCheckedChange(keys: Array<string | number>): void {
  checkedKeys.value = keys;
}

async function batchRemove(): Promise<void> {
  const selected = rows.value.filter(r => checkedKeys.value.includes(r.id));
  if (!selected.length) {
    toastError('请先勾选要删除的 AI 建议');
    return;
  }
  await Promise.all(selected.map(row => removeRow(row)));
  checkedKeys.value = [];
}

async function exportCsv(): Promise<void> {
  try {
    const page = await copilotApi.suggestion.page({
      scene: query.scene || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选结果为空，无可导出建议');
      return;
    }
    const n = downloadCsv(
      `AI建议中心-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      [
        '建议编号',
        '场景',
        '关联类型',
        '关联编号',
        '建议摘要',
        '置信度(%)',
        '生成时间',
        '状态',
        '采纳/修改内容',
        '拒绝原因'
      ],
      list.map(r => [
        r.code,
        sceneOfMap[r.scene],
        r.refType,
        r.refCode,
        r.summary,
        r.confidence,
        r.createdAt,
        STATUS_MAP[r.status].label,
        r.modifiedContent || '',
        r.rejectReason || ''
      ])
    );
    toastOk(`已导出 ${n} 条建议（CSV，基于当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

onMounted(load);

// ---------------- 表格列 ----------------

const suggestionColumns = [
  { type: 'selection' as const, width: 42 },
  {
    title: '建议编号',
    key: 'code',
    width: 150,
    render: (r: AiSuggestion) =>
      h('div', { class: 'code-cell' }, [
        h('span', { class: 'mono' }, r.code),
        h(NTag, { size: 'tiny', type: 'warning', bordered: false }, () => 'AI 生成')
      ])
  },
  { title: '场景', key: 'scene', width: 100, render: (r: AiSuggestion) => sceneOfMap[r.scene] },
  {
    title: '关联对象',
    key: 'ref',
    width: 170,
    render: (r: AiSuggestion) =>
      h('div', {}, [h('span', { class: 'ref-type' }, r.refType), h('span', { class: 'mono' }, r.refCode)])
  },
  {
    title: 'AI 建议摘要',
    key: 'summary',
    minWidth: 220,
    render: (r: AiSuggestion) => h('span', { class: 'ellipsis', title: r.summary }, r.summary)
  },
  {
    title: '置信度',
    key: 'confidence',
    width: 90,
    render: (r: AiSuggestion) => h('span', { class: 'conf' }, `${r.confidence}%`)
  },
  {
    title: '生成时间',
    key: 'createdAt',
    width: 130,
    render: (r: AiSuggestion) => h('span', { class: 'cell-sub' }, r.createdAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: AiSuggestion) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 268,
    fixed: 'right' as const,
    render: (r: AiSuggestion) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'PENDING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => adopt(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '采纳'),
                default: () => '确认直接采纳该 AI 建议？'
              }
            )
          : null,
        r.status === 'PENDING'
          ? h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openModify(r) }, () => '修改采纳')
          : null,
        r.status === 'PENDING'
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReject(r) }, () => '拒绝')
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除建议「${r.code}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="AI 建议中心"
    desc="Copilot 在风险识别、底稿编制、问题定性、整改建议、报告润色与预警研判场景生成的建议；顶部面板承载写操作「建议→待审批→已批准→已执行/已驳回」闭环，下方为只读分析类建议的采纳处置"
  >
    <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
    <template #actions>
      <AuditFilterBar>
        <NSelect
          v-model:value="query.scene"
          size="small"
          placeholder="所属场景"
          clearable
          :options="SCENE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="处置状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 关联对象 / 摘要"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" secondary :disabled="!total" @click="exportCsv">导出 CSV</NButton>
        <NButton size="small" type="primary" @click="openCreate">登记建议</NButton>
      </AuditFilterBar>
    </template>
    <PageAiAdvice page-key="copilot/suggestions" />
    <GlobalApprovalPanel />
    <NSpin :show="loading">
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.pending }}</span>
          <span class="kpi-label">待处置</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.adopted }}</span>
          <span class="kpi-label">已采纳</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.modified }}</span>
          <span class="kpi-label">修改采纳</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ stats.rejected }}</span>
          <span class="kpi-label">已拒绝</span>
        </div>
      </div>

      <PanelCard title="建议清单">
        <div v-if="err" class="err">加载失败：{{ err }}</div>

        <div class="batch-bar">
          <NPopconfirm @positive-click="batchRemove">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="checkedKeys.length === 0">
                批量删除
                <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
              </NButton>
            </template>
            确认删除选中的 {{ checkedKeys.length }} 条 AI 建议？仅作用于当前演示内存态，刷新后恢复种子。
          </NPopconfirm>
        </div>

        <NDataTable
          class="dt"
          :columns="suggestionColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的 AI 建议" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">登记建议</NButton>
            </NEmpty>
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">
            {{ detail.item.summary }}
            <NTag size="tiny" type="warning" :bordered="false" class="ai-tag">AI 生成</NTag>
          </div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ sceneOfMap[detail.item.scene] }}</span>
            <span>{{ detail.item.refType }} · {{ detail.item.refCode }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>置信度</label>
            {{ detail.item.confidence }}%
          </div>
          <div>
            <label>生成时间</label>
            {{ detail.item.createdAt }}
          </div>
          <div>
            <label>关联对象</label>
            {{ detail.item.refType }} {{ detail.item.refCode }}
          </div>
        </div>

        <div class="d-block">
          <label>字段级建议对比（原值 → 建议值）</label>
          <div v-if="detail.item.diff.length" class="diff-list">
            <div v-for="(d, i) in detail.item.diff" :key="i" class="diff-row">
              <div class="diff-field">{{ d.field }}</div>
              <div class="diff-cols">
                <div class="diff-old">
                  <span class="diff-label">原值</span>
                  <span>{{ d.oldValue }}</span>
                </div>
                <div class="diff-arrow">→</div>
                <div class="diff-new">
                  <span class="diff-label">建议值</span>
                  <span>{{ d.newValue }}</span>
                </div>
              </div>
            </div>
          </div>
          <NEmpty v-else description="本条建议无字段级变更。" size="small" />
        </div>

        <div class="d-block">
          <label>生成依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>

        <div v-if="detail.item.modifiedContent" class="d-block">
          <label>修改后内容</label>
          <p>{{ detail.item.modifiedContent }}</p>
          <p v-if="detail.item.modifiedNote" class="cell-sub">修改说明：{{ detail.item.modifiedNote }}</p>
        </div>

        <div v-if="detail.item.rejectReason" class="d-block">
          <label>拒绝原因</label>
          <p>{{ detail.item.rejectReason }}</p>
        </div>

        <div class="d-block">
          <label>处置轨迹（{{ trail.trailMap.get(detail.item.id)?.length || 0 }}）</label>
          <DepthTrailTimeline :items="trail.trailMap.get(detail.item.id) || []" />
        </div>

        <template #footer>
          <div class="m-foot" style="flex-wrap: wrap">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <template v-if="detail.item.status === 'PENDING'">
              <NButton size="small" type="error" @click="openReject(detail.item)">拒绝</NButton>
              <NButton size="small" type="info" @click="openModify(detail.item)">修改采纳</NButton>
              <NPopconfirm @positive-click="adopt(detail.item)">
                <template #trigger>
                  <NButton size="small" type="success">采纳</NButton>
                </template>
                确认直接采纳该 AI 建议？
              </NPopconfirm>
            </template>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="createModal.show"
      title="登记 AI 建议（演示内存态）"
      :fields="createFields"
      :model="createModal.model"
      :saving="createModal.saving"
      :width="580"
      @submit="submitCreate"
    />

    <!-- 修改采纳弹窗 -->
    <NModal v-model:show="modifyModal.show" preset="card" :style="{ width: '560px' }" title="修改采纳建议">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            修改后内容
            <i>*</i>
          </label>
          <NInput
            v-model:value="modifyModal.content"
            type="textarea"
            size="small"
            :rows="4"
            maxlength="500"
            show-count
          />
        </div>
        <div class="f-row span2">
          <label>修改说明</label>
          <NInput
            v-model:value="modifyModal.note"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明对 AI 建议做了哪些调整及理由"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modifyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modifyModal.saving" @click="submitModify">
            确认修改采纳
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 拒绝弹窗 -->
    <NModal v-model:show="rejectModal.show" preset="card" :style="{ width: '480px' }" title="拒绝 AI 建议">
      <div class="f-row span2">
        <label>
          拒绝原因
          <i>*</i>
        </label>
        <NInput
          v-model:value="rejectModal.reason"
          type="textarea"
          size="small"
          :rows="4"
          placeholder="说明该建议不采纳的原因"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="rejectModal.show = false">取消</NButton>
          <NButton size="small" type="error" :loading="rejectModal.saving" @click="submitReject">确认拒绝</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.code-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
}
.dt :deep(.ref-type) {
  display: inline-block;
  margin-right: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ellipsis) {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.conf) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.ref-type {
  display: inline-block;
  margin-right: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.code-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
}
.cell-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.conf {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.ai-tag {
  margin-left: 8px;
  vertical-align: middle;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-meta .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.diff-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.diff-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.diff-field {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.diff-cols {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
}
.diff-cols > div {
  min-width: 0;
}
.diff-label {
  display: block;
  font-size: 11px;
  color: var(--pv-muted);
  margin-bottom: 2px;
}
.diff-old,
.diff-new {
  display: flex;
  flex-direction: column;
  padding: 8px 10px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  line-height: 1.5;
}
.diff-old {
  background: rgb(var(--base-text-color) / 0.06);
  color: var(--pv-text-2);
}
.diff-new {
  background: var(--pv-primary-softer);
  color: var(--pv-text);
}
.diff-arrow {
  font-size: 14px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
</style>
