<script setup lang="ts">
// 20261225-chenweihua：FE-W22-01 审计人才档案。
// 顶部统计卡（总人数 / 高级职称 / 专业覆盖 / 年度培训学时）；职称 / 专业方向 / 培养状态 + 关键词筛选；
// 分页列表；详情抽屉（成长轨迹、证书、培训记录）；新增档案弹窗。数据出口：talentCoreApi.staff。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import PanelCard from '../components/PanelCard.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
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
import {
  PERF_GRADE_MAP,
  STAFF_TITLE_MAP,
  STAFF_TITLE_OPTIONS,
  TRAIN_STATUS_MAP,
  TRAIN_STATUS_OPTIONS
} from '../demo/ext/talent-core';
import type { AuditStaff, StaffTitle, TrainStatus } from '../demo/ext/talent-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'TalentStaff' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<AuditStaff[]>([]);
const total = ref(0);
const majors = ref<string[]>([]);
const stats = reactive({ total: 0, senior: 0, majorCount: 0, trainHours: 0 });

const query = reactive({
  title: null as StaffTitle | null,
  major: null as string | null,
  trainStatus: null as TrainStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const majorOptions = computed(() => majors.value.map(m => ({ label: m, value: m })));

function trainStatusTagType(status: TrainStatus): 'success' | 'info' | 'warning' | 'error' {
  if (status === 'BACKBONE') return 'success';
  if (status === 'EXPERT') return 'warning';
  if (status === 'TO_IMPROVE') return 'error';
  return 'info';
}

function perfTagType(grade: string): 'success' | 'default' | 'warning' {
  if (grade === 'A') return 'success';
  if (grade === 'C') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, s] = await Promise.all([
      talentCoreApi.staff.page({
        title: query.title,
        major: query.major,
        trainStatus: query.trainStatus,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      talentCoreApi.staff.stats()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    stats.total = s.total;
    stats.senior = s.senior;
    stats.majorCount = s.majorCount;
    stats.trainHours = s.trainHours;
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

async function loadMajors(): Promise<void> {
  try {
    majors.value = await talentCoreApi.staff.majors();
  } catch {
    majors.value = [];
  }
}

onMounted(async () => {
  await loadMajors();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.title = null;
  query.major = null;
  query.trainStatus = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditStaff | null });

async function openDetail(item: AuditStaff): Promise<void> {
  try {
    detail.item = await talentCoreApi.staff.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增档案 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { name: '', dept: '', position: '', title: 'ASSISTANT' as StaffTitle, major: '', trainHours: 0 }
});

function openCreate(): void {
  modal.id = '';
  modal.form = { name: '', dept: '', position: '', title: 'ASSISTANT', major: '', trainHours: 0 };
  modal.show = true;
}

function openEdit(s: AuditStaff): void {
  modal.id = s.id;
  modal.form = {
    name: s.name,
    dept: s.dept,
    position: s.position,
    title: s.title,
    major: s.major,
    trainHours: s.trainHours
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写姓名');
    return;
  }
  if (!modal.form.dept.trim()) {
    toastError('请填写部门');
    return;
  }
  const hours = Number(modal.form.trainHours);
  if (Number.isNaN(hours) || hours < 0) {
    toastError('年度培训学时必须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    if (modal.id) {
      await talentCoreApi.staff.update(modal.id, modal.form);
      addTrace('编辑人才档案', modal.form.name.trim());
      toastOk('档案已更新');
      if (detail.item?.id === modal.id) await refreshDetail(modal.id);
    } else {
      await talentCoreApi.staff.create(modal.form);
      addTrace('新增人才档案', modal.form.name.trim());
      toastOk('档案已创建（前端演示内存态，刷新复位）');
    }
    modal.show = false;
    await Promise.all([loadMajors(), load()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeStaff(s: AuditStaff): Promise<void> {
  try {
    await talentCoreApi.staff.remove(s.id);
    addTrace('删除人才档案', `${s.code} · ${s.name}`);
    toastOk('档案已删除');
    if (detail.item?.id === s.id) detail.show = false;
    await Promise.all([loadMajors(), load()]);
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(id: string): Promise<void> {
  try {
    detail.item = await talentCoreApi.staff.get(id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 批量勾选删除 ----------------

const checkedKeys = ref<string[]>([]);

async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  const results = await Promise.allSettled(ids.map(id => talentCoreApi.staff.remove(id)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  addTrace('批量删除人才档案', `成功 ${ok}/${ids.length} 条`);
  toastOk(`已删除 ${ok} 份档案（前端演示内存态，刷新复位）`);
  if (detail.item && ids.includes(detail.item.id)) detail.show = false;
  checkedKeys.value = [];
  await Promise.all([loadMajors(), load()]);
}

// ---------------- 批量导入（CSV / JSON） ----------------

const IMPORT_HEADERS = ['姓名', '部门', '岗位', '职称', '专业方向', '年度培训学时'];
const TITLE_BY_LABEL: Record<string, StaffTitle> = Object.fromEntries(
  Object.entries(STAFF_TITLE_MAP).map(([code, label]) => [label, code as StaffTitle])
) as Record<string, StaffTitle>;
const IMPORT_FIELDS: C12ImportField[] = [
  { label: '姓名', required: true, format: '文本，≤20 字', example: '李四' },
  { label: '部门', required: true, format: '文本', example: '审计二部' },
  { label: '岗位', format: '文本，留空默认“审计专员”', example: '高级审计经理' },
  { label: '职称', format: `编码或中文：${Object.values(STAFF_TITLE_MAP).join(' / ')}`, example: '审计师' },
  { label: '专业方向', format: '文本，留空默认“财务审计”', example: '工程审计' },
  { label: '年度培训学时', format: '≥0 数字，留空默认 0', example: '40' }
];

interface TalentImportCandidate {
  rowNo: number;
  key: string;
  summary: string;
  cmd: { name: string; dept: string; position: string; title: StaffTitle; major: string; trainHours: number };
}

const imp = reactive({
  show: false,
  fileName: '',
  parsing: false,
  importing: false,
  total: 0,
  candidates: [] as TalentImportCandidate[],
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
  downloadCsvTemplate('人才档案导入模板.csv', IMPORT_HEADERS, [
    '李四',
    '审计二部',
    '高级审计经理',
    '审计师',
    '工程审计',
    '40'
  ]);
  addTrace('下载人才档案导入模板');
}

interface TalentRowParseResult {
  candidate?: TalentImportCandidate;
  issue?: C12ImportIssue;
}

function parseTalentImportRow(
  r: C12ImportRecord,
  existingKeys: Set<string>,
  fileKeys: Set<string>
): TalentRowParseResult {
  const c = r.cells;
  const name = (c['姓名'] || '').trim();
  const dept = (c['部门'] || '').trim();
  if (!name) return { issue: { rowNo: r.rowNo, kind: 'error', message: '姓名不能为空' } };
  if (!dept) return { issue: { rowNo: r.rowNo, kind: 'error', message: '部门不能为空' } };
  const key = `NAME:${name}|${dept}`;
  if (existingKeys.has(key) || fileKeys.has(key)) {
    return {
      issue: { rowNo: r.rowNo, kind: 'skip', message: `与现有档案或文件内其他行重复（${name}/${dept}），已跳过` }
    };
  }
  const titleRaw = (c['职称'] || '').trim();
  let title: StaffTitle = 'ASSISTANT';
  if (titleRaw) {
    if (titleRaw in STAFF_TITLE_MAP) title = titleRaw as StaffTitle;
    else if (TITLE_BY_LABEL[titleRaw]) title = TITLE_BY_LABEL[titleRaw];
    else {
      return {
        issue: {
          rowNo: r.rowNo,
          kind: 'error',
          message: `职称“${titleRaw}”无法识别，允许：${Object.values(STAFF_TITLE_MAP).join(' / ')}`
        }
      };
    }
  }
  const hoursRaw = (c['年度培训学时'] || '').trim();
  let hours = 0;
  if (hoursRaw) {
    hours = Number(hoursRaw);
    if (!Number.isFinite(hours) || hours < 0) {
      return { issue: { rowNo: r.rowNo, kind: 'error', message: '年度培训学时必须为不小于 0 的数字' } };
    }
  }
  fileKeys.add(key);
  return {
    candidate: {
      rowNo: r.rowNo,
      key,
      summary: `${name} · ${dept} · ${STAFF_TITLE_MAP[title]}`,
      cmd: {
        name,
        dept,
        position: (c['岗位'] || '').trim(),
        title,
        major: (c['专业方向'] || '').trim(),
        trainHours: hours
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
    const all = await talentCoreApi.staff.page({
      title: null,
      major: null,
      trainStatus: null,
      keyword: '',
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const existingKeys = new Set(all.rows.map(s => `NAME:${s.name}|${s.dept}`));
    const fileKeys = new Set<string>();
    for (const r of sheet.records) {
      const parsed = parseTalentImportRow(r, existingKeys, fileKeys);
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
  const results = await Promise.allSettled(candidates.map(cand => talentCoreApi.staff.create(cand.cmd)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  const fails = results.flatMap((r, i) =>
    r.status === 'rejected' ? [`第 ${candidates[i].rowNo} 行：${errText(r.reason)}`] : []
  );
  imp.importing = false;
  addTrace(
    '批量导入人才档案',
    `成功 ${ok} 条，跳过 ${impSkipCount.value}，错误 ${impErrorCount.value}${fails.length ? `，写入失败 ${fails.length}` : ''}`
  );
  if (fails.length) {
    toastError(`导入完成 ${ok} 条，${fails.length} 条写入失败：${fails.slice(0, 3).join('；')}`);
  } else {
    toastOk(`成功导入 ${ok} 份档案（前端演示内存态，刷新复位）`);
    imp.show = false;
  }
  await Promise.all([loadMajors(), load()]);
}

const statusModal = reactive({ show: false, saving: false, status: 'GROWING' as TrainStatus });
function openStatus(): void {
  if (!detail.item) return;
  statusModal.status = detail.item.trainStatus;
  statusModal.show = true;
}
async function submitStatus(): Promise<void> {
  if (!detail.item) return;
  statusModal.saving = true;
  try {
    await talentCoreApi.staff.setStatus(detail.item.id, statusModal.status);
    addTrace('调整培养状态', `${detail.item.name} → ${TRAIN_STATUS_MAP[statusModal.status]}`);
    toastOk('培养状态已更新并写入成长轨迹');
    statusModal.show = false;
    await refreshDetail(detail.item.id);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    statusModal.saving = false;
  }
}

async function exportStaff(): Promise<void> {
  try {
    const page = await talentCoreApi.staff.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出档案');
      return;
    }
    downloadCsv(
      `审计人才档案-${fileStamp()}.csv`,
      ['编号', '姓名', '部门', '岗位', '职称', '专业方向', '绩效', '培养状态', '年度学时', '从业年限'],
      page.rows.map(s => [
        s.code,
        s.name,
        s.dept,
        s.position,
        STAFF_TITLE_MAP[s.title],
        s.major,
        PERF_GRADE_MAP[s.perfGrade],
        TRAIN_STATUS_MAP[s.trainStatus],
        s.trainHours,
        s.years
      ])
    );
    addTrace('导出人才档案 CSV', `${page.rows.length} 人（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 份档案（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 子表：培训 / 证书 / 轨迹 ----------------

const trainModal = reactive({
  show: false,
  saving: false,
  index: -1,
  form: { date: '', course: '', hours: 8 }
});
function openTrainCreate(): void {
  trainModal.index = -1;
  trainModal.form = { date: new Date().toISOString().slice(0, 10), course: '', hours: 8 };
  trainModal.show = true;
}
function openTrainEdit(idx: number): void {
  if (!detail.item) return;
  const t = detail.item.training[idx];
  trainModal.index = idx;
  trainModal.form = { date: t.date, course: t.course, hours: t.hours };
  trainModal.show = true;
}
async function submitTrain(): Promise<void> {
  if (!detail.item) return;
  if (!trainModal.form.date || !trainModal.form.course.trim()) {
    toastError('请填写培训日期与课程名称');
    return;
  }
  const hours = Number(trainModal.form.hours);
  if (Number.isNaN(hours) || hours < 0) {
    toastError('培训学时须为不小于 0 的数字');
    return;
  }
  trainModal.saving = true;
  try {
    await talentCoreApi.staff.trainingSave(
      detail.item.id,
      { date: trainModal.form.date, course: trainModal.form.course, hours },
      trainModal.index >= 0 ? trainModal.index : undefined
    );
    addTrace(
      trainModal.index >= 0 ? '编辑培训记录' : '新增培训记录',
      `${detail.item.name} · ${trainModal.form.course}`
    );
    toastOk('培训记录已保存');
    trainModal.show = false;
    await refreshDetail(detail.item.id);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    trainModal.saving = false;
  }
}
async function removeTrain(idx: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.staff.trainingRemove(detail.item.id, idx);
    addTrace('删除培训记录', detail.item.name);
    toastOk('培训记录已删除，学时已回冲');
    await refreshDetail(detail.item.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const certModal = reactive({
  show: false,
  saving: false,
  index: -1,
  form: { name: '', issuer: '', issuedAt: '', validUntil: '' }
});
function openCertCreate(): void {
  certModal.index = -1;
  certModal.form = { name: '', issuer: '', issuedAt: '', validUntil: '长期有效' };
  certModal.show = true;
}
function openCertEdit(idx: number): void {
  if (!detail.item) return;
  const c = detail.item.certs[idx];
  certModal.index = idx;
  certModal.form = { name: c.name, issuer: c.issuer, issuedAt: c.issuedAt, validUntil: c.validUntil };
  certModal.show = true;
}
async function submitCert(): Promise<void> {
  if (!detail.item) return;
  if (!certModal.form.name.trim() || !certModal.form.issuedAt) {
    toastError('请填写证书名称与取得日期');
    return;
  }
  certModal.saving = true;
  try {
    await talentCoreApi.staff.certSave(
      detail.item.id,
      { ...certModal.form },
      certModal.index >= 0 ? certModal.index : undefined
    );
    addTrace(certModal.index >= 0 ? '编辑职业证书' : '登记职业证书', `${detail.item.name} · ${certModal.form.name}`);
    toastOk('证书已保存');
    certModal.show = false;
    await refreshDetail(detail.item.id);
  } catch (e) {
    toastError(e);
  } finally {
    certModal.saving = false;
  }
}
async function removeCert(idx: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.staff.certRemove(detail.item.id, idx);
    addTrace('删除职业证书', detail.item.name);
    toastOk('证书已删除');
    await refreshDetail(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

const careerModal = reactive({ show: false, saving: false, form: { date: '', event: '' } });
function openCareerCreate(): void {
  careerModal.form = { date: new Date().toISOString().slice(0, 10), event: '' };
  careerModal.show = true;
}
async function submitCareer(): Promise<void> {
  if (!detail.item) return;
  if (!careerModal.form.event.trim()) {
    toastError('请填写轨迹事件');
    return;
  }
  careerModal.saving = true;
  try {
    await talentCoreApi.staff.careerAdd(detail.item.id, careerModal.form.event, careerModal.form.date || undefined);
    addTrace('追加成长轨迹', `${detail.item.name} · ${careerModal.form.event.slice(0, 30)}`);
    toastOk('轨迹已追加');
    careerModal.show = false;
    await refreshDetail(detail.item.id);
  } catch (e) {
    toastError(e);
  } finally {
    careerModal.saving = false;
  }
}
async function removeCareer(idx: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.staff.careerRemove(detail.item.id, idx);
    addTrace('删除成长轨迹', detail.item.name);
    toastOk('轨迹记录已删除');
    await refreshDetail(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 110, render: (s: AuditStaff) => h('span', { class: 'mono' }, s.code) },
  {
    title: '姓名',
    key: 'name',
    width: 100,
    render: (s: AuditStaff) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(s) }, () => s.name)
  },
  { title: '部门', key: 'dept', width: 130 },
  { title: '岗位', key: 'position', width: 120 },
  { title: '职称', key: 'title', width: 110, render: (s: AuditStaff) => STAFF_TITLE_MAP[s.title] },
  { title: '专业方向', key: 'major', minWidth: 130 },
  {
    title: '绩效',
    key: 'perfGrade',
    width: 90,
    render: (s: AuditStaff) =>
      h(NTag, { size: 'tiny', bordered: false, type: perfTagType(s.perfGrade) }, () => PERF_GRADE_MAP[s.perfGrade])
  },
  {
    title: '培养状态',
    key: 'trainStatus',
    width: 110,
    render: (s: AuditStaff) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: trainStatusTagType(s.trainStatus) },
        () => TRAIN_STATUS_MAP[s.trainStatus]
      )
  },
  {
    title: '培训学时',
    key: 'trainHours',
    width: 90,
    render: (s: AuditStaff) => h('span', { class: 'num' }, String(s.trainHours))
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (s: AuditStaff) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(s) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(s) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeStaff(s) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除人才档案「${s.name}」？其证书、培训与轨迹将一并删除。`
          }
        )
      ])
  }
];

type TrainingRecord = AuditStaff['training'][number];

const trainingColumns = [
  { title: '日期', key: 'date', width: 110, render: (t: TrainingRecord) => h('span', { class: 'mono' }, t.date) },
  { title: '课程', key: 'course' },
  {
    title: '学时',
    key: 'hours',
    width: 70,
    align: 'right' as const,
    render: (t: TrainingRecord) => h('span', { class: 'num' }, String(t.hours))
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (t: TrainingRecord, index: number) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTrainEdit(index) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTrain(index) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除培训记录「${t.course}」？学时将回冲。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="审计人才档案"
    desc="审计条线人员职称、专业方向、绩效等级与培养状态，以及成长轨迹、证书与培训记录（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <PageAiAdvice page-key="talent/staff" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.title"
          size="small"
          placeholder="职称"
          clearable
          :options="STAFF_TITLE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.major"
          size="small"
          placeholder="专业方向"
          clearable
          :options="majorOptions"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.trainStatus"
          size="small"
          placeholder="培养状态"
          clearable
          :options="TRAIN_STATUS_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 编号 / 岗位 / 部门"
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
        确认删除选中的 {{ checkedKeys.length }} 份人才档案？其证书、培训与轨迹将一并删除（仅演示内存数据，不可恢复）。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增档案</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">人才总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.senior }}</span>
        <span class="stat-label">高级职称</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.majorCount }}</span>
        <span class="stat-label">专业方向覆盖</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.trainHours }}</span>
        <span class="stat-label">年度培训学时</span>
      </div>
    </div>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(s: AuditStaff) => s.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无人才档案" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增档案</NButton>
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
        暂无写操作记录；档案维护、状态流转、证书 / 培训 / 轨迹维护与导出后在此留痕（仅本次会话）。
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
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.item.code }}</span>
            <NTag size="small" :bordered="false">{{ STAFF_TITLE_MAP[detail.item.title] }}</NTag>
            <NTag size="small" :bordered="false" :type="trainStatusTagType(detail.item.trainStatus)">
              {{ TRAIN_STATUS_MAP[detail.item.trainStatus] }}
            </NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>岗位</label>
            {{ detail.item.position }}
          </div>
          <div>
            <label>专业方向</label>
            {{ detail.item.major }}
          </div>
          <div>
            <label>从业年限</label>
            {{ detail.item.years }} 年
          </div>
          <div>
            <label>绩效等级</label>
            {{ PERF_GRADE_MAP[detail.item.perfGrade] }}
          </div>
          <div>
            <label>年度学时</label>
            {{ detail.item.trainHours }} 学时
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>成长轨迹</label>
            <NButton size="tiny" type="primary" @click="openCareerCreate">追加轨迹</NButton>
          </div>
          <div class="timeline">
            <div v-for="(c, i) in detail.item.career" :key="i" class="tl-row">
              <span class="tl-date">{{ c.date }}</span>
              <span class="tl-event">{{ c.event }}</span>
              <NButton text size="tiny" type="error" class="tl-del" @click="removeCareer(i)">删除</NButton>
            </div>
            <NEmpty v-if="!detail.item.career.length" description="暂无成长轨迹记录" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCareerCreate">追加轨迹</NButton>
              </template>
            </NEmpty>
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>职业证书</label>
            <NButton size="tiny" type="primary" @click="openCertCreate">登记证书</NButton>
          </div>
          <div v-if="detail.item.certs.length" class="cert-list">
            <div v-for="(cert, i) in detail.item.certs" :key="i" class="cert-row">
              <div class="cert-main">
                <div class="cert-name">{{ cert.name }}</div>
                <div class="cert-sub">{{ cert.issuer }} · 取得 {{ cert.issuedAt }} · {{ cert.validUntil }}</div>
              </div>
              <span class="cert-ops">
                <NButton text size="tiny" type="primary" @click="openCertEdit(i)">编辑</NButton>
                <NPopconfirm @positive-click="removeCert(i)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">删除</NButton>
                  </template>
                  确认删除证书「{{ cert.name }}」？
                </NPopconfirm>
              </span>
            </div>
          </div>
          <NEmpty v-else description="暂无登记证书" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCertCreate">登记证书</NButton>
            </template>
          </NEmpty>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>培训记录</label>
            <NButton size="tiny" type="primary" @click="openTrainCreate">新增培训</NButton>
          </div>
          <NDataTable
            class="dt inner-dt"
            :columns="trainingColumns"
            :data="detail.item.training"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(t: TrainingRecord) => `${t.date}-${t.course}-${t.hours}`"
          >
            <template #empty>
              <NEmpty description="暂无培训记录" size="small">
                <template #extra>
                  <NButton size="tiny" type="primary" @click="openTrainCreate">新增培训</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="detail.item && openEdit(detail.item)">编辑档案</NButton>
            <NButton size="small" type="warning" @click="openStatus">培养状态流转</NButton>
            <NPopconfirm v-if="detail.item" @positive-click="removeStaff(detail.item)">
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除人才档案「{{ detail.item.name }}」？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑档案弹窗 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent :title="modal.id ? '编辑人才档案' : '新增人才档案'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="请输入姓名" />
          </div>
          <div class="f-row">
            <label>
              部门
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.dept" size="small" placeholder="如：审计一部" />
          </div>
          <div class="f-row">
            <label>岗位</label>
            <NInput v-model:value="modal.form.position" size="small" placeholder="如：审计专员" />
          </div>
          <div class="f-row">
            <label>职称</label>
            <NSelect v-model:value="modal.form.title" size="small" :options="STAFF_TITLE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>专业方向</label>
            <NInput v-model:value="modal.form.major" size="small" placeholder="如：财务审计" />
          </div>
          <div class="f-row">
            <label>年度学时</label>
            <NInput
              :value="inputText(modal.form.trainHours)"
              size="small"
              :type="numberInputType"
              min="0"
              @update:value="(v: string) => setInputValue(modal.form, 'trainHours', v)"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" :disabled="modal.saving" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 培养状态流转 -->
    <NModal v-model:show="statusModal.show" preset="card" :style="{ width: '420px' }">
      <template #header>培养状态流转</template>
      <NSelect v-model:value="statusModal.status" :options="TRAIN_STATUS_OPTIONS" />
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="statusModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="statusModal.saving" @click="submitStatus">确认流转</NButton>
        </div>
      </template>
    </NModal>

    <!-- 培训记录 -->
    <NModal v-model:show="trainModal.show" preset="card" :style="{ width: '480px' }">
      <template #header>{{ trainModal.index >= 0 ? '编辑培训记录' : '新增培训记录' }}</template>
      <div class="sub-form">
        <label>培训日期</label>
        <NDatePicker
          v-model:formatted-value="trainModal.form.date"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          style="width: 100%"
        />
        <label>课程名称</label>
        <NInput v-model:value="trainModal.form.course" size="small" placeholder="如：内部审计准则专题培训" />
        <label>学时</label>
        <NInputNumber v-model:value="trainModal.form.hours" size="small" :min="0" :step="1" style="width: 100%" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="trainModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="trainModal.saving" @click="submitTrain">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 证书 -->
    <NModal v-model:show="certModal.show" preset="card" :style="{ width: '480px' }">
      <template #header>{{ certModal.index >= 0 ? '编辑职业证书' : '登记职业证书' }}</template>
      <div class="sub-form">
        <label>证书名称</label>
        <NInput v-model:value="certModal.form.name" size="small" placeholder="如：注册会计师 CPA" />
        <label>发证机构</label>
        <NInput v-model:value="certModal.form.issuer" size="small" />
        <label>取得日期</label>
        <NDatePicker
          v-model:formatted-value="certModal.form.issuedAt"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          style="width: 100%"
        />
        <label>有效期至</label>
        <NInput v-model:value="certModal.form.validUntil" size="small" placeholder="日期或“长期有效”" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="certModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="certModal.saving" @click="submitCert">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 成长轨迹 -->
    <NModal v-model:show="careerModal.show" preset="card" :style="{ width: '480px' }">
      <template #header>追加成长轨迹</template>
      <div class="sub-form">
        <label>发生日期</label>
        <NDatePicker
          v-model:formatted-value="careerModal.form.date"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          style="width: 100%"
        />
        <label>事件说明</label>
        <NInput
          v-model:value="careerModal.form.event"
          type="textarea"
          size="small"
          :rows="3"
          placeholder="如：晋升审计部高级经理 / 完成专项审计任务"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="careerModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="careerModal.saving" @click="submitCareer">追加</NButton>
        </div>
      </template>
    </NModal>

    <!-- 批量导入 -->
    <NModal v-model:show="imp.show" preset="card" title="批量导入人才档案（CSV / JSON）" style="width: 860px">
      <div class="imp-wrap">
        <div class="imp-bar">
          <NButton size="small" @click="downloadTemplate">下载导入模板（表头 + 示例）</NButton>
          <NButton size="small" type="primary" :loading="imp.parsing" @click="pickImportFile">
            选择 CSV / JSON 文件
          </NButton>
          <span class="imp-file">{{ imp.fileName || '未选择文件' }}</span>
        </div>
        <div class="imp-hint">
          支持 UTF-8 CSV（自动去 BOM、双引号转义）与 JSON 对象数组（或 rows/data/list
          字段）。必填列：姓名、部门；重复“姓名+部门”自动跳过；职称可填编码或中文；数据仅写入前端演示内存库，刷新复位，导入后可继续编辑、删除与查询。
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
                  <th>档案</th>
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
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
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
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  text-align: right;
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
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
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
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tl-row {
  display: flex;
  gap: 10px;
  align-items: baseline;
}
.tl-date {
  flex: 0 0 100px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.tl-event {
  color: var(--pv-text);
}
.cert-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cert-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.cert-name {
  color: var(--pv-text);
  font-size: 12px;
}
.cert-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.inner-dt :deep(.n-data-table-td) {
  padding: 8px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.block-head label {
  margin-bottom: 0;
}
.tl-row {
  position: relative;
  padding-right: 48px;
}
.tl-del {
  position: absolute;
  right: 0;
  top: 0;
}
.cert-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cert-main {
  min-width: 0;
}
.cert-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.sub-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sub-form label {
  font-size: 12px;
  color: var(--pv-muted);
  margin-top: 4px;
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
  gap: 8px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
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
.err {
  display: flex;
  align-items: center;
  gap: 12px;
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
