<script setup lang="ts">
/**
 * 联系人详情（结构级 1:1 对齐原型《联系人详情》）
 *
 * 20261028-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>联系人卡片</b>：姓名 / 下次跟进 / 手机号码 / 关联客户，
 * 卡面上是 编辑联系人 / 删除联系人 / 拨打手机 / 发送短信 / 跟进记录 / 添加商机 / 写新跟进。
 *
 * <p><b>页签（3 个，顺序按原型）</b>：概况信息 / 商机记录 / 相关联系人。
 *
 * <p><b>已知差距</b>：
 * - 「尊称 / 固定电话 / 传真号码 / QQ 号码 / 所在地区 / 详细地址」六个字段此前联系人表上没有，
 *   概况信息里保留字段位显示「—」；
 * - 联系人动态此前取的是该联系人**所属客户**的跟进记录（后端跟进表挂客户 / 线索 / 商机 / 订单，
 *   联系人名下没有单独的跟进流水），同一个客户下三个联系人会看到一模一样的动态。
 *
 * <p>20261102-chenweihua（BP-12）：
 * - 那六个字段已由迁移 V20261102_01 补上，概况信息接真实值；
 * - 跟进可以直接挂在联系人名下（bizType='contact'），
 *   联系人动态只显示与**这个联系人**相关的跟进；
 * - 联系人动态额外合并「资料变更」条目（后端 `GET /crm/contact/{id}/op-log`），
 *   原型上的「只看跟进」复选框就是用来在这两类条目之间切换的。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { NButton, useDialog, useMessage } from 'naive-ui';
import {
  crmContactApi,
  crmFollowupApi,
  crmOpportunityApi,
  crmTaskApi,
  finishCrmTask,
  getCrmContactOpLog
} from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmContactFormModal from '@/views/crms/contact/components/CrmContactFormModal.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import { CONTACT_PERMS } from '@/views/crms/contact/perms';
import { FOLLOWUP_PERMS } from '@/views/crms/followup/perms';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmBizChangeLog, CrmContact, CrmFollowup, CrmOpportunity, CrmTask } from '@/types/api/crms';
import ContactInfoPanel from './components/ContactInfoPanel.vue';
import { buildContactOpportunityColumns, buildContactRelatedColumns } from './contactDetailColumns';

defineOptions({ name: 'CrmContactDetail' });

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();

const contactId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

/** 当前页签：概况信息 / 商机记录 / 任务记录 / 相关联系人 */
type ContactTabKey = 'overview' | 'opportunity' | 'task' | 'related';

const tab = ref<ContactTabKey>('overview');
const contact = ref<CrmContact | null>(null);
const loading = ref(false);

/** 商机记录 */
const opportunities = ref<CrmOpportunity[]>([]);
const opportunityLoading = ref(false);

/** 相关联系人 */
const relatedContacts = ref<CrmContact[]>([]);
const relatedLoading = ref(false);

/** 跟进记录（这个联系人名下的） */
const followups = ref<CrmFollowup[]>([]);
const followupLoading = ref(false);

/** 资料变更流水（BP-12：联系人动态的第二类条目） */
const opLogs = ref<CrmBizChangeLog[]>([]);
const opLogLoading = ref(false);

/** 编辑弹窗 */
const formShow = ref(false);
const followupShow = ref(false);

async function loadContact(): Promise<void> {
  if (!contactId.value) return;
  loading.value = true;
  try {
    contact.value = await crmContactApi.detail(contactId.value);
    // 20261030-chenweihua：任务挂在客户上，取任务要等联系人（拿客户 id）回来
    await loadTasks();
    // 20261102-chenweihua（BP-12）：资料变更流水与跟进一起进「联系人动态」
    await loadOpLogs();
    await loadFollowups();
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空对象。
  } finally {
    loading.value = false;
  }
}

async function loadOpportunities(): Promise<void> {
  const customerId = contact.value?.customerId;
  if (!customerId) return;
  opportunityLoading.value = true;
  try {
    const res = await crmOpportunityApi.page({ customerId, pageNum: 1, pageSize: 50 });
    opportunities.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    opportunityLoading.value = false;
  }
}

async function loadRelatedContacts(): Promise<void> {
  const customerId = contact.value?.customerId;
  if (!customerId) return;
  relatedLoading.value = true;
  try {
    const res = await crmContactApi.page({ customerId, pageNum: 1, pageSize: 50 });
    relatedContacts.value = res.rows.filter(item => item.id !== contact.value?.id);
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    relatedLoading.value = false;
  }
}

async function loadFollowups(): Promise<void> {
  const id = contactId.value;
  if (!id) return;
  followupLoading.value = true;
  try {
    // 20261102-chenweihua（BP-12）：跟进挂在**联系人**名下（bizType='contact'），
    // 不再取所属客户的全部跟进 —— 同一客户下三个联系人会看到一模一样的动态。
    const res = await crmFollowupApi.page({
      bizType: 'contact',
      bizId: id,
      pageNum: 1,
      pageSize: 50
    });
    followups.value = res.rows;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    followupLoading.value = false;
  }
}

/** 取资料变更流水（BP-12） */
async function loadOpLogs(): Promise<void> {
  const id = contactId.value;
  if (!id) return;
  opLogLoading.value = true;
  try {
    const res = await getCrmContactOpLog(id, { pageNum: 1, pageSize: 50 });
    opLogs.value = res.rows;
  } catch {
    // 20261102-chenweihua：请求层已冒泡，流水列表留空。
    opLogs.value = [];
  } finally {
    opLogLoading.value = false;
  }
}

function handleTabChange(value: string): void {
  tab.value = value as ContactTabKey;
  if (value === 'opportunity') loadOpportunities().catch(() => undefined);
  if (value === 'related') loadRelatedContacts().catch(() => undefined);
}

/* ---------------- 动作 ---------------- */

function openEdit(): void {
  formShow.value = true;
}

function handleRemove(): void {
  const target = contact.value;
  if (!target) return;
  dialog.warning({
    title: '删除联系人',
    content: `确认删除联系人「${target.contactName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmContactApi.remove(target.id);
        message.success('联系人已删除');
        store.bump();
        router.push('/crms/contact/list');
      } catch {
        // 20261028-chenweihua：请求层已冒泡。
      }
    }
  });
}

function handleCall(): void {
  const phone = contact.value?.phone;
  if (!phone) {
    message.warning('该联系人没有登记手机号');
    return;
  }
  window.location.href = `tel:${phone}`;
}

function goSms(): void {
  router.push({
    path: '/crms/marketing/sms-task',
    query: { contactId: contact.value?.id ?? '' }
  });
}

function openFollowup(): void {
  followupShow.value = true;
}

function goOpportunity(): void {
  router.push({
    path: '/crms/opportunity/list',
    query: { customerId: contact.value?.customerId ?? '' }
  });
}

function handleRelatedRemove(row: CrmContact): void {
  dialog.warning({
    title: '删除联系人',
    content: `确认删除联系人「${row.contactName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmContactApi.remove(row.id);
        message.success('联系人已删除');
        store.bump();
        loadRelatedContacts().catch(() => undefined);
      } catch {
        // 20261028-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 删除该联系人名下的商机 */
function handleOpportunityRemove(row: CrmOpportunity): void {
  dialog.warning({
    title: '删除商机',
    content: `确认删除商机「${row.oppName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmOpportunityApi.remove(row.id);
        message.success('商机已删除');
        store.bump();
        loadOpportunities().catch(() => undefined);
      } catch {
        // 20261028-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 列 ---------------- */

const opportunityColumns = computed(() =>
  buildContactOpportunityColumns({
    onDetail: row => router.push({ path: '/crms/opportunity/detail', query: { id: row.id } }),
    onRemove: row => handleOpportunityRemove(row)
  })
);

const relatedColumns = computed(() =>
  buildContactRelatedColumns({
    onCall: row => {
      if (!row.phone) {
        message.warning('该联系人没有登记手机号');
        return;
      }
      window.location.href = `tel:${row.phone}`;
    },
    onSms: row =>
      router.push({
        path: '/crms/marketing/sms-task',
        query: { contactId: row.id }
      }),
    onDetail: row => router.push({ path: '/crms/contact/detail', query: { id: row.id } }),
    onRemove: hasAuth(CONTACT_PERMS.remove.code) ? row => handleRelatedRemove(row) : undefined
  })
);

/** 商机记录行 key */
const opportunityRowKey = (row: CrmOpportunity): string => row.id;

/** 相关联系人行 key */
const relatedRowKey = (row: CrmContact): string => row.id;

/* ---------------- 任务记录 ---------------- */

/** 该联系人所属客户名下的任务（后端没有「联系人—任务」关系） */
const tasks = ref<CrmTask[]>([]);
const taskLoading = ref(false);

/** 取任务 */
async function loadTasks(): Promise<void> {
  const customerId = contact.value?.customerId;
  if (!customerId) {
    tasks.value = [];
    return;
  }
  taskLoading.value = true;
  try {
    const res = await crmTaskApi.page({ bizType: 'customer', bizId: customerId, pageNum: 1, pageSize: 50 });
    tasks.value = res.rows;
  } catch {
    // 20261030-chenweihua：请求层已冒泡，任务列表留空。
    tasks.value = [];
  } finally {
    taskLoading.value = false;
  }
}

/** 任务列 */
const taskColumns = computed<DataTableColumns<CrmTask>>(() => [
  { title: '任务标题', key: 'title', width: 180, ellipsis: { tooltip: true } },
  { title: '开始时间', key: 'startTime', width: 170 },
  { title: '负责人员', key: 'ownerName', width: 120 },
  { title: '任务状态', key: 'status', width: 100 },
  {
    title: '操作',
    key: 'action',
    width: 120,
    render: (row: CrmTask) =>
      h(
        NButton,
        {
          size: 'small',
          text: true,
          type: 'primary',
          disabled: row.status === 'finished' || row.status === 'cancelled',
          onClick: () => handleFinishTask(row)
        },
        { default: () => '设为已完成' }
      )
  }
]);

/** 任务行键 */
const taskRowKey = (row: CrmTask): string => row.id;

/**
 * 设为已完成。
 *
 * @param row 任务
 */
async function handleFinishTask(row: CrmTask): Promise<void> {
  try {
    await finishCrmTask(row.id);
    message.success('任务已设为已完成');
    await loadTasks();
  } catch {
    // 20261030-chenweihua：请求层已冒泡。
  }
}

watch(contactId, () => {
  contact.value = null;
  followups.value = [];
  opLogs.value = [];
  tasks.value = [];
  loadContact().catch(() => undefined);
});

onMounted(() => {
  loadContact().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="contact?.contactName ?? '联系人详情'" description="联系人的资料、关联客户与商机都集中在这里。">
    <template #extra>
      <NButton size="small" @click="router.push('/crms/contact/list')">返回列表</NButton>
    </template>

    <!--
      原型的联系人卡片
      20261104-chenweihua：crm-detail-header-card 让这张概览卡按内容高度走，
      不被 global.css 的 `.page-host > div > div > div > .n-card { flex:1 }` 撑高
      （否则卡片被拉高，页签表格被顶下去，中间凭空一大块空白）。
    -->
    <NCard class="crm-contact-detail__card crm-detail-header-card" size="small">
      <div class="crm-contact-detail__head">
        <div class="crm-contact-detail__identity">
          <h3 class="crm-contact-detail__name">{{ contact?.contactName ?? '—' }}</h3>
          <NText depth="3">下次跟进：{{ contact?.nextFollowupTime ?? '—' }}</NText>
          <NText depth="3">手机号码：{{ contact?.phone ?? '—' }}</NText>
          <NText depth="3">关联客户：{{ contact?.customerName ?? '—' }}</NText>
        </div>
        <NSpace :size="8" align="center" :wrap="true">
          <NButton v-if="hasAuth(CONTACT_PERMS.edit.code)" size="small" @click="openEdit">编辑联系人</NButton>
          <NButton v-if="hasAuth(CONTACT_PERMS.remove.code)" size="small" @click="handleRemove">删除联系人</NButton>
          <NButton size="small" @click="handleCall">拨打手机</NButton>
          <NButton size="small" @click="goSms">发送短信</NButton>
          <NButton size="small" @click="tab = 'overview'">跟进记录</NButton>
          <NButton size="small" @click="goOpportunity">添加商机</NButton>
          <NButton v-if="hasAuth(FOLLOWUP_PERMS.add.code)" size="small" type="primary" @click="openFollowup">
            写新跟进
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <NTabs :value="tab" type="line" @update:value="handleTabChange">
      <NTabPane name="overview" tab="概况信息">
        <ContactInfoPanel
          :contact="contact"
          :followups="followups"
          :op-logs="opLogs"
          :loading="followupLoading"
          :op-log-loading="opLogLoading"
          @write-followup="openFollowup"
        />
      </NTabPane>

      <NTabPane name="opportunity" tab="商机记录">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="opportunityColumns"
          :data="opportunities"
          :loading="opportunityLoading"
          :row-key="opportunityRowKey"
          :scroll-x="crmScrollX(opportunityColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无商机记录" size="small" />
          </template>
        </NDataTable>
      </NTabPane>

      <NTabPane name="task" tab="任务记录">
        <NAlert type="info" :bordered="false" size="small" class="crm-contact-detail__tip">
          后端任务表挂在客户 / 线索 / 商机 / 订单上，没有「联系人—任务」关系； 这里取的是该联系人所属客户名下的任务。
        </NAlert>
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

      <NTabPane name="related" tab="相关联系人">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="relatedColumns"
          :data="relatedContacts"
          :loading="relatedLoading"
          :row-key="relatedRowKey"
          :scroll-x="crmScrollX(relatedColumns)"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无相关联系人" size="small" />
          </template>
        </NDataTable>
      </NTabPane>
    </NTabs>

    <CrmContactFormModal
      :show="formShow"
      :contact="contact"
      @update:show="v => (formShow = v)"
      @saved="
        () => {
          loadContact().catch(() => undefined);
        }
      "
    />

    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="contact"
      :biz-id="contact?.id ?? ''"
      :biz-name="contact?.contactName ?? ''"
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
.crm-contact-detail__card {
  margin-bottom: 12px;
}

.crm-contact-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.crm-contact-detail__identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.crm-contact-detail__name {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
</style>
