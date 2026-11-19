<script setup lang="ts">
// 20261115-chenweihua：证照管理（TC-CORE-29）。直接 CRUD（NModal+HrForm，无单据流）：
// 到期预警列复用 contractAlertState（+30 天边界与合同同口径）+ 仅看预警筛选；
// 岗位必需证照缺证提示：missingCerts 比对 posts.requiredCertTypes 与员工持证类型，
// 横幅汇总在职员工缺口、编辑弹窗内按所选员工即时提示。
// 依赖：demo/store、demo/source、demo/logic、core/perms、共享组件。被依赖：/hr/core/certificate 路由。
// 约束：R31 写入口独立复核 hrCan(CERT_EDIT)，不信任按钮可见性；R29 授权收回即关闭残留编辑弹窗；
// 删除走 NPopconfirm 确认 + toast 撤销（不用 useDialog：本页须可在无 NDialogProvider 宿主下挂载）。
import { computed, h, ref, watch } from 'vue';
import type { HrCertificate } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { contractAlertState } from '../demo/logic';
import { HR_PERMS, hrCan } from './perms';

const canEdit = computed(() => hrCan(HR_PERMS.CERT_EDIT));
// R16/R27/R33：预警基准日取本地时钟（toISOString 是 UTC，负偏移时区下会跨日）。
const today = localTimestamp().slice(0, 10);

function empName(userId: string): string {
  return hdb.employees.find(e => e.id === userId)?.name ?? userId;
}
// 20261115-chenweihua：alert 为派生展示字段，不落库；expireDate 空（长期有效）经
// contractAlertState 自然落 normal，无需特判。
const certRows = computed(() => hdb.certificates.map(c => ({ ...c, alert: contractAlertState(c.expireDate, today) })));
const expiringCount = computed(() => certRows.value.filter(r => r.alert === 'expiring').length);
const expiredCount = computed(() => certRows.value.filter(r => r.alert === 'expired').length);
const alertOnly = ref(false);
const filtered = computed(() => certRows.value.filter(r => !alertOnly.value || r.alert !== 'normal'));

function missingCerts(userId: string): string[] {
  const emp = hdb.employees.find(e => e.id === userId);
  const post = hdb.posts.find(p => p.id === emp?.postId);
  const held = new Set(hdb.certificates.filter(c => c.userId === userId).map(c => c.type));
  return (post?.requiredCertTypes ?? []).filter(t => !held.has(t));
}
// 20261115-chenweihua：缺口只算在职员工（试用/正式）——离职/退休人员的持证缺口不构成用工风险。
const certGaps = computed(() =>
  hdb.employees
    .filter(e => e.empStatus === 'regular' || e.empStatus === 'probation')
    .map(e => ({
      id: e.id,
      name: e.name,
      postName: hdb.posts.find(p => p.id === e.postId)?.name ?? '',
      missing: missingCerts(e.id)
    }))
    .filter(g => g.missing.length)
);
const gapShow = ref(false);

const columns = [
  { key: 'userId', title: '员工', width: 100, render: (r: any) => empName(r.userId) },
  { key: 'type', title: '类型', width: 150 },
  { key: 'certNo', title: '证号', width: 130 },
  { key: 'issuer', title: '发证机关', width: 140 },
  {
    key: 'expireDate',
    title: '有效期',
    width: 200,
    render: (r: any) => `${r.issueDate || '—'} ~ ${r.expireDate || '长期'}`
  },
  {
    key: 'alert',
    title: '预警',
    width: 100,
    // normal 映射 active（生效中），与合同页 displayStatus 同口径，避免裸渲英文 normal。
    render: (r: any) => h(HrStatusTag, { status: r.alert === 'normal' ? 'active' : r.alert })
  }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const userOptions = computed(() => hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id })));
const sections = computed<HrSection[]>(() => [
  {
    title: '证照信息',
    fields: [
      { key: 'userId', label: '员工', type: 'select', required: true, options: userOptions.value },
      { key: 'type', label: '证照类型', type: 'text', required: true },
      { key: 'certNo', label: '证号', type: 'text' },
      { key: 'issuer', label: '发证机关', type: 'text' },
      { key: 'issueDate', label: '发证日期', type: 'date' },
      { key: 'expireDate', label: '到期日期', type: 'date' },
      { key: 'attachments', label: '附件', type: 'attachment' }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（与合同续订弹窗兜底同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无证照编辑权限');
    return;
  }
  editingId.value = null;
  editing.value = { userId: null, type: '', certNo: '', issuer: '', issueDate: '', expireDate: '', attachments: [] };
}
function openEdit(row: HrCertificate) {
  if (!canEdit.value) {
    pushToast('error', '无证照编辑权限');
    return;
  }
  // 列表行是 certRows 派生副本，按 id 重解析真源再取工作副本，避免写回旧快照（R39 同口径）。
  const src = hdb.certificates.find(c => c.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = { ...src, attachments: src.attachments.map(a => ({ ...a })) };
}
function certSnapshot(c: Record<string, any>): string {
  return `${c.userId}/${c.type}/${c.certNo}/${c.issuer}/${c.issueDate}~${c.expireDate || '长期'}`;
}
async function saveCert() {
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无证照编辑权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const type = String(model.type).trim();
  if (!type) {
    pushToast('error', '证照类型必填');
    return;
  }
  if (model.issueDate && model.expireDate && model.expireDate <= model.issueDate) {
    pushToast('error', '到期日期须晚于发证日期');
    return;
  }
  // 20261115-chenweihua：R49——payload 显式收敛为 HrCertificate：userId 等键由表单模型保证，
  // 类型上不再依赖索引签名隐式放行（窄字面量推断会丢 userId）。
  const payload = { ...model, type, id: editingId.value ?? nextId('CT') } as HrCertificate;
  if (editingId.value) {
    const old = hdb.certificates.find(c => c.id === editingId.value);
    if (!old) return;
    const before = certSnapshot(old);
    if (await backendWrite(hdb.certificates, 'update', payload)) {
      editing.value = null;
      return;
    }
    Object.assign(old, payload);
    logChange({
      entity: 'certificate',
      entityId: old.id,
      entityName: `${empName(old.userId)}-${old.type}`,
      field: '证照信息',
      before,
      after: certSnapshot(old)
    });
    pushToast('success', '证照已更新');
  } else {
    if (await backendWrite(hdb.certificates, 'create', payload)) {
      editing.value = null;
      return;
    }
    hdb.certificates.push(payload);
    logChange({
      entity: 'certificate',
      entityId: payload.id,
      entityName: `${empName(payload.userId)}-${payload.type}`,
      field: '新增',
      before: '',
      after: certSnapshot(payload)
    });
    pushToast('success', '证照已新增');
  }
  editing.value = null;
}
async function removeCert(row: HrCertificate) {
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无证照编辑权限');
    return;
  }
  if (await backendWrite(hdb.certificates, 'remove', { ids: [row.id] })) return;
  const idx = hdb.certificates.findIndex(c => c.id === row.id);
  if (idx < 0) return;
  const [removed] = hdb.certificates.splice(idx, 1);
  logChange({
    entity: 'certificate',
    entityId: removed.id,
    entityName: `${empName(removed.userId)}-${removed.type}`,
    field: '删除',
    before: certSnapshot(removed),
    after: ''
  });
  pushToast('success', `已删除证照 ${removed.type}`, () => {
    // 20261115-chenweihua：R42——撤销也是写入口：toast 存续期角色切换后点击须复核编辑权（R31 同口径）；
    // 插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕。
    if (!hrCan(HR_PERMS.CERT_EDIT)) return;
    hdb.certificates.splice(Math.min(idx, hdb.certificates.length), 0, removed);
    logChange({
      entity: 'certificate',
      entityId: removed.id,
      entityName: `${empName(removed.userId)}-${removed.type}`,
      field: '撤销删除',
      before: '',
      after: `${empName(removed.userId)}-${removed.type}`
    });
  });
}

defineExpose({ certRows, certGaps, missingCerts, alertOnly, editing, openCreate, openEdit, saveCert, removeCert });
</script>

<template>
  <HrPage title="证照管理">
    <NAlert v-if="expiringCount || expiredCount" type="warning" :bordered="false" class="hr-cert__banner">
      证照 30 天内到期 {{ expiringCount }} 份
      <template v-if="expiredCount">，已到期 {{ expiredCount }} 份</template>
      ，请及时提醒换证。
      <NButton text type="primary" size="small" @click="alertOnly = true">仅看预警</NButton>
    </NAlert>
    <NAlert v-if="certGaps.length" type="info" :bordered="false" class="hr-cert__banner">
      岗位持证缺口 {{ certGaps.length }} 人（岗位必需证照未持有）。
      <NButton text type="primary" size="small" @click="gapShow = true">查看缺口</NButton>
    </NAlert>
    <HrCrudTable :rows="filtered" :columns="columns" :search-keys="['userId', 'type', 'certNo', 'issuer']">
      <template #toolbar>
        <NCheckbox :checked="alertOnly" @update:checked="(v: boolean) => (alertOnly = v)">仅看预警</NCheckbox>
        <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建证照</NButton>
      </template>
      <template v-if="canEdit" #actions="{ row }">
        <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
        <NPopconfirm positive-text="删除" @positive-click="() => removeCert(row)">
          <template #trigger>
            <NButton text size="small" type="error">删除</NButton>
          </template>
          删除证照「{{ row.type }}」？删除后可在提示内撤销。
        </NPopconfirm>
      </template>
    </HrCrudTable>
    <NModal
      :show="!!editing"
      preset="card"
      :title="editingId ? '编辑证照' : '新建证照'"
      class="hr-cert__modal"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <NAlert
          v-if="editing.userId && missingCerts(editing.userId).length"
          type="info"
          :bordered="false"
          class="hr-cert__banner"
        >
          该员工岗位必需证照尚缺：{{ missingCerts(editing.userId).join('、') }}
        </NAlert>
        <HrForm ref="formRef" v-model="editing" :sections="sections" />
        <NButton type="primary" block class="hr-cert__save" @click="saveCert">保存</NButton>
      </template>
    </NModal>
    <NModal
      :show="gapShow"
      preset="card"
      title="岗位持证缺口"
      class="hr-cert__modal"
      @update:show="(v: boolean) => (gapShow = v)"
    >
      <div v-for="g in certGaps" :key="g.id" class="hr-cert__gap">
        <span>{{ g.name }}（{{ g.postName }}）</span>
        <span class="hr-cert__gap-missing">缺：{{ g.missing.join('、') }}</span>
      </div>
    </NModal>
  </HrPage>
</template>

<style scoped>
.hr-cert__banner {
  margin-bottom: 10px;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-cert__modal) {
  width: 640px;
}
.hr-cert__save {
  margin-top: 12px;
}
.hr-cert__gap {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  font-size: 13px;
}
.hr-cert__gap-missing {
  opacity: 0.75;
}
</style>
