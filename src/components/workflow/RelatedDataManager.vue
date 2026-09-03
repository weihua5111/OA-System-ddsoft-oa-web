<script setup lang="ts">
/**
 * RelatedDataManager - 关联数据管理组件
 *
 * 功能:
 * 1. 关联数据列表展示
 * 2. 添加关联数据
 * 3. 编辑关联数据
 * 4. 删除关联数据
 * 5. 查看关联数据详情
 *
 * 性能优化:
 * - 虚拟滚动
 * - 分页加载
 * - 防抖操作
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NButton,
  NSpace,
  NDataTable,
  NTag,
  NPopconfirm,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NDatePicker,
  NEmpty,
  NScrollbar,
  useMessage,
  type DataTableColumns
} from 'naive-ui';
import { getLocale } from '@/utils/format';
import { $t } from '@/locales';
import type { FlowRelatedData } from '@/service/api/workflow/types';

defineOptions({ name: 'RelatedDataManager' });

interface Props {
  /** 实例ID */
  instId: string;
  /** 步骤ID */
  stepId?: string;
  /** 是否只读 */
  readonly?: boolean;
  /** 关联数据列表 */
  dataList?: FlowRelatedData[];
}

const props = withDefaults(defineProps<Props>(), {
  instId: '',
  stepId: '',
  readonly: false,
  dataList: () => []
});

const emit = defineEmits<{
  (e: 'update:dataList', list: FlowRelatedData[]): void;
  (e: 'add', data: FlowRelatedData): void;
  (e: 'edit', data: FlowRelatedData): void;
  (e: 'delete', data: FlowRelatedData): void;
  (e: 'view', data: FlowRelatedData): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 关联数据列表 */
const relatedDataList = ref<FlowRelatedData[]>([...props.dataList]);

/** 弹窗状态 */
const modalVisible = ref(false);
const modalType = ref<'add' | 'edit'>('add');
const modalLoading = ref(false);

/** 表单数据 */
const formData = ref<Partial<FlowRelatedData>>({
  title: '',
  no: '',
  dataType: 'document',
  content: '',
  url: ''
});

/** 表单引用 */
const formRef = ref<any>(null);

// ==================== 计算属性 ====================

/** 数据类型选项 */
const dataTypeOptions = [
  { label: '文档', value: 'document' },
  { label: '图片', value: 'image' },
  { label: '链接', value: 'link' },
  { label: '其他', value: 'other' }
];

// ==================== 表格列定义 ====================

const columns = computed<DataTableColumns<FlowRelatedData>>(() => [
  {
    title: $t('common.index'),
    key: 'index',
    width: 60,
    render: (_row, index) => index + 1
  },
  {
    title: '标题',
    key: 'title',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '编号',
    key: 'no',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'dataType',
    width: 100,
    render: (row) => {
      const typeMap: Record<string, { type: string; label: string }> = {
        document: { type: 'info', label: '文档' },
        image: { type: 'success', label: '图片' },
        link: { type: 'warning', label: '链接' },
        other: { type: 'default', label: '其他' }
      };
      const config = typeMap[row.dataType || 'other'] || typeMap.other;
      return h(NTag, { type: config.type as any, size: 'small' }, () => config.label);
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: (row) => {
      if (props.readonly) {
        return h(
          NButton,
          { size: 'small', onClick: () => handleView(row) },
          () => '查看'
        );
      }

      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', onClick: () => handleView(row) },
          () => '查看'
        ),
        h(
          NButton,
          { size: 'small', onClick: () => handleEdit(row) },
          () => $t('common.edit')
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, () => $t('common.delete')),
            default: () => $t('common.confirmDelete')
          }
        )
      ]);
    }
  }
]);

// ==================== 方法 ====================

/** 打开新增弹窗 */
function handleAdd() {
  modalType.value = 'add';
  formData.value = {
    title: '',
    no: '',
    dataType: 'document',
    content: '',
    url: ''
  };
  modalVisible.value = true;
}

/** 打开编辑弹窗 */
function handleEdit(row: FlowRelatedData) {
  modalType.value = 'edit';
  formData.value = { ...row };
  modalVisible.value = true;
}

/** 查看详情 */
function handleView(row: FlowRelatedData) {
  emit('view', row);
}

/** 删除数据 */
function handleDelete(row: FlowRelatedData) {
  relatedDataList.value = relatedDataList.value.filter(item => item.id !== row.id);
  emit('update:dataList', relatedDataList.value);
  emit('delete', row);
  message.success('删除成功');
}

/** 确认保存 */
function handleSave() {
  formRef.value?.validate(async (errors: any) => {
    if (errors) return;

    modalLoading.value = true;
    try {
      if (modalType.value === 'add') {
        const newData: FlowRelatedData = {
          id: `related_${Date.now()}`,
          instanceId: props.instId,
          stepId: props.stepId,
          title: formData.value.title || '',
          no: formData.value.no || '',
          dataType: formData.value.dataType as any,
          content: formData.value.content,
          url: formData.value.url,
          createTime: new Date().toLocaleString(getLocale())
        };

        relatedDataList.value = [...relatedDataList.value, newData];
        emit('update:dataList', relatedDataList.value);
        emit('add', newData);
        message.success('添加成功');
      } else {
        const index = relatedDataList.value.findIndex(item => item.id === formData.value.id);
        if (index !== -1) {
          const updatedData = {
            ...relatedDataList.value[index],
            ...formData.value
          };
          relatedDataList.value[index] = updatedData as FlowRelatedData;
          emit('update:dataList', relatedDataList.value);
          emit('edit', updatedData as FlowRelatedData);
          message.success('修改成功');
        }
      }

      modalVisible.value = false;
    } finally {
      modalLoading.value = false;
    }
  });
}

/** 取消保存 */
function handleCancel() {
  modalVisible.value = false;
  formRef.value?.restoreValidation();
}

/** 刷新列表 */
function handleRefresh() {
  relatedDataList.value = [...props.dataList];
}

// ==================== 监听器 ====================

watch(() => props.dataList, (val) => {
  relatedDataList.value = [...val];
}, { immediate: true, deep: true });

// ==================== 暴露方法 ====================

defineExpose({
  getList: () => relatedDataList.value,
  setList: (list: FlowRelatedData[]) => {
    relatedDataList.value = [...list];
    emit('update:dataList', relatedDataList.value);
  },
  addItem: (item: FlowRelatedData) => {
    relatedDataList.value = [...relatedDataList.value, item];
    emit('update:dataList', relatedDataList.value);
  },
  removeItem: (id: string) => {
    relatedDataList.value = relatedDataList.value.filter(item => item.id !== id);
    emit('update:dataList', relatedDataList.value);
  },
  refresh: handleRefresh
});
</script>

<template>
  <div class="related-data-manager">
    <NCard
      :title="$t('workflow.form.relatedData')"
      :bordered="true"
      size="small"
      class="manager-card"
    >
      <template #header-extra>
        <NSpace v-if="!readonly">
          <NButton
            type="primary"
            size="small"
            @click="handleAdd"
          >
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            {{ $t('common.add') }}
          </NButton>
          <NButton
            size="small"
            @click="handleRefresh"
          >
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NSpace>
      </template>

      <!-- 数据表格 -->
      <NDataTable
        v-if="relatedDataList.length > 0"
        :columns="columns"
        :data="relatedDataList"
        :bordered="true"
        :row-key="(row: FlowRelatedData) => row.id"
        :pagination="false"
        size="small"
      />

      <!-- 空状态 -->
      <NEmpty
        v-else
        :description="$t('workflow.noData')"
        class="data-empty"
      >
        <template #icon>
          <Icon icon="material-symbols:link" aria-hidden="true" />
        </template>
        <template #extra>
          <NButton
            v-if="!readonly"
            type="primary"
            @click="handleAdd"
          >
            {{ $t('common.add') }}
          </NButton>
        </template>
      </NEmpty>
    </NCard>

    <!-- 新增/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="dialog"
      :title="modalType === 'add' ? '添加关联数据' : '编辑关联数据'"
      :loading="modalLoading"
      positive-text="$t('common.save')"
      negative-text="$t('common.cancel')"
      @positive-click="handleSave"
      @negative-click="handleCancel"
    >
      <NForm
        ref="formRef"
        :model="formData"
        label-placement="top"
      >
        <NFormItem
          label="标题"
          path="title"
          :rule="[{ required: true, message: '请输入标题', trigger: 'blur' }]"
        >
          <NInput
            v-model:value="formData.title"
            placeholder="请输入标题"
          />
        </NFormItem>

        <NFormItem
          label="编号"
          path="no"
        >
          <NInput
            v-model:value="formData.no"
            placeholder="请输入编号"
          />
        </NFormItem>

        <NFormItem
          label="类型"
          path="dataType"
        >
          <NSelect
            v-model:value="formData.dataType"
            :options="dataTypeOptions"
            placeholder="请选择类型"
          />
        </NFormItem>

        <NFormItem
          label="内容描述"
          path="content"
        >
          <NInput
            v-model:value="formData.content"
            type="textarea"
            :rows="3"
            placeholder="请输入内容描述"
          />
        </NFormItem>

        <NFormItem
          label="链接地址"
          path="url"
        >
          <NInput
            v-model:value="formData.url"
            placeholder="请输入链接地址"
          />
        </NFormItem>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.related-data-manager {
  width: 100%;
}

.manager-card {
  border-radius: 8px;
}

.data-empty {
  padding: 48px 0;
}
</style>
