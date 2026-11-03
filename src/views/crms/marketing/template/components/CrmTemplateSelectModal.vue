<script setup lang="ts">
/**
 * 模板库选择面板（原型《从短信模板库选择》《从邮件模板库选择》）
 *
 * 20261029-chenweihua：自动祝福设置页上的「从短信模板库选择」「从邮件模板库选择」
 * 点开都是同一个面板：上面是「搜索关键词 / 模板数量：N / 新建模板」，
 * 下面是「模板模板：/ 所属分类 / 操作（使用 · 复制）」的表格与分页器，
 * 新建模板是面板里直接开的一个表单。
 *
 * <p><b>20261102-chenweihua：模板库已有后端表（BP-07）</b>，
 * 面板自己从 /crm/sms-template、/crm/email-template、/crm/template-category 取数，
 * 新建模板也真落库 —— 「使用」把它带回祝福设置表单，「复制」把内容带进新建表单。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmEmailTemplateApi, crmSmsTemplateApi, crmTemplateCategoryApi } from '@/service/api/crms';
import type { CrmEmailTemplateQuery, CrmSmsTemplateQuery } from '@/types/api/crms';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import type { TemplateCategoryRow, TemplateFormValue, TemplateRow, TemplateType } from '../template';
import { createTemplateFormValue } from '../template';
import { buildTemplateSelectColumns } from '../templateColumns';
import { toCategoryRow, toEmailTemplateRow, toSmsTemplateRow } from '../templateApi';
import CrmTemplateFormModal from './CrmTemplateFormModal.vue';
import CrmTemplateCategoryModal from './CrmTemplateCategoryModal.vue';

interface Props {
  /** 面板开关 */
  show: boolean;
  /** 模板类型：短信 / 邮件 */
  type: TemplateType;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  use: [row: TemplateRow];
}>();

const message = useMessage();

/** 关键词 */
const keyword = ref('');
/** 模板库里的模板 */
const rows = ref<TemplateRow[]>([]);
/** 模板总数 */
const total = ref(0);
/** 模板分类 */
const categories = ref<TemplateCategoryRow[]>([]);
/** 分页 */
const page = ref(1);
const pageSize = ref(10);
/** 加载中 */
const loading = ref(false);
/** 新建模板弹窗开关 */
const formShow = ref(false);
/** 分类管理弹窗开关 */
const categoryShow = ref(false);
/** 新建模板的表单值 */
const formValue = ref<TemplateFormValue>(createTemplateFormValue());
/** 提交中 */
const submitting = ref(false);

/** 面板标题 */
const PANEL_TITLE = '选择模板';

/** 模板数量文案 */
const countText = computed(() => `模板数量：${total.value}`);

/** 表格列 */
const columns = computed(() =>
  buildTemplateSelectColumns({
    onUse: row => emit('use', row),
    onCopy: row => handleCopy(row)
  })
);

/** 行 key */
const rowKey = (row: TemplateRow): string => row.id;

/** 拉模板库 */
async function loadRows(): Promise<void> {
  loading.value = true;
  try {
    const query = {
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined
    };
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

/** 拉分类 */
async function loadCategories(): Promise<void> {
  try {
    const res = await crmTemplateCategoryApi.list({ categoryType: props.type });
    categories.value = (res ?? []).map(toCategoryRow);
  } catch {
    categories.value = [];
  }
}

/** 复制：把模板内容带进新建表单 */
function handleCopy(row: TemplateRow): void {
  formValue.value = {
    content: row.content,
    title: row.content,
    body: row.body,
    categoryId: row.categoryId
  };
  formShow.value = true;
}

function openForm(): void {
  formValue.value = createTemplateFormValue();
  formShow.value = true;
}

/** 新建模板（真落库） */
async function handleCreate(value: TemplateFormValue): Promise<void> {
  submitting.value = true;
  try {
    if (props.type === 'sms') {
      await crmSmsTemplateApi.create({ templateContent: value.content, categoryId: value.categoryId });
    } else {
      await crmEmailTemplateApi.create({
        templateTitle: value.title,
        templateContent: value.body,
        categoryId: value.categoryId
      });
    }
    formShow.value = false;
    message.success('新建成功');
    await loadRows();
    await loadCategories();
  } catch {
    // 请求层已冒泡
  } finally {
    submitting.value = false;
  }
}

function handleCancel(): void {
  emit('update:show', false);
}

/** 打开面板时拉一次数据 */
watch(
  () => props.show,
  value => {
    if (!value) return;
    page.value = 1;
    loadRows().catch(() => undefined);
    loadCategories().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ maxHeight: '85vh' }"
    class="crm-template-select"
    :title="PANEL_TITLE"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="emit('update:show', $event)"
  >
    <div class="crm-template-select__head">
      <NInput
        :value="keyword"
        placeholder="搜索关键词"
        clearable
        class="crm-template-select__keyword"
        @update:value="v => (keyword = v ?? '')"
      />
      <NText depth="3">{{ countText }}</NText>
      <NButton size="small" @click="openForm">新建模板</NButton>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :pagination="false"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
    >
      <template #empty>
        <NEmpty description="模板库里还没有模板，先点「新建模板」建一条" size="small" />
      </template>
    </NDataTable>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :show-select="false"
      @update:page="
        v => {
          page = v;
          loadRows();
        }
      "
      @update:page-size="
        v => {
          pageSize = v;
          page = 1;
          loadRows();
        }
      "
    >
      <template #actions>
        <NButton size="small" @click="handleCancel">取消</NButton>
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
      @submit="handleCreate"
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
  </NModal>
</template>

<style scoped>
.crm-template-select {
  width: 760px;
}

.crm-template-select__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.crm-template-select__keyword {
  width: 220px;
}
</style>
