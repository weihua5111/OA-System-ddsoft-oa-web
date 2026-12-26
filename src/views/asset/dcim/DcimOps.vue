<script setup lang="ts">
// 运维流程：变更单（提交审批）、值班排班、带外任务（执行登记），并直达维修工单 / 维保巡检。
// 依赖：@/service/api/asset（dcimChange* / dcimDuty* / dcimOob*）、use-dcim-data、DcimFormModal。
// 约束：审批状态由后端 changeSubmit 推进（审批中）；带外执行结果如实记录，网关未接入时按后端状态展示。
import { type VNode, computed, h, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  type DataTableColumns,
  NButton,
  NDataTable,
  NEmpty,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  dcimChangeCreate,
  dcimChangeRemove,
  dcimChangeSubmit,
  dcimChangeUpdate,
  dcimDutyCreate,
  dcimDutyRemove,
  dcimDutyUpdate,
  dcimOobCreate,
  dcimOobExecute
} from '@/service/api/asset';
import type { DcimChangeOrderVO, DcimDutyRosterVO, DcimOobTaskVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsPanel from '../components/AsPanel.vue';
import { useDcimOpsCharts } from './dcim-ops-charts';
import DcimFormModal from './DcimFormModal.vue';
import {
  CHANGE_STATUS_TONE,
  CHANGE_TYPE_OPTIONS,
  type FormField,
  RISK_OPTIONS,
  RISK_TONE,
  SHIFT_OPTIONS,
  nowDateTime
} from './dcim-model';
import { blockDcimDemoWrite, dcimState, deviceName, reloadScope } from './use-dcim-data';

defineOptions({ name: 'DcimOps' });

const { changeStatusOption, closureOption, dutyOption } = useDcimOpsCharts();

const message = useMessage();
const dialog = useDialog();
const router = useRouter();
const opsTab = ref<'change' | 'duty' | 'oob'>('change');

const deviceOptions = computed(() =>
  dcimState.devices.map(d => ({ label: `${d.name || '设备'}（${d.code || d.id}）`, value: d.id || '' }))
);

function tag(text: string | undefined, tone: any): ReturnType<typeof h> {
  return h(NTag, { size: 'small', bordered: false, type: tone || 'default' }, { default: () => text || '—' });
}

// ---------- 通用编辑状态 ----------
type Kind = 'change' | 'duty' | 'oob';
const editor = reactive<{ show: boolean; kind: Kind; mode: 'add' | 'edit'; saving: boolean; id: string }>({
  show: false,
  kind: 'change',
  mode: 'add',
  saving: false,
  id: ''
});
const formModel = ref<Record<string, any>>({});

const TITLE: Record<Kind, string> = { change: '变更单', duty: '值班排班', oob: '带外任务' };

const fields = computed<FormField[]>(() => {
  if (editor.kind === 'change') {
    return [
      { key: 'changeNo', label: '变更编号', required: true, placeholder: '如：CHG-20261220-001' },
      { key: 'type', label: '变更类型', type: 'select', required: true, options: CHANGE_TYPE_OPTIONS },
      { key: 'deviceId', label: '涉及设备', type: 'select', options: deviceOptions.value },
      { key: 'planTime', label: '计划时间', type: 'datetime' },
      { key: 'riskLevel', label: '风险等级', type: 'select', options: RISK_OPTIONS },
      { key: 'approver', label: '审批人' }
    ];
  }
  if (editor.kind === 'duty') {
    return [
      { key: 'dutyDate', label: '值班日期', type: 'date', required: true },
      { key: 'shift', label: '班次', type: 'select', required: true, options: SHIFT_OPTIONS },
      { key: 'operator', label: '值班人', required: true },
      { key: 'backupOperator', label: '备班人' }
    ];
  }
  return [
    { key: 'taskNo', label: '任务编号', required: true, placeholder: '如：OOB-20261220-001' },
    { key: 'deviceId', label: '目标设备', type: 'select', options: deviceOptions.value },
    { key: 'operator', label: '操作人' },
    {
      key: 'command',
      label: '带外命令',
      type: 'textarea',
      required: true,
      span: 2,
      placeholder: '如：ipmitool chassis power cycle'
    }
  ];
});

const EDIT_BUILDERS: Record<Kind, (row?: any) => Record<string, any>> = {
  change: row => ({
    changeNo: row?.changeNo || '',
    type: row?.type || '配置变更',
    deviceId: row?.deviceId || null,
    planTime: row?.planTime || nowDateTime(),
    riskLevel: row?.riskLevel || '中',
    approver: row?.approver || ''
  }),
  duty: row => ({
    dutyDate: row?.date || '',
    shift: row?.shift || '白班',
    operator: row?.operator || '',
    backupOperator: row?.backupOperator || ''
  }),
  oob: () => ({ taskNo: '', deviceId: null, operator: '', command: '' })
};

function openEditor(kind: Kind, mode: 'add' | 'edit', row?: any): void {
  editor.kind = kind;
  editor.mode = mode;
  editor.id = row?.id || '';
  formModel.value = EDIT_BUILDERS[kind](row);
  editor.show = true;
}

async function submit(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  editor.saving = true;
  try {
    if (editor.kind === 'change') {
      const dto = {
        changeNo: payload.changeNo,
        type: payload.type,
        deviceId: payload.deviceId || undefined,
        planTime: payload.planTime || undefined,
        riskLevel: payload.riskLevel || undefined,
        approver: payload.approver || undefined,
        status: editor.mode === 'add' ? '草稿' : undefined
      };
      if (editor.mode === 'add') await dcimChangeCreate(dto);
      else await dcimChangeUpdate(editor.id, dto);
    } else if (editor.kind === 'duty') {
      const dto = {
        dutyDate: payload.dutyDate || undefined,
        shift: payload.shift,
        operator: payload.operator,
        backupOperator: payload.backupOperator || undefined
      };
      if (editor.mode === 'add') await dcimDutyCreate(dto);
      else await dcimDutyUpdate(editor.id, dto);
    } else {
      await dcimOobCreate({
        taskNo: payload.taskNo,
        deviceId: payload.deviceId || undefined,
        command: payload.command,
        operator: payload.operator || undefined,
        status: '待执行'
      });
    }
    message.success(`${TITLE[editor.kind]}已${editor.mode === 'add' ? '创建' : '保存'}`);
    editor.show = false;
    await reloadScope('ops');
  } catch {
    // 请求层已原样提示
  } finally {
    editor.saving = false;
  }
}

function confirmRemove(label: string, run: () => Promise<void>): void {
  dialog.warning({
    title: `删除${label}`,
    content: `确认删除该${label}？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await run();
        message.success(`${label}已删除`);
        await reloadScope('ops');
      } catch {
        // 请求层已提示
      }
    }
  });
}

async function submitChange(row: DcimChangeOrderVO): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  try {
    await dcimChangeSubmit(row.id || '', { bpmnInstanceId: '' });
    message.success('变更单已提交，状态进入「审批中」');
    await reloadScope('ops');
  } catch {
    // 请求层已提示
  }
}

// ---------- 带外执行 ----------
const execEditor = reactive<{ show: boolean; saving: boolean; id: string }>({ show: false, saving: false, id: '' });
const execFields: FormField[] = [
  {
    key: 'execResult',
    label: '执行结果',
    type: 'textarea',
    required: true,
    span: 2,
    placeholder: '记录网关返回或手工执行结果'
  }
];

async function submitExec(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  execEditor.saving = true;
  try {
    await dcimOobExecute(execEditor.id, { execResult: payload.execResult });
    message.success('执行结果已记录');
    execEditor.show = false;
    await reloadScope('ops');
  } catch {
    // 请求层已提示
  } finally {
    execEditor.saving = false;
  }
}

// ---------- 表格 ----------
const changeColumns: DataTableColumns<DcimChangeOrderVO> = [
  { title: '变更编号', key: 'changeNo', width: 170 },
  { title: '类型', key: 'type', width: 100, render: (r: DcimChangeOrderVO) => r.type || '—' },
  {
    title: '涉及设备',
    key: 'deviceId',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: DcimChangeOrderVO) => deviceName(r.deviceId)
  },
  { title: '计划时间', key: 'planTime', width: 165, render: (r: DcimChangeOrderVO) => r.planTime || '—' },
  {
    title: '风险',
    key: 'riskLevel',
    width: 72,
    render: (r: DcimChangeOrderVO) => (r.riskLevel ? tag(r.riskLevel, RISK_TONE[r.riskLevel]) : '—')
  },
  { title: '审批人', key: 'approver', width: 90, render: (r: DcimChangeOrderVO) => r.approver || '—' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: DcimChangeOrderVO) => tag(r.status || '草稿', CHANGE_STATUS_TONE[r.status || '草稿'])
  },
  {
    title: '流程实例',
    key: 'bpmnInstanceId',
    width: 140,
    ellipsis: { tooltip: true },
    render: (r: DcimChangeOrderVO) => r.bpmnInstanceId || '—'
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (r: DcimChangeOrderVO) => {
      const buttons: VNode[] = [];
      if (!r.status || r.status === '草稿' || r.status === '已驳回') {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => submitChange(r) },
            { default: () => '提交审批' }
          )
        );
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, onClick: () => openEditor('change', 'edit', r) },
            { default: () => '编辑' }
          )
        );
      }
      buttons.push(
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'error',
            onClick: () => confirmRemove('变更单', () => dcimChangeRemove(r.id || ''))
          },
          { default: () => '删除' }
        )
      );
      return h(NSpace, { size: 4 }, { default: () => buttons });
    }
  }
];

const dutyColumns: DataTableColumns<DcimDutyRosterVO> = [
  { title: '日期', key: 'date', width: 120, render: (r: DcimDutyRosterVO) => r.date || '—' },
  { title: '班次', key: 'shift', width: 90, render: (r: DcimDutyRosterVO) => r.shift || '—' },
  { title: '值班人', key: 'operator', width: 120, render: (r: DcimDutyRosterVO) => r.operator || '—' },
  { title: '备班人', key: 'backupOperator', width: 120, render: (r: DcimDutyRosterVO) => r.backupOperator || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: (r: DcimDutyRosterVO) =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEditor('duty', 'edit', r) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'error',
                onClick: () => confirmRemove('排班', () => dcimDutyRemove(r.id || ''))
              },
              { default: () => '删除' }
            )
          ]
        }
      )
  }
];

const oobColumns: DataTableColumns<DcimOobTaskVO> = [
  { title: '任务编号', key: 'taskNo', width: 170 },
  {
    title: '目标设备',
    key: 'deviceId',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: DcimOobTaskVO) => deviceName(r.deviceId)
  },
  {
    title: '带外命令',
    key: 'command',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (r: DcimOobTaskVO) => r.command || '—'
  },
  { title: '操作人', key: 'operator', width: 90, render: (r: DcimOobTaskVO) => r.operator || '—' },
  { title: '状态', key: 'status', width: 110, render: (r: DcimOobTaskVO) => r.status || '待执行' },
  {
    title: '执行结果',
    key: 'execResult',
    width: 180,
    ellipsis: { tooltip: true },
    render: (r: DcimOobTaskVO) => r.execResult || '—'
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: (r: DcimOobTaskVO) =>
      h(
        NButton,
        {
          size: 'tiny',
          quaternary: true,
          type: 'primary',
          onClick: () => {
            execEditor.id = r.id || '';
            execEditor.show = true;
          }
        },
        { default: () => '记录执行' }
      )
  }
];

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <div class="dcim-domain">
    <div class="pro-grid">
      <AsPanel title="变更状态分布" extra="按变更单登记状态">
        <AsChart v-if="dcimState.changes.length" :option="changeStatusOption" :height="210" />
        <NEmpty v-else size="small" description="暂无变更单" />
      </AsPanel>
      <AsPanel title="工单闭环看板" extra="变更单 / 带外任务阶段对比">
        <AsChart v-if="dcimState.changes.length || dcimState.oobTasks.length" :option="closureOption" :height="210" />
        <NEmpty v-else size="small" description="暂无工单数据" />
      </AsPanel>
      <AsPanel title="值班覆盖" extra="按班次统计排班">
        <AsChart v-if="dcimState.dutyRosters.length" :option="dutyOption" :height="210" />
        <NEmpty v-else size="small" description="暂无值班排班" />
      </AsPanel>
    </div>

    <AsPanel title="运维流程" extra="变更 / 值班 / 带外在本页闭环；工单与巡检复用资产域已有模块">
      <template #extra>
        <NSpace :size="8">
          <NButton size="small" @click="go('/asset/work-order')">维修工单</NButton>
          <NButton size="small" @click="go('/asset/maintenance')">维保与巡检</NButton>
          <NButton size="small" type="primary" @click="openEditor(opsTab, 'add')">＋ 新增{{ TITLE[opsTab] }}</NButton>
        </NSpace>
      </template>

      <NTabs v-model:value="opsTab" type="line" size="small">
        <NTabPane name="change" :tab="`变更单（${dcimState.changes.length}）`">
          <NDataTable
            v-if="dcimState.changes.length"
            :columns="changeColumns"
            :data="dcimState.changes"
            :row-key="(r: DcimChangeOrderVO) => r.id || ''"
            :pagination="{ pageSize: 8 }"
            :scroll-x="1250"
            size="small"
            striped
          />
          <NEmpty v-else description="暂无变更单，点击右上角「新增变更单」创建">
            <template #extra>
              <NButton size="small" type="primary" @click="openEditor('change', 'add')">新增变更单</NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <NTabPane name="duty" :tab="`值班排班（${dcimState.dutyRosters.length}）`">
          <NDataTable
            v-if="dcimState.dutyRosters.length"
            :columns="dutyColumns"
            :data="dcimState.dutyRosters"
            :row-key="(r: DcimDutyRosterVO) => r.id || ''"
            :pagination="{ pageSize: 8 }"
            size="small"
            striped
          />
          <NEmpty v-else description="暂无排班记录">
            <template #extra>
              <NButton size="small" type="primary" @click="openEditor('duty', 'add')">新增排班</NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <NTabPane name="oob" :tab="`带外任务（${dcimState.oobTasks.length}）`">
          <NDataTable
            v-if="dcimState.oobTasks.length"
            :columns="oobColumns"
            :data="dcimState.oobTasks"
            :row-key="(r: DcimOobTaskVO) => r.id || ''"
            :pagination="{ pageSize: 8 }"
            :scroll-x="1050"
            size="small"
            striped
          />
          <NEmpty v-else description="暂无带外任务。网关接入前可先登记任务并如实记录执行结果">
            <template #extra>
              <NButton size="small" type="primary" @click="openEditor('oob', 'add')">新增带外任务</NButton>
            </template>
          </NEmpty>
        </NTabPane>
      </NTabs>
    </AsPanel>

    <DcimFormModal
      v-model:show="editor.show"
      :title="`${editor.mode === 'add' ? '新增' : '编辑'}${TITLE[editor.kind]}`"
      :fields="fields"
      :model="formModel"
      :saving="editor.saving"
      width="680px"
      @submit="submit"
    />

    <DcimFormModal
      v-model:show="execEditor.show"
      title="记录带外执行结果"
      :fields="execFields"
      :model="{ execResult: '' }"
      :saving="execEditor.saving"
      width="520px"
      @submit="submitExec"
    />
  </div>
</template>

<style scoped>
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pro-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1180px) {
  .pro-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .pro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
