<script setup lang="ts">
/**
 * 伙伴 360° 详情页 —— 静态数据版
 */
import { computed, h } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NGi,
  NGrid,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  PARTNER_LEVEL_LABEL,
  PARTNER_ROLE_LABEL,
  PARTNER_STATUS_LABEL,
  type PartnerBankAccount,
  type PartnerContact,
  type PartnerQualification,
  partners
} from '../../mock';

defineOptions({ name: 'PartnerMdmDetail' });

const route = useRoute();
const router = useRouter();

const partner = computed(() => {
  const id = route.query.id as string;
  return partners.find(p => p.id === id) ?? partners[0];
});

const contactColumns: DataTableColumns<PartnerContact> = [
  { title: '姓名', key: 'name' },
  { title: '职务', key: 'title' },
  { title: '手机', key: 'phone' },
  { title: '邮箱', key: 'email' },
  {
    title: '默认',
    key: 'isDefault',
    render: row => (row.isDefault ? '✓' : '—')
  }
];

const bankColumns: DataTableColumns<PartnerBankAccount> = [
  { title: '开户行', key: 'bankName' },
  { title: '账户名', key: 'accountName' },
  { title: '账号', key: 'accountNo' },
  {
    title: '默认',
    key: 'isDefault',
    render: row => (row.isDefault ? '✓' : '—')
  }
];

const qualColumns: DataTableColumns<PartnerQualification> = [
  { title: '证照类型', key: 'type' },
  { title: '证照编号', key: 'certNo' },
  { title: '到期日期', key: 'expireDate' },
  {
    title: '状态',
    key: 'status',
    render: row => {
      const map = { valid: '有效', expiring: '即将到期', expired: '已过期' };
      const typeMap = { valid: 'success', expiring: 'warning', expired: 'error' } as const;
      return h(NTag, { size: 'small', type: typeMap[row.status], bordered: false }, () => map[row.status]);
    }
  }
];

function goBack() {
  router.push('/partner/mdm/list');
}
</script>

<template>
  <div class="partner-detail">
    <!-- 头部概览 -->
    <NCard :bordered="false" size="small">
      <div class="detail-header">
        <div>
          <div class="detail-title-row">
            <h2 class="detail-name">{{ partner.name }}</h2>
            <NTag size="small" :type="partner.status === 'active' ? 'success' : 'default'" :bordered="false">
              {{ PARTNER_STATUS_LABEL[partner.status] }}
            </NTag>
            <NTag size="small" type="info" :bordered="false">{{ PARTNER_LEVEL_LABEL[partner.level] }}</NTag>
          </div>
          <div class="detail-meta">
            <span>编号：{{ partner.code }}</span>
            <span>统一社会信用代码：{{ partner.creditCode }}</span>
            <span>负责人：{{ partner.ownerName }}（{{ partner.ownerDept }}）</span>
          </div>
          <div class="detail-tags">
            <NTag v-for="r in partner.roles" :key="r" size="small" type="primary" :bordered="false" class="detail-tag">
              {{ PARTNER_ROLE_LABEL[r] }}
            </NTag>
            <NTag v-for="t in partner.tags" :key="t" size="small" dashed class="detail-tag">{{ t }}</NTag>
          </div>
        </div>
        <NButton size="small" @click="goBack">返回列表</NButton>
      </div>
    </NCard>

    <!-- 交易汇总 -->
    <NGrid :cols="4" :x-gap="12" :y-gap="12">
      <NGi>
        <NCard :bordered="false" size="small">
          <!--
            20261114-chenweihua：单位「元」原先写成了 NCard 的 suffix 槽（NCard 无此槽，内容其实没渲染出来），
            改挂到 NStatistic 的 suffix 槽，单位与数值同行显示，与原意一致。
          -->
          <NStatistic label="累计采购额" :value="partner.totalPurchase" :precision="0">
            <template #suffix>元</template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small">
          <NStatistic label="累计销售额" :value="partner.totalSales" :precision="0">
            <template #suffix>元</template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small">
          <NStatistic label="绩效评分" :value="partner.performance" />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small">
          <NStatistic
            label="合作年限"
            :value="new Date().getFullYear() - new Date(partner.establishDate).getFullYear()"
          >
            <template #suffix>年</template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Tab 详情 -->
    <NCard :bordered="false" size="small">
      <NTabs type="line" default-value="base">
        <NTabPane name="base" tab="基本信息">
          <NDescriptions label-placement="left" :column="2" bordered>
            <NDescriptionsItem label="企业名称">{{ partner.name }}</NDescriptionsItem>
            <NDescriptionsItem label="统一社会信用代码">{{ partner.creditCode }}</NDescriptionsItem>
            <NDescriptionsItem label="法定代表人">{{ partner.legalPerson }}</NDescriptionsItem>
            <NDescriptionsItem label="注册资本">{{ partner.registerCapital }} 万元</NDescriptionsItem>
            <NDescriptionsItem label="成立日期">{{ partner.establishDate }}</NDescriptionsItem>
            <NDescriptionsItem label="所属行业">{{ partner.industry }}</NDescriptionsItem>
            <NDescriptionsItem label="企业规模">{{ partner.scale }}</NDescriptionsItem>
            <NDescriptionsItem label="官方网站">{{ partner.website || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="所在地区" :span="2">
              {{ partner.province }} {{ partner.city }} {{ partner.district }} {{ partner.address }}
            </NDescriptionsItem>
            <NDescriptionsItem label="税务登记号">{{ partner.taxNo }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ partner.createdAt }}</NDescriptionsItem>
          </NDescriptions>
        </NTabPane>

        <NTabPane name="contact" :tab="`联系人 (${partner.contacts.length})`">
          <NDataTable :columns="contactColumns" :data="partner.contacts" :bordered="false" size="small" />
        </NTabPane>

        <NTabPane name="bank" :tab="`银行账户 (${partner.bankAccounts.length})`">
          <NDataTable :columns="bankColumns" :data="partner.bankAccounts" :bordered="false" size="small" />
        </NTabPane>

        <NTabPane name="qual" :tab="`资质证照 (${partner.qualifications.length})`">
          <NAlert
            v-if="partner.qualifications.some(q => q.status !== 'valid')"
            type="warning"
            size="small"
            class="qual-alert"
          >
            存在即将到期或已过期的资质证照，请及时跟进更新。
          </NAlert>
          <NDataTable :columns="qualColumns" :data="partner.qualifications" :bordered="false" size="small" />
        </NTabPane>

        <NTabPane name="timeline" tab="动态记录">
          <NTimeline>
            <NTimelineItem
              type="success"
              title="档案创建"
              :content="`${partner.createdAt} 由 ${partner.ownerName} 创建伙伴档案`"
            />
            <NTimelineItem type="info" title="角色变更" content="2026-02-01 新增角色：经销商" />
            <NTimelineItem type="info" title="分级评定" content="2026-03-01 季度评级：合格 → 优选" />
            <NTimelineItem type="warning" title="证照预警" content="2026-04-10 高新技术企业证书即将到期" />
          </NTimeline>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.partner-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.detail-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.detail-name {
  margin: 0;
  font-size: 20px;
}

.detail-meta {
  display: flex;
  gap: 20px;
  color: #666;
  font-size: 13px;
  margin-bottom: 8px;
}

.detail-tags {
  margin-top: 4px;
}
.detail-tag {
  margin-right: 6px;
}
.qual-alert {
  margin-bottom: 12px;
}
</style>
