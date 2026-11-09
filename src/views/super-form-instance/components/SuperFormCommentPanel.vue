<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例的「评论」面板
 * <p>
 * 上半部分评论列表，下半部分发表评论区。
 * <p>
 * 附件上传走系统的**统一附件上传接口**（{@code /admin/file_upload/direct}），
 * 拿到 fileHref（相对路径，如 /form/2026-11/xxx.png）与文件名一起存进评论体，
 * 由后端随评论一起落库——评论表没有独立的附件表。
 * <p>
 * 能否评论由 props.canComment 决定：没有权限时只读展示，不渲染输入区。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NAvatar, NButton, NEmpty, NInput, NSelect, NSpace, NSpin, NTag, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  createSuperFormComment,
  deleteSuperFormComment,
  fetchSuperFormComments,
  uploadSuperFormAttachment
} from '@/service/api/superFormCollab';
import type { SuperFormComment, SuperFormCommentAttachmentPayload } from '@/service/api/superFormCollab';
import { getLoginUser } from '@/utils/sso';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = defineProps<{
  /** 实例 ID */
  instanceId: string;
  /** 当前用户是否可评论 */
  canComment: boolean;
  /** 评论标签下拉选项（来自配置） */
  tags?: string[];
}>();

const emit = defineEmits<{
  (e: 'updated'): void;
}>();

defineOptions({ name: 'SuperFormCommentPanel' });

/** UserSelector 选中的人员结构（UserSelector 未导出该类型，这里按其契约本地声明） */
interface UserItem {
  id: string | number;
  name: string;
  photo?: string;
  dept?: string;
}

const message = useMessage();

/* ===================== 列表 ===================== */

const loading = ref(false);
const comments = ref<SuperFormComment[]>([]);

async function loadComments() {
  if (!props.instanceId) return;
  loading.value = true;
  try {
    const { data, error } = await fetchSuperFormComments(props.instanceId);
    if (error) {
      message.error(error.message || '评论加载失败');
      return;
    }
    comments.value = data ?? [];
  } catch {
    // 业务失败会被请求封装 re-throw，落到这里
    message.error('评论加载失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.instanceId,
  () => loadComments(),
  { immediate: true }
);

/**
 * 20261108-chenweihua：只有自己发的评论才给删除按钮。
 * <p>
 * 当前登录人 ID 从 SSO 本地资料取：后端把创建人写在 createBy 上，
 * 字符串化后比较（后端 ID 是雪花 ID 的字符串形式）。
 */
const currentUserId = computed(() => String(getLoginUser()?.userId ?? ''));

function canDelete(comment: SuperFormComment) {
  return Boolean(currentUserId.value) && String(comment.createBy) === currentUserId.value;
}

async function handleDelete(comment: SuperFormComment) {
  try {
    const { error } = await deleteSuperFormComment(props.instanceId, comment.id);
    if (error) {
      message.error(error.message || '删除评论失败');
      return;
    }
    message.success('评论已删除');
    await loadComments();
    emit('updated');
  } catch {
    message.error('删除评论失败');
  }
}

/* ===================== 发表区 ===================== */

const content = ref('');
const tag = ref<string | null>(null);
const mentioning = ref<UserItem[]>([]);
const attachments = ref<SuperFormCommentAttachmentPayload[]>([]);
/** NUpload 的文件列表（受控）：上传完成后把该条摘掉，避免重复提交 */
const fileList = ref<UploadFileInfo[]>([]);
/** 已经上传过的文件 ID：NUpload 的 change 事件在状态变化时也会触发，靠它避免重复上传 */
const uploadedFileIds = new Set<string>();
const submitting = ref(false);
const uploading = ref(false);

const tagOptions = computed(() => (props.tags ?? []).map(item => ({ label: item, value: item })));

/** @ 人员：按钮 → 选择器 → 以标签展示，可单个移除 */
const selectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openSelector() {
  selectorRef.value?.show();
}

function onUserConfirm(users: UserItem[]) {
  if (!users?.length) return;
  const exists = new Set(mentioning.value.map(item => String(item.id)));
  mentioning.value = [...mentioning.value, ...users.filter(item => !exists.has(String(item.id)))];
}

function removeMention(id: string | number) {
  mentioning.value = mentioning.value.filter(item => String(item.id) !== String(id));
}

/**
 * 20261108-chenweihua：附件上传。
 * <p>
 * NUpload 关掉自动上传（default-upload=false），文件选中后由 change 事件取出，
 * 手动走统一文件接口，成功后把 { name, url, size } 收进待提交列表。
 * <p>
 * naive-ui 的 change 事件在文件状态变化时也会再次触发，故用 uploadedFileIds 记住
 * 已上传过的文件 ID，避免同一个文件被上传并提交两次。
 */
async function handleUploadChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const fileInfo = options.file;
  const rawFile = fileInfo.file;
  if (!rawFile) return;
  if (uploadedFileIds.has(fileInfo.id)) return;
  uploadedFileIds.add(fileInfo.id);
  uploading.value = true;
  try {
    const url = await uploadSuperFormAttachment(rawFile);
    attachments.value = [...attachments.value, { name: fileInfo.name || rawFile.name, url, size: rawFile.size }];
    // 20261108-chenweihua：把状态改成 finished，naive-ui 才不会把它当成待上传项反复触发 change
    fileList.value = options.fileList.map(item =>
      item.id === fileInfo.id ? { ...item, status: 'finished' as const, url } : item
    );
    message.success('附件上传成功');
  } catch (error: any) {
    // 20261109-chenweihua：把后端返回的真实原因带出来。
    // 原来只写「附件上传失败」，用户和排查的人都不知道是接口不通、字段名不对还是被安全校验拦了。
    message.error(error?.message || '附件上传失败');
    // 20261108-chenweihua：上传失败的文件要从待上传列表里摘掉，否则会一直显示在上传框里
    fileList.value = options.fileList.filter(item => item.id !== fileInfo.id);
  } finally {
    uploading.value = false;
  }
}

function removeAttachment(index: number) {
  const target = attachments.value[index];
  if (!target) return;
  attachments.value = attachments.value.filter((_, idx) => idx !== index);
  // 20261108-chenweihua：上传框里的条目也要一并摘掉，否则下次选文件时它又冒出来
  fileList.value = fileList.value.filter(item => item.url !== target.url);
}

async function handleSubmit() {
  const text = content.value.trim();
  if (!text) {
    message.warning('请输入评论内容');
    return;
  }
  submitting.value = true;
  try {
    const { error } = await createSuperFormComment(props.instanceId, {
      content: text,
      mentionIds: mentioning.value.map(item => String(item.id)),
      attachments: attachments.value,
      tag: tag.value || undefined
    });
    if (error) {
      message.error(error.message || '发表评论失败');
      return;
    }
    message.success('评论成功');
    content.value = '';
    tag.value = null;
    mentioning.value = [];
    attachments.value = [];
    fileList.value = [];
    uploadedFileIds.clear();
    await loadComments();
    emit('updated');
  } catch {
    message.error('发表评论失败');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="super-form-comment-panel">
    <!-- 评论列表 -->
    <NSpin :show="loading">
      <div class="comment-panel__list">
        <NEmpty v-if="!comments.length && !loading" description="还没有评论" size="small" />
        <div v-for="comment in comments" :key="comment.id" class="comment-item">
          <NAvatar round size="small">{{ comment.createName?.slice(0, 1) }}</NAvatar>
          <div class="comment-item__body">
            <div class="comment-item__head">
              <span class="comment-item__name">{{ comment.createName }}</span>
              <span class="comment-item__time">{{ comment.createTime }}</span>
              <NTag v-if="comment.tag" size="small" type="info" round>{{ comment.tag }}</NTag>
              <NButton v-if="canDelete(comment)" text type="error" size="tiny" @click="handleDelete(comment)">
                删除
              </NButton>
            </div>
            <div class="comment-item__content">{{ comment.content }}</div>

            <!-- @ 的人员：正文下方以 @姓名 展示 -->
            <NSpace v-if="comment.mentionNames?.length" :size="4" class="comment-item__mentions">
              <NTag v-for="name in comment.mentionNames" :key="name" size="small" round type="primary">
                @{{ name }}
              </NTag>
            </NSpace>

            <!-- 附件：点开新窗口 -->
            <NSpace v-if="comment.attachments?.length" :size="8" class="comment-item__attachments">
              <a
                v-for="file in comment.attachments"
                :key="file.url"
                :href="file.url"
                target="_blank"
                rel="noopener noreferrer"
                class="comment-item__attachment"
              >
                {{ file.name }}
              </a>
            </NSpace>
          </div>
        </div>
      </div>
    </NSpin>

    <!-- 发表区 -->
    <div class="comment-panel__editor">
      <template v-if="canComment">
        <NInput
          :value="content"
          type="textarea"
          placeholder="说点什么…"
          :autosize="{ minRows: 3, maxRows: 8 }"
          @update:value="content = $event"
        />

        <NSpace :size="8" align="center" class="comment-panel__toolbar">
          <NSelect
            v-if="tagOptions.length"
            :value="tag"
            :options="tagOptions"
            placeholder="标签"
            clearable
            size="small"
            class="comment-panel__tag"
            @update:value="tag = $event"
          />
          <NButton size="small" @click="openSelector">@ 人员</NButton>
          <NUpload
            :default-upload="false"
            :file-list="fileList"
            :show-file-list="false"
            multiple
            @change="handleUploadChange"
          >
            <NButton size="small" :loading="uploading">附件</NButton>
          </NUpload>
        </NSpace>

        <NSpace v-if="mentioning.length" :size="4" class="comment-panel__mentions">
          <NTag
            v-for="item in mentioning"
            :key="String(item.id)"
            size="small"
            round
            closable
            type="primary"
            @close="removeMention(item.id)"
          >
            @{{ item.name }}
          </NTag>
        </NSpace>

        <NSpace v-if="attachments.length" :size="8" class="comment-panel__attachments">
          <NTag
            v-for="(file, index) in attachments"
            :key="file.url"
            size="small"
            round
            closable
            @close="removeAttachment(index)"
          >
            {{ file.name }}
          </NTag>
        </NSpace>

        <div class="comment-panel__submit">
          <NButton type="primary" size="small" :loading="submitting" @click="handleSubmit">发表评论</NButton>
        </div>
      </template>

      <NAlert v-else type="info" :show-icon="true" title="你没有评论权限" />
    </div>

    <!-- 20261108-chenweihua：选择器弹在面板之上，需要更高的 z-index -->
    <UserSelector ref="selectorRef" :limit="0" :z-index="3000" @confirm="onUserConfirm" />
  </div>
</template>

<style scoped>
.super-form-comment-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}
.comment-panel__list {
  max-height: 420px;
  overflow: auto;
}
.comment-item {
  display: flex;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line-color);
}
.comment-item__body {
  flex: 1;
  min-width: 0;
}
.comment-item__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.comment-item__name {
  font-size: 13px;
  font-weight: 600;
}
.comment-item__time {
  font-size: 12px;
  opacity: 0.6;
}
.comment-item__content {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
.comment-item__mentions,
.comment-item__attachments {
  margin-top: 6px;
}
.comment-item__attachment {
  font-size: 12px;
  color: rgb(var(--primary-color, 0 122 255));
}
.comment-panel__editor {
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.comment-panel__toolbar,
.comment-panel__mentions,
.comment-panel__attachments {
  margin-top: 8px;
}
.comment-panel__tag {
  width: 160px;
}
.comment-panel__submit {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
}
</style>
