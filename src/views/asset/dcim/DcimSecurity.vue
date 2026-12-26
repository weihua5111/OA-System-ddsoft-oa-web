<script setup lang="ts">
// 安全合规：数据权限范围、高危操作双人复核、访客预约与进出登记，全部读写真实后端 fe_dcim_*。
// 依赖：@/service/api/asset（dcimPermission* / dcimDual* / dcimVisitor*）、use-dcim-data、DcimFormModal。
// 约束：审批/复核/进出动作结果由后端登记；未接入门禁时不伪造刷卡记录。
import { type VNode, computed, h, reactive, ref } from 'vue';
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
  dcimDualCreate,
  dcimDualReview,
  dcimPermissionCreate,
  dcimPermissionRemove,
  dcimPermissionUpdate,
  dcimVisitorAccess,
  dcimVisitorApprove,
  dcimVisitorCreate
} from '@/service/api/asset';
import type { DcimDataPermissionVO, DcimDualControlVO, DcimVisitorBookingVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsPanel from '../components/AsPanel.vue';
import { useDcimSecurityCharts } from './dcim-security-charts';
import DcimFormModal from './DcimFormModal.vue';
import {
  ACCESS_TONE,
  APPROVAL_TONE,
  DUAL_STATUS_TONE,
  type FormField,
  RISK_OPTIONS,
  RISK_TONE,
  nowDateTime
} from './dcim-model';
import { blockDcimDemoWrite, dcimState, reloadScope } from './use-dcim-data';

defineOptions({ name: 'DcimSecurity' });

const { permissionOption, dualOption, visitorOption, approvalOption } = useDcimSecurityCharts();

const message = useMessage();
const dialog = useDialog();
const secTab = ref<'permission' | 'dual' | 'visitor'>('permission');

function tag(text: string | undefined, tone: any): ReturnType<typeof h> {
  return h(NTag, { size: 'small', bordered: false, type: tone || 'default' }, { default: () => text || '—' });
}

type Kind = 'permission' | 'dual' | 'visitor' | 'review' | 'approve' | 'access';
const TITLE: Record<Kind, string> = {
  permission: '数据权限',
  dual: '双人复核',
  visitor: '访客预约',
  review: '复核',
  approve: '审批',
  access: '进出登记'
};

const editor = reactive<{ show: boolean; kind: Kind; mode: 'add' | 'edit'; saving: boolean; id: string }>({
  show: false,
  kind: 'permission',
  mode: 'add',
  saving: false,
  id: ''
});
const formModel = ref<Record<string, any>>({});

const fields = computed<FormField[]>(() => {
  if (editor.kind === 'permission') {
    return [
      { key: 'role', label: '角色', required: true, placeholder: '如：机房运维工程师' },
      { key: 'scope', label: '数据范围', required: true, placeholder: '如：A 区机房 / 全部机房' },
      { key: 'allowedLocations', label: '允许访问位置', span: 2, placeholder: '位置编码或名称，多个用逗号分隔' },
      { key: 'allowedTenants', label: '允许租户', span: 2 }
    ];
  }
  if (editor.kind === 'dual') {
    return [
      { key: 'operation', label: '高危操作', required: true, placeholder: '如：下电 / 拔纤 / 删除机柜' },
      { key: 'riskLevel', label: '风险等级', type: 'select', options: RISK_OPTIONS },
      { key: 'operator', label: '操作人', required: true },
      { key: 'reviewer', label: '复核人', required: true }
    ];
  }
  if (editor.kind === 'visitor') {
    return [
      { key: 'visitorNo', label: '访客编号', placeholder: '如：V-20261220-001' },
      { key: 'name', label: '访客姓名', required: true },
      { key: 'company', label: '所属单位' },
      { key: 'escort', label: '陪同人', required: true },
      { key: 'visitTime', label: '来访时间', type: 'datetime' }
    ];
  }
  if (editor.kind === 'review') {
    return [
      {
        key: 'status',
        label: '复核结果',
        type: 'select',
        required: true,
        options: ['通过', '驳回'].map(v => ({ label: v, value: v }))
      },
      { key: 'reviewer', label: '复核人', required: true },
      { key: 'reviewRemark', label: '复核意见', type: 'textarea', span: 2 }
    ];
  }
  if (editor.kind === 'approve') {
    return [
      {
        key: 'approvalStatus',
        label: '审批结果',
        type: 'select',
        required: true,
        options: ['已批准', '已拒绝'].map(v => ({ label: v, value: v }))
      }
    ];
  }
  return [
    {
      key: 'accessStatus',
      label: '进出状态',
      type: 'select',
      required: true,
      options: ['已进入', '已离开'].map(v => ({ label: v, value: v }))
    }
  ];
});

function openEditor(kind: Kind, mode: 'add' | 'edit', row?: any): void {
  editor.kind = kind;
  editor.mode = mode;
  editor.id = row?.id || '';
  if (kind === 'permission') {
    formModel.value = {
      role: row?.role || '',
      scope: row?.scope || '',
      allowedLocations: row?.allowedLocations || '',
      allowedTenants: row?.allowedTenants || ''
    };
  } else if (kind === 'dual') {
    formModel.value = { operation: '', riskLevel: '中', operator: '', reviewer: '' };
  } else if (kind === 'visitor') {
    formModel.value = { visitorNo: '', name: '', company: '', escort: '', visitTime: nowDateTime() };
  } else if (kind === 'review') {
    formModel.value = { status: '通过', reviewer: row?.reviewer || '', reviewRemark: '' };
  } else if (kind === 'approve') {
    formModel.value = { approvalStatus: '已批准' };
  } else {
    formModel.value = { accessStatus: '已进入' };
  }
  editor.show = true;
}

async function submit(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  editor.saving = true;
  try {
    if (editor.kind === 'permission') {
      const dto = {
        role: payload.role,
        scope: payload.scope,
        allowedLocations: payload.allowedLocations || undefined,
        allowedTenants: payload.allowedTenants || undefined
      };
      if (editor.mode === 'add') await dcimPermissionCreate(dto);
      else await dcimPermissionUpdate(editor.id, dto);
    } else if (editor.kind === 'dual') {
      await dcimDualCreate({ ...payload, status: '待复核' });
    } else if (editor.kind === 'visitor') {
      await dcimVisitorCreate({ ...payload, approvalStatus: '待审批', accessStatus: '未到访' });
    } else if (editor.kind === 'review') {
      await dcimDualReview(editor.id, payload);
    } else if (editor.kind === 'approve') {
      await dcimVisitorApprove(editor.id, payload);
    } else {
      await dcimVisitorAccess(editor.id, payload);
    }
    message.success(`${TITLE[editor.kind]}已保存`);
    editor.show = false;
    await reloadScope('security');
  } catch {
    // 请求层已原样提示
  } finally {
    editor.saving = false;
  }
}

function confirmRemovePermission(row: DcimDataPermissionVO): void {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  dialog.warning({
    title: '删除数据权限',
    content: `确认删除角色「${row.role}」的数据权限配置？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await dcimPermissionRemove(row.id || '');
        message.success('数据权限已删除');
        await reloadScope('security');
      } catch {
        // 请求层已提示
      }
    }
  });
}

const permissionColumns: DataTableColumns<DcimDataPermissionVO> = [
  { title: '角色', key: 'role', width: 180 },
  { title: '数据范围', key: 'scope', width: 180 },
  {
    title: '允许访问位置',
    key: 'allowedLocations',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (r: DcimDataPermissionVO) => r.allowedLocations || '—'
  },
  {
    title: '允许租户',
    key: 'allowedTenants',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: DcimDataPermissionVO) => r.allowedTenants || '—'
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: (r: DcimDataPermissionVO) =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEditor('permission', 'edit', r) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => confirmRemovePermission(r) },
              { default: () => '删除' }
            )
          ]
        }
      )
  }
];

const dualColumns: DataTableColumns<DcimDualControlVO> = [
  { title: '高危操作', key: 'operation', minWidth: 180 },
  { title: '操作人', key: 'operator', width: 100, render: (r: DcimDualControlVO) => r.operator || '—' },
  { title: '复核人', key: 'reviewer', width: 100, render: (r: DcimDualControlVO) => r.reviewer || '—' },
  {
    title: '风险',
    key: 'riskLevel',
    width: 72,
    render: (r: DcimDualControlVO) => (r.riskLevel ? tag(r.riskLevel, RISK_TONE[r.riskLevel]) : '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: DcimDualControlVO) => tag(r.status || '待复核', DUAL_STATUS_TONE[r.status || '待复核'])
  },
  {
    title: '复核意见',
    key: 'reviewRemark',
    width: 180,
    ellipsis: { tooltip: true },
    render: (r: DcimDualControlVO) => r.reviewRemark || '—'
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: (r: DcimDualControlVO) =>
      !r.status || r.status === '待复核'
        ? h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEditor('review', 'edit', r) },
            { default: () => '复核' }
          )
        : h('span', { class: 'done-text' }, '已复核')
  }
];

const visitorColumns: DataTableColumns<DcimVisitorBookingVO> = [
  { title: '访客编号', key: 'visitorNo', width: 150, render: (r: DcimVisitorBookingVO) => r.visitorNo || '—' },
  { title: '访客姓名', key: 'name', width: 100, render: (r: DcimVisitorBookingVO) => r.name || '—' },
  {
    title: '所属单位',
    key: 'company',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: DcimVisitorBookingVO) => r.company || '—'
  },
  { title: '来访时间', key: 'visitTime', width: 165, render: (r: DcimVisitorBookingVO) => r.visitTime || '—' },
  { title: '陪同人', key: 'escort', width: 90, render: (r: DcimVisitorBookingVO) => r.escort || '—' },
  {
    title: '审批',
    key: 'approvalStatus',
    width: 90,
    render: (r: DcimVisitorBookingVO) => tag(r.approvalStatus || '待审批', APPROVAL_TONE[r.approvalStatus || '待审批'])
  },
  {
    title: '进出',
    key: 'accessStatus',
    width: 90,
    render: (r: DcimVisitorBookingVO) => tag(r.accessStatus || '未到访', ACCESS_TONE[r.accessStatus || '未到访'])
  },
  {
    title: '操作',
    key: 'actions',
    width: 170,
    fixed: 'right',
    render: (r: DcimVisitorBookingVO) => {
      const buttons: VNode[] = [];
      if (!r.approvalStatus || r.approvalStatus === '待审批') {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEditor('approve', 'edit', r) },
            { default: () => '审批' }
          )
        );
      }
      if (r.approvalStatus === '已批准') {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, onClick: () => openEditor('access', 'edit', r) },
            { default: () => '进出登记' }
          )
        );
      }
      return buttons.length
        ? h(NSpace, { size: 4 }, { default: () => buttons })
        : h('span', { class: 'done-text' }, '—');
    }
  }
];
</script>

<template>
  <div class="dcim-domain">
    <div class="pro-grid">
      <AsPanel title="权限范围分布" extra="按角色统计授权项">
        <AsChart v-if="dcimState.permissions.length" :option="permissionOption" :height="210" />
        <NEmpty v-else size="small" description="暂无权限记录" />
      </AsPanel>
      <AsPanel title="双人复核结果" extra="高危操作复核状态">
        <AsChart v-if="dcimState.dualControls.length" :option="dualOption" :height="210" />
        <NEmpty v-else size="small" description="暂无复核记录" />
      </AsPanel>
      <AsPanel title="访客门禁状态" extra="按进出登记统计">
        <AsChart v-if="dcimState.visitors.length" :option="visitorOption" :height="210" />
        <NEmpty v-else size="small" description="暂无访客记录" />
      </AsPanel>
      <AsPanel title="访客审批状态" extra="待审批不并入已批准">
        <AsChart v-if="dcimState.visitors.length" :option="approvalOption" :height="210" />
        <NEmpty v-else size="small" description="暂无访客记录" />
      </AsPanel>
    </div>

    <AsPanel title="安全合规" extra="数据权限 / 双人复核 / 访客与门禁登记">
      <template #extra>
        <NButton size="small" type="primary" @click="openEditor(secTab, 'add')">＋ 新增{{ TITLE[secTab] }}</NButton>
      </template>

      <NTabs v-model:value="secTab" type="line" size="small">
        <NTabPane name="permission" :tab="`数据权限（${dcimState.permissions.length}）`">
          <NDataTable
            v-if="dcimState.permissions.length"
            :columns="permissionColumns"
            :data="dcimState.permissions"
            :row-key="(r: DcimDataPermissionVO, i?: number) => r.id || String(i)"
            :pagination="{ pageSize: 8 }"
            size="small"
            striped
          />
          <NEmpty v-else description="暂无数据权限配置">
            <template #extra>
              <NButton size="small" type="primary" @click="openEditor('permission', 'add')">新增数据权限</NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <NTabPane name="dual" :tab="`双人复核（${dcimState.dualControls.length}）`">
          <NDataTable
            v-if="dcimState.dualControls.length"
            :columns="dualColumns"
            :data="dcimState.dualControls"
            :row-key="(r: DcimDualControlVO, i?: number) => r.id || String(i)"
            :pagination="{ pageSize: 8 }"
            size="small"
            striped
          />
          <NEmpty v-else description="暂无待复核的高危操作">
            <template #extra>
              <NButton size="small" type="primary" @click="openEditor('dual', 'add')">登记复核</NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <NTabPane name="visitor" :tab="`访客预约（${dcimState.visitors.length}）`">
          <NDataTable
            v-if="dcimState.visitors.length"
            :columns="visitorColumns"
            :data="dcimState.visitors"
            :row-key="(r: DcimVisitorBookingVO, i?: number) => r.id || String(i)"
            :pagination="{ pageSize: 8 }"
            :scroll-x="1020"
            size="small"
            striped
          />
          <NEmpty v-else description="暂无访客预约">
            <template #extra>
              <NButton size="small" type="primary" @click="openEditor('visitor', 'add')">新增访客预约</NButton>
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
      width="640px"
      @submit="submit"
    />
  </div>
</template>

<style scoped>
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.done-text {
  font-size: 12px;
  color: var(--text-3);
}

.pro-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1180px) {
  .pro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
