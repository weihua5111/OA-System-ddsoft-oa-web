<script setup lang="ts">
/**
 * 议程表单组件
 */
import { ref } from 'vue';
import {
  NButton,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSpace,
  NGrid,
  NGi,
  NIcon,
  NDataTable
} from 'naive-ui';
;
import type { MeetingAgenda } from '../../types';

const props = defineProps<{
  modelValue: MeetingAgenda[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: MeetingAgenda[]): void;
}>();

/** 议程列表 */
const agendaList = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
});

/** 议程表单 */
const agendaForm = ref<Partial<MeetingAgenda>>({
  title: '',
  content: '',
  reportDept: {},
  reportUser: {}
});

/** 是否显示议程表单 */
const showAgendaForm = ref(false);

/** 议程表单验证失败 */
const agendaFailed = ref(false);

/** 表格列 */
const columns = [
  { title: '序号', key: 'sort', width: 60 },
  { title: '议题名称', key: 'title', width: 150 },
  { title: '汇报部门', key: 'reportDept', width: 120 },
  { title: '汇报人', key: 'reportUser', width: 100 },
  { title: '操作', key: 'action', width: 120 }
];

import { computed } from 'vue';

/** 新增议程 */
function addAgenda() {
  agendaForm.value = {
    sort: agendaList.value.length + 1,
    title: '',
    content: '',
    reportDept: {},
    reportUser: {}
  };
  showAgendaForm.value = true;
  agendaFailed.value = false;
}

/** 编辑议程 */
function editAgenda(index: number) {
  agendaForm.value = { ...agendaList.value[index] };
  showAgendaForm.value = true;
  agendaFailed.value = false;
}

/** 删除议程 */
function deleteAgenda(index: number) {
  agendaList.value = agendaList.value.filter((_, i) => i !== index);
  // 重新排序
  agendaList.value.forEach((a, i) => {
    a.sort = i + 1;
  });
}

/** 确认议程 */
function confirmAgenda() {
  if (!agendaForm.value.title || !agendaForm.value.content) {
    agendaFailed.value = true;
    return;
  }
  agendaFailed.value = false;

  const index = agendaList.value.findIndex(a => a.sort === agendaForm.value.sort);
  if (index >= 0) {
    agendaList.value[index] = { ...agendaForm.value } as MeetingAgenda;
  } else {
    agendaList.value = [...agendaList.value, { ...agendaForm.value } as MeetingAgenda];
  }

  showAgendaForm.value = false;
}

/** 取消议程 */
function cancelAgenda() {
  showAgendaForm.value = false;
}

/** 渲染部门名称 */
function renderDept(dept?: { name?: string; title?: string }) {
  return dept?.name || dept?.title || '-';
}

/** 渲染人员名称 */
function renderUser(user?: { name?: string }) {
  return user?.name || '-';
}
</script>

<template>
  <div class="agenda-form">
    <div class="agenda-header">
      <span>会议议程</span>
      <NButton type="primary" text @click="addAgenda">
        <template #icon>
          <NIcon :component="PlusOutline" aria-hidden="true" />
        </template>
        新建议题
      </NButton>
    </div>

    <!-- 议程列表 -->
    <NDataTable
      :columns="columns"
      :data="agendaList"
      :pagination="false"
      size="small"
    >
      <template #reportDept="{ row }">
        {{ renderDept(row.reportDept) }}
      </template>
      <template #reportUser="{ row }">
        {{ renderUser(row.reportUser) }}
      </template>
      <template #action="{ index }">
        <NSpace>
          <NButton size="small" text type="primary" @click="editAgenda(index)">编辑</NButton>
          <NButton size="small" text type="error" @click="deleteAgenda(index)">删除</NButton>
        </NSpace>
      </template>
    </NDataTable>

    <!-- 议程表单弹窗 -->
    <NCard
      v-if="showAgendaForm"
      title="会议议题"
      size="small"
      style="margin-top: 16px;"
    >
      <NForm label-placement="left" label-width="80">
        <NFormItem label="标题" required>
          <NInput
            v-model:value="agendaForm.title"
            placeholder="会议议程标题"
            :status="agendaFailed && !agendaForm.title ? 'error' : undefined"
          />
        </NFormItem>

        <NFormItem label="内容" required>
          <NInput
            v-model:value="agendaForm.content"
            type="textarea"
            placeholder="会议议程内容"
            :autosize="{ minRows: 2, maxRows: 4 }"
            :status="agendaFailed && !agendaForm.content ? 'error' : undefined"
          />
        </NFormItem>

        <NFormItem label="汇报部门">
          <NInput
            :value="renderDept(agendaForm.reportDept)"
            placeholder="选择汇报部门"
            readonly
          />
        </NFormItem>

        <NFormItem label="汇报人">
          <NInput
            :value="renderUser(agendaForm.reportUser)"
            placeholder="选择汇报人"
            readonly
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelAgenda">取消</NButton>
          <NButton type="primary" @click="confirmAgenda">确定</NButton>
        </NSpace>
      </template>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.agenda-form {
  margin-top: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;

  .agenda-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
    font-weight: 600;
  }
}
</style>
