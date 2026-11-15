<script setup lang="ts">
// 20261115-chenweihua：伙伴档案卡（身份行 + 基础信息 + 角色分级，从 detail.vue 抽出）。
// 为什么要抽：detail.vue 一度 766 行，超出「新增 .vue ≤500 行」硬规则；
// 档案卡是一块完整可复用的展示单元（列表速览、准入页都能用），单独成组件后档案页只留编排。
import { computed } from 'vue';
import { type Partner, db, setPartnerStatus } from '../demo/store';
import PvBadge from './PvBadge.vue';

const props = defineProps<{ partner: Partner }>();

const emit = defineEmits<{ adjustGrade: [roleType: string, grade: string] }>();

defineOptions({ name: 'PvPartnerProfileCard' });

const tagName = (tid: string): string => db.tags.find(t => t.id === tid)?.name ?? tid;
const tagColor = (tid: string): string => db.tags.find(t => t.id === tid)?.color ?? '#6B7A78';

/** 状态机允许的下一步：potential→registered→auditing→qualified→(frozen|exited) */
const statusFlow: Record<string, string[]> = {
  potential: ['registered'],
  registered: ['auditing'],
  auditing: ['qualified', 'potential'],
  qualified: ['frozen', 'exited'],
  frozen: ['qualified', 'exited'],
  blacklisted: ['qualified'],
  exited: []
};
const nextStatuses = computed(() => statusFlow[props.partner.status] ?? []);
</script>

<template>
  <!--
    20261113-chenweihua：档案卡改为上下两段。
    上段 pf-head 是原有的「头像 + 名称/标识 + 指标」身份行；下段 pf-info 直接承载原先放在
    「基础信息」「角色分级」两个页签里的数据（字段一个不减），省掉「看一眼属性还要切页签」的往返。
  -->
  <section class="profile">
    <div class="pf-head">
      <div class="pf-avatar">{{ partner.shortName.slice(0, 1) }}</div>
      <div class="pf-main">
        <!--
          20261113-chenweihua：档案指标（年度合作额 / 风险评分 / 状态流转）从右侧竖排栏
          搬到名称这一行末尾，一行读完「是谁 + 多重要 + 下一步动作」，不用再把视线甩到最右边；
          靠 .pf-side{margin-left:auto} 顶到行尾，窄屏 flex-wrap 自动折行、不会挤压企业名。
        -->
        <div class="pf-name">
          <h1>{{ partner.name }}</h1>
          <PvBadge kind="status" :value="partner.status" />
          <div class="pf-side">
            <div class="pf-stat">
              <span>年度合作额</span>
              <strong>
                {{ partner.annualAmount.toLocaleString() }}
                <em>万</em>
              </strong>
            </div>
            <div class="pf-stat">
              <span>风险评分</span>
              <strong :style="{ color: partner.riskScore >= 60 ? '#D64545' : '#2FA36B' }">
                {{ partner.riskScore }}
              </strong>
            </div>
            <div v-if="nextStatuses.length" class="pf-flow">
              <NDropdown
                trigger="click"
                :options="nextStatuses.map(s => ({ label: `流转为「${s}」`, key: s }))"
                @select="(k: string) => setPartnerStatus(partner.id, k as never, '人工流转')"
              >
                <NButton size="small" type="primary">状态流转</NButton>
              </NDropdown>
            </div>
          </div>
        </div>
        <div class="pf-meta">
          {{ partner.partnerNo }} · {{ partner.creditCode }} · {{ partner.industry }} · {{ partner.province
          }}{{ partner.city }}
        </div>
        <div class="pf-roles">
          <span v-for="r in partner.roles" :key="r.type" class="role-chip">
            <PvBadge kind="role" :value="r.type" />
            <PvBadge kind="grade" :value="r.grade" />
          </span>
          <NTag
            v-for="t in partner.tagIds"
            :key="t"
            size="small"
            :bordered="false"
            :color="{ color: `${tagColor(t)}18`, textColor: tagColor(t) }"
          >
            {{ tagName(t) }}
          </NTag>
        </div>
      </div>
    </div>

    <div class="pf-info">
      <div class="pf-block">
        <h3 class="pf-block-title">基础信息</h3>
        <NDescriptions :column="2" bordered size="small" label-placement="left">
          <NDescriptionsItem label="企业简称">{{ partner.shortName }}</NDescriptionsItem>
          <NDescriptionsItem label="法定代表人">{{ partner.legalPerson }}</NDescriptionsItem>
          <NDescriptionsItem label="注册资本">{{ partner.registerCapital }} 万</NDescriptionsItem>
          <NDescriptionsItem label="成立日期">{{ partner.establishDate }}</NDescriptionsItem>
          <NDescriptionsItem label="企业规模">{{ partner.scale }}</NDescriptionsItem>
          <NDescriptionsItem label="所属行业">{{ partner.industry }}</NDescriptionsItem>
          <NDescriptionsItem label="官网">{{ partner.website }}</NDescriptionsItem>
          <NDescriptionsItem label="来源">{{ partner.source }}</NDescriptionsItem>
          <NDescriptionsItem label="归属">{{ partner.ownerName }} · {{ partner.deptName }}</NDescriptionsItem>
          <NDescriptionsItem label="注册地址" :span="2">{{ partner.address }}</NDescriptionsItem>
        </NDescriptions>
      </div>
      <div class="pf-block">
        <h3 class="pf-block-title">角色分级（{{ partner.roles.length }}）</h3>
        <div class="role-cards">
          <div v-for="r in partner.roles" :key="r.type" class="role-card">
            <div class="rc-head">
              <PvBadge kind="role" :value="r.type" />
              <PvBadge
                :kind="r.status === 'active' ? 'status' : 'qual'"
                :value="r.status === 'active' ? 'qualified' : 'revoked'"
              />
            </div>
            <div class="rc-grade">
              <span>当前等级</span>
              <PvBadge kind="grade" :value="r.grade" />
            </div>
            <div class="rc-meta">
              准入 {{ r.qualifiedDate }}
              <template v-if="r.isTemporary">· 临时 · 到期 {{ r.expireDate }}</template>
            </div>
            <NButton size="small" @click="emit('adjustGrade', r.type, r.grade)">调整等级</NButton>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* 20261113-chenweihua：profile 由「单行横排」改为纵向两段——pf-head 身份行 + pf-info 基础信息/角色分级 */
.profile {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 20px;
}
.pf-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.pf-info {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  align-items: start;
  border-top: 1px solid var(--pv-border-soft);
  padding-top: 16px;
}
.pf-block {
  min-width: 0;
}
.pf-block-title {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
}
/* 窄屏改为上下排列，保证描述列表与角色卡都有足够宽度 */
@media (max-width: 1200px) {
  .pf-info {
    grid-template-columns: minmax(0, 1fr);
  }
}
.pf-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--pv-primary);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 24px;
  font-weight: 600;
  flex: 0 0 auto;
}
.pf-main {
  flex: 1;
  min-width: 0;
}
.pf-name {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.pf-name h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.pf-meta {
  font-size: 12px;
  color: var(--pv-faint);
  margin: 6px 0 10px;
}
.pf-roles {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.role-chip {
  display: inline-flex;
  gap: 4px;
}
/*
  20261113-chenweihua：档案指标改为横排一行（原为竖排右对齐栏）。
  margin-left:auto 把它顶到名称行末尾；数字压到 16px，避免与企业名（20px）抢视觉重心。
  指标之间 18px、指标与企业名之间 12px（.pf-name 的 gap），配合留白自然分成两坨。
*/
.pf-side {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-left: auto;
}
.pf-stat {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.pf-stat span {
  font-size: 11px;
  color: var(--pv-faint);
}
.pf-stat strong {
  font-size: 16px;
  color: var(--pv-text);
}
.pf-stat em {
  font-size: 12px;
  font-style: normal;
  color: var(--pv-faint);
  margin-left: 3px;
}
.role-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}
.role-card {
  /* 20261113-chenweihua：角色卡移入 surface 底色的档案卡后，改用布局底色形成层次差 */
  background: var(--pv-layout);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rc-head {
  display: flex;
  gap: 6px;
}
.rc-grade {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--pv-muted);
}
.rc-meta {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
