<script setup lang="ts">
/**
 * 营销活动详情
 *
 * 20261030-chenweihua：原型《活动详情》在本模块此前只有列表页的行内「详情」弹窗，
 * 弹窗只能放下概况字段，放不下 8 个页签与日志发布，所以补这一页。
 *
 * <p>页签：概况信息 / 总结信息 / 活动日志 / 任务记录 / 相关客户 / 销售线索 / 相关商机 / 相关附件。
 * 其中前四个有真实数据源（fe_crm_campaign、fe_crm_campaign_log、fe_crm_task 的 biz 关联），
 * 后四个库里没有关联表，按模块惯例渲染说明卡，不画空表格。
 *
 * <p>页头动作按后端状态机收窄：锁定 / 作废只对未开始与进行中开放，
 * 已结束 / 已锁定 / 已作废是终态。按钮显隐不替代后端校验，越权仍会被拒。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { changeCrmCampaignStatus, crmCampaignApi, summarizeCrmCampaign } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import { CRM_CAMPAIGN_STATUS_LABEL } from '@/types/api/crms';
import type { CrmCampaign, CrmCampaignCmd, CrmCampaignSummaryCmd } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { formatCrmDate, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import { MARKETING_PERMS } from '@/views/crms/marketing/perms';
import CampaignFormModal from '../components/CampaignFormModal.vue';
import CampaignSummaryModal from './components/CampaignSummaryModal.vue';
import CampaignLogPanel from './components/CampaignLogPanel.vue';
import CampaignOverviewPanel from './components/CampaignOverviewPanel.vue';
import CampaignRelationPanel from './components/CampaignRelationPanel.vue';
import CampaignSummaryPanel from './components/CampaignSummaryPanel.vue';
import CampaignTaskPanel from './components/CampaignTaskPanel.vue';
import { CAMPAIGN_DETAIL_TABS, canLock, canSummarize, canVoid } from './campaignDetail';
import type { CampaignDetailTab } from './campaignDetail';

defineOptions({ name: 'CrmCampaignDetail' });

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const { hasAuth } = useAuth();

/** 详情页取 id：从别的活动跳过来时 query 会变 */
const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const campaign = ref<CrmCampaign | null>(null);
const loading = ref(false);
const submitting = ref(false);
const activeTab = ref<CampaignDetailTab>('overview');

const editShow = ref(false);
const summaryShow = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

const editable = computed(() => hasAuth(MARKETING_PERMS.campaign.edit.code));
const lockable = computed(() => editable.value && canLock(campaign.value));
const voidable = computed(() => editable.value && canVoid(campaign.value));
const summarizable = computed(() => editable.value && canSummarize(campaign.value?.status));

/** 页头副行：时间范围与负责人，详情页第一眼要知道这是哪场活动、谁的 */
const subtitle = computed(() => {
  const target = campaign.value;
  if (!target) return '';
  return [
    `${formatCrmDate(target.startTime)} ~ ${formatCrmDate(target.endTime)}`,
    `负责人：${formatCrmText(target.ownerName)}`,
    `预计成本：${formatCrmMoney(target.budget)}`
  ].join(' ｜ ');
});

async function load(): Promise<void> {
  if (!id.value) return;
  loading.value = true;
  try {
    campaign.value = await crmCampaignApi.detail(id.value);
  } catch {
    campaign.value = null;
  } finally {
    loading.value = false;
  }
}

/** 人员下拉按需加载：只有打开编辑弹窗才需要 */
async function ensureUserOptions(): Promise<void> {
  if (userOptions.value.length) return;
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    userOptions.value = [];
  }
}

function openEdit(): void {
  ensureUserOptions()
    .then(() => {
      editShow.value = true;
    })
    .catch(() => undefined);
}

async function handleSubmit(payload: CrmCampaignCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmCampaignApi.update({ ...payload, id: id.value });
    message.success('已保存');
    editShow.value = false;
    await load();
  } catch {
    // 失败提示由 request 层统一给出
  } finally {
    submitting.value = false;
  }
}

async function handleSummarize(payload: CrmCampaignSummaryCmd): Promise<void> {
  submitting.value = true;
  try {
    await summarizeCrmCampaign(id.value, payload);
    message.success('总结已提交');
    summaryShow.value = false;
    await load();
  } catch {
    // 失败（含「非负责人」）由 request 层提示，弹窗保持打开让用户改正
  } finally {
    submitting.value = false;
  }
}

function confirmStatusAction(target: 'locked' | 'void', title: string, content: string): void {
  dialog.warning({
    title,
    content,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      changeCrmCampaignStatus(id.value, target)
        .then(() => {
          message.success('状态已变更');
          load().catch(() => undefined);
        })
        .catch(() => undefined);
    }
  });
}

function backToList(): void {
  router.push('/crms/marketing/campaign');
}

/** id 变化（从别的活动跳过来）时重建页面状态 */
watch(
  id,
  () => {
    activeTab.value = 'overview';
    load().catch(() => undefined);
  },
  { immediate: true }
);
</script>

<template>
  <CrmPageShell title="活动详情" :description="subtitle || '加载中…'">
    <template #extra>
      <NButton size="small" @click="backToList">返回列表</NButton>
      <NButton v-if="editable" size="small" @click="openEdit">编辑</NButton>
      <NButton v-if="summarizable" size="small" type="primary" @click="summaryShow = true">总结活动</NButton>
      <NButton
        v-if="lockable"
        size="small"
        @click="confirmStatusAction('locked', '锁定活动', '锁定后活动不可再编辑，是否继续？')"
      >
        锁定活动
      </NButton>
      <NButton
        v-if="voidable"
        size="small"
        type="error"
        secondary
        @click="confirmStatusAction('void', '作废活动', '作废后活动不再计入复盘统计且不可恢复，是否继续？')"
      >
        作废活动
      </NButton>
    </template>

    <NSpin :show="loading">
      <NEmpty v-if="!campaign && !loading" description="活动不存在或已删除">
        <template #extra>
          <NButton size="small" @click="backToList">返回列表</NButton>
        </template>
      </NEmpty>
      <template v-if="campaign">
        <div class="campaign-detail__head">
          <h3 class="campaign-detail__name">{{ campaign.campaignName }}</h3>
          <CrmStatusTag :code="campaign.status" :label="CRM_CAMPAIGN_STATUS_LABEL[campaign.status]" />
          <span v-if="campaign.campaignNo" class="campaign-detail__no">编号 {{ campaign.campaignNo }}</span>
        </div>

        <!--
 display-directive=show:lazy：页签首次点开才挂载、后续切回不重建，
             日志草稿与任务翻页位置不会因为切页签被丢掉 
-->
        <NTabs
          :value="activeTab"
          type="line"
          size="small"
          display-directive="show:lazy"
          @update:value="v => (activeTab = v as CampaignDetailTab)"
        >
          <NTabPane v-for="tab in CAMPAIGN_DETAIL_TABS" :key="tab.key" :name="tab.key" :tab="tab.label">
            <CampaignOverviewPanel v-if="tab.key === 'overview'" :campaign="campaign" />
            <CampaignSummaryPanel
              v-else-if="tab.key === 'summary'"
              :campaign="campaign"
              :editable="summarizable"
              @summarize="summaryShow = true"
            />
            <CampaignLogPanel v-else-if="tab.key === 'log'" :campaign-id="campaign.id" :editable="editable" />
            <CampaignTaskPanel v-else-if="tab.key === 'task'" :campaign-id="campaign.id" />
            <CampaignRelationPanel
              v-else-if="tab.key === 'customer'"
              title="相关客户"
              missing="库里没有「活动 ↔ 客户」关联表，无法列出这场活动覆盖了哪些客户。"
              :planned="[
                '活动关联客户名单（含客户类型 / 状态 / 首联系人 / 手机 / 归属）',
                '从活动页直接添加或移除关联客户'
              ]"
            />
            <CampaignRelationPanel
              v-else-if="tab.key === 'lead'"
              title="销售线索"
              missing="库里没有「活动 ↔ 线索」关联表，无法按活动追溯线索来源。"
              :planned="['活动带来的线索清单（含线索状态 / 联系人 / 归属）', '线索转客户后仍可按活动归因']"
            />
            <CampaignRelationPanel
              v-else-if="tab.key === 'opportunity'"
              title="相关商机"
              missing="库里没有「活动 ↔ 商机」关联表，无法按活动核算商机金额。"
              :planned="['活动带来的商机清单（含商机阶段 / 报价总金额）', '按活动统计投放转化与成交金额']"
            />
            <CampaignRelationPanel
              v-else
              title="相关附件"
              missing="活动表没有附件列，也没有活动维度的附件表；本模块的附件目前只挂在跟进记录上。"
              :planned="['上传/预览/下载活动物料（合同、物料图、结案报告）', '按上传人与上传时间检索']"
            />
          </NTabPane>
        </NTabs>
      </template>
    </NSpin>

    <CampaignFormModal
      :show="editShow"
      :campaign="campaign"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (editShow = v)"
      @submit="handleSubmit"
    />
    <CampaignSummaryModal
      :show="summaryShow"
      :campaign="campaign"
      :submitting="submitting"
      @update:show="v => (summaryShow = v)"
      @submit="handleSummarize"
    />
  </CrmPageShell>
</template>

<style scoped>
.campaign-detail__head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}

.campaign-detail__name {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.campaign-detail__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  opacity: 0.55;
}
</style>
