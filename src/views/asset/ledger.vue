<script setup lang="ts">
// 20261219-chenweihua：资产台账（表格 / 卡片双视图 + 详情抽屉 + 建卡弹框）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable/AsAssetCards/AsAssetDrawer、demo/index、demo/source、service/api/asset、components/cell。
// 被依赖：路由 /asset/ledger。
// 约束：状态列必须映射中文；价值字段按权限裁剪（后端无权限返回 null）；后台态不开放 M1 建卡，导出走真实接口。
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { exportAssetInfo, getCategoryAttrs } from '@/service/api/asset';
import SvgIcon from '@/components/custom/svg-icon.vue';
import AsAssetCards from './components/AsAssetCards.vue';
import AsAssetDrawer from './components/AsAssetDrawer.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import { moneyCell, tagCell, twoLineCell } from './components/cell';
import { useLedgerRouteFilter } from './composables/use-ledger-route-filter';
import { assetStatusLabel, assetStatusTone, criticalityLabel, criticalityTone, db, fmtMoney, kpi } from './demo';
import { BACKEND_BLOCKED_MSG, isBackendMode, mapCategoryAttr } from './demo/source';
import type { Asset, CategoryAttr } from './demo/types';

defineOptions({ name: 'AssetLedger' });

const route = useRoute();
const message = useMessage();

/** 演示层「财务视角」开关：关闭时隐藏价值字段，模拟无 asset:ledger:view-value 权限 */
const showValue = ref(true);
/** 列表呈现方式：表格（核对/导出）｜卡片（扫读状态与价值） */
const viewMode = ref<'table' | 'card'>('table');
const detail = ref<Asset | null>(null);
const createShow = ref(false);
const modalStyle = { width: '720px' };

const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

const form = reactive({
  name: '',
  categoryId: 'C19',
  brand: '',
  model: '',
  serialNo: '',
  dept: '研发部',
  owner: '吴磊',
  keeper: '吴磊',
  locationId: 'L13',
  quantity: 1,
  originalValue: 0,
  enableDate: '2026-12-19',
  criticality: 'C' as Asset['criticality'],
  // 扩展属性类型由分类模板决定，编译期无法收窄，这里统一按 any 承接
  ext: {} as Record<string, any>
});

/* ------------------------------ 列表 ------------------------------ */

const leafCategories = computed(() => db.categories.filter(c => c.isLeaf));

/** 地址栏参数筛选（q / assetNo / useStatus / status / categoryId）统一走组合式函数，页面只消费结果 */
const { routeKeyword, filteredRows, drillNote } = useLedgerRouteFilter(route);

const searchKeys = ['assetNo', 'name', 'serialNo', 'model', 'brand', 'locationPath'];

const columns = computed<DataTableColumns<Asset>>(() => {
  const base: DataTableColumns<Asset> = [
    { title: '资产', key: 'assetNo', width: 220, fixed: 'left', render: (r: Asset) => twoLineCell(r.name, r.assetNo) },
    { title: '分类', key: 'categoryPath', width: 168, ellipsis: { tooltip: true } },
    {
      title: '归属',
      key: 'dept',
      width: 168,
      render: (r: Asset) => twoLineCell(r.dept, `使用 ${r.user ?? '—'} · 保管 ${r.keeper}`)
    },
    { title: '位置', key: 'locationPath', minWidth: 200, ellipsis: { tooltip: true } },
    {
      title: '状态',
      key: 'status',
      width: 96,
      render: (r: Asset) => tagCell(assetStatusLabel[r.status], assetStatusTone[r.status])
    },
    {
      title: '关键度',
      key: 'criticality',
      width: 96,
      render: (r: Asset) => tagCell(criticalityLabel[r.criticality], criticalityTone[r.criticality])
    }
  ];
  if (showValue.value) {
    base.push(
      {
        title: '原值',
        key: 'originalValue',
        width: 120,
        render: (r: Asset) => moneyCell(r.valueConfirmed ? fmtMoney(r.originalValue) : '待确认')
      },
      { title: '净值', key: 'netValue', width: 120, render: (r: Asset) => moneyCell(fmtMoney(r.netValue)) }
    );
  }
  base.push({ title: '下次维保', key: 'nextMaintDate', width: 116, render: (r: Asset) => r.nextMaintDate ?? '—' });
  return base;
});

const filters = computed(() => [
  {
    key: 'status',
    label: '资产状态',
    options: Object.entries(assetStatusLabel).map(([value, label]) => ({ label, value }))
  },
  { key: 'useStatus', label: '使用状态', options: ['在用', '闲置', '停用', '封存'].map(v => ({ label: v, value: v })) },
  { key: 'dept', label: '部门', options: [...new Set(db.assets.map(a => a.dept))].map(v => ({ label: v, value: v })) },
  {
    key: 'criticality',
    label: '关键度',
    options: ['A', 'B', 'C'].map(v => ({ label: criticalityLabel[v as Asset['criticality']], value: v }))
  },
  { key: 'categoryId', label: '分类', options: leafCategories.value.map(c => ({ label: c.name, value: c.id })) }
]);

function openDetail(row: Asset): void {
  detail.value = row;
}

/* ------------------------------ 检索条 ------------------------------ */

/*
 * 20261220-chenweihua：检索条搬到面板标题行（与「资产明细」同一行），按
 * docs/20261108-可折叠搜索筛选条实现指南.md 做成默认收起：
 * 常驻「关键词 + 展开筛选」，低频条件点按钮才渲染；收起不清已选值。
 */
const filtersOpen = ref(false);
/** 关键词：初值取顶栏全局搜索 / 路由 query，路由变化（如工作台下钻）时同步 */
const query = ref(routeKeyword.value);
const filterValues = ref<Record<string, string>>({});

watch(routeKeyword, v => {
  query.value = v;
});

/** 收起态下是否仍有筛选条件生效：给展开按钮画主色提示点 */
const filtersActive = computed(() => filters.value.some(f => Boolean(filterValues.value[f.key])));

/** 表格与卡片共用一套检索口径：先按页内条件筛，再交给两个视图各自分页 */
const visibleRows = computed(() => {
  const key = query.value.trim().toLowerCase();
  return filteredRows.value.filter(row => {
    if (
      key &&
      !searchKeys.some(k =>
        String((row as any)[k] ?? '')
          .toLowerCase()
          .includes(key)
      )
    ) {
      return false;
    }
    return filters.value.every(f => {
      const v = filterValues.value[f.key];
      return !v || String((row as any)[f.key] ?? '') === v;
    });
  });
});

function onQueryChange(value: string) {
  query.value = value;
}

/** 受控回写：naive 的宽类型收敛成字符串（空值统一存空串＝不筛） */
function onFilterChange(key: string, value: string | number | null) {
  filterValues.value[key] = value === null ? '' : String(value);
}

/* ------------------------------ 建卡（演示） ------------------------------ */

const codePreview = computed(() => {
  const cat = db.categories.find(c => c.id === form.categoryId);
  const prefix = cat?.codePrefix ?? 'AS';
  const seq = String(db.assets.length + 1).padStart(6, '0');
  return `${prefix}-HQ-2026-${seq}`;
});

const categoryOptions = computed(() => leafCategories.value.map(c => ({ label: c.name, value: c.id })));

/** 后台态 db.categoryAttrs 被清空，按选中分类单独拉取模板；演示态读种子 */
const backendAttrs = ref<CategoryAttr[]>([]);
const categoryAttrs = computed(() =>
  isBackendMode()
    ? backendAttrs.value
    : db.categoryAttrs.filter(a => a.categoryId === form.categoryId && a.status === '0')
);

async function loadCategoryAttrs(): Promise<void> {
  // 换分类直接替换对象，避免逐个 delete 动态属性（eslint no-dynamic-delete）
  form.ext = {};
  if (!isBackendMode()) return;
  try {
    backendAttrs.value = (await getCategoryAttrs(form.categoryId)).map(mapCategoryAttr);
  } catch {
    // 请求层已原样弹出后端错误，此处只让扩展属性区显示为空
    backendAttrs.value = [];
  }
}

watch(() => form.categoryId, loadCategoryAttrs, { immediate: true });

// 演示种子分类 ID 在后台不存在，切到后台态时把默认分类落到当前数据源的末级分类
watch(
  [isBackendMode, leafCategories],
  ([backend, leaves]) => {
    if (backend && leaves.length && !leaves.some(c => c.id === form.categoryId)) form.categoryId = leaves[0].id;
  },
  { immediate: true }
);

const locationOptions = computed(() =>
  db.locations.filter(l => l.isLeaf && !l.isVirtual).map(l => ({ label: l.name, value: l.id }))
);

function submitCreate(): void {
  if (isBackendMode()) {
    message.warning(`M1 后台不开放建卡接口，卡片由 M2 入库单生效时生成。${BACKEND_BLOCKED_MSG}`);
    return;
  }
  if (!form.name.trim()) {
    message.warning('资产名称为必填项');
    return;
  }
  const cat = db.categories.find(c => c.id === form.categoryId);
  const loc = db.locations.find(l => l.id === form.locationId);
  const id = `A${Date.now()}`;
  db.assets.unshift({
    id,
    assetNo: codePreview.value,
    name: form.name.trim(),
    categoryId: form.categoryId,
    categoryPath: cat ? cat.name : '',
    brand: form.brand,
    model: form.model,
    unit: '台',
    quantity: form.quantity,
    serialNo: form.serialNo,
    dept: form.dept,
    owner: form.owner,
    keeper: form.keeper,
    locationId: form.locationId,
    locationPath: loc ? loc.name : '',
    status: 'IDLE',
    useStatus: '闲置',
    idleDays: 0,
    criticality: form.criticality,
    isFixedAsset: true,
    isItAsset: false,
    originalValue: form.originalValue,
    accumulatedDepreciation: 0,
    impairment: 0,
    netValue: form.originalValue,
    usefulLifeMonths: cat?.usefulLifeMonths ?? 60,
    salvageRate: cat?.salvageRate ?? 0.05,
    depMethod: cat?.depreciationMethod ?? 'STRAIGHT',
    depStartPeriod: '',
    isDepreciatedFull: false,
    valueConfirmed: form.originalValue > 0,
    purchaseDate: form.enableDate,
    enableDate: form.enableDate,
    repairCount: 0,
    repairCost: 0,
    downtimeHours: 0,
    ext: { ...form.ext },
    labelNo: `LBL-${Date.now().toString().slice(-6)}`
  });
  db.events.unshift({
    id: `E${Date.now()}`,
    assetId: id,
    type: '入库建卡',
    time: '2026-12-19 10:00',
    billNo: `BL-20261219-${String(db.bills.length + 1).padStart(5, '0')}`,
    operator: form.owner,
    dept: form.dept,
    location: loc?.name ?? '',
    after: `新建卡片；状态=闲置${form.originalValue > 0 ? '' : '；暂估入账（价值未确认）'}`,
    source: '单据'
  });
  createShow.value = false;
  message.success(`已建卡：${codePreview.value}（演示数据仅存于当前会话）`);
}

async function exportLedger(): Promise<void> {
  if (isBackendMode()) {
    try {
      const task = await exportAssetInfo({ keyword: routeKeyword.value || undefined });
      // 20261219-chenweihua：M1 导出只受理不生成文件，直接展示后端 note，
      // 不用「已受理」成功文案误导用户以为有任务在跑——没有轮询端点也没有下载。
      message.info(task.note || `导出请求已记录（编号 ${task.taskId}），M1 暂不生成文件`);
    } catch {
      // 请求层已原样弹出后端错误，不在这里叠加通用文案
    }
    return;
  }
  message.info(
    `演示态导出不会生成文件：${filteredRows.value.length} 条${showValue.value ? '（含价值字段）' : '（已脱敏）'}`
  );
}
</script>

<template>
  <AsPage
    title="资产台账"
    desc="一物一码台账：状态只能由单据生效改变；原值/净值等价值字段按权限展示；数量型资产不逐件建卡。"
  >
    <template #actions>
      <NSwitch v-model:value="showValue" size="small">
        <template #checked>显示价值</template>
        <template #unchecked>脱敏</template>
      </NSwitch>
      <NButton size="small" @click="exportLedger">导出</NButton>
      <NButton size="small" type="primary" @click="createShow = true">＋ 建卡入库</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="在用"
        :value="kpi.inUseCount.value"
        :sub="`非终态共 ${kpi.assetTotal.value - kpi.finalCount.value} 件`"
        hint="状态=在用的资产件数；分母为非终态（未报废/未处置/未盘亏）资产数"
        icon="mdi:check-circle-outline"
        tone="success"
      />
      <AsKpi
        label="闲置"
        :value="kpi.idleCount.value"
        :sub="`长期闲置 ${kpi.longIdleCount.value} 件 · 价值口径 ${kpi.idleValueRate.value.toFixed(1)}%`"
        hint="使用状态=闲置且非终态；长期闲置指闲置超 90 天；价值口径=闲置原值/非终态原值"
        icon="mdi:package-variant"
        tone="warning"
      />
      <AsKpi
        label="借出"
        :value="kpi.borrowedCount.value"
        sub="逾期 1 件，见预警中心"
        hint="状态=借出；逾期归还由预警规则推送，不在本卡统计"
        icon="mdi:hand-coin-outline"
        tone="info"
      />
      <AsKpi
        label="维修中"
        :value="kpi.maintCount.value"
        sub="A 类关键设备 1 台"
        hint="状态=维修中；关键度 A 类设备的维修会同时触发停机与成本预警"
        icon="mdi:wrench-outline"
        tone="danger"
      />
    </div>

    <AsPanel title="资产明细">
      <template #extra>
        <div class="panel-extra">
          <!-- 检索条：与标题同一行，默认只露关键词 + 展开筛选 -->
          <div class="ledger-search" role="search">
            <NInput
              :value="query"
              class="ls-keyword"
              size="small"
              clearable
              placeholder="搜索编码 / 名称 / 序列号 / 型号"
              @update:value="onQueryChange"
            >
              <template #prefix>
                <SvgIcon icon="mdi:magnify" class="ls-icon" />
              </template>
            </NInput>
            <button
              type="button"
              class="ls-toggle"
              :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
              :aria-expanded="filtersOpen"
              :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
              :title="filtersOpen ? '收起筛选' : '展开筛选'"
              @click="filtersOpen = !filtersOpen"
            >
              <SvgIcon icon="mdi:filter-variant" class="ls-icon" />
              <SvgIcon icon="mdi:chevron-down" class="ls-icon ls-arrow" />
            </button>
            <!-- 折叠区：默认不渲染，展开后已选值照常显示 -->
            <template v-if="filtersOpen">
              <NSelect
                v-for="f in filters"
                :key="f.key"
                :value="filterValues[f.key] || null"
                class="ls-filter"
                size="small"
                clearable
                :placeholder="f.label"
                :options="f.options"
                @update:value="(v: string | number | null) => onFilterChange(f.key, v)"
              />
            </template>
          </div>
          <span class="panel-note">
            共 {{ visibleRows.length }} 条 · 点击行或卡片打开履历{{ drillNote ? ` · ${drillNote}` : '' }}
          </span>
          <NRadioGroup v-model:value="viewMode" size="small">
            <NRadioButton value="table">表格</NRadioButton>
            <NRadioButton value="card">卡片</NRadioButton>
          </NRadioGroup>
        </div>
      </template>

      <AsTable
        v-if="viewMode === 'table'"
        :rows="visibleRows"
        :columns="columns"
        row-key="id"
        :actions="['view']"
        :page-size="10"
        hide-toolbar
        empty-text="没有符合条件的资产"
        @view="openDetail"
      />
      <AsAssetCards
        v-else
        :rows="visibleRows"
        :show-value="showValue"
        :page-size="12"
        hide-toolbar
        empty-text="没有符合条件的资产"
        @view="openDetail"
      />
    </AsPanel>

    <AsAssetDrawer v-model:show="detailShow" :asset="detail" :asset-id="detail?.id ?? ''" :show-value="showValue" />

    <NModal v-model:show="createShow" preset="card" title="建卡入库" :style="modalStyle" :mask-closable="false">
      <NForm label-placement="left" label-width="96" size="small">
        <NFormItem label="资产名称">
          <NInput v-model:value="form.name" placeholder="如：应用服务器 R750" />
        </NFormItem>
        <NFormItem label="分类（末级）">
          <NSelect v-model:value="form.categoryId" :options="categoryOptions" />
        </NFormItem>
        <NFormItem label="编码预览">
          <NInput :value="codePreview" readonly />
          <template #feedback>编码在入库单生效时正式生成，生成后永久不可修改</template>
        </NFormItem>
        <div v-if="categoryAttrs.length" class="ext-form">
          <div class="ext-form-title">扩展属性（{{ categoryAttrs.length }} 项 · 由分类属性模板驱动）</div>
          <div class="form-row">
            <NFormItem
              v-for="attr in categoryAttrs"
              :key="attr.id"
              :label="attr.name + (attr.required ? ' *' : '')"
              class="form-col"
            >
              <NSelect
                v-if="attr.type === 'select'"
                v-model:value="form.ext[attr.key]"
                :options="(attr.options ?? []).map(o => ({ label: o, value: o }))"
                clearable
              />
              <NSwitch v-else-if="attr.type === 'boolean'" v-model:value="form.ext[attr.key]" />
              <NInput
                v-else-if="attr.type === 'textarea'"
                v-model:value="form.ext[attr.key]"
                type="textarea"
                :rows="2"
              />
              <NInputNumber v-else-if="attr.type === 'number'" v-model:value="form.ext[attr.key]" class="ext-input" />
              <NInput v-else v-model:value="form.ext[attr.key]" :placeholder="attr.unit || attr.key" />
            </NFormItem>
          </div>
        </div>
        <div class="form-row">
          <NFormItem label="品牌" class="form-col"><NInput v-model:value="form.brand" /></NFormItem>
          <NFormItem label="型号" class="form-col"><NInput v-model:value="form.model" /></NFormItem>
        </div>
        <div class="form-row">
          <NFormItem label="序列号" class="form-col">
            <NInput v-model:value="form.serialNo" placeholder="分类内唯一" />
          </NFormItem>
          <NFormItem label="数量" class="form-col"><NInputNumber v-model:value="form.quantity" :min="1" /></NFormItem>
        </div>
        <div class="form-row">
          <NFormItem label="部门" class="form-col"><NInput v-model:value="form.dept" /></NFormItem>
          <NFormItem label="责任人" class="form-col"><NInput v-model:value="form.owner" /></NFormItem>
        </div>
        <div class="form-row">
          <NFormItem label="位置（末级）" class="form-col">
            <NSelect v-model:value="form.locationId" :options="locationOptions" />
          </NFormItem>
          <NFormItem label="关键度" class="form-col">
            <NSelect
              v-model:value="form.criticality"
              :options="[
                { label: 'A 关键', value: 'A' },
                { label: 'B 重要', value: 'B' },
                { label: 'C 一般', value: 'C' }
              ]"
            />
          </NFormItem>
        </div>
        <div class="form-row">
          <NFormItem label="原值" class="form-col">
            <NInputNumber v-model:value="form.originalValue" :min="0" :step="1000" placeholder="0 ＝暂估入账" />
          </NFormItem>
          <NFormItem label="启用日期" class="form-col">
            <NInput v-model:value="form.enableDate" placeholder="YYYY-MM-DD" />
          </NFormItem>
        </div>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="createShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitCreate">保存并生成卡片</NButton>
        </NSpace>
      </template>
    </NModal>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

/* 面板头右侧：检索条 + 条数说明 + 视图切换同在一行，检索条吃掉剩余宽度 */
.panel-extra {
  display: flex;
  flex: 1 1 auto;
  gap: 12px;
  align-items: center;
  min-width: 0;
}

/* 检索条：恒为一行，放不下时自身横向滚动，不把面板头顶成两行（见指南 §2） */
.ledger-search {
  display: flex;
  flex: 1 1 220px;
  flex-wrap: nowrap;
  gap: 8px;
  align-items: center;
  min-width: 0;
  overflow-x: auto;
}

/* 关键词：可压缩但有下限，窄屏时先压它 */
.ls-keyword {
  flex: 0 1 220px;
  min-width: 132px;
}

.ls-filter {
  flex: 0 0 132px;
  width: 132px;
}

/* 展开/收起按钮：与 size=small 的输入框同规格（28px 高 / 6px 圆角）；hover 只换色不铺底色 */
.ls-toggle {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color);
  border-radius: 6px;
  box-sizing: border-box;
}

.ls-toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

.ls-toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

.ls-toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 收起后仍有条件生效的提示点 */
.ls-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

/* SvgIcon 的根 <svg> 挂的是它自己的 scope，必须走 :deep() 才匹配得到 */
:deep(.ls-icon) {
  font-size: 16px;
}

.ls-toggle :deep(.ls-arrow) {
  transition: transform 0.15s ease;
}

/* 展开后箭头翻转 180°（收起朝下＝可展开） */
.ls-toggle.is-open :deep(.ls-arrow) {
  transform: rotate(180deg);
}

.panel-note {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.form-row {
  display: flex;
  gap: 12px;
}

.form-col {
  flex: 1 1 0;
  min-width: 0;
}

.ext-form {
  padding: 8px 10px;
  margin-bottom: 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.ext-form-title {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.ext-form .form-row {
  flex-wrap: wrap;
}

.ext-form .form-col {
  flex: 1 1 45%;
}

.ext-input {
  width: 100%;
}
</style>
