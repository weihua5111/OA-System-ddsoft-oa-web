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
 * - 「下次跟进」联系人表上没有这一列（跟进时间挂在客户的跟进记录上），
 *   字段位保留并显示「—」；
 * - 「尊称 / 固定电话 / 传真号码 / QQ 号码 / 所在地区 / 详细地址」六个字段联系人表上没有，
 *   概况信息里保留字段位显示「—」；
 * - 联系人动态取的是该联系人所属客户的跟进记录（后端跟进表挂客户 / 线索 / 商机 / 订单，
 *   联系人名下没有单独的跟进流水），页面上写明。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmContactApi, crmFollowupApi, crmOpportunityApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmContactFormModal from '@/views/cmrs/contact/components/CrmContactFormModal.vue';
import CrmFollowupFormModal from '@/views/cmrs/followup/components/CrmFollowupFormModal.vue';
import { CONTACT_PERMS } from '@/views/cmrs/contact/perms';
import { FOLLOWUP_PERMS } from '@/views/cmrs/followup/perms';
import type { CrmContact, CrmFollowup, CrmOpportunity } from '@/types/api/cmrs';
import ContactInfoPanel from './components/ContactInfoPanel.vue';
import {
  CRM_CONTACT_OPPORTUNITY_SCROLL_X,
  CRM_CONTACT_RELATED_SCROLL_X,
  buildContactOpportunityColumns,
  buildContactRelatedColumns
} from './contactDetailColumns';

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

/** 当前页签：概况信息 / 商机记录 / 相关联系人 */
type ContactTabKey = 'overview' | 'opportunity' | 'related';

const tab = ref<ContactTabKey>('overview');
const contact = ref<CrmContact | null>(null);
const loading = ref(false);

/** 商机记录 */
const opportunities = ref<CrmOpportunity[]>([]);
const opportunityLoading = ref(false);

/** 相关联系人 */
const relatedContacts = ref<CrmContact[]>([]);
const relatedLoading = ref(false);

/** 跟进记录（该联系人所属客户的） */
const followups = ref<CrmFollowup[]>([]);
const followupLoading = ref(false);

/** 编辑弹窗 */
const formShow = ref(false);
const followupShow = ref(false);

async function loadContact(): Promise<void> {
  if (!contactId.value) return;
  loading.value = true;
  try {
    contact.value = await crmContactApi.detail(contactId.value);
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
  const customerId = contact.value?.customerId;
  if (!customerId) return;
  followupLoading.value = true;
  try {
    const res = await crmFollowupApi.page({
      bizType: 'customer',
      bizId: customerId,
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
        router.push('/cmrs/contact/list');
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
    path: '/cmrs/marketing/sms-task',
    query: { contactId: contact.value?.id ?? '' }
  });
}

function openFollowup(): void {
  followupShow.value = true;
}

function goOpportunity(): void {
  router.push({
    path: '/cmrs/opportunity/list',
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
    onDetail: row => router.push({ path: '/cmrs/opportunity/detail', query: { id: row.id } }),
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
        path: '/cmrs/marketing/sms-task',
        query: { contactId: row.id }
      }),
    onDetail: row => router.push({ path: '/cmrs/contact/detail', query: { id: row.id } }),
    onRemove: hasAuth(CONTACT_PERMS.remove.code) ? row => handleRelatedRemove(row) : undefined
  })
);

/** 商机记录行 key */
const opportunityRowKey = (row: CrmOpportunity): string => row.id;

/** 相关联系人行 key */
const relatedRowKey = (row: CrmContact): string => row.id;

watch(contactId, () => {
  contact.value = null;
  followups.value = [];
  loadContact().catch(() => undefined);
});

onMounted(() => {
  loadContact().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="contact?.contactName ?? '联系人详情'" description="联系人的资料、关联客户与商机都集中在这里。">
    <template #extra>
      <NButton size="small" @click="router.push('/cmrs/contact/list')">返回列表</NButton>
    </template>

    <!-- 原型的联系人卡片 -->
    <NCard class="crm-contact-detail__card" size="small">
      <div class="crm-contact-detail__head">
        <div class="crm-contact-detail__identity">
          <h3 class="crm-contact-detail__name">{{ contact?.contactName ?? '—' }}</h3>
          <NText depth="3">下次跟进：—</NText>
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
          :loading="followupLoading"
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
          :scroll-x="CRM_CONTACT_OPPORTUNITY_SCROLL_X"
          remote
          :pagination="false"
        >
          <template #empty>
            <NEmpty description="暂无商机记录" size="small" />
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
          :scroll-x="CRM_CONTACT_RELATED_SCROLL_X"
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
      biz-type="customer"
      :biz-id="contact?.customerId ?? ''"
      :biz-name="contact?.customerName ?? ''"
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
