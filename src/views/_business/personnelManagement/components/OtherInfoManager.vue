<script setup lang="ts">
/**
 * 其他信息管理组件
 * FlowEngine - 个人档案模块
 * 功能：银行卡、社保卡等其他信息管理
 */
import { ref, watch } from 'vue';
import {
  NButton,
  NIcon,
  NInput,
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
import type { UserOtherInfo } from '@/types/api/personnel';

defineOptions({ name: 'OtherInfoManager' });

const props = defineProps<{
  userId: string;
  data: UserOtherInfo[];
  editable?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:data', value: UserOtherInfo[]): void;
  (e: 'save'): void;
}>();

const message = useMessage();

// 本地数据
const localData = ref<UserOtherInfo[]>([]);

// 复制外部数据到本地
watch(() => props.data, (val) => {
  localData.value = val ? [...val] : [];
}, { immediate: true, deep: true });

// 编辑状态
const editIndex = ref<number | null>(null);

// 添加新记录
function handleAdd() {
  const newItem: UserOtherInfo = {
    id: '',
    userId: props.userId,
    address: '',
    certificat: '',
    otherCertificates: '',
    bankCard: '',
    socialCard: '',
    other: ''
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

// 取消
function handleCancel() {
  editIndex.value = null;
}

// 格式化银行卡号
function formatBankCard(value: string): string {
  if (!value) return '-';
  // 每4位用空格分隔
  return value.replace(/(\d{4})(?=\d)/g, '$1 ');
}

// 隐藏银行卡号中间数字
function maskBankCard(value: string): string {
  if (!value || value.length < 8) return value || '-';
  return value.slice(0, 4) + ' **** **** ' + value.slice(-4);
}
</script>

<template>
  <div class="other-info-manager">
    <div class="section-header">
      <span class="section-title">其他信息</span>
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
          <th>送达学历证书地址</th>
          <th>学历证书</th>
          <th>其他证书</th>
          <th>银行卡</th>
          <th>社保卡</th>
          <th>其他</th>
          <th v-if="editable" style="width: 100px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in localData" :key="index">
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.address"
              placeholder="送达学历证书地址"
              size="small"
            />
            <span v-else>{{ item.address || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.certificat"
              placeholder="学历证书"
              size="small"
            />
            <span v-else>{{ item.certificat || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.otherCertificates"
              placeholder="其他证书"
              size="small"
            />
            <span v-else>{{ item.otherCertificates || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.bankCard"
              placeholder="银行卡"
              size="small"
            />
            <span v-else>{{ maskBankCard(item.bankCard || '') }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.socialCard"
              placeholder="社保卡"
              size="small"
            />
            <span v-else>{{ item.socialCard || '-' }}</span>
          </td>
          <td>
            <NInput
              v-if="editIndex === index"
              v-model:value="item.other"
              placeholder="其他"
              size="small"
            />
            <span v-else>{{ item.other || '-' }}</span>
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
            暂无其他信息
          </td>
        </tr>
      </tbody>
    </NTable>
  </div>
</template>

<style scoped>
.other-info-manager {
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
