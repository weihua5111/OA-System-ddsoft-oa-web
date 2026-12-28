<script setup lang="ts">
// 20261225-chenweihua：W11 文书模板。模板列表（编号/名称/类型/版本/状态，筛选+关键词+分页），
// 变量面板点击插入正文，正文编辑区，实时预览（替换示例值），新增模板与发布新版本。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { cfgDesignApi } from '../api/cfg-design-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, downloadWord, escapeHtml, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { DocTemplate, TemplateType } from '../demo/ext/cfg-design';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditConfigTemplate' });

const loading = ref(false);
const err = ref('');
const rows = ref<DocTemplate[]>([]);
const total = ref(0);
const current = ref<DocTemplate | null>(null);
const draftBody = ref('');
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const query = reactive({ type: null as string | null, keyword: '', pageNum: 1, pageSize: 6 });

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', type: 'REPORT' as TemplateType, body: '' }
});

const TYPE_MAP: Record<string, { label: string; type: 'info' | 'success' | 'warning' | 'default' | 'error' }> = {
  REPORT: { label: '审计报告', type: 'info' },
  OPINION: { label: '意见书', type: 'success' },
  NOTICE: { label: '通知', type: 'warning' },
  LETTER: { label: '函件', type: 'default' },
  CHECKLIST: { label: '检查表', type: 'error' }
};
const STATUS_MAP: Record<string, { label: string; type: 'success' | 'default' | 'warning' }> = {
  DRAFT: { label: '草稿', type: 'warning' },
  PUBLISHED: { label: '已发布', type: 'success' },
  ARCHIVED: { label: '已归档', type: 'default' }
};

const SAMPLE_VALUES: Record<string, string> = {
  项目名称: '2026 年度财务收支审计',
  审计年度: '2026',
  被审计单位: '集团财务部',
  委托部门: '审计部',
  进场日期: '2026-03-02',
  离场日期: '2026-03-28',
  报告日期: '2026-12-25',
  报告编号: 'RPT-2026-001',
  项目负责人: '张伟',
  审批角色: '审计负责人',
  截止日期: '2027-01-15',
  责任部门: '财务部',
  缺陷编号: 'ISS-2026-0008',
  签发人: '王建国',
  签发日期: '2026-12-25',
  函证对象: '往来单位示例',
  对账事项: '年末往来款项核对',
  经办人: '刘志强',
  法规名称: '《企业内部控制基本规范》',
  影响范围: '财务与资金业务',
  账号: 'ext-hexun',
  单位: '和信风控咨询有限公司',
  到期日期: '2026-12-31',
  底稿编号: 'WP-2026-09',
  专项名称: '采购与付款专项',
  专项背景: '围绕采购流程合规性开展专项核查',
  核查范围: '近一年采购合同与付款记录',
  核查结果: '未发现重大异常，存在流程留痕不足问题',
  结论建议: '完善采购审批留痕，强化合同履约跟踪',
  制度依据: '内控制度与采购管理办法',
  执行记录: '审批与验收记录完整',
  异常跟进: '异常事项已跟进闭环',
  检查场景: '资金支付检查'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const currentVars = computed(() => current.value?.variables || []);

function extractVars(body: string): string[] {
  const re = /\{\{([^}]+)\}\}/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) out.push(m[1].trim());
  return [...new Set(out)];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await cfgDesignApi.template.page({
      type: query.type || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function openTemplate(t: DocTemplate): Promise<void> {
  try {
    current.value = await cfgDesignApi.template.detail(t.id);
    draftBody.value = current.value.body;
  } catch (e) {
    toastError(e);
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function insertVariable(v: string): void {
  draftBody.value = `${draftBody.value}{{${v}}}`;
}

const previewText = computed(() => {
  return draftBody.value.replace(/\{\{([^}]+)\}\}/g, (_m, v: string) => SAMPLE_VALUES[v.trim()] || '〔示例值〕');
});

async function saveTemplate(): Promise<void> {
  if (!current.value) return;
  if (!draftBody.value.trim()) {
    toastError('正文内容不能为空');
    return;
  }
  try {
    await cfgDesignApi.template.save({
      id: current.value.id,
      name: current.value.name,
      type: current.value.type,
      body: draftBody.value,
      variables: extractVars(draftBody.value)
    });
    addTrace('保存模板正文', `${current.value.name} ${current.value.version}`);
    toastOk('模板已保存');
    await Promise.all([load(), openTemplate(current.value)]);
  } catch (e) {
    toastError(e);
  }
}

async function publish(): Promise<void> {
  if (!current.value) return;
  try {
    await cfgDesignApi.template.publish(current.value.id);
    addTrace('发布模板新版本', current.value.name);
    toastOk('已发布新版本');
    await Promise.all([load(), openTemplate(current.value)]);
  } catch (e) {
    toastError(e);
  }
}

async function removeTemplate(t: DocTemplate): Promise<void> {
  try {
    await cfgDesignApi.template.remove(t.id);
    addTrace('删除模板', `${t.name} ${t.version}`);
    toastOk('模板已删除');
    if (current.value?.id === t.id) current.value = null;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportList(): Promise<void> {
  try {
    const p = await cfgDesignApi.template.page({
      type: query.type || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    downloadCsv(
      `文书模板清单-${fileStamp()}.csv`,
      ['编号', '模板名称', '类型', '版本', '状态', '更新时间', '责任人'],
      p.rows.map(t => [
        t.code,
        t.name,
        TYPE_MAP[t.type]?.label || t.type,
        t.version,
        STATUS_MAP[t.status]?.label || t.status,
        t.updatedAt,
        t.ownerName
      ])
    );
    toastOk(`已导出 ${p.rows.length} 条模板（CSV，当前筛选全量）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

function renderPreview(body: string): string {
  return body.replace(/\{\{([^}]+)\}\}/g, (_m, v: string) => SAMPLE_VALUES[v.trim()] || '〔示例值〕');
}

function exportCurrentWord(t: DocTemplate | null = current.value, body: string = draftBody.value): void {
  if (!t) return;
  const rendered = renderPreview(body);
  const html = `<h2>${escapeHtml(t.name)}（${escapeHtml(t.version)}）</h2>
  <p>编号：${escapeHtml(t.code)}&nbsp;&nbsp;类型：${escapeHtml(TYPE_MAP[t.type]?.label || '')}&nbsp;&nbsp;状态：${escapeHtml(STATUS_MAP[t.status]?.label || '')}</p>
  <pre style="white-space:pre-wrap;font-family:SimSun,serif;font-size:12pt;line-height:1.8;">${escapeHtml(rendered)}</pre>`;
  downloadWord(`文书模板-${t.name}-${t.version}-${fileStamp()}.doc`, t.name, html);
  addTrace('导出模板 Word', t.name);
  toastOk('模板已导出为 Word 兼容文档（.doc）');
}

function openCreate(): void {
  createModal.form = { name: '', type: 'REPORT', body: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写模板名称');
    return;
  }
  createModal.saving = true;
  try {
    const id = await cfgDesignApi.template.save({
      name: createModal.form.name.trim(),
      type: createModal.form.type,
      body: createModal.form.body || '正文待编辑：{{项目名称}}',
      variables: extractVars(createModal.form.body)
    });
    addTrace('新增模板', createModal.form.name.trim());
    toastOk('模板已创建（前端演示内存态，刷新复位）');
    createModal.show = false;
    await load();
    const detail = await cfgDesignApi.template.detail(id);
    await openTemplate(detail);
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 150, render: (t: DocTemplate) => h('span', { class: 'mono' }, t.code) },
  { title: '模板名称', key: 'name', minWidth: 160 },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (t: DocTemplate) =>
      h(NTag, { size: 'tiny', bordered: false, type: TYPE_MAP[t.type].type }, () => TYPE_MAP[t.type].label)
  },
  { title: '版本', key: 'version', width: 80 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: DocTemplate) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_MAP[t.status].type }, () => STATUS_MAP[t.status].label)
  },
  { title: '更新时间', key: 'updatedAt', width: 150 },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (t: DocTemplate) =>
      h('div', { class: 'ops', onClick: (e: Event) => e.stopPropagation() }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTemplate(t) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => exportCurrentWord(t, t.body) },
          () => '导出'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTemplate(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除模板「${t.name} ${t.version}」？删除后不可恢复。`
          }
        )
      ])
  }
];

function rowProps(t: DocTemplate): Record<string, unknown> {
  return {
    class: current.value?.id === t.id ? 'row-active' : '',
    style: 'cursor: pointer',
    onClick: () => openTemplate(t)
  };
}
</script>

<template>
  <AuditPage
    title="文书模板"
    desc="报告、意见书、通知、函件与检查表模板；变量占位，预览按示例值替换，发布形成新版本（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('config/template')" page-key="config/template" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          clearable
          placeholder="模板类型"
          style="width: 130px"
          :options="[
            { label: '审计报告', value: 'REPORT' },
            { label: '意见书', value: 'OPINION' },
            { label: '通知', value: 'NOTICE' },
            { label: '函件', value: 'LETTER' },
            { label: '检查表', value: 'CHECKLIST' }
          ]"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="编号 / 名称"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportList">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增模板</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <PanelCard title="模板列表">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: DocTemplate) => r.id"
          :row-props="rowProps"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的文书模板" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增模板</NButton>
              </template>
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

      <div v-if="current" class="layout">
        <PanelCard title="变量面板" extra="点击插入正文">
          <div class="var-chips">
            <button v-for="v in currentVars" :key="v" class="var-chip" @click="insertVariable(v)">
              &#123;&#123;{{ v }}&#125;&#125;
            </button>
          </div>
          <NEmpty v-if="!currentVars.length" description="正文暂无可识别变量" size="small" />
        </PanelCard>

        <PanelCard title="正文编辑" :extra="current.code">
          <NInput
            v-model:value="draftBody"
            type="textarea"
            :rows="12"
            size="small"
            placeholder="使用 {{变量名}} 作为占位符"
          />
          <div class="row-actions">
            <NButton size="small" type="primary" :disabled="current.status === 'ARCHIVED'" @click="saveTemplate">
              保存模板
            </NButton>
            <NPopconfirm @positive-click="publish">
              <template #trigger>
                <NButton size="small" :disabled="current.status === 'ARCHIVED'">发布新版本</NButton>
              </template>
              确认发布「{{ current.name }}」新版本？发布后版本号递增并对新单据生效，历史版本保留。
            </NPopconfirm>
            <NButton size="small" @click="exportCurrentWord()">导出 Word</NButton>
          </div>
        </PanelCard>

        <PanelCard title="实时预览" extra="示例值替换">
          <div class="preview">{{ previewText }}</div>
        </PanelCard>
      </div>

      <PanelCard title="本次会话操作轨迹" class="trace-card">
        <div v-if="!traces.length" class="trace-empty">
          暂无写操作记录；新增、保存、发布、删除、导出模板后在此留痕（仅本次会话）。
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
    </NSpin>

    <NModal v-model:show="createModal.show" preset="card" title="新增模板" style="width: 560px">
      <div class="form">
        <div class="f-row">
          <label>
            模板名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" maxlength="64" />
        </div>
        <div class="f-row">
          <label>模板类型</label>
          <NSelect
            v-model:value="createModal.form.type"
            size="small"
            :options="[
              { label: '审计报告', value: 'REPORT' },
              { label: '意见书', value: 'OPINION' },
              { label: '通知', value: 'NOTICE' },
              { label: '函件', value: 'LETTER' },
              { label: '检查表', value: 'CHECKLIST' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>正文初稿</label>
          <NInput v-model:value="createModal.form.body" type="textarea" :rows="6" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">创建</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.layout {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
  cursor: pointer;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.row-active .n-data-table-td) {
  background: var(--pv-primary-softer);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.var-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.var-chip {
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  cursor: pointer;
}
.var-chip:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.row-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.preview {
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text);
  white-space: pre-wrap;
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
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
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
</style>
