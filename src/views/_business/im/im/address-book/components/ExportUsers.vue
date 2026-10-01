<script setup lang="ts">
/**
 * FlowEngine IM 导出用户组件
 * 导出用户列表功能
 * @author chenweihua
 */
import { ref } from 'vue';
import { watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, NSpace, NSpin, NTreeSelect, useMessage } from 'naive-ui';
import type { TreeSelectOption } from 'naive-ui';
import { fetchDeptTree, fetchExportUsers } from '../api';

// 监听显示状态

interface Props {
  show: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);
const exporting = ref(false);

// 导出参数
const exportParams = ref({
  name: '',
  officeId: null as string | null
});

// 部门选项
const deptOptions = ref<TreeSelectOption[]>([]);

// 加载部门选项
async function loadDeptOptions() {
  loading.value = true;
  try {
    const res = await fetchDeptTree({ parentId: '' });
    deptOptions.value = convertDeptToOptions(res.data?.children || []);
  } catch (error) {
    message.error('加载部门列表失败');
  } finally {
    loading.value = false;
  }
}

// 转换部门数据
function convertDeptToOptions(depts: any[]): TreeSelectOption[] {
  return depts.map(d => ({
    label: d.name,
    value: d.id,
    children: d.children ? convertDeptToOptions(d.children) : undefined
  }));
}

// 执行导出
async function handleExport() {
  exporting.value = true;
  try {
    const params: Record<string, any> = {};
    if (exportParams.value.name) {
      params.name = exportParams.value.name;
    }
    if (exportParams.value.officeId) {
      params.officeId = exportParams.value.officeId;
    }

    // request 统一返回 { data, error }，二进制体挂在 data 上
    const { data: blob, error } = await fetchExportUsers(params);
    if (error || !blob) throw new Error('导出失败');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `用户信息表_${new Date().getTime()}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
    message.success('导出成功');
    handleClose();
  } catch (error) {
    message.error('导出失败');
  } finally {
    exporting.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:show', false);
  exportParams.value = {
    name: '',
    officeId: null
  };
}
watch(
  () => props.show,
  val => {
    if (val) {
      loadDeptOptions();
    }
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="导出用户"
    style="width: 480px"
    :mask-closable="false"
    @update:show="val => emit('update:show', val)"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NForm :model="exportParams" label-placement="left" label-width="80">
        <NFormItem label="用户名称">
          <NInput v-model:value="exportParams.name" placeholder="请输入用户名称（可选）" clearable />
        </NFormItem>

        <NFormItem label="部门">
          <NTreeSelect
            v-model:value="exportParams.officeId"
            :options="deptOptions"
            placeholder="请选择部门（可选）"
            clearable
            virtual-scroll
          />
        </NFormItem>

        <div class="export-tip">
          <p>导出说明：</p>
          <ul>
            <li>不选择任何条件时，将导出全部用户</li>
            <li>可以只输入用户名称或只选择部门进行筛选导出</li>
            <li>导出格式为 Excel (.xlsx)</li>
          </ul>
        </div>
      </NForm>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="exporting" @click="handleExport">
          <i class="i-carbon-download mr-1" />
          导出
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.export-tip {
  margin-top: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.export-tip p {
  margin-bottom: 8px;
  font-weight: 600;
  color: var(--text-1);
}

.export-tip ul {
  margin: 0;
  padding-left: 20px;
}

.export-tip li {
  margin-bottom: 4px;
}
</style>
