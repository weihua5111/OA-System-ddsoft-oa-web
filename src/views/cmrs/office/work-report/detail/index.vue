<script setup lang="ts">
/**
 * 工作报告详情（结构级 1:1 对齐原型《报告详情》）
 *
 * 20261027-chenweihua：原型的骨架是：
 * 标题（报告标题 + 提交人 + 批阅状态）/ 批阅人员 + 抄送人员 /
 * 数据统计（7 个统计块）/ 工作总结 / 工作计划 / 相关附件 / 相关图片 / 批阅记录。
 * 动作区是「编辑报告 / 删除报告」。
 *
 * <p>20261027-chenweihua：**后端缺口**（都写在了页面上，不塞假数据）：
 * - 报告表没有「阅报人 / 抄送人」字段 ⇒ 批阅人员、抄送人员显示「—」；
 * - 没有工作报告维度的统计端点 ⇒ 数据统计 7 个块显示「—」；
 * - 没有报告附件 / 图片 / 批阅留言三张表 ⇒ 三个区展示空态并说明。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import WorkReportFormModal from '@/views/cmrs/office/components/WorkReportFormModal.vue';
import { WORK_REPORT_PERMS } from '@/views/cmrs/office/perms';
import { CRM_WORK_REPORT_TYPE_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmWorkReport, CrmWorkReportCmd } from '@/types/api/cmrs';

defineOptions({ name: 'CrmOfficeWorkReportDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();

const loading = ref(false);
const submitting = ref(false);
const report = ref<CrmWorkReport | null>(null);
const formShow = ref(false);

/** 报告 id：列表页用 query.id 带过来 */
const reportId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

/** 标题：报告标题 + 提交人（原型是「2019-04 工作月报 (赵小刚)」这种写法） */
const reportTitle = computed(() => {
  if (!report.value) return '报告详情';
  const name = report.value.submitterName ? ` (${report.value.submitterName})` : '';
  return `${report.value.title}${name}`;
});

/** 批阅状态文案（原型是「已批阅 / 未批阅」） */
const approveLabel = computed(() => (report.value?.status === 'read' ? '已批阅' : '未批阅'));

const typeLabel = computed(() => crmLabel(CRM_WORK_REPORT_TYPE_LABEL, report.value?.reportType));

/** 数据统计的 7 个块（原型顺序） */
const statItems = computed(() => [
  { label: '新增客户', value: '—' },
  { label: '新增线索', value: '—' },
  { label: '新增商机', value: '—' },
  { label: '新增联系人', value: '—' },
  { label: '新增订单', value: '—' },
  { label: '跟进次数', value: '—' },
  { label: '处理工单', value: '—' }
]);

async function loadData(): Promise<void> {
  if (!reportId.value) return;
  loading.value = true;
  try {
    report.value = await crmWorkReportApi.detail(reportId.value);
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    loading.value = false;
  }
}

async function submitForm(payload: CrmWorkReportCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmWorkReportApi.update(payload);
    message.success('工作报告已更新');
    formShow.value = false;
    store.bump();
    await loadData();
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(): void {
  const target = report.value;
  if (!target) return;
  dialog.warning({
    title: '删除工作报告',
    content: `确认删除报告「${target.title}」？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmWorkReportApi.remove(target.id);
        message.success('工作报告已删除');
        store.bump();
        router.push('/cmrs/office/work-report');
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

function goBack(): void {
  router.push('/cmrs/office/work-report');
}

watch(
  () => reportId.value,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="报告详情" :description="report?.reportNo ? `报告编号 ${report.reportNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
      <NButton
        v-if="hasAuth(WORK_REPORT_PERMS.edit.code) && report && report.status !== 'read'"
        size="small"
        @click="formShow = true"
      >
        编辑报告
      </NButton>
      <NButton v-if="hasAuth(WORK_REPORT_PERMS.remove.code)" size="small" type="error" @click="handleRemove">
        删除报告
      </NButton>
    </template>

    <NSpin :show="loading">
      <NCard size="small" class="crm-work-report-detail__card">
        <NSpace align="center" justify="space-between" class="crm-work-report-detail__head">
          <NSpace align="center">
            <span class="crm-work-report-detail__title">{{ reportTitle }}</span>
            <CrmStatusTag :code="report?.status ?? ''" :label="approveLabel" />
          </NSpace>
          <NText depth="3">{{ typeLabel }} · 提交于 {{ formatCrmDateTime(report?.submitTime) }}</NText>
        </NSpace>
        <NDescriptions :column="2" label-placement="left" bordered size="small" class="crm-work-report-detail__desc">
          <NDescriptionsItem label="批阅人员">—</NDescriptionsItem>
          <NDescriptionsItem label="抄送人员">—</NDescriptionsItem>
        </NDescriptions>
        <NAlert type="info" :bordered="false" size="small" class="crm-work-report-detail__tip">
          报告表没有「阅报人 / 抄送人」字段，批阅人与抄送人暂显示「—」（随 BP 包补字段后自动回填）。
        </NAlert>
      </NCard>

      <NCard title="数据统计" size="small" class="crm-work-report-detail__card">
        <div class="crm-work-report-detail__stats">
          <NStatistic v-for="item in statItems" :key="item.label" :label="item.label" :value="item.value" />
        </div>
        <NAlert type="info" :bordered="false" size="small" class="crm-work-report-detail__tip">
          后端没有工作报告维度的统计端点，这 7 个块暂显示「—」（随 BP 包补齐统计接口后自动回填）。
        </NAlert>
      </NCard>

      <NCard title="工作总结" size="small" class="crm-work-report-detail__card">
        <NText v-if="report?.workSummary">{{ report.workSummary }}</NText>
        <NEmpty v-else description="暂无工作总结" size="small" />
      </NCard>

      <NCard title="工作计划" size="small" class="crm-work-report-detail__card">
        <NText v-if="report?.workPlan">{{ report.workPlan }}</NText>
        <NEmpty v-else description="暂无工作计划" size="small" />
      </NCard>

      <NCard title="相关附件" size="small" class="crm-work-report-detail__card">
        <NEmpty description="暂无相关附件" size="small" />
        <NAlert type="info" :bordered="false" size="small" class="crm-work-report-detail__tip">
          报告附件表尚未建立，暂时没有可展示的附件（随 BP 包补表后自动回填）。
        </NAlert>
      </NCard>

      <NCard title="相关图片" size="small" class="crm-work-report-detail__card">
        <NEmpty description="暂无相关图片" size="small" />
      </NCard>

      <NCard title="批阅记录" size="small" class="crm-work-report-detail__card">
        <NEmpty description="暂无批阅记录" size="small" />
        <NAlert type="info" :bordered="false" size="small" class="crm-work-report-detail__tip">
          批阅留言表尚未建立，暂时无法记录批阅意见（随 BP 包补表后自动回填）。
        </NAlert>
      </NCard>

      <NCard title="报告信息" size="small" class="crm-work-report-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem label="报告标题">{{ formatCrmText(report?.title) }}</NDescriptionsItem>
          <NDescriptionsItem label="报告类型">{{ typeLabel }}</NDescriptionsItem>
          <NDescriptionsItem label="提交人员">{{ formatCrmText(report?.submitterName) }}</NDescriptionsItem>
          <NDescriptionsItem label="提交时间">{{ formatCrmDateTime(report?.submitTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="周期起">{{ formatCrmDateTime(report?.periodStart) }}</NDescriptionsItem>
          <NDescriptionsItem label="周期止">{{ formatCrmDateTime(report?.periodEnd) }}</NDescriptionsItem>
        </NDescriptions>
      </NCard>
    </NSpin>

    <WorkReportFormModal
      :show="formShow"
      :work-report="report"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-work-report-detail__card {
  margin-bottom: 12px;
}

.crm-work-report-detail__head {
  margin-bottom: 12px;
}

.crm-work-report-detail__title {
  font-size: 16px;
  font-weight: 600;
}

.crm-work-report-detail__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
}

.crm-work-report-detail__tip {
  margin-top: 12px;
}
</style>
