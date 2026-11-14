<script setup lang="ts">
// 20261113-chenweihua：渠道管理 DRM 完整工作台（决策 D4 临时演示层）。
// 依赖：PvEntity/PvChart、demo/business、demo/store。被依赖：路由 /partner/drm。
// 约束：继承主项目主题；六页签全 CRUD + 状态流转；审批仅预留；后端落地后移除。
import { computed, h, ref } from 'vue';
import { type TreeOption } from 'naive-ui';
import { type ChannelNode, bdb } from './demo/business';
import PvPage from './components/PvPage.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PvEntity, { type FieldDef, type WorkflowDef } from './components/PvEntity.vue';

// 20261114-chenweihua：文件名由路由约定固定为 drm（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerDrm' });

const tab = ref('auth');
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
const auStatus = { active: ['生效', 'success'], expiring: ['临期', 'warning'], expired: ['已过期', 'error'] } as Record<
  string,
  [string, string]
>;
const storeStatus = { open: ['营业', 'success'], closed: ['停业', ''], renovating: ['装修', 'warning'] } as Record<
  string,
  [string, string]
>;
const crStatus = { normal: ['正常', 'success'], warning: ['预警', 'warning'], blocked: ['冻结', 'error'] } as Record<
  string,
  [string, string]
>;
const soStatus = {
  pending: ['待确认', 'warning'],
  confirmed: ['已确认', 'info'],
  shipped: ['已发货', 'info'],
  received: ['已签收', 'success']
} as Record<string, [string, string]>;
const viStatus = { open: ['稽查中', 'warning'], appeal: ['申诉中', 'info'], penalized: ['已处罚', 'error'] } as Record<
  string,
  [string, string]
>;
const mdStatus = {
  apply: ['申请', 'warning'],
  approved: ['已批', 'info'],
  executed: ['已执行', 'info'],
  reimbursed: ['已核销', 'success']
} as Record<string, [string, string]>;
const rsStatus = { calc: ['试算', 'warning'], confirmed: ['已确认', 'info'], paid: ['已兑现', 'success'] } as Record<
  string,
  [string, string]
>;
const opts = (m: Record<string, [string, string]>) => Object.entries(m).map(([value, c]) => ({ label: c[0], value }));

const dealerOpts = ['广联达渠道', '南方联合', '星驰分销', '北辰代理', '西部天成'].map(v => ({ label: v, value: v }));
const levelOpts = ['总代', '一级代理', '二级分销', '零售终端'].map(v => ({ label: v, value: v }));
const auFields = [
  F('dealer', '经销商', { type: 'select', options: dealerOpts, required: true, group: '授权信息' }),
  F('level', '授权级别', { type: 'select', width: 110, options: levelOpts, required: true, group: '授权信息' }),
  F('region', '授权区域', {
    width: 110,
    required: true,
    group: '授权信息',
    help: '超授权区域订单自动拦截'
  }),
  F('products', '授权产品', { width: 120, required: true, group: '授权信息' }),
  F('exclusive', '排他授权', { type: 'switch', group: '授权信息', help: '排他区域内不再授权第二家' }),
  F('start', '生效日期', { type: 'date', width: 120, group: '有效期' }),
  F('end', '到期日期', { type: 'date', width: 120, required: true, group: '有效期' }),
  F('status', '状态', { type: 'status', width: 90, group: '有效期' })
];
const auWf: WorkflowDef[] = [{ label: '续签', when: ['expiring', 'expired'], to: 'active', tone: 'success' }];
const storeFields = [
  F('dealer', '经销商', { width: 130 }),
  F('name', '门店', {}),
  F('city', '城市', { width: 90 }),
  F('area', '面积㎡', { type: 'number', width: 90 }),
  F('status', '状态', { type: 'status', width: 90 })
];
const storeWf: WorkflowDef[] = [
  { label: '开业', when: ['renovating', 'closed'], to: 'open', tone: 'success' },
  { label: '停业', when: ['open'], to: 'closed', tone: 'warning' }
];
const crFields = [
  F('dealer', '经销商', { type: 'select', options: dealerOpts, required: true, group: '授信信息' }),
  F('limit', '信用额度', {
    type: 'wan',
    width: 100,
    required: true,
    group: '授信信息',
    help: '使用超80%自动预警'
  }),
  F('used', '已用额度', { type: 'wan', width: 100, group: '授信信息' }),
  F('terms', '账期', {
    type: 'select',
    width: 100,
    options: ['预付', '月结30', '月结45', '月结60'].map(v => ({ label: v, value: v })),
    required: true,
    group: '授信信息'
  }),
  F('status', '状态', { type: 'status', width: 90, group: '管控' })
];
const crWf: WorkflowDef[] = [
  { label: '解冻', when: ['blocked'], to: 'normal', tone: 'success' },
  { label: '冻结', when: ['normal', 'warning'], to: 'blocked', tone: 'error' }
];
const ppFields = [
  F('product', '产品', { required: true, group: '四级价盘' }),
  F('factory', '出厂价', { type: 'number', width: 90, required: true, group: '四级价盘', unit: '元' }),
  F('wholesale', '批发价', { type: 'number', width: 90, required: true, group: '四级价盘', unit: '元' }),
  F('distribution', '分销价', { type: 'number', width: 90, required: true, group: '四级价盘', unit: '元' }),
  F('retail', '建议零售', { type: 'number', width: 100, required: true, group: '四级价盘', unit: '元' }),
  F('minPrice', '最低限价', {
    type: 'number',
    width: 100,
    required: true,
    group: '价格管控',
    help: '低于限价触发低价/窜货预警'
  })
];
const rpLines = {
  key: 'tierLines',
  title: '返利阶梯',
  fields: [
    { key: 'min', label: '达标下限(万)', type: 'number' as const, width: 130 },
    { key: 'rate', label: '返点%', type: 'number' as const, width: 90 }
  ]
};
const rpFields = [
  F('name', '政策名称', { required: true, group: '政策信息' }),
  F('type', '返利类型', {
    type: 'select',
    width: 120,
    options: ['按额阶梯', '达成率', '单品', '销量奖励'].map(v => ({ label: v, value: v })),
    required: true,
    group: '政策信息'
  }),
  F('period', '核算周期', {
    type: 'select',
    width: 100,
    options: ['月度', '季度', '年度'].map(v => ({ label: v, value: v })),
    required: true,
    group: '政策信息'
  }),
  F('status', '状态', { type: 'status', width: 90, group: '政策信息' })
];
const rsFields = [
  F('dealer', '经销商', { type: 'select', width: 130, options: dealerOpts, required: true, group: '结算信息' }),
  F('policy', '政策', { width: 130, required: true, group: '结算信息' }),
  F('period', '周期', { width: 90, group: '结算信息' }),
  F('base', '基数', { type: 'wan', width: 90, required: true, group: '金额' }),
  F('rate', '比例', { type: 'percent', width: 80, required: true, group: '金额' }),
  F('amount', '返利', { type: 'wan', width: 90, group: '金额', help: '按规则自动核算，禁止线下口头承诺' }),
  F('status', '状态', { type: 'status', width: 90, group: '兑现' })
];
const rsWf: WorkflowDef[] = [
  { label: '确认', when: ['calc'], to: 'confirmed' },
  { label: '兑现', when: ['confirmed'], to: 'paid', tone: 'success' }
];
const soFields = [
  F('orderNo', '订单', { width: 140 }),
  F('dealer', '经销商', {}),
  F('amount', '金额(万)', { type: 'wan', width: 100 }),
  F('date', '日期', { type: 'date', width: 110 }),
  F('status', '状态', { type: 'status', width: 100 })
];
const soWf: WorkflowDef[] = [
  { label: '确认', when: ['pending'], to: 'confirmed' },
  { label: '发货', when: ['confirmed'], to: 'shipped' },
  { label: '签收', when: ['shipped'], to: 'received', tone: 'success' }
];
const sellOutFields = [
  F('dealer', '经销商', { width: 130 }),
  F('period', '期间', { width: 90 }),
  F('sku', 'SKU', {}),
  F('sold', '动销数', { type: 'number', width: 90 }),
  F('amount', '金额(万)', { type: 'wan', width: 100 })
];
const viFields = [
  F('dealer', '经销商', { width: 130 }),
  F('type', '类型', { width: 100 }),
  F('batch', '批次', { width: 110 }),
  F('region', '流向', {}),
  F('status', '状态', { type: 'status', width: 90 }),
  F('penalty', '处罚', {})
];
const viWf: WorkflowDef[] = [
  { label: '受理申诉', when: ['open'], to: 'appeal' },
  { label: '处罚', when: ['open', 'appeal'], to: 'penalized', tone: 'error' }
];
const mdFields = [
  F('dealer', '经销商', { width: 130 }),
  F('activity', '活动', {}),
  F('amount', '金额(万)', { type: 'wan', width: 100 }),
  F('status', '状态', { type: 'status', width: 100 })
];
const mdWf: WorkflowDef[] = [
  { label: '审批', when: ['apply'], to: 'approved' },
  { label: '执行', when: ['approved'], to: 'executed' },
  { label: '核销', when: ['executed'], to: 'reimbursed', tone: 'success' }
];

// 20261114-chenweihua：直接用 naive-ui 的 TreeOption 描述渠道树，
// 自定义 interface 少了索引签名，传给 NTree 时 TS2322（TreeNode[] 不能赋给 TreeOption[]）。
let tk = 0;
function toTree(n: ChannelNode): TreeOption {
  tk += 1;
  return {
    key: `n${tk}`,
    label: `${n.name} · ${n.level} · ${n.region}${n.amount ? ` · ${n.amount}万` : ''}`,
    children: n.children?.map(toTree)
  };
}
const treeData = computed<TreeOption[]>(() => {
  tk = 0;
  return bdb.channelTree.map(toTree);
});
// 顶部指标卡：统一用 PvStatItem，tone 是语义名而非色值，类型收窄后直接对上 PvStatCard
const kpis = computed<PvStatItem[]>(() => [
  {
    label: '生效授权',
    value: bdb.authorizations.filter(a => a.status === 'active').length,
    icon: 'mdi:shield-check-outline',
    tone: 'success'
  },
  {
    label: '营业门店',
    value: bdb.stores.filter(s => s.status === 'open').length,
    icon: 'mdi:storefront-outline',
    tone: 'primary'
  },
  {
    label: '信用预警',
    value: bdb.credits.filter(c => c.status !== 'normal').length,
    icon: 'mdi:credit-card-outline',
    tone: 'warning'
  },
  {
    label: '待兑现返利',
    value: bdb.rebateSettlements.filter(r => r.status !== 'paid').length,
    icon: 'mdi:cash-plus',
    tone: 'info'
  },
  {
    label: '秩序违规',
    value: bdb.violations.filter(v => v.status !== 'penalized').length,
    icon: 'mdi:alert-circle-outline',
    tone: 'danger'
  }
]);
</script>

<template>
  <PvPage
    title="渠道管理 DRM"
    desc="授权与渠道树 → 门店 → 目标与信用 → 四级价格与返利 → 报单/动销/库存 → 市场秩序与 MDF 赋能。全链路 CRUD + 状态流转，审批仅预留。"
  >
    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="k in kpis" :key="k.label">
        <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
      </NGi>
    </NGrid>
    <NTabs :value="tab" type="line" animated @update:value="(v: unknown) => (tab = v as string)">
      <NTabPane name="auth" tab="授权与渠道">
        <div class="auth-grid">
          <div class="panel">
            <div class="p-head">渠道组织树</div>
            <NTree block-line :data="treeData" default-expand-all />
          </div>
          <div>
            <PvEntity
              :rows="bdb.authorizations"
              :fields="auFields"
              :status-map="auStatus"
              :workflow="auWf"
              create-label="＋ 新建授权"
              :search-keys="['dealer', 'region', 'products']"
              :filters="[{ key: 'status', label: '状态', options: opts(auStatus) }]"
            />
          </div>
        </div>
      </NTabPane>
      <NTabPane name="store" tab="门店">
        <PvEntity
          :rows="bdb.stores"
          :fields="storeFields"
          :status-map="storeStatus"
          :workflow="storeWf"
          create-label="＋ 新建门店"
          :search-keys="['dealer', 'name', 'city']"
          :filters="[{ key: 'status', label: '状态', options: opts(storeStatus) }]"
        />
      </NTabPane>
      <NTabPane name="target" tab="目标与信用">
        <div class="panel">
          <div class="p-head">目标达成（2026 Q4）</div>
          <NDataTable
            size="small"
            :bordered="false"
            :data="bdb.targets"
            :columns="[
              { title: '经销商', key: 'dealer' },
              { title: '目标(万)', key: 'target', width: 100 },
              { title: '达成(万)', key: 'achieved', width: 100 },
              {
                title: '达成率',
                key: 'rate',
                width: 180,
                render: (r: any) => {
                  const rate = Math.round((r.achieved / r.target) * 100);
                  return h('div', { class: 'meter' }, [
                    h('span', {
                      style: {
                        width: `${Math.min(100, rate)}%`,
                        background:
                          rate >= 80 ? 'var(--pv-success)' : rate >= 50 ? 'var(--pv-warning)' : 'var(--pv-error)'
                      }
                    }),
                    h('em', `${rate}%`)
                  ]);
                }
              }
            ]"
          />
        </div>
        <h4 class="sub">信用额度（超额拦截/转审批预留）</h4>
        <PvEntity
          :rows="bdb.credits"
          :fields="crFields"
          :status-map="crStatus"
          :workflow="crWf"
          create-label="＋ 新建额度"
          :search-keys="['dealer']"
          :filters="[{ key: 'status', label: '状态', options: opts(crStatus) }]"
        />
      </NTabPane>
      <NTabPane name="price" tab="价格与返利">
        <PvEntity :rows="bdb.pricePolicies" :fields="ppFields" create-label="＋ 新建价格" :search-keys="['product']" />
        <h4 class="sub">返利政策</h4>
        <PvEntity
          :rows="bdb.rebatePolicies"
          :fields="rpFields"
          :lines="rpLines"
          create-label="＋ 新建政策"
          :search-keys="['name', 'type']"
        />
        <h4 class="sub">返利结算（试算→确认→兑现）</h4>
        <PvEntity
          :rows="bdb.rebateSettlements"
          :fields="rsFields"
          :status-map="rsStatus"
          :workflow="rsWf"
          :search-keys="['dealer', 'policy']"
          :filters="[{ key: 'status', label: '状态', options: opts(rsStatus) }]"
        />
      </NTabPane>
      <NTabPane name="report" tab="报单与库存">
        <PvEntity
          :rows="bdb.sellOrders"
          :fields="soFields"
          :status-map="soStatus"
          :workflow="soWf"
          create-label="＋ 代录报单"
          :search-keys="['orderNo', 'dealer']"
          :filters="[{ key: 'status', label: '状态', options: opts(soStatus) }]"
        />
        <h4 class="sub">终端动销上报 sell-out</h4>
        <PvEntity
          :rows="bdb.sellOut"
          :fields="sellOutFields"
          create-label="＋ 上报动销"
          :search-keys="['dealer', 'sku']"
        />
        <h4 class="sub">渠道库存（防压货）</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :data="bdb.stockReports"
          :columns="[
            { title: '经销商', key: 'dealer' },
            { title: '期间', key: 'period', width: 90 },
            { title: '库存', key: 'stock', width: 90 },
            { title: '滞销', key: 'slowMoving', width: 80 },
            {
              title: '健康度',
              key: 'health',
              width: 180,
              render: (r: any) =>
                h('div', { class: 'meter' }, [
                  h('span', {
                    style: {
                      width: `${r.health}%`,
                      background:
                        r.health >= 80 ? 'var(--pv-success)' : r.health >= 60 ? 'var(--pv-warning)' : 'var(--pv-error)'
                    }
                  }),
                  h('em', r.health)
                ])
            }
          ]"
        />
      </NTabPane>
      <NTabPane name="order" tab="秩序与赋能">
        <PvEntity
          :rows="bdb.violations"
          :fields="viFields"
          :status-map="viStatus"
          :workflow="viWf"
          create-label="＋ 新建窜货单"
          :search-keys="['dealer', 'batch', 'region']"
          :filters="[{ key: 'status', label: '状态', options: opts(viStatus) }]"
        />
        <h4 class="sub">营销基金 MDF（申请→审批→执行→核销）</h4>
        <PvEntity
          :rows="bdb.mdf"
          :fields="mdFields"
          :status-map="mdStatus"
          :workflow="mdWf"
          create-label="＋ 新建申请"
          :search-keys="['dealer', 'activity']"
          :filters="[{ key: 'status', label: '状态', options: opts(mdStatus) }]"
        />
      </NTabPane>
    </NTabs>
  </PvPage>
</template>

<style scoped>
.sub {
  margin: 16px 0 8px;
  font-size: 13px;
  color: var(--pv-primary);
  font-weight: 600;
}
/*
  20261113-chenweihua：渠道组织树固定 300px 窄栏，剩余宽度全部让给右侧授权列表。
  原先 1fr:1.6fr 按比例分配，宽屏下树会被撑到 600px+，节点行之间大片空白反而更难扫读；
  树的内容宽度天然有上限（简称 + 层级 + 区域），定宽比定比例稳定。
  只改本栅格的列宽，公共 .panel 样式不动，页内其它 panel 保持原样。
*/
.auth-grid {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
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
:deep(.meter) {
  display: flex;
  align-items: center;
  gap: 8px;
}
:deep(.meter span) {
  height: 6px;
  border-radius: 4px;
  display: block;
  min-width: 2px;
}
:deep(.meter em) {
  font-style: normal;
  font-size: 12px;
  font-weight: 700;
  color: var(--pv-text-2);
}
@media (max-width: 1000px) {
  .auth-grid {
    grid-template-columns: 1fr;
  }
}
</style>
