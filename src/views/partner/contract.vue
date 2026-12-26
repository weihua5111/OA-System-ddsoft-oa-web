<script setup lang="ts">
// 20261113-chenweihua：合同管理 M8 演示页（决策 D4 临时演示层）。
// 依赖：PvEntity、demo/store(db.contracts)。被依赖：路由 /partner/contract。
// 约束：继承主项目主题；CRUD + 状态流转；开关关闭走后台 contractRel 接口；后端落地后移除。
import { computed } from 'vue';
import { db } from './demo/store';
import PvPage from './components/PvPage.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PvEntity, { type FieldDef, type WorkflowDef } from './components/PvEntity.vue';

// 文件名由路由约定固定为 contract.vue（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerContract' });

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
const ctStatus = { 履行中: ['履行中', 'success'], 已到期: ['已到期', 'warning'], 待签署: ['待签署', 'info'] } as Record<
  string,
  [string, string]
>;
const opts = (m: Record<string, [string, string]>) => Object.entries(m).map(([value, c]) => ({ label: c[0], value }));
const fields = [
  F('contractNo', '合同编号', { type: 'text', width: 140, group: '合同信息' }),
  F('contractName', '合同名称', { type: 'text', required: true, group: '合同信息' }),
  F('contractType', '类型', {
    type: 'select',
    width: 110,
    options: ['采购合同', '经销协议', '授权书', '返利协议', '保密协议', '服务合同'].map(v => ({ label: v, value: v })),
    required: true,
    group: '合同信息'
  }),
  F('amount', '金额', { type: 'wan', width: 100, required: true, group: '金额与期限' }),
  F('signDate', '签署日期', { type: 'date', width: 110, group: '金额与期限' }),
  F('expireDate', '到期日期', {
    type: 'date',
    width: 110,
    required: true,
    group: '金额与期限',
    help: '到期前30天续签提醒'
  }),
  F('status', '状态', { type: 'status', width: 100, group: '履约' })
];
const wf: WorkflowDef[] = [
  { label: '签署', when: ['待签署'], to: '履行中', tone: 'success' },
  { label: '归档到期', when: ['履行中'], to: '已到期', tone: 'warning' }
];
// 顶部指标卡：统一用 PvStatItem，tone 是语义名而非色值，类型收窄后直接对上 PvStatCard
const kpis = computed<PvStatItem[]>(() => [
  { label: '合同总数', value: db.contracts.length, icon: 'mdi:book-open-outline', tone: 'primary' },
  {
    label: '履行中',
    value: db.contracts.filter(c => c.status === '履行中').length,
    icon: 'mdi:file-document-outline',
    tone: 'success'
  },
  {
    label: '待签署',
    value: db.contracts.filter(c => c.status === '待签署').length,
    icon: 'mdi:draw',
    tone: 'info'
  },
  {
    label: '30天内到期',
    value: db.contracts.filter(c => c.status === '履行中' && c.expireDate <= '2026-12-13').length,
    icon: 'mdi:clock-alert-outline',
    tone: 'warning'
  }
]);
</script>

<template>
  <PvPage
    title="合同管理"
    desc="伙伴维度合同台账：采购合同/经销协议/授权书/返利协议/保密协议。关联现有合同模块，到期续签提醒；电子签 P3。"
  >
    <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="k in kpis" :key="k.label">
        <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
      </NGi>
    </NGrid>
    <PvEntity
      search-in-nav
      :rows="db.contracts"
      :fields="fields"
      :status-map="ctStatus"
      :workflow="wf"
      create-label="＋ 新建合同"
      :search-keys="['contractNo', 'contractName', 'contractType']"
      :filters="[
        { key: 'status', label: '状态', options: opts(ctStatus) },
        {
          key: 'contractType',
          label: '类型',
          options: ['采购合同', '经销协议', '授权书', '返利协议', '保密协议', '服务合同'].map(v => ({
            label: v,
            value: v
          }))
        }
      ]"
    />
  </PvPage>
</template>
