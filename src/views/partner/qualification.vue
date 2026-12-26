<script setup lang="ts">
// 20261113-chenweihua：资质证照管理（演示，决策 D4；到期预警 30/15/7 天梯度）。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm } from 'naive-ui';
import { type Qualification, db, removeQualification, saveQualification } from './demo/store';
import { qualTypeLabel } from './demo/data';
import PvBadge from './components/PvBadge.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import { useFitPageSize } from './components/useFitPageSize';

// 20261114-chenweihua：文件名 qualification.vue 是单词，ESLint 要求组件名多词；按「模块 + 页面」口径显式声明。
defineOptions({ name: 'PartnerQualification' });

const statusFilter = ref<string | null>(null);
const keyword = ref('');
const modalShow = ref(false);
const form = reactive({
  partnerId: '',
  qualType: 'business_license',
  qualName: '营业执照',
  certNo: '',
  issueOrg: '',
  issueDate: '',
  expireDate: '',
  fileName: ''
});
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const typeOptions = Object.keys(qualTypeLabel).map(k => ({ label: qualTypeLabel[k], value: k }));
function daysLeft(date: string): number {
  return Math.round((new Date(date).getTime() - Date.now()) / 86400000);
}
function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? '—';
}

/*
  20261114-chenweihua：证照状态与剩余天数配色抽成两个函数，避开 no-nested-ternary；
  判定阈值与取色口径与原表达式完全一致（逾期红、7 天内红、30 天内橙、其余绿）。
*/
function qualStatus(days: number): Qualification['status'] {
  if (days < 0) return 'expired';
  if (days <= 30) return 'expiring';
  return 'valid';
}
function daysColor(days: number): string {
  if (days < 0) return '#D64545';
  if (days <= 7) return '#D64545';
  if (days <= 30) return '#E0A030';
  return '#2FA36B';
}

const counts = computed(() => ({
  valid: db.qualifications.filter(q => q.status === 'valid').length,
  expiring: db.qualifications.filter(q => q.status === 'expiring').length,
  expired: db.qualifications.filter(q => q.status === 'expired').length,
  revoked: db.qualifications.filter(q => q.status === 'revoked').length
}));
const filtered = computed(() =>
  db.qualifications
    .filter(
      q =>
        (!statusFilter.value || q.status === statusFilter.value) &&
        (!keyword.value || pName(q.partnerId).includes(keyword.value) || q.qualName.includes(keyword.value))
    )
    .sort((a, b) => a.expireDate.localeCompare(b.expireDate))
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 12 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 12, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 顶部指标卡：key 直接就是状态筛选值（null＝全部），点卡片即筛选，选中态回填 active */
const statCards = computed<
  {
    key: string | null;
    label: string;
    value: number;
    icon: string;
    tone: 'primary' | 'success' | 'warning' | 'danger' | 'default';
  }[]
>(() => [
  { key: null, label: '全部证照', value: db.qualifications.length, icon: 'mdi:book-open-outline', tone: 'primary' },
  { key: 'valid', label: '有效', value: counts.value.valid, icon: 'mdi:check-circle-outline', tone: 'success' },
  {
    key: 'expiring',
    label: '临期 ≤30天',
    value: counts.value.expiring,
    icon: 'mdi:clock-alert-outline',
    tone: 'warning'
  },
  { key: 'expired', label: '已过期', value: counts.value.expired, icon: 'mdi:alert-circle-outline', tone: 'danger' },
  { key: 'revoked', label: '已吊销', value: counts.value.revoked, icon: 'mdi:cancel', tone: 'default' }
]);

function openAdd(): void {
  Object.assign(form, {
    partnerId: db.partners[0]?.id ?? '',
    qualType: 'business_license',
    qualName: '营业执照',
    certNo: '',
    issueOrg: '',
    issueDate: '',
    expireDate: '',
    fileName: ''
  });
  modalShow.value = true;
}
function onTypeChange(v: string): void {
  form.qualName = qualTypeLabel[v] ?? v;
}
function submit(): void {
  if (!form.partnerId || !form.expireDate) return;
  const d = daysLeft(form.expireDate);
  saveQualification({
    id: '',
    partnerId: form.partnerId,
    qualType: form.qualType,
    qualName: form.qualName,
    certNo: form.certNo,
    issueOrg: form.issueOrg,
    issueDate: form.issueDate,
    expireDate: form.expireDate,
    status: qualStatus(d),
    fileName: form.fileName || `${form.qualName}.pdf`
  });
  modalShow.value = false;
}
const columns: DataTableColumns<Qualification> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 200,
    render: q => h('span', { class: 'q-partner' }, pName(q.partnerId))
  },
  {
    title: '证照',
    key: 'qualName',
    minWidth: 150,
    render: q => h('div', { class: 'q-name' }, [h('strong', q.qualName), h('span', q.certNo)])
  },
  { title: '发证机关', key: 'issueOrg', width: 130 },
  { title: '有效期至', key: 'expireDate', width: 120, sorter: (a, b) => a.expireDate.localeCompare(b.expireDate) },
  {
    title: '剩余',
    key: 'days',
    width: 110,
    render: q => {
      const d = daysLeft(q.expireDate);
      const color = daysColor(d);
      return h('span', { class: 'q-days', style: { color } }, d < 0 ? `逾期${-d}天` : `${d}天`);
    }
  },
  { title: '状态', key: 'status', width: 100, render: q => h(PvBadge, { kind: 'qual', value: q.status }) },
  { title: '附件', key: 'fileName', width: 160, render: q => h('span', { class: 'q-file' }, `📎 ${q.fileName}`) },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render: q =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeQualification(q.id) },
        {
          trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
          default: () => '确认删除该证照？可撤销。'
        }
      )
  }
];
/*
  20261114-chenweihua：登记弹框尺寸保持内联（naive-ui 弹框 teleport 到 body，scoped 类够不到），
  但从模板里的静态 style 字面量改成脚本常量再绑定，避开 vue/no-static-inline-styles。
*/
const qualModalStyle = { width: '560px' };
</script>

<template>
  <PvPage
    title="资质证照"
    desc="证照库 + 附件 · 到期前 30/15/7 天梯度预警 · 过期自动失效并冻结角色交易资格（演示为状态位）。 按到期日升序排列，逾期与临期证照置顶提醒。后端落地后由 Snail-Job 每日扫描并推送多渠道通知。"
  >
    <template #nav>
      <PvSearchBar :keyword="keyword" placeholder="搜索伙伴 / 证照名称" @update:keyword="(v: string) => (keyword = v)">
        <template #actions>
          <NButton type="primary" @click="openAdd">＋ 登记证照</NButton>
        </template>
      </PvSearchBar>
    </template>
    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="statusFilter === c.key"
          @click="statusFilter = c.key"
        />
      </NGi>
    </NGrid>
    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="filtered"
      :row-key="(r: Qualification) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :max-height="560"
    />

    <NModal
      :show="modalShow"
      preset="card"
      title="登记资质证照"
      :style="qualModalStyle"
      @update:show="(v: unknown) => (modalShow = v as boolean)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="所属伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            filterable
            @update:value="(v: unknown) => (form.partnerId = v as string)"
          />
        </NFormItem>
        <NFormItem label="证照类型">
          <NSelect
            :value="form.qualType"
            :options="typeOptions"
            @update:value="
              (v: unknown) => {
                form.qualType = v as string;
                onTypeChange(v as string);
              }
            "
          />
        </NFormItem>
        <NFormItem label="证照编号">
          <NInput :value="form.certNo" @update:value="(v: unknown) => (form.certNo = v as string)" />
        </NFormItem>
        <NFormItem label="发证机关">
          <NInput :value="form.issueOrg" @update:value="(v: unknown) => (form.issueOrg = v as string)" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="发证日期">
              <NInput
                :value="form.issueDate"
                placeholder="YYYY-MM-DD"
                @update:value="(v: unknown) => (form.issueDate = v as string)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="有效期至">
              <NInput
                :value="form.expireDate"
                placeholder="YYYY-MM-DD"
                @update:value="(v: unknown) => (form.expireDate = v as string)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="附件名">
          <NInput
            :value="form.fileName"
            placeholder="演示：填写文件名（真实环境走 OSS 上传）"
            @update:value="(v: unknown) => (form.fileName = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submit">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.hint {
  overflow: hidden;
  max-width: 460px;
  font-size: 12px;
  color: var(--pv-faint);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.q-partner) {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 600;
}
:deep(.q-name) {
  display: flex;
  flex-direction: column;
}
:deep(.q-name strong) {
  font-size: 13px;
  color: var(--pv-text);
}
:deep(.q-name span) {
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.q-days) {
  font-weight: 600;
  font-size: 13px;
}
:deep(.q-file) {
  font-size: 12px;
  color: var(--pv-primary);
}
</style>
