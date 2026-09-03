<template>
  <div class="forum-publish-container">
    <!-- 返回按钮 -->
    <div class="back-bar">
      <n-button text @click="goBack">
        <template #icon>
          <n-icon aria-hidden="true"><NIcon aria-hidden="true"><ArrowBackOutline /></NIcon></n-icon>
        </template>
        返回论坛
      </n-button>
    </div>

    <!-- 发布表单 -->
    <n-card class="publish-card" :bordered="false">
      <template #header>
        <div class="publish-header">
          <n-icon size="24" color="#667eea" aria-hidden="true"><NIcon aria-hidden="true"><CreateOutline /></NIcon></n-icon>
          <span>{{ isEdit ? '编辑帖子' : '发布新帖' }}</span>
        </div>
      </template>

      <n-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <!-- 帖子标题 -->
        <n-form-item label="帖子标题" path="title">
          <n-input
            v-model:value="formData.title"
            placeholder="请输入帖子标题，标题要简洁明了"
            maxlength="100"
            show-count
          />
        </n-form-item>

        <!-- 分类选择 -->
        <n-form-item label="选择分类" path="category">
          <n-select
            v-model:value="formData.category"
            :options="categoryOptions"
            placeholder="请选择帖子分类"
          />
        </n-form-item>

        <!-- 帖子内容 -->
        <n-form-item label="帖子内容" path="content">
          <n-input
            v-model:value="formData.content"
            type="textarea"
            placeholder="请输入帖子内容，支持 Markdown 格式..."
            :autosize="{ minRows: 12, maxRows: 24 }"
            maxlength="20000"
            show-count
          />
          <div class="content-tips">
            <n-space>
              <n-text depth="3" style="font-size: 12px">
                支持 Markdown 格式，支持代码块（``` 语言名称）
              </n-text>
              <n-button text size="tiny" @click="showMarkdownHelp">
                <n-icon size="14" aria-hidden="true"><Icon icon="ion:-help-circle-outline" aria-hidden="true" /></n-icon>
                Markdown 语法帮助
              </n-button>
            </n-space>
          </div>
        </n-form-item>

        <!-- 标签选择 -->
        <n-form-item label="添加标签" path="tags">
          <div class="tags-section">
            <n-space vertical>
              <n-space>
                <n-tag
                  v-for="tag in formData.tags"
                  :key="tag"
                  :closable="true"
                  @close="removeTag(tag)"
                >
                  {{ tag }}
                </n-tag>
              </n-space>
              <n-input
                v-model:value="newTag"
                placeholder="输入标签后按回车添加"
                style="width: 200px"
                @keydown.enter.prevent="addTag"
              />
            </n-space>
            <div class="popular-tags">
              <span class="popular-label">热门标签：</span>
              <n-tag
                v-for="tag in popularTags"
                :key="tag"
                size="small"
                :bordered="false"
                @click="selectPopularTag(tag)"
              >
                {{ tag }}
              </n-tag>
            </div>
          </div>
        </n-form-item>

        <!-- 附件上传 -->
        <n-form-item label="上传附件">
          <n-upload
            action="/api/admin/FileUploadServer/uploadFile"
            :headers="headers"
            :data="{ direName: 'forum' }"
            :max="5"
            :file-list="fileList"
            @change="handleFileChange"
            @remove="handleFileRemove"
          >
            <n-button>
              <template #icon>
                <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloudUploadOutline /></NIcon></n-icon>
              </template>
              上传附件
            </n-button>
          </n-upload>
          <n-text depth="3" style="font-size: 12px; display: block; margin-top: 8px">
            支持上传图片、PDF、Word、Excel 等文件，单个文件不超过 20MB
          </n-text>
        </n-form-item>

        <!-- 其他设置 -->
        <n-divider />
        <div class="extra-settings">
          <n-form-item label="可见范围">
            <n-radio-group v-model:value="formData.visibility">
              <n-space>
                <n-radio value="public">
                  <n-space>
                    <n-icon size="16" aria-hidden="true"><Icon icon="ion:-earth-outline" aria-hidden="true" /></n-icon>
                    公开
                  </n-space>
                </n-radio>
                <n-radio value="followers">
                  <n-space>
                    <n-icon size="16" aria-hidden="true"><NIcon aria-hidden="true"><PeopleOutline /></NIcon></n-icon>
                    仅粉丝
                  </n-space>
                </n-radio>
                <n-radio value="private">
                  <n-space>
                    <n-icon size="16" aria-hidden="true"><NIcon aria-hidden="true"><LockClosedOutline /></NIcon></n-icon>
                    私密
                  </n-space>
                </n-radio>
              </n-space>
            </n-radio-group>
          </n-form-item>

          <n-form-item label="评论设置">
            <n-switch v-model:value="formData.allowComment" />
            <n-text style="margin-left: 12px">
              {{ formData.allowComment ? '允许评论' : '禁止评论' }}
            </n-text>
          </n-form-item>
        </div>
      </n-form>

      <template #footer>
        <div class="form-footer">
          <n-space>
            <n-button @click="handleSaveDraft" :loading="draftLoading">
              <template #icon>
                <n-icon aria-hidden="true"><Icon icon="ion:-save-outline" aria-hidden="true" /></n-icon>
              </template>
              保存草稿
            </n-button>
            <n-button @click="goBack">
              取消
            </n-button>
          </n-space>
          <n-button type="primary" @click="handlePublish" :loading="publishLoading">
            <template #icon>
              <n-icon aria-hidden="true"><Icon icon="ion:-send-outline" aria-hidden="true" /></n-icon>
            </template>
            {{ isEdit ? '保存修改' : '立即发布' }}
          </n-button>
        </div>
      </template>
    </n-card>

    <!-- Markdown 帮助弹窗 -->
    <n-modal v-model:show="markdownHelpVisible" preset="card" title="Markdown 语法帮助" style="width: 600px">
      <n-space vertical>
        <div class="markdown-help-item">
          <n-text strong>标题</n-text>
          <n-code># 一级标题</n-code>
          <n-code>## 二级标题</n-code>
        </div>
        <div class="markdown-help-item">
          <n-text strong>加粗 / 斜体</n-text>
          <n-code>**加粗**</n-code>
          <n-code>*斜体*</n-code>
        </div>
        <div class="markdown-help-item">
          <n-text strong>链接 / 图片</n-text>
          <n-code>[链接文字](url)</n-code>
          <n-code>![图片描述](image-url)</n-code>
        </div>
        <div class="markdown-help-item">
          <n-text strong>代码块</n-text>
          <n-code>```javascript</n-code>
          <n-code>const name = 'Vue';</n-code>
          <n-code>```</n-code>
        </div>
        <div class="markdown-help-item">
          <n-text strong>列表</n-text>
          <n-code>- 项目一</n-code>
          <n-code>- 项目二</n-code>
        </div>
      </n-space>
    </n-modal>

    <!-- 预览弹窗 -->
    <n-modal v-model:show="previewVisible" preset="card" title="帖子预览" style="width: 900px; max-width: 95vw">
      <div class="preview-content" v-html="previewContent"></div>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useMessage } from 'naive-ui';
import Vue from 'vue';
import {
  NButton, NIcon, NCard, NForm, NFormItem, NInput, NSelect,
  NSpace, NTag, NUpload, NText, NDivider, NFormItemGi,
  NRadio, NRadioGroup, NSwitch, NGrid, NGi, NModal, NCode
} from 'naive-ui';
import {
  CreateOutline,
  PeopleOutline,
  CloudUploadOutline,
  LockClosedOutline,
  ArrowBackOutline
} from '@vicons/ionicons5';;;
import { ACCESS_TOKEN } from '@/store/mutation-types';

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
const isEdit = computed(() => !!postId.value);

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

const popularTags = ['Vue', 'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Docker', '微服务', '数据库', '前端工程化'];

const headers = {
  userAccessToken: Vue.ls.get(ACCESS_TOKEN) as string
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
  let html = content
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
  color: #333;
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
  border-top: 1px dashed #eee;
}

.popular-label {
  font-size: 12px;
  color: #999;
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
  color: #333;
  max-height: 600px;
  overflow-y: auto;
}

.preview-content :deep(h1) {
  font-size: 24px;
  font-weight: 700;
  margin: 24px 0 16px;
  color: #333;
}

.preview-content :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 20px 0 12px;
  color: #333;
}

.preview-content :deep(h3) {
  font-size: 18px;
  font-weight: 600;
  margin: 16px 0 8px;
  color: #333;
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
  font-family: 'Fira Code', Consolas, monospace;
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
