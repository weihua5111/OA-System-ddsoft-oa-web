<script setup lang="ts">
/**
 * 相对方与组织主数据
 *
 * 依赖：仓储、ContractPage、Naive UI 表格
 * 被依赖：合同中心路由
 * 约束：合同只引用相对方 ID，不在这里展示自由文本甲乙方；黑名单与信用等级按主数据原样呈现。
 */
import { computed, h, ref } from 'vue';
import { NEmpty, NInput, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import type { CreditRecord, OrgNode, PartyVM, Qualification } from '../model/types';

defineOptions({ name: 'ContractHubParties' });

const parties = ref<PartyVM[]>([]);
const organizations = ref<OrgNode[]>([]);
const qualifications = ref<Qualification[]>([]);
const credits = ref<CreditRecord[]>([]);
const keyword = ref('');

contractRepository.listParties().then(list => {
  parties.value = list;
});
contractRepository.listOrganizations().then(list => {
  organizations.value = list;
});
contractRepository.listQualifications().then(list => {
  qualifications.value = list;
});
contractRepository.listCreditRecords().then(list => {
  credits.value = list;
});

const levelLabel: Record<PartyVM['level'], string> = {
  strategic: '战略',
  important: '重要',
  normal: '普通',
  watch: '关注'
};
const typeLabel: Record<PartyVM['type'], string> = {
  supplier: '供应商',
  customer: '客户',
  both: '双向'
};
const orgLevelLabel: Record<OrgNode['level'], string> = {
  group: '集团',
  sector: '板块',
  company: '公司',
  dept: '部门'
};
const qualMeta = {
  valid: { label: '有效', type: 'success' as const },
  expiring: { label: '即将到期', type: 'warning' as const },
  expired: { label: '已过期', type: 'error' as const }
};
const partyName = (id: string): string => parties.value.find(p => p.id === id)?.name ?? id;

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return kw
    ? parties.value.filter(p => p.name.toLowerCase().includes(kw) || (p.contact ?? '').toLowerCase().includes(kw))
    : parties.value;
});

const partyColumns = [
  { title: '相对方名称', key: 'name', minWidth: 240 },
  { title: '角色', key: 'type', width: 90, render: (row: PartyVM) => typeLabel[row.type] },
  {
    title: '分级',
    key: 'level',
    width: 90,
    render: (row: PartyVM) => h(NTag, { size: 'small', bordered: false }, { default: () => levelLabel[row.level] })
  },
  {
    title: '信用等级',
    key: 'creditLevel',
    width: 90,
    render: (row: PartyVM) => h('span', { class: 'ch-num' }, row.creditLevel)
  },
  {
    title: '黑名单',
    key: 'blacklisted',
    width: 90,
    render: (row: PartyVM) =>
      h(
        NTag,
        { size: 'small', type: row.blacklisted ? 'error' : 'default', bordered: false },
        { default: () => (row.blacklisted ? '是' : '否') }
      )
  },
  { title: '联系人', key: 'contact', width: 100 }
];

const orgColumns = [
  { title: '组织名称', key: 'name', minWidth: 240 },
  { title: '简称', key: 'shortName', width: 120 },
  { title: '层级', key: 'level', width: 90, render: (row: OrgNode) => orgLevelLabel[row.level] },
  { title: '上级组织', key: 'parentId', width: 120, render: (row: OrgNode) => row.parentId ?? '—' }
];
</script>

<template>
  <ContractPage title="相对方与组织" desc="集团主数据只维护一份，合同通过 ID 引用；黑名单与信用等级独立管理">
    <div class="ch-panel filter-panel">
      <NInput v-model:value="keyword" size="small" placeholder="搜索相对方名称 / 联系人" clearable class="keyword" />
      <span class="ch-muted">命中 {{ filtered.length }} 家 / 共 {{ parties.length }} 家</span>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">相对方档案</h3>
        <span class="ch-panel-extra">合同中的甲乙方均从此表引用</span>
      </div>
      <NDataTable
        :columns="partyColumns"
        :data="filtered"
        :row-key="(row: PartyVM) => row.id"
        :pagination="{ pageSize: 10 }"
        :bordered="false"
        size="small"
      />
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">组织架构</h3>
        <span class="ch-panel-extra">集团 → 板块 → 公司 → 部门</span>
      </div>
      <NDataTable
        :columns="orgColumns"
        :data="organizations"
        :row-key="(row: OrgNode) => row.id"
        :pagination="false"
        :bordered="false"
        size="small"
      />
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">资质证照</h3>
        <span class="ch-panel-extra">到期预警 · 过期资质不得用于新合同准入</span>
      </div>
      <NEmpty v-if="!qualifications.length" description="暂无登记资质" />
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>相对方</th>
            <th>资质名称</th>
            <th>证照编号</th>
            <th>到期日</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="q in qualifications" :key="q.id">
            <td>{{ partyName(q.partyId) }}</td>
            <td>{{ q.name }}</td>
            <td class="ch-num">{{ q.no }}</td>
            <td class="ch-num">{{ q.expireDate }}</td>
            <td>
              <NTag :type="qualMeta[q.status].type" size="small" :bordered="false">{{ qualMeta[q.status].label }}</NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">信用变动记录</h3>
        <span class="ch-panel-extra">评级调整留痕</span>
      </div>
      <NEmpty v-if="!credits.length" description="暂无信用变动记录" />
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>相对方</th>
            <th>评级变动</th>
            <th>日期</th>
            <th>原因</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in credits" :key="c.id">
            <td>{{ partyName(c.partyId) }}</td>
            <td class="ch-num">{{ c.from }} → {{ c.to }}</td>
            <td class="ch-num">{{ c.date }}</td>
            <td class="muted">{{ c.reason }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </ContractPage>
</template>

<style scoped>
.filter-panel {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  font-size: 12px;
}
.keyword {
  width: 280px;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.muted {
  color: var(--ch-muted);
}
</style>
