<script setup lang="ts">
// F0-5：计量 / 特种设备 / 安全附件专项台账（三类台账 + 检定记录 + 证书上传 + 到期提醒）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、demo/f0-map、demo/source、service/api/asset、cell。
// 被依赖：路由 /asset/compliance。
// 约束：法定合规台账与资产台账关联但不混在备注；到期前 30 天预警；证书上传与检定记录可追溯。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { getCompliancePage, getDueAlerts, getVerifyLogs, uploadCertificate } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { DueAlertVO } from '@/types/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import ComplianceModal from './components/ComplianceModal.vue';
import { tagCell, toneFrom, twoLineCell } from './components/cell';
import { db } from './demo';
import { mapComplianceVO, mapVerifyLogVO } from './demo/f0-map';
import { isBackendMode } from './demo/source';
import type { ComplianceDevice, VerifyLog } from './demo/f0-types';
import { ASSET_F0_PERMS } from './perms';

defineOptions({ name: 'AssetCompliance' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('ledger');
const modalShow = ref(false);
const modalMode = ref<'add' | 'edit'>('add');
const activeDevice = ref<ComplianceDevice | null>(null);
const certShow = ref(false);
const certModalStyle = { width: '480px' };
const certForm = reactive({ fileName: '', certNo: '' });
const logShow = ref(false);
const activeLogs = ref<VerifyLog[]>([]);

const backendDevices = ref<ComplianceDevice[]>([]);
const backendAlerts = ref<DueAlertVO[]>([]);
const deviceRows = computed(() => (isBackendMode() ? backendDevices.value : db.complianceDevices));

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [devices, alerts] = await Promise.allSettled([
    getCompliancePage({ pageNum: 1, pageSize: 200 }),
    getDueAlerts()
  ]);
  backendDevices.value = devices.status === 'fulfilled' ? devices.value.rows.map(mapComplianceVO) : [];
  backendAlerts.value = alerts.status === 'fulfilled' ? alerts.value : [];
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

const dueAlerts = computed(() => {
  if (isBackendMode()) return backendAlerts.value;
  return db.complianceDevices
    .filter(d => d.status !== '有效')
    .map(d => ({ id: d.id, deviceName: d.deviceName, type: d.type, nextDue: d.nextDue, level: d.status, daysLeft: 0 }));
});

const typeTone: Record<string, 'default' | 'info' | 'warning'> = {
  计量器具: 'info',
  特种设备: 'warning',
  安全附件: 'default'
};
const statusTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  有效: 'success',
  临期: 'warning',
  已过期: 'error'
};

const deviceColumns: DataTableColumns<ComplianceDevice> = [
  {
    title: '设备',
    key: 'deviceNo',
    width: 200,
    render: (r: ComplianceDevice) => twoLineCell(r.deviceName, r.deviceNo)
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (r: ComplianceDevice) => tagCell(r.type, toneFrom(typeTone, r.type))
  },
  { title: '型号 / 出厂号', key: 'model', width: 160, render: (r: ComplianceDevice) => `${r.model} / ${r.serialNo}` },
  { title: '位置', key: 'location', width: 120 },
  { title: '责任部门', key: 'owner', width: 110 },
  { title: '周期(月)', key: 'verifyCycleMonths', width: 88, render: (r: ComplianceDevice) => r.verifyCycleMonths },
  { title: '上次检定', key: 'lastVerify', width: 116 },
  { title: '下次到期', key: 'nextDue', width: 116 },
  { title: '证书编号', key: 'certNo', width: 140, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: ComplianceDevice) => tagCell(r.status, toneFrom(statusTone, r.status))
  }
];

const verifyColumns: DataTableColumns<VerifyLog> = [
  { title: '检定日期', key: 'verifyDate', width: 116 },
  {
    title: '结论',
    key: 'result',
    width: 88,
    render: (r: VerifyLog) => tagCell(r.result, r.result === '合格' ? 'success' : 'error')
  },
  { title: '证书编号', key: 'certNo', width: 160 },
  { title: '检定机构', key: 'agency', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '检定人', key: 'operator', width: 96 }
];

const alertColumns: DataTableColumns<any> = [
  { title: '设备', key: 'deviceName', width: 200 },
  { title: '类型', key: 'type', width: 100 },
  { title: '到期日', key: 'nextDue', width: 116 },
  { title: '剩余天数', key: 'daysLeft', width: 100, render: (r: any) => (r.daysLeft ? `${r.daysLeft} 天` : '—') },
  {
    title: '级别',
    key: 'level',
    width: 100,
    render: (r: any) => tagCell(r.level, toneFrom(statusTone, r.level))
  }
];

function openAdd(): void {
  modalMode.value = 'add';
  activeDevice.value = null;
  modalShow.value = true;
}

function openEdit(row: ComplianceDevice): void {
  modalMode.value = 'edit';
  activeDevice.value = row;
  modalShow.value = true;
}

async function openVerify(row: ComplianceDevice): Promise<void> {
  activeDevice.value = row;
  if (isBackendMode()) {
    try {
      activeLogs.value = (await getVerifyLogs(row.id)).map(mapVerifyLogVO);
    } catch {
      activeLogs.value = [];
    }
  } else {
    activeLogs.value = db.verifyLogs.filter(l => l.deviceId === row.id);
  }
  logShow.value = true;
}

function openCert(row: ComplianceDevice): void {
  activeDevice.value = row;
  certForm.fileName = '';
  certForm.certNo = row.certNo;
  certShow.value = true;
}

async function upload(): Promise<void> {
  if (!certForm.fileName.trim() || !certForm.certNo.trim()) {
    message.warning('请填写证书文件名与证书编号');
    return;
  }
  if (!activeDevice.value) return;
  dialog.warning({
    title: '上传检定证书',
    content: `确认上传证书「${certForm.fileName}」并关联到 ${activeDevice.value.deviceName}？上传后检定记录可追溯。`,
    positiveText: '确认上传',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await uploadCertificate(activeDevice.value!.id, { fileName: certForm.fileName, certNo: certForm.certNo });
          message.success('证书已上传（已同步后台）');
          certShow.value = false;
          await loadAll();
        } catch {
          // 请求层已原样弹出后端错误
        }
        return;
      }
      activeDevice.value!.certNo = certForm.certNo;
      db.verifyLogs.unshift({
        id: `VL${Date.now()}`,
        deviceId: activeDevice.value!.id,
        verifyDate: '2026-12-20',
        result: '合格',
        certNo: certForm.certNo,
        agency: activeDevice.value!.agency,
        operator: '王建国'
      });
      certShow.value = false;
      message.success('证书已上传（演示数据仅存于当前会话）');
    }
  });
}
</script>

<template>
  <AsPage
    title="专项合规台账"
    desc="计量器具 / 特种设备 / 安全附件三类法定台账；到期前 30 天预警；证书与检定记录可追溯，与资产台账关联但不混入备注。"
  >
    <template #actions>
      <NButton v-if="hasAuth(ASSET_F0_PERMS.complianceAdd.code)" size="small" type="primary" @click="openAdd">
        ＋ 登记台账
      </NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="台账总数"
        :value="deviceRows.length"
        sub="三类合规设备"
        icon="mdi:clipboard-file-outline"
        tone="primary"
      />
      <AsKpi
        label="临期"
        :value="deviceRows.filter(d => d.status === '临期').length"
        sub="30 天内到期"
        icon="mdi:clock-alert-outline"
        tone="warning"
      />
      <AsKpi
        label="已过期"
        :value="deviceRows.filter(d => d.status === '已过期').length"
        sub="需立即安排检定"
        icon="mdi:alert-octagon-outline"
        tone="danger"
      />
      <AsKpi
        label="到期提醒"
        :value="dueAlerts.length"
        sub="按检定周期自动计算"
        icon="mdi:bell-ring-outline"
        tone="info"
      />
    </div>

    <AsPanel title="专项台账数据">
      <template #extra>
        <NTabs v-model:value="activeTab" type="line" size="small">
          <NTab name="ledger">三类台账</NTab>
          <NTab name="alert">到期提醒</NTab>
        </NTabs>
      </template>

      <AsTable
        v-if="activeTab === 'ledger'"
        :rows="deviceRows"
        :columns="deviceColumns"
        :search-keys="['deviceNo', 'deviceName', 'certNo', 'agency']"
        search-placeholder="搜索设备 / 编号 / 证书"
        :filters="[
          {
            key: 'type',
            label: '类型',
            options: ['计量器具', '特种设备', '安全附件'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'status',
            label: '状态',
            options: ['有效', '临期', '已过期'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="hasAuth(ASSET_F0_PERMS.complianceEdit.code) ? ['view', 'edit'] : ['view']"
        :action-labels="{ view: '检定记录', edit: '编辑' }"
        :page-size="10"
        @view="openVerify"
        @edit="openEdit"
      >
        <template #toolbar>
          <NButton v-if="hasAuth(ASSET_F0_PERMS.complianceAdd.code)" size="small" @click="openAdd">＋ 登记</NButton>
        </template>
      </AsTable>
      <AsTable
        v-else
        :rows="dueAlerts"
        :columns="alertColumns"
        :search-keys="['deviceName', 'type']"
        search-placeholder="搜索设备 / 类型"
        :actions="[]"
        :page-size="10"
      />
    </AsPanel>

    <ComplianceModal v-model:show="modalShow" :mode="modalMode" :record="activeDevice" />

    <NDrawer v-model:show="logShow" :width="640" placement="right">
      <NDrawerContent :title="`检定记录 · ${activeDevice?.deviceName ?? ''}`" closable>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="verifyColumns"
          :data="activeLogs"
          :row-key="(row: any) => row.id"
        />
        <NEmpty v-if="!activeLogs.length" description="暂无检定记录" size="small" />
        <template #footer>
          <NButton
            v-if="hasAuth(ASSET_F0_PERMS.complianceVerify.code)"
            size="small"
            type="primary"
            @click="openCert(activeDevice!)"
          >
            上传证书
          </NButton>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="certShow" preset="card" title="上传检定证书" :style="certModalStyle" :mask-closable="false">
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="证书文件">
          <NInput v-model:value="certForm.fileName" placeholder="证书文件名（占位）" />
        </NFormItem>
        <NFormItem label="证书编号"><NInput v-model:value="certForm.certNo" /></NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="certShow = false">取消</NButton>
          <NButton v-if="hasAuth(ASSET_F0_PERMS.complianceVerify.code)" size="small" type="primary" @click="upload">
            上传
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
</style>
