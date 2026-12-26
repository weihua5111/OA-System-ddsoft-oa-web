<script setup lang="ts">
/**
 * 微博/微播发布页面
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { request } from '@/service/request';
import type { CommunityWeiboPublishDTO } from '@/service/api/community/types';
import TagSelector from './components/TagSelector.vue';

// 20261226 p04：service 层未导出 fetchWeiboPublish（见分区汇报），按 /community/weibo/publish
// 约定在视图内补类型化适配，返回新微博 ID 以跳转详情。
async function fetchWeiboPublish(data: CommunityWeiboPublishDTO) {
  const { data: id, error } = await request<string | number>({
    url: '/community/weibo/publish',
    method: 'post',
    data
  });
  if (error || id === null) throw error ?? new Error('微博发布失败');
  return id;
}

defineOptions({ name: 'CommunityMicroblogPublish' });

const router = useRouter();
const submitting = ref(false);
const contentLength = ref(0);
const maxContentLength = 2000;

// 标签选择
const tagSelectorVisible = ref(false);
const selectedTags = ref<string[]>([]);

// 话题输入
const topicInputVisible = ref(false);
const topicInput = ref('');
const selectedTopic = ref<{ id: string; name: string } | null>(null);

// @ 提及
const atInputVisible = ref(false);
const atInput = ref('');
const selectedAtUsers = ref<{ id: string; name: string }[]>([]);

// 位置
const locationVisible = ref(false);
const locationText = ref('');

// 栏目分类
const categoryVisible = ref(false);
const selectedCategory = ref('');
const categoryList = ref<{ id: string; name: string }[]>([
  { id: 'work', name: '工作' },
  { id: 'life', name: '生活' },
  { id: 'study', name: '学习' },
  { id: 'share', name: '分享' }
]);

// 图片列表（最多9张）
const imageList = ref<{ url: string; file?: File }[]>([]);
const uploadLoading = ref(false);

// 视频
const videoUrl = ref('');
const videoInputVisible = ref(false);
const videoFile = ref<File | null>(null);

// 转发原微博ID
const forwardId = ref<string | number | undefined>((router.currentRoute.value.query.forwardId as string) || undefined);
const forwardContent = ref<string | undefined>((router.currentRoute.value.query.forwardContent as string) || undefined);

// 转发评论
const forwardComment = ref('');

const formData = reactive<CommunityWeiboPublishDTO>({
  content: '',
  imageUrls: '',
  videoUrl: '',
  topicId: '',
  topicName: '',
  atUserIds: '',
  atUserNames: '',
  location: '',
  forwardId: forwardId.value
});

const contentInput = ref<HTMLTextAreaElement | null>(null);
const imageInput = ref<HTMLInputElement | null>(null);
const videoInput = ref<HTMLInputElement | null>(null);

function handleContentInput(e: Event) {
  const target = e.target as HTMLTextAreaElement;
  contentLength.value = target.value.length;
  formData.content = target.value;
}

function insertText(text: string) {
  const textarea = contentInput.value;
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const value = textarea.value;
  textarea.value = value.substring(0, start) + text + value.substring(end);
  formData.content = textarea.value;
  contentLength.value = textarea.value.length;
  textarea.focus();
}

function addTopic() {
  if (!topicInput.value.trim()) return;
  selectedTopic.value = {
    id: '',
    name: topicInput.value.trim()
  };
  formData.topicId = '';
  formData.topicName = `#${topicInput.value.trim()}#`;
  topicInputVisible.value = false;
  topicInput.value = '';
  insertText(formData.topicName);
}

function removeTopic() {
  selectedTopic.value = null;
  formData.topicId = '';
  formData.topicName = '';
}

function addAtUser() {
  if (!atInput.value.trim()) return;
  selectedAtUsers.value.push({
    id: '',
    name: atInput.value.trim()
  });
  const atText = `@${atInput.value.trim()} `;
  formData.atUserNames = selectedAtUsers.value.map(u => u.name).join(',');
  atInputVisible.value = false;
  atInput.value = '';
  insertText(atText);
}

function removeAtUser(index: number) {
  selectedAtUsers.value.splice(index, 1);
  formData.atUserNames = selectedAtUsers.value.map(u => u.name).join(',');
}

function handleLocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      pos => {
        locationText.value = `${pos.coords.latitude.toFixed(2)},${pos.coords.longitude.toFixed(2)}`;
        formData.location = locationText.value;
      },
      () => {
        locationText.value = '未知位置';
        formData.location = locationText.value;
      }
    );
  } else {
    locationText.value = '未知位置';
    formData.location = locationText.value;
  }
}

function handleRemoveLocation() {
  locationText.value = '';
  formData.location = '';
}

// 打开标签选择器
function openTagSelector() {
  tagSelectorVisible.value = true;
}

// 选择栏目
function selectCategory(category: { id: string; name: string }) {
  selectedCategory.value = category.id;
  categoryVisible.value = false;
}

// 清除栏目
function clearCategory() {
  selectedCategory.value = '';
}

// 标签变化
function handleTagsChange(tags: { id: string | number; title: string }[]) {
  // 可以将标签添加到内容中
  if (tags.length > 0) {
    const tagText = tags.map(t => `#${t.title}#`).join(' ');
    insertText(` ${tagText}`);
  }
}

async function handleImageUpload(e: Event) {
  const target = e.target as HTMLInputElement;
  const files = target.files;
  if (!files) return;
  if (imageList.value.length + files.length > 9) {
    window.$message.warning('最多只能上传9张图片');
    return;
  }
  uploadLoading.value = true;
  try {
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      imageList.value.push({ url, file });
    }
  } finally {
    uploadLoading.value = false;
    target.value = '';
  }
}

function removeImage(index: number) {
  const removed = imageList.value.splice(index, 1);
  if (removed[0]?.url.startsWith('blob:')) {
    URL.revokeObjectURL(removed[0].url);
  }
}

async function handleVideoUpload(e: Event) {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  if (videoFile.value) {
    URL.revokeObjectURL(URL.createObjectURL(videoFile.value));
  }
  videoFile.value = file;
  videoUrl.value = URL.createObjectURL(file);
  videoInputVisible.value = false;
  target.value = '';
}

function removeVideo() {
  if (videoUrl.value.startsWith('blob:')) {
    URL.revokeObjectURL(videoUrl.value);
  }
  videoFile.value = null;
  videoUrl.value = '';
  formData.videoUrl = '';
}

async function handleSubmit() {
  if (!formData.content.trim()) {
    window.$message.warning('请输入动态内容');
    return;
  }
  if (contentLength.value > maxContentLength) {
    window.$message.warning('内容不能超过2000字');
    return;
  }

  submitting.value = true;
  try {
    formData.imageUrls = JSON.stringify(imageList.value.map(i => i.url));
    formData.atUserIds = selectedAtUsers.value
      .map(u => u.id)
      .filter(Boolean)
      .join(',');
    formData.atUserNames = selectedAtUsers.value.map(u => u.name).join(',');

    const id = await fetchWeiboPublish(formData);
    window.$message.success('发布成功');
    router.push(`/community/microblog/detail/${id}`);
  } catch {
    window.$message.error('发布失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  router.back();
}
</script>

<template>
  <div class="microblog-publish">
    <NCard title="发布动态" class="publish-card">
      <!-- 内容输入区 -->
      <div class="content-area">
        <textarea
          ref="contentInput"
          :value="formData.content"
          class="content-textarea"
          placeholder="分享新鲜事... (支持 @提及 #话题#)"
          :maxlength="maxContentLength"
          @input="handleContentInput"
        ></textarea>
        <div class="content-footer">
          <span class="char-count" :class="{ 'over-limit': contentLength > maxContentLength }">
            {{ contentLength }} / {{ maxContentLength }}
          </span>
        </div>
      </div>

      <!-- 富文本工具栏 -->
      <div class="toolbar">
        <div class="toolbar-left">
          <!-- 图片 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <div
                class="tool-btn"
                role="button"
                tabindex="0"
                @click="imageInput?.click()"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <icon-park-outline-pic />
                <span>图片</span>
                <input
                  ref="imageInput"
                  type="file"
                  accept="image/*"
                  multiple
                  style="display: none"
                  @change="handleImageUpload"
                />
              </div>
            </template>
            <span>上传图片（最多9张）</span>
          </NTooltip>

          <!-- 视频 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <div
                class="tool-btn"
                role="button"
                tabindex="0"
                @click="videoInput?.click()"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <icon-park-outline-video-two />
                <span>视频</span>
                <input
                  ref="videoInput"
                  type="file"
                  accept="video/*"
                  style="display: none"
                  @change="handleVideoUpload"
                />
              </div>
            </template>
            <span>上传视频</span>
          </NTooltip>

          <!-- 话题 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <div
                class="tool-btn"
                role="button"
                tabindex="0"
                @click="topicInputVisible = !topicInputVisible"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <icon-park-outline-hashtag />
                <span>话题</span>
              </div>
            </template>
            <span>添加话题</span>
          </NTooltip>

          <!-- @ 提及 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <div
                class="tool-btn"
                role="button"
                tabindex="0"
                @click="atInputVisible = !atInputVisible"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <icon-park-outline-at-sign />
                <span>@提及</span>
              </div>
            </template>
            <span>提及用户</span>
          </NTooltip>

          <!-- 位置 -->
          <NTooltip trigger="hover">
            <template #trigger>
              <div
                class="tool-btn"
                role="button"
                tabindex="0"
                @click="handleLocation"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <icon-park-outline-location />
                <span>位置</span>
              </div>
            </template>
            <span>添加位置</span>
          </NTooltip>
        </div>
      </div>

      <!-- 已选标签展示 -->
      <div class="selected-tags">
        <!-- 话题标签 -->
        <NTag v-if="selectedTopic" closable type="warning" class="tag-item" @close="removeTopic">
          #{{ selectedTopic.name }}#
        </NTag>

        <!-- @ 提及标签 -->
        <NTag
          v-for="(user, idx) in selectedAtUsers"
          :key="idx"
          closable
          type="info"
          class="tag-item"
          @close="removeAtUser(idx)"
        >
          @{{ user.name }}
        </NTag>

        <!-- 位置标签 -->
        <NTag v-if="locationText" closable type="default" class="tag-item" @close="handleRemoveLocation">
          📍 {{ locationText }}
        </NTag>
      </div>

      <!-- 弹出输入框 -->
      <div v-if="topicInputVisible || atInputVisible" class="popup-input">
        <NInputGroup v-if="topicInputVisible">
          <NInput v-model:value="topicInput" placeholder="输入话题名称" @keyup.enter="addTopic" />
          <NButton type="primary" @click="addTopic">添加</NButton>
        </NInputGroup>
        <NInputGroup v-else-if="atInputVisible">
          <NInput v-model:value="atInput" placeholder="输入用户名" @keyup.enter="addAtUser" />
          <NButton type="primary" @click="addAtUser">添加</NButton>
        </NInputGroup>
      </div>

      <!-- 图片预览区 -->
      <div v-if="imageList.length > 0" class="image-preview-area">
        <div class="preview-title">已上传图片（{{ imageList.length }}/9）</div>
        <NSpace>
          <div v-for="(img, idx) in imageList" :key="idx" class="preview-image-wrapper">
            <NImage :src="img.url" width="80" height="80" object-fit="cover" />
            <div
              class="remove-btn"
              role="button"
              tabindex="0"
              @click="removeImage(idx)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <icon-park-outline-close />
            </div>
          </div>
        </NSpace>
      </div>

      <!-- 视频预览区 -->
      <div v-if="videoUrl" class="video-preview-area">
        <div class="preview-title">已上传视频</div>
        <div class="video-wrapper">
          <video :src="videoUrl" controls width="240" height="160" />
          <div
            class="remove-btn video-remove"
            role="button"
            tabindex="0"
            @click="removeVideo"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <icon-park-outline-close />
          </div>
        </div>
      </div>

      <!-- 转发内容展示 -->
      <div v-if="forwardId && forwardContent" class="forward-preview">
        <div class="forward-label">
          <icon-park-outline-share-one />
          转发动态
        </div>
        <div class="forward-text">{{ forwardContent }}</div>
      </div>

      <!-- 提交按钮 -->
      <template #footer>
        <div class="form-footer">
          <NSpace>
            <NButton @click="handleCancel">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              :disabled="!formData.content.trim() || contentLength > maxContentLength"
              @click="handleSubmit"
            >
              发布动态
            </NButton>
          </NSpace>
        </div>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.microblog-publish {
  padding: 16px;
  max-width: 680px;
  margin: 0 auto;
}

.publish-card {
  border-radius: 12px;
}

.content-area {
  margin-bottom: 12px;
}

.content-textarea {
  width: 100%;
  min-height: 160px;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  font-size: 15px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s;
  background: var(--n-color);
  color: var(--n-text-color);
  font-family: inherit;
  box-sizing: border-box;
}

.content-textarea:focus {
  border-color: var(--n-primary-color);
}

.content-textarea::placeholder {
  color: var(--n-text-color-3);
}

.content-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

.char-count {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.char-count.over-limit {
  color: #f43f5e;
}

.toolbar {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-top: 1px solid var(--n-border-color);
  border-bottom: 1px solid var(--n-border-color);
  margin-bottom: 12px;
}

.toolbar-left {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.tool-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  color: var(--n-text-color-2);
  transition:
    background-color 0.2s,
    color 0.2s;
  user-select: none;
}

.tool-btn:hover {
  background-color: var(--n-color-hover);
  color: var(--n-primary-color);
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.tag-item {
  font-size: 13px;
}

.popup-input {
  margin-bottom: 12px;
}

.image-preview-area,
.video-preview-area {
  margin-bottom: 12px;
  padding: 12px;
  background: var(--n-color-target);
  border-radius: 8px;
}

.preview-title {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 8px;
}

.preview-image-wrapper {
  position: relative;
  display: inline-block;
  border-radius: 6px;
  overflow: hidden;
}

.remove-btn {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 20px;
  height: 20px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: white;
  font-size: 12px;
}

.video-wrapper {
  position: relative;
  display: inline-block;
}

.video-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 28px;
  height: 28px;
  background: rgba(0, 0, 0, 0.6);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: white;
}

.forward-preview {
  background: var(--n-color-target);
  border-radius: 8px;
  padding: 12px;
  border-left: 3px solid var(--n-primary-color);
  margin-bottom: 12px;
}

.forward-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 6px;
}

.forward-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  line-height: 1.5;
}

.form-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
