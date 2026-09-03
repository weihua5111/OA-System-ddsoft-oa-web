<script setup lang="ts">
/**
 * 工作经历管理组件
 * FlowEngine - 个人档案模块
 * 功能：工作经历 CRUD
 */
import { ref, watch } from 'vue';
import {
  NButton,
  NIcon,
  NInput,
  NSelect,
  NSpace,
  NTable,
  useMessage
} from 'naive-ui';
import {
  CreateOutline,
  AddOutline,
  CloseOutline,
  CheckmarkOutline
} from '@vicons/ionicons5';;;
import type { UserJobInfo } from '@/types/api/personnel';

defineOptions({ name: 'WorkExperienceManager' });

const props = defineProps<{
  userId: string;
  data: UserJobInfo[];
  editable?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:data', value: UserJobInfo[]): void;
  (e: 'save'): void;
}>();

const message = useMessage();

// 本地数据
const localData = ref<UserJobInfo[]>([]);

// 复制外部数据到本地
watch(() => props.data, (val) => {
  localData.value = val ? [...val] : [];
}, { immediate: true, deep: true });

// 编辑状态
const editIndex = ref<number | null>(null);

// 添加新工作经历
function handleAdd() {
  const newItem: UserJobInfo = {
    id: '',
    userId: props.userId,
    stratDate: '',
    endDate: '',
    unitName: '',
    companyName: '',
    post: '',
    postName: '',
    certificate: '',
    remarks: '',
    dataFileList: []
  };
  localData.value.push(newItem);
  editIndex.value = localData.value.length - 1;
}

// 编辑
function handleEdit(index: number) {
  editIndex.value = index;
}

// 保存
function handleSave() {
  emit('update:data', localData.value);
  emit('save');
  editIndex.value = null;
  message.success('保存成功');
}

// 删除
function handleDelete(index: number) {
  localData.value.splice(index, 1);
  emit('update:data', localData.value);
  message.success('删除成功');
}

// 日期处理
function handleStartDateChange(timestamp: number | null, index: number) {
  if (timestamp) {
    localData.value[index].stratDate = formatDate(timestamp);
  } else {
    localData.value[index].stratDate = '';
  }
}

function handleEndDateChange(timestamp: number | null, index: number) {
  if (timestamp) {
    localData.value[index].endDate = formatDate(timestamp);
  } else {
    localData.value[index].endDate = '';
  }
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDate(dateStr: string): number | null {
  if (!dateStr) return null;
  return new Date(dateStr).getTime();
}

// 取消
function handleCancel() {
  editIndex.value = null;
}
</script>

<template>
  <div class="work-experience-manager">
    <div class="section-header">
      <span class="section-title">工作信息</span>
      <div class="section-actions">
        <NButton
          v-if="editable && editIndex === null"
          size="small"
          type="primary"
          @click="handleAdd"
        >
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          新建
        </NButton>
        <NButton
          v-if="editable && editIndex !== null"
          size="small"
          type="success"
          @click="handleSave"
        >
          <template #icon>
            <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
          </template>
          保存
        </NButton>
        <NButton
          v-if="editable && editIndex !== null"
          size="small"
          @click="handleCancel"
        >
          取消
        </NButton>
      </div>
    </div>

    <NTable :bordered="false" :single-line="false" size="small" class="data-table">
      <thead>
        <tr>
          <th style="width: 120px">入职时间</th>
          <th>单位名称</th>
          <th style="width: 100px">岗位</th>
          <th style="width: 120px">离职时间</th>
          <th>离职证明</th>
          <th>备注</th>
          <th v-if="editable" style="width: 100px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in localData" :key="index">
          <td>
            <NDatePicker
              v-if="editIndex === index"
              :value="parseDate(item.stratDate || '')"
              type="date"
              format="yyyy-MM-dd"
              clearable
              style="width: 100%"
              @update:value="(ts) => handleStartDateChange(ts, index)"
            />
            <span v-else>{{ item.stratDate || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.unitName"
              placeholder="单位名称"
              size="small"
            />
            <span v-else>{{ item.unitName || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.post"
              placeholder="岗位"
              size="small"
            />
            <span v-else>{{ item.post || '-' }}</span>
          </td>
          <td>
            <NDatePicker
              v-if="editIndex === index"
              :value="parseDate(item.endDate || '')"
              type="date"
              format="yyyy-MM-dd"
              clearable
              style="width: 100%"
              @update:value="(ts) => handleEndDateChange(ts, index)"
            />
            <span v-else>{{ item.endDate || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.certificate"
              placeholder="离职证明"
              size="small"
            />
            <span v-else>{{ item.certificate || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.remarks"
              placeholder="备注"
              size="small"
            />
            <span v-else>{{ item.remarks || '-' }}</span>
          </td>
          <td v-if="editable">
            <NSpace v-if="editIndex === index">
              <NButton text type="primary" size="tiny" @click="handleSave">
                <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
              </NButton>
            </NSpace>
            <NSpace v-else>
              <NButton text type="primary" size="tiny" @click="handleEdit(index)">
                <NIcon aria-hidden="true"><CreateOutline /></NIcon>
              </NButton>
              <NButton text type="error" size="tiny" @click="handleDelete(index)">
                <NIcon aria-hidden="true"><CloseOutline /></NIcon>
              </NButton>
            </NSpace>
          </td>
        </tr>
        <tr v-if="localData.length === 0">
          <td :colspan="editable ? 7 : 6" class="empty-cell">
            暂无工作经历
          </td>
        </tr>
      </tbody>
    </NTable>
  </div>
</template>

<style scoped>
.work-experience-manager {
  padding: 16px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.section-actions {
  display: flex;
  gap: 8px;
}

.data-table {
  margin-top: 8px;
}

.data-table td {
  vertical-align: middle;
}

.empty-cell {
  text-align: center;
  color: #999;
  padding: 24px 0 !important;
}
</style>
