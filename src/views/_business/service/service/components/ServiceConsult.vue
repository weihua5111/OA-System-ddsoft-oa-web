<script setup lang="ts">
/**
 * 服务咨询组件 - ServiceConsult.vue
 * @author chenweihua
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NEmpty, NIcon, NInput, NPagination, NSpace, NSpin, NText } from 'naive-ui';
import type { PaginationProps } from 'naive-ui';
import { fetchServiceConsults, submitServiceConsult } from '@/service/api/modules/service';
import { getLocale } from '@/utils/format';
import type { ServiceConsultDTO } from '../types';

const props = defineProps<Props>();

const emit = defineEmits<{
  consultSubmit: [];
}>();

defineOptions({
  name: 'ServiceConsult'
});

interface Props {
  serviceId?: string | number;
}

const loading = ref(false);
const submitting = ref(false);
const consultList = ref<ServiceConsultDTO[]>([]);
const total = ref(0);

// 咨询表单
const consultForm = ref({
  question: ''
});

const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onUpdatePage: (page: number) => {
    pagination.value.page = page;
    loadConsults();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.value.pageSize = pageSize;
    pagination.value.page = 1;
    loadConsults();
  }
});

async function loadConsults() {
  if (!props.serviceId) return;
  loading.value = true;
  try {
    const res = await fetchServiceConsults({
      serviceId: props.serviceId,
      pageNo: pagination.value.page,
      pageSize: pagination.value.pageSize
    });
    if (res.data) {
      consultList.value = res.data.rows || [];
      total.value = res.data.total || 0;
    }
  } catch (error) {
    console.error('Failed to load consults', error);
  } finally {
    loading.value = false;
  }
}

async function handleSubmitConsult() {
  if (!consultForm.value.question.trim()) {
    return;
  }
  submitting.value = true;
  try {
    await submitServiceConsult({
      serviceId: props.serviceId!,
      question: consultForm.value.question
    });
    consultForm.value.question = '';
    loadConsults();
    emit('consultSubmit');
  } catch (error) {
    console.error('Failed to submit consult', error);
  } finally {
    submitting.value = false;
  }
}

function formatDate(dateStr?: string) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

onMounted(() => {
  loadConsults();
});
</script>

<template>
  <div class="service-consult">
    <!-- 发起咨询 -->
    <NCard :bordered="false" class="consult-form-card">
      <template #header>
        <NText strong>我要咨询</NText>
      </template>
      <div class="consult-form">
        <NInput
          v-model:value="consultForm.question"
          type="textarea"
          placeholder="请输入您想咨询的问题..."
          :rows="3"
          :maxlength="500"
          show-count
        />
        <div class="form-footer">
          <NText depth="3" style="font-size: 12px">温馨提示：提交后，工作人员将在1-3个工作日内回复</NText>
          <NButton
            type="primary"
            :loading="submitting"
            :disabled="!consultForm.question.trim()"
            @click="handleSubmitConsult"
          >
            提交咨询
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 咨询列表 -->
    <div class="consult-list">
      <div class="list-header">
        <NText strong style="font-size: 16px">常见咨询 ({{ total }})</NText>
      </div>

      <NSpin :show="loading">
        <template v-if="consultList.length > 0">
          <div v-for="consult in consultList" :key="consult.id" class="consult-item">
            <div class="consult-main">
              <div class="consult-q">
                <div class="q-header">
                  <NAvatar :size="32" :src="consult.userAvatar" round />
                  <span class="q-user">{{ consult.userName || '游客' }}</span>
                  <span class="q-time">{{ formatDate(consult.createTime) }}</span>
                </div>
                <div class="q-content">
                  <NText>问：{{ consult.question }}</NText>
                </div>
              </div>

              <div v-if="consult.answer" class="consult-a">
                <div class="a-header">
                  <NAvatar :size="32" src="/static/images/logo.png" round />
                  <span class="a-label">官方回复</span>
                  <span class="a-time">{{ formatDate(consult.answerTime) }}</span>
                </div>
                <div class="a-content">
                  <NText depth="2">答：{{ consult.answer }}</NText>
                </div>
              </div>
              <div v-else class="consult-pending">
                <NText depth="3">等待回复...</NText>
              </div>
            </div>
          </div>
        </template>
        <NEmpty v-else description="暂无咨询记录" />
      </NSpin>
    </div>

    <!-- 分页 -->
    <div v-if="total > 0" class="consult-pagination">
      <NPagination
        v-model:page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50]"
        :item-count="total"
        show-size-picker
        show-quick-jumper
        @update:page="
          (page: number) => {
            pagination.page = page;
            loadConsults();
          }
        "
        @update:page-size="
          (pageSize: number) => {
            pagination.pageSize = pageSize;
            loadConsults();
          }
        "
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.service-consult {
  padding: 16px 0;
}

.consult-form-card {
  margin-bottom: 24px;
  border-radius: 12px;

  .consult-form {
    .form-footer {
      margin-top: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  }
}

.consult-list {
  .list-header {
    margin-bottom: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--line-color);
  }
}

.consult-item {
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px dashed var(--line-color);

  &:last-child {
    border-bottom: none;
  }
}

.consult-main {
  .consult-q {
    margin-bottom: 16px;

    .q-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;

      .q-user {
        font-weight: 500;
        color: var(--text-1);
      }

      .q-time {
        color: var(--text-3);
        font-size: 12px;
      }
    }

    .q-content {
      padding-left: 44px;

      :deep(.n-text) {
        color: var(--text-1);
        line-height: 1.6;
      }
    }
  }

  .consult-a {
    margin-left: 44px;
    padding: 12px 16px;
    background: var(--surface-bg-color);
    border-radius: 8px;
    border-left: 3px solid rgb(var(--primary-color));

    .a-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;

      .a-label {
        font-weight: 500;
        color: rgb(var(--primary-color));
      }

      .a-time {
        color: var(--text-3);
        font-size: 12px;
      }
    }

    .a-content {
      :deep(.n-text) {
        line-height: 1.6;
      }
    }
  }

  .consult-pending {
    margin-left: 44px;
    padding: 12px 16px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    border-left: 3px solid var(--line-color);
  }
}

.consult-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
