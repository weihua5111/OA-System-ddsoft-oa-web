<script setup lang="ts">
/**
 * 客户详情 · 活动详情弹窗（原型《活动详情》）
 *
 * 20261029-chenweihua：原型的《活动详情》是营销活动域的详情页（页签：
 * 概况信息 / 销售线索 / 相关附件 / 相关客户 / 相关商机 / 任务记录），
 * 客户详情页签里没有「活动」这一档 —— 但「客户动态」本来就是这个客户的活动流，
 * 所以这里做成一个弹窗：先列活动，点「详情」进原型的那套页签与动作。
 *
 * <p>活动表能给的字段（标题 / 起止时间 / 状态 / 负责人 / 预算 / 实际成本 / 总结）都接上了，
 * 原型里活动地址 / 参与人员 / 预计收入 / 实际收入 / 实际回报率 / 总结人员 / 活动日志
 * 后端没有对应列 —— 保留字段位并显示「—」。
 */
import { computed, h, ref, watch } from 'vue';
// 20261029-chenweihua：naive-ui v2 没有 NDataTableColumn 这个导出（构建期 rollup 直接报
// "NDataTableColumn" is not exported），列只能用 :columns 数组声明。
// NButton 在这里是「渲染函数里」用，模板的自动导入覆盖不到，必须显式导入。
import { NButton, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmCampaignApi } from '@/service/api/crms';
import { CRM_CAMPAIGN_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCampaign } from '@/types/api/crms';

interface Props {
  show: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();

const message = useMessage();
const dialog = useDialog();

const campaigns = ref<CrmCampaign[]>([]);
const loading = ref(false);
const submitting = ref(false);
/** 当前查看的活动（为空时是列表视图） */
const current = ref<CrmCampaign | null>(null);
/** 原型的六个页签 */
const tab = ref('overview');
/** 作废活动弹窗 */
const voidShow = ref(false);
const voidReason = ref('');
/** 活动总结弹窗 */
const summaryShow = ref(false);
const summaryForm = ref({ content: '', actualCost: null as number | null, actualRevenue: null as number | null });

const TABS = [
  { key: 'overview', label: '概况信息' },
  { key: 'lead', label: '销售线索' },
  { key: 'attachment', label: '相关附件' },
  { key: 'customer', label: '相关客户' },
  { key: 'opportunity', label: '相关商机' },
  { key: 'task', label: '任务记录' }
];

const statusLabel = computed(() => crmLabel(CRM_CAMPAIGN_STATUS_LABEL, current.value?.status));

/**
 * 「关联线索」。
 *
 * 20261029-chenweihua：原型的活动详情里有这一项，但活动与线索之间没有可用的关联接口，
 * 所以按钮保留并如实说明去哪儿做，不给一个点了没反应的死按钮。
 */
function handleLinkLead(): void {
  message.info('活动与线索的关联接口尚未接入（进度总表 BP-12），可到「销售线索」列表里新建并关联客户');
}

/** 行主键 */
function campaignRowKey(row: CrmCampaign): string {
  return row.id;
}

/**
 * 活动列表列（与模板里 NDataTable 的 :columns 对应）。
 *
 * 这里是「只读列表 + 一个进详情的按钮」，数据只在弹窗打开时载入一次，
 * 列定义不依赖任何响应式状态，所以用普通常量即可，无需 computed 包一层。
 */
const columns: DataTableColumns<CrmCampaign> = [
  { title: '活动标题', key: 'campaignName', width: 180, ellipsis: { tooltip: true } },
  { title: '开始时间', key: 'startTime', width: 110, render: row => formatCrmDate(row.startTime) },
  { title: '结束时间', key: 'endTime', width: 110, render: row => formatCrmDate(row.endTime) },
  { title: '活动状态', key: 'status', width: 100, render: row => crmLabel(CRM_CAMPAIGN_STATUS_LABEL, row.status) },
  { title: '负责人员', key: 'ownerName', width: 100, render: row => formatCrmText(row.ownerName) },
  {
    title: '操作',
    key: 'actions',
    width: 72,
    render: row =>
      h(
        NButton,
        {
          size: 'tiny',
          text: true,
          type: 'primary',
          onClick: () => {
            current.value = row;
          }
        },
        { default: () => '详情' }
      )
  }
];

/** 实际成本率 = 实际成本 / 预算 */
const costRate = computed(() => {
  const budget = current.value?.budget ?? 0;
  const cost = current.value?.actualCost ?? 0;
  if (!budget) return '—';
  return `${((cost / budget) * 100).toFixed(2)}%`;
});

async function loadCampaigns(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCampaignApi.page({ pageNum: 1, pageSize: 50 });
    campaigns.value = res.rows;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 锁定活动 */
async function handleLock(): Promise<void> {
  const target = current.value;
  if (!target) return;
  submitting.value = true;
  try {
    await crmCampaignApi.update({ id: target.id, status: 'locked' });
    message.success('活动已锁定');
    loadCampaigns().catch(() => undefined);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 终止活动 */
function handleTerminate(): void {
  voidShow.value = true;
}

/** 作废活动（提交原因） */
async function submitVoid(): Promise<void> {
  const target = current.value;
  if (!target) return;
  if (!voidReason.value.trim()) {
    message.warning('作废活动需要填写原因');
    return;
  }
  submitting.value = true;
  try {
    await crmCampaignApi.update({ id: target.id, status: 'void', remark: voidReason.value.trim() });
    message.success('活动已作废');
    voidShow.value = false;
    loadCampaigns().catch(() => undefined);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 活动总结 */
function openSummary(): void {
  summaryForm.value = {
    content: current.value?.summary ?? '',
    actualCost: current.value?.actualCost ?? null,
    actualRevenue: null
  };
  summaryShow.value = true;
}

/** 提交活动总结 */
async function submitSummary(): Promise<void> {
  const target = current.value;
  if (!target) return;
  if (!summaryForm.value.content.trim()) {
    message.warning('请输入总结描述');
    return;
  }
  submitting.value = true;
  try {
    await crmCampaignApi.update({
      id: target.id,
      summary: summaryForm.value.content.trim(),
      actualCost: summaryForm.value.actualCost ?? target.actualCost,
      remark: summaryForm.value.actualRevenue === null ? target.remark : `实际收入：${summaryForm.value.actualRevenue}`
    });
    message.success('活动总结已保存');
    summaryShow.value = false;
    loadCampaigns().catch(() => undefined);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 删除活动 */
function handleRemove(): void {
  const target = current.value;
  if (!target) return;
  dialog.warning({
    title: '确认提示',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCampaignApi.remove(target.id);
        message.success('活动已删除');
        current.value = null;
        loadCampaigns().catch(() => undefined);
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 发布活动日志 */
function handlePublishLog(): void {
  message.warning('活动日志后端暂未接入，日志内容无法保存');
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    current.value = null;
    tab.value = 'overview';
    loadCampaigns().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    style="width: 900px; max-height: 85vh"
    title="活动详情"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <!-- 列表视图：先选一个活动 -->
    <div v-if="!current" class="crm-activity__list">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="campaigns"
        :loading="loading"
        :pagination="false"
        :row-key="campaignRowKey"
      />
    </div>

    <!-- 详情视图：原型的六个页签 -->
    <div v-else class="crm-activity__detail">
      <div class="crm-activity__head">
        <div>
          <h4 class="crm-activity__title">{{ current.campaignName }}</h4>
          <NSpace :size="16" align="center">
            <NText depth="3">开始时间：{{ formatCrmDate(current.startTime) }}</NText>
            <NText depth="3">结束时间：{{ formatCrmDate(current.endTime) }}</NText>
            <NTag size="small" :bordered="false">{{ statusLabel }}</NTag>
            <NText depth="3">负责人员：{{ formatCrmText(current.ownerName) }}</NText>
          </NSpace>
        </div>
        <NSpace :size="8" align="center" :wrap="true">
          <NButton size="small" @click="message.info('活动编辑暂未接入后端')">编辑活动</NButton>
          <NButton size="small" @click="message.info('请到「办公管理 / 任务管理」新建任务')">新建任务</NButton>
          <NButton size="small" @click="message.info('附件随跟进记录保存')">上传附件</NButton>
          <NButton size="small" :loading="submitting" @click="handleLock">锁定活动</NButton>
          <NButton size="small" @click="handleTerminate">终止活动</NButton>
          <NButton size="small" @click="openSummary">活动总结</NButton>
          <NButton size="small" @click="handleRemove">删除活动</NButton>
        </NSpace>
      </div>

      <NTabs :value="tab" type="line" @update:value="v => (tab = String(v))">
        <NTabPane v-for="item in TABS" :key="item.key" :name="item.key" :tab="item.label">
          <div v-if="item.key === 'overview'" class="crm-activity__overview">
            <section>
              <h5 class="crm-activity__section">基本信息</h5>
              <NDescriptions :column="2" bordered size="small" label-placement="left">
                <NDescriptionsItem label="开始时间：">{{ formatCrmDate(current.startTime) }}</NDescriptionsItem>
                <NDescriptionsItem label="结束时间：">{{ formatCrmDate(current.endTime) }}</NDescriptionsItem>
                <NDescriptionsItem label="预计成本：">{{ formatCrmMoney(current.budget) }}</NDescriptionsItem>
                <NDescriptionsItem label="预计收入：">—</NDescriptionsItem>
                <NDescriptionsItem label="活动类型：">{{ formatCrmText(current.campaignType) }}</NDescriptionsItem>
                <NDescriptionsItem label="活动地址：">—</NDescriptionsItem>
                <NDescriptionsItem label="负责人员：">{{ formatCrmText(current.ownerName) }}</NDescriptionsItem>
                <NDescriptionsItem label="参与人员：">—</NDescriptionsItem>
                <NDescriptionsItem label="创建时间：">{{ formatCrmDateTime(current.createTime) }}</NDescriptionsItem>
                <NDescriptionsItem label="最后更新：">{{ formatCrmDateTime(current.updateTime) }}</NDescriptionsItem>
              </NDescriptions>
            </section>

            <section>
              <h5 class="crm-activity__section">活动详情</h5>
              <p class="crm-activity__text">{{ formatCrmText(current.content) }}</p>
            </section>

            <section>
              <h5 class="crm-activity__section">总结信息</h5>
              <NDescriptions :column="2" bordered size="small" label-placement="left">
                <NDescriptionsItem label="总结人员：">—</NDescriptionsItem>
                <NDescriptionsItem label="总结时间：">—</NDescriptionsItem>
                <NDescriptionsItem label="实际成本：">{{ formatCrmMoney(current.actualCost) }}</NDescriptionsItem>
                <NDescriptionsItem label="实际收入：">—</NDescriptionsItem>
                <NDescriptionsItem label="实际成本率：">{{ costRate }}</NDescriptionsItem>
                <NDescriptionsItem label="实际回报率：">—</NDescriptionsItem>
                <NDescriptionsItem label="总结描述" :span="2">{{ formatCrmText(current.summary) }}</NDescriptionsItem>
              </NDescriptions>
            </section>

            <section>
              <h5 class="crm-activity__section">活动日志</h5>
              <NSpace :size="8" align="center">
                <NInput placeholder="请输入日志内容" style="width: 320px" />
                <NButton type="primary" @click="handlePublishLog">发布</NButton>
              </NSpace>
            </section>
          </div>
          <div v-else class="crm-activity__empty">
            <NEmpty :description="`${item.label}暂未接入数据源`" />
            <NButton v-if="item.key === 'lead'" size="small" type="primary" @click="handleLinkLead">关联线索</NButton>
          </div>
        </NTabPane>
      </NTabs>
    </div>

    <!-- 作废活动 -->
    <NModal
      :show="voidShow"
      preset="card"
      style="width: 760px; max-height: 85vh"
      title="作废活动"
      :mask-closable="false"
      @update:show="v => (voidShow = v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="90" size="small">
        <NFormItem label="作废原因">
          <NInput
            :value="voidReason"
            type="textarea"
            :rows="3"
            maxlength="300"
            placeholder="请填写作废原因"
            @update:value="v => (voidReason = v)"
          />
          <NText depth="3" class="crm-activity__hint">已输入{{ voidReason.length }}/300</NText>
        </NFormItem>
      </NForm>
      <NAlert type="warning" :bordered="false" size="small">作废活动需要填写原因</NAlert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="voidShow = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitVoid">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 活动总结 -->
    <NModal
      :show="summaryShow"
      preset="card"
      style="width: 960px; max-height: 85vh"
      title="活动总结"
      :mask-closable="false"
      @update:show="v => (summaryShow = v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="100" size="small">
        <NFormItem label="总结描述：" required>
          <NInput
            :value="summaryForm.content"
            type="textarea"
            :rows="3"
            maxlength="300"
            placeholder="请输入总结描述"
            @update:value="v => (summaryForm.content = v)"
          />
          <NText depth="3" class="crm-activity__hint">已输入{{ summaryForm.content.length }}/300</NText>
        </NFormItem>
        <NFormItem label="实际成本：" required>
          <NInputNumber
            :value="summaryForm.actualCost"
            :show-button="false"
            placeholder="输入金额"
            style="width: 100%"
            @update:value="v => (summaryForm.actualCost = v)"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>
        <NFormItem label="实际收入：" required>
          <NInputNumber
            :value="summaryForm.actualRevenue"
            :show-button="false"
            placeholder="输入金额"
            style="width: 100%"
            @update:value="v => (summaryForm.actualRevenue = v)"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>
        <NFormItem label="上传附件：">
          <NUpload :default-upload="false" :max="1">
            <NButton size="small">选择附件</NButton>
          </NUpload>
          <NText depth="3" class="crm-activity__hint">支持格式：.rar .zip .doc .docx .pdf ，单个文件不能超过20MB</NText>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="summaryShow = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="submitSummary">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </NModal>
</template>

<style scoped>
.crm-activity__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.crm-activity__title {
  margin: 0 0 6px;
  font-size: 16px;
}

.crm-activity__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.crm-activity__section {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 14px;
}

.crm-activity__text {
  margin: 0;
  line-height: 1.8;
}

.crm-activity__hint {
  font-size: 12px;
}
</style>
