<template>
  <div class="publish-question-container">
    <n-card :bordered="false" class="publish-card">
      <template #header>
        <div class="page-header">
          <n-icon size="24" color="#667eea" aria-hidden="true"><Icon icon="ion:-help-circle-outline" aria-hidden="true" /></n-icon>
          <h1 class="page-title">{{ isEditing ? '编辑问题' : '发布问题' }}</h1>
        </div>
      </template>

      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <!-- 问题分类 -->
        <n-form-item label="问题分类" path="category">
          <n-select
            v-model:value="formData.category"
            :options="categoryOptions"
            placeholder="请选择问题分类"
            @update:value="handleCategoryChange"
          />
        </n-form-item>

        <!-- 问题标题 -->
        <n-form-item label="问题标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请输入问题标题，简洁明了地描述你的问题"
            :maxlength="100"
            show-count
            clearable
          />
        </n-form-item>

        <!-- 问题描述 -->
        <n-form-item label="问题描述" path="content">
          <div class="editor-container">
            <div class="editor-toolbar">
              <n-space>
                <n-button size="small" quaternary @click="handleFormat('bold')" title="加粗">
                  <template #icon>
                    <n-icon aria-hidden="true"><NIcon aria-hidden="true"><TextOutline /></NIcon></n-icon>
                  </template>
                </n-button>
                <n-button size="small" quaternary @click="handleFormat('italic')" title="斜体">
                  <template #icon>
                    <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CreateOutline /></NIcon></n-icon>
                  </template>
                </n-button>
                <n-button size="small" quaternary @click="handleInsert('ul')" title="无序列表">
                  <template #icon>
                    <n-icon aria-hidden="true"><NIcon aria-hidden="true"><ListOutline /></NIcon></n-icon>
                  </template>
                </n-button>
                <n-button size="small" quaternary @click="handleInsert('code')" title="代码">
                  <template #icon>
                    <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CodeSlashOutline /></NIcon></n-icon>
                  </template>
                </n-button>
                <n-button size="small" quaternary @click="handleInsert('quote')" title="引用">
                  <template #icon>
                    <n-icon aria-hidden="true"><Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" /></n-icon>
                  </template>
                </n-button>
              </n-space>
            </div>
            <n-input
              ref="editorRef"
              v-model:value="formData.content"
              type="textarea"
              placeholder="请详细描述你的问题，包括背景、具体场景、遇到的具体困难等。越详细的描述越容易获得优质回答。"
              :autosize="{ minRows: 8, maxRows: 16 }"
              :maxlength="5000"
              show-count
            />
          </div>
          <div class="editor-tips">
            <n-icon size="14" color="#999" aria-hidden="true"><NIcon aria-hidden="true"><InformationCircleOutline /></NIcon></n-icon>
            <span>详细描述问题可获得更精准的回答</span>
          </div>
        </n-form-item>

        <!-- 标签选择 -->
        <n-form-item label="添加标签" path="tags">
          <div class="tags-section">
            <div class="tags-input">
              <n-space>
                <n-tag
                  v-for="tag in formData.tags"
                  :key="tag"
                  closable
                  @close="handleTagClose(tag)"
                >
                  {{ tag }}
                </n-tag>
                <n-input
                  v-if="formData.tags.length < 5"
                  v-model:value="tagInput"
                  placeholder="输入标签后回车添加"
                  style="width: 150px"
                  @keydown.enter.prevent="handleTagAdd"
                  @blur="handleTagAdd"
                />
              </n-space>
            </div>
            <div class="recommended-tags">
              <span class="recommended-title">推荐标签：</span>
              <n-space>
                <n-tag
                  v-for="tag in recommendedTags"
                  :key="tag"
                  size="small"
                  :bordered="false"
                  type="info"
                  @click="handleRecommendedTagClick(tag)"
                >
                  {{ tag }}
                </n-tag>
              </n-space>
            </div>
          </div>
        </n-form-item>

        <!-- 悬赏设置 -->
        <n-form-item label="悬赏积分" path="rewardPoints">
          <n-space align="center">
            <n-slider
              v-model:value="formData.rewardPoints"
              :min="0"
              :max="100"
              :step="10"
              style="width: 200px"
            />
            <n-input-number
              v-model:value="formData.rewardPoints"
              :min="0"
              :max="100"
              :show-button="false"
              style="width: 80px"
            />
            <span class="reward-unit">积分</span>
            <n-popconfirm @positive-click="handleRewardTip">
              <template #trigger>
                <n-button text type="primary" size="small">
                  <template #icon>
                    <n-icon aria-hidden="true"><Icon icon="ion:-help-circle-outline" aria-hidden="true" /></n-icon>
                  </template>
                  什么是悬赏？
                </n-button>
              </template>
              悬赏积分可以吸引更多用户回答您的问题。被采纳的回答将获得悬赏积分。
            </n-popconfirm>
          </n-space>
        </n-form-item>

        <!-- 附件统一通过系统上传服务保存到 community 模块目录。 -->
        <n-form-item label="添加附件">
          <n-upload
            :custom-request="handleAttachmentUpload"
            :max="5"
            accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx,.xls,.xlsx,.zip,.rar"
            @remove="handleAttachmentRemove"
          >
            <n-button>
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloudUploadOutline /></NIcon></n-icon>
              </template>
              上传附件
            </n-button>
          </n-upload>
          <div class="upload-tips">
            支持 jpg、png、pdf、doc、xls 等格式，单个文件不超过 20MB
          </div>
          <div class="attachment-list" v-if="attachments.length > 0">
            <div
              v-for="(file, index) in attachments"
              :key="index"
              class="attachment-item"
            >
              <n-icon size="16" aria-hidden="true"><NIcon aria-hidden="true"><DocumentOutline /></NIcon></n-icon>
              <span class="file-name">{{ file.name }}</span>
              <span class="file-size">{{ formatFileSize(file.size) }}</span>
              <n-button
                size="tiny"
                quaternary
                circle
                type="error"
                @click="removeAttachment(index)"
              >
                <template #icon>
                  <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloseOutline /></NIcon></n-icon>
                </template>
              </n-button>
            </div>
          </div>
        </n-form-item>

        <!-- 隐私设置 -->
        <n-form-item label="隐私设置">
          <n-space align="center">
            <n-switch v-model:checked="formData.public" />
            <span class="privacy-text">
              {{ formData.public ? '公开问题（所有人可见）' : '仅自己可见' }}
            </span>
          </n-space>
        </n-form-item>

        <!-- 表单校验由点击发布后统一提示，按钮始终可操作，避免用户无法得知缺少哪一项。 -->
        <div class="submit-section">
          <n-button type="primary" :loading="submitting" @click="handleSubmit">
            {{ isEditing ? '保存修改' : '发布问题' }}
          </n-button>
        </div>
      </n-form>
    </n-card>

    <!-- 登录提示弹窗 -->
    <n-modal
      v-model:show="showLoginModal"
      preset="dialog"
      title="提示"
      content="登录后可发布问题，是否前往登录？"
      positive-text="去登录"
      negative-text="取消"
      @positive-click="goToLogin"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '@/store/modules/auth';
import { uploadFile, type FileInfo } from '@/service/api/system/personal-setting';
import { useMessage, NCard, NForm, NFormItem, NInput, NSelect, NButton, NIcon, NSlider, NInputNumber, NSwitch, NSpace, NTag, NUpload, NPopconfirm, NModal } from 'naive-ui';
import type { FormInst, FormItemRule, UploadCustomRequestOptions } from 'naive-ui';


;;;
import {
  fetchAskQuestion,
  fetchQuestionDetail,
  fetchUpdateQuestion
} from '@/service/api/community/answer';

// 定义事件
const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'update:show', value: boolean): void;
}>();
import {
  CreateOutline,
  CloseOutline,
  CloudUploadOutline,
  DocumentOutline,
  InformationCircleOutline,
  CodeSlashOutline,
  ListOutline,
  TextOutline
} from '@vicons/ionicons5';;;

interface Attachment {
  name: string;
  size: number;
  url?: string;
}

const router = useRouter();
const route = useRoute();
const message = useMessage();
const authStore = useAuthStore();
const formRef = ref<FormInst>();
const editorRef = ref();

// 判断是编辑还是新建
const isEditing = computed(() => !!route.params.id);
const questionId = computed(() => route.params.id as string | undefined);

// 表单数据
const formData = ref({
  category: null as string | null,
  title: '',
  content: '',
  tags: [] as string[],
  rewardPoints: 0,
  public: true
});

// 标签输入
const tagInput = ref('');

// 附件
const attachments = ref<Attachment[]>([]);

// 状态
const submitting = ref(false);
const showLoginModal = ref(false);

// 分类选项
const categoryOptions = [
  { label: 'IT技术', value: 'it' },
  { label: '业务流程', value: 'process' },
  { label: '产品设计', value: 'product' },
  { label: '运营管理', value: 'operation' },
  { label: '数据分析', value: 'data' },
  { label: '职业发展', value: 'career' },
  { label: '其他问题', value: 'other' }
];

// 推荐标签
const recommendedTags = ref([
  'JavaScript', 'Vue', 'React', 'Node.js', 'TypeScript',
  'Spring Boot', 'Python', 'Docker', 'Kubernetes', '微服务'
]);

// 表单验证规则
const rules: Record<string, FormItemRule> = {
  category: { required: true, message: '请选择问题分类', trigger: 'change' },
  title: { required: true, message: '请输入问题标题', trigger: 'blur' },
  content: { required: true, message: '请输入问题描述', trigger: 'blur' }
};

// 初始化
onMounted(async () => {
  if (isEditing.value && questionId.value) {
    await loadQuestionData();
  }
});

// 加载问题数据（编辑模式）
const loadQuestionData = async () => {
  if (!questionId.value) return;
  try {
    const detail = await fetchQuestionDetail(questionId.value);
    formData.value = {
      category: detail.category || null,
      title: detail.title || '',
      content: detail.content || '',
      tags: detail.tagList || [],
      rewardPoints: detail.rewardPoints || 0,
      public: true
    };
  } catch (error) {
    message.error('加载问题数据失败');
  }
};

// 分类变更
const handleCategoryChange = (value: string) => {
  const categoryTags: Record<string, string[]> = {
    it: ['JavaScript', 'Vue', 'React', 'TypeScript', 'Node.js', 'Spring Boot'],
    process: ['Flowable', 'BPMN', '审批流程', '工作流'],
    product: ['产品设计', '需求分析', 'Axure', '原型设计'],
    operation: ['运营策略', '数据分析', '用户增长'],
    data: ['Python', '数据分析', '机器学习', 'SQL'],
    career: ['职业规划', '面试技巧', '职场成长'],
    other: ['其他']
  };
  if (categoryTags[value]) {
    recommendedTags.value = categoryTags[value];
  }
};

// 格式化处理
const handleFormat = (type: string) => {
  const textarea = editorRef.value?.textareaElRef;
  if (!textarea) return;

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selectedText = formData.value.content.substring(start, end);

  let formatText = '';
  switch (type) {
    case 'bold':
      formatText = `**${selectedText || '粗体文本'}**`;
      break;
    case 'italic':
      formatText = `*${selectedText || '斜体文本'}*`;
      break;
  }

  formData.value.content = formData.value.content.substring(0, start) + formatText + formData.value.content.substring(end);
};

// 插入元素
const handleInsert = (type: string) => {
  let insertText = '';
  switch (type) {
    case 'ul':
      insertText = '\n- ';
      break;
    case 'code':
      insertText = '\n```\n代码块\n```';
      break;
    case 'quote':
      insertText = '\n> ';
      break;
  }
  formData.value.content += insertText;
};

// 添加标签
const handleTagAdd = () => {
  const tag = tagInput.value.trim();
  if (tag && !formData.value.tags.includes(tag)) {
    if (formData.value.tags.length < 5) {
      formData.value.tags.push(tag);
      tagInput.value = '';
    } else {
      message.warning('最多只能添加5个标签');
    }
  }
};

// 推荐标签点击
const handleRecommendedTagClick = (tag: string) => {
  if (!formData.value.tags.includes(tag) && formData.value.tags.length < 5) {
    formData.value.tags.push(tag);
  }
};

// 移除标签
const handleTagClose = (tag: string) => {
  formData.value.tags = formData.value.tags.filter(t => t !== tag);
};

// 悬赏提示
const handleRewardTip = () => {};

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

// 统一附件上传：复用系统上传服务，文件统一进入 community 模块目录。
const handleAttachmentUpload = async ({ file, onFinish, onError }: UploadCustomRequestOptions) => {
  const rawFile = file.file;
  if (!rawFile) {
    message.error('未读取到待上传文件');
    onError();
    return;
  }
  if (rawFile.size > 20 * 1024 * 1024) {
    message.warning('单个附件不能超过 20MB');
    onError();
    return;
  }

  try {
    const response = await uploadFile(rawFile, 'community');
    const uploaded = (Array.isArray(response) ? response[0] : response) as FileInfo | undefined;
    if (!uploaded?.fileHref) {
      throw new Error('上传接口未返回文件路径');
    }
    attachments.value.push({
      name: uploaded.fileName || file.name,
      size: uploaded.fileSize || rawFile.size,
      url: uploaded.fileHref
    });
    onFinish();
    message.success(`${uploaded.fileName || file.name} 上传成功`);
  } catch (error) {
    onError();
    message.error(error instanceof Error ? error.message : '上传失败，请重试');
  }
};

// Naive UI 删除上传项时，同步移除已经保存的附件信息。
const handleAttachmentRemove = ({ file }: { file: { name: string } }) => {
  const index = attachments.value.findIndex(item => item.name === file.name);
  if (index >= 0) attachments.value.splice(index, 1);
  return true;
};

// 移除自定义附件列表中的文件。
const removeAttachment = (index: number) => {
  attachments.value.splice(index, 1);
};

// 提交问题
const handleSubmit = async () => {
  if (!authStore.isLogin) {
    showLoginModal.value = true;
    return;
  }

  try {
    await formRef.value?.validate();
  } catch {
    message.error('请完整填写表单');
    return;
  }

  if (!formData.value.category || !formData.value.title.trim() || !formData.value.content.trim()) {
    message.warning('请完整填写问题分类、标题和描述');
    return;
  }

  submitting.value = true;
  try {
    const payload = {
      title: formData.value.title.trim(),
      content: formData.value.content.trim(),
      category: formData.value.category || undefined,
      tags: formData.value.tags.length ? formData.value.tags : undefined,
      rewardPoints: formData.value.rewardPoints || 0
    };

    if (isEditing.value && questionId.value) {
      await fetchUpdateQuestion(questionId.value, payload);
      message.success('问题更新成功');
    } else {
      await fetchAskQuestion(payload);
      message.success('问题发布成功');
    }

    emit('success');
    emit('update:show', false);
  } catch (error: any) {
    message.error(error?.message || '发布失败，请重试');
  } finally {
    submitting.value = false;
  }
};

// 跳转登录
const goToLogin = () => {
  router.push('/login');
};
</script>

<style scoped>
.publish-question-container {
  width: 100%;
  background: transparent;
}

.publish-card {
  width: 100%;
  margin: 0;
  background: transparent;
  box-shadow: none;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.editor-container {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  overflow: hidden;
}

/* n-form-item-blank 是 flex 容器；强制内容列撑满，避免编辑器只占内容宽度。 */
:deep(.n-form-item-blank) {
  width: 100%;
}

:deep(.n-form-item-blank > .editor-container) {
  flex: 1 1 100%;
}

.editor-toolbar {
  padding: 8px 12px;
  background: #f9fafb;
  border-bottom: 1px solid #f0f0f0;
}

.editor-tips {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}

.tags-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tags-input {
  min-height: 40px;
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #f0f0f0;
  border-radius: 8px;
}

.recommended-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.recommended-title {
  font-size: 13px;
  color: #666;
}

.reward-unit {
  font-size: 13px;
  color: #666;
}

.privacy-text {
  font-size: 13px;
  color: #666;
}

.upload-tips {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}

.attachment-list {
  margin-top: 12px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #f9fafb;
  border-radius: 6px;
  margin-bottom: 8px;
}

.file-name {
  flex: 1;
  font-size: 13px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  font-size: 12px;
  color: #999;
}

.submit-section {
  display: flex;
  justify-content: flex-end;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #f0f0f0;
}

.terms-text {
  font-size: 13px;
  color: #666;
}

.terms-content {
  font-size: 14px;
  line-height: 2;
  color: #333;
}

.terms-content p {
  margin: 0 0 8px;
}
</style>
