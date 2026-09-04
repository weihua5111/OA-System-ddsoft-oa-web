<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="isEdit ? '编辑表单分类' : '新建表单分类'"
    style="width: 600px"
    :bordered="false"
  >
    <n-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <!-- 上级分类 -->
      <n-form-item label="上级分类" path="parentId">
        <n-tree-select
          v-model:value="form.parentId"
          :options="treeData"
          placeholder="选择上级分类"
          clearable
          show-path
          :render-label="renderTreeLabel"
          virtual-scroll
        />
      </n-form-item>

      <!-- 分类名称 -->
      <n-form-item label="分类名称" path="name">
        <n-input
          v-model:value="form.name"
          placeholder="请输入分类名称"
          @keyup.enter="handleSubmit"
        />
      </n-form-item>

      <!-- 排序号 -->
      <n-form-item label="排序号" path="sortNo">
        <n-input-number
          v-model:value="form.sortNo"
          placeholder="请输入排序号"
          :min="1"
          :max="99999"
          :precision="0"
          style="width: 100%"
        />
        <template #feedback>
          <span style="color: #999; font-size: 12px;">排序号只能输入整数，用于分类排序</span>
        </template>
      </n-form-item>
    </n-form>

    <template #footer>
      <n-space justify="end">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" @click="handleSubmit" :loading="submitLoading">保存</n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
/**
 * 新建/编辑表单分类弹窗 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：新建/编辑表单分类信息
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { ref, reactive, computed, watch } from 'vue';
import { NModal, NForm, NFormItem, NInput, NInputNumber, NTreeSelect, NButton, NSpace, NIcon, useMessage } from 'naive-ui';
import type { FormItemRule, TreeOption } from 'naive-ui';


;;;
import { h } from 'vue';
import { saveFormGroup, getTreeData } from '@/service/api/formDesign/formGroup';
import type { FormGroupVo, FormGroupTreeNode } from '@/service/api/formDesign/formGroup';

defineOptions({ name: 'CreateGroupModal' });

// 消息
const message = useMessage();

// Props
interface Props {
  visible: boolean;
  groupData?: FormGroupVo | null;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  groupData: null
});

// Emits
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

// 弹窗显示状态
const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
});

// 是否编辑模式
const isEdit = computed(() => !!props.groupData?.id);

// 表单引用
const formRef = ref<any>(null);

// 提交状态
const submitLoading = ref(false);

// 树形数据
const treeData = ref<TreeOption[]>([]);

// 表单数据
const form = reactive<FormGroupVo>({
  id: undefined,
  name: '',
  parentId: undefined,
  sortNo: 1
});

// 表单验证规则
const rules: Record<string, FormItemRule[]> = {
  name: [
    { required: true, message: '请输入分类名称', trigger: ['blur', 'input'] }
  ],
  sortNo: [
    { required: true, type: 'number', message: '请输入排序号', trigger: ['blur', 'change'] },
    { type: 'number', min: 1, max: 99999, message: '排序号只能是1-99999之间的整数', trigger: ['blur', 'change'] }
  ]
};

// 自定义树节点渲染
function renderTreeLabel({ option }: { option: TreeOption }) {
  return h('span', {}, option.label as string);
}

// 加载树形数据
async function loadTreeData() {
  try {
    const res = await getTreeData();
    if (res.code === 200) {
      treeData.value = convertToTreeOptions(res.data || []);
    } else {
      message.error(res.message || '加载分类树失败');
    }
  } catch (error) {
    message.error('加载分类树失败');
    console.error('加载分类树失败:', error);
  }
}

// 转换树形数据为Naive UI格式
function convertToTreeOptions(data: FormGroupTreeNode[]): TreeOption[] {
  return data.map(item => ({
    key: String(item.id),
    label: item.groupName || item.name || '',
    children: item.children && item.children.length > 0
      ? convertToTreeOptions(item.children)
      : undefined
  }));
}

// 提交
async function handleSubmit() {
  try {
    await formRef.value?.validate();

    submitLoading.value = true;

    const submitData = {
      id: form.id,
      name: form.name,
      parentId: form.parentId,
      sortNo: form.sortNo
    };

    const res = await saveFormGroup(submitData);

    if (res.code === 200) {
      message.success(isEdit.value ? '编辑成功' : '新建成功');
      emit('success');
      handleClose();
    } else {
      message.error(res.message || '操作失败');
    }
  } catch (error) {
    console.error('表单验证或提交失败:', error);
  } finally {
    submitLoading.value = false;
  }
}

// 关闭
function handleClose() {
  visible.value = false;
  resetForm();
}

// 重置表单
function resetForm() {
  form.id = undefined;
  form.name = '';
  form.parentId = undefined;
  form.sortNo = 1;
}

// 监听编辑数据
watch(
  () => props.groupData,
  (newVal) => {
    if (newVal) {
      form.id = newVal.id;
      form.name = newVal.name || '';
      form.parentId = newVal.parentId;
      form.sortNo = newVal.sortNo || 1;
    } else {
      // 新增子分类模式
      form.id = undefined;
      form.name = '';
      form.parentId = newVal?.parentId;
      form.sortNo = 1;
    }
  },
  { immediate: true }
);

// 监听弹窗打开
watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      loadTreeData();
    }
  }
);
</script>

<style scoped>
/* 暂无特定样式 */
</style>
