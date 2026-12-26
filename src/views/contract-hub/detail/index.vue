<script setup lang="ts">
/**
 * 合同详情编排页
 *
 * 依赖：仓储 getContractDetail、7 个分区组件、状态机、主数据
 * 被依赖：合同中心路由
 * 约束：7 个页签各有真实结构，无占位文字；状态主线随状态变化；
 *       相对方/资质/信用/历史合作从主数据解析，不在页面内拼假数据。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { ContractDetail, CreditRecord, PartyVM, Qualification } from '../model/types';
import { MARK_META, STATUS_META } from '../model/status-machine';
import { isOverdue } from '../model/metrics';
import ContractPage from '../components/ContractPage.vue';
import OverviewSection from './sections/OverviewSection.vue';
import PaymentSection from './sections/PaymentSection.vue';
import PerformanceSection from './sections/PerformanceSection.vue';
import ChangeRiskSection from './sections/ChangeRiskSection.vue';
import PartySection from './sections/PartySection.vue';
import DocumentSection from './sections/DocumentSection.vue';
import ActivitySection from './sections/ActivitySection.vue';

defineOptions({ name: 'ContractHubDetail' });

const route = useRoute();
const router = useRouter();
const detail = ref<ContractDetail | null>(null);
const parties = ref<PartyVM[]>([]);
const qualifications = ref<Qualification[]>([]);
const credits = ref<CreditRecord[]>([]);
const history = ref<{ contractNo: string; name: string; amount: number; status: string }[]>([]);
const tab = ref('overview');
const id = computed(() => String(route.params.id ?? ''));

const partyNames = computed(() => Object.fromEntries(parties.value.map(p => [p.id, p.name])));
const statusMeta = computed(() => (detail.value ? STATUS_META[detail.value.status] : null));
const overdue = computed(() => (detail.value ? isOverdue(detail.value) : false));

const loadError = ref('');
// 切合同时旧请求可能晚于新请求返回，用递增令牌丢弃过期结果，避免展示上一份合同的档案。
let requestToken = 0;

function load(): void {
  requestToken += 1;
  const token = requestToken;
  detail.value = null;
  loadError.value = '';
  if (!id.value) return;
  contractRepository
    .getContractDetail(id.value)
    .then(data => {
      if (token !== requestToken) return;
      detail.value = data;
      if (!data) return;
      const relIds = data.partyRels.map(r => r.partyId).filter(pid => pid && pid !== 'SELF');
      contractRepository.listParties().then(list => {
        if (token !== requestToken) return;
        parties.value = list;
        contractRepository.listContracts().then(all => {
          if (token !== requestToken) return;
          history.value = all
            .filter(c => c.id !== data.id && relIds.some(rid => c.partyIds.includes(rid)))
            .slice(0, 5)
            .map(c => ({
              contractNo: c.contractNo,
              name: c.name,
              amount: c.amount,
              status: STATUS_META[c.status].label
            }));
        });
      });
      contractRepository.listQualifications().then(list => {
        if (token !== requestToken) return;
        qualifications.value = list.filter(q => relIds.includes(q.partyId));
      });
      contractRepository.listCreditRecords().then(list => {
        if (token !== requestToken) return;
        credits.value = list.filter(c => relIds.includes(c.partyId));
      });
    })
    .catch(err => {
      if (token !== requestToken) return;
      loadError.value = err instanceof Error ? err.message : '合同详情加载失败';
    });
}
load();
watch(id, load);

function goBack(): void {
  router.push('/contract-hub/ledger');
}
</script>

<template>
  <ContractPage :title="detail?.name ?? '合同详情'" desc="一份合同的完整档案：状态主线 + 7 个分区页签">
    <template #actions>
      <NButton size="small" quaternary @click="goBack">返回台账</NButton>
      <NButton size="small" disabled title="后端接口接入后开放">编辑合同</NButton>
    </template>

    <NEmpty v-if="!detail" :description="loadError || (id ? '正在加载合同档案…' : '缺少合同编号')" />

    <template v-else>
      <div class="ch-panel summary">
        <div class="summary-head">
          <div class="summary-title">
            <span class="contract-no ch-num">{{ detail.contractNo }}</span>
            <NTag v-if="statusMeta" :type="statusMeta.type" size="small" :bordered="false">{{ statusMeta.label }}</NTag>
            <NTag v-if="overdue" type="error" size="small" :bordered="false">逾期</NTag>
            <NTag v-for="mark in detail.marks" :key="mark" :type="MARK_META[mark].type" size="small" :bordered="false">
              {{ MARK_META[mark].label }}
            </NTag>
          </div>
          <span class="ch-muted">{{ detail.partyName }} · 负责人 {{ detail.principalName }}</span>
        </div>
      </div>

      <NTabs v-model:value="tab" type="line" size="small" animated class="detail-tabs">
        <NTabPane name="overview" tab="概览">
          <OverviewSection :detail="detail" :party-names="partyNames" />
        </NTabPane>
        <NTabPane name="payment" tab="收付款">
          <PaymentSection :detail="detail" />
        </NTabPane>
        <NTabPane name="performance" tab="履约">
          <PerformanceSection :detail="detail" />
        </NTabPane>
        <NTabPane name="change-risk" tab="变更与风险">
          <ChangeRiskSection :detail="detail" />
        </NTabPane>
        <NTabPane name="party" tab="相对方">
          <PartySection
            :detail="detail"
            :parties="parties"
            :qualifications="qualifications"
            :credits="credits"
            :history="history"
          />
        </NTabPane>
        <NTabPane name="document" tab="文档">
          <DocumentSection :detail="detail" />
        </NTabPane>
        <NTabPane name="activity" tab="动态与审计">
          <ActivitySection :detail="detail" />
        </NTabPane>
      </NTabs>
    </template>
  </ContractPage>
</template>

<style scoped>
.summary {
  padding: 16px 20px;
}
.summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.summary-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.contract-no {
  color: var(--ch-muted);
  font-size: 12px;
}
.detail-tabs :deep(.n-tabs-nav) {
  overflow-x: auto;
}
</style>
