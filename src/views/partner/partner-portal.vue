<script setup lang="ts">
// 20261114-chenweihua：伙伴自助门户页（伙伴视角）——工作台 + 目录询价 + 订单跟踪 + 对账返利 + 资质 + 培训证书 + 公告消息 + 健康巡检。
// 依赖：demo/portal（数据与派生口径）、PvPortal* 面板。被依赖：路由 /partner/partner-portal。
// 约束：门户不另建价格/返利口径，一律复用价盘、POS 与激励台账；写操作只走数据层动作函数；身份仅限合格伙伴。
import { computed, ref } from 'vue';
import {
  PORTAL_CONFIRM_DAYS,
  QUAL_EXPIRING_DAYS,
  certDaysToExpiry,
  enrollmentsOf,
  inquiriesOf,
  isCertExpiringSoon,
  isConfirmOverdue,
  isEnrollmentExpired,
  isQualExpiringSoon,
  isQuoteExpired,
  ordersOf,
  partnerName,
  portalMetrics,
  ptdb,
  qualDaysToExpiry,
  qualsOf,
  setPortalPartner
} from './demo/portal';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvPortalCatalog from './components/PvPortalCatalog.vue';
import PvPortalFinance from './components/PvPortalFinance.vue';
import PvPortalHome from './components/PvPortalHome.vue';
import PvPortalNotice from './components/PvPortalNotice.vue';
import PvPortalOrders from './components/PvPortalOrders.vue';
import PvPortalQuals from './components/PvPortalQuals.vue';
import PvPortalTraining from './components/PvPortalTraining.vue';
import PvStatCard from './components/PvStatCard.vue';

defineOptions({ name: 'PvPartnerPortal' });

const catalogRef = ref<InstanceType<typeof PvPortalCatalog> | null>(null);
const ordersRef = ref<InstanceType<typeof PvPortalOrders> | null>(null);
const qualsRef = ref<InstanceType<typeof PvPortalQuals> | null>(null);
const trainingRef = ref<InstanceType<typeof PvPortalTraining> | null>(null);
const noticeRef = ref<InstanceType<typeof PvPortalNotice> | null>(null);

const pid = computed(() => ptdb.partnerId);
const metrics = computed(() => portalMetrics(pid.value));
const partnerOptions = computed(() =>
  db.partners.filter(p => p.status === 'qualified').map(p => ({ label: p.shortName, value: p.id }))
);
function switchPartner(v: string | null): void {
  if (v) setPortalPartner(v);
}

// 20261114-chenweihua：元组表 + map 收敛指标卡，避免逐张展开对象撑过 500 行
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['inquiry', '进行中询价', m.openInquiries, 'mdi:file-question-outline', 'primary'],
    ['order', '进行中订单', m.pendingOrders, 'mdi:clipboard-text-clock-outline', 'info'],
    ['receive', '待收货', m.toReceive, 'mdi:package-variant-closed', 'warning'],
    ['unread', '未读消息', m.unread, 'mdi:email-outline', 'danger'],
    ['qual', '资质审核中', m.pendingQuals, 'mdi:certificate-outline', 'warning'],
    ['rebate', '待兑付返利（万）', m.rebatePending, 'mdi:cash-refund', 'success']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function pickCard(key?: string | null): void {
  if (key === 'inquiry') {
    scrollTo('portal-inquiries');
  } else if (key === 'order') {
    scrollTo('portal-orders');
  } else if (key === 'receive') {
    ordersRef.value?.showToReceive();
    scrollTo('portal-orders');
  } else if (key === 'unread') {
    noticeRef.value?.focusUnread();
    scrollTo('portal-notice');
  } else if (key === 'qual') {
    scrollTo('portal-quals');
  } else if (key === 'rebate') {
    scrollTo('portal-finance');
  }
}
function homeLocate(key: string): void {
  if (key === 'inquiry') {
    scrollTo('portal-inquiries');
  } else if (key === 'overdue') {
    ordersRef.value?.showConfirmOverdue();
    scrollTo('portal-orders');
  } else if (key === 'order') {
    scrollTo('portal-orders');
  } else if (key === 'receive') {
    ordersRef.value?.showToReceive();
    scrollTo('portal-orders');
  } else if (key === 'qual') {
    scrollTo('portal-quals');
  } else if (key === 'cert') {
    trainingRef.value?.showExpiringCerts();
    scrollTo('portal-training');
  } else if (key === 'study') {
    scrollTo('portal-training');
  } else if (key === 'message') {
    noticeRef.value?.focusUnread();
    scrollTo('portal-notice');
  } else if (key === 'notice') {
    scrollTo('portal-notice');
  }
}

// 健康巡检（阈值全部来自数据层）
interface HealthIssue {
  key: string;
  text: string;
  run: () => void;
}
const healthIssues = computed<HealthIssue[]>(() => {
  const list: HealthIssue[] = [];
  const id = pid.value;
  const expiredQuotes = inquiriesOf(id).filter(isQuoteExpired);
  if (expiredQuotes.length) {
    list.push({
      key: 'quote',
      text: `报价过期 ${expiredQuotes.length} 单（${expiredQuotes.map(x => x.inqNo).join('、')}），不可接受下单，请重新询价`,
      run: () => {
        catalogRef.value?.showExpiredQuotes();
        scrollTo('portal-inquiries');
      }
    });
  }
  const overdue = ordersOf(id).filter(isConfirmOverdue);
  if (overdue.length) {
    list.push({
      key: 'confirm',
      text: `订单确认超时 ${overdue.length} 单（${overdue.map(o => o.orderNo).join('、')}），提交超 ${PORTAL_CONFIRM_DAYS} 天未确认，请联系平台`,
      run: () => {
        ordersRef.value?.showConfirmOverdue();
        scrollTo('portal-orders');
      }
    });
  }
  const noTrack = ordersOf(id).filter(o => o.status === 'shipped' && !o.trackingNo);
  if (noTrack.length) {
    list.push({
      key: 'notrack',
      text: `发货缺物流单号 ${noTrack.length} 单（${noTrack.map(o => o.orderNo).join('、')}），跟踪时间线已标注「单号待补」`,
      run: () => {
        ordersRef.value?.showNoTracking();
        scrollTo('portal-orders');
      }
    });
  }
  const expiredQuals = qualsOf(id).filter(
    q => q.status === 'expired' || (q.status === 'approved' && qualDaysToExpiry(q) < 0)
  );
  if (expiredQuals.length) {
    list.push({
      key: 'qualExpired',
      text: `过期资质 ${expiredQuals.length} 件（${expiredQuals.map(q => q.name).join('、')}），影响下单与返利结算，请续交`,
      run: () => {
        qualsRef.value?.showExpired();
        scrollTo('portal-quals');
      }
    });
  }
  const expiringQuals = qualsOf(id).filter(isQualExpiringSoon);
  if (expiringQuals.length) {
    list.push({
      key: 'qualExpiring',
      text: `临期资质 ${expiringQuals.length} 件（${expiringQuals.map(q => q.name).join('、')}），${QUAL_EXPIRING_DAYS} 天内到期，提前续交`,
      run: () => {
        qualsRef.value?.showExpiring();
        scrollTo('portal-quals');
      }
    });
  }
  const expiringCerts = enrollmentsOf(id).filter(isCertExpiringSoon);
  if (expiringCerts.length) {
    list.push({
      key: 'cert',
      text: `临期培训证书 ${expiringCerts.length} 张（${expiringCerts.map(e => `${e.certNo} 剩 ${certDaysToExpiry(e)} 天`).join('、')}），请安排复训`,
      run: () => {
        trainingRef.value?.showExpiringCerts();
        scrollTo('portal-training');
      }
    });
  }
  const expiredStudy = enrollmentsOf(id).filter(isEnrollmentExpired);
  if (expiredStudy.length) {
    list.push({
      key: 'study',
      text: `学习过期 ${expiredStudy.length} 门（报名超 90 天未完成），进度作废需重新报名`,
      run: () => scrollTo('portal-training')
    });
  }
  return list;
});

// 20261226-chenweihua：原「为什么门户与平台同源」NAlert 说明并入页头疑问号（与 desc 同款），不再用整块提示占用版面
const pageDesc = computed(
  () =>
    '伙伴视角一站式自助：目录询价 → 下单跟踪 → 对账返利 → 资质提交 → 培训证书 → 公告消息；数据与平台同源，口径一致。' +
    ` 为什么门户与平台同源：当前身份：${partnerName(pid.value)}（仅「合格」主档伙伴可切换进入）。` +
    '目录提货价复用价盘口径（促销期内取促销价，否则渠道价），进销存复用渠道 POS，返利复用统一激励台账，生态认证复用商机域——门户不另建价格与返利口径，伙伴看到的与平台算出的永远一致。'
);
</script>

<template>
  <!-- 20261226-chenweihua：页头 desc 改为计算属性以并入原「为什么门户与平台同源」NAlert（含当前身份）；健康巡检两条动态提示保留 -->
  <PvPage title="伙伴自助门户" :desc="pageDesc">
    <template #actions>
      <NSpace>
        <NSelect :value="pid" :options="partnerOptions" class="identity-sel" filterable @update:value="switchPartner" />
        <NButton @click="catalogRef?.openInquiry()">＋ 发起询价</NButton>
        <NButton type="primary" @click="ordersRef?.openCreate()">＋ 新建订单</NButton>
      </NSpace>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NAlert v-if="healthIssues.length" type="warning" :title="`门户健康巡检 · ${healthIssues.length} 项需关注`">
      <div v-for="x in healthIssues" :key="x.key" class="issue-row">
        <span>{{ x.text }}</span>
        <NButton size="tiny" quaternary type="primary" @click="x.run()">定位</NButton>
      </div>
    </NAlert>
    <NAlert v-else type="success" title="门户健康巡检">
      当前无过期报价、确认超时、缺单号发货、过期/临期资质与证书、过期学习，自助业务均在口径内。
    </NAlert>

    <PvPortalHome @locate="homeLocate" />
    <PvPortalCatalog id="portal-catalog" ref="catalogRef" />
    <PvPortalOrders id="portal-orders" ref="ordersRef" />
    <PvPortalFinance id="portal-finance" />
    <PvPortalQuals id="portal-quals" ref="qualsRef" />
    <PvPortalTraining id="portal-training" ref="trainingRef" />
    <PvPortalNotice id="portal-notice" ref="noticeRef" />
  </PvPage>
</template>

<style scoped>
.identity-sel {
  width: 180px;
}
.issue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: 13px;
  line-height: 1.6;
}
</style>
