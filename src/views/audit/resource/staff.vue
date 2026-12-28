<script setup lang="ts">
// 20261225-chenweihua：FE-W08-01 审计人员库。
// 统计卡（总人数 / 持证人数 / 证书临期 / 已过期）；专业标签 / 职称 / 持证状态 + 关键词筛选 + 分页；
// 人员表（编号、姓名、部门、专业标签、证书与到期日、可投入率、状态）；详情抽屉；新增 / 编辑弹窗；证书 ≤90 天红色提示。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { resCoreApi } from '../api/res-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  chooseImportFile,
  downloadCsv,
  downloadCsvTemplate,
  fileStamp,
  missingImportHeaders,
  parseImportSheet,
  pushTrace,
  readTextFile
} from '../demo/ext/depth-C12';
import type { C12ImportField, C12ImportIssue, C12ImportRecord, DepthTrace } from '../demo/ext/depth-C12';
import type { Staff, StaffCmd, StaffStatus } from '../demo/ext/res-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

// 类型适配：NInput 的 value/type 声明未覆盖 number/date 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number|date" 完全一致。
const numberInputType = 'number' as string as 'text';
const dateInputType = 'date' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditResourceStaff' });

const loading = ref(false);
const err = ref('');
const rows = ref<Staff[]>([]);
const total = ref(0);
const tagOptions = ref<string[]>([]);
const titleOptions = ref<string[]>([]);
const stats = reactive({ total: 0, holder: 0, nearExpiry: 0, expired: 0 });

const query = reactive({
  keyword: '',
  tag: null as string | null,
  title: null as string | null,
  certStatus: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const certStatusOptions = [
  { label: '证书有效', value: 'HOLDER' },
  { label: '临期 ≤90 天', value: 'NEAR_EXPIRY' },
  { label: '已过期', value: 'EXPIRED' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const statusMap: Record<StaffStatus, { label: string; type: 'default' | 'info' | 'warning' }> = {
  ON_POST: { label: '在岗', type: 'info' },
  LEAVE: { label: '请假', type: 'warning' },
  OFF_POST: { label: '离岗', type: 'default' }
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, stat, tags, titles] = await Promise.all([
      resCoreApi.staff.page(query),
      resCoreApi.staff.stats(),
      resCoreApi.staff.tags(),
      resCoreApi.staff.titles()
    ]);
    rows.value = page.rows;
    total.value = page.total;
    Object.assign(stats, stat);
    tagOptions.value = tags;
    titleOptions.value = titles;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.tag = null;
  query.title = null;
  query.certStatus = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Staff | null });

const detailStatus = ref<StaffStatus>('ON_POST');

async function openDetail(item: Staff): Promise<void> {
  try {
    detail.item = await resCoreApi.staff.get(item.id);
    detailStatus.value = detail.item.status;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function changeDetailStatus(): Promise<void> {
  if (!detail.item) return;
  if (detailStatus.value === detail.item.status) return;
  try {
    await resCoreApi.staff.setStatus(detail.item.id, detailStatus.value);
    addTrace('调整人员在岗状态', `${detail.item.name} → ${statusMap[detailStatus.value].label}`);
    toastOk('状态已更新');
    await load();
    detail.item = await resCoreApi.staff.get(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

async function removeStaff(item: Staff): Promise<void> {
  try {
    await resCoreApi.staff.remove(item.id);
    addTrace('删除审计人员', `${item.name}（${item.code}）`);
    toastOk('人员已删除（演示内存态，刷新复位）');
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 批量勾选删除 ----------------

const checkedKeys = ref<string[]>([]);

async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  const results = await Promise.allSettled(ids.map(id => resCoreApi.staff.remove(id)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  addTrace('批量删除审计人员', `成功 ${ok}/${ids.length} 条`);
  toastOk(`已删除 ${ok} 名人员（前端演示内存态，刷新复位）`);
  if (detail.item && ids.includes(detail.item.id)) detail.show = false;
  checkedKeys.value = [];
  await load();
}

// ---------------- 批量导入（CSV / JSON） ----------------

const IMPORT_HEADERS = ['姓名', '部门', '职称', '专业标签', '证书名称', '证书编号', '证书到期日', '可投入率', '备注'];
const IMPORT_FIELDS: C12ImportField[] = [
  { label: '姓名', required: true, format: '文本，≤20 字', example: '张三' },
  { label: '部门', format: '文本，留空默认“审计一部”', example: '审计一部' },
  { label: '职称', format: '文本，留空默认“助理审计师”', example: '审计师' },
  { label: '专业标签', format: '多个标签用顿号/逗号分隔', example: '财务审计、工程审计' },
  { label: '证书名称', format: '文本', example: '注册内部审计师（CIA）' },
  { label: '证书编号', format: '文本；与“姓名+部门”共同作为去重键', example: 'CIA-2026-0001' },
  { label: '证书到期日', format: 'YYYY-MM-DD', example: '2028-12-31' },
  { label: '可投入率', format: '0-100 数字，留空默认 60', example: '80' },
  { label: '备注', format: '文本', example: '示例行，导入前可删除' }
];

interface StaffImportCandidate {
  rowNo: number;
  key: string;
  summary: string;
  cmd: StaffCmd;
}

const imp = reactive({
  show: false,
  fileName: '',
  parsing: false,
  importing: false,
  total: 0,
  candidates: [] as StaffImportCandidate[],
  issues: [] as C12ImportIssue[]
});
const impSkipCount = computed(() => imp.issues.filter(i => i.kind === 'skip').length);
const impErrorCount = computed(() => imp.issues.filter(i => i.kind === 'error').length);

function openImport(): void {
  imp.show = true;
  imp.fileName = '';
  imp.total = 0;
  imp.candidates = [];
  imp.issues = [];
}

function downloadTemplate(): void {
  downloadCsvTemplate('审计人员导入模板.csv', IMPORT_HEADERS, [
    '张三',
    '审计一部',
    '审计师',
    '财务审计、工程审计',
    '注册内部审计师（CIA）',
    'CIA-2026-0001',
    '2028-12-31',
    '80',
    '示例行，导入前可删除'
  ]);
  addTrace('下载审计人员导入模板');
}

interface StaffRowParseResult {
  candidate?: StaffImportCandidate;
  issue?: C12ImportIssue;
}

interface StaffFormatResult {
  issue?: C12ImportIssue;
  rate: number;
  expiry: string;
}

function readStaffImportFormat(c: Record<string, string>, rowNo: number): StaffFormatResult {
  const rateRaw = (c['可投入率'] || '').trim();
  let rate = 60;
  if (rateRaw) {
    rate = Number(rateRaw);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      return { rate: 60, expiry: '', issue: { rowNo, kind: 'error', message: '可投入率必须为 0-100 的数字' } };
    }
  }
  const expiry = (c['证书到期日'] || '').trim();
  if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
    return { rate, expiry, issue: { rowNo, kind: 'error', message: '证书到期日格式应为 YYYY-MM-DD' } };
  }
  return { rate, expiry };
}

function parseStaffImportRow(
  r: C12ImportRecord,
  existingKeys: Set<string>,
  fileKeys: Set<string>
): StaffRowParseResult {
  const c = r.cells;
  const name = (c['姓名'] || '').trim();
  if (!name) return { issue: { rowNo: r.rowNo, kind: 'error', message: '姓名不能为空' } };
  const dept = (c['部门'] || '').trim() || '审计一部';
  const certNo = (c['证书编号'] || '').trim();
  const key = certNo ? `CERT:${certNo}` : `NAME:${name}|${dept}`;
  if (existingKeys.has(key) || fileKeys.has(key)) {
    return {
      issue: {
        rowNo: r.rowNo,
        kind: 'skip',
        message: `与现有人员或文件内其他行重复（${certNo || `${name}/${dept}`}），已跳过`
      }
    };
  }
  const fmt = readStaffImportFormat(c, r.rowNo);
  if (fmt.issue) return { issue: fmt.issue };
  fileKeys.add(key);
  return {
    candidate: {
      rowNo: r.rowNo,
      key,
      summary: `${name} · ${dept}`,
      cmd: {
        name,
        dept,
        title: (c['职称'] || '').trim() || '助理审计师',
        tags: (c['专业标签'] || '').trim(),
        certName: (c['证书名称'] || '').trim(),
        certNo,
        certExpiry: fmt.expiry,
        availableRate: fmt.rate,
        remark: (c['备注'] || '').trim()
      }
    }
  };
}

async function pickImportFile(): Promise<void> {
  const file = await chooseImportFile();
  if (!file) return;
  imp.parsing = true;
  try {
    const text = await readTextFile(file);
    const sheet = parseImportSheet(text, file.name);
    imp.fileName = file.name;
    imp.candidates = [];
    imp.issues = [];
    imp.total = sheet.records.length;
    if (sheet.fatal.length) {
      imp.issues = sheet.fatal.map(m => ({ rowNo: 0, kind: 'error' as const, message: m }));
      return;
    }
    const missing = missingImportHeaders(sheet.headers, IMPORT_FIELDS);
    if (missing.length) {
      imp.issues = [{ rowNo: 0, kind: 'error', message: `缺少必需列：${missing.join('、')}（请使用最新模板）` }];
      return;
    }
    const all = await resCoreApi.staff.page({
      keyword: '',
      tag: null,
      title: null,
      certStatus: null,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const existingKeys = new Set(
      all.rows.map(s => (s.certNo?.trim() ? `CERT:${s.certNo.trim()}` : `NAME:${s.name}|${s.dept}`))
    );
    const fileKeys = new Set<string>();
    for (const r of sheet.records) {
      const parsed = parseStaffImportRow(r, existingKeys, fileKeys);
      if (parsed.issue) imp.issues.push(parsed.issue);
      if (parsed.candidate) imp.candidates.push(parsed.candidate);
    }
  } catch (e) {
    toastError(e);
  } finally {
    imp.parsing = false;
  }
}

async function confirmImport(): Promise<void> {
  if (!imp.candidates.length) return;
  imp.importing = true;
  const candidates = [...imp.candidates];
  const results = await Promise.allSettled(candidates.map(cand => resCoreApi.staff.create(cand.cmd)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  const fails = results.flatMap((r, i) =>
    r.status === 'rejected' ? [`第 ${candidates[i].rowNo} 行：${errText(r.reason)}`] : []
  );
  imp.importing = false;
  addTrace(
    '批量导入审计人员',
    `成功 ${ok} 条，跳过 ${impSkipCount.value}，错误 ${impErrorCount.value}${fails.length ? `，写入失败 ${fails.length}` : ''}`
  );
  if (fails.length) {
    toastError(`导入完成 ${ok} 条，${fails.length} 条写入失败：${fails.slice(0, 3).join('；')}`);
  } else {
    toastOk(`成功导入 ${ok} 名人员（前端演示内存态，刷新复位）`);
    imp.show = false;
  }
  await load();
}

async function exportStaff(): Promise<void> {
  try {
    const p = await resCoreApi.staff.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!p.rows.length) {
      toastError('当前筛选下无可导出人员');
      return;
    }
    downloadCsv(
      `审计人员库-${fileStamp()}.csv`,
      ['编号', '姓名', '部门', '职称', '专业标签', '证书', '证书编号', '到期日', '可投入率', '状态', '负责人'],
      p.rows.map(s => [
        s.code,
        s.name,
        s.dept,
        s.title,
        s.tags.join('、'),
        s.certName,
        s.certNo,
        s.certExpiry,
        s.availableRate,
        statusMap[s.status].label,
        s.remark
      ])
    );
    addTrace('导出人员 CSV', `${p.rows.length} 条`);
    toastOk(`已导出 ${p.rows.length} 名人员（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    dept: '',
    title: '',
    tags: '',
    certName: '',
    certNo: '',
    certExpiry: '',
    availableRate: 60,
    remark: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    dept: '审计一部',
    title: '助理审计师',
    tags: '',
    certName: '',
    certNo: '',
    certExpiry: dayjs().add(3, 'year').format('YYYY-MM-DD'),
    availableRate: 60,
    remark: ''
  };
  modal.show = true;
}

function openEdit(item: Staff): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    name: item.name,
    dept: item.dept,
    title: item.title,
    tags: item.tags.join('、'),
    certName: item.certName,
    certNo: item.certNo,
    certExpiry: item.certExpiry,
    availableRate: item.availableRate,
    remark: item.remark
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写姓名');
    return;
  }
  const rate = Number(f.availableRate);
  if (Number.isNaN(rate) || rate < 0 || rate > 100) {
    toastError('可投入率必须为 0-100 的数字');
    return;
  }
  if (f.certExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(f.certExpiry)) {
    toastError('证书到期日格式不正确，请通过日期选择器填写');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await resCoreApi.staff.create(f);
      addTrace('新增审计人员', f.name.trim());
      toastOk('人员已登记（前端演示内存态，刷新复位）');
    } else {
      await resCoreApi.staff.update(modal.id, f);
      addTrace('编辑审计人员', f.name.trim());
      toastOk('人员信息已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 110, render: (item: Staff) => h('span', { class: 'mono' }, item.code) },
  {
    title: '姓名',
    key: 'name',
    width: 90,
    render: (item: Staff) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  { title: '部门', key: 'dept', width: 130 },
  {
    title: '专业标签',
    key: 'tags',
    minWidth: 160,
    render: (item: Staff) =>
      h(
        'div',
        { class: 'tag-list' },
        item.tags.map(t => h(NTag, { key: t, size: 'tiny', bordered: false, type: 'info' }, () => t))
      )
  },
  {
    title: '证书与到期日',
    key: 'cert',
    minWidth: 200,
    render: (item: Staff) =>
      h('div', {}, [
        h('div', { class: 'cert-name' }, item.certName || '暂无证书'),
        h('div', { class: 'sub-text', title: item.certNo }, [
          item.certNo ? h('span', {}, `${item.certNo} ·`) : null,
          `到期 ${item.certExpiry}`
        ])
      ])
  },
  {
    title: '可投入率',
    key: 'availableRate',
    width: 150,
    render: (item: Staff) =>
      h('div', { class: 'rate' }, [
        h('div', { class: 'rate-track' }, [
          h('div', { class: 'rate-fill', style: { width: `${item.availableRate}%` } })
        ]),
        h('span', { class: 'rate-num' }, `${item.availableRate}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: Staff) =>
      h(NTag, { size: 'small', bordered: false, type: statusMap[item.status].type }, () => statusMap[item.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (item: Staff) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeStaff(item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除人员「${item.name}」？其排期与项目关联将在演示态一并移除。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="审计人员库" desc="审计人员名册、专业资质、证书有效期与可投入率，证书 90 天内到期红色预警">
    <PageAiAdvice page-key="resource/staff" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.tag"
          size="small"
          placeholder="专业标签"
          clearable
          :options="tagOptions.map(t => ({ label: t, value: t }))"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.title"
          size="small"
          placeholder="职称"
          clearable
          :options="titleOptions.map(t => ({ label: t, value: t }))"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.certStatus"
          size="small"
          placeholder="持证状态"
          clearable
          :options="certStatusOptions"
          style="width: 150px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 编号 / 部门 / 证书"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportStaff">导出 CSV</NButton>
      <NButton size="small" @click="openImport">批量导入</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 名人员？仅删除当前演示内存数据，不可恢复。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增人员</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">审计人员总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.holder }}</span>
        <span class="stat-label">持证有效</span>
      </div>
      <div class="stat-card">
        <span class="stat-num warn">{{ stats.nearExpiry }}</span>
        <span class="stat-label">证书临期 ≤90 天</span>
      </div>
      <div class="stat-card">
        <span class="stat-num err">{{ stats.expired }}</span>
        <span class="stat-label">证书已过期</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(item: Staff) => item.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无人员记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增人员</NButton>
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

    <PanelCard title="本次会话操作轨迹" class="trace-card">
      <div v-if="!traces.length" class="trace-empty">
        暂无写操作记录；人员新增、编辑、删除、状态流转与导出后在此留痕（仅本次会话，刷新复位）。
      </div>
      <ul v-else class="trace-list">
        <li v-for="(t, i) in traces" :key="i">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span v-if="t.note" class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </li>
      </ul>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusMap[detail.item.status].type">
              {{ statusMap[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.dept }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>职称</label>
            {{ detail.item.title }}
          </div>
          <div>
            <label>入职日期</label>
            {{ detail.item.hireDate }}
          </div>
          <div>
            <label>可投入率</label>
            {{ detail.item.availableRate }}%
          </div>
        </div>

        <div class="d-block">
          <label>专业标签</label>
          <div class="tag-list">
            <NTag v-for="t in detail.item.tags" :key="t" size="small" :bordered="false" type="info">{{ t }}</NTag>
            <NEmpty v-if="!detail.item.tags.length" description="暂无标签" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>执业证书</label>
          <div class="cert-name">{{ detail.item.certName || '暂无证书' }}</div>
          <div class="sub-text">
            <span v-if="detail.item.certNo">证书编号 {{ detail.item.certNo }} ·</span>
            到期日 {{ detail.item.certExpiry }}
          </div>
        </div>

        <div class="d-block">
          <label>当前参与项目</label>
          <div class="tag-list">
            <NTag v-for="p in detail.item.currentProjects" :key="p" size="small" :bordered="false" type="warning">
              {{ p }}
            </NTag>
            <NEmpty v-if="!detail.item.currentProjects.length" description="暂无在跟项目" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>备注</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>

        <div class="d-block status-block">
          <label>在岗状态流转</label>
          <div class="status-line">
            <NSelect
              v-model:value="detailStatus"
              size="small"
              style="width: 160px"
              :options="[
                { label: '在岗', value: 'ON_POST' },
                { label: '请假', value: 'LEAVE' },
                { label: '离岗', value: 'OFF_POST' }
              ]"
            />
            <NButton
              size="small"
              type="primary"
              :disabled="detailStatus === detail.item.status"
              @click="changeDetailStatus"
            >
              更新状态
            </NButton>
          </div>
          <div class="status-hint">请假 / 离岗人员不应分配新的审计项目；状态变更将记录轨迹。</div>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="removeStaff(detail.item)">
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除人员「{{ detail.item.name }}」？
            </NPopconfirm>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="640" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增审计人员' : '编辑人员信息'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="20" />
          </div>
          <div class="f-row">
            <label>所属部门</label>
            <NInput v-model:value="modal.form.dept" size="small" placeholder="如：审计一部" />
          </div>
          <div class="f-row">
            <label>职称</label>
            <NInput v-model:value="modal.form.title" size="small" placeholder="如：审计师" />
          </div>
          <div class="f-row">
            <label>可投入率</label>
            <NInput
              :value="inputText(modal.form.availableRate)"
              size="small"
              :type="numberInputType"
              :min="0"
              :max="100"
              @update:value="(v: string) => setInputValue(modal.form, 'availableRate', v)"
            />
          </div>
          <div class="f-row span2">
            <label>专业标签</label>
            <NInput v-model:value="modal.form.tags" size="small" placeholder="多个标签用顿号分隔" />
          </div>
          <div class="f-row span2">
            <label>证书名称</label>
            <NInput v-model:value="modal.form.certName" size="small" placeholder="如：注册内部审计师（CIA）" />
          </div>
          <div class="f-row">
            <label>证书编号</label>
            <NInput v-model:value="modal.form.certNo" size="small" />
          </div>
          <div class="f-row">
            <label>到期日</label>
            <NInput v-model:value="modal.form.certExpiry" size="small" :type="dateInputType" />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 批量导入 -->
    <NModal v-model:show="imp.show" preset="card" title="批量导入审计人员（CSV / JSON）" style="width: 860px">
      <div class="imp-wrap">
        <div class="imp-bar">
          <NButton size="small" @click="downloadTemplate">下载导入模板（表头 + 示例）</NButton>
          <NButton size="small" type="primary" :loading="imp.parsing" @click="pickImportFile">
            选择 CSV / JSON 文件
          </NButton>
          <span class="imp-file">{{ imp.fileName || '未选择文件' }}</span>
        </div>
        <div class="imp-hint">
          支持 UTF-8 CSV（自动去除 BOM、支持双引号转义）与 JSON 对象数组（或 rows/data/list
          字段）。必填列：姓名；重复证书编号或“姓名+部门”自动跳过；数据仅写入前端演示内存库，刷新复位，导入后可继续编辑、删除与查询。
        </div>
        <div class="imp-fields">
          <div class="imp-sub">字段说明</div>
          <div class="imp-scroll">
            <table class="imp-table">
              <thead>
                <tr>
                  <th>列名</th>
                  <th>必填</th>
                  <th>格式 / 说明</th>
                  <th>示例</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in IMPORT_FIELDS" :key="f.label">
                  <td>{{ f.label }}</td>
                  <td>{{ f.required ? '是' : '否' }}</td>
                  <td>{{ f.format }}</td>
                  <td>{{ f.example }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-if="imp.total" class="imp-stats">
          <NTag size="small" type="info" :bordered="false">解析 {{ imp.total }} 行</NTag>
          <NTag size="small" type="success" :bordered="false">可导入 {{ imp.candidates.length }} 条</NTag>
          <NTag size="small" type="warning" :bordered="false">跳过 {{ impSkipCount }} 条</NTag>
          <NTag size="small" type="error" :bordered="false">错误 {{ impErrorCount }} 条</NTag>
        </div>
        <div v-if="imp.issues.length" class="imp-block">
          <div class="imp-sub">校验问题（{{ imp.issues.length }}）</div>
          <div class="imp-scroll">
            <table class="imp-table">
              <thead>
                <tr>
                  <th style="width: 70px">行号</th>
                  <th style="width: 70px">类型</th>
                  <th>原因</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in imp.issues" :key="`iss-${idx}`">
                  <td>{{ it.rowNo || '-' }}</td>
                  <td>{{ it.kind === 'error' ? '错误' : '跳过' }}</td>
                  <td>{{ it.message }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-if="imp.candidates.length" class="imp-block">
          <div class="imp-sub">预览（前 8 条，共 {{ imp.candidates.length }} 条）</div>
          <div class="imp-scroll">
            <table class="imp-table">
              <thead>
                <tr>
                  <th style="width: 70px">行号</th>
                  <th>人员</th>
                  <th>去重键</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in imp.candidates.slice(0, 8)" :key="c.key">
                  <td>{{ c.rowNo }}</td>
                  <td>{{ c.summary }}</td>
                  <td class="mono">{{ c.key }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="imp.show = false">取消</NButton>
          <NButton
            size="small"
            type="primary"
            :loading="imp.importing"
            :disabled="!imp.candidates.length"
            @click="confirmImport"
          >
            确认导入 {{ imp.candidates.length }} 条
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-num.warn {
  color: var(--pv-warning);
}
.stat-num.err {
  color: var(--pv-error);
}
.stat-label {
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
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.tag-list,
.dt :deep(.tag-list) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.cert-name,
.dt :deep(.cert-name) {
  font-size: 12px;
  color: var(--pv-text);
}
.sub-text,
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.rate,
.dt :deep(.rate) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.rate-track,
.dt :deep(.rate-track) {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rate-fill,
.dt :deep(.rate-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.rate-num,
.dt :deep(.rate-num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty-inline {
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
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.trace-card {
  margin-top: 16px;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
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
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.status-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.status-hint {
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.imp-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.imp-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.imp-file {
  font-size: 12px;
  color: var(--pv-muted);
  word-break: break-all;
}
.imp-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
  padding: 8px 10px;
}
.imp-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.imp-stats {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.imp-scroll {
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.imp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.imp-table th,
.imp-table td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-align: left;
  vertical-align: top;
  color: var(--pv-text-2);
}
.imp-table th {
  position: sticky;
  top: 0;
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-weight: 600;
  white-space: nowrap;
}
.imp-block {
  display: flex;
  flex-direction: column;
}
</style>
