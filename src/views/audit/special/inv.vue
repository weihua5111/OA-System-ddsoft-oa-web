<script setup lang="ts">
// 20261225-chenweihua：FE-W13-06 投资项目后评价。
// 被投项目列表筛选（投后年度 / 关键词）+ 指标计算卡（IRR / NPV / 回收期 / EVA，目标 vs 实际，偏差 >10% 标红）+ 详情抽屉与重新计算。
// 数据出口：specialItInvApi.inv。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialItInvApi, specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields, useBatchSelection } from '../demo/ext/depth-C10';
import type { InvIndicator, InvProject, InvStatus } from '../demo/ext/special-it-inv';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import InvBench from './bench/inv/InvBench.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialInv' });

const trails = createTraceMap();

const INV_STATUS_MAP: Record<InvStatus, string> = { ONGOING: '评价中', EVALUATED: '已评价', CLOSED: '已归档' };
const INV_NEXT: Record<InvStatus, { value: InvStatus; label: string }[]> = {
  ONGOING: [{ value: 'EVALUATED', label: '完成评价' }],
  EVALUATED: [
    { value: 'CLOSED', label: '归档' },
    { value: 'ONGOING', label: '退回评价' }
  ],
  CLOSED: []
};

const loading = ref(false);
const err = ref('');
const rows = ref<InvProject[]>([]);

const query = reactive({ postYear: null as number | null, keyword: '', pageNum: 1, pageSize: 8 });

const yearOptions = [
  { label: '2025 年度', value: 2025 },
  { label: '2026 年度', value: 2026 }
];

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.postYear && i.postYear !== query.postYear) return false;
    if (text && ![i.name, i.code, i.location, i.owner].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  highDev: rows.value.filter(p => p.indicators.some(x => Math.abs(x.deviationPct) > 10)).length,
  findings: rows.value.reduce((s, p) => s + p.findings, 0)
}));

function devTagType(ind: InvIndicator): 'error' | 'success' {
  return Math.abs(ind.deviationPct) > 10 ? 'error' : 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialItInvApi.inv.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.postYear = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as InvProject | null });

async function openDetail(item: InvProject): Promise<void> {
  try {
    detail.item = await specialItInvApi.inv.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function recalc(item: InvProject): Promise<void> {
  try {
    const updated = await specialItInvApi.inv.recalc(item.id);
    toastOk('指标已重新计算');
    detail.item = updated;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function indicatorValue(ind: InvIndicator): string {
  return `${ind.actual}${ind.unit}`;
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) detail.item = await specialItInvApi.inv.detail(id);
}

// ---------------- 项目维护 ----------------

const formModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { code: '', name: '', location: '', investWan: 0, postYear: new Date().getFullYear(), owner: '' }
});

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = { code: '', name: '', location: '', investWan: 0, postYear: new Date().getFullYear(), owner: '' };
  formModal.show = true;
}

function openEdit(r: InvProject): void {
  formModal.editingId = r.id;
  formModal.form = {
    code: r.code,
    name: r.name,
    location: r.location,
    investWan: r.investWan,
    postYear: r.postYear,
    owner: r.owner
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  if (!f.name.trim()) {
    toastError('请填写项目名称');
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.editingId) {
      await c10SpecialItInvApi.inv.update(formModal.editingId, { ...f });
      trails.push(formModal.editingId, '编辑投资项目', { note: f.name });
      toastOk('项目已更新');
      await refreshDetail(formModal.editingId);
    } else {
      const id = await c10SpecialItInvApi.inv.create({ ...f });
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增投资后评价项目', note: f.name }]);
      toastOk('项目已创建（演示内存态，刷新复位）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(r: InvProject): Promise<void> {
  try {
    await c10SpecialItInvApi.inv.remove(r.id);
    toastOk(`项目 ${r.code} 已删除`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const { checkedRowKeys, batchDeleting, checkedCount, onCheckedChange, batchRemove } = useBatchSelection<InvProject>();

async function batchRemoveRows(): Promise<void> {
  const { success, failed } = await batchRemove(rows.value, r => c10SpecialItInvApi.inv.remove(r.id));
  await load();
  if (failed) toastError(`批量删除完成：成功 ${success} 条，失败 ${failed} 条（已归档项目按业务规则禁删）`);
  else if (success) toastOk(`已批量删除 ${success} 个评价项目（演示内存态）`);
}

async function changeStatus(r: InvProject, status: InvStatus): Promise<void> {
  try {
    await c10SpecialItInvApi.inv.status(r.id, status);
    trails.push(r.id, `状态流转为${INV_STATUS_MAP[status]}`);
    toastOk(`状态已更新为${INV_STATUS_MAP[status]}`);
    await load();
    await refreshDetail(r.id);
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空');
    return;
  }
  exportTableCsv(
    `投资后评价台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '项目名称', key: 'name' },
      { title: '地点', key: 'location' },
      { title: '投资额(万元)', key: 'investWan' },
      { title: '投后年度', key: 'postYear' },
      { title: '状态', render: (r: InvProject) => INV_STATUS_MAP[r.status] },
      { title: '问题数', key: 'findings' },
      { title: '负责人', key: 'owner' },
      { title: '更新时间', key: 'updatedAt' }
    ],
    filtered.value
  );
  toastOk(`已导出 ${filtered.value.length} 个项目（CSV）`);
}

// ---------------- 指标维护 ----------------

const indModal = reactive({
  show: false,
  saving: false,
  projectId: '',
  form: { key: '', name: '', unit: '', target: 0, actual: 0 }
});

function openIndCreate(p: InvProject): void {
  indModal.projectId = p.id;
  indModal.form = { key: '', name: '', unit: '%', target: 0, actual: 0 };
  indModal.show = true;
}

function openIndEdit(p: InvProject, ind: InvIndicator): void {
  indModal.projectId = p.id;
  indModal.form = { key: ind.key, name: ind.name, unit: ind.unit, target: ind.target, actual: ind.actual };
  indModal.show = true;
}

async function submitInd(): Promise<void> {
  const f = indModal.form;
  const msg = requireFields([
    { label: '指标名称', value: f.name },
    { label: '计量单位', value: f.unit }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (!Number.isFinite(f.target) || f.target === 0) {
    toastError('目标值须为非零数字');
    return;
  }
  indModal.saving = true;
  try {
    await c10SpecialItInvApi.inv.indicatorSave(indModal.projectId, { ...f, deviationPct: 0 });
    trails.push(indModal.projectId, '维护评价指标', { note: f.name });
    toastOk('指标已保存并重算偏差');
    indModal.show = false;
    await load();
    await refreshDetail(indModal.projectId);
  } catch (e) {
    toastError(e);
  } finally {
    indModal.saving = false;
  }
}

async function removeInd(p: InvProject, key: string): Promise<void> {
  try {
    await c10SpecialItInvApi.inv.indicatorRemove(p.id, key);
    trails.push(p.id, '删除评价指标');
    toastOk('指标已删除');
    await load();
    await refreshDetail(p.id);
  } catch (e) {
    toastError(e);
  }
}

const invColumns = [
  { type: 'selection' as const, width: 42 },
  {
    title: '项目名称 / 地点',
    key: 'name',
    minWidth: 180,
    render: (r: InvProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.location)
      ])
  },
  {
    title: '投资额（万元）',
    key: 'investWan',
    width: 130,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, r.investWan.toLocaleString())
  },
  {
    title: '投后年度',
    key: 'postYear',
    width: 90,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, String(r.postYear))
  },
  {
    title: 'IRR',
    key: 'irr',
    width: 80,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[0]?.actual ?? ''}%`)
  },
  {
    title: 'NPV（万元）',
    key: 'npv',
    width: 110,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[1]?.actual ?? ''}`)
  },
  {
    title: '回收期（年）',
    key: 'payback',
    width: 100,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[2]?.actual ?? ''}`)
  },
  {
    title: 'EVA（万元）',
    key: 'eva',
    width: 110,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[3]?.actual ?? ''}`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 260,
    fixed: 'right' as const,
    render: (r: InvProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => recalc(r) }, () => '重算'),
        ...INV_NEXT[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => a.label),
              default: () => `确认流转为「${INV_STATUS_MAP[a.value]}」？非法流转将被阻断。`
            }
          )
        ),
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除项目 ${r.code}？仅作用于演示内存态。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="投资后评价" desc="被投项目指标目标对比、偏差归因与投后履职评价">
    <PageAiAdvice page-key="special/inv" />
    <InvBench />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.postYear"
          size="small"
          placeholder="投后年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目名 / 编号 / 地点"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveRows">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedCount" :loading="batchDeleting">
            批量删除{{ checkedCount ? `（${checkedCount}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedCount }} 个评价项目？已归档项目会被业务规则拦截，此操作仅作用于演示内存态。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增评价项目</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">被投项目</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.highDev }}</span>
        <span class="kpi-label">指标偏差超 10%</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.findings }}</span>
        <span class="kpi-label">评价发现问题</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="invColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: InvProject) => r.id"
          :checked-row-keys="checkedRowKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无被投项目，可新增投资后评价项目" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增评价项目</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ INV_STATUS_MAP[detail.item.status] }}</NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.location }}</span>
            <span>投后年度 {{ detail.item.postYear }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>投资额（万元）</label>
            {{ detail.item.investWan.toLocaleString() }}
          </div>
          <div>
            <label>评价发现问题</label>
            {{ detail.item.findings }} 项
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>
            指标计算（目标 vs 实际）
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openIndCreate(detail.item)"
            >
              新增指标
            </NButton>
          </label>
          <div v-for="ind in detail.item.indicators" :key="ind.key" class="ind-row">
            <div class="ind-head">
              <span>{{ ind.name }}（{{ ind.unit }}）</span>
              <span class="ind-ops">
                <NTag size="small" :bordered="false" :type="devTagType(ind)">
                  偏差 {{ ind.deviationPct > 0 ? '+' : '' }}{{ ind.deviationPct }}%
                </NTag>
                <NButton
                  v-if="detail.item.status !== 'CLOSED'"
                  size="tiny"
                  text
                  type="primary"
                  @click="openIndEdit(detail.item!, ind)"
                >
                  编辑
                </NButton>
                <NPopconfirm v-if="detail.item.status !== 'CLOSED'" @positive-click="removeInd(detail.item!, ind.key)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除指标「{{ ind.name }}」？
                </NPopconfirm>
              </span>
            </div>
            <div class="ind-values">
              <span>目标 {{ ind.target }}</span>
              <span>实际 {{ indicatorValue(ind) }}</span>
            </div>
            <div class="bar-track">
              <div
                class="bar-fill"
                :class="{ 'bar-error': Math.abs(ind.deviationPct) > 10 }"
                :style="{ width: `${Math.min(100, Math.abs(ind.deviationPct) * 5)}%` }"
              />
            </div>
          </div>
          <NEmpty v-if="!detail.item.indicators.length" description="暂无指标，可新增 IRR/NPV 等评价指标" size="small">
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              type="primary"
              @click="openIndCreate(detail.item)"
            >
              新增指标
            </NButton>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status !== 'CLOSED'" size="small" type="primary" @click="openEdit(detail.item!)">
              编辑项目
            </NButton>
            <NButton size="small" type="warning" @click="recalc(detail.item!)">重新计算</NButton>
            <NPopconfirm
              v-for="a in INV_NEXT[detail.item.status]"
              :key="a.value"
              @positive-click="changeStatus(detail.item!, a.value)"
            >
              <template #trigger>
                <NButton size="small" type="info">{{ a.label }}</NButton>
              </template>
              确认流转为「{{ INV_STATUS_MAP[a.value] }}」？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status !== 'CLOSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeRow(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该项目？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑评价项目' : '新增投资后评价项目'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>项目编号</label>
          <NInput v-model:value="formModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>投后年度</label>
          <NInputNumber
            v-model:value="formModal.form.postYear"
            size="small"
            :min="2000"
            :max="2100"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.name" size="small" />
        </div>
        <div class="f-row span2">
          <label>项目地点</label>
          <NInput v-model:value="formModal.form.location" size="small" />
        </div>
        <div class="f-row">
          <label>投资额(万元)</label>
          <NInputNumber v-model:value="formModal.form.investWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="formModal.form.owner" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="indModal.show"
      preset="card"
      :title="indModal.form.key ? '编辑评价指标' : '新增评价指标'"
      style="width: 520px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            指标名称
            <i>*</i>
          </label>
          <NInput v-model:value="indModal.form.name" size="small" placeholder="如 IRR / NPV / 回收期 / EVA" />
        </div>
        <div class="f-row">
          <label>
            计量单位
            <i>*</i>
          </label>
          <NInput v-model:value="indModal.form.unit" size="small" placeholder="% / 万元 / 年" />
        </div>
        <div class="f-row">
          <label>目标值</label>
          <NInputNumber v-model:value="indModal.form.target" size="small" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>实际值</label>
          <NInputNumber v-model:value="indModal.form.actual" size="small" style="width: 100%" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="indModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="indModal.saving" @click="submitInd">保存并重算</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/inv" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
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
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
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
.ind-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ind-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text);
}
.ind-values {
  display: flex;
  gap: 16px;
  margin: 4px 0;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.bar-error {
  background: var(--pv-error);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.ind-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
</style>
