<script setup lang="ts">
// 20261113-chenweihua：伙伴生态 PRM 完整工作台（决策 D4 临时演示层）。
// 依赖：PvEntity/PvChart、demo/business、demo/store。被依赖：路由 /partner/prm。
// 约束：继承主项目主题；七页签全 CRUD + 状态流转 + 撞单拦截；审批仅预留；后端落地后移除。
import { computed, reactive, ref } from 'vue';
import { bdb, registerDeal } from './demo/business';
import { pushToast } from './demo/store';
import PvPage from './components/PvPage.vue';
// 20261226-chenweihua：报备规则说明收成按钮旁问号悬停提示
import PvHelpTip from './components/PvHelpTip.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PvEntity, { type FieldDef, type WorkflowDef } from './components/PvEntity.vue';
import PvChart from './components/PvChart.vue';

// 文件名由路由约定固定为 prm.vue（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerPrm' });

const tab = ref('cert');
/**
 * 20261114-chenweihua：字段定义工厂收敛为 3 参（key / label / 其余属性对象），
 * 原 6 参写法超出项目 max-params ≤ 3 硬约束；各字段的属性含义与顺序保持不变。
 */
const F = (key: string, label: string, rest: Omit<FieldDef, 'key' | 'label'> = {}): FieldDef => ({
  key,
  label,
  type: 'text',
  ...rest
});
/** 报备弹窗宽度写在脚本里，模板不写静态内联样式（vue/no-static-inline-styles） */
const MODAL_STYLE = { width: '520px' };
const ceStatus = { active: ['有效', 'success'], expiring: ['临期', 'warning'], expired: ['已过期', 'error'] } as Record<
  string,
  [string, string]
>;
const drStatus = {
  protected: ['保护中', 'success'],
  expired: ['已过期', ''],
  conflict: ['撞单', 'error'],
  won: ['已成交', 'info']
} as Record<string, [string, string]>;
const joStage = {
  lead: ['线索', ''],
  proposal: ['方案', 'info'],
  negotiation: ['谈判', 'warning'],
  won: ['赢单', 'success'],
  lost: ['输单', 'error']
} as Record<string, [string, string]>;
const cmStatus = { calc: ['试算', 'warning'], approved: ['已审批', 'info'], paid: ['已结算', 'success'] } as Record<
  string,
  [string, string]
>;
const tkStatus = {
  open: ['待派单', 'warning'],
  assigned: ['处理中', 'info'],
  resolved: ['已解决', 'success']
} as Record<string, [string, string]>;
const tkPriority = { high: ['高', 'error'], medium: ['中', 'warning'], low: ['低', ''] } as Record<
  string,
  [string, string]
>;
const opts = (m: Record<string, [string, string]>) => Object.entries(m).map(([value, c]) => ({ label: c[0], value }));
const levelOpts = ['注册', '认证', '银牌', '金牌', '战略'].map(v => ({ label: v, value: v }));

const partnerOpts = ['云启信息', '数智云图', '海纳百川', '捷顺供应链'].map(v => ({ label: v, value: v }));
const ceFields = [
  F('partner', '伙伴', { type: 'select', options: partnerOpts, required: true, group: '认证信息' }),
  F('level', '认证级别', {
    type: 'select',
    width: 110,
    options: levelOpts,
    required: true,
    group: '认证信息',
    help: '级别决定价格政策与资源分配'
  }),
  F('validTo', '有效期至', { type: 'date', width: 120, required: true, group: '认证信息' }),
  F('status', '状态', { type: 'status', width: 100, group: '年审' })
];
const ceWf: WorkflowDef[] = [{ label: '年审续期', when: ['expiring', 'expired'], to: 'active', tone: 'success' }];
const drFields = [
  F('partner', '报备伙伴', { type: 'select', width: 120, options: partnerOpts, required: true, group: '报备信息' }),
  F('customer', '客户', {
    type: 'text',
    width: 120,
    required: true,
    group: '报备信息',
    help: '撞单检测键：同客户+同项目'
  }),
  F('project', '项目', { type: 'text', required: true, group: '报备信息' }),
  F('amount', '预计金额', { type: 'wan', width: 110, required: true, group: '报备信息' }),
  F('expectedDate', '预计签单', { type: 'date', width: 120, group: '保护期' }),
  F('protectUntil', '保护期至', {
    type: 'date',
    width: 120,
    required: true,
    group: '保护期',
    help: '保护期内直销不得触碰'
  }),
  F('status', '状态', { type: 'status', width: 90, group: '保护期' })
];
const drWf: WorkflowDef[] = [
  { label: '标记成交', when: ['protected'], to: 'won', tone: 'success' },
  { label: '过期', when: ['protected'], to: 'expired', tone: 'warning' }
];
const joFields = [
  F('partner', '伙伴', { type: 'select', width: 120, options: partnerOpts, required: true, group: '商机信息' }),
  F('name', '联合商机', { type: 'text', required: true, group: '商机信息' }),
  F('stage', '阶段', { type: 'status', width: 90, required: true, group: '商机信息' }),
  F('amount', '金额', { type: 'wan', width: 100, required: true, group: '商机信息' }),
  F('owner', '我方负责人', { type: 'text', width: 110, required: true, group: '协同' }),
  F('crmOpp', 'CRM商机', {
    type: 'text',
    width: 120,
    required: true,
    group: '协同',
    help: '与CRM双向关联、阶段同步'
  })
];
const joWf: WorkflowDef[] = [
  { label: '推进方案', when: ['lead'], to: 'proposal' },
  { label: '进入谈判', when: ['proposal'], to: 'negotiation' },
  { label: '赢单', when: ['negotiation'], to: 'won', tone: 'success' },
  { label: '输单', when: ['negotiation'], to: 'lost', tone: 'error' }
];
const cmFields = [
  F('partner', '伙伴', { type: 'select', width: 130, options: partnerOpts, required: true, group: '结算信息' }),
  F('deal', '商机', { type: 'text', required: true, group: '结算信息' }),
  F('amount', '成交额', { type: 'wan', width: 110, required: true, group: '金额' }),
  F('rate', '佣金比例', { type: 'percent', width: 90, required: true, group: '金额', help: '按伙伴级别×产品线定率' }),
  F('status', '状态', { type: 'status', width: 100, group: '结算' })
];
const cmWf: WorkflowDef[] = [
  { label: '审批', when: ['calc'], to: 'approved' },
  { label: '结算', when: ['approved'], to: 'paid', tone: 'success' }
];
const tkFields = [
  F('partner', '伙伴', { type: 'select', width: 120, options: partnerOpts, required: true, group: '工单信息' }),
  F('type', '类型', {
    type: 'select',
    width: 100,
    options: ['技术支持', '售前支持', '售后支持'].map(v => ({ label: v, value: v })),
    required: true,
    group: '工单信息'
  }),
  F('title', '标题', { type: 'text', required: true, group: '工单信息' }),
  F('priority', '优先级', {
    type: 'select',
    width: 130,
    options: [
      { label: '高', value: 'high' },
      { label: '中', value: 'medium' },
      { label: '低', value: 'low' }
    ],
    required: true,
    group: '工单信息'
  }),
  F('assignee', '处理人', { type: 'text', width: 100, group: '处理' }),
  F('status', '状态', { type: 'status', width: 100, group: '处理' })
];
const tkWf: WorkflowDef[] = [
  { label: '派单', when: ['open'], to: 'assigned' },
  { label: '解决', when: ['assigned'], to: 'resolved', tone: 'success' }
];
const trFields = [
  F('partner', '伙伴', { type: 'select', width: 130, options: partnerOpts, required: true, group: '培训信息' }),
  F('course', '课程', { type: 'text', required: true, group: '培训信息' }),
  F('score', '成绩', { type: 'number', width: 80, required: true, group: '认证', help: '≥60 分通过认证' }),
  F('certified', '已认证', { type: 'switch', group: '认证' }),
  F('date', '日期', { type: 'date', width: 110, group: '培训信息' })
];

const regShow = ref(false);
const regForm = reactive({
  partner: '云启信息',
  customer: '',
  project: '',
  amount: 100,
  expectedDate: '2026-12-31',
  protectUntil: '2027-03-01'
});
/*
  20261114-chenweihua：模板里不写带参 v-model（本仓 ESLint 的 vue/no-v-model-argument 判 error），
  统一写成 :value + @update:value；取值语义与原 v-model 一致（空值回落到初始值）。
*/
function setTab(v: string | number): void {
  tab.value = String(v);
}
function setRegShow(v: boolean): void {
  regShow.value = v;
}
function setRegPartner(v: string | number | null): void {
  regForm.partner = v === null ? '' : String(v);
}
function setRegText(field: 'customer' | 'project' | 'expectedDate' | 'protectUntil', v: string | null): void {
  regForm[field] = v ?? '';
}
function setRegAmount(v: number | null): void {
  regForm.amount = v ?? 0;
}
// 20261115-mavis：registerDeal 已接后台路由（审计 F2）。ok:false 且无 conflict＝后台写入失败，
// 原因由全局请求层原样弹出，弹窗保留可重试；只有真撞单才弹撞单文案。
async function submitReg(): Promise<void> {
  if (!regForm.customer.trim() || !regForm.project.trim()) {
    pushToast('warning', '请填写客户与项目');
    return;
  }
  const res = await registerDeal({
    partner: regForm.partner,
    customer: regForm.customer,
    project: regForm.project,
    amount: regForm.amount,
    expectedDate: regForm.expectedDate,
    protectUntil: regForm.protectUntil
  });
  if (!res.ok) {
    if (res.conflict) {
      pushToast('error', `撞单：「${res.conflict.partner}」已保护该客户+项目（至 ${res.conflict.protectUntil}）`);
    }
    return;
  }
  pushToast('success', '商机报备成功，进入保护期');
  regShow.value = false;
  Object.assign(regForm, { customer: '', project: '' });
}
const certDist = computed(() => {
  const m: Record<string, number> = {};
  bdb.certifications.forEach(c => {
    m[c.level] = (m[c.level] ?? 0) + 1;
  });
  return Object.entries(m).map(([label, value]) => ({ label, value }));
});
// 顶部指标卡：统一用 PvStatItem，tone 是语义名而非色值，类型收窄后直接对上 PvStatCard
const kpis = computed<PvStatItem[]>(() => [
  {
    label: '认证伙伴',
    value: bdb.certifications.length,
    icon: 'mdi:shield-check-outline',
    tone: 'primary'
  },
  {
    label: '保护中商机',
    value: bdb.dealRegs.filter(d => d.status === 'protected').length,
    icon: 'mdi:lock-outline',
    tone: 'success'
  },
  { label: '联合商机', value: bdb.jointOpps.length, icon: 'mdi:handshake-outline', tone: 'info' },
  {
    label: '待结算佣金',
    value: bdb.commissions.filter(c => c.status !== 'paid').length,
    icon: 'mdi:cash-plus',
    tone: 'warning'
  },
  {
    label: '开放工单',
    value: bdb.tickets.filter(t => t.status !== 'resolved').length,
    icon: 'mdi:alert-circle-outline',
    tone: 'danger'
  }
]);
</script>

<template>
  <PvPage
    title="伙伴生态 PRM"
    desc="认证 → 商机报备（撞单+保护期）→ 联合商机 → 分润结算 → 支持工单 → 培训认证 → 生态评级。全链路 CRUD + 状态流转，审批仅预留。"
  >
    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="k in kpis" :key="k.label">
        <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
      </NGi>
    </NGrid>
    <NTabs :value="tab" type="line" animated @update:value="setTab">
      <NTabPane name="cert" tab="伙伴认证">
        <PvEntity
          :rows="bdb.certifications"
          :fields="ceFields"
          :status-map="ceStatus"
          :workflow="ceWf"
          create-label="＋ 新建认证"
          :search-keys="['partner', 'level']"
          :filters="[{ key: 'status', label: '状态', options: opts(ceStatus) }]"
        />
      </NTabPane>
      <NTabPane name="deal" tab="商机报备">
        <PvEntity
          :rows="bdb.dealRegs"
          :fields="drFields"
          :status-map="drStatus"
          :workflow="drWf"
          :search-keys="['partner', 'customer', 'project']"
          :filters="[{ key: 'status', label: '状态', options: opts(drStatus) }]"
        >
          <!--
            报备动作不是普通 CRUD 新建（要走撞单检测弹窗），放在本页检索条右侧。
            20261113-chenweihua：不写 size，用默认 medium，与检索条输入框同高。
          -->
          <template #extra-actions>
            <!-- 20261226-chenweihua：报备规则由页签底部整块说明收成「＋ 商机报备」按钮旁问号悬停提示，不再占版面 -->
            <PvHelpTip>
              保护期内我方直销不得触碰；同客户+同项目重复报备触发撞单拦截（入口在本页签检索条右侧「＋ 商机报备」）。
            </PvHelpTip>
            <NButton type="primary" @click="regShow = true">＋ 商机报备</NButton>
          </template>
        </PvEntity>
      </NTabPane>
      <NTabPane name="joint" tab="联合商机">
        <PvEntity
          :rows="bdb.jointOpps"
          :fields="joFields"
          :status-map="joStage"
          :workflow="joWf"
          create-label="＋ 新建联合商机"
          :search-keys="['partner', 'name', 'crmOpp']"
          :filters="[{ key: 'stage', label: '阶段', options: opts(joStage) }]"
        >
          <template #drawer-extra="{ row }">
            <div class="extra">
              <div class="extra-title">CRM 双向关联</div>
              <p class="note">关联 CRM 商机 {{ row.crmOpp }}，阶段同步（P2 细化）。</p>
            </div>
          </template>
        </PvEntity>
      </NTabPane>
      <NTabPane name="commission" tab="分润结算">
        <PvEntity
          :rows="bdb.commissions"
          :fields="cmFields"
          :status-map="cmStatus"
          :workflow="cmWf"
          create-label="＋ 新建佣金"
          :search-keys="['partner', 'deal']"
          :filters="[{ key: 'status', label: '状态', options: opts(cmStatus) }]"
        />
      </NTabPane>
      <NTabPane name="support" tab="支持工单">
        <PvEntity
          :rows="bdb.tickets"
          :fields="tkFields"
          :status-map="tkStatus"
          :workflow="tkWf"
          create-label="＋ 新建工单"
          :search-keys="['partner', 'title', 'type']"
          :filters="[
            { key: 'status', label: '状态', options: opts(tkStatus) },
            { key: 'priority', label: '优先级', options: opts(tkPriority) }
          ]"
        />
      </NTabPane>
      <NTabPane name="training" tab="培训认证">
        <PvEntity
          :rows="bdb.trainings"
          :fields="trFields"
          create-label="＋ 新建培训"
          :search-keys="['partner', 'course']"
        >
          <template #drawer-extra="{ row }">
            <div class="extra">
              <div class="extra-title">认证结果</div>
              <p class="note" :style="{ color: row.certified ? 'var(--pv-success)' : 'var(--pv-warning)' }">
                {{ row.certified ? '已通过认证' : '未通过（需补考）' }} · 成绩 {{ row.score }}
              </p>
            </div>
          </template>
        </PvEntity>
      </NTabPane>
      <NTabPane name="eco" tab="生态评级">
        <div class="eco-grid">
          <div class="panel">
            <div class="p-head">认证级别分布</div>
            <PvChart type="donut" :data="certDist" :height="200" unit="家" />
          </div>
          <div class="panel">
            <div class="p-head">生态健康度</div>
            <div class="eco-row">
              <span>活跃伙伴</span>
              <strong>{{ bdb.certifications.filter(c => c.status === 'active').length }}</strong>
            </div>
            <div class="eco-row">
              <span>商机转化率</span>
              <strong>
                {{ Math.round((bdb.dealRegs.filter(d => d.status === 'won').length / bdb.dealRegs.length) * 100) }}%
              </strong>
            </div>
            <div class="eco-row">
              <span>联合赢单</span>
              <strong>{{ bdb.jointOpps.filter(j => j.stage === 'won').length }}</strong>
            </div>
            <div class="eco-row">
              <span>培训认证率</span>
              <strong>
                {{ Math.round((bdb.trainings.filter(t => t.certified).length / bdb.trainings.length) * 100) }}%
              </strong>
            </div>
          </div>
        </div>
      </NTabPane>
    </NTabs>

    <NModal :show="regShow" preset="card" title="商机报备（撞单检测）" :style="MODAL_STYLE" @update:show="setRegShow">
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="regForm.partner"
            :options="['云启信息', '数智云图', '海纳百川', '捷顺供应链'].map(s => ({ label: s, value: s }))"
            @update:value="setRegPartner"
          />
        </NFormItem>
        <NFormItem label="客户">
          <NInput
            :value="regForm.customer"
            placeholder="客户名称（撞单检测键）"
            @update:value="setRegText('customer', $event)"
          />
        </NFormItem>
        <NFormItem label="项目">
          <NInput
            :value="regForm.project"
            placeholder="项目名称（撞单检测键）"
            @update:value="setRegText('project', $event)"
          />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="金额(万)">
              <NInputNumber :value="regForm.amount" :min="0" class="full-width" @update:value="setRegAmount" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="预计签单">
              <NInput :value="regForm.expectedDate" @update:value="setRegText('expectedDate', $event)" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="保护期至">
          <NInput :value="regForm.protectUntil" @update:value="setRegText('protectUntil', $event)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="regShow = false">取消</NButton>
          <NButton type="primary" @click="submitReg">提交报备</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.note {
  font-size: 12px;
  color: var(--pv-muted);
  margin: 10px 0 0;
}
.extra {
  margin-top: 16px;
}
.extra-title {
  font-size: 13px;
  color: var(--pv-muted);
  margin-bottom: 6px;
}
.eco-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  align-items: start;
}
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
}
.eco-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 13px;
  color: var(--pv-text-2);
}
.eco-row strong {
  color: var(--pv-text);
  font-size: 15px;
}
.full-width {
  width: 100%;
}
@media (max-width: 1000px) {
  .eco-grid {
    grid-template-columns: 1fr;
  }
}
</style>
