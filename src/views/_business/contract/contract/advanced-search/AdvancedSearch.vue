<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NList,
  NListItem,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NText,
  NThing,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { DeleteOutlined, PlusOutlined, SearchOutlined } from '@vicons/antd';
import { getContractList } from '../demo/api/contract';
import { getCounterpartyList } from '../demo/api/counterparty';
import { CONTRACT_STATUS_MAP, CONTRACT_TYPE_MAP, DEPARTMENTS, RISK_LEVEL_MAP, STAFF_POOL } from '../demo/constants';
import { formatDate, formatMoneyShort } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { Contract } from '../demo/types';

const router = useRouter();
const message = useMessage();

/* ------------------------------ 条件构建器 ------------------------------ */
type OpType = 'contains' | 'eq' | 'between';
interface Cond {
  id: number;
  field: string;
  op: OpType;
  textValue: string;
  eqValue: string;
  minValue: number | null;
  maxValue: number | null;
  rangeValue: [number, number] | null;
}

interface FieldDef {
  key: string;
  label: string;
  kind: 'text' | 'select' | 'amount' | 'date';
  options?: { label: string; value: string }[];
  ops: OpType[];
}

const typeOptions = Object.entries(CONTRACT_TYPE_MAP).map(([v, m]) => ({ label: m.label, value: v }));
const statusOptions = Object.entries(CONTRACT_STATUS_MAP).map(([v, m]) => ({ label: m.label, value: v }));
const riskOptions = Object.entries(RISK_LEVEL_MAP).map(([v, m]) => ({ label: m.label, value: v }));
const deptOptions = DEPARTMENTS.map(d => ({ label: d, value: d }));
const ownerOptions = STAFF_POOL.map(s => ({ label: s, value: s }));
const cpOptions = ref<{ label: string; value: string }[]>([]);

const FIELDS: FieldDef[] = [
  { key: 'keyword', label: '合同名称/编号', kind: 'text', ops: ['contains'] },
  { key: 'type', label: '合同类型', kind: 'select', options: typeOptions, ops: ['eq'] },
  { key: 'status', label: '合同状态', kind: 'select', options: statusOptions, ops: ['eq'] },
  { key: 'counterpartyId', label: '相对方', kind: 'select', ops: ['eq'] },
  { key: 'owner', label: '负责人', kind: 'select', options: ownerOptions, ops: ['eq'] },
  { key: 'department', label: '所属部门', kind: 'select', options: deptOptions, ops: ['eq'] },
  { key: 'riskLevel', label: '风险等级', kind: 'select', options: riskOptions, ops: ['eq'] },
  { key: 'amount', label: '合同金额(¥)', kind: 'amount', ops: ['between'] },
  { key: 'signDate', label: '签订日期', kind: 'date', ops: ['between'] },
  { key: 'expiryDate', label: '到期日期', kind: 'date', ops: ['between'] }
];

let seq = 1;
const conditions = ref<Cond[]>([
  {
    id: 0,
    field: 'keyword',
    op: 'contains',
    textValue: '',
    eqValue: '',
    minValue: null,
    maxValue: null,
    rangeValue: null
  }
]);

const opsLabel: Record<OpType, string> = { contains: '包含', eq: '等于', between: '介于' };

function fieldDef(key: string): FieldDef {
  return FIELDS.find(f => f.key === key) ?? FIELDS[0];
}

function addCondition() {
  conditions.value.push({
    id: (seq += 1),
    field: 'keyword',
    op: 'contains',
    textValue: '',
    eqValue: '',
    minValue: null,
    maxValue: null,
    rangeValue: null
  });
}

function removeCondition(id: number) {
  if (conditions.value.length === 1) {
    message.warning('至少保留一条检索条件');
    return;
  }
  conditions.value = conditions.value.filter(c => c.id !== id);
}

function fmtDay(v: number): string {
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* 条件 → 查询参数（AND 合并，同一字段取最后一条非空条件） */
function toQuery(): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  conditions.value.forEach(c => {
    const def = fieldDef(c.field);
    if (def.kind === 'text') {
      if (c.textValue) params[c.field] = c.textValue;
    } else if (def.kind === 'select') {
      if (c.eqValue) {
        if (c.field === 'counterpartyId') {
          const cp = cpOptions.value.find(o => o.value === c.eqValue);
          params[c.field] = cp ? { id: cp.value, name: cp.label } : c.eqValue;
        } else {
          params[c.field] = c.eqValue;
        }
      }
    } else if (def.kind === 'amount') {
      if (c.minValue !== null || c.maxValue !== null) {
        params[c.field] = [c.minValue ?? 0, c.maxValue ?? Number.MAX_SAFE_INTEGER];
      }
    } else if (def.kind === 'date') {
      if (c.rangeValue) params[c.field] = [fmtDay(c.rangeValue[0]), fmtDay(c.rangeValue[1])];
    }
  });
  return params;
}

/* ------------------------------ 检索结果 ------------------------------ */
const loading = ref(false);
const results = ref<Contract[]>([]);
const total = ref(0);

function reset() {
  seq += 1;
  conditions.value = [
    {
      id: seq,
      field: 'keyword',
      op: 'contains',
      textValue: '',
      eqValue: '',
      minValue: null,
      maxValue: null,
      rangeValue: null
    }
  ];
  results.value = [];
  total.value = 0;
}

async function runSearch() {
  const p = toQuery() as any;
  if (Object.keys(p).length === 0) {
    message.warning('请至少填写一条检索条件');
    return;
  }
  loading.value = true;
  try {
    if (p.counterpartyId && typeof p.counterpartyId === 'object') {
      p.counterpartyId = p.counterpartyId.id;
      // 相对方按名称匹配更符合直觉
      const cp = cpOptions.value.find(o => o.value === p.counterpartyId);
      p.keyword = [p.keyword, cp?.label].filter(Boolean).join(' ');
      delete p.counterpartyId;
    }
    const r = await getContractList({ ...p, page: 1, pageSize: 50 } as any);
    results.value = r.list;
    total.value = r.total;
    if (!r.total) message.info('未检索到符合条件的合同');
  } finally {
    loading.value = false;
  }
}

/* ------------------------------ 方案保存 ------------------------------ */
interface Scheme {
  id: number;
  name: string;
  savedAt: string;
  conditions: Omit<Cond, 'id'>[];
}
const schemes = ref<Scheme[]>([]);
const showSave = ref(false);
const schemeName = ref('');

function loadSchemes() {
  try {
    schemes.value = JSON.parse(localStorage.getItem('contract-search-schemes') ?? '[]');
  } catch {
    schemes.value = [];
  }
}

function saveScheme() {
  if (!schemeName.value.trim()) {
    message.warning('请填写方案名称');
    return;
  }
  const scheme: Scheme = {
    id: Date.now(),
    name: schemeName.value.trim(),
    savedAt: new Date().toISOString().slice(0, 10),
    conditions: conditions.value.map(({ id: _id, ...rest }) => rest)
  };
  schemes.value.unshift(scheme);
  localStorage.setItem('contract-search-schemes', JSON.stringify(schemes.value));
  showSave.value = false;
  schemeName.value = '';
  message.success('检索方案已保存');
}

function applyScheme(s: Scheme) {
  conditions.value = s.conditions.map(c => {
    seq += 1;
    return { ...c, id: seq };
  });
  message.success(`已载入方案「${s.name}」`);
  runSearch();
}

function deleteScheme(id: number) {
  schemes.value = schemes.value.filter(s => s.id !== id);
  localStorage.setItem('contract-search-schemes', JSON.stringify(schemes.value));
  message.success('方案已删除');
}

getCounterpartyList({ page: 1, pageSize: 100, keyword: '' }).then(r => {
  cpOptions.value = r.list.map(c => ({ label: c.name, value: c.id }));
});
onMounted(loadSchemes);

/* ------------------------------ 结果表格 ------------------------------ */
const columns: DataTableColumns<Contract> = [
  { title: '合同编号', key: 'contractNo', width: 130 },
  {
    title: '合同名称',
    key: 'name',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          onClick: () => router.push(`/oa/contract/detail/${row.id}`)
        },
        { default: () => row.name }
      )
  },
  {
    title: '类型',
    key: 'type',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', bordered: false, color: { color: '#f1f5f9', textColor: CONTRACT_TYPE_MAP[row.type].color } },
        { default: () => CONTRACT_TYPE_MAP[row.type].label }
      )
  },
  { title: '相对方', key: 'partyB', width: 180, ellipsis: { tooltip: true } },
  {
    title: '金额',
    key: 'amount',
    width: 100,
    align: 'right',
    render: row => formatMoneyShort(row.amount)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: CONTRACT_STATUS_MAP[row.status].tag },
        { default: () => CONTRACT_STATUS_MAP[row.status].label }
      )
  },
  { title: '签订日期', key: 'signDate', width: 105, render: row => formatDate(row.signDate) },
  { title: '负责人', key: 'owner', width: 90 }
];

const condCount = computed(
  () =>
    conditions.value.filter(c => {
      const def = fieldDef(c.field);
      if (def.kind === 'text') return Boolean(c.textValue);
      if (def.kind === 'select') return Boolean(c.eqValue);
      if (def.kind === 'amount') return c.minValue !== null || c.maxValue !== null;
      return Boolean(c.rangeValue);
    }).length
);
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="ADVANCED SEARCH"
      title="高级检索"
      subtitle="按多条件组合检索合同 · 支持保存与复用车载检索方案"
      :actions="[{ label: '保存方案', key: 'save' }]"
      @action="showSave = true"
    />

    <NGrid :cols="24" :x-gap="12" responsive="screen">
      <!-- 方案列表 -->
      <NGridItem span="24 m:5">
        <NCard title="已保存方案" :bordered="false" size="small">
          <NEmpty v-if="!schemes.length" description="暂无保存方案" class="py-6" />
          <NList v-else hoverable clickable>
            <NListItem v-for="s in schemes" :key="s.id">
              <NThing :title="s.name" :description="`${s.conditions.length} 条条件 · 保存于 ${s.savedAt}`">
                <template #footer>
                  <NSpace>
                    <NButton size="tiny" type="primary" secondary @click="applyScheme(s)">载入并检索</NButton>
                    <NPopconfirm @positive-click="deleteScheme(s.id)">
                      <template #trigger><NButton size="tiny" quaternary type="error">删除</NButton></template>
                      确认删除该方案？
                    </NPopconfirm>
                  </NSpace>
                </template>
              </NThing>
            </NListItem>
          </NList>
        </NCard>
      </NGridItem>

      <!-- 条件构建器 -->
      <NGridItem span="24 m:19">
        <NCard :bordered="false">
          <template #header>检索条件（条件间为“且”关系）</template>
          <div class="flex flex-col gap-3">
            <div v-for="c in conditions" :key="c.id" class="flex items-center gap-2 rounded-lg bg-gray-50 p-3">
              <NSelect
                v-model:value="c.field"
                :options="FIELDS.map(f => ({ label: f.label, value: f.key }))"
                class="w-40"
                size="small"
                @update:value="
                  () => {
                    c.op = fieldDef(c.field).ops[0];
                    c.eqValue = '';
                    c.textValue = '';
                    c.rangeValue = null;
                    c.minValue = null;
                    c.maxValue = null;
                  }
                "
              />
              <NSelect
                v-model:value="c.op"
                :options="fieldDef(c.field).ops.map(o => ({ label: opsLabel[o], value: o }))"
                class="w-24"
                size="small"
              />
              <!-- 控件按字段类型切换 -->
              <template v-if="fieldDef(c.field).kind === 'text'">
                <NInput v-model:value="c.textValue" placeholder="输入关键词" class="flex-1" size="small" clearable />
              </template>
              <template v-else-if="fieldDef(c.field).kind === 'select'">
                <NSelect
                  v-model:value="c.eqValue"
                  :options="c.field === 'counterpartyId' ? cpOptions : fieldDef(c.field).options"
                  class="flex-1"
                  size="small"
                  clearable
                  filterable
                  placeholder="请选择"
                />
              </template>
              <template v-else-if="fieldDef(c.field).kind === 'amount'">
                <div class="flex flex-1 items-center gap-1">
                  <NInputNumber v-model:value="c.minValue" :min="0" placeholder="下限" class="w-32" size="small" />
                  <span class="text-gray-400">~</span>
                  <NInputNumber v-model:value="c.maxValue" :min="0" placeholder="上限" class="w-32" size="small" />
                </div>
              </template>
              <template v-else>
                <NDatePicker
                  v-model:value="c.rangeValue"
                  type="daterange"
                  clearable
                  class="flex-1"
                  size="small"
                  placeholder="选择区间"
                />
              </template>
              <NButton size="small" quaternary type="error" circle @click="removeCondition(c.id)">
                <template #icon><NIcon :component="DeleteOutlined" /></template>
              </NButton>
            </div>

            <div class="flex items-center justify-between">
              <NSpace>
                <NButton size="small" dashed @click="addCondition">
                  <template #icon><NIcon :component="PlusOutlined" /></template>
                  添加条件
                </NButton>
                <NButton size="small" @click="reset">清空</NButton>
              </NSpace>
              <NSpace>
                <NTag :bordered="false" type="info">已启用 {{ condCount }} 条条件</NTag>
                <NButton type="primary" size="small" @click="runSearch">
                  <template #icon><NIcon :component="SearchOutlined" /></template>
                  开始检索
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 结果列表 -->
        <NCard v-if="results.length || loading" class="mt-3" :bordered="false" size="small">
          <template #header>
            <span>
              检索结果 · 命中
              <NText type="primary" strong>{{ total }}</NText>
              份合同
            </span>
          </template>
          <NDataTable
            :columns="columns"
            :data="results"
            :loading="loading"
            size="small"
            :scroll-x="1100"
            :max-height="480"
          />
          <div class="mt-3">
            <NButton
              size="small"
              secondary
              @click="
                router.push({ path: '/oa/contract/homes/list', query: { keyword: conditions[0]?.textValue || '' } })
              "
            >
              在合同台账中查看全部结果
            </NButton>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <!-- 保存方案弹窗 -->
    <NModal
      v-model:show="showSave"
      preset="dialog"
      title="保存检索方案"
      positive-text="保存"
      negative-text="取消"
      @positive-click="saveScheme"
    >
      <NInput v-model:value="schemeName" placeholder="方案名称，如：本月到期高金额合同" />
    </NModal>
  </div>
</template>
