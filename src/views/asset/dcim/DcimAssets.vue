<script setup lang="ts">
// 资产台账：设备主档全字段列表 + 详情抽屉（含生命周期履历/状态流转）+ 维保合同，全部读写真实后端。
// 依赖：naive-ui、@/service/api/asset（DCIM 端点）、use-dcim-data、DcimFormModal、AsKpi/AsPanel。
// 约束：写操作后仅重载 ledger 域；删除二次确认；状态流转追加生命周期履历。
import { computed, h, reactive, ref } from 'vue';
import {
  type DataTableColumns,
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NSelect,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  dcimDeviceCreate,
  dcimDeviceRemove,
  dcimDeviceTransition,
  dcimDeviceUpdate,
  dcimMaintCreate
} from '@/service/api/asset';
import type { DcimDeviceExtSaveDTO, DcimDeviceExtVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsKpi from '../components/AsKpi.vue';
import AsPanel from '../components/AsPanel.vue';
import { useDcimAssetsCharts } from './dcim-assets-charts';
import DcimFormModal from './DcimFormModal.vue';
import {
  CRITICALITY_OPTIONS,
  CRITICALITY_TONE,
  DEVICE_STATUS_OPTIONS,
  DEVICE_STATUS_TONE,
  type FormField,
  today
} from './dcim-model';
import { blockDcimDemoWrite, dcimState, loadLedger, rackName } from './use-dcim-data';

defineOptions({ name: 'DcimAssets' });

const { lifecycleOption, statusOption, categoryOption, rackOption } = useDcimAssetsCharts();

const message = useMessage();
const dialog = useDialog();

const filters = reactive({ keyword: '', status: '', criticality: '' });

const rows = computed(() => {
  const kw = filters.keyword.trim().toLowerCase();
  return dcimState.devices.filter(d => {
    if (filters.status && d.status !== filters.status) return false;
    if (filters.criticality && d.criticality !== filters.criticality) return false;
    if (!kw) return true;
    return [d.name, d.code, d.serialNo, d.mgmtIp, d.bmcIp, d.brand, d.model, d.businessSystem, d.owner]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(kw));
  });
});

const stats = computed(() => ({
  total: dcimState.devices.length,
  inUse: dcimState.devices.filter(d => d.status === '在用').length,
  pending: dcimState.devices.filter(d => d.status === '待上架' || d.status === '闲置').length,
  critical: dcimState.devices.filter(d => d.criticality === 'A').length
}));

function tag(text: string | undefined, tone: any, fallback = 'default'): ReturnType<typeof h> {
  return h(NTag, { size: 'small', bordered: false, type: tone || fallback }, { default: () => text || '—' });
}

const columns: DataTableColumns<DcimDeviceExtVO> = [
  {
    title: '设备',
    key: 'name',
    width: 210,
    fixed: 'left',
    render: (r: DcimDeviceExtVO) =>
      h('div', { class: 'cell-main' }, [
        h('div', { class: 'cell-title' }, r.name || '未命名设备'),
        h('div', { class: 'cell-sub' }, `${r.code || '—'} · ${r.brand || ''} ${r.model || ''}`.trim())
      ])
  },
  { title: '品类', key: 'category', width: 100, render: (r: DcimDeviceExtVO) => r.category || '—' },
  {
    title: '序列号',
    key: 'serialNo',
    width: 150,
    ellipsis: { tooltip: true },
    render: (r: DcimDeviceExtVO) => r.serialNo || '—'
  },
  { title: '管理 IP', key: 'mgmtIp', width: 130, render: (r: DcimDeviceExtVO) => r.mgmtIp || '—' },
  { title: '带外 IP', key: 'bmcIp', width: 130, render: (r: DcimDeviceExtVO) => r.bmcIp || '—' },
  {
    title: '位置',
    key: 'rackId',
    width: 160,
    render: (r: DcimDeviceExtVO) =>
      r.rackId
        ? `${rackName(r.rackId)}${r.uStart ? ` / U${r.uStart}${r.uCount ? `-U${r.uStart + r.uCount - 1}` : ''}` : ''}`
        : r.location || '—'
  },
  {
    title: '业务系统',
    key: 'businessSystem',
    width: 130,
    ellipsis: { tooltip: true },
    render: (r: DcimDeviceExtVO) => r.businessSystem || '—'
  },
  { title: '责任人', key: 'owner', width: 90, render: (r: DcimDeviceExtVO) => r.owner || '—' },
  {
    title: '级别',
    key: 'criticality',
    width: 70,
    render: (r: DcimDeviceExtVO) => (r.criticality ? tag(r.criticality, CRITICALITY_TONE[r.criticality]) : '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: DcimDeviceExtVO) => tag(r.status || '—', DEVICE_STATUS_TONE[r.status || ''])
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: (r: DcimDeviceExtVO) =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openDetail(r) },
              { default: () => '详情' }
            ),
            h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(r) }, { default: () => '编辑' }),
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => confirmRemove(r) },
              { default: () => '删除' }
            )
          ]
        }
      )
  }
];

// ---------- 新建 / 编辑 ----------
const editor = reactive<{ show: boolean; mode: 'add' | 'edit'; saving: boolean; id: string }>({
  show: false,
  mode: 'add',
  saving: false,
  id: ''
});
const formModel = ref<Record<string, any>>({});
const detail = ref<DcimDeviceExtVO | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

function rackOptions(): { label: string; value: string }[] {
  return dcimState.racks.map(r => ({ label: `${r.rackCode} · ${r.rackName}`, value: r.id }));
}

const fields = computed<FormField[]>(() => [
  { key: 'name', label: '设备名称', required: true },
  { key: 'code', label: '设备编码', required: true },
  { key: 'category', label: '品类', placeholder: '如：机架服务器 / 核心交换机 / 精密空调', required: true },
  { key: 'status', label: '使用状态', type: 'select', options: DEVICE_STATUS_OPTIONS, required: true },
  { key: 'brand', label: '品牌' },
  { key: 'model', label: '型号' },
  { key: 'serialNo', label: '序列号（SN）' },
  { key: 'criticality', label: '重要级别', type: 'select', options: CRITICALITY_OPTIONS },
  { key: 'mgmtIp', label: '业务管理 IP' },
  { key: 'bmcIp', label: '带外管理 IP（BMC/iDRAC/iLO）' },
  { key: 'businessSystem', label: '归属业务系统' },
  { key: 'department', label: '归属部门' },
  { key: 'owner', label: '责任人' },
  { key: 'rackId', label: '所在机柜', type: 'select', options: rackOptions(), placeholder: '未上架可留空' },
  { key: 'uStart', label: '起始 U 位', type: 'number', min: 1, max: 60 },
  { key: 'uCount', label: '占用 U 数', type: 'number', min: 1, max: 60 },
  { key: 'powerKw', label: '额定功耗（kW）', type: 'number', min: 0, step: 0.1 },
  { key: 'weightKg', label: '重量（kg）', type: 'number', min: 0, step: 0.5 },
  { key: 'location', label: '位置说明', placeholder: '如：A 区 3 排 02 柜' },
  { key: 'labelNo', label: '资产标签号' },
  { key: 'supplier', label: '供应商' },
  { key: 'contractNo', label: '采购/维保合同号' },
  { key: 'purchaseDate', label: '采购日期', type: 'date' },
  { key: 'warrantyEnd', label: '过保日期', type: 'date' }
]);

function openCreate(): void {
  editor.mode = 'add';
  editor.id = '';
  formModel.value = {
    name: '',
    code: '',
    category: '',
    status: '在用',
    criticality: 'B',
    rackId: null,
    uStart: null,
    uCount: null,
    powerKw: null,
    weightKg: null
  };
  editor.show = true;
}

const EDIT_TEXT_KEYS = [
  'name',
  'code',
  'category',
  'brand',
  'model',
  'serialNo',
  'criticality',
  'mgmtIp',
  'bmcIp',
  'businessSystem',
  'department',
  'owner',
  'location',
  'labelNo',
  'supplier',
  'contractNo',
  'purchaseDate',
  'warrantyEnd',
  'assetId',
  'maintContractId',
  'categoryCode'
] as const;
const EDIT_NUM_KEYS = ['uStart', 'uCount', 'powerKw', 'weightKg'] as const;

function openEdit(row: DcimDeviceExtVO): void {
  editor.mode = 'edit';
  editor.id = row.id || '';
  const form: Record<string, any> = { status: row.status || '在用', rackId: row.rackId || null };
  for (const key of EDIT_TEXT_KEYS) form[key] = row[key] || '';
  for (const key of EDIT_NUM_KEYS) form[key] = row[key] ?? null;
  formModel.value = form;
  editor.show = true;
}

function toPayload(source: Record<string, any>): DcimDeviceExtSaveDTO {
  const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
  const num = (v: unknown): number | undefined => (v === null || v === undefined || v === '' ? undefined : Number(v));
  return {
    assetId: source.assetId ? String(source.assetId) : undefined,
    code: text(source.code),
    name: text(source.name),
    category: text(source.category),
    categoryCode: source.categoryCode || undefined,
    brand: text(source.brand),
    model: text(source.model),
    serialNo: text(source.serialNo),
    mgmtIp: text(source.mgmtIp),
    bmcIp: text(source.bmcIp),
    businessSystem: text(source.businessSystem),
    department: text(source.department),
    status: text(source.status),
    owner: text(source.owner),
    location: text(source.location),
    rackId: source.rackId ? String(source.rackId) : undefined,
    uStart: num(source.uStart),
    uCount: num(source.uCount),
    powerKw: num(source.powerKw),
    weightKg: num(source.weightKg),
    warrantyEnd: source.warrantyEnd || undefined,
    contractNo: text(source.contractNo),
    supplier: text(source.supplier),
    purchaseDate: source.purchaseDate || undefined,
    labelNo: text(source.labelNo),
    criticality: text(source.criticality),
    maintContractId: source.maintContractId || undefined
  };
}

async function submitDevice(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  editor.saving = true;
  try {
    const dto = toPayload(payload);
    if (editor.mode === 'add') await dcimDeviceCreate(dto);
    else await dcimDeviceUpdate(editor.id, dto);
    message.success(editor.mode === 'add' ? '设备已创建' : '设备已保存');
    editor.show = false;
    await loadLedger();
    if (detail.value) detail.value = dcimState.devices.find(d => d.id === detail.value?.id) || null;
  } catch {
    // 请求层已原样提示后端错误，窗口保持打开便于修正
  } finally {
    editor.saving = false;
  }
}

function confirmRemove(row: DcimDeviceExtVO): void {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  dialog.warning({
    title: '删除设备',
    content: `确认删除「${row.name}」？删除后其台账不再出现在列表，生命周期履历保留。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await dcimDeviceRemove(row.id || '');
        message.success('设备已删除');
        if (detail.value?.id === row.id) detail.value = null;
        await loadLedger();
      } catch {
        // 请求层已提示
      }
    }
  });
}

// ---------- 详情抽屉 ----------
const detailLifecycle = computed(() => dcimState.lifecycle.filter(e => e.deviceId && e.deviceId === detail.value?.id));
const transition = reactive({ toStatus: '', reason: '' });
const transitionOptions = DEVICE_STATUS_OPTIONS;

function openDetail(row: DcimDeviceExtVO): void {
  detail.value = row;
  transition.toStatus = row.status === '在用' ? '维修' : '在用';
  transition.reason = '';
}

async function submitTransition(): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  if (!detail.value) return;
  if (!transition.toStatus) {
    message.warning('请选择目标状态');
    return;
  }
  try {
    await dcimDeviceTransition(detail.value.id || '', { toStatus: transition.toStatus, reason: transition.reason });
    message.success('状态已流转并记录履历');
    await loadLedger();
    detail.value = dcimState.devices.find(d => d.id === detail.value?.id) || null;
  } catch {
    // 请求层已提示
  }
}

function detailRows(row: DcimDeviceExtVO): { label: string; value: string }[] {
  return [
    { label: '设备编码', value: row.code || '—' },
    { label: '品类', value: row.category || '—' },
    { label: '品牌型号', value: `${row.brand || '—'} ${row.model || ''}`.trim() },
    { label: '序列号', value: row.serialNo || '—' },
    { label: '业务管理 IP', value: row.mgmtIp || '—' },
    { label: '带外管理 IP', value: row.bmcIp || '—' },
    { label: '所在机柜', value: rackName(row.rackId) },
    {
      label: 'U 位',
      value: row.uStart ? `U${row.uStart}${row.uCount ? ` - U${row.uStart + row.uCount - 1}` : ''}` : '—'
    },
    { label: '额定功耗 / 重量', value: `${row.powerKw ?? '—'} kW / ${row.weightKg ?? '—'} kg` },
    { label: '归属业务系统', value: row.businessSystem || '—' },
    { label: '归属部门', value: row.department || '—' },
    { label: '责任人', value: row.owner || '—' },
    { label: '供应商', value: row.supplier || '—' },
    { label: '采购 / 过保日期', value: `${row.purchaseDate || '—'} / ${row.warrantyEnd || '—'}` },
    { label: '资产标签号', value: row.labelNo || '—' }
  ];
}

// ---------- 维保合同 ----------
const contractEditor = reactive({ show: false, saving: false });
const contractFields: FormField[] = [
  { key: 'contractNo', label: '合同编号', required: true },
  { key: 'supplier', label: '维保供应商', required: true },
  { key: 'startDate', label: '开始日期', type: 'date' },
  { key: 'endDate', label: '结束日期', type: 'date', required: true },
  { key: 'amount', label: '合同金额（元）', type: 'number', min: 0 },
  { key: 'reminderDays', label: '提前提醒天数', type: 'number', min: 0, max: 365 },
  { key: 'deviceIds', label: '覆盖设备', span: 2, placeholder: '设备名称/ID，多个用逗号分隔' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: ['生效中', '已到期', '已终止'].map(v => ({ label: v, value: v }))
  }
];

async function submitContract(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  contractEditor.saving = true;
  try {
    await dcimMaintCreate({
      contractNo: payload.contractNo,
      supplier: payload.supplier,
      startDate: payload.startDate || undefined,
      endDate: payload.endDate || undefined,
      amount: payload.amount ?? undefined,
      reminderDays: payload.reminderDays ?? undefined,
      deviceIds: payload.deviceIds || undefined,
      status: payload.status || '生效中'
    });
    message.success('维保合同已登记');
    contractEditor.show = false;
    await loadLedger();
  } catch {
    // 请求层已提示
  } finally {
    contractEditor.saving = false;
  }
}

const contractColumns: DataTableColumns<any> = [
  { title: '合同编号', key: 'contractNo', width: 160 },
  { title: '供应商', key: 'supplier', width: 160 },
  { title: '开始', key: 'startDate', width: 110 },
  { title: '结束', key: 'endDate', width: 110 },
  {
    title: '到期状态',
    key: 'dueState',
    width: 100,
    render: (r: any) => {
      const expired = r.endDate && r.endDate < today();
      return h(
        NTag,
        { size: 'small', bordered: false, type: expired ? 'error' : 'success' },
        { default: () => (expired ? '已到期' : '有效') }
      );
    }
  },
  { title: '金额（元）', key: 'amount', width: 120, render: (r: any) => r.amount ?? '—' },
  {
    title: '覆盖设备',
    key: 'deviceIds',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (r: any) => r.deviceIds || '—'
  }
];
</script>

<template>
  <div class="dcim-domain">
    <div class="kpi-row">
      <AsKpi label="设备总数" :value="stats.total" icon="mdi:server-outline" tone="primary" sub="全部 DCIM 在册设备" />
      <AsKpi label="在用" :value="stats.inUse" icon="mdi:check-circle-outline" tone="success" sub="状态为「在用」" />
      <AsKpi
        label="待上架 / 闲置"
        :value="stats.pending"
        icon="mdi:package-variant-closed"
        tone="warning"
        sub="待分配或闲置设备"
      />
      <AsKpi
        label="A 级关键设备"
        :value="stats.critical"
        icon="mdi:star-circle-outline"
        tone="danger"
        sub="重要级别为 A"
      />
    </div>

    <div class="pro-grid">
      <AsPanel title="资产生命周期" extra="按流转留痕统计 · 非当前快照">
        <AsChart v-if="dcimState.lifecycle.length" :option="lifecycleOption" :height="220" />
        <NEmpty v-else size="small" description="暂无生命周期留痕" />
      </AsPanel>
      <AsPanel title="当前状态分布" extra="在册设备状态快照">
        <AsChart v-if="dcimState.devices.length" :option="statusOption" :height="220" />
        <NEmpty v-else size="small" description="暂无设备数据" />
      </AsPanel>
      <AsPanel title="设备品类分布" extra="Top 8">
        <AsChart v-if="dcimState.devices.length" :option="categoryOption" :height="220" />
        <NEmpty v-else size="small" description="暂无设备数据" />
      </AsPanel>
      <AsPanel title="机柜设备分布" extra="按已上架设备统计 · Top 8">
        <AsChart v-if="dcimState.devices.some(d => d.rackId)" :option="rackOption" :height="220" />
        <NEmpty v-else size="small" description="暂无上架设备" />
      </AsPanel>
    </div>

    <AsPanel title="设备台账" :extra="`共 ${rows.length} 台`">
      <template #extra>
        <div class="toolbar">
          <NInput
            v-model:value="filters.keyword"
            size="small"
            placeholder="搜索名称 / 编码 / SN / IP / 业务系统"
            clearable
            class="dcim-w-260"
          />
          <NSelect
            v-model:value="filters.status"
            size="small"
            :options="DEVICE_STATUS_OPTIONS"
            placeholder="使用状态"
            clearable
            class="dcim-w-120"
          />
          <NSelect
            v-model:value="filters.criticality"
            size="small"
            :options="CRITICALITY_OPTIONS"
            placeholder="重要级别"
            clearable
            class="dcim-w-110"
          />
          <NButton size="small" type="primary" @click="openCreate">＋ 新增设备</NButton>
        </div>
      </template>
      <NDataTable
        v-if="rows.length"
        :columns="columns"
        :data="rows"
        :row-key="(r: DcimDeviceExtVO) => r.id || ''"
        :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
        :scroll-x="1480"
        size="small"
        striped
      />
      <NEmpty v-else description="暂无设备，点击「新增设备」录入第一条台账">
        <template #extra>
          <NButton size="small" type="primary" @click="openCreate">新增设备</NButton>
        </template>
      </NEmpty>
    </AsPanel>

    <AsPanel title="维保合同" :extra="`共 ${dcimState.contracts.length} 份`" class="panel-gap">
      <template #extra>
        <NButton size="small" @click="contractEditor.show = true">＋ 登记合同</NButton>
      </template>
      <NDataTable
        v-if="dcimState.contracts.length"
        :columns="contractColumns"
        :data="dcimState.contracts"
        :row-key="(r: any) => r.id"
        :pagination="{ pageSize: 5 }"
        size="small"
      />
      <NEmpty v-else description="暂无维保合同" />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.name || '设备详情'" closable>
        <div class="detail-tags">
          <NTag size="small" :bordered="false" :type="DEVICE_STATUS_TONE[detail.status || ''] || 'default'">
            {{ detail.status || '—' }}
          </NTag>
          <NTag
            v-if="detail.criticality"
            size="small"
            :bordered="false"
            :type="CRITICALITY_TONE[detail.criticality] || 'default'"
          >
            {{ detail.criticality }} 级
          </NTag>
          <NTag v-if="detail.businessSystem" size="small" :bordered="false" type="info">
            {{ detail.businessSystem }}
          </NTag>
        </div>

        <section class="drawer-block">
          <h4>基础信息</h4>
          <div class="kv-grid">
            <div v-for="item in detailRows(detail)" :key="item.label" class="kv-row">
              <span>{{ item.label }}</span>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
        </section>

        <section class="drawer-block">
          <h4>状态流转</h4>
          <div class="transition-row">
            <NSelect v-model:value="transition.toStatus" size="small" :options="transitionOptions" class="dcim-w-120" />
            <NInput v-model:value="transition.reason" size="small" placeholder="流转原因（写入履历）" />
            <NButton size="small" type="primary" @click="submitTransition">确认流转</NButton>
          </div>
        </section>

        <section class="drawer-block">
          <h4>生命周期履历（{{ detailLifecycle.length }}）</h4>
          <div v-if="detailLifecycle.length" class="timeline">
            <div v-for="ev in detailLifecycle" :key="ev.id" class="timeline-item">
              <div class="timeline-time">{{ ev.time || '—' }}</div>
              <div class="timeline-text">
                <strong>{{ ev.fromStatus || '—' }} → {{ ev.toStatus || '—' }}</strong>
                <span v-if="ev.reason">· {{ ev.reason }}</span>
              </div>
            </div>
          </div>
          <NEmpty v-else size="small" description="暂无流转记录" />
        </section>
      </NDrawerContent>
    </NDrawer>

    <DcimFormModal
      v-model:show="editor.show"
      :title="editor.mode === 'add' ? '新增设备' : '编辑设备'"
      :fields="fields"
      :model="formModel"
      :saving="editor.saving"
      width="780px"
      @submit="submitDevice"
    />

    <DcimFormModal
      v-model:show="contractEditor.show"
      title="登记维保合同"
      :fields="contractFields"
      :model="{ status: '生效中', reminderDays: 30 }"
      :saving="contractEditor.saving"
      @submit="submitContract"
    />
  </div>
</template>

<style scoped>
.dcim-w-260 {
  width: 260px;
}
.dcim-w-120 {
  width: 120px;
}
.dcim-w-110 {
  width: 110px;
}
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.pro-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.panel-gap {
  margin-top: 0;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.drawer-block {
  margin-bottom: 18px;
}

.drawer-block h4 {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
}

.kv-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 6px 0;
  border-bottom: 1px solid var(--line-color);
}

.kv-row span {
  font-size: 11px;
  color: var(--text-3);
}

.kv-row strong {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.transition-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.timeline-item {
  padding: 8px 10px;
  background: var(--fill-1);
  border-left: 3px solid rgb(var(--primary-color));
  border-radius: 4px;
}

.timeline-time {
  font-size: 11px;
  color: var(--text-3);
}

.timeline-text {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-2);
}

:deep(.cell-title) {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

:deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--text-3);
}

@media (max-width: 1180px) {
  .kpi-row,
  .pro-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .kpi-row,
  .pro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
