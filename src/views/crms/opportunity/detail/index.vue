<script setup lang="ts">
/**
 * 商机详情
 *
 * 20261026-chenweihua：
 * - 9 个页签对应 9 类关联数据，懒加载：点开哪个拉哪个，首屏只等商机本身；
 * - 「操作日志」本轮后端没有接口，按约定渲染说明卡而不是画一张空表。
 *
 * 20261029-chenweihua：
 * - 页头副行按原型给「关联客户 / 主要联系人 / 下次跟进」，系统编号移到概况页签的「系统信息」；
 * - 页头与页签之间补上原型的销售阶段步骤条（初步洽谈 → 深入沟通 → 产品报价 → 成交商机）；
 * - 阶段下拉按原型规则锁定：已加产品报价固定「产品报价」、已转订单固定「成交商机」；
 * - 各页签的表格列、工具栏、底栏按原型《商机详情》的页签逐项对齐（见 detailColumns.ts）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import {
  convertCrmOpportunityToOrder,
  crmContactApi,
  crmExpenseApi,
  crmOpportunityApi,
  crmTaskApi
} from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import { OPPORTUNITY_PERMS } from '@/views/crms/opportunity/perms';
import { CRM_OPPORTUNITY_STAGE_LABEL } from '@/types/api/crms';
import type { CrmContact, CrmOpportunityStage, CrmProductItem, CrmTeamMember } from '@/types/api/crms';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/crms/utils/export';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import CrmContactFormModal from '@/views/crms/contact/components/CrmContactFormModal.vue';
import OpportunityFormModal from '../list/components/OpportunityFormModal.vue';
import OpportunityTransferModal from '../list/components/OpportunityTransferModal.vue';
import OpportunityTeamModal from '../list/components/OpportunityTeamModal.vue';
import type { OpportunityFormSubmit } from '../list/components/opportunityForm';
import {
  buildActionLogColumns,
  buildAttachmentColumns,
  buildContactColumns,
  buildExpenseColumns,
  buildOrderColumns,
  buildQuoteColumns
} from './detailColumns';
import type { CrmActionLogRow } from './detailColumns';
import { useOpportunityDetail } from './useOpportunityDetail';
import type { OpportunityDetailTab } from './useOpportunityDetail';
import OppContactPickerModal from './components/OppContactPickerModal.vue';
import type { OppContactRole } from './components/OppContactPickerModal.vue';
import OppOverviewPanel from './components/OppOverviewPanel.vue';
import OppStageSteps from './components/OppStageSteps.vue';
import OppTablePanel from './components/OppTablePanel.vue';
import OppTaskPanel from './components/OppTaskPanel.vue';
import OppTimelinePanel from './components/OppTimelinePanel.vue';

defineOptions({ name: 'CrmOpportunityDetail' });

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();

/** 详情页取 id：路由 query 变化（从别的商机跳过来）时要跟着换 */
const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const {
  opportunity,
  contact,
  followups,
  tasks,
  orders,
  expenses,
  attachments,
  loading,
  tabLoading,
  loadDetail,
  loadTab
} = useOpportunityDetail(id);

const activeTab = ref<OpportunityDetailTab>('overview');

/* ---------------- 页头 ---------------- */

/** 页头副行（原型：关联客户 / 主要联系人 / 下次跟进） */
const subtitle = computed(() => {
  const target = opportunity.value;
  if (!target) return '';
  return [
    `关联客户：${formatCrmText(target.customerName)}`,
    `主要联系人：${formatCrmText(target.contactName)}`,
    `下次跟进：${formatCrmDateTime(target.nextFollowupTime)}`
  ].join(' ｜ ');
});

/**
 * 阶段锁定：已添加产品报价固定「产品报价」，已转订单固定「成交商机」。
 *
 * 20261029-chenweihua：规则来自 Axure 注释与功能清单；
 * 锁定判断与编辑弹窗里的那套一致，避免页头能改、弹窗里不能改。
 */
const stageLocked = computed<CrmOpportunityStage | null>(() => {
  const target = opportunity.value;
  if (!target) return null;
  if (target.stage === 'won') return 'won';
  if (target.products?.length) return 'quote';
  return null;
});

/** 已转订单的商机不可删除 */
const converted = computed(() => opportunity.value?.stage === 'won');

/**
 * 产品报价页签的汇总行（原型《商机详情》的「产品报价」页签标题右侧）。
 *
 * 20261029-chenweihua：原型的汇总文案逐项对齐 ——
 * 报价记录数量 / 产品总数量 / 产品总金额 / 整单折扣 / 报价总金额。
 * 「整单折扣」后端没有对应字段（商机与产品行上都只有行级 discount），
 * 这里保留位置显示「—」，不拿某一行的折扣冒充整单折扣。
 */
const quoteSummary = computed(() => {
  const list = opportunity.value?.products ?? [];
  const totalQuantity = list.reduce((sum, item) => sum + (item.quantity ?? 0), 0);
  const totalAmount = list.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  return [
    { label: '报价记录数量：', value: `${list.length}条` },
    { label: '产品总数量：', value: `${totalQuantity}个` },
    { label: '产品总金额：', value: `¥ ${formatCrmAmount(totalAmount)}` },
    { label: '整单折扣：', value: '—' },
    { label: '报价总金额：', value: `¥ ${formatCrmAmount(totalAmount)}` }
  ];
});

/* ---------------- 编辑商机 ---------------- */

/**
 * 20261026-chenweihua：详情页的编辑入口与列表页共用同一个弹窗 ——
 * 阶段锁定（已加产品报价 / 已转订单）这类规则只写一份，两边表现才一致。
 */
const formShow = ref(false);
const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const optionsLoading = ref(false);
const submitting = ref(false);

async function loadOptions(): Promise<void> {
  optionsLoading.value = true;
  try {
    const [customers, users] = await Promise.all([fetchCrmCustomerOptions(), fetchCrmUserOptions()]);
    customerOptions.value = customers;
    userOptions.value = users;
  } catch {
    // 20261026-chenweihua：失败已冒泡，不塞空数组假装「没有可选客户 / 人员」。
  } finally {
    optionsLoading.value = false;
  }
}

async function openEdit(): Promise<void> {
  // 选项只在第一次打开时拉：详情页首屏不需要它们
  if (!customerOptions.value.length || !userOptions.value.length) await loadOptions();
  formShow.value = true;
}

async function submitForm(payload: OpportunityFormSubmit): Promise<void> {
  submitting.value = true;
  try {
    await crmOpportunityApi.update(payload.opportunity);
    message.success('商机已更新');
    if (payload.followup && opportunity.value?.id) {
      await crmTaskApi.create({
        title: `跟进 ${payload.opportunity.oppName ?? opportunity.value.oppName}`,
        taskType: 'followup',
        bizType: 'opportunity',
        bizId: opportunity.value.id,
        bizName: opportunity.value.oppName,
        deadline: payload.followup.deadline,
        content: payload.followup.content || undefined,
        ownerId: payload.followup.ownerId ?? undefined,
        ownerName: payload.followup.ownerName || undefined,
        remark: payload.followup.remark
      });
      message.success('跟进任务已创建');
    }
    formShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 各页签的列与动作 ---------------- */

const contactColumns = buildContactColumns({
  onCall: row => handleCall(row),
  onSms: () => goSms(),
  onOpen: row => router.push({ path: '/crms/contact/detail', query: { id: row.id } }),
  onRemove: row => handleRemoveContact(row)
});

const orderColumns = buildOrderColumns(row => router.push({ path: '/crms/order/detail', query: { id: row.id } }));

const quoteColumns = buildQuoteColumns(row => handleRemoveProduct(row));

const expenseColumns = buildExpenseColumns({
  onOpen: () => router.push('/crms/finance/expense'),
  onRemove: row => handleRemoveExpense(row)
});

const attachmentColumns = buildAttachmentColumns({
  onPreview: row => window.open(row.url, '_blank'),
  onDownload: row => downloadAttachment(row)
});

const actionLogColumns = buildActionLogColumns();

/** 联系人页签只有「主要联系人」一行 —— 后端商机只有一个 contactId 字段 */
const contactRows = computed(() => (contact.value ? [contact.value] : []));

/** 操作日志后端没有接口，列位留着，数据是空的 */
const actionLogRows = ref<CrmActionLogRow[]>([]);

/** 操作日志的时间范围（原型《商机详情》操作日志页签的工具栏有这一项） */
const logRange = ref<[string, string] | null>(null);

/** 操作日志按时间范围过滤（接口接入后就是真筛选，现在数据为空，逻辑先就位） */
const logRows = computed<CrmActionLogRow[]>(() => {
  const range = logRange.value;
  if (!range) return actionLogRows.value;
  return actionLogRows.value.filter(row => {
    const day = (row.operateTime ?? '').slice(0, 10);
    return day >= range[0] && day <= range[1];
  });
});

/** 导出操作日志（当前筛选结果） */
function handleExportActionLog(): void {
  exportCrmCsv(
    logRows.value,
    [
      { title: '操作时间', key: 'operateTime', get: row => formatCrmDateTime(row.operateTime) },
      { title: '操作人员', key: 'operatorName', get: row => formatCrmText(row.operatorName) },
      { title: '操作类型', key: 'operateType', get: row => formatCrmText(row.operateType) },
      { title: '字段名', key: 'fieldName', get: row => formatCrmText(row.fieldName) },
      { title: '旧字段值', key: 'oldValue', get: row => formatCrmText(row.oldValue) },
      { title: '新字段值', key: 'newValue', get: row => formatCrmText(row.newValue) },
      { title: '备注', key: 'remark', get: row => formatCrmText(row.remark) }
    ],
    buildCrmExportFileName('商机操作日志')
  );
}

/** 批量删除的选中行 */
const selectedContacts = ref<CrmContact[]>([]);

/* ---------------- 动作 ---------------- */

function handleTabChange(value: string | number | boolean): void {
  const tab = String(value) as OpportunityDetailTab;
  activeTab.value = tab;
  loadTab(tab).catch(() => undefined);
}

function goBack(): void {
  router.push({ path: '/crms/opportunity/list' });
}

function goFollowup(): void {
  router.push({ path: '/crms/followup/list', query: { bizType: 'opportunity', bizId: id.value } });
}

async function handleConvert(): Promise<void> {
  try {
    const orderId = await convertCrmOpportunityToOrder(id.value);
    message.success('已转为订单');
    router.push({ path: '/crms/order/detail', query: { id: orderId } });
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  }
}

/** 拨打手机：优先用行内传进来的联系人，没有就用商机的联系人 */
function handleCall(row?: CrmContact): void {
  const phone = row?.phone ?? contact.value?.phone;
  if (!phone) {
    message.warning('该联系人未登记手机号');
    return;
  }
  // 20261026-chenweihua：模块内没有软电话/呼叫接口，先走系统拨号协议。
  window.location.href = `tel:${phone}`;
}

/* ---------------- 卡面动作（按原型《商机详情》补齐） ---------------- */

/** 转移商机弹窗 */
const transferShow = ref(false);
/** 添加协作弹窗 */
const teamShow = ref(false);

/** 销售阶段选项（原型卡面上是「初步洽谈 / 深入沟通」的下拉） */
const stageOptions = (Object.keys(CRM_OPPORTUNITY_STAGE_LABEL) as CrmOpportunityStage[]).map(stage => ({
  label: CRM_OPPORTUNITY_STAGE_LABEL[stage],
  value: stage
}));

/** 「添加⌄」下拉（Axure 注释原文：联系人 / 产品报价 / 费用） */
const addOptions = [
  { label: '联系人', key: 'contact' },
  { label: '产品报价', key: 'product' },
  { label: '费用', key: 'expense' }
];

/** 「新建任务⌄」下拉（Axure 注释原文：跟进任务 / 普通任务） */
const taskOptions = [
  { label: '跟进任务', key: 'followup' },
  { label: '普通任务', key: 'normal' }
];

function handleRemove(): void {
  const target = opportunity.value;
  if (!target) return;
  if (converted.value) {
    message.warning('该商机已转订单，不能删除');
    return;
  }
  dialog.warning({
    title: '删除商机',
    content: `确认删除商机「${target.oppName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmOpportunityApi.remove(target.id);
        message.success('商机已删除');
        store.bump();
        router.push('/crms/opportunity/list');
      } catch {
        // 20261028-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 移除联系人：商机只有一个主要联系人字段，移除即清空 contactId */
function handleRemoveContact(row: CrmContact): void {
  const target = opportunity.value;
  if (!target) return;
  dialog.warning({
    title: '移除联系人',
    content: `确认把联系人「${row.contactName}」从商机上移除？`,
    positiveText: '确认移除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmOpportunityApi.update({ id: target.id, contactId: null });
        message.success('联系人已移除');
        await loadDetail();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/**
 * 「更多操作 ▾」（Axure 注释原文：删除记录 / 至少需选择1条数据）。
 *
 * 20261029-chenweihua：原型这个下拉只有一项，勾选不足一条数据时不给点。
 */
const quoteFooterOptions = [{ label: '删除记录', key: 'remove' }];

/** 「批量操作 ▾」（Axure 注释原文：联系人页签导出 / 操作日志页签导出） */
const contactFooterOptions = [{ label: '导出', key: 'export' }];

/** 联系人 / 操作日志页签底栏的批量导出 */
function handleContactFooter(key: string): void {
  if (key !== 'export') return;
  handleExportContacts();
}

/** 操作日志页签底栏的批量导出 */
function handleLogFooter(key: string): void {
  if (key !== 'export') return;
  handleExportActionLog();
}

/** 产品报价页签已勾选的行 */
const selectedQuotes = ref<CrmProductItem[]>([]);

function handleQuoteFooter(key: string): void {
  if (key !== 'remove') return;
  if (!selectedQuotes.value.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  const target = opportunity.value;
  if (!target) return;
  const picked = new Set(selectedQuotes.value);
  const rest = (target.products ?? []).filter(item => !picked.has(item));
  dialog.warning({
    title: '删除报价记录',
    content: `确认删除选中的 ${selectedQuotes.value.length} 条报价记录？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmOpportunityApi.update({ id: target.id, products: rest });
        message.success('报价记录已删除');
        await loadDetail();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 批量删除联系人（页签工具栏的「删除」） */
function handleBatchRemoveContacts(): void {
  if (!selectedContacts.value.length) {
    message.warning('请先勾选要移除的联系人');
    return;
  }
  message.info('商机只能关联一个主要联系人，请使用行内「删除」移除当前联系人');
}

/** 移除产品报价行 */
function handleRemoveProduct(row: CrmProductItem): void {
  const target = opportunity.value;
  if (!target) return;
  const rest = (target.products ?? []).filter(item => item !== row);
  dialog.warning({
    title: '删除报价行',
    content: `确认删除产品「${row.productName}」的报价行？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmOpportunityApi.update({ id: target.id, products: rest });
        message.success('报价行已删除');
        await loadDetail();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 删除费用记录 */
function handleRemoveExpense(row: { id: string }): void {
  dialog.warning({
    title: '删除费用',
    content: '确认删除这条费用记录？',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmExpenseApi.remove(row.id);
        message.success('费用已删除');
        await loadDetail();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 联系人页签的「导出」：导出当前关联的联系人 */
function handleExportContacts(): void {
  exportCrmCsv(
    contactRows.value,
    [
      { title: '联系人姓名', key: 'contactName' },
      { title: '手机号码', key: 'phone', get: row => formatCrmText(row.phone) },
      { title: '角色', key: 'role', get: row => formatCrmText(row.role) },
      { title: '部门职务', key: 'position', get: row => formatCrmText(row.position) },
      { title: '生日', key: 'birthday', get: row => formatCrmDate(row.birthday) }
    ],
    buildCrmExportFileName('商机联系人')
  );
}

/** 下载附件 */
function downloadAttachment(row: { url: string; name: string }): void {
  const link = document.createElement('a');
  link.href = row.url;
  link.download = row.name;
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function openTransfer(): Promise<void> {
  if (!userOptions.value.length) await loadOptions();
  transferShow.value = true;
}

async function submitTransfer(payload: { ownerId: string; reason: string }): Promise<void> {
  submitting.value = true;
  try {
    const target = opportunity.value;
    if (!target) return;
    await crmOpportunityApi.update({ id: target.id, ownerId: payload.ownerId, remark: payload.reason });
    message.success('商机已转移');
    transferShow.value = false;
    await loadDetail();
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

async function openTeam(): Promise<void> {
  if (!userOptions.value.length) await loadOptions();
  teamShow.value = true;
}

async function submitTeam(team: CrmTeamMember[]): Promise<void> {
  submitting.value = true;
  try {
    const target = opportunity.value;
    if (!target) return;
    await crmOpportunityApi.update({ id: target.id, team });
    message.success('协作人已更新');
    teamShow.value = false;
    await loadDetail();
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 快速切换销售阶段 */
async function handleStageChange(stage: CrmOpportunityStage): Promise<void> {
  const target = opportunity.value;
  if (!target) return;
  try {
    await crmOpportunityApi.update({ id: target.id, stage });
    message.success('销售阶段已更新');
    await loadDetail();
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  }
}

function handleAdd(key: string): void {
  if (key === 'contact') {
    activeTab.value = 'contact';
    loadTab('contact').catch(() => undefined);
    return;
  }
  if (key === 'product') {
    // 20261029-chenweihua：原型里「添加产品报价」是一整页（《确认报价》/《选择产品》），不是页签。
    router.push({ path: '/crms/opportunity/quote/confirm', query: { id: id.value } });
    return;
  }
  activeTab.value = 'expense';
}

/** 打开报价编辑页 */
function goQuoteConfirm(): void {
  router.push({ path: '/crms/opportunity/quote/confirm', query: { id: id.value } });
}

function handleTaskType(key: string): void {
  goTaskType(key === 'followup' ? 'followup' : 'normal');
}

/** 新建任务：跳任务中心并带上业务对象 */
function goTaskType(taskType: 'followup' | 'normal'): void {
  router.push({
    path: '/crms/office/task',
    query: { bizType: 'opportunity', bizId: id.value, taskType }
  });
}

/** 费用页签的「添加 / 导出 / 删除」：费用单在财务域维护，这里跳过去并带上商机 */
function goExpenseList(): void {
  router.push({ path: '/crms/finance/expense', query: { opportunityId: id.value } });
}

function goSms(): void {
  router.push({ path: '/crms/marketing/sms-task', query: { oppId: id.value } });
}

/** 任务卡片的「详情」：跳任务中心 */
function goTaskDetail(task: { id: string }): void {
  router.push({ path: '/crms/office/task', query: { id: task.id } });
}

/** 「添加联系人」面板是否打开 */
const contactPickerShow = ref(false);
/** 「新增客户联系人」弹窗是否打开 */
const contactCreateShow = ref(false);
/** 该客户名下的候选人（选联系人用） */
const candidateContacts = ref<CrmContact[]>([]);

/**
 * 取候选人。
 *
 * 20261030-chenweihua：候选人按商机所属客户取；
 * 客户 id 缺失时列表留空，面板上如实没有可选的人。
 */
async function loadCandidateContacts(): Promise<void> {
  const customerId = opportunity.value?.customerId;
  if (!customerId) {
    candidateContacts.value = [];
    return;
  }
  try {
    candidateContacts.value = await crmContactApi.list({ customerId, pageNum: 1, pageSize: 100 });
  } catch {
    // 20261030-chenweihua：请求层已冒泡，候选人留空。
    candidateContacts.value = [];
  }
}

/** 打开「添加联系人」面板 */
function openContactPicker(): void {
  contactPickerShow.value = true;
  loadCandidateContacts().catch(() => undefined);
}

/** 打开「新增客户联系人」弹窗 */
function openCreateContact(): void {
  contactCreateShow.value = true;
}

/**
 * 确认联系人。
 *
 * 20261030-chenweihua：商机表只有一个 contactId 字段（BP-09 待补次要联系人列），
 * 选「次要联系人」时也先落主要联系人位，弹窗里已经写明。
 *
 * @param payload 选中的联系人与角色
 */
async function handleConfirmContact(payload: { contactId: string; role: OppContactRole }): Promise<void> {
  const target = opportunity.value;
  if (!target) return;
  submitting.value = true;
  try {
    const picked = candidateContacts.value.find(item => item.id === payload.contactId);
    await crmOpportunityApi.update({
      id: target.id,
      contactId: payload.contactId,
      contactName: picked?.contactName ?? target.contactName
    });
    message.success('联系人已更新');
    contactPickerShow.value = false;
    await loadDetail();
  } catch {
    // 20261030-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(id, () => {
  loadDetail().catch(() => undefined);
});

onMounted(() => {
  loadDetail().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="opportunity?.oppName ?? '商机详情'" :description="subtitle">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <!--
      20261029-chenweihua：原型的动作按钮在副行**下面**独占一行、左对齐，
      不是挤在页头右侧 —— 十个按钮放右端会被挤成两行，顺序也和原型对不上。
      这里把动作行放到正文区首位，顺序照原型从左到右排。
    -->
    <div class="crm-opportunity-detail__actions">
      <NSelect
        :value="opportunity?.stage ?? null"
        :options="stageOptions"
        :disabled="stageLocked !== null"
        class="crm-opportunity-detail__stage"
        placeholder="销售阶段"
        @update:value="
          (v: CrmOpportunityStage | null) => {
            if (v) handleStageChange(v);
          }
        "
      />
      <NDropdown :options="addOptions" @select="handleAdd">
        <NButton size="small">添加 ▾</NButton>
      </NDropdown>
      <NButton v-if="hasAuth(OPPORTUNITY_PERMS.followupAdd.code)" size="small" @click="goFollowup">写新跟进</NButton>
      <NDropdown v-if="hasAuth(OPPORTUNITY_PERMS.taskAdd.code)" :options="taskOptions" @select="handleTaskType">
        <NButton size="small">新建任务 ▾</NButton>
      </NDropdown>
      <NButton
        v-if="hasAuth(OPPORTUNITY_PERMS.convert.code)"
        size="small"
        type="primary"
        :disabled="stageLocked !== null"
        @click="handleConvert"
      >
        转为订单
      </NButton>
      <NButton v-if="hasAuth(OPPORTUNITY_PERMS.transfer.code)" size="small" @click="openTransfer">转移商机</NButton>
      <NButton v-if="hasAuth(OPPORTUNITY_PERMS.edit.code)" size="small" @click="openTeam">添加协作</NButton>
      <NButton size="small" @click="handleCall()">拨打手机</NButton>
      <NButton v-if="hasAuth(OPPORTUNITY_PERMS.edit.code)" size="small" :loading="optionsLoading" @click="openEdit">
        编辑商机
      </NButton>
      <NButton v-if="hasAuth(OPPORTUNITY_PERMS.remove.code)" size="small" :disabled="converted" @click="handleRemove">
        删除商机
      </NButton>
    </div>

    <OppStageSteps :stage="opportunity?.stage" />

    <OppContactPickerModal
      :show="contactPickerShow"
      :contacts="candidateContacts"
      :submitting="submitting"
      @update:show="v => (contactPickerShow = v)"
      @confirm="handleConfirmContact"
      @create-contact="openCreateContact"
    />
    <CrmContactFormModal
      :show="contactCreateShow"
      @update:show="v => (contactCreateShow = v)"
      @saved="loadCandidateContacts()"
    />

    <NSpin :show="loading">
      <NTabs :value="activeTab" type="line" size="small" @update:value="handleTabChange">
        <NTabPane name="overview" tab="概况信息">
          <OppOverviewPanel
            :opportunity="opportunity"
            :contact="contact"
            :orders="orders"
            :followups="followups"
            :on-write-followup="goFollowup"
            :on-open-order="row => router.push({ path: '/crms/order/detail', query: { id: row.id } })"
          />
        </NTabPane>

        <NTabPane name="contact" tab="联系人">
          <OppTablePanel
            title="联系人"
            :columns="contactColumns"
            :data="contactRows"
            :loading="tabLoading"
            @update:selected-rows="v => (selectedContacts = v)"
          >
            <template #actions>
              <NButton size="small" type="primary" @click="goSms">发送短信</NButton>
              <NButton size="small" type="primary" @click="openContactPicker">添加</NButton>
              <NButton size="small" type="primary" @click="handleExportContacts">导出</NButton>
              <NButton size="small" type="primary" @click="handleBatchRemoveContacts">删除</NButton>
            </template>
            <template #footer-actions>
              <NDropdown :options="contactFooterOptions" @select="handleContactFooter">
                <NButton size="small">批量操作 ▾</NButton>
              </NDropdown>
            </template>
          </OppTablePanel>
        </NTabPane>

        <NTabPane name="followup" tab="跟进记录">
          <OppTimelinePanel :followups="followups" :biz-name="opportunity?.oppName" :loading="tabLoading" />
        </NTabPane>

        <NTabPane name="task" tab="任务记录">
          <OppTaskPanel :tasks="tasks" :loading="tabLoading" :on-create="goTaskType" :on-open="goTaskDetail" />
        </NTabPane>

        <NTabPane name="order" tab="关联订单">
          <OppTablePanel
            title="订单记录"
            :columns="orderColumns"
            :data="orders"
            :show-select="false"
            :show-footer="false"
          />
        </NTabPane>

        <NTabPane name="product" tab="产品报价">
          <OppTablePanel
            title="产品报价"
            :columns="quoteColumns"
            :data="opportunity?.products ?? []"
            :summary="quoteSummary"
            @update:selected-rows="v => (selectedQuotes = v)"
          >
            <template #actions>
              <NButton size="small" type="primary" @click="goQuoteConfirm">编辑报价</NButton>
            </template>
            <template #footer-actions>
              <NDropdown :options="quoteFooterOptions" @select="handleQuoteFooter">
                <NButton size="small">更多操作 ▾</NButton>
              </NDropdown>
            </template>
          </OppTablePanel>
        </NTabPane>

        <NTabPane name="expense" tab="费用记录">
          <OppTablePanel title="费用记录" :columns="expenseColumns" :data="expenses" :loading="tabLoading">
            <template #actions>
              <NButton size="small" type="primary" @click="goExpenseList">添加</NButton>
              <NButton size="small" type="primary" @click="goExpenseList">导出</NButton>
              <NButton size="small" type="primary" @click="goExpenseList">删除</NButton>
            </template>
          </OppTablePanel>
        </NTabPane>

        <NTabPane name="file" tab="相关附件">
          <OppTablePanel title="相关附件" :columns="attachmentColumns" :data="attachments">
            <template #actions>
              <NButton size="small" type="primary" disabled>添加</NButton>
              <NButton size="small" type="primary" disabled>下载</NButton>
              <NButton size="small" type="primary" disabled>删除</NButton>
            </template>
          </OppTablePanel>
        </NTabPane>

        <NTabPane name="log" tab="操作日志">
          <NAlert type="info" :bordered="false" size="small" class="crm-opportunity-detail__tip">
            后端本轮未提供操作日志接口，该页签保留位置与列位，接入后展示字段变更明细。
          </NAlert>
          <!--
            20261029-chenweihua：标题沿用原型原文「费用记录」——
            Axure 的《商机详情》在这个页签的标题就是写的「费用记录」（原型自身的复制粘贴笔误），
            按「原型文案逐字对齐、原文保留」的口径不改；别当成笔误顺手改掉。
          -->
          <OppTablePanel title="费用记录" :columns="actionLogColumns" :data="logRows">
            <template #actions>
              <NDatePicker
                :formatted-value="logRange"
                type="daterange"
                size="small"
                clearable
                @update:formatted-value="v => (logRange = v)"
              />
              <NButton size="small" type="primary" @click="handleExportActionLog">导出</NButton>
            </template>
            <template #footer-actions>
              <NDropdown :options="contactFooterOptions" @select="handleLogFooter">
                <NButton size="small">批量操作 ▾</NButton>
              </NDropdown>
            </template>
          </OppTablePanel>
        </NTabPane>
      </NTabs>
    </NSpin>

    <OpportunityFormModal
      :show="formShow"
      :opportunity="opportunity"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
    <OpportunityTransferModal
      :show="transferShow"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (transferShow = v)"
      @submit="submitTransfer"
    />
    <OpportunityTeamModal
      :show="teamShow"
      :user-options="userOptions"
      :team="opportunity?.team ?? []"
      :submitting="submitting"
      @update:show="v => (teamShow = v)"
      @submit="submitTeam"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-opportunity-detail__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-opportunity-detail__stage {
  width: 130px;
}

.crm-opportunity-detail__tip {
  margin-bottom: 12px;
}
</style>
