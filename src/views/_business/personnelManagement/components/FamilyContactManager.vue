<script setup lang="ts">
/**
 * 家庭联系人管理组件
 * FlowEngine - 个人档案模块
 * 功能：家庭联系人 CRUD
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
import type { UserContactPerson } from '@/types/api/personnel';

defineOptions({ name: 'FamilyContactManager' });

const props = defineProps<{
  userId: string;
  data: UserContactPerson[];
  editable?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:data', value: UserContactPerson[]): void;
  (e: 'save'): void;
}>();

const message = useMessage();

// 性别选项
const sexOptions = [
  { label: '未知', value: '0' },
  { label: '男', value: '1' },
  { label: '女', value: '2' }
];

// 本地数据
const localData = ref<UserContactPerson[]>([]);

// 复制外部数据到本地
watch(() => props.data, (val) => {
  localData.value = val ? [...val] : [];
}, { immediate: true, deep: true });

// 编辑状态
const editIndex = ref<number | null>(null);

// 添加新联系人
function handleAdd() {
  const newItem: UserContactPerson = {
    id: '',
    userId: props.userId,
    name: '',
    sex: '0',
    age: '',
    relation: '',
    phone: '',
    address: ''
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

// 格式化性别
function formatSex(sex: string | undefined): string {
  if (!sex) return '未知';
  const opt = sexOptions.find(o => o.value === sex);
  return opt?.label || '未知';
}

// 取消
function handleCancel() {
  editIndex.value = null;
}
</script>

<template>
  <div class="family-contact-manager">
    <div class="section-header">
      <span class="section-title">家庭联系人</span>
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
          <th>姓名</th>
          <th style="width: 80px">性别</th>
          <th style="width: 80px">年龄</th>
          <th>关系</th>
          <th>手机</th>
          <th>通讯地址</th>
          <th v-if="editable" style="width: 100px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in localData" :key="index">
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.name"
              placeholder="姓名"
              size="small"
            />
            <span v-else>{{ item.name || '-' }}</span>
          </td>
          <td>
            <NSelect
              v-if="editIndex === index"
              v-model:value="item.sex"
              :options="sexOptions"
              placeholder="性别"
              size="small"
              style="width: 80px"
            />
            <span v-else>{{ formatSex(item.sex) }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.age"
              placeholder="年龄"
              size="small"
              style="width: 80px"
            />
            <span v-else>{{ item.age || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.relation"
              placeholder="关系"
              size="small"
            />
            <span v-else>{{ item.relation || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.phone"
              placeholder="手机号"
              size="small"
            />
            <span v-else>{{ item.phone || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.address"
              placeholder="通讯地址"
              size="small"
            />
            <span v-else>{{ item.address || '-' }}</span>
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
            暂无家庭联系人
          </td>
        </tr>
      </tbody>
    </NTable>
  </div>
</template>

<style scoped>
.family-contact-manager {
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
