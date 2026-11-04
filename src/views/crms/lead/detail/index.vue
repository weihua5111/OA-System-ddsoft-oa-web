<script setup lang="ts">
/**
 * 线索详情（结构级 1:1 对齐原型《线索详情》）
 *
 * 20261028-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>线索卡片</b>：客户名称 / 线索归属：X / 下次跟进 / 联系人姓名，
 * 卡面上是 删除线索 / 编辑线索 / 客户网络资讯 / 拨打手机 / 写新跟进 / 发送短信 /
 * 转为客户 / 新建任务 / 初步意向。
 *
 * <p><b>页签（7 个，顺序按原型）</b>：概况信息 / 跟进记录 / 任务记录 / 相关附件 /
 * 通话记录 / 短信记录 / 操作日志。
 *
 * <p><b>已知差距</b>：
 * - 「相关附件」挂在跟进记录上（后端附件表是跟进的子表），这里从跟进记录里汇总；
 * - 「初步意向」后端在线索上对应的是意向星级（1~5），下拉改星级即改意向。
 *
 * <p>20261102-chenweihua（BP-12）：
 * - 「操作日志」页签不再是说明卡 —— 后端 `GET /crm/lead/{id}/op-log` 已就绪，
 *   直接渲染日志流水（操作人 / 操作类型 / 操作时间 / 字段名 / 旧值 / 新值 / 备注），
 *   支持日期范围筛选；
 * - 概况信息里的「尊称 / 角色 / 部门职务 / 固定电话 / 传真号码 / 微信账号 / QQ号码」
 *   七个字段此前是写死的「—」，现在接后端真实值（迁移 V20261102_01）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import {
  convertCrmLead,
  crmCallRecordApi,
  crmFollowupApi,
  crmLeadApi,
  crmSmsRecordApi,
  crmTaskApi,
  getCrmLeadOpLog
} from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import { buildOpLogColumns, opLogRowKey } from '@/views/crms/components/opLogColumns';
import CrmLeadFormModal from '@/views/crms/lead/components/CrmLeadFormModal.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import { LEAD_PERMS } from '@/views/crms/lead/perms';
import { FOLLOWUP_PERMS } from '@/views/crms/followup/perms';
import { formatCrmDateTime } from '@/views/crms/utils/date-range';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmBizChangeLog, CrmCallRecord, CrmFollowup, CrmLead, CrmSmsRecord, CrmTask } from '@/types/api/crms';
import LeadInfoPanel from './components/LeadInfoPanel.vue';
import {
  buildLeadCallColumns,
  buildLeadFollowupColumns,
  buildLeadSmsColumns,
  buildLeadTaskColumns
} from './leadDetailColumns';

defineOptions({ name: 'CrmLeadDetail' });

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();

const leadId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

/** 当前页签 */
type LeadTabKey = 'overview' | 'followup' | 'task' | 'attachment' | 'call' | 'sms' | 'oplog';

const tab = ref<LeadTabKey>('overview');

const lead = ref<CrmLead | null>(null);
const loading = ref(false);

/** 跟进记录 */
const followups = ref<CrmFollowup[]>([]);
const followupLoading = ref(false);

/** 任务记录 */
const tasks = ref<CrmTask[]>([]);
const taskLoading = ref(false);

/** 通话记录 */
const callRecords = ref<CrmCallRecord[]>([]);
const callLoading = ref(false);

/** 短信记录 */
const smsRecords = ref<CrmSmsRecord[]>([]);
const smsLoading = ref(false);

/** 操作日志（BP-12） */
const opLogs = ref<CrmBizChangeLog[]>([]);
const opLogLoading = ref(false);
/** 操作日志的日期范围筛选（原型筛选行） */
const opLogRange = ref<[number, number] | null>(null);

/** 编辑弹窗 / 跟进弹窗 */
const formShow = ref(false);
const followupShow = ref(false);

/** 意向星级选项（原型「初步意向」下拉） */
const levelOptions = [1, 2, 3, 4, 5].map(level => ({
  label: `${'★'.repeat(level)}${'☆'.repeat(5 - level)}`,
  value: level
}));

/** 相关附件（挂在跟进记录上） */
const attachments = computed(() =>
  followups.value.flatMap(followup =>
    (followup.attachments ?? []).map(file => ({
      id: `${followup.id}-${file.name}`,
      name: file.name,
      url: file.url,
      uploadTime: followup.followTime,
      creatorName: followup.creatorName ?? '—'
    }))
  )
);

async function loadLead(): Promise<void> {
  if (!leadId.value) return;
  loading.value = true;
  try {
    lead.value = await crmLeadApi.detail(leadId.value);
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空对象。
  } finally {
    loading.value = false;
  }
}

async function loadFollowups(): Promise<void> {
  if (!leadId.value) return;
  followupLoading.value = true;
  try {
    const res = await crmFollowupApi.page({ bizType: 'lead', bizId: leadId.value, pageNum: 1, pageSize: 50 });
    followups.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    followupLoading.value = false;
  }
}

async function loadTasks(): Promise<void> {
  if (!leadId.value) return;
  taskLoading.value = true;
  try {
    const res = await crmTaskApi.page({ bizType: 'lead', bizId: leadId.value, pageNum: 1, pageSize: 50 });
    tasks.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    taskLoading.value = false;
  }
}

async function loadCallRecords(): Promise<void> {
  if (!leadId.value) return;
  callLoading.value = true;
  try {
    const res = await crmCallRecordApi.page({ bizType: 'lead', bizId: leadId.value, pageNum: 1, pageSize: 50 });
    callRecords.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    callLoading.value = false;
  }
}

async function loadSmsRecords(): Promise<void> {
  if (!leadId.value) return;
  smsLoading.value = true;
  try {
    const res = await crmSmsRecordApi.page({ bizType: 'lead', bizId: leadId.value, pageNum: 1, pageSize: 50 });
    smsRecords.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    smsLoading.value = false;
  }
}

/**
 * 取操作日志。
 *
 * 20261102-chenweihua（BP-12）：后端接收的是 `yyyy-MM-dd HH:mm:ss` 字符串，
 * 这里把 NDatePicker 的毫秒时间戳格式化后再发。
 */
async function loadOpLogs(): Promise<void> {
  if (!leadId.value) return;
  opLogLoading.value = true;
  try {
    const range = opLogRange.value;
    const res = await getCrmLeadOpLog(leadId.value, {
      pageNum: 1,
      pageSize: 50,
      timeStart: range ? formatCrmDateTime(range[0]) : null,
      timeEnd: range ? formatCrmDateTime(range[1]) : null
    });
    opLogs.value = res.rows;
  } catch {
    // 20261102-chenweihua：请求层已冒泡，日志列表留空。
    opLogs.value = [];
  } finally {
    opLogLoading.value = false;
  }
}

function handleTabChange(value: string): void {
  tab.value = value as LeadTabKey;
  if (value === 'task') loadTasks().catch(() => undefined);
  if (value === 'call') loadCallRecords().catch(() => undefined);
  if (value === 'sms') loadSmsRecords().catch(() => undefined);
  if (value === 'oplog') loadOpLogs().catch(() => undefined);
}

/* ---------------- 动作 ---------------- */

function handleRemove(): void {
  const target = lead.value;
  if (!target) return;
  dialog.warning({
    title: '删除线索',
    content: `确认删除线索「${target.leadName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmLeadApi.remove(target.id);
        message.success('线索已删除');
        store.bump();
        router.push('/crms/lead/list');
      } catch {
        // 20261028-chenweihua：请求层已冒泡。
      }
    }
  });
}

function handleCall(): void {
  const phone = lead.value?.contactPhone;
  if (!phone) {
    message.warning('该线索没有登记手机号');
    return;
  }
  window.location.href = `tel:${phone}`;
}

function goSms(): void {
  router.push({ path: '/crms/marketing/sms-task', query: { leadId: lead.value?.id ?? '' } });
}

function openFollowup(): void {
  followupShow.value = true;
}

function goTask(): void {
  router.push({ path: '/crms/office/task', query: { bizType: 'lead', bizId: lead.value?.id ?? '' } });
}

function showNews(): void {
  message.info('客户网络资讯还没有数据源，暂时无法展示外部资讯');
}

async function handleConvert(): Promise<void> {
  const target = lead.value;
  if (!target) return;
  try {
    await convertCrmLead(target.id);
    message.success('线索已转为客户');
    store.bump();
    loadLead().catch(() => undefined);
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  }
}

/** 初步意向（对应后端的意向星级） */
async function handleLevelChange(level: number): Promise<void> {
  const target = lead.value;
  if (!target) return;
  try {
    await crmLeadApi.update({ id: target.id, level });
    message.success('初步意向已更新');
    loadLead().catch(() => undefined);
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  }
}

/* ---------------- 列 ---------------- */

const followupColumns = computed(() => buildLeadFollowupColumns());
const taskColumns = computed(() => buildLeadTaskColumns());
const callColumns = computed(() =>
  buildLeadCallColumns({
    onPlay: row => {
      if (!row.recordUrl) {
        message.warning('这条通话记录没有录音文件');
        return;
      }
      window.open(row.recordUrl, '_blank');
    }
  })
);
const smsColumns = computed(() => buildLeadSmsColumns({}));

/** 操作日志列（BP-12） */
const opLogColumns = computed(() => buildOpLogColumns('lead'));

/** 附件表格列 */
const attachmentColumns = computed(() => [
  { title: '附件名称', key: 'name', width: 200 },
  { title: '附件格式', key: 'format', width: 110, render: (row: { name: string }) => row.name.split('.').pop() ?? '—' },
  { title: '文件大小', key: 'size', width: 110, render: () => '—' },
  { title: '上传时间', key: 'uploadTime', width: 170 },
  { title: '上传人员', key: 'creatorName', width: 120 }
]);

/** 行 key */
const followupRowKey = (row: CrmFollowup): string => row.id;
const taskRowKey = (row: CrmTask): string => row.id;
const callRowKey = (row: CrmCallRecord): string => row.id;
const smsRowKey = (row: CrmSmsRecord): string => row.id;
const attachmentRowKey = (row: { id: string }): string => row.id;

watch(leadId, () => {
  lead.value = null;
  followups.value = [];
  loadLead().catch(() => undefined);
  loadFollowups().catch(() => undefined);
});

onMounted(() => {
  loadLead().catch(() => undefined);
  loadFollowups().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell
    :title="lead?.customerName || lead?.leadName || '线索详情'"
    description="线索的资料、跟进与通话短信记录都集中在这里。"
  >
    <template #extra>
      <NButton size="small" @click="router.push('/crms/lead/list')">返回列表</NButton>
    </template>

    <!--
      原型的线索卡片
      20261104-chenweihua：crm-detail-header-card 让这张概览卡按内容高度走，
      不被 global.css 的 `.page-host > div > div > div > .n-card { flex:1 }` 撑高
      （否则卡片被拉高，页签表格被顶下去，中间凭空一大块空白）。
    -->
    <NCard class="crm-lead-detail__card crm-detail-header-card" size="small">
      <div class="crm-lead-detail__head">
        <div class="crm-lead-detail__identity">
          <h3 class="crm-lead-detail__name">{{ lead?.customerName || lead?.leadName || '—' }}</h3>
          <NText depth="3">线索归属：{{ lead?.ownerName ?? '—' }}</NText>
          <NText depth="3">下次跟进：{{ lead?.nextFollowupTime ?? '—' }}</NText>
          <NText depth="3">联系人姓名：{{ lead?.contactName ?? '—' }}</NText>
        </div>
        <NSpace :size="8" align="center" :wrap="true">
          <NButton v-if="hasAuth(LEAD_PERMS.remove.code)" size="small" @click="handleRemove">删除线索</NButton>
          <NButton v-if="hasAuth(LEAD_PERMS.edit.code)" size="small" @click="formShow = true">编辑线索</NButton>
          <NButton size="small" @click="showNews">客户网络资讯</NButton>
          <NButton size="small" @click="handleCall">拨打手机</NButton>
          <NButton v-if="hasAuth(FOLLOWUP_PERMS.add.code)" size="small" type="primary" @click="openFollowup">
            写新跟进
          </NButton>
          <NButton size="small" @click="goSms">发送短信</NButton>
          <NButton v-if="hasAuth(LEAD_PERMS.convert.code)" size="small" @click="handleConvert">转为客户</NButton>
          <NButton size="small" @click="goTask">新建任务</NButton>
          <NSelect
            :value="lead?.level ?? null"
            :options="levelOptions"
            class="crm-lead-detail__level"
            placeholder="初步意向"
            @update:value="
              (v: number | null) => {
                if (v) handleLevelChange(v);
              }
            "
          />
        </NSpace>
      </div>
    </NCard>

    <NTabs :value="tab" type="line" @update:value="handleTabChange">
      <NTabPane name="overview" tab="概况信息">
        <LeadInfoPanel :lead="lead" :followups="followups" :loading="followupLoading" @write-followup="openFollowup" />
      </NTabPane>

      <NTabPane name="followup" tab="跟进记录">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="followupColumns"
          :data="followups"
          :loading="followupLoading"
          :row-key="followupRowKey"
          :scroll-x="crmScrollX(followupColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无跟进记录" size="small" />
          </template>
        </NDataTable>
      </NTabPane>

      <NTabPane name="task" tab="任务记录">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="taskColumns"
          :data="tasks"
          :loading="taskLoading"
          :row-key="taskRowKey"
          :scroll-x="crmScrollX(taskColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无任务记录" size="small" />
          </template>
        </NDataTable>
      </NTabPane>

      <NTabPane name="attachment" tab="相关附件">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="attachmentColumns"
          :data="attachments"
          :row-key="attachmentRowKey"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无相关附件" size="small" />
          </template>
        </NDataTable>
      </NTabPane>

      <NTabPane name="call" tab="通话记录">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="callColumns"
          :data="callRecords"
          :loading="callLoading"
          :row-key="callRowKey"
          :scroll-x="crmScrollX(callColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无通话记录" size="small" />
          </template>
        </NDataTable>
      </NTabPane>

      <NTabPane name="sms" tab="短信记录">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="smsColumns"
          :data="smsRecords"
          :loading="smsLoading"
          :row-key="smsRowKey"
          :scroll-x="crmScrollX(smsColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无短信记录" size="small" />
          </template>
        </NDataTable>
      </NTabPane>

      <NTabPane name="oplog" tab="操作日志">
        <NSpace class="crm-lead-detail__oplog-filter" :size="8" align="center">
          <NDatePicker
            :value="opLogRange"
            type="daterange"
            clearable
            placeholder="选择日期范围"
            style="width: 240px"
            @update:value="
              v => {
                opLogRange = v;
                loadOpLogs().catch(() => undefined);
              }
            "
          />
        </NSpace>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="opLogColumns"
          :data="opLogs"
          :loading="opLogLoading"
          :row-key="opLogRowKey"
          :scroll-x="crmScrollX(opLogColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无操作日志" size="small" />
          </template>
        </NDataTable>
      </NTabPane>
    </NTabs>

    <CrmLeadFormModal
      :show="formShow"
      :lead="lead"
      @update:show="v => (formShow = v)"
      @saved="
        () => {
          loadLead().catch(() => undefined);
        }
      "
    />

    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="lead"
      :biz-id="lead?.id ?? ''"
      :biz-name="lead?.leadName ?? ''"
      @update:show="v => (followupShow = v)"
      @saved="
        () => {
          loadFollowups().catch(() => undefined);
        }
      "
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-lead-detail__card {
  margin-bottom: 12px;
}

.crm-lead-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.crm-lead-detail__identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.crm-lead-detail__name {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.crm-lead-detail__level {
  width: 130px;
}

.crm-lead-detail__oplog-filter {
  margin-bottom: 8px;
}
</style>
