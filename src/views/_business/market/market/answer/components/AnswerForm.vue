<template>
  <div class="answer-form">
    <n-card :bordered="false">
      <template #header>
        <div class="form-header">
          <n-avatar size="small" round :src="userAvatar">
            {{ userAvatarText }}
          </n-avatar>
          <span class="form-title">{{ isEditing ? '编辑回答' : '撰写回答' }}</span>
        </div>
      </template>

      <!-- 富文本编辑器 -->
      <div class="editor-wrapper">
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
            <n-button size="small" quaternary @click="handleFormat('underline')" title="下划线">
              <template #icon>
                <n-icon aria-hidden="true"><Icon icon="ion:-underline-outline" aria-hidden="true" /></n-icon>
              </template>
            </n-button>
            <n-divider vertical />
            <n-button size="small" quaternary @click="handleInsert('ul')" title="无序列表">
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><ListOutline /></NIcon></n-icon>
              </template>
            </n-button>
            <n-button size="small" quaternary @click="handleInsert('ol')" title="有序列表">
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><ListOutline /></NIcon></n-icon>
              </template>
            </n-button>
            <n-divider vertical />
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
            <n-button size="small" quaternary @click="handleInsert('link')" title="链接">
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><LinkOutline /></NIcon></n-icon>
              </template>
            </n-button>
          </n-space>
        </div>

        <n-input
          ref="editorRef"
          v-model:value="content"
          type="textarea"
          :placeholder="placeholder"
          :autosize="{ minRows: 8, maxRows: 20 }"
          :maxlength="maxLength"
          show-count
          @focus="handleFocus"
          @blur="handleBlur"
        />

        <div class="editor-tips" v-if="showTips">
          <n-icon size="14" color="#666" aria-hidden="true"><NIcon aria-hidden="true"><InformationCircleOutline /></NIcon></n-icon>
          <span>支持 Markdown 语法，输入 <code>/</code> 可插入代码块</span>
        </div>
      </div>

      <!-- 附件上传 -->
      <div class="attachment-section" v-if="showAttachment">
        <div class="attachment-header">
          <n-icon size="16" aria-hidden="true"><Icon icon="ion:-attach-outline" aria-hidden="true" /></n-icon>
          <span>添加附件</span>
        </div>
        <n-upload
          :action="uploadUrl"
          :headers="uploadHeaders"
          :max="3"
          :max-size="10"
          accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx,.xls,.xlsx,.zip"
          @change="handleUploadChange"
          @error="handleUploadError"
        >
          <n-button size="small">
            <template #icon>
              <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloudUploadOutline /></NIcon></n-icon>
            </template>
            上传附件
          </n-button>
        </n-upload>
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
      </div>

      <!-- 提交按钮 -->
      <div class="submit-section">
        <n-space align="center" justify="space-between">
          <div class="submit-tips">
            <n-checkbox v-model:checked="anonymous">
              匿名回答
            </n-checkbox>
          </div>
          <n-space>
            <n-button @click="handleCancel" v-if="showCancel">
              取消
            </n-button>
            <n-button
              type="primary"
              :disabled="!canSubmit"
              :loading="submitting"
              @click="handleSubmit"
            >
              {{ submitText }}
            </n-button>
          </n-space>
        </n-space>
      </div>
    </n-card>

    <!-- 登录提示弹窗 -->
    <n-modal
      v-model:show="showLoginModal"
      preset="dialog"
      title="提示"
      content="登录后可发布回答，是否前往登录？"
      positive-text="去登录"
      negative-text="取消"
      @positive-click="goToLogin"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/store/modules/auth';
import { useMessage, NCard, NInput, NButton, NIcon, NSpace, NDivider, NUpload, NCheckbox, NModal, NAvatar } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';


import {
  CreateOutline,
  CloseOutline,
  CloudUploadOutline,
  DocumentOutline,
  InformationCircleOutline,
  CodeSlashOutline,
  ListOutline,
  LinkOutline,
  TextOutline
} from '@vicons/ionicons5';;;

interface Attachment {
  name: string;
  size: number;
  url?: string;
}

const props = withDefaults(defineProps<{
  questionId?: string | number;
  placeholder?: string;
  initialContent?: string;
  maxLength?: number;
  showAttachment?: boolean;
  showCancel?: boolean;
  submitText?: string;
  isEditing?: boolean;
}>(), {
  placeholder: '请输入你的回答...',
  maxLength: 10000,
  showAttachment: true,
  showCancel: true,
  submitText: '提交回答',
  isEditing: false
});

const emit = defineEmits<{
  submit: [content: string, attachments: Attachment[]];
  cancel: [];
  focus: [];
  blur: [];
}>();

const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

// 编辑器状态
const content = ref(props.initialContent || '');
const attachments = ref<Attachment[]>([]);
const submitting = ref(false);
const anonymous = ref(false);
const showLoginModal = ref(false);
const showTips = ref(true);
const editorRef = ref();

// 用户信息
const userAvatar = computed(() => authStore.user?.avatar || '');
const userAvatarText = computed(() => {
  const name = authStore.user?.username || '';
  return name ? name.substring(0, 1).toUpperCase() : '?';
});

// 是否可以提交
const canSubmit = computed(() => {
  return content.value.trim().length >= 10 && content.value.trim().length <= props.maxLength;
});

// 上传配置
const uploadUrl = '/api/common/upload';
const uploadHeaders = {
  Authorization: `Bearer ${authStore.token}`
};

// 监听初始内容变化
watch(() => props.initialContent, (val) => {
  content.value = val || '';
});

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

// 格式化处理
const handleFormat = (type: string) => {
  const textarea = editorRef.value?.textareaElRef;
  if (!textarea) return;

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selectedText = content.value.substring(start, end);

  let formatText = '';
  switch (type) {
    case 'bold':
      formatText = `**${selectedText || '粗体文本'}**`;
      break;
    case 'italic':
      formatText = `*${selectedText || '斜体文本'}*`;
      break;
    case 'underline':
      formatText = `<u>${selectedText || '下划线文本'}</u>`;
      break;
  }

  content.value = content.value.substring(0, start) + formatText + content.value.substring(end);
};

// 插入元素
const handleInsert = (type: string) => {
  let insertText = '';
  switch (type) {
    case 'ul':
      insertText = '\n- ';
      break;
    case 'ol':
      insertText = '\n1. ';
      break;
    case 'code':
      insertText = '\n```\n代码块\n```';
      break;
    case 'quote':
      insertText = '\n> ';
      break;
    case 'link':
      insertText = '[链接文字](https://)';
      break;
  }
  content.value += insertText;
};

// 上传变化
const handleUploadChange = (options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) => {
  if (options.file.status === 'finished') {
    const file = options.file;
    attachments.value.push({
      name: file.name,
      size: file.size || 0,
      url: (file.response as Record<string, unknown>)?.url as string || ''
    });
    message.success('上传成功');
  }
};

// 上传失败
const handleUploadError = () => {
  message.error('上传失败，请重试');
};

// 移除附件
const removeAttachment = (index: number) => {
  attachments.value.splice(index, 1);
};

// 焦点处理
const handleFocus = () => {
  showTips.value = false;
  emit('focus');
};

// 失去焦点处理
const handleBlur = () => {
  emit('blur');
};

// 提交回答
const handleSubmit = async () => {
  if (!authStore.isLogin) {
    showLoginModal.value = true;
    return;
  }

  if (!canSubmit.value) {
    if (content.value.trim().length < 10) {
      message.warning('回答内容至少需要10个字符');
    }
    return;
  }

  submitting.value = true;
  try {
    emit('submit', content.value, attachments.value);
  } finally {
    submitting.value = false;
  }
};

// 取消
const handleCancel = () => {
  if (content.value.trim() && !confirm('确定要放弃编辑吗？')) {
    return;
  }
  content.value = '';
  attachments.value = [];
  emit('cancel');
};

// 跳转登录
const goToLogin = () => {
  router.push('/login');
};

// 暴露方法
defineExpose({
  setContent: (val: string) => {
    content.value = val;
  },
  getContent: () => content.value,
  clear: () => {
    content.value = '';
    attachments.value = [];
  }
});
</script>

<style scoped>
.answer-form {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.form-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.form-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.editor-wrapper {
  margin-bottom: 16px;
}

.editor-toolbar {
  padding: 8px 12px;
  background: #f9fafb;
  border-radius: 8px 8px 0 0;
  border: 1px solid #f0f0f0;
  border-bottom: none;
}

.editor-wrapper :deep(.n-input) {
  border-radius: 0 0 8px 8px;
}

.editor-tips {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12px;
  color: #666;
}

.editor-tips code {
  background: #f0f0f0;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: monospace;
}

.attachment-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.attachment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  color: #666;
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
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.submit-tips {
  font-size: 13px;
  color: #666;
}
</style>
