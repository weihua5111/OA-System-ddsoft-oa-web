<script setup lang="ts">
/**
 * 指标在线动态监测 — 预警规则页签（FR-ALERT-01/05）
 * 依赖：../../data/service、alert/AlertRuleForm.vue
 * 被依赖：../../alert.vue
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AlertRule, IndicatorRow, RuleTemplate } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { errText } from '../../utils';
import AlertRuleForm from './AlertRuleForm.vue';

const store = useIndicatorStore();
const message = useMessage();

const loading = ref(false);
const rules = ref<AlertRule[]>([]);
const indicators = ref<IndicatorRow[]>([]);
const templates = ref<RuleTemplate[]>([]);
const filterIndicator = ref<string | null>(null);
const showForm = ref(false);
const formRule = ref<AlertRule | null>(null);
const page = ref(1);
const pageSize = ref(15);
const total = ref(0);

const enabledIndicators = computed(() => indicators.value.filter(i => i.status === '启用'));

const indicatorOptions = computed(() => [
  { label: '指标：全部', value: '' },
  ...enabledIndicators.value.map(i => ({ label: i.name, value: i.id }))
]);

/* 20261115：规则列表走服务端分页与筛选 */
const rows = computed(() => rules.value);

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [15, 30, 50],
  onUpdatePage: (p: number) => {
    page.value = p;
    load();
  },
  onUpdatePageSize: (s: number) => {
    pageSize.value = s;
    page.value = 1;
    load();
  }
}));

const columns: DataTableColumns<AlertRule> = [
  { title: '规则编号', key: 'id', width: 100 },
  { title: '监测指标', key: 'indicatorName', minWidth: 160, render: r => h('b', null, r.indicatorName) },
  { title: '口径', key: 'caliber', width: 130 },
  { title: '适用场景', key: 'scene', width: 130 },
  { title: '监测层级', key: 'level', width: 120 },
  { title: '生效时间', key: 'effective', width: 110 },
  { title: '周期', key: 'cycle', width: 70 },
  { title: '规则模板', key: 'templateName', minWidth: 180 },
  { title: '等级数', key: 'levels', width: 80, align: 'center' },
  {
    title: '状态',
    key: 'enabled',
    width: 90,
    align: 'center',
    render: r =>
      h(
        NTag,
        { size: 'small', type: r.enabled ? 'success' : 'default', bordered: false },
        { default: () => (r.enabled ? '启用' : '停用') }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    render: r =>
      h('div', { style: { display: 'flex', gap: '12px' } }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'small', onClick: () => openForm(r) },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'small', onClick: () => toggle(r) },
          { default: () => (r.enabled ? '停用' : '启用') }
        )
      ])
  }
];

function openForm(rule: AlertRule | null) {
  formRule.value = rule;
  showForm.value = true;
}

async function toggle(rule: AlertRule) {
  try {
    await DS.mutate('alertRuleToggle', { id: rule.id });
    message.success(`规则 ${rule.id} 已${rule.enabled ? '停用' : '启用'}`);
    store.bump();
  } catch (err) {
    message.error(err instanceof Error ? err.message : '操作失败');
  }
}

async function load() {
  loading.value = true;
  try {
    const [r, i, t] = await Promise.all([
      DS.get('alertRules', { indicatorId: filterIndicator.value ?? '', page: page.value, pageSize: pageSize.value }),
      DS.get('indicators', { page: 1, pageSize: 100, status: '启用' }),
      DS.get('ruleTemplates')
    ]);
    rules.value = r.list;
    total.value = r.total;
    indicators.value = i.list;
    templates.value = t;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
/* 20261115：服务端分页 —— 指标筛选变化重置页码后再取数 */
watch(filterIndicator, () => {
  page.value = 1;
  load();
});
</script>

<template>
  <div class="im-rules">
    <!-- 20261115-chenweihua：筛选与新增按钮传送到页签栏右侧，和「预警规则」页签同一行 -->
    <Teleport to="#im-alert-extra">
      <div class="im-rules__toolbar">
        <NSelect
          :value="filterIndicator ?? ''"
          :options="indicatorOptions"
          class="im-rules__filter"
          @update:value="v => (filterIndicator = v || null)"
        />
        <span class="im-rules__spacer" />
        <span class="im-rules__hint">共 {{ total }} 条规则 · 模板库 {{ templates.length }} 类</span>
        <NButton type="primary" @click="openForm(null)">＋ 新增规则</NButton>
      </div>
    </Teleport>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="rows"
          :pagination="pagination"
          :scroll-x="1420"
          size="small"
          remote
          :row-key="(r: AlertRule) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无预警规则" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>

    <AlertRuleForm
      :show="showForm"
      :rule="formRule"
      :indicators="enabledIndicators"
      :templates="templates"
      @update:show="v => (showForm = v)"
      @saved="store.bump()"
    />
  </div>
</template>

<style scoped>
.im-rules {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-rules__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.im-rules__spacer {
  flex: 1 1 auto;
}

.im-rules__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-rules__filter {
  width: 220px;
}
</style>
