<script setup lang="ts">
// 20261113-chenweihua：伙伴 360° 档案详情（演示，决策 D4 临时演示层）。
// 20261115-chenweihua：档案卡、联系人页签、跟进页签、等级调整弹窗已各自抽成组件，
// 本页只保留「取数 + 页签编排」，避免单文件超过 500 行的硬规则上限。
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { db, getPartner } from './demo/store';
import { buildPartner360 } from './demo/partner360';
import PvBadge from './components/PvBadge.vue';
import PvPartnerContactsTab from './components/PvPartnerContactsTab.vue';
import PvPartnerFollowTab from './components/PvPartnerFollowTab.vue';
import PvPartnerGradeModal from './components/PvPartnerGradeModal.vue';
import PvPartnerProfileCard from './components/PvPartnerProfileCard.vue';

// 20261114-chenweihua：文件名 detail.vue 是单词，ESLint 要求组件名多词；按「模块 + 页面」口径显式声明。
defineOptions({ name: 'PartnerDetail' });

const route = useRoute();
const router = useRouter();
const id = computed(() => route.params.id as string);
const partner = computed(() => getPartner(id.value));
// 20261113-chenweihua：「基础信息」「角色分级」已上移到头部档案卡，页签默认落到第一个列表页签。
const tab = ref('contacts');

const quals = computed(() => db.qualifications.filter(q => q.partnerId === id.value));
const contracts = computed(() => db.contracts.filter(c => c.partnerId === id.value));
const logs = computed(() => db.changelog.filter(l => l.partnerId === id.value));
const relations = computed(() => db.relations.filter(r => r.partnerId === id.value));
// 20261115-chenweihua：页签标题要带条数，联系人/跟进两页签的数据已下沉到组件，这里只留计数。
const contactsCount = computed(() => db.contacts.filter(c => c.partnerId === id.value).length);
const followsCount = computed(() => db.follows.filter(f => f.partnerId === id.value).length);

/*
  20261113-chenweihua：360° 业务页签。
  按伙伴角色把 SRM/DRM/PRM 三域的数据装配成「域 → 环节页签 → 表格区块」三层结构，
  过滤与关联逻辑全在 demo/partner360.ts（那里没有 UI，只有取数），本页只管渲染。
  角色一个都不命中（如纯潜在伙伴还没定角色）时返回空数组，本页就不多出任何页签。
*/
const domains360 = computed(() => (partner.value ? buildPartner360(partner.value) : []));

const gradeModalRef = ref<InstanceType<typeof PvPartnerGradeModal> | null>(null);
/** 档案卡上的「调整等级」按钮把角色与当前等级交给弹窗组件 */
function openGrade(roleType: string, grade: string): void {
  gradeModalRef.value?.open(roleType, grade);
}
</script>

<template>
  <div v-if="partner" class="detail">
    <button class="back" @click="router.push('/partner/list')">← 返回伙伴列表</button>
    <!-- 20261115-chenweihua：档案卡（身份行 + 基础信息 + 角色分级）已抽成组件。 -->
    <PvPartnerProfileCard :partner="partner" @adjust-grade="openGrade" />

    <NTabs :value="tab" type="line" animated @update:value="(v: unknown) => (tab = v as string)">
      <NTabPane name="contacts" :tab="`联系人 (${contactsCount})`">
        <!-- 20261115-chenweihua：联系人页签（表格 + 新建/编辑弹窗）已抽成组件。 -->
        <PvPartnerContactsTab :partner-id="id" />
      </NTabPane>

      <NTabPane name="quals" :tab="`资质证照 (${quals.length})`">
        <div class="qual-grid">
          <div v-for="q in quals" :key="q.id" class="qual-card">
            <div class="qc-top">
              <strong>{{ q.qualName }}</strong>
              <PvBadge kind="qual" :value="q.status" />
            </div>
            <div class="qc-no">{{ q.certNo }} · {{ q.issueOrg }}</div>
            <div class="qc-date">
              有效期至
              <strong>{{ q.expireDate }}</strong>
            </div>
            <div class="qc-file">📎 {{ q.fileName }}</div>
          </div>
        </div>
      </NTabPane>

      <NTabPane name="contracts" :tab="`合同 (${contracts.length})`">
        <NDataTable
          size="small"
          :bordered="false"
          :data="contracts"
          :columns="[
            { title: '合同编号', key: 'contractNo' },
            { title: '名称', key: 'contractName' },
            { title: '类型', key: 'contractType' },
            { title: '金额(万)', key: 'amount', render: (r: any) => r.amount.toLocaleString() },
            { title: '签署', key: 'signDate' },
            { title: '到期', key: 'expireDate' },
            { title: '状态', key: 'status' }
          ]"
        />
      </NTabPane>

      <NTabPane name="follows" :tab="`跟进 (${followsCount})`">
        <!-- 20261115-chenweihua：跟进页签（列表 + 写跟进弹窗）已抽成组件。 -->
        <PvPartnerFollowTab :partner-id="id" :owner-name="partner.ownerName" />
      </NTabPane>

      <NTabPane name="logs" :tab="`变更流水 (${logs.length})`">
        <NDataTable
          size="small"
          :bordered="false"
          :data="logs"
          :columns="[
            { title: '时间', key: 'createTime' },
            { title: '类型', key: 'changeType' },
            { title: '字段', key: 'fieldName' },
            { title: '原值', key: 'oldValue' },
            { title: '新值', key: 'newValue' },
            { title: '操作人', key: 'operator' }
          ]"
        />
      </NTabPane>

      <NTabPane name="relations" :tab="`关联关系 (${relations.length})`">
        <div class="rel-list">
          <div
            v-for="r in relations"
            :key="r.id"
            class="rel-item"
            @click="router.push(`/partner/detail/${r.relatedPartnerId}`)"
          >
            <PvBadge kind="role" value="strategic" />
            <strong>{{ r.relatedName }}</strong>
            <NTag size="small" :bordered="false">{{ r.relationType }}</NTag>
            <span class="rel-desc">{{ r.desc }}</span>
          </div>
          <div v-if="!relations.length" class="empty">暂无关联关系</div>
        </div>
      </NTabPane>

      <!--
        20261113-chenweihua：按角色挂载业务域页签（供应商→SRM、经销商→DRM、生态角色→PRM）。
        外层一个域页签，内层沿用该域原页面的环节页签，数据由 demo/partner360.ts 只读装配，
        这样打开档案页就能纵向看完这个伙伴从需求、下单、发货到结算（或授权、报单到返利）的全链路，
        不必再切去三个业务页按简称反查。域内没有数据的环节页签保留标题 + 空态，方便确认「确实没有」。
      -->
      <NTabPane v-for="d in domains360" :key="d.name" :name="d.name" :tab="`${d.tab} (${d.count})`">
        <NTabs type="line" size="small" animated>
          <NTabPane v-for="p in d.panes" :key="p.name" :name="p.name" :tab="p.tab">
            <div v-for="g in p.grids" :key="g.title" class="b360-grid">
              <div class="b360-title">{{ g.title }}</div>
              <NDataTable size="small" :bordered="false" :data="g.rows" :columns="g.columns" />
            </div>
            <div v-if="!p.grids.length" class="empty">该伙伴在此环节暂无数据</div>
          </NTabPane>
        </NTabs>
      </NTabPane>
    </NTabs>

    <!-- 20261115-chenweihua：联系人弹窗、跟进弹窗已下沉到各自页签组件；等级调整弹窗独立成组件。 -->
    <PvPartnerGradeModal ref="gradeModalRef" :partner-id="id" />
  </div>
  <div v-else class="notfound">
    <p>未找到该伙伴档案。</p>
    <NButton @click="router.push('/partner/list')">返回列表</NButton>
  </div>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.back {
  align-self: flex-start;
  background: none;
  border: 0;
  color: var(--pv-primary);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  padding: 0;
}
.qual-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.qual-card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
}
.qc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.qc-top strong {
  font-size: 13px;
  color: var(--pv-text);
}
.qc-no {
  font-size: 12px;
  color: var(--pv-faint);
}
.qc-date {
  font-size: 13px;
  color: var(--pv-text-2);
  margin: 6px 0;
}
.qc-file {
  font-size: 12px;
  color: var(--pv-primary);
}
.rel-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rel-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
  cursor: pointer;
  flex-wrap: wrap;
}
.rel-item:hover {
  border-color: var(--pv-primary);
}
.rel-item strong {
  font-size: 13px;
}
.rel-desc {
  font-size: 12px;
  color: var(--pv-muted);
  flex-basis: 100%;
}
.empty {
  padding: 32px;
  text-align: center;
  color: var(--pv-faint);
}
/*
  20261113-chenweihua：NTabs 的 suffix 插槽是「页签之后」，naive-ui 不保证撑到行尾，
  补一个 margin-left:auto，让「新建联系人 / 写跟进」始终贴到页签行最右侧。
*/
:deep(.n-tabs-nav__suffix) {
  margin-left: auto;
}
/*
  20261113-chenweihua：360 业务区块（一个环节页签里可能叠多张表，如「交付质检」= 发货收货 + 来料质检）。
  区块之间留 16px，标题 13px 加粗压在表格上方，与档案卡内 pf-block-title 的层级感一致。
*/
.b360-grid + .b360-grid {
  margin-top: 16px;
}
.b360-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
/* 页签多（6 个）时窄屏横向滚动，避免被裁切 */
:deep(.n-tabs-nav) {
  overflow-x: auto;
  overflow-y: hidden;
}
:deep(.n-tabs .n-tabs-tab) {
  font-size: 13px;
}
.notfound {
  padding: 48px;
  text-align: center;
  color: var(--pv-muted);
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
}
</style>
