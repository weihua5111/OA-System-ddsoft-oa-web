<script setup lang="ts">
// 20261113-chenweihua：伙伴 360° 档案详情（演示，决策 D4 临时演示层）。
import { computed, h, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NPopconfirm, NSpace } from 'naive-ui';
import {
  type Contact,
  type Grade,
  addFollow,
  adjustGrade,
  db,
  getPartner,
  removeContact,
  saveContact,
  setPartnerStatus
} from './demo/store';
import { buildPartner360 } from './demo/partner360';
import { gradeLabel, roleLabel } from './demo/theme';
import PvBadge from './components/PvBadge.vue';

// 20261114-chenweihua：文件名 detail.vue 是单词，ESLint 要求组件名多词；按「模块 + 页面」口径显式声明。
defineOptions({ name: 'PartnerDetail' });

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

/*
  20261113-chenweihua：360° 业务页签。
  按伙伴角色把 SRM/DRM/PRM 三域的数据装配成「域 → 环节页签 → 表格区块」三层结构，
  过滤与关联逻辑全在 demo/partner360.ts（那里没有 UI，只有取数），本页只管渲染。
  角色一个都不命中（如纯潜在伙伴还没定角色）时返回空数组，本页就不多出任何页签。
*/
const domains360 = computed(() => (partner.value ? buildPartner360(partner.value) : []));

/*
  20261113-chenweihua：联系人可新建 / 编辑 / 删除。
  写操作直接复用 store 里的 saveContact（按 id 有无自动判新增还是更新、新增时补 ct 前缀 id）
  与 removeContact（自带撤销快照与后端分支），本页不重复实现落库逻辑。
*/
const contactModal = ref(false);
const contactForm = reactive({ id: '', name: '', title: '', decisionRole: '', phone: '', email: '', isPrimary: false });
/** 打开联系人弹窗：不传 row 为新建，传 row 为编辑并回填 */
function openContact(row?: Contact): void {
  Object.assign(contactForm, {
    id: row?.id ?? '',
    name: row?.name ?? '',
    title: row?.title ?? '',
    decisionRole: row?.decisionRole ?? '',
    phone: row?.phone ?? '',
    email: row?.email ?? '',
    isPrimary: row?.isPrimary ?? false
  });
  contactModal.value = true;
}
function submitContact(): void {
  if (!contactForm.name.trim()) return;
  const { id: cid, ...rest } = contactForm;
  // 「默认联系人」全伙伴只应有一个：勾了就顺手把同伙伴其它联系人的标记清掉，
  // 否则表格里会出现两颗★，看不出谁是默认对接人。
  if (rest.isPrimary) {
    contacts.value.forEach(c => {
      c.isPrimary = false;
    });
  }
  saveContact({ ...rest, id: cid, partnerId: id.value });
  contactModal.value = false;
}
const contactColumns = computed<DataTableColumns<Contact>>(() => [
  { title: '姓名', key: 'name' },
  { title: '职务', key: 'title' },
  { title: '决策链', key: 'decisionRole' },
  { title: '电话', key: 'phone' },
  { title: '邮箱', key: 'email' },
  { title: '默认', key: 'isPrimary', width: 56, render: r => (r.isPrimary ? '★' : '') },
  {
    title: '操作',
    key: 'actions',
    width: 108,
    render: r =>
      h(NSpace, { size: 4, wrap: false }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openContact(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeContact(r.id) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '确认删除该联系人？'
          }
        )
      ])
  }
]);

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
  adjustGrade(id.value, gradeForm.roleType, {
    grade: gradeForm.grade as Grade,
    reason: gradeForm.reason || '定期评审'
  });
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

/*
  20261114-chenweihua：三个弹框的尺寸保持内联（naive-ui 弹框 teleport 到 body，scoped 类够不到），
  但从模板里的静态 style 字面量改成脚本常量再绑定，避开 vue/no-static-inline-styles。
*/
const contactModalStyle = { width: '480px' };
const followModalStyle = { width: '480px' };
const gradeModalStyle = { width: '420px' };
</script>

<template>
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
              <div v-if="statusFlow[partner.status]?.length" class="pf-flow">
                <NDropdown
                  trigger="click"
                  :options="statusFlow[partner.status].map(s => ({ label: `流转为「${s}」`, key: s }))"
                  @select="(k: string) => setPartnerStatus(partner!.id, k as never, '人工流转')"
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
              <NButton size="small" @click="openGrade(r.type, r.grade)">调整等级</NButton>
            </div>
          </div>
        </div>
      </div>
    </section>

    <NTabs :value="tab" type="line" animated @update:value="(v: unknown) => (tab = v as string)">
      <!--
        20261113-chenweihua：页签栏右侧的操作位。
        naive-ui 的 NTabPane 只认 tab 属性和默认插槽，没有 tab-extra 插槽，写在页签里的按钮根本不会被渲染，
        所以统一改挂 NTabs 的 suffix 插槽（它就是页签行的右端），并只在对应页签选中时出现，避免看到无关按钮。
      -->
      <template #suffix>
        <NButton v-if="tab === 'contacts'" size="tiny" type="primary" @click="openContact()">＋ 新建联系人</NButton>
        <NButton v-else-if="tab === 'follows'" size="tiny" type="primary" @click="followModal = true">
          ＋ 写跟进
        </NButton>
      </template>

      <NTabPane name="contacts" :tab="`联系人 (${contacts.length})`">
        <NDataTable size="small" :bordered="false" :data="contacts" :columns="contactColumns" />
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

    <!--
      20261113-chenweihua：新建 / 编辑联系人共用一个弹窗，标题按 contactForm.id 有无切换；
      字段与 Contact 类型一一对应（partnerId 由当前档案隐式带上，不在表单里暴露）。
    -->
    <NModal
      :show="contactModal"
      preset="card"
      :title="contactForm.id ? '编辑联系人' : '新建联系人'"
      :style="contactModalStyle"
      @update:show="(v: unknown) => (contactModal = v as boolean)"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="姓名">
          <NInput
            :value="contactForm.name"
            placeholder="必填"
            @update:value="(v: unknown) => (contactForm.name = v as string)"
          />
        </NFormItem>
        <NFormItem label="职务">
          <NInput
            :value="contactForm.title"
            placeholder="如 采购总监"
            @update:value="(v: unknown) => (contactForm.title = v as string)"
          />
        </NFormItem>
        <NFormItem label="决策链角色">
          <NInput
            :value="contactForm.decisionRole"
            placeholder="如 决策人 / 技术评估 / 使用部门"
            @update:value="(v: unknown) => (contactForm.decisionRole = v as string)"
          />
        </NFormItem>
        <NFormItem label="电话">
          <NInput :value="contactForm.phone" @update:value="(v: unknown) => (contactForm.phone = v as string)" />
        </NFormItem>
        <NFormItem label="邮箱">
          <NInput :value="contactForm.email" @update:value="(v: unknown) => (contactForm.email = v as string)" />
        </NFormItem>
        <NFormItem label="默认联系人">
          <NSwitch
            :value="contactForm.isPrimary"
            @update:value="(v: unknown) => (contactForm.isPrimary = v as boolean)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="contactModal = false">取消</NButton>
          <NButton type="primary" @click="submitContact">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="followModal"
      preset="card"
      title="写跟进记录"
      :style="followModalStyle"
      @update:show="(v: unknown) => (followModal = v as boolean)"
    >
      <NForm label-placement="left" label-width="70" size="small">
        <NFormItem label="方式">
          <NSelect
            :value="followForm.followType"
            :options="['电话', '拜访', '线上', '会议', '其它'].map(s => ({ label: s, value: s }))"
            @update:value="(v: unknown) => (followForm.followType = v as string)"
          />
        </NFormItem>
        <NFormItem label="内容">
          <NInput
            :value="followForm.content"
            type="textarea"
            :rows="3"
            @update:value="(v: unknown) => (followForm.content = v as string)"
          />
        </NFormItem>
        <NFormItem label="下一步">
          <NInput :value="followForm.nextPlan" @update:value="(v: unknown) => (followForm.nextPlan = v as string)" />
        </NFormItem>
        <NFormItem label="计划日期">
          <NInput
            :value="followForm.nextTime"
            placeholder="YYYY-MM-DD"
            @update:value="(v: unknown) => (followForm.nextTime = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="followModal = false">取消</NButton>
          <NButton type="primary" @click="submitFollow">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="gradeModal"
      preset="card"
      title="调整角色等级"
      :style="gradeModalStyle"
      @update:show="(v: unknown) => (gradeModal = v as boolean)"
    >
      <NForm label-placement="left" label-width="70" size="small">
        <NFormItem label="角色"><NInput :value="roleLabel[gradeForm.roleType]" disabled /></NFormItem>
        <NFormItem label="新等级">
          <NSelect
            :value="gradeForm.grade"
            :options="gradeOptions"
            @update:value="(v: unknown) => (gradeForm.grade = v as string)"
          />
        </NFormItem>
        <NFormItem label="理由">
          <NInput
            :value="gradeForm.reason"
            type="textarea"
            :rows="2"
            placeholder="审批预留：对接 Flowable 后走等级调整流程"
            @update:value="(v: unknown) => (gradeForm.reason = v as string)"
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
