<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDynamicTags,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NTag,
  useLoadingBar,
  useMessage
} from 'naive-ui';
import { fetchAnswerCategoryList, fetchAnswerQuestionDetail } from '@/service/api/market';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const loadingBar = useLoadingBar();

const formRef = ref();
const loading = ref(false);
const submitting = ref(false);

const isEdit = computed(() => Boolean(route.query.id));
const questionId = computed(() => route.query.id as string | undefined);

const formData = reactive({
  questionTitle: '',
  categoryId: null as number | null,
  questionContent: '',
  tags: [] as string[],
  hasReward: false,
  rewardPoints: 0
});

const categoryOptions = ref<{ label: string; value: number }[]>([]);

const recommendedTags = ref([
  'Java',
  'Vue',
  'Spring',
  'MySQL',
  '分布式',
  '微服务',
  '前端',
  '后端',
  '数据库',
  '架构',
  'DevOps',
  '云原生'
]);

const rules = {
  questionTitle: { required: true, message: '请输入问题标题', trigger: 'blur' },
  categoryId: { required: true, type: 'number', message: '请选择问题分类', trigger: 'change' },
  questionContent: { required: true, message: '请输入问题详情', trigger: 'blur' }
};

onMounted(async () => {
  await loadOptions();
  if (isEdit.value) {
    await loadQuestionDetail();
  }
});

const loadOptions = async () => {
  try {
    const res = await fetchAnswerCategoryList();
    if (res) {
      categoryOptions.value = (res as any[]).map((item: any) => ({
        label: item.name,
        value: Number(item.id)
      }));
    }
  } catch {
    message.error('加载分类失败');
  }
};

const loadQuestionDetail = async () => {
  if (!questionId.value) return;
  loading.value = true;
  try {
    loadingBar.start();
    const res = await fetchAnswerQuestionDetail(questionId.value);
    loadingBar.finish();
    if (res) {
      const data = res as any;
      formData.questionTitle = data.questionTitle || '';
      formData.categoryId = data.categoryId ? Number(data.categoryId) : null;
      formData.questionContent = data.questionContent || '';
      formData.tags = data.tags || [];
      formData.hasReward = (data.rewardPoints || 0) > 0;
      formData.rewardPoints = data.rewardPoints || 0;
    }
  } catch {
    loadingBar.error();
    message.error('加载问题详情失败');
  } finally {
    loading.value = false;
  }
};

const handleAddTag = (tag: string) => {
  if (formData.tags.length >= 5) {
    message.warning('最多只能添加 5 个标签');
    return false;
  }
};

const handleRemoveTag = (index: number) => {
  formData.tags.splice(index, 1);
};

const handleSelectRecommendTag = (tag: string) => {
  if (formData.tags.length >= 5) {
    message.warning('最多只能添加 5 个标签');
    return;
  }
  if (formData.tags.includes(tag)) {
    message.info('该标签已添加');
    return;
  }
  formData.tags.push(tag);
};

const handleSubmit = async () => {
  if (!formData.questionTitle) {
    message.warning('请输入问题标题');
    return;
  }
  if (!formData.categoryId) {
    message.warning('请选择问题分类');
    return;
  }
  if (!formData.questionContent) {
    message.warning('请输入问题详情');
    return;
  }

  submitting.value = true;
  try {
    loadingBar.start();
    const data = {
      questionTitle: formData.questionTitle,
      categoryId: formData.categoryId,
      questionContent: formData.questionContent,
      tags: formData.tags,
      rewardPoints: formData.hasReward ? formData.rewardPoints : 0
    };

    if (isEdit.value) {
      await fetch(`/api/answer/question/update/${questionId.value}`, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      message.success('问题修改成功');
    } else {
      await fetch('/api/answer/question/publish', {
        method: 'post',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      message.success('问题发布成功');
    }
    loadingBar.finish();
    handleBack();
  } catch {
    loadingBar.error();
    message.error(isEdit.value ? '修改失败' : '发布失败');
  } finally {
    submitting.value = false;
  }
};

const handleBack = () => {
  router.push('/module/qa');
};
</script>

<template>
  <div class="add-qa-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <NButton @click="handleBack">
        <template #icon>
          <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
        </template>
        返回列表
      </NButton>
      <h2>{{ isEdit ? '编辑问题' : '发布问题' }}</h2>
    </div>

    <div v-loading="loading" class="form-content">
      <NGrid :cols="1" :y-gap="20">
        <!-- 问题基本信息 -->
        <NGi>
          <NCard title="问题信息" class="form-card">
            <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
              <NGrid :cols="1" :x-gap="24">
                <NGi>
                  <NFormItem label="问题标题" path="questionTitle">
                    <NInput
                      v-model:value="formData.questionTitle"
                      placeholder="请输入问题标题，简洁明了地描述您的问题"
                      maxlength="100"
                      show-count
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="问题分类" path="categoryId">
                    <NSelect
                      v-model:value="formData.categoryId"
                      :options="categoryOptions"
                      placeholder="请选择问题分类"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="问题详情" path="questionContent">
                    <div class="rich-editor">
                      <NInput
                        v-model:value="formData.questionContent"
                        type="textarea"
                        :rows="8"
                        placeholder="请详细描述您的问题，支持富文本格式"
                      />
                    </div>
                  </NFormItem>
                </NGi>
              </NGrid>
            </NForm>
          </NCard>
        </NGi>

        <!-- 标签设置 -->
        <NGi>
          <NCard title="标签设置" class="form-card">
            <NFormItem label="问题标签">
              <div class="tag-input-wrapper">
                <NDynamicTags v-model:value="formData.tags" @add="handleAddTag" @remove="handleRemoveTag" />
                <span class="tag-tip">按 Enter 添加标签，最多添加 5 个标签</span>
              </div>
            </NFormItem>
            <div class="recommended-tags">
              <span class="label">推荐标签：</span>
              <NTag
                v-for="tag in recommendedTags"
                :key="tag"
                :bordered="false"
                class="recommend-tag"
                @click="handleSelectRecommendTag(tag)"
              >
                {{ tag }}
              </NTag>
            </div>
          </NCard>
        </NGi>

        <!-- 悬赏设置 -->
        <NGi>
          <NCard title="悬赏设置" class="form-card">
            <NFormItem label="悬赏积分">
              <div class="reward-setting">
                <NSwitch v-model:value="formData.hasReward" />
                <span class="switch-label">{{ formData.hasReward ? '设置悬赏' : '无悬赏' }}</span>
              </div>
            </NFormItem>
            <NFormItem v-if="formData.hasReward" label="悬赏积分数量">
              <NInputNumber
                v-model:value="formData.rewardPoints"
                :min="0"
                :max="1000"
                :step="10"
                placeholder="请输入悬赏积分"
              >
                <template #suffix>积分</template>
              </NInputNumber>
              <div class="reward-tips">
                <NIcon aria-hidden="true"><InformationCircleIcon /></NIcon>
                <span>悬赏积分越高，回答者积极性越高</span>
              </div>
            </NFormItem>
          </NCard>
        </NGi>

        <!-- 操作按钮 -->
        <NGi>
          <div class="form-actions">
            <NButton size="large" @click="handleBack">取消</NButton>
            <NButton type="primary" size="large" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '发布问题' }}
            </NButton>
          </div>
        </NGi>
      </NGrid>
    </div>
  </div>
</template>

<style scoped>
.add-qa-container {
  padding: 20px;
  max-width: 900px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
  color: var(--text-1);
}

.form-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.rich-editor {
  width: 100%;
}

.tag-input-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tag-tip {
  font-size: 12px;
  color: var(--text-3);
}

.recommended-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}

.recommended-tags .label {
  font-size: 14px;
  color: var(--text-2);
}

.recommend-tag {
  cursor: pointer;
}

.reward-setting {
  display: flex;
  align-items: center;
  gap: 12px;
}

.switch-label {
  color: var(--text-2);
}

.reward-tips {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  padding: 20px 0;
}
</style>
