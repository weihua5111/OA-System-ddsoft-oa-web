<script setup lang="ts">
// F0-3：员工自助（我的资产 / 我的申请 / 待我确认）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、demo/f0-map、demo/source、service/api/asset、cell。
// 被依赖：路由 /asset/self-service。
// 约束：只显示本人数据；领用/退还申请复用单据中心；确认属写操作需二次确认；越权由后端 403 拦截。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { confirmSelfTask, getMyAssets, getMyBills, getMyTasks } from '@/service/api/asset';
import type { BillSaveDTO } from '@/types/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import BillCreateModal from './components/BillCreateModal.vue';
import { moneyCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { assetStatusLabel, assetStatusTone, db, fmtMoney, kpi } from './demo';
import { mapSelfAssetVO, mapSelfTaskVO } from './demo/f0-map';
import { mapBillVO } from './demo/m2-map';
import { isBackendMode } from './demo/source';
import type { SelfTask } from './demo/f0-types';
import type { Asset, Bill } from './demo/types';

defineOptions({ name: 'AssetSelfService' });

const message = useMessage();
const dialog = useDialog();
const activeTab = ref('assets');
const applyShow = ref(false);

// 当前员工：演示态固定为 demo 中的资产使用人；后台态由接口按登录人过滤。
const CURRENT_USER = '吴磊';

const backendAssets = ref<Asset[]>([]);
const backendBills = ref<Bill[]>([]);
const backendTasks = ref<SelfTask[]>([]);

const myAssets = computed(() =>
  isBackendMode() ? backendAssets.value : db.assets.filter(a => a.owner === CURRENT_USER || a.user === CURRENT_USER)
);
const myBills = computed(() =>
  isBackendMode() ? backendBills.value : db.bills.filter(b => b.applicant === CURRENT_USER)
);
const myTasks = computed(() => (isBackendMode() ? backendTasks.value : db.selfTasks));
const pendingTasks = computed(() => myTasks.value.filter(t => t.status === '待确认'));

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [assets, bills, tasks] = await Promise.allSettled([getMyAssets(), getMyBills(), getMyTasks()]);
  backendAssets.value = assets.status === 'fulfilled' ? assets.value.map(mapSelfAssetVO) : [];
  backendBills.value = bills.status === 'fulfilled' ? bills.value.rows.map(mapBillVO) : [];
  backendTasks.value = tasks.status === 'fulfilled' ? tasks.value.map(mapSelfTaskVO) : [];
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

const assetColumns: DataTableColumns<Asset> = [
  {
    title: '资产',
    key: 'assetNo',
    width: 220,
    render: (r: Asset) => twoLineCell(r.name, r.assetNo)
  },
  { title: '分类', key: 'categoryPath', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '位置', key: 'locationPath', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '使用状态', key: 'useStatus', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Asset) => tagCell(assetStatusLabel[r.status], assetStatusTone[r.status])
  }
];

const approveTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  草稿: 'default',
  审批中: 'info',
  已通过: 'success',
  已驳回: 'error',
  已撤回: 'warning'
};
const effectTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  未生效: 'warning',
  已生效: 'success',
  部分生效: 'info',
  已作废: 'default'
};

const billColumns: DataTableColumns<Bill> = [
  { title: '单据号', key: 'billNo', width: 176, render: (r: Bill) => twoLineCell(r.title, r.billNo) },
  { title: '类型', key: 'type', width: 96 },
  { title: '申请时间', key: 'applyTime', width: 150 },
  {
    title: '审批状态',
    key: 'approveStatus',
    width: 96,
    render: (r: Bill) => tagCell(r.approveStatus, toneFrom(approveTone, r.approveStatus))
  },
  {
    title: '生效状态',
    key: 'effectStatus',
    width: 96,
    render: (r: Bill) => tagCell(r.effectStatus, toneFrom(effectTone, r.effectStatus))
  },
  { title: '金额', key: 'amount', width: 120, render: (r: Bill) => (r.amount ? moneyCell(fmtMoney(r.amount)) : '—') }
];

const taskStatusTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  待确认: 'warning',
  已同意: 'success',
  已驳回: 'error'
};

const taskColumns: DataTableColumns<SelfTask> = [
  {
    title: '任务',
    key: 'title',
    width: 220,
    render: (r: SelfTask) => twoLineCell(r.title, `${r.type} · ${r.assetNo}`)
  },
  { title: '资产', key: 'assetName', width: 180 },
  { title: '发起方', key: 'from', width: 140 },
  { title: '截止', key: 'deadline', width: 116 },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: SelfTask) => tagCell(r.status, toneFrom(taskStatusTone, r.status))
  }
];

function confirmTask(row: SelfTask, agree: boolean): void {
  const action = agree ? '同意' : '驳回';
  dialog.warning({
    title: `${action}确认任务`,
    content: `确认${action}「${row.title}」？${agree ? '同意后由后端在同一事务内生成单据并变更资产责任人。' : '驳回后该任务关闭，发起人将收到通知。'}`,
    positiveText: `确认${action}`,
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await confirmSelfTask(row.id, { result: agree ? 'AGREE' : 'REJECT' });
          row.status = agree ? '已同意' : '已驳回';
          message.success(`已${action}，后台已同步`);
        } catch {
          // 请求层已原样弹出后端错误（含 403 越权）
        }
        return;
      }
      row.status = agree ? '已同意' : '已驳回';
      message.success(`已${action}（演示数据仅存于当前会话）`);
    }
  });
}

function submitApply(payload: BillSaveDTO): void {
  // 复用单据中心弹框，仅把申请人锁定为当前员工；真正建单由单据中心接口处理。
  if (isBackendMode()) {
    message.info('后台态请在单据中心提交申请以走完整审批流');
    return;
  }
  db.bills.unshift({
    id: `BL${Date.now()}`,
    billNo: `BL-20261220-${String(db.bills.length + 1).padStart(5, '0')}`,
    type: payload.billType as Bill['type'],
    title: payload.title,
    applicant: CURRENT_USER,
    dept: payload.deptName ?? '研发部',
    applyTime: '2026-12-20 10:00',
    reason: payload.reason ?? '',
    approveStatus: '草稿',
    effectStatus: '未生效',
    assetCount: payload.items.length,
    items: payload.items.map(i => ({
      assetNo: i.assetNo ?? '',
      assetName: i.assetName ?? '',
      quantity: i.quantity ?? 1,
      itemStatus: '待执行' as const
    }))
  });
  applyShow.value = false;
  message.success('自助申请已提交（演示数据仅存于当前会话）');
}
</script>

<template>
  <AsPage
    title="员工自助"
    desc="仅显示本人名下资产与发起的申请；待确认任务同意后由后端在同一事务内生成单据并变更责任人。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="applyShow = true">＋ 领用 / 退还申请</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="我的资产"
        :value="myAssets.length"
        sub="含在用与借用"
        icon="mdi:desktop-tower-monitor"
        tone="primary"
      />
      <AsKpi
        label="我的申请"
        :value="myBills.length"
        sub="含草稿与审批中"
        icon="mdi:file-document-outline"
        tone="info"
      />
      <AsKpi
        label="待我确认"
        :value="pendingTasks.length"
        sub="超时将提醒"
        icon="mdi:checkbox-marked-circle-outline"
        tone="warning"
      />
      <AsKpi
        label="部门资产基数"
        :value="kpi.assetTotal.value"
        sub="自助端只见本人，越权 403"
        icon="mdi:account-group-outline"
        tone="default"
      />
    </div>

    <AsPanel title="自助数据">
      <template #extra>
        <NSpace :size="4">
          <NButton
            size="tiny"
            :type="activeTab === 'assets' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'assets'"
          >
            我的资产
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'bills' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'bills'"
          >
            我的申请
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'tasks' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'tasks'"
          >
            待我确认
          </NButton>
        </NSpace>
      </template>

      <AsTable
        v-if="activeTab === 'assets'"
        :rows="myAssets"
        :columns="assetColumns"
        :search-keys="['assetNo', 'name', 'locationPath']"
        search-placeholder="搜索资产 / 编号 / 位置"
        :actions="[]"
        :page-size="10"
      />
      <AsTable
        v-else-if="activeTab === 'bills'"
        :rows="myBills"
        :columns="billColumns"
        :search-keys="['billNo', 'title', 'type']"
        search-placeholder="搜索单据 / 标题"
        :actions="[]"
        :page-size="10"
      />
      <AsTable
        v-else
        :rows="myTasks"
        :columns="taskColumns"
        :search-keys="['title', 'assetName', 'assetNo', 'from']"
        search-placeholder="搜索任务 / 资产"
        :filters="[
          {
            key: 'status',
            label: '状态',
            options: ['待确认', '已同意', '已驳回'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="myTasks.some(t => t.status === '待确认') ? ['view', 'edit'] : []"
        :action-labels="{ view: '同意', edit: '驳回' }"
        :page-size="10"
        @view="(r: SelfTask) => confirmTask(r, true)"
        @edit="(r: SelfTask) => confirmTask(r, false)"
      />
    </AsPanel>

    <BillCreateModal v-model:show="applyShow" @save="submitApply" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
</style>
