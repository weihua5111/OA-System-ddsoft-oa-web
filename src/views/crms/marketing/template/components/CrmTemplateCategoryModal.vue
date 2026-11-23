<script setup lang="ts">
/**
 * 模板分类管理弹窗
 *
 * 20261029-chenweihua：原型《短信模板》《邮件模板》的工具栏上有「分类管理」，
 * 点开是一张分类表（分类名称 / 模板数量 / 启用分类 / 创建人员 / 创建时间 / 操作：编辑 · 删除），
 * 上面是「分类数量：N」与「新建分类」，新建分类里是
 * 分类名称：/ 备注信息：（已输入 0/300）/ 启用分类：，底部是 保存 / 取消。
 *
 * <p><b>20261102-chenweihua：分类已有后端表（BP-07）</b>，
 * 增删改都走 /crm/template-category；表头补上原型有的「创建人员 / 创建时间」两列
 * （此前只画了 4 列，比原型少 2 列）。
 *
 * <p><b>短信与邮件的分类在同一张表里</b>，用 categoryType 区分 ——
 * 所以同一个分类名两边都能有（原型两个面板里都叫「祝福短信」）。
 */
import { computed, h, ref, watch } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace, NSwitch, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmTemplateCategoryApi } from '@/service/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';
import type { TemplateCategoryRow, TemplateType } from '../template';
import { TEMPLATE_CATEGORY_REMARK_MAX_LENGTH } from '../template';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 模板类型：短信 / 邮件（决定分类表的 categoryType） */
  type: TemplateType;
  /** 当前分类 */
  categories: TemplateCategoryRow[];
  /** 模板总数（面板头部的「模板数量：N」） */
  templateCount: number;
  /** 保存中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  'update:categories': [value: TemplateCategoryRow[]];
  /** 分类有增删改，父组件要重新拉一次分类与模板数 */
  changed: [];
}>();

const message = useMessage();

/** 正在编辑的分类：null = 不在编辑，'new' = 新建 / 编辑中 */
const editing = ref<'new' | null>(null);

/** 编辑中的表单值 */
const formName = ref('');
const formRemark = ref('');
const formEnabled = ref(true);
/** 正在编辑的分类 id（null = 新建） */
const editingId = ref<string | null>(null);

/**
 * 备注字数统计文案。
 *
 * 20261029-chenweihua：原型写死「已输入0/300」，所以空的时候按原型原样显示这四个字，
 * 填了内容再改成实时字数。
 */
const remarkCountText = computed(() =>
  formRemark.value ? `已输入${formRemark.value.length}/${TEMPLATE_CATEGORY_REMARK_MAX_LENGTH}` : '已输入0/300'
);

/** 分类数量文案 */
const countText = computed(() => `分类数量：${props.categories.length}`);

/** 模板数量文案（原型面板头部与分类表头各有一个数量口径） */
const templateCountText = computed(() => `模板数量：${props.templateCount}`);

/** 行 key */
const rowKey = (row: TemplateCategoryRow): string => row.id;

/** 分类表列（6 列，与原型一致） */
const columns = computed<DataTableColumns<TemplateCategoryRow>>(() => [
  {
    title: '分类名称',
    key: 'name',
    width: 140
  },
  {
    title: '模板数量',
    key: 'templateCount',
    width: 100
  },
  {
    title: '启用分类',
    key: 'enabled',
    width: 110,
    render: (row: TemplateCategoryRow) =>
      h(NSwitch, {
        size: 'small',
        value: row.enabled,
        'onUpdate:value': (value: boolean) => toggleEnabled(row, value)
      })
  },
  {
    title: '创建人员',
    key: 'createByName',
    width: 120,
    render: (row: TemplateCategoryRow) => formatCrmText(row.createByName)
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 170,
    render: (row: TemplateCategoryRow) => formatCrmDateTime(row.createTime)
  },
  {
    title: '操作',
    key: 'action',
    width: 140,
    render: (row: TemplateCategoryRow) => {
      const buttons: VNodeChild[] = [
        h(
          NButton,
          { size: 'small', text: true, type: 'primary', onClick: () => startEdit(row) },
          { default: () => '编辑' }
        ),
        h(NButton, { size: 'small', text: true, onClick: () => removeCategory(row) }, { default: () => '删除' })
      ];
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  }
]);

/** 打开弹窗时清掉上一次没保存完的编辑态 */
watch(
  () => props.show,
  value => {
    if (value) return;
    editing.value = null;
  }
);

/** 启停分类：落库，不只改本地数组 */
async function toggleEnabled(row: TemplateCategoryRow, value: boolean): Promise<void> {
  try {
    await crmTemplateCategoryApi.update({
      id: row.id,
      categoryName: row.name,
      categoryType: props.type,
      enabled: value ? '1' : '0',
      remark: row.remark
    });
    emit(
      'update:categories',
      props.categories.map(item => (item.id === row.id ? { ...item, enabled: value } : item))
    );
    emit('changed');
  } catch {
    // 请求层已冒泡，这里不动本地状态 —— 开关弹回原值比「界面变了但没存」诚实
  }
}

/** 进入编辑态 */
function startEdit(row: TemplateCategoryRow): void {
  editing.value = 'new';
  editingId.value = row.id;
  formName.value = row.name;
  formRemark.value = row.remark;
  formEnabled.value = row.enabled;
}

/** 删除分类 */
async function removeCategory(row: TemplateCategoryRow): Promise<void> {
  try {
    await crmTemplateCategoryApi.remove(row.id);
    message.success('删除成功');
    emit(
      'update:categories',
      props.categories.filter(item => item.id !== row.id)
    );
    emit('changed');
  } catch {
    // 分类下还有模板时后端会拒绝，请求层已冒泡
  }
}

function startCreate(): void {
  editing.value = 'new';
  editingId.value = null;
  formName.value = '';
  formRemark.value = '';
  formEnabled.value = true;
}

function cancelEdit(): void {
  editing.value = null;
}

/** 新建 / 修改分类 */
async function submitEdit(): Promise<void> {
  const name = formName.value.trim();
  if (!name) return;
  const body = {
    id: editingId.value ?? undefined,
    categoryName: name,
    categoryType: props.type,
    enabled: formEnabled.value ? '1' : '0',
    remark: formRemark.value
  };
  try {
    if (editingId.value) {
      await crmTemplateCategoryApi.update(body);
    } else {
      await crmTemplateCategoryApi.create(body);
    }
    message.success(editingId.value ? '修改成功' : '新建成功');
    editing.value = null;
    emit('changed');
  } catch {
    // 同名分类后端会拒绝，请求层已冒泡
  }
}

function handleCancel(): void {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '960px', maxHeight: '85vh' }"
    class="crm-template-category"
    title="分类管理"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="emit('update:show', $event)"
  >
    <div class="crm-template-category__head">
      <NSpace :size="16" align="center">
        <NText>{{ countText }}</NText>
        <NText>{{ templateCountText }}</NText>
      </NSpace>
      <NButton size="small" @click="startCreate">新建分类</NButton>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="props.categories"
      :pagination="false"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
    />

    <NForm
      v-if="editing === 'new'"
      label-placement="left"
      label-width="96"
      class="crm-template-category__form crm-form-grid"
    >
      <NFormItem label="分类名称：" required>
        <NInput :value="formName" placeholder="请输入分类名称" @update:value="v => (formName = v ?? '')" />
      </NFormItem>
      <NFormItem label="备注信息：">
        <div class="crm-template-category__remark">
          <NInput
            :value="formRemark"
            type="textarea"
            :rows="3"
            placeholder="请输入备注信息"
            @update:value="v => (formRemark = v ?? '')"
          />
          <NText depth="3" class="crm-template-category__count">{{ remarkCountText }}</NText>
        </div>
      </NFormItem>
      <NFormItem label="启用分类：">
        <NSwitch :value="formEnabled" @update:value="v => (formEnabled = v)" />
      </NFormItem>
      <NSpace justify="end">
        <NButton size="small" @click="cancelEdit">取消</NButton>
        <NButton size="small" type="primary" :loading="props.submitting" @click="submitEdit">保存</NButton>
      </NSpace>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-template-category {
  width: 960px;
}

.crm-template-category__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.crm-template-category__form {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.crm-template-category__remark {
  width: 100%;
}

.crm-template-category__count {
  font-size: 12px;
}
</style>
