<script setup lang="ts">
// 20261225-chenweihua：FE-W07-01 舞弊风险库。
// 左侧舞弊类型树（二级分类）+ 右侧风险列表（类型/等级/单位 + 关键词 + 分页）；
// 详情抽屉、新增风险、重新评估均为内存操作。数据出口：fraudCoreApi.risk。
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
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp, removeSelectedRows } from '../demo/ext/depth-C07';
import type { FraudRisk, FraudRiskLevel, FraudRiskTypeNode } from '../demo/ext/fraud-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'FraudRisk' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态评估轨迹（模块级响应式，会话内保留；定义在 LEVEL_MAP 之后）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});

const loading = ref(false);
const err = ref('');
const tree = ref<FraudRiskTypeNode[]>([]);
const units = ref<string[]>([]);
const rows = ref<FraudRisk[]>([]);
const total = ref(0);

const query = reactive({
  typeId: null as string | null,
  level: null as FraudRiskLevel | null,
  unit: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const LEVEL_MAP: Record<FraudRiskLevel, { label: string; type: 'default' | 'error' | 'warning' | 'info' }> = {
  CRITICAL: { label: '重大', type: 'error' },
  HIGH: { label: '高', type: 'warning' },
  MEDIUM: { label: '中', type: 'info' },
  LOW: { label: '低', type: 'default' }
};
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as FraudRiskLevel[]).map(v => ({ label: LEVEL_MAP[v].label, value: v }));

function ensureTrail(r: FraudRisk): TrailEntry[] {
  if (!trailMap[r.id]) {
    trailMap[r.id] = [
      {
        at: r.assessDate,
        action: '风险登记并首次评估',
        operator: r.owner || '审计组',
        note: `${r.code} · ${LEVEL_MAP[r.level].label}`
      }
    ];
  }
  return trailMap[r.id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  trailMap[id].unshift({ at: nowText(), action, operator: '审计监察部（演示）', note });
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function loadTree(): Promise<void> {
  // API 壳层 http 泛型为 unknown[]，演示态实际返回 FraudRiskTypeNode[]，此处仅做类型收口
  tree.value = (await fraudCoreApi.risk.tree()) as FraudRiskTypeNode[];
}

async function loadUnits(): Promise<void> {
  units.value = await fraudCoreApi.risk.units();
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await fraudCoreApi.risk.page({
      typeId: query.typeId,
      level: query.level,
      unit: query.unit,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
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
  query.typeId = null;
  query.level = null;
  query.unit = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function pickType(id: string): void {
  query.typeId = query.typeId === id ? null : id;
  search();
}

onMounted(async () => {
  await Promise.all([loadTree(), loadUnits()]);
  await load();
});

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as FraudRisk | null });

async function openDetail(row: FraudRisk): Promise<void> {
  try {
    detail.item = await fraudCoreApi.risk.detail(row.id);
    ensureTrail(detail.item);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增风险 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  form: {
    typeId: '',
    description: '',
    hotSpot: '',
    indicator: '',
    level: 'MEDIUM' as FraudRiskLevel,
    unit: '',
    owner: ''
  }
});

function openCreate(): void {
  modal.editingId = null;
  modal.form = {
    typeId: '',
    description: '',
    hotSpot: '',
    indicator: '',
    level: 'MEDIUM',
    unit: '',
    owner: ''
  };
  modal.show = true;
}

function openEdit(row: FraudRisk): void {
  modal.editingId = row.id;
  modal.form = {
    typeId: row.typeId,
    description: row.description,
    hotSpot: row.hotSpot,
    indicator: row.indicator,
    level: row.level,
    unit: row.unit,
    owner: row.owner
  };
  modal.show = true;
}

const typeOptions = computed(() =>
  tree.value.flatMap(t => t.children.map(c => ({ label: `${t.name} · ${c.name}`, value: c.id })))
);

async function submit(): Promise<void> {
  if (!modal.form.typeId) {
    toastError('请选择舞弊类型');
    return;
  }
  if (!modal.form.description.trim()) {
    toastError('请填写风险描述');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editingId) {
      await fraudCoreApi.risk.update(modal.editingId, modal.form);
      pushTrail(modal.editingId, '编辑风险信息', `等级：${LEVEL_MAP[modal.form.level].label}`);
      toastOk('风险信息已更新');
    } else {
      await fraudCoreApi.risk.create(modal.form);
      toastOk('风险已登记');
    }
    modal.show = false;
    await load();
    if (detail.item && detail.item.id === modal.editingId) {
      detail.item = await fraudCoreApi.risk.detail(detail.item.id);
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeRisk(row: FraudRisk): Promise<void> {
  try {
    await fraudCoreApi.risk.remove(row.id);
    pushTrail(row.id, '删除风险记录', row.code);
    toastOk('风险记录已删除（演示内存态，刷新后复位）');
    if (detail.item?.id === row.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const checkedRowKeys = ref<Array<string | number>>([]);
const batchRemoving = ref(false);

function onCheckChange(keys: Array<string | number>): void {
  checkedRowKeys.value = keys;
}

async function batchRemove(): Promise<void> {
  if (!checkedRowKeys.value.length || batchRemoving.value) return;
  batchRemoving.value = true;
  try {
    const count = await removeSelectedRows({
      rows: rows.value,
      keys: checkedRowKeys.value,
      keyOf: r => r.id,
      remove: async r => {
        await fraudCoreApi.risk.remove(r.id);
        pushTrail(r.id, '批量删除风险记录', r.code);
      }
    });
    checkedRowKeys.value = [];
    toastOk(`已批量删除 ${count} 条风险记录（演示内存态，刷新后复位）`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    batchRemoving.value = false;
  }
}

async function toggleStatus(row: FraudRisk): Promise<void> {
  const next = row.status === 'ACTIVE' ? 'MONITOR' : 'ACTIVE';
  try {
    await fraudCoreApi.risk.setStatus(row.id, next);
    pushTrail(
      row.id,
      next === 'MONITOR' ? '转入持续监测' : '恢复常态管控',
      `原状态：${row.status === 'ACTIVE' ? '管控中' : '监测中'}`
    );
    toastOk(next === 'MONITOR' ? '已转入持续监测' : '已恢复常态管控');
    await load();
    if (detail.item?.id === row.id) detail.item = await fraudCoreApi.risk.detail(row.id);
  } catch (e) {
    toastError(e);
  }
}

function exportDetail(r: FraudRisk): void {
  downloadCsv(
    `舞弊风险_${r.code}_${fileStamp()}.csv`,
    ['编号', '舞弊类型', '风险描述', '易发环节', '预警指标', '等级', '涉及单位', '负责人', '评估日期', '状态'],
    [
      [
        r.code,
        r.typeName,
        r.description,
        r.hotSpot,
        r.indicator,
        LEVEL_MAP[r.level].label,
        r.unit,
        r.owner,
        r.assessDate,
        r.status === 'ACTIVE' ? '管控中' : '监测中'
      ]
    ]
  );
  toastOk('已导出该风险记录（CSV）');
}

/** 基于当前筛选条件导出全量（非当前页）CSV */
async function exportCsv(): Promise<void> {
  try {
    const page = await fraudCoreApi.risk.page({
      typeId: query.typeId,
      level: query.level,
      unit: query.unit,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的风险记录');
      return;
    }
    downloadCsv(
      `舞弊风险库_${fileStamp()}.csv`,
      ['编号', '舞弊类型', '风险描述', '易发环节', '预警指标', '等级', '涉及单位', '负责人', '评估日期', '状态'],
      page.rows.map(r => [
        r.code,
        r.typeName,
        r.description,
        r.hotSpot,
        r.indicator,
        LEVEL_MAP[r.level].label,
        r.unit,
        r.owner,
        r.assessDate,
        r.status === 'ACTIVE' ? '管控中' : '监测中'
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条风险记录（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

async function reassess(row: FraudRisk): Promise<void> {
  try {
    await fraudCoreApi.risk.reassess(row.id);
    pushTrail(row.id, '重新评估', `评估日期更新为当天，等级：${LEVEL_MAP[row.level].label}`);
    toastOk('已重新评估，轨迹已记录');
    await load();
    if (detail.item && detail.item.id === row.id) {
      detail.item = await fraudCoreApi.risk.detail(row.id);
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 风险列表表格列 ----------------

const riskColumns: DataTableColumns<FraudRisk> = [
  { type: 'selection' },
  { title: '编号', key: 'code', width: 110, render: (r: FraudRisk) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险描述',
    key: 'description',
    render: (r: FraudRisk) => h('div', { class: 'ellipsis', title: r.description }, r.description)
  },
  {
    title: '易发环节',
    key: 'hotSpot',
    render: (r: FraudRisk) => h('div', { class: 'ellipsis', title: r.hotSpot }, r.hotSpot)
  },
  {
    title: '预警指标',
    key: 'indicator',
    render: (r: FraudRisk) => h('div', { class: 'ellipsis', title: r.indicator }, r.indicator)
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (r: FraudRisk) =>
      h(NTag, { size: 'tiny', bordered: false, type: LEVEL_MAP[r.level].type }, () => LEVEL_MAP[r.level].label)
  },
  {
    title: '管控状态',
    key: 'status',
    width: 90,
    render: (r: FraudRisk) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'warning' }, () =>
        r.status === 'ACTIVE' ? '管控中' : '监测中'
      )
  },
  { title: '涉及单位', key: 'unit', width: 170, render: (r: FraudRisk) => r.unit },
  {
    title: '评估日期',
    key: 'assessDate',
    width: 100,
    render: (r: FraudRisk) => h('span', { class: 'num' }, r.assessDate)
  },
  {
    title: '操作',
    key: 'ops',
    width: 268,
    fixed: 'right',
    render: (r: FraudRisk) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => reassess(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '重评'),
            default: () => `确认对「${r.code}」重新评估并更新评估日期？`
          }
        ),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => toggleStatus(r) }, () =>
          r.status === 'ACTIVE' ? '转监测' : '恢复管控'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRisk(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除风险「${r.code}」？删除后演示内存态不可恢复（刷新可复位种子）。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="舞弊风险库"
    desc="按舞弊类型归集资金资产、采购供应、销售合同、人力与信息合规类风险，记录易发环节、预警指标与等级评估"
  >
    <PageAiAdvice page-key="fraud/risk" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.unit"
          size="small"
          placeholder="涉及单位"
          clearable
          :options="units.map(u => ({ label: u, value: u }))"
          style="width: 190px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 描述 / 易发环节 / 预警指标"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedRowKeys.length" :loading="batchRemoving">
            批量删除
            <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedRowKeys.length }} 条风险记录？删除仅影响当前演示内存数据。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增风险</NButton>
    </template>

    <div class="layout">
      <PanelCard title="舞弊类型" extra="二级分类">
        <div class="type-tree">
          <div v-for="t in tree" :key="t.id" class="type-group">
            <button class="type-node" :class="{ active: query.typeId === t.id }" @click="pickType(t.id)">
              {{ t.name }}
            </button>
            <div class="type-children">
              <button
                v-for="c in t.children"
                :key="c.id"
                class="type-child"
                :class="{ active: query.typeId === c.id }"
                @click="pickType(c.id)"
              >
                {{ c.name }}
              </button>
              <NEmpty v-if="!t.children.length" size="small" description="暂无子分类" />
            </div>
          </div>
          <NEmpty v-if="!tree.length" size="small" description="暂无舞弊类型" />
        </div>
      </PanelCard>

      <div class="main">
        <div v-if="err" class="err">加载失败：{{ err }}</div>

        <div class="card">
          <NSpin :show="loading">
            <NDataTable
              class="dt"
              :columns="riskColumns"
              :data="rows"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="r => r.id"
              :checked-row-keys="checkedRowKeys"
              @update:checked-row-keys="onCheckChange"
            >
              <template #empty>
                <NEmpty description="当前筛选下暂无舞弊风险记录" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openCreate">新增风险</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </NSpin>

          <div class="pager">
            <span class="pager-text">{{ rangeText }}</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </div>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.typeName }}风险</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="LEVEL_MAP[detail.item.level].type">
              {{ LEVEL_MAP[detail.item.level].label }}
            </NTag>
            <NTag size="small" :bordered="false" :type="detail.item.status === 'ACTIVE' ? 'success' : 'warning'">
              {{ detail.item.status === 'ACTIVE' ? '管控中' : '监测中' }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.unit }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>风险描述</label>
          <p>{{ detail.item.description }}</p>
        </div>
        <div class="d-grid">
          <div>
            <label>易发环节</label>
            {{ detail.item.hotSpot || '-' }}
          </div>
          <div>
            <label>风险负责人</label>
            {{ detail.item.owner || '-' }}
          </div>
          <div>
            <label>评估日期</label>
            {{ detail.item.assessDate }}
          </div>
        </div>
        <div class="d-block">
          <label>预警指标</label>
          <p>{{ detail.item.indicator }}</p>
        </div>
        <div class="d-block">
          <label>评估轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无评估轨迹" size="small" />
        </div>

        <template #footer>
          <div class="d-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail(detail.item)">导出本条</NButton>
            <NButton size="small" type="info" @click="toggleStatus(detail.item)">
              {{ detail.item.status === 'ACTIVE' ? '转持续监测' : '恢复管控' }}
            </NButton>
            <NButton size="small" type="warning" @click="reassess(detail.item)">重新评估</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item)">编辑</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑风险 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editingId ? '编辑舞弊风险' : '新增舞弊风险'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            舞弊类型
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.typeId"
            size="small"
            :options="typeOptions"
            placeholder="选择二级舞弊类型"
          />
        </div>
        <div class="f-row span2">
          <label>
            风险描述
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
        <div class="f-row span2">
          <label>易发环节</label>
          <NInput v-model:value="modal.form.hotSpot" size="small" placeholder="如：备用金拨付与回收" />
        </div>
        <div class="f-row span2">
          <label>预警指标</label>
          <NInput v-model:value="modal.form.indicator" type="textarea" size="small" :rows="2" maxlength="300" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="modal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>涉及单位</label>
          <NInput v-model:value="modal.form.unit" size="small" placeholder="如：总部财务部" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="modal.form.owner" size="small" placeholder="风险负责人" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.type-tree {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.type-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.type-node,
.type-child {
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  font-size: 13px;
  color: var(--pv-text);
}
.type-node {
  font-weight: 600;
}
.type-node.active,
.type-child.active {
  color: var(--pv-primary);
}
.type-children {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 12px;
}
.type-child {
  font-size: 12px;
  color: var(--pv-text-2);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis) {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.d-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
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
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
