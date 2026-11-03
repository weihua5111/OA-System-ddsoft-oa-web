<script setup lang="ts">
/**
 * 模板档页面骨架（短信模板 / 邮件模板共用）
 *
 * 20261029-chenweihua：原型《短信模板》《邮件模板》的页面骨架完全一样
 * （页签行 / 筛选行 / 工具栏 / 表格 / 底栏），只有第一列与另外两个页签的措辞不同，
 * 所以骨架收敛成这一个组件，两个页面各自传 type。
 *
 * <p><b>20261102-chenweihua：模板与分类已有后端表（BP-07）</b>，
 * 列表、筛选、行内动作、底栏批量动作全部走真实接口，
 * 刷新后数据仍在 —— 不再有「只在当前会话内有效」那套假数据。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmEmailTemplateApi, crmSmsTemplateApi, crmTemplateCategoryApi } from '@/service/api/crms';
import type { CrmEmailTemplateQuery, CrmSmsTemplateQuery } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { crmScrollX } from '@/views/crms/utils/column';
import { buildTemplateListColumns } from '../templateColumns';
import type {
  TemplateCategoryRow,
  TemplateFilterValue,
  TemplateFormValue,
  TemplateRow,
  TemplateType
} from '../template';
import { TEMPLATE_PROTOTYPE_SAMPLE, createTemplateFilters, createTemplateFormValue } from '../template';
import { toCategoryOptions, toCategoryRow, toEmailTemplateRow, toSmsTemplateRow } from '../templateApi';
import CrmTemplateFilterBar from './CrmTemplateFilterBar.vue';
import CrmTemplateFormModal from './CrmTemplateFormModal.vue';
import CrmTemplateCategoryModal from './CrmTemplateCategoryModal.vue';

interface Props {
  /** 模板类型：短信 / 邮件 */
  type: TemplateType;
}

const props = defineProps<Props>();

const router = useRouter();
const message = useMessage();

/** 模板列表 */
const rows = ref<TemplateRow[]>([]);
/** 总条数（分页用） */
const total = ref(0);
/** 模板分类 */
const categories = ref<TemplateCategoryRow[]>([]);
/** 筛选态 */
const filters = ref<TemplateFilterValue>(createTemplateFilters());
/** 人员选项 */
const userOptions = ref<CrmPickerOption[]>([]);
/** 分页 */
const page = ref(1);
const pageSize = ref(10);
/** 勾选行 */
const checkedRowKeys = ref<string[]>([]);
/** 新建 / 编辑模板弹窗 */
const formShow = ref(false);
/** 正在编辑的模板（null = 新建） */
const editingRow = ref<TemplateRow | null>(null);
/** 模板表单值 */
const formValue = ref<TemplateFormValue>(createTemplateFormValue());
/** 分类管理弹窗 */
const categoryShow = ref(false);
/** 加载中 */
const loading = ref(false);
/** 提交中 */
const submitting = ref(false);

/** 模板类型（页面加载后不再变，这里包一层 computed 免得直接取 props 丢响应式） */
const type = computed(() => props.type);

/** 页签：群发记录 / 群发审核 / 模板 */
const TABS: { key: string; label: string }[] = [
  { key: 'records', label: '群发记录' },
  { key: 'audit', label: '群发审核' },
  { key: 'template', label: type.value === 'sms' ? '短信模板' : '邮件模板' }
];

/** 当前页签（模板档） */
const activeTab = ref('template');

/** 页面标题 */
const pageTitle = computed(() => (props.type === 'sms' ? '短信模板' : '邮件模板'));

/** 页面说明 */
const pageDescription = computed(() =>
  props.type === 'sms' ? '短信模板库：模板内容、所属分类与变量占位符' : '邮件模板库：模板标题、模板正文与所属分类'
);

/** 第一列表头文案 */
const contentLabel = computed(() => (props.type === 'sms' ? '模板内容' : '模板标题'));

/** 原型示例（空态里展示，明确标注不是真实数据） */
const sampleCells = computed(() => TEMPLATE_PROTOTYPE_SAMPLE[props.type]);

/** 群发记录 / 群发审核 两个页签在「短信群发 / 邮件群发」页里 */
const massSendRoute = computed(() =>
  props.type === 'sms' ? '/crms/marketing/sms-task' : '/crms/marketing/email-task'
);

/** 分类下拉选项（列真实存在的分类，不列写死的那一套） */
const categoryOptions = computed(() => toCategoryOptions(categories.value));

/** 表格列 */
const baseColumns = computed(() =>
  buildTemplateListColumns(
    {
      onEdit: row => openEdit(row),
      onRemove: row => handleRemove(row)
    },
    { content: contentLabel.value }
  )
);

/** 列设置接线 */
const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'crm-template',
  list: type.value,
  fixedKeys: ['action'],
  selection: true
});

/** 行 key */
const rowKey = (row: TemplateRow): string => row.id;

/** 底栏「更多操作」的选项（Axure 注释：删除记录，至少需选择 1 条数据） */
const moreOptions = [{ label: '删除记录', key: 'remove' }];

function handleTabChange(value: string): void {
  if (value === 'template') return;
  router.push(massSendRoute.value);
}

function handleSearch(): void {
  page.value = 1;
  loadRows();
}

function handleReset(): void {
  filters.value = createTemplateFilters();
  page.value = 1;
  loadRows();
}

/** 拉模板列表 */
async function loadRows(): Promise<void> {
  loading.value = true;
  try {
    const query = buildQuery();
    if (props.type === 'sms') {
      const res = await crmSmsTemplateApi.page(query as CrmSmsTemplateQuery);
      rows.value = (res?.rows ?? []).map(toSmsTemplateRow);
      total.value = Number(res?.total ?? 0);
    } else {
      const res = await crmEmailTemplateApi.page(query as CrmEmailTemplateQuery);
      rows.value = (res?.rows ?? []).map(toEmailTemplateRow);
      total.value = Number(res?.total ?? 0);
    }
  } catch {
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

/** 拉分类列表 */
async function loadCategories(): Promise<void> {
  try {
    const res = await crmTemplateCategoryApi.list({ categoryType: props.type });
    categories.value = (res ?? []).map(toCategoryRow);
  } catch {
    categories.value = [];
  }
}

/** 筛选态 → 查询参数 */
function buildQuery(): CrmSmsTemplateQuery | CrmEmailTemplateQuery {
  const range = filters.value.createDateRange;
  return {
    pageNum: page.value,
    pageSize: pageSize.value,
    keyword: filters.value.keyword.trim() || undefined,
    categoryId: filters.value.category === 'all' ? undefined : filters.value.category,
    createById: filters.value.creatorId ?? undefined,
    dateStart: range ? `${range[0]} 00:00:00` : undefined,
    dateEnd: range ? `${range[1]} 23:59:59` : undefined
  };
}

function openCreate(): void {
  editingRow.value = null;
  formValue.value = createTemplateFormValue();
  formShow.value = true;
}

function openEdit(row: TemplateRow): void {
  editingRow.value = row;
  formValue.value = {
    content: row.content,
    title: row.content,
    body: row.body,
    categoryId: row.categoryId
  };
  formShow.value = true;
}

/** 删除模板 */
async function handleRemove(row: TemplateRow): Promise<void> {
  try {
    if (props.type === 'sms') {
      await crmSmsTemplateApi.remove(row.id);
    } else {
      await crmEmailTemplateApi.remove(row.id);
    }
    message.success('删除成功');
    await loadRows();
    await loadCategories();
  } catch {
    // 请求层已经把失败冒到全局提示，这里不再重复弹一次
  }
}

/**
 * 底栏批量删除。
 *
 * 20261102-chenweihua：并发删而不是循环 await ——
 * 循环里逐条 await 会被 no-await-in-loop 拦下，而且串行删几十条模板要等几十个来回。
 */
async function handleMoreSelect(key: string): Promise<void> {
  if (key !== 'remove') return;
  if (!checkedRowKeys.value.length) return;
  const ids = [...checkedRowKeys.value];
  const removeOne = (id: string): Promise<unknown> =>
    props.type === 'sms' ? crmSmsTemplateApi.remove(id) : crmEmailTemplateApi.remove(id);
  try {
    const results = await Promise.allSettled(ids.map(removeOne));
    const failed = results.filter(result => result.status === 'rejected').length;
    if (failed) {
      message.warning(`已删除 ${ids.length - failed} 条，${failed} 条失败（原因见全局提示）`);
    } else {
      message.success(`已删除 ${ids.length} 条模板`);
    }
    checkedRowKeys.value = [];
    await loadRows();
    await loadCategories();
  } catch {
    // 同上：失败由请求层统一提示
  }
}

/** 新建 / 修改模板 */
async function handleSubmitTemplate(value: TemplateFormValue): Promise<void> {
  submitting.value = true;
  try {
    const target = editingRow.value;
    if (props.type === 'sms') {
      const body = { templateContent: value.content, categoryId: value.categoryId };
      if (target) {
        await crmSmsTemplateApi.update({ id: target.id, ...body });
      } else {
        await crmSmsTemplateApi.create(body);
      }
    } else {
      const body = { templateTitle: value.title, templateContent: value.body, categoryId: value.categoryId };
      if (target) {
        await crmEmailTemplateApi.update({ id: target.id, ...body });
      } else {
        await crmEmailTemplateApi.create(body);
      }
    }
    formShow.value = false;
    message.success(target ? '修改成功' : '新建成功');
    await loadRows();
    await loadCategories();
  } catch {
    // 同上
  } finally {
    submitting.value = false;
  }
}

function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/** 翻页 */
async function handlePageChange(value: number): Promise<void> {
  page.value = value;
  await loadRows();
}

/** 每页条数变化 */
async function handlePageSizeChange(value: number): Promise<void> {
  pageSize.value = value;
  page.value = 1;
  await loadRows();
}

onMounted(async () => {
  await Promise.all([loadRows(), loadCategories()]);
  fetchCrmUserOptions()
    .then(res => {
      userOptions.value = res;
    })
    .catch(() => {
      // 20261029-chenweihua：人员选项是筛选位上的辅助数据，取不到不该挡住整页，
      // 请求层已经把失败冒到全局提示，这里只把下拉留空。
      userOptions.value = [];
    });
});
</script>

<template>
  <CrmPageShell :title="pageTitle" :description="pageDescription">
    <NTabs :value="activeTab" type="line" class="crm-template__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <CrmTemplateFilterBar
      :filters="filters"
      :category-options="categoryOptions"
      :user-options="userOptions"
      :loading="loading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <CrmListToolbar
      module="crm-template"
      :list="props.type"
      :column-state="columnState"
      :column-defs="columnDefs"
      :show-add="false"
      :show-import="false"
      :show-export="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      @update:column-state="v => (columnState = v)"
    >
      <template #actions>
        <NButton type="primary" @click="openCreate">新建模板</NButton>
        <NButton @click="categoryShow = true">分类管理</NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :pagination="false"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无模板" size="small">
          <div class="crm-template__sample">
            <NText depth="3">原型示例（仅供对照，不是真实数据）：</NText>
            <div v-for="cell in sampleCells" :key="cell.label" class="crm-template__sample-row">
              {{ cell.label }}：{{ cell.value }}
            </div>
          </div>
        </NEmpty>
      </template>
    </NDataTable>

    <!--
      20261029-chenweihua：底栏用共享的 CrmListFooter ——
      原型底栏那一行的「10条/页」就是 Naive UI 的每页条数下拉（NPagination 的 show-size-picker），
      「条/页」这个单位文案由组件自带的语言包给出，页面不再自己画一份。
    -->
    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedRowKeys.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template #actions>
        <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small" :disabled="!checkedRowKeys.length">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <CrmTemplateFormModal
      :show="formShow"
      :type="props.type"
      :value="formValue"
      :categories="categories"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @update:value="v => (formValue = v)"
      @manageCategory="categoryShow = true"
      @submit="handleSubmitTemplate"
    />

    <CrmTemplateCategoryModal
      :show="categoryShow"
      :type="props.type"
      :categories="categories"
      :template-count="total"
      @update:show="v => (categoryShow = v)"
      @update:categories="v => (categories = v)"
      @changed="loadCategories"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-template__tabs {
  margin-bottom: 12px;
}

.crm-template__sample {
  font-size: 12px;
  line-height: 1.8;
  text-align: left;
}

.crm-template__sample-row {
  white-space: pre-wrap;
}
</style>
