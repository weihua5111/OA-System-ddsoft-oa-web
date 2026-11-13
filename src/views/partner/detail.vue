<script setup lang="ts">
// 20261113-chenweihua：伙伴 360° 档案详情（演示，决策 D4 临时演示层）。
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { addFollow, adjustGrade, db, getPartner, setPartnerStatus } from './demo/store';
import { gradeLabel, roleLabel } from './demo/theme';
import PvBadge from './components/PvBadge.vue';
import PartnerFrame from './partner-shell.vue';

const route = useRoute();
const router = useRouter();
const id = computed(() => route.params.id as string);
const partner = computed(() => getPartner(id.value));
// 20261113-chenweihua：「基础信息」「角色分级」已上移到头部档案卡，页签默认落到第一个列表页签。
const tab = ref('contacts');

const contacts = computed(() => db.contacts.filter(c => c.partnerId === id.value));
const quals = computed(() => db.qualifications.filter(q => q.partnerId === id.value));
const contracts = computed(() => db.contracts.filter(c => c.partnerId === id.value));
const follows = computed(() => db.follows.filter(f => f.partnerId === id.value));
const logs = computed(() => db.changelog.filter(l => l.partnerId === id.value));
const relations = computed(() => db.relations.filter(r => r.partnerId === id.value));
const tagName = (tid: string): string => db.tags.find(t => t.id === tid)?.name ?? tid;
const tagColor = (tid: string): string => db.tags.find(t => t.id === tid)?.color ?? '#6B7A78';

const followModal = ref(false);
const followForm = reactive({ followType: '电话', content: '', nextPlan: '', nextTime: '' });
function submitFollow(): void {
  if (!followForm.content.trim()) return;
  addFollow({
    partnerId: id.value,
    ...followForm,
    followerName: partner.value?.ownerName ?? '当前用户',
    createTime: new Date().toISOString().slice(0, 10)
  });
  followModal.value = false;
  Object.assign(followForm, { followType: '电话', content: '', nextPlan: '', nextTime: '' });
}
const gradeModal = ref(false);
const gradeForm = reactive({ roleType: '', grade: 'B', reason: '' });
function openGrade(roleType: string, current: string): void {
  gradeForm.roleType = roleType;
  gradeForm.grade = current;
  gradeForm.reason = '';
  gradeModal.value = true;
}
function submitGrade(): void {
  adjustGrade(id.value, gradeForm.roleType, gradeForm.grade as 'A', gradeForm.reason || '定期评审');
  gradeModal.value = false;
}
const gradeOptions = Object.keys(gradeLabel).map(k => ({ label: gradeLabel[k], value: k }));
const statusFlow: Record<string, string[]> = {
  potential: ['registered'],
  registered: ['auditing'],
  auditing: ['qualified', 'potential'],
  qualified: ['frozen', 'exited'],
  frozen: ['qualified', 'exited'],
  blacklisted: ['qualified'],
  exited: []
};
</script>

<template>
  <PartnerFrame>
    <div v-if="partner" class="detail">
      <button class="back" @click="router.push('/partner/list')">← 返回伙伴列表</button>
      <!--
        20261113-chenweihua：档案卡改为上下两段。
        上段 pf-head 是原有的「头像 + 名称/标识 + 指标」身份行；下段 pf-info 直接承载原先放在
        「基础信息」「角色分级」两个页签里的数据（字段一个不减），省掉「看一眼属性还要切页签」的往返。
      -->
      <section class="profile">
        <div class="pf-head">
          <div class="pf-avatar">{{ partner.shortName.slice(0, 1) }}</div>
          <div class="pf-main">
            <div class="pf-name">
              <h1>{{ partner.name }}</h1>
              <PvBadge kind="status" :value="partner.status" />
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
              <strong :style="{ color: partner.riskScore >= 60 ? '#D64545' : '#2FA36B' }">{{ partner.riskScore }}</strong>
            </div>
            <div class="pf-flow">
              <NDropdown
                v-if="statusFlow[partner.status]?.length"
                trigger="click"
                :options="statusFlow[partner.status].map(s => ({ label: `流转为「${s}」`, key: s }))"
                @select="(k: string) => setPartnerStatus(partner!.id, k as never, '人工流转')"
              >
                <NButton size="small" type="primary">状态流转</NButton>
              </NDropdown>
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
                <NButton size="small" @click="openGrade(r.type, r.grade)">调整等级</NButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      <NTabs v-model:value="tab" type="line" animated>
        <NTabPane name="contacts" :tab="`联系人 (${contacts.length})`">
          <NDataTable
            size="small"
            :bordered="false"
            :data="contacts"
            :columns="[
              { title: '姓名', key: 'name' },
              { title: '职务', key: 'title' },
              { title: '决策链', key: 'decisionRole' },
              { title: '电话', key: 'phone' },
              { title: '邮箱', key: 'email' },
              { title: '默认', key: 'isPrimary', render: (r: any) => (r.isPrimary ? '★' : '') }
            ]"
          />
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

        <NTabPane name="follows" :tab="`跟进 (${follows.length})`">
          <template #tab-extra>
            <NButton size="tiny" type="primary" @click="followModal = true">＋ 写跟进</NButton>
          </template>
          <div class="follow-list">
            <div v-for="f in follows" :key="f.id" class="follow-item">
              <div class="fi-head">
                <PvBadge kind="role" value="service" />
                <strong>{{ f.followType }}</strong>
                <span>{{ f.followerName }} · {{ f.createTime }}</span>
              </div>
              <p>{{ f.content }}</p>
              <div class="fi-next">下一步：{{ f.nextPlan }}（{{ f.nextTime }}）</div>
            </div>
          </div>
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
      </NTabs>

      <NModal v-model:show="followModal" preset="card" title="写跟进记录" style="width: 480px">
        <NForm label-placement="left" label-width="70" size="small">
          <NFormItem label="方式">
            <NSelect
              v-model:value="followForm.followType"
              :options="['电话', '拜访', '线上', '会议', '其它'].map(s => ({ label: s, value: s }))"
            />
          </NFormItem>
          <NFormItem label="内容">
            <NInput v-model:value="followForm.content" type="textarea" :rows="3" />
          </NFormItem>
          <NFormItem label="下一步"><NInput v-model:value="followForm.nextPlan" /></NFormItem>
          <NFormItem label="计划日期">
            <NInput v-model:value="followForm.nextTime" placeholder="YYYY-MM-DD" />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="followModal = false">取消</NButton>
            <NButton type="primary" @click="submitFollow">保存</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal v-model:show="gradeModal" preset="card" title="调整角色等级" style="width: 420px">
        <NForm label-placement="left" label-width="70" size="small">
          <NFormItem label="角色"><NInput :value="roleLabel[gradeForm.roleType]" disabled /></NFormItem>
          <NFormItem label="新等级"><NSelect v-model:value="gradeForm.grade" :options="gradeOptions" /></NFormItem>
          <NFormItem label="理由">
            <NInput
              v-model:value="gradeForm.reason"
              type="textarea"
              :rows="2"
              placeholder="审批预留：对接 Flowable 后走等级调整流程"
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="gradeModal = false">取消</NButton>
            <NButton type="primary" @click="submitGrade">确认调整</NButton>
          </NSpace>
        </template>
      </NModal>
    </div>
    <div v-else class="notfound">
      <p>未找到该伙伴档案。</p>
      <NButton @click="router.push('/partner/list')">返回列表</NButton>
    </div>
  </PartnerFrame>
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
.pf-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-end;
}
.pf-stat {
  text-align: right;
}
.pf-stat span {
  display: block;
  font-size: 11px;
  color: var(--pv-faint);
}
.pf-stat strong {
  font-size: 20px;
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
.follow-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.follow-item {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
}
.fi-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 7px;
}
.fi-head strong {
  font-size: 13px;
}
.fi-head span {
  font-size: 12px;
  color: var(--pv-faint);
  margin-left: auto;
}
.follow-item p {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.fi-next {
  font-size: 12px;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  padding: 4px 8px;
  border-radius: 4px;
  display: inline-block;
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
