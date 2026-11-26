<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCode,
  NDivider,
  NForm,
  NFormItem,
  NFormItemGi,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import {
  ArrowBackOutline,
  CloudUploadOutline,
  CreateOutline,
  LockClosedOutline,
  PeopleOutline
} from '@vicons/ionicons5';
import { ACCESS_TOKEN } from '@/store/mutation-types';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { getSessionToken } from '@/utils/auth/tokenStore';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
const router = useRouter();
const route = useRoute();
const message = useMessage();

const formRef = ref();
const publishLoading = ref(false);
const draftLoading = ref(false);
const markdownHelpVisible = ref(false);
const previewVisible = ref(false);
const newTag = ref('');
const fileList = ref<any[]>([]);

const postId = computed(() => route.params.id as string | undefined);
const isEdit = computed(() => Boolean(postId.value));

const formData = reactive({
  title: '',
  category: null as string | null,
  content: '',
  tags: [] as string[],
  visibility: 'public',
  allowComment: true
});

const rules = {
  title: { required: true, message: '请输入帖子标题', trigger: 'blur' },
  category: { required: true, type: 'number', message: '请选择帖子分类', trigger: 'change' },
  content: { required: true, message: '请输入帖子内容', trigger: 'blur' }
};

const categoryOptions = [
  { label: '技术交流', value: 'tech' },
  { label: '经验分享', value: 'share' },
  { label: '问题求助', value: 'help' },
  { label: '资源下载', value: 'resource' }
];

const popularTags = [
  'Vue',
  'React',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Python',
  'Docker',
  '微服务',
  '数据库',
  '前端工程化'
];

const headers = {
  userAccessToken: getSessionToken()
};

const previewContent = computed(() => {
  return simpleMarkdownToHtml(formData.content);
});

onMounted(() => {
  if (isEdit.value) {
    loadPostDetail();
  }
});

const loadPostDetail = () => {
  // 模拟加载帖子详情
  formData.title = 'Vue 3 Composition API 最佳实践总结';
  formData.category = 'tech';
  formData.content = `# 前言\n\nVue 3 已经正式发布一段时间了，Composition API 作为其核心特性之一...\n\n## 响应式系统\n\nVue 3 的响应式系统基于 ES6 Proxy 实现...`;
  formData.tags = ['Vue', 'JavaScript', '前端'];
};

const addTag = () => {
  const tag = newTag.value.trim();
  if (tag && !formData.tags.includes(tag) && formData.tags.length < 5) {
    formData.tags.push(tag);
    newTag.value = '';
  }
};

const removeTag = (tag: string) => {
  const index = formData.tags.indexOf(tag);
  if (index > -1) {
    formData.tags.splice(index, 1);
  }
};

const selectPopularTag = (tag: string) => {
  if (!formData.tags.includes(tag) && formData.tags.length < 5) {
    formData.tags.push(tag);
    message.success(`已添加标签：${tag}`);
  } else if (formData.tags.includes(tag)) {
    message.info('该标签已添加');
  } else {
    message.warning('最多只能添加 5 个标签');
  }
};

const handleFileChange = (options: { file: any; fileList: any[] }) => {
  fileList.value = options.fileList;
};

const handleFileRemove = () => {
  return true;
};

const showMarkdownHelp = () => {
  markdownHelpVisible.value = true;
};

const handleSaveDraft = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning('请完善必填信息后再保存草稿');
    return;
  }

  draftLoading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 1000));
    message.success('草稿保存成功');
  } finally {
    draftLoading.value = false;
  }
};

const handlePublish = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning('请完善必填信息后再发布');
    return;
  }

  publishLoading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 1500));
    message.success(isEdit.value ? '帖子修改成功' : '帖子发布成功');
    router.push('/market/forum');
  } catch {
    message.error(isEdit.value ? '修改失败' : '发布失败');
  } finally {
    publishLoading.value = false;
  }
};

const goBack = () => {
  if (formData.title || formData.content) {
    message.info('确定要放弃编辑吗？');
    router.back();
  } else {
    router.back();
  }
};

const simpleMarkdownToHtml = (content: string): string => {
  const html = content
    // 标题
    .replace(/^### (.*$)/gm, '<h3>$1</h3>')
    .replace(/^## (.*$)/gm, '<h2>$1</h2>')
    .replace(/^# (.*$)/gm, '<h1>$1</h1>')
    // 加粗和斜体
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    // 链接
    .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>')
    // 代码块
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 段落
    .replace(/\n\n/g, '</p><p>')
    // 换行
    .replace(/\n/g, '<br>');

  return `<p>${html}</p>`;
};
</script>

<template>
  <div class="forum-publish-container">
    <!-- 返回按钮 -->
    <div class="back-bar">
      <NButton text @click="goBack">
        <template #icon>
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
          </NIcon>
        </template>
        返回论坛
      </NButton>
    </div>

    <!-- 发布表单 -->
    <NCard class="publish-card" :bordered="false">
      <template #header>
        <div class="publish-header">
          <NIcon size="24" color="#667eea" aria-hidden="true">
            <NIcon aria-hidden="true"><CreateOutline /></NIcon>
          </NIcon>
          <span>{{ isEdit ? '编辑帖子' : '发布新帖' }}</span>
        </div>
      </template>

      <NForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <!-- 帖子标题 -->
        <NFormItem label="帖子标题" path="title">
          <NInput
            v-model:value="formData.title"
            placeholder="请输入帖子标题，标题要简洁明了"
            maxlength="100"
            show-count
          />
        </NFormItem>

        <!-- 分类选择 -->
        <NFormItem label="选择分类" path="category">
          <NSelect v-model:value="formData.category" :options="categoryOptions" placeholder="请选择帖子分类" />
        </NFormItem>

        <!-- 帖子内容 -->
        <NFormItem label="帖子内容" path="content">
          <NInput
            v-model:value="formData.content"
            type="textarea"
            placeholder="请输入帖子内容，支持 Markdown 格式..."
            :autosize="{ minRows: 12, maxRows: 24 }"
            maxlength="20000"
            show-count
          />
          <div class="content-tips">
            <NSpace>
              <NText depth="3" style="font-size: 12px">支持 Markdown 格式，支持代码块（``` 语言名称）</NText>
              <NButton text size="tiny" @click="showMarkdownHelp">
                <NIcon size="14" aria-hidden="true"><Icon icon="ion:-help-circle-outline" aria-hidden="true" /></NIcon>
                Markdown 语法帮助
              </NButton>
            </NSpace>
          </div>
        </NFormItem>

        <!-- 标签选择 -->
        <NFormItem label="添加标签" path="tags">
          <div class="tags-section">
            <NSpace vertical>
              <NSpace>
                <NTag v-for="tag in formData.tags" :key="tag" :closable="true" @close="removeTag(tag)">
                  {{ tag }}
                </NTag>
              </NSpace>
              <NInput
                v-model:value="newTag"
                placeholder="输入标签后按回车添加"
                style="width: 200px"
                @keydown.enter.prevent="addTag"
              />
            </NSpace>
            <div class="popular-tags">
              <span class="popular-label">热门标签：</span>
              <NTag v-for="tag in popularTags" :key="tag" size="small" :bordered="false" @click="selectPopularTag(tag)">
                {{ tag }}
              </NTag>
            </div>
          </div>
        </NFormItem>

        <!-- 附件上传 -->
        <NFormItem label="上传附件">
          <NUpload
            action="/api/admin/FileUploadServer/uploadFile"
            :before-upload="({ file }) => beforeUploadGuard(file)"
            :headers="headers"
            :data="{ direName: 'forum' }"
            :max="5"
            :file-list="fileList"
            @change="handleFileChange"
            @remove="handleFileRemove"
          >
            <NButton>
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                </NIcon>
              </template>
              上传附件
            </NButton>
          </NUpload>
          <NText depth="3" style="font-size: 12px; display: block; margin-top: 8px">
            支持上传图片、PDF、Word、Excel 等文件，单个文件不超过 20MB
          </NText>
        </NFormItem>

        <!-- 其他设置 -->
        <NDivider />
        <div class="extra-settings">
          <NFormItem label="可见范围">
            <NRadioGroup v-model:value="formData.visibility">
              <NSpace>
                <NRadio value="public">
                  <NSpace>
                    <NIcon size="16" aria-hidden="true"><Icon icon="ion:-earth-outline" aria-hidden="true" /></NIcon>
                    公开
                  </NSpace>
                </NRadio>
                <NRadio value="followers">
                  <NSpace>
                    <NIcon size="16" aria-hidden="true">
                      <NIcon aria-hidden="true"><PeopleOutline /></NIcon>
                    </NIcon>
                    仅粉丝
                  </NSpace>
                </NRadio>
                <NRadio value="private">
                  <NSpace>
                    <NIcon size="16" aria-hidden="true">
                      <NIcon aria-hidden="true"><LockClosedOutline /></NIcon>
                    </NIcon>
                    私密
                  </NSpace>
                </NRadio>
              </NSpace>
            </NRadioGroup>
          </NFormItem>

          <NFormItem label="评论设置">
            <NSwitch v-model:value="formData.allowComment" />
            <NText style="margin-left: 12px">
              {{ formData.allowComment ? '允许评论' : '禁止评论' }}
            </NText>
          </NFormItem>
        </div>
      </NForm>

      <template #footer>
        <div class="form-footer">
          <NSpace>
            <NButton :loading="draftLoading" @click="handleSaveDraft">
              <template #icon>
                <NIcon aria-hidden="true"><Icon icon="ion:-save-outline" aria-hidden="true" /></NIcon>
              </template>
              保存草稿
            </NButton>
            <NButton @click="goBack">取消</NButton>
          </NSpace>
          <NButton type="primary" :loading="publishLoading" @click="handlePublish">
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="ion:-send-outline" aria-hidden="true" /></NIcon>
            </template>
            {{ isEdit ? '保存修改' : '立即发布' }}
          </NButton>
        </div>
      </template>
    </NCard>

    <!-- Markdown 帮助弹窗 -->
    <NModal v-model:show="markdownHelpVisible" preset="card" title="Markdown 语法帮助" style="width: 600px">
      <NSpace vertical>
        <div class="markdown-help-item">
          <NText strong>标题</NText>
          <NCode># 一级标题</NCode>
          <NCode>## 二级标题</NCode>
        </div>
        <div class="markdown-help-item">
          <NText strong>加粗 / 斜体</NText>
          <NCode>**加粗**</NCode>
          <NCode>*斜体*</NCode>
        </div>
        <div class="markdown-help-item">
          <NText strong>链接 / 图片</NText>
          <NCode>[链接文字](url)</NCode>
          <NCode>![图片描述](image-url)</NCode>
        </div>
        <div class="markdown-help-item">
          <NText strong>代码块</NText>
          <NCode>```javascript</NCode>
          <NCode>const name = 'Vue';</NCode>
          <NCode>```</NCode>
        </div>
        <div class="markdown-help-item">
          <NText strong>列表</NText>
          <NCode>- 项目一</NCode>
          <NCode>- 项目二</NCode>
        </div>
      </NSpace>
    </NModal>

    <!-- 预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="帖子预览" style="width: 900px; max-width: 95vw">
      <div class="preview-content" v-html="sanitizeRichTextHtml(previewContent)"></div>
    </NModal>
  </div>
</template>

<style scoped>
.forum-publish-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.back-bar {
  margin-bottom: 20px;
}

.publish-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  max-width: 900px;
  margin: 0 auto;
}

.publish-header {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.content-tips {
  margin-top: 8px;
}

.tags-section {
  width: 100%;
}

.popular-tags {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.popular-label {
  font-size: 12px;
  color: var(--text-3);
  margin-right: 8px;
}

.extra-settings {
  margin-top: 16px;
}

.form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.preview-content {
  padding: 20px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-1);
  max-height: 600px;
  overflow-y: auto;
}

.preview-content :deep(h1) {
  font-size: 24px;
  font-weight: 700;
  margin: 24px 0 16px;
  color: var(--text-1);
}

.preview-content :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 20px 0 12px;
  color: var(--text-1);
}

.preview-content :deep(h3) {
  font-size: 18px;
  font-weight: 600;
  margin: 16px 0 8px;
  color: var(--text-1);
}

.preview-content :deep(p) {
  margin: 12px 0;
}

.preview-content :deep(pre) {
  background: #f6f8fa;
  border-radius: 8px;
  padding: 16px;
  overflow-x: auto;
  margin: 12px 0;
}

.preview-content :deep(code) {
  font-family: var(--font-mono);
  font-size: 14px;
}

.preview-content :deep(a) {
  color: #667eea;
  text-decoration: none;
}

.preview-content :deep(a:hover) {
  text-decoration: underline;
}

.markdown-help-item {
  margin-bottom: 16px;
}

.markdown-help-item :deep(.n-text) {
  display: block;
  margin-bottom: 8px;
}

.markdown-help-item :deep(code) {
  display: block;
  margin: 4px 0;
}
</style>
