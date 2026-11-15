<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDatePicker,
  NIcon,
  NInput,
  NList,
  NListItem,
  NSelect,
  NSpace,
  NTable,
  NTag,
  useMessage
} from 'naive-ui';

const router = useRouter();
const route = useRoute();
const message = useMessage();

const currentForm = reactive({
  id: '',
  name: '客户信息登记表',
  icon: '📋',
  category: '信息登记',
  description: '用于收集客户的基本信息，包括联系方式、公司信息等',
  fieldCount: 15,
  usageCount: 2341
});

const formFields = ref([
  { id: 'f1', label: '客户姓名', type: 'input', placeholder: '请输入客户姓名', required: true },
  { id: 'f2', label: '联系电话', type: 'input', placeholder: '请输入手机号码', required: true },
  { id: 'f3', label: '电子邮箱', type: 'input', placeholder: '请输入邮箱地址', required: false },
  { id: 'f4', label: '公司名称', type: 'input', placeholder: '请输入公司名称', required: true },
  { id: 'f5', label: '所属行业', type: 'select', placeholder: '请选择行业', required: true },
  { id: 'f6', label: '客户来源', type: 'select', placeholder: '请选择来源', required: false },
  { id: 'f7', label: '合作意向', type: 'textarea', placeholder: '请描述合作意向', required: false },
  { id: 'f8', label: '预约日期', type: 'date', placeholder: '请选择日期', required: false }
]);

const columns = [
  { title: '字段名称', key: 'label' },
  { title: '字段类型', key: 'type', slot: 'type' },
  { title: '是否必填', key: 'required', slot: 'required' },
  { title: '说明', key: 'placeholder' }
];

const getFieldTypeText = (type: string) => {
  const types: Record<string, string> = {
    input: '文本输入',
    select: '下拉选择',
    date: '日期选择',
    textarea: '多行文本'
  };
  return types[type] || type;
};

const goBack = () => {
  router.back();
};

const handleUse = () => {
  message.success(`正在使用表单「${currentForm.name}」...`);
};

const handleFavorite = () => {
  message.info('已添加到收藏');
};

onMounted(() => {
  const formId = route.query.id as string;
  if (formId) {
    currentForm.id = formId;
  }
});
</script>

<template>
  <div class="form-detail-container">
    <!-- 返回按钮 -->
    <NButton quaternary class="back-btn" @click="goBack">
      <template #icon>
        <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
      </template>
      返回
    </NButton>

    <!-- 表单信息 -->
    <NCard class="info-card" :bordered="false">
      <div class="form-header">
        <div class="form-icon-large">{{ currentForm.icon }}</div>
        <div class="form-info">
          <h2 class="form-name">{{ currentForm.name }}</h2>
          <div class="form-tags">
            <NTag type="info" size="small">{{ currentForm.category }}</NTag>
            <NTag type="success" size="small">已发布</NTag>
          </div>
          <div class="form-stats">
            <span class="stat-item">
              <NIcon aria-hidden="true"><ListIcon /></NIcon>
              {{ currentForm.fieldCount }} 字段
            </span>
            <span class="stat-item">
              <NIcon aria-hidden="true"><PeopleIcon /></NIcon>
              {{ currentForm.usageCount }} 次使用
            </span>
          </div>
        </div>
        <div class="form-actions">
          <NButton type="primary" size="large" @click="handleUse">
            <template #icon>
              <NIcon aria-hidden="true"><PlayIcon /></NIcon>
            </template>
            立即使用
          </NButton>
          <NButton size="large" @click="handleFavorite">
            <template #icon>
              <NIcon aria-hidden="true"><HeartIcon /></NIcon>
            </template>
            收藏
          </NButton>
        </div>
      </div>
    </NCard>

    <div class="content-layout">
      <!-- 表单预览 -->
      <NCard class="preview-card" :bordered="false">
        <template #header>表单预览</template>
        <div class="form-preview">
          <div class="preview-header">
            <h3>{{ currentForm.name }}</h3>
            <p class="preview-desc">{{ currentForm.description }}</p>
          </div>
          <div class="preview-fields">
            <div v-for="field in formFields" :key="field.id" class="field-item">
              <div class="field-label">
                {{ field.label }}
                <span v-if="field.required" class="required">*</span>
              </div>
              <div class="field-control">
                <template v-if="field.type === 'input'">
                  <NInput :placeholder="field.placeholder" disabled />
                </template>
                <template v-else-if="field.type === 'select'">
                  <NSelect :placeholder="field.placeholder" disabled />
                </template>
                <template v-else-if="field.type === 'date'">
                  <NDatePicker disabled style="width: 100%" />
                </template>
                <template v-else-if="field.type === 'textarea'">
                  <NInput type="textarea" :rows="2" disabled />
                </template>
              </div>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 字段说明 -->
      <NCard class="fields-card" :bordered="false">
        <template #header>字段说明</template>
        <NTable :columns="columns" :data="formFields" :bordered="false" size="small">
          <template #required="{ row }">
            <NTag :type="row.required ? 'error' : 'default'" size="small">
              {{ row.required ? '必填' : '选填' }}
            </NTag>
          </template>
          <template #type="{ row }">
            <NTag size="small">{{ getFieldTypeText(row.type) }}</NTag>
          </template>
        </NTable>
      </NCard>
    </div>

    <!-- 使用说明 -->
    <NCard class="guide-card" :bordered="false">
      <template #header>使用说明</template>
      <NList hoverable>
        <NListItem>
          <NSpace>
            <NTag circle>1</NTag>
            <span>选择需要的表单模板，点击「立即使用」</span>
          </NSpace>
        </NListItem>
        <NListItem>
          <NSpace>
            <NTag circle>2</NTag>
            <span>填写表单内容，必填项请完整填写</span>
          </NSpace>
        </NListItem>
        <NListItem>
          <NSpace>
            <NTag circle>3</NTag>
            <span>提交表单后，系统将自动处理数据</span>
          </NSpace>
        </NListItem>
        <NListItem>
          <NSpace>
            <NTag circle>4</NTag>
            <span>可在「我的表单」中查看提交记录</span>
          </NSpace>
        </NListItem>
      </NList>
    </NCard>
  </div>
</template>

<style scoped>
.form-detail-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.back-btn {
  margin-bottom: 16px;
}

.info-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.form-header {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.form-icon-large {
  font-size: 72px;
}

.form-info {
  flex: 1;
}

.form-name {
  margin: 0 0 12px;
  font-size: 24px;
  color: var(--text-1);
}

.form-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.form-stats {
  display: flex;
  gap: 24px;
  color: var(--text-2);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.form-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.content-layout {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.preview-card {
  flex: 1;
  border-radius: 12px;
}

.form-preview {
  background: var(--fill-2);
  border-radius: 12px;
  padding: 24px;
}

.preview-header {
  text-align: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.preview-header h3 {
  margin: 0 0 8px;
  color: var(--text-1);
}

.preview-desc {
  margin: 0;
  color: var(--text-2);
  font-size: 14px;
}

.preview-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.required {
  color: #d03050;
}

.field-control {
  width: 100%;
}

.fields-card {
  width: 400px;
  border-radius: 12px;
}

.guide-card {
  border-radius: 12px;
}
</style>
