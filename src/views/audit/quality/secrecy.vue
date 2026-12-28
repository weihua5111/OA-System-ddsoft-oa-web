<script setup lang="ts">
// 20261225-chenweihua：FE-W10-05 保密与密级配置。
// 密级定义表（可编辑）、水印策略（开关 + 文本模板）、涉密项目清单、异常访问记录；保存走内存 API 与 toast。
// 数据出口：qaCoreApi.secrecy。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { qaCoreApi } from '../api/qa-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  type C11Field,
  C11FormModal,
  type C11Trace,
  C11TraceList,
  applyOverlay,
  exportRowsCsv,
  nextId,
  overlayCreate,
  overlayRemove,
  overlayTraces,
  overlayUpdate
} from '../demo/ext/depth-C11';
import { CLASSIFY_MAP } from '../demo/ext/qa-core';
import type { AbnormalAccess, ClassifiedProject, Classify, SecrecyClass, WatermarkPolicy } from '../demo/ext/qa-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQualitySecrecy' });

const P_KEY = 'c11-qa-secrecy-project';
const A_KEY = 'c11-qa-secrecy-abnormal';
const PROJECT_FIELDS: C11Field[] = [
  { key: 'name', label: '项目名称', required: true, span: true },
  { key: 'code', label: '项目编号', required: true },
  {
    key: 'classify',
    label: '密级',
    type: 'select',
    options: Object.entries(CLASSIFY_MAP).map(([value, label]) => ({ label, value }))
  },
  { key: 'owner', label: '责任部门', required: true }
];
const traceModal = reactive({ show: false, title: '', traces: [] as C11Trace[] });
function openTraces(key: string, id: string, title: string): void {
  traceModal.title = title;
  traceModal.traces = overlayTraces(key, id);
  traceModal.show = true;
}

const loading = ref(false);
const err = ref('');
const classes = ref<SecrecyClass[]>([]);
const watermark = reactive<WatermarkPolicy>({ enabled: true, template: '' });
const projects = ref<ClassifiedProject[]>([]);
const abnormal = ref<AbnormalAccess[]>([]);
const projectClassify = ref<Classify | null>(null);
const projectKeyword = ref('');

/** 水印实时预览：按模板占位符替换当前演示身份与真实时间，避免写死预览文案 */
const watermarkPreview = computed(() => {
  const tpl = watermark.template.trim() || '{用户} · {部门} · {时间}';
  return tpl
    .replaceAll('{用户}', '陈志远')
    .replaceAll('{部门}', '审计与风控部')
    .replaceAll('{时间}', dayjs().format('YYYY-MM-DD HH:mm'));
});

const CLASSIFY_OPTIONS = (Object.keys(CLASSIFY_MAP) as Classify[]).map(k => ({ label: CLASSIFY_MAP[k], value: k }));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [cls, wm, prj, abn] = await Promise.all([
      qaCoreApi.secrecy.classes(),
      qaCoreApi.secrecy.watermark(),
      qaCoreApi.secrecy.projects({
        classify: projectClassify.value,
        keyword: projectKeyword.value.trim() || undefined
      }),
      qaCoreApi.secrecy.abnormal()
    ]);
    classes.value = cls;
    watermark.enabled = wm.enabled;
    watermark.template = wm.template;
    projects.value = applyOverlay(P_KEY, prj);
    abnormal.value = applyOverlay(A_KEY, abn);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

async function saveClasses(): Promise<void> {
  const invalid = classes.value.find(c => !c.name.trim() || !c.desc.trim());
  if (invalid) {
    toastError('密级名称与适用说明不能为空');
    return;
  }
  try {
    await qaCoreApi.secrecy.saveClasses(classes.value.map(c => ({ code: c.code, name: c.name, desc: c.desc })));
    toastOk('密级定义已保存');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function saveWatermark(): Promise<void> {
  try {
    await qaCoreApi.secrecy.saveWatermark({ enabled: watermark.enabled, template: watermark.template });
    toastOk('水印策略已保存');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function classifyType(c: Classify): 'error' | 'warning' | 'info' | 'default' {
  if (c === 'CONFIDENTIAL') return 'error';
  if (c === 'SECRET') return 'warning';
  if (c === 'INTERNAL') return 'info';
  return 'default';
}

function levelType(l: AbnormalAccess['level']): 'error' | 'warning' | 'default' {
  if (l === '严重') return 'error';
  if (l === '预警') return 'warning';
  return 'default';
}

function projectStatusType(s: ClassifiedProject['status']): 'info' | 'default' {
  return s === 'ACTIVE' ? 'info' : 'default';
}

function resultType(r: AbnormalAccess['result']): 'error' | 'warning' {
  return r === 'DENIED' ? 'error' : 'warning';
}

// ---------------- 涉密项目维护 / 异常处置 / 导出（演示内存态） ----------------

const pModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {} as Record<string, unknown>
});
function openProjectCreate(): void {
  pModal.mode = 'create';
  pModal.id = '';
  pModal.form = { name: '', code: `SM-${Date.now().toString().slice(-6)}`, classify: 'INTERNAL', owner: '' };
  pModal.show = true;
}
function openProjectEdit(p: ClassifiedProject): void {
  pModal.mode = 'edit';
  pModal.id = p.id;
  pModal.form = { name: p.name, code: p.code, classify: p.classify, owner: p.owner };
  pModal.show = true;
}
async function submitProject(): Promise<void> {
  const f = pModal.form;
  if (!String(f.name || '').trim() || !String(f.owner || '').trim()) {
    toastError('项目名称与责任部门必填');
    return;
  }
  pModal.saving = true;
  try {
    if (pModal.mode === 'create') {
      const row: ClassifiedProject = {
        id: nextId('SP'),
        code: String(f.code),
        name: String(f.name),
        classify: f.classify as Classify,
        owner: String(f.owner),
        status: 'ACTIVE'
      };
      overlayCreate(P_KEY, row, { action: '新增涉密项目', detail: row.name });
      toastOk('涉密项目已登记（演示内存态，刷新还原）');
    } else {
      overlayUpdate(P_KEY, pModal.id, { patch: { ...f }, action: '编辑涉密项目', detail: String(f.name) });
      toastOk('已保存（演示内存态）');
    }
    pModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    pModal.saving = false;
  }
}
function toggleProject(p: ClassifiedProject): void {
  const status = p.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
  overlayUpdate(P_KEY, p.id, {
    patch: { status },
    action: status === 'ACTIVE' ? '恢复项目' : '归档项目',
    detail: p.name
  });
  toastOk(status === 'ACTIVE' ? '已恢复为进行中（演示态）' : '已归档（演示态）');
  load();
}
function removeProject(p: ClassifiedProject): void {
  overlayRemove(P_KEY, p.id, { action: '删除涉密项目', detail: p.name });
  toastOk('已删除（演示内存态）');
  load();
}
function handleAbnormal(a: AbnormalAccess): void {
  overlayUpdate(A_KEY, a.id, {
    patch: { handled: true, handleAt: dayjs().format('YYYY-MM-DD HH:mm') },
    action: '异常访问处置',
    detail: `${a.operator} · ${a.object}`
  });
  toastOk('已标记处置并留痕（演示态）');
  load();
}
function exportProjects(): void {
  const columns: C11ExportColumn<ClassifiedProject>[] = [
    { title: '编号', key: 'code' },
    { title: '项目名称', key: 'name' },
    { title: '密级', format: r => CLASSIFY_MAP[r.classify] },
    { title: '责任部门', key: 'owner' },
    { title: '状态', format: r => (r.status === 'ACTIVE' ? '进行中' : '已归档') }
  ];
  exportRowsCsv({ fileBase: '涉密项目清单', title: '涉密项目清单', columns, rows: projects.value });
  toastOk(`已导出 ${projects.value.length} 个涉密项目（CSV）`);
}
function exportAbnormal(): void {
  const columns: C11ExportColumn<AbnormalAccess & { handled?: boolean; handleAt?: string }>[] = [
    { title: '时间', key: 'time' },
    { title: '操作人', key: 'operator' },
    { title: '访问对象', key: 'object' },
    { title: '异常原因', key: 'reason' },
    { title: '处置结果', key: 'result' },
    { title: '级别', key: 'level' },
    { title: '是否处置', format: r => (r.handled ? `已处置 ${r.handleAt || ''}` : '待处置') }
  ];
  exportRowsCsv({ fileBase: '异常访问记录', title: '异常访问记录', columns, rows: abnormal.value });
  toastOk(`已导出 ${abnormal.value.length} 条异常记录（CSV）`);
}

const classColumns = [
  {
    title: '密级',
    key: 'code',
    width: 100,
    render: (c: SecrecyClass) =>
      h(NTag, { size: 'tiny', bordered: false, type: classifyType(c.code) }, () => CLASSIFY_MAP[c.code])
  },
  {
    title: '名称',
    key: 'name',
    width: 130,
    render: (c: SecrecyClass) =>
      c.editable
        ? h(NInput, {
            value: c.name,
            size: 'small',
            'onUpdate:value': (v: string) => {
              c.name = v;
            }
          })
        : h('span', { class: 'locked' }, c.name)
  },
  {
    title: '适用说明',
    key: 'desc',
    minWidth: 160,
    render: (c: SecrecyClass) =>
      c.editable
        ? h(NInput, {
            value: c.desc,
            size: 'small',
            'onUpdate:value': (v: string) => {
              c.desc = v;
            }
          })
        : h('span', { class: 'locked' }, c.desc)
  }
];

const projectColumns = [
  { title: '编号', key: 'code', width: 120, render: (p: ClassifiedProject) => h('span', { class: 'mono' }, p.code) },
  {
    title: '项目名称',
    key: 'name',
    minWidth: 160,
    render: (p: ClassifiedProject) => h('span', { class: 'cell-main' }, p.name)
  },
  {
    title: '密级',
    key: 'classify',
    width: 100,
    render: (p: ClassifiedProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: classifyType(p.classify) }, () => CLASSIFY_MAP[p.classify])
  },
  { title: '责任人部门', key: 'owner', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (p: ClassifiedProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: projectStatusType(p.status) }, () =>
        p.status === 'ACTIVE' ? '进行中' : '已归档'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (p: ClassifiedProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openProjectEdit(p) }, () => '编辑'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => toggleProject(p) }, () =>
          p.status === 'ACTIVE' ? '归档' : '恢复'
        ),
        h(
          NButton,
          { text: true, type: 'info', size: 'tiny', onClick: () => openTraces(P_KEY, p.id, `项目轨迹 ${p.code}`) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeProject(p) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除涉密项目「${p.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];

const abnormalColumns = [
  { title: '时间', key: 'time', width: 150, render: (a: AbnormalAccess) => h('span', { class: 'num' }, a.time) },
  { title: '操作人', key: 'operator', width: 110 },
  {
    title: '访问对象',
    key: 'object',
    minWidth: 150,
    render: (a: AbnormalAccess) => h('span', { class: 'cell-main' }, a.object)
  },
  { title: '异常原因', key: 'reason', minWidth: 160 },
  {
    title: '处置结果',
    key: 'result',
    width: 100,
    render: (a: AbnormalAccess) =>
      h(NTag, { size: 'tiny', bordered: false, type: resultType(a.result) }, () =>
        a.result === 'DENIED' ? '已拦截' : '已放行'
      )
  },
  {
    title: '级别',
    key: 'level',
    width: 80,
    render: (a: AbnormalAccess) => h(NTag, { size: 'tiny', bordered: false, type: levelType(a.level) }, () => a.level)
  },
  {
    title: '处置',
    key: 'handled',
    width: 150,
    render: (a: AbnormalAccess & { handled?: boolean; handleAt?: string }) =>
      h('div', { class: 'ops' }, [
        a.handled
          ? h(NTag, { size: 'tiny', bordered: false, type: 'success' }, () => `已处置 ${a.handleAt || ''}`)
          : h(
              NButton,
              { text: true, type: 'primary', size: 'tiny', onClick: () => handleAbnormal(a) },
              () => '标记处置'
            ),
        h(
          NButton,
          {
            text: true,
            type: 'info',
            size: 'tiny',
            onClick: () => openTraces(A_KEY, a.id, `异常访问轨迹 ${a.object}`)
          },
          () => '轨迹'
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="保密与密级配置" desc="密级定义、水印策略、涉密项目清单与异常访问记录">
    <PageAiAdvice page-key="quality/secrecy" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="grid-2">
        <!-- 密级定义 -->
        <section class="panel">
          <div class="panel-head">
            <span class="panel-title">密级定义</span>
            <NButton size="small" type="primary" @click="saveClasses">保存密级定义</NButton>
          </div>
          <NDataTable
            class="dt"
            :columns="classColumns"
            :data="classes"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: SecrecyClass) => r.code"
          >
            <template #empty>
              <NEmpty description="暂无密级定义" size="small" />
            </template>
          </NDataTable>
          <p class="hint">机密密级为系统基准密级，不可在本页改名或调整说明。</p>
        </section>

        <!-- 水印策略 -->
        <section class="panel">
          <div class="panel-head">
            <span class="panel-title">水印策略</span>
            <NButton size="small" type="primary" @click="saveWatermark">保存水印策略</NButton>
          </div>
          <div class="wm-row">
            <label>页面水印</label>
            <NSwitch v-model:value="watermark.enabled" />
            <span class="hint-text">{{ watermark.enabled ? '已开启：涉密页面与导出件叠加水印' : '已关闭' }}</span>
          </div>
          <div class="wm-row">
            <label>文本模板</label>
            <NInput v-model:value="watermark.template" size="small" :disabled="!watermark.enabled" />
          </div>
          <div class="wm-preview">
            <span class="preview-label">预览：</span>
            <span class="preview-text">{{ watermarkPreview }}</span>
          </div>
          <p class="hint">支持占位符：{用户}、{部门}、{时间}；水印在报告查看、底稿查阅与导出件上叠加。</p>
        </section>
      </div>

      <!-- 涉密项目清单 -->
      <section class="panel">
        <div class="panel-head">
          <span class="panel-title">涉密项目清单</span>
          <AuditFilterBar class="head-filters">
            <NSelect
              v-model:value="projectClassify"
              size="small"
              clearable
              placeholder="密级"
              :options="CLASSIFY_OPTIONS"
              style="width: 120px"
              @update:value="load"
            />
            <NInput
              v-model:value="projectKeyword"
              size="small"
              clearable
              placeholder="名称 / 编号"
              style="width: 180px"
              @keyup.enter="load"
            />
            <NButton size="small" @click="exportProjects">导出 CSV</NButton>
            <NButton size="small" type="primary" @click="openProjectCreate">新增项目</NButton>
          </AuditFilterBar>
        </div>
        <NDataTable
          class="dt"
          :columns="projectColumns"
          :data="projects"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ClassifiedProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无涉密项目" size="small" />
          </template>
        </NDataTable>
      </section>

      <!-- 异常访问记录 -->
      <section class="panel">
        <div class="panel-head">
          <span class="panel-title">异常访问记录</span>
          <div>
            <span class="panel-hint">近期越权访问、非工作时间下载与跨部门查阅提醒</span>
            <NButton size="small" @click="exportAbnormal">导出 CSV</NButton>
          </div>
        </div>
        <NDataTable
          class="dt"
          :columns="abnormalColumns"
          :data="abnormal"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AbnormalAccess) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无异常访问记录" size="small" />
          </template>
        </NDataTable>
      </section>
    </NSpin>

    <C11FormModal
      v-model:show="pModal.show"
      :title="pModal.mode === 'create' ? '新增涉密项目' : '编辑涉密项目'"
      :fields="PROJECT_FIELDS"
      :model="pModal.form"
      :saving="pModal.saving"
      @save="submitProject"
    />

    <NModal v-model:show="traceModal.show" preset="card" :style="{ width: '520px' }" :title="traceModal.title">
      <C11TraceList :traces="traceModal.traces" />
      <template #footer>
        <div style="display: flex; justify-content: flex-end">
          <NButton size="small" @click="traceModal.show = false">关闭</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.head-filters {
  display: flex;
  gap: 8px;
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
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.locked) {
  color: var(--pv-muted);
}
.hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.wm-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  font-size: 12px;
}
.wm-row label {
  color: var(--pv-text-2);
}
.hint-text {
  color: var(--pv-muted);
}
.wm-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.preview-label {
  color: var(--pv-muted);
}
.preview-text {
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
