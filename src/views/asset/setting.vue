<script setup lang="ts">
// 20261220-chenweihua：规则配置中心（编码规则可编排 + 预警规则 CRUD + 权限矩阵角色管理 + 操作审计 + 开放集成）。
// 依赖：naive-ui、@/service/api/asset、AlertRuleModal/PermRoleModal、AsPage/AsPanel/AsTable、OpenIntegrationPanel、demo。
// 约束：编码规则变更不影响已生成编码；预警/角色为演示态配置，后台态展示只读并拦截写入；配置变更统一写操作审计。
import { computed, h, reactive, ref, watch } from 'vue';
import {
  type DataTableColumns,
  NButton,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  useDialog,
  useMessage
} from 'naive-ui';
import { getCodeRule, previewCodeRule, saveCodeRule as saveCodeRuleApi } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { CodeRuleSaveDTO, CodeSegmentDTO } from '@/types/api/asset';
import AlertRuleModal from './components/AlertRuleModal.vue';
import AsBackendPending from './components/AsBackendPending.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import OpenIntegrationPanel from './components/OpenIntegrationPanel.vue';
import PermRoleModal from './components/PermRoleModal.vue';
import { tagCell, twoLineCell } from './components/cell';
import { db, severityTone } from './demo';
import { demoMode } from './demo/mode';
import { BACKEND_BLOCKED_MSG, isBackendMode } from './demo/source';
import type { AlertRule, AuditLog } from './demo/types';
import { ASSET_PERMS } from './perms';

defineOptions({ name: 'AssetSetting' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('code');

const pad2 = (n: number): string => String(n).padStart(2, '0');
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 配置类写操作统一追加审计（仅演示态写本地 auditLogs；后台态由服务端审计） */
function logAudit(entry: { table: string; recordId: string; field: string; before: string; after: string }): void {
  if (isBackendMode()) return;
  const row: AuditLog = {
    id: `AU${Date.now()}${Math.floor(Math.random() * 100)}`,
    ...entry,
    operator: '管理员',
    time: nowText(),
    source: '页面'
  };
  db.auditLogs.unshift(row);
}

/* ------------------------------ 编码规则（可编排） ------------------------------ */

type SegType = CodeSegmentDTO['type'];
interface SegRow {
  id: number;
  type: SegType;
  value: string;
  width: number;
}

const SEG_TYPES: { value: SegType; label: string }[] = [
  { value: 'category_code', label: '分类码' },
  { value: 'org_code', label: '组织码' },
  { value: 'location_code', label: '位置码' },
  { value: 'year', label: '年份 yyyy' },
  { value: 'yearmonth', label: '年月 yyyyMM' },
  { value: 'seq', label: '流水号' },
  { value: 'separator', label: '分隔符' },
  { value: 'constant', label: '固定文本' }
];
const SEG_LABEL: Record<SegType, string> = {
  category_code: '分类码',
  org_code: '组织码',
  location_code: '位置码',
  year: '年份',
  yearmonth: '年月',
  seq: '流水号',
  separator: '分隔符',
  constant: '固定文本'
};
const SEG_VALUE_PLACEHOLDER: Partial<Record<SegType, string>> = {
  category_code: '取分类 code_prefix（如 SV）',
  org_code: '取资产所属组织编码（如 HQ）',
  location_code: '取存放位置编码（如 IDC）',
  year: '取 4 位年份（如 2026）',
  yearmonth: '取 6 位年月（如 202612）'
};
const CODE_RULE_KEY = 'asset-code-rule-segments';
const CODE_PATTERN_KEY = 'asset-code-rule-pattern';
const DEFAULT_SEGMENTS: Omit<SegRow, 'id'>[] = [
  { type: 'category_code', value: '', width: 0 },
  { type: 'separator', value: '-', width: 0 },
  { type: 'org_code', value: '', width: 0 },
  { type: 'separator', value: '-', width: 0 },
  { type: 'year', value: '', width: 0 },
  { type: 'separator', value: '-', width: 0 },
  { type: 'seq', value: '', width: 6 }
];

let segSeq = 0;
function makeSeg(seed: Omit<SegRow, 'id'>): SegRow {
  segSeq += 1;
  return { id: segSeq, type: seed.type, value: seed.value ?? '', width: Number(seed.width) || 6 };
}
function defaultSegments(): SegRow[] {
  return DEFAULT_SEGMENTS.map(makeSeg);
}
function savedSegments(): SegRow[] {
  try {
    const raw = localStorage.getItem(CODE_RULE_KEY);
    if (raw) {
      const list = JSON.parse(raw) as Omit<SegRow, 'id'>[];
      if (Array.isArray(list) && list.length) return list.map(makeSeg);
    }
  } catch {
    // 本地缓存损坏时回落默认规则，不阻塞页面
  }
  return defaultSegments();
}

const segments = reactive<SegRow[]>(savedSegments());
const backendPreview = ref('');

function rulePattern(rows: SegRow[]): string {
  return rows
    .map(s => {
      if (s.type === 'separator' || s.type === 'constant') return s.value || '?';
      if (s.type === 'seq') return `流水号(${Math.max(1, Number(s.width) || 6)}位)`;
      return SEG_LABEL[s.type];
    })
    .join('');
}
const patternBefore = ref(localStorage.getItem(CODE_PATTERN_KEY) ?? rulePattern(defaultSegments()));

async function loadBackendRule(): Promise<void> {
  try {
    const [rule, pre] = await Promise.all([getCodeRule(), previewCodeRule()]);
    segments.splice(
      0,
      segments.length,
      ...(rule.segments ?? []).map(s => makeSeg({ type: s.type, value: s.value ?? '', width: s.width ?? 6 }))
    );
    backendPreview.value = pre.previewCode;
  } catch {
    // 请求层已原样提示；预览置空，不用演示编码冒充后台预览
    backendPreview.value = '';
  }
}

watch(
  demoMode,
  () => {
    if (isBackendMode()) {
      loadBackendRule();
    } else {
      backendPreview.value = '';
      segments.splice(0, segments.length, ...savedSegments());
      patternBefore.value = localStorage.getItem(CODE_PATTERN_KEY) ?? rulePattern(defaultSegments());
    }
  },
  { immediate: true }
);

function segSample(row: SegRow, seqText: string): string {
  switch (row.type) {
    case 'category_code':
      return db.categories.find(c => c.codePrefix === 'SV')?.codePrefix ?? 'SV';
    case 'org_code':
      return 'HQ';
    case 'location_code':
      return 'IDC';
    case 'year':
      return '2026';
    case 'yearmonth':
      return '202612';
    case 'seq':
      return seqText.padStart(Math.max(1, Number(row.width) || 6), '0');
    default:
      return row.value;
  }
}
const preview = computed(() => {
  if (isBackendMode()) return backendPreview.value || '—';
  if (!segments.length) return '—';
  const seqText = String(db.assets.filter(a => a.assetNo.startsWith('SV')).length + 1);
  return segments.map(s => segSample(s, seqText)).join('');
});

function onSegType(row: SegRow, type: SegType): void {
  row.type = type;
  if (type === 'separator') row.value = '-';
  else if (type === 'constant') row.value = 'X';
  else row.value = '';
  if (type === 'seq') row.width = 6;
}
function moveSeg(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= segments.length) return;
  const [item] = segments.splice(index, 1);
  segments.splice(target, 0, item);
}
function removeSeg(index: number): void {
  if (segments.length <= 1) {
    message.warning('至少保留一个编码段');
    return;
  }
  segments.splice(index, 1);
}
function addSeg(): void {
  segments.push(makeSeg({ type: 'separator', value: '-', width: 0 }));
}
function resetSegments(): void {
  segments.splice(0, segments.length, ...defaultSegments());
  message.info('已恢复默认编码段，点击「保存编码规则」后生效');
}

const segmentColumns = computed<DataTableColumns<SegRow>>(() => {
  const columns: DataTableColumns<SegRow> = [
    {
      title: '序号',
      key: 'idx',
      width: 60,
      render: (_r, index) => index + 1
    },
    {
      title: '段类型',
      key: 'type',
      width: 170,
      render: r =>
        h(NSelect, {
          size: 'small',
          value: r.type,
          options: SEG_TYPES.map(t => ({ label: t.label, value: t.value })),
          onUpdateValue: (v: SegType) => onSegType(r, v)
        })
    },
    {
      title: '参数 / 取值',
      key: 'value',
      minWidth: 260,
      render: r => {
        if (r.type === 'separator' || r.type === 'constant') {
          return h(NInput, {
            size: 'small',
            value: r.value,
            maxlength: 8,
            placeholder: r.type === 'separator' ? '如 -' : '如 X',
            onUpdateValue: (v: string) => {
              r.value = v;
            }
          });
        }
        if (r.type === 'seq') {
          return h('div', { class: 'seg-seq' }, [
            h(NInputNumber, {
              size: 'small',
              value: r.width,
              min: 1,
              max: 10,
              style: 'width: 96px',
              onUpdateValue: (v: number | null) => {
                r.width = Math.min(10, Math.max(1, Number(v) || 6));
              }
            }),
            h('span', { class: 'seg-unit' }, '位 · 按分类+年份复位')
          ]);
        }
        return h('span', { class: 'seg-desc' }, SEG_VALUE_PLACEHOLDER[r.type] ?? '—');
      }
    }
  ];
  // 20261220-chenweihua：编码段操作列按权限过滤。
  if (hasAuth(ASSET_PERMS.codeRuleEdit.code)) {
    columns.push({
      title: '操作',
      key: 'ops',
      width: 148,
      render: (_r: SegRow, index: number) =>
        h('div', { class: 'cell-ops' }, [
          h(
            NButton,
            { text: true, size: 'tiny', disabled: index === 0, onClick: () => moveSeg(index, -1) },
            { default: () => '上移' }
          ),
          h(
            NButton,
            { text: true, size: 'tiny', disabled: index === segments.length - 1, onClick: () => moveSeg(index, 1) },
            { default: () => '下移' }
          ),
          h(
            NButton,
            { text: true, size: 'tiny', type: 'error', onClick: () => removeSeg(index) },
            { default: () => '删除' }
          )
        ])
    });
  }
  return columns;
});

async function saveCodeRule(): Promise<void> {
  if (!segments.length) {
    message.warning('至少保留一个编码段');
    return;
  }
  if (segments.some(s => (s.type === 'separator' || s.type === 'constant') && !s.value.trim())) {
    message.warning('分隔符 / 固定文本段不能为空');
    return;
  }
  if (!segments.some(s => s.type === 'seq')) {
    message.warning('编码规则需包含流水号段，才能保证资产编码唯一');
    return;
  }
  const payload: CodeRuleSaveDTO = {
    segments: segments.map(s => ({
      type: s.type,
      value: s.type === 'separator' || s.type === 'constant' ? s.value.trim() : undefined,
      width: s.type === 'seq' ? Math.max(1, Number(s.width) || 6) : undefined
    }))
  };
  if (isBackendMode()) {
    try {
      await saveCodeRuleApi(payload);
      await loadBackendRule();
      message.success('编码规则已同步后台（已生成编码不受影响）');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  const pattern = rulePattern(segments);
  localStorage.setItem(
    CODE_RULE_KEY,
    JSON.stringify(segments.map(s => ({ type: s.type, value: s.value, width: s.width })))
  );
  localStorage.setItem(CODE_PATTERN_KEY, pattern);
  logAudit({
    table: 'fe_asset_code_rule',
    recordId: 'default',
    field: 'segments',
    before: patternBefore.value,
    after: pattern
  });
  patternBefore.value = pattern;
  message.success('编码规则已保存：仅对之后新建的资产生效，已生成编码不变');
}

/* ------------------------------ 预警规则（CRUD） ------------------------------ */

const ruleEditor = reactive({ show: false, row: null as AlertRule | null });
const ruleCount = computed(() => db.alertRules.length);

const ruleColumns: DataTableColumns<AlertRule> = [
  { title: '规则', key: 'code', width: 180, render: (r: AlertRule) => twoLineCell(r.name, r.code) },
  { title: '分类', key: 'type', width: 64 },
  { title: '触发条件', key: 'condition', width: 168, ellipsis: { tooltip: true } },
  {
    title: '级别',
    key: 'severity',
    width: 64,
    render: (r: AlertRule) => tagCell(r.severity, severityTone[r.severity])
  },
  { title: '通知对象', key: 'targets', width: 128, ellipsis: { tooltip: true } },
  { title: '渠道', key: 'channels', width: 106, ellipsis: { tooltip: true } },
  {
    title: '升级与自动化',
    key: 'escalation',
    width: 168,
    render: (r: AlertRule) => twoLineCell(r.escalation, r.autoAction === '无' ? undefined : `自动：${r.autoAction}`)
  },
  {
    title: '启用',
    key: 'enabled',
    width: 56,
    render: (r: AlertRule) =>
      h(NSwitch, {
        size: 'small',
        value: r.enabled,
        onUpdateValue: (v: boolean) => setRuleEnabled(r, v)
      })
  }
];
const ruleFilters = [
  {
    key: 'type',
    label: '分类',
    options: ['维保', '质保', '借用', '盘点', '库存', '证照', '闲置', '折旧', '一致性', '流程'].map(v => ({
      label: v,
      value: v
    }))
  },
  { key: 'severity', label: '级别', options: ['提示', '警告', '紧急', '严重'].map(v => ({ label: v, value: v })) },
  {
    key: 'enabled',
    label: '状态',
    options: [
      { label: '启用', value: 'true' },
      { label: '停用', value: 'false' }
    ]
  }
];

function openRule(row?: AlertRule): void {
  ruleEditor.row = row ?? null;
  ruleEditor.show = true;
}
function setRuleEnabled(row: AlertRule, enabled: boolean): void {
  if (isBackendMode()) {
    message.warning(`预警规则接口未纳入 M1 契约。${BACKEND_BLOCKED_MSG}`);
    return;
  }
  row.enabled = enabled;
  logAudit({
    table: 'fe_asset_alert_rule',
    recordId: row.code,
    field: 'enabled',
    before: enabled ? '0' : '1',
    after: enabled ? '1' : '0'
  });
  message.success(`规则「${row.name}」已${enabled ? '启用' : '停用'}（已生成的预警记录不受影响）`);
}
function submitRule(payload: AlertRule): void {
  if (isBackendMode()) {
    message.warning(`预警规则接口未纳入 M1 契约。${BACKEND_BLOCKED_MSG}`);
    return;
  }
  if (db.alertRules.some(r => r.code === payload.code && r.id !== payload.id)) {
    message.warning(`规则编码 ${payload.code} 已存在，请更换`);
    return;
  }
  const idx = db.alertRules.findIndex(r => r.id === payload.id);
  if (idx >= 0) {
    const old = db.alertRules[idx];
    const before = `${old.name}｜${old.type}/${old.severity}｜${old.condition}｜${old.enabled ? '启用' : '停用'}`;
    Object.assign(old, payload);
    const after = `${payload.name}｜${payload.type}/${payload.severity}｜${payload.condition}｜${payload.enabled ? '启用' : '停用'}`;
    logAudit({ table: 'fe_asset_alert_rule', recordId: payload.code, field: 'rule', before, after });
    message.success(`规则「${payload.name}」已更新`);
  } else {
    db.alertRules.unshift(payload);
    logAudit({
      table: 'fe_asset_alert_rule',
      recordId: payload.code,
      field: 'record',
      before: '—',
      after: `新增规则：${payload.name}（${payload.type}/${payload.severity}，${payload.enabled ? '启用' : '停用'}）`
    });
    message.success(`规则「${payload.name}」已创建`);
  }
  ruleEditor.show = false;
}
function deleteRule(row: AlertRule): void {
  if (isBackendMode()) {
    message.warning(`预警规则接口未纳入 M1 契约。${BACKEND_BLOCKED_MSG}`);
    return;
  }
  dialog.warning({
    title: '删除预警规则',
    content: `确认删除规则「${row.name}（${row.code}）」？已生成的预警记录保留，删除后不可恢复。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = db.alertRules.findIndex(r => r.id === row.id);
      if (idx >= 0) db.alertRules.splice(idx, 1);
      logAudit({
        table: 'fe_asset_alert_rule',
        recordId: row.code,
        field: 'record',
        before: `规则：${row.name}`,
        after: '已删除'
      });
      message.success(`规则「${row.name}」已删除`);
    }
  });
}

/* ------------------------------ 权限矩阵（角色管理） ------------------------------ */

interface PermRow {
  role: string;
  ledger: string;
  master: string;
  bill: string;
  finance: string;
  ops: string;
  inventory: string;
  alert: string;
  audit: string;
  builtin: boolean;
}

const BUILTIN_PERMS: Omit<PermRow, 'builtin'>[] = [
  {
    role: '资产管理员',
    ledger: '读写（单据）',
    master: '读写',
    bill: '创建/生效/冲销',
    finance: '查看',
    ops: '查看',
    inventory: '组织/复核',
    alert: '处理',
    audit: '查看'
  },
  {
    role: '部门资产员',
    ledger: '本部门读',
    master: '读',
    bill: '创建/提交',
    finance: '—',
    ops: '报修',
    inventory: '执行盘点',
    alert: '查看',
    audit: '—'
  },
  {
    role: '部门负责人',
    ledger: '本部门读',
    master: '读',
    bill: '审批',
    finance: '—',
    ops: '查看',
    inventory: '查看',
    alert: '查看',
    audit: '—'
  },
  {
    role: '财务会计',
    ledger: '读（含价值）',
    master: '读',
    bill: '审批（价值类）',
    finance: '读写/结账',
    ops: '—',
    inventory: '盘盈盘亏审批',
    alert: '处理',
    audit: '查看'
  },
  {
    role: '设备工程师',
    ledger: '读',
    master: '读',
    bill: '—',
    finance: '—',
    ops: '处理/完工',
    inventory: '—',
    alert: '处理',
    audit: '—'
  },
  {
    role: '库管员',
    ledger: '读',
    master: '读',
    bill: '—',
    finance: '—',
    ops: '备件出入库',
    inventory: '备件盘点',
    alert: '处理',
    audit: '—'
  },
  {
    role: '审计 / 内控',
    ledger: '只读全量',
    master: '只读',
    bill: '只读',
    finance: '只读',
    ops: '只读',
    inventory: '只读 + 证据链',
    alert: '只读',
    audit: '读写导出'
  }
];
const permRows = reactive<PermRow[]>(BUILTIN_PERMS.map(r => ({ ...r, builtin: true })));
const permEditor = reactive({ show: false, row: null as PermRow | null, origin: '' });

const permColumns: DataTableColumns<PermRow> = [
  { title: '角色', key: 'role', width: 116 },
  { title: '台账', key: 'ledger', width: 108 },
  { title: '主数据', key: 'master', width: 82 },
  { title: '单据', key: 'bill', width: 126 },
  { title: '财务', key: 'finance', width: 106 },
  { title: '运维', key: 'ops', width: 100 },
  { title: '盘点', key: 'inventory', width: 118 },
  { title: '预警', key: 'alert', width: 78 },
  { title: '审计', key: 'audit', width: 88 },
  {
    title: '来源',
    key: 'builtin',
    width: 76,
    render: (r: PermRow) => tagCell(r.builtin ? '内置' : '自定义', r.builtin ? 'info' : 'success')
  },
  {
    title: '操作',
    key: 'opsCol',
    width: 100,
    render: (r: PermRow) =>
      h('div', { class: 'cell-ops' }, [
        h(
          NButton,
          { text: true, size: 'tiny', type: 'primary', onClick: () => openPerm(r) },
          { default: () => '编辑' }
        ),
        r.builtin
          ? null
          : h(
              NButton,
              { text: true, size: 'tiny', type: 'error', onClick: () => deletePerm(r) },
              { default: () => '删除' }
            )
      ])
  }
];

function openPerm(row?: PermRow): void {
  if (isBackendMode()) {
    message.warning('后台态角色权限以后台 RBAC 为准，请在演示数据模式下调整矩阵');
    return;
  }
  permEditor.row = row ?? null;
  permEditor.origin = row?.role ?? '';
  permEditor.show = true;
}
function permSummary(r: Omit<PermRow, 'builtin'>): string {
  return `台账=${r.ledger}｜单据=${r.bill}｜财务=${r.finance}｜运维=${r.ops}｜预警=${r.alert}`;
}
function submitPerm(payload: Omit<PermRow, 'builtin'> & { builtin?: boolean }): void {
  if (isBackendMode()) {
    message.warning('后台态角色权限以后台 RBAC 为准，请在演示数据模式下调整矩阵');
    return;
  }
  if (permEditor.origin) {
    const target = permRows.find(r => r.role === permEditor.origin);
    if (!target) return;
    if (payload.role !== target.role && permRows.some(r => r.role === payload.role)) {
      message.warning(`角色「${payload.role}」已存在`);
      return;
    }
    const before = permSummary(target);
    Object.assign(target, payload);
    logAudit({
      table: 'fe_asset_perm_role',
      recordId: payload.role,
      field: 'matrix',
      before,
      after: permSummary(payload)
    });
    message.success(`角色「${payload.role}」权限已保存`);
  } else {
    if (permRows.some(r => r.role === payload.role)) {
      message.warning(`角色「${payload.role}」已存在`);
      return;
    }
    permRows.push({ ...payload, builtin: false });
    logAudit({
      table: 'fe_asset_perm_role',
      recordId: payload.role,
      field: 'record',
      before: '—',
      after: `新增角色：${permSummary(payload)}`
    });
    message.success(`角色「${payload.role}」已创建`);
  }
  permEditor.show = false;
}
function deletePerm(row: PermRow): void {
  if (row.builtin) {
    message.warning('内置角色不可删除，可调整其权限');
    return;
  }
  dialog.warning({
    title: '删除自定义角色',
    content: `确认删除角色「${row.role}」？删除后该角色的模块权限配置不可恢复。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = permRows.findIndex(r => r.role === row.role);
      if (idx >= 0) permRows.splice(idx, 1);
      logAudit({
        table: 'fe_asset_perm_role',
        recordId: row.role,
        field: 'record',
        before: `角色：${row.role}`,
        after: '已删除'
      });
      message.success(`角色「${row.role}」已删除`);
    }
  });
}

/* ------------------------------ 操作审计 ------------------------------ */

const auditColumns: DataTableColumns<AuditLog> = [
  { title: '对象', key: 'recordId', width: 220, render: (r: AuditLog) => twoLineCell(r.recordId, r.table) },
  { title: '字段', key: 'field', width: 132 },
  { title: '变更前', key: 'before', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '变更后', key: 'after', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '操作人', key: 'operator', width: 96 },
  { title: '来源', key: 'source', width: 80, render: (r: AuditLog) => tagCell(r.source, 'info') },
  { title: '时间', key: 'time', width: 148 }
];
const auditFilters = [
  { key: 'source', label: '来源', options: ['页面', '接口', '任务', '导入'].map(v => ({ label: v, value: v })) }
];

/* ------------------------------ 页头主按钮（随页签切换） ------------------------------ */

const panelTitle = computed(
  () =>
    ({
      code: '编码规则编排',
      alert: '预警规则',
      perm: '权限矩阵',
      audit: '操作审计日志',
      open: '开放集成'
    })[activeTab.value] ?? '配置项'
);

const actionLabel = computed(
  () =>
    ({
      code: '保存编码规则',
      alert: '＋ 新建规则',
      perm: '＋ 新建角色'
    })[activeTab.value] ?? ''
);
const actionPerm = computed(() => (activeTab.value === 'code' ? ASSET_PERMS.codeRuleEdit.code : ''));
function onPrimary(): void {
  if (activeTab.value === 'code') saveCodeRule();
  else if (activeTab.value === 'alert') openRule();
  else if (activeTab.value === 'perm') openPerm();
}
</script>

<template>
  <AsPage
    title="规则配置"
    desc="编码规则编排、预警规则新建/编辑/停用、角色权限矩阵与操作审计集中配置；规则变更不影响历史数据，所有配置写操作留痕审计。"
  >
    <template #actions>
      <NButton
        v-if="actionLabel && (!actionPerm || hasAuth(actionPerm))"
        size="small"
        type="primary"
        @click="onPrimary"
      >
        {{ actionLabel }}
      </NButton>
    </template>

    <AsBackendPending :keys="['alertRules', 'auditLogs']" label="规则配置" />

    <NTabs v-model:value="activeTab" type="line" size="small" class="setting-tabs">
      <NTab name="code">编码规则</NTab>
      <NTab name="alert">
        <span class="tab-label">
          预警规则
          <em>{{ ruleCount }}</em>
        </span>
      </NTab>
      <NTab name="perm">
        <span class="tab-label">
          权限矩阵
          <em>{{ permRows.length }}</em>
        </span>
      </NTab>
      <NTab name="audit">
        <span class="tab-label">
          操作审计
          <em>{{ db.auditLogs.length }}</em>
        </span>
      </NTab>
      <NTab name="open">开放集成</NTab>
    </NTabs>

    <AsPanel :title="panelTitle">
      <OpenIntegrationPanel v-if="activeTab === 'open'" />

      <div v-else-if="activeTab === 'code'">
        <div class="seg-toolbar">
          <span class="seg-hint">按顺序拼接各段生成资产编码；已生成的编码永久不变，调整仅对之后新建的资产生效</span>
          <NSpace v-if="hasAuth(ASSET_PERMS.codeRuleEdit.code)" :size="8">
            <NButton size="tiny" @click="resetSegments">恢复默认</NButton>
            <NButton size="tiny" type="primary" @click="addSeg">＋ 添加段</NButton>
          </NSpace>
        </div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="segmentColumns"
          :data="segments"
          :row-key="(r: SegRow) => r.id"
          :pagination="false"
        />
        <div class="preview-row">
          <span class="preview-label">下一个编码预览（不占号）</span>
          <strong class="preview-code">{{ preview }}</strong>
          <span class="preview-note">号段通过原子自增预占，保证并发不重号；编码生成后永久不可修改</span>
        </div>
      </div>

      <div v-else-if="activeTab === 'alert'">
        <AsTable
          :rows="db.alertRules"
          :columns="ruleColumns"
          :search-keys="['code', 'name', 'condition', 'targets', 'autoAction']"
          search-placeholder="搜索规则 / 条件 / 通知对象 / 动作"
          :filters="ruleFilters"
          :actions="['view', 'edit']"
          :action-labels="{ view: '编辑', edit: '删除' }"
          :page-size="10"
          :empty-text="isBackendMode() ? '后台模式暂未接入预警规则接口，切回演示数据可查看与编辑' : '暂无预警规则'"
          @view="openRule"
          @edit="deleteRule"
        />
      </div>

      <div v-else-if="activeTab === 'perm'">
        <div class="seg-toolbar">
          <span class="seg-hint">权限矩阵用于核对岗位职责与模块授权边界；演示配置，实际按钮级授权以后台 RBAC 为准</span>
        </div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="permColumns"
          :data="permRows"
          :row-key="(r: PermRow) => r.role"
          :pagination="false"
        />
      </div>

      <div v-else>
        <div class="seg-toolbar">
          <span class="seg-hint">
            审计日志只读留痕：记录规则新建/修改/启停/删除、编码规则保存与角色矩阵调整等配置变更，不可修改或删除
          </span>
        </div>
        <AsTable
          :rows="db.auditLogs"
          :columns="auditColumns"
          :search-keys="['recordId', 'table', 'field', 'operator']"
          search-placeholder="搜索对象 / 表 / 字段 / 操作人"
          :filters="auditFilters"
          :actions="[]"
          :page-size="10"
        />
      </div>
    </AsPanel>

    <AlertRuleModal v-model:show="ruleEditor.show" :rule="ruleEditor.row" @submit="submitRule" />
    <PermRoleModal v-model:show="permEditor.show" :role="permEditor.row" @submit="submitPerm" />
  </AsPage>
</template>

<style scoped>
.tab-label {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.setting-tabs {
  margin-bottom: 12px;
}
.tab-label em {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  font-size: 11px;
  font-style: normal;
  font-weight: 500;
  line-height: 1;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 8px;
  font-variant-numeric: tabular-nums;
}
.seg-toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.seg-hint {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-3);
}
.preview-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: baseline;
  padding: 10px 12px;
  margin-top: 12px;
  background: var(--fill-2);
  border-radius: 6px;
}
.preview-label {
  font-size: 12px;
  color: var(--text-3);
}
.preview-code {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.preview-note {
  font-size: 12px;
  color: var(--text-3);
}
:deep(.seg-desc) {
  font-size: 12px;
  color: var(--text-3);
}
:deep(.seg-seq) {
  display: flex;
  gap: 8px;
  align-items: center;
}
:deep(.seg-unit) {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
:deep(.cell-ops) {
  display: flex;
  gap: 10px;
  align-items: center;
  white-space: nowrap;
}
</style>
