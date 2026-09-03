<script setup lang="ts">
/**
 * 基础信息管理组件
 * FlowEngine - 个人档案模块
 * 功能：用户基本信息展示和编辑
 */
import { ref, reactive, computed, watch } from 'vue';
import {
  NButton,
  NIcon,
  NInput,
  NSelect,
  NDatePicker,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  CreateOutline,
  CheckmarkOutline
} from '@vicons/ionicons5';;;
import type { UserInfoForm } from '@/types/api/personnel';

defineOptions({ name: 'BasicInfoManager' });

const props = defineProps<{
  userId: string;
  data: UserInfoForm;
  editable?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:data', value: UserInfoForm): void;
  (e: 'save'): void;
}>();

const message = useMessage();

// 本地数据
const localData = ref<UserInfoForm>({});

// 复制外部数据到本地
watch(() => props.data, (val) => {
  localData.value = { ...val };
}, { immediate: true, deep: true });

// 编辑状态
const isEditing = ref(false);

// 性别选项
const sexOptions = [
  { label: '未知', value: '0' },
  { label: '男', value: '1' },
  { label: '女', value: '2' }
];

// 婚姻状态选项
const maritalOptions = [
  { label: '未婚', value: '0' },
  { label: '已婚', value: '1' },
  { label: '离异', value: '2' },
  { label: '丧偶', value: '3' }
];

// 学历选项
const eduOptions = [
  { label: '博士', value: '10' },
  { label: '硕士', value: '11' },
  { label: '本科', value: '12' },
  { label: '专科', value: '13' },
  { label: '高中', value: '14' },
  { label: '中专', value: '15' },
  { label: '初中', value: '16' },
  { label: '小学', value: '17' }
];

// 生日时间戳
const birthdayTimestamp = ref<number | null>(null);

// 监听props.birthday变化
watch(() => props.data.birthday, (val) => {
  if (val) {
    birthdayTimestamp.value = new Date(val).getTime();
  } else {
    birthdayTimestamp.value = null;
  }
}, { immediate: true });

// 进入编辑模式
function handleEdit() {
  localData.value = { ...props.data };
  if (props.data.birthday) {
    birthdayTimestamp.value = new Date(props.data.birthday).getTime();
  }
  isEditing.value = true;
}

// 保存
function handleSave() {
  emit('update:data', localData.value);
  emit('save');
  isEditing.value = false;
  message.success('保存成功');
}

// 取消
function handleCancel() {
  isEditing.value = false;
}

// 生日变化
function handleBirthdayChange(timestamp: number | null) {
  if (timestamp) {
    localData.value.birthday = formatDate(timestamp);
  } else {
    localData.value.birthday = '';
  }
}

// 格式化日期
function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 格式化学历显示
function formatDegree(value: string | undefined): string {
  if (!value) return '-';
  const opt = eduOptions.find(o => o.value === value);
  return opt?.label || value;
}

// 格式化婚姻状态显示
function formatMarital(value: string | undefined): string {
  if (!value) return '-';
  const opt = maritalOptions.find(o => o.value === value);
  return opt?.label || value;
}

// 格式化性别显示
function formatSex(value: string | undefined): string {
  if (!value) return '-';
  const opt = sexOptions.find(o => o.value === value);
  return opt?.label || value;
}
</script>

<template>
  <div class="basic-info-manager">
    <div class="section-header">
      <span class="section-title">基本信息</span>
      <div class="section-actions">
        <NButton
          v-if="editable && !isEditing"
          size="small"
          type="primary"
          @click="handleEdit"
        >
          <template #icon>
            <NIcon aria-hidden="true"><CreateOutline /></NIcon>
          </template>
          编辑
        </NButton>
        <NButton
          v-if="isEditing"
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
          v-if="isEditing"
          size="small"
          @click="handleCancel"
        >
          取消
        </NButton>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-item">
        <span class="info-label">姓名</span>
        <span class="info-value">{{ data.name || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">性别</span>
        <template v-if="isEditing">
          <NSelect
            v-model:value="localData.sex"
            :options="sexOptions"
            placeholder="选择性别"
            size="small"
            style="width: 100%"
          />
        </template>
        <span v-else class="info-value">{{ formatSex(data.sex) }}</span>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">出生年月</span>
        <template v-if="isEditing">
          <NDatePicker
            v-model:value="birthdayTimestamp"
            type="date"
            format="yyyy-MM-dd"
            clearable
            size="small"
            style="width: 100%"
            @update:value="handleBirthdayChange"
          />
        </template>
        <span v-else class="info-value">{{ data.birthday || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">籍贯</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.nativePlace"
            placeholder="请输入籍贯"
            size="small"
          />
        </template>
        <span v-else class="info-value">{{ data.nativePlace || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">工号</span>
        <span class="info-value">{{ data.no || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">专业</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.profession"
            placeholder="请输入专业"
            size="small"
          />
        </template>
        <span v-else class="info-value">{{ data.profession || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">学历</span>
        <template v-if="isEditing">
          <NSelect
            v-model:value="localData.degree"
            :options="eduOptions"
            placeholder="选择学历"
            size="small"
            style="width: 100%"
          />
        </template>
        <span v-else class="info-value">{{ formatDegree(data.degree) }}</span>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">婚姻状态</span>
        <template v-if="isEditing">
          <NSelect
            v-model:value="localData.maritalStatus"
            :options="maritalOptions"
            placeholder="选择婚姻状态"
            size="small"
            style="width: 100%"
          />
        </template>
        <span v-else class="info-value">{{ formatMarital(data.maritalStatus) }}</span>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">手机</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.mobile"
            placeholder="请输入手机号"
            size="small"
          />
        </template>
        <span v-else class="info-value">{{ data.mobile || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">身份证</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.cardId"
            placeholder="请输入身份证号"
            size="small"
          />
        </template>
        <NTooltip v-else>
          <template #trigger>{{ data.cardId || '-' }}</template>
          {{ data.cardId }}
        </NTooltip>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">邮箱</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.email"
            placeholder="请输入邮箱"
            size="small"
          />
        </template>
        <NTooltip v-else>
          <template #trigger>{{ data.email || '-' }}</template>
          {{ data.email }}
        </NTooltip>
      </div>
      <div class="info-item">
        <span class="info-label editable-label">微信</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.wechatId"
            placeholder="请输入微信"
            size="small"
          />
        </template>
        <span v-else class="info-value">{{ data.wechatId || '-' }}</span>
      </div>
      <div class="info-item full-width">
        <span class="info-label editable-label">现住址</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.currentAddress"
            placeholder="请输入现住址"
            size="small"
          />
        </template>
        <NTooltip v-else>
          <template #trigger>{{ data.currentAddress || '-' }}</template>
          {{ data.currentAddress }}
        </NTooltip>
      </div>
      <div class="info-item full-width">
        <span class="info-label editable-label">家庭住址</span>
        <template v-if="isEditing">
          <NInput
            v-model:value="localData.homeAddress"
            placeholder="请输入家庭住址"
            size="small"
          />
        </template>
        <NTooltip v-else>
          <template #trigger>{{ data.homeAddress || '-' }}</template>
          {{ data.homeAddress }}
        </NTooltip>
      </div>
    </div>
  </div>
</template>

<style scoped>
.basic-info-manager {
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

.info-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-item.full-width {
  grid-column: span 2;
}

.info-label {
  font-size: 13px;
  color: #909399;
}

.info-label.editable-label {
  color: #67c23a;
}

.info-value {
  font-size: 14px;
  color: #303133;
  line-height: 32px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 768px) {
  .info-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .info-item.full-width {
    grid-column: span 2;
  }
}
</style>
