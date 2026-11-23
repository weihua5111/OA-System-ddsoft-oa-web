<script setup lang="ts">
/**
 * 任务详情 - 评论记录（两级回复，免审核）
 *
 * 20261123-chenweihua：参照信息平台文章评论区（InfoArticleReplies.vue）做同一套交互，
 * 但任务评论**不做审核** —— 发表即可见，没有 auditStatus / 审核按钮。
 * 权限口径（前端只收口入口，真正的越权拦截在后端 Service）：
 * - 置顶 / 加精：管理员；
 * - 采纳：任务创建人或管理员；
 * - 删除：本人或管理员（一级评论级联删子回复）。
 * 失败口径：crms 的 request 包装对业务失败已 throw 并冒到全局提示，
 * 这里 catch 住只为中断后续逻辑，不重复弹错误。
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NEmpty, NIcon, NInput, NPopover, NSpin, NTag, NUpload, useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  acceptCrmTaskComment,
  addCrmTaskComment,
  eliteCrmTaskComment,
  fetchCrmTaskCommentPage,
  likeCrmTaskComment,
  removeCrmTaskComment,
  topCrmTaskComment
} from '@/service/api/crms';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import type { CrmTaskComment } from '@/types/api/crms';
import { formatCrmDateTime } from '@/views/crms/utils/format';

/** 组件入参 */
interface Props {
  /** 任务ID */
  taskId: string;
  /** 任务创建人ID，用于判断能否采纳评论 */
  creatorId?: string;
}

const props = withDefaults(defineProps<Props>(), { creatorId: '' });

defineOptions({ name: 'TaskCommentPanel' });

const message = useMessage();
const auth = useAuth();
const authStore = useAuthStore();

const commentList = ref<CrmTaskComment[]>([]);
const commentTotal = ref(0);
const pageNo = ref(1);
const pageSize = 20;
const loading = ref(false);

/** 发表/回复输入态 */
const content = ref('');
const placeholder = ref('友善评论，理性发言');
const parentReplyId = ref('');
const parentReplyName = ref('');
const submitting = ref(false);

/** 待发表附件：先暂存，发表成功才随 fileUrls 落库；页面上以 chip 展示，可单个移除 */
interface CommentAttachment {
  name: string;
  url: string;
}

const attachments = ref<CommentAttachment[]>([]);
const uploading = ref(false);

/**
 * 解析评论附件：后端存 JSON 数组文本，元素兼容 {name,url} 与纯 URL 字符串；
 * 解析失败/字段缺失一律按无附件处理，脏数据不能让整个评论区渲染报错。
 * 用 WeakMap 按评论对象缓存，避免模板每次渲染都 JSON.parse。
 */
const attachmentCache = new WeakMap<CrmTaskComment, CommentAttachment[]>();

function commentAttachments(item: CrmTaskComment): CommentAttachment[] {
  const cached = attachmentCache.get(item);
  if (cached) return cached;

  let list: CommentAttachment[] = [];
  if (item.fileUrls) {
    try {
      const parsed: unknown = JSON.parse(item.fileUrls);
      if (Array.isArray(parsed)) {
        list = parsed
          .map((entry: unknown) => {
            if (typeof entry === 'string') {
              return { name: entry.split('/').pop() || '附件', url: entry };
            }
            const obj = entry as { name?: string; fileName?: string; url?: string; fileUrl?: string };
            return {
              name: obj?.name || obj?.fileName || obj?.url?.split('/').pop() || '附件',
              url: obj?.url || obj?.fileUrl || ''
            };
          })
          .filter(entry => Boolean(entry.url));
      }
    } catch {
      list = [];
    }
  }
  attachmentCache.set(item, list);
  return list;
}

/** 新窗口打开评论附件（与任务附件同口径：统一上传返回的地址直接打开） */
function openCommentAttachment(att: CommentAttachment) {
  window.open(att.url, '_blank');
}

/** 上传评论附件：成功仅暂存到本次评论，发表时统一提交 */
async function handleAttachmentUpload({ file, onFinish, onError }: UploadCustomRequestOptions) {
  if (!file.file) {
    onError();
    return;
  }
  uploading.value = true;
  try {
    // 与任务附件同走统一文件接口的 crm 目录，避免两套目录/权限口径
    const uploaded = await uploadFile(file.file, 'crm');
    const info = (Array.isArray(uploaded) ? uploaded[0] : uploaded) as Partial<FileInfo> | undefined;
    if (!info?.fileHref) throw new Error('上传未返回文件地址');
    attachments.value.push({ name: info.fileName || file.name || '附件', url: info.fileHref });
    onFinish();
  } catch (error) {
    onError();
    message.error(error instanceof Error && error.message ? error.message : '附件上传失败');
  } finally {
    uploading.value = false;
  }
}

/** 移除待提交附件 */
function removeAttachment(index: number) {
  attachments.value.splice(index, 1);
}

/** 管理员才能置顶/加精；采纳限任务创建人或管理员 */
const canModerate = computed(() => auth.hasRole(['admin', 'superadmin']));
// userId 未加载完成时是 undefined，必须两边同时非空才比对，否则空串相等会把入口暴露给所有人
const currentUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));
const canAccept = computed(() => {
  if (canModerate.value) return true;
  return Boolean(currentUserId.value) && currentUserId.value === String(props.creatorId ?? '');
});

/** 删除入口：本人或管理员（后端同样校验） */
function canDelete(item: CrmTaskComment): boolean {
  if (canModerate.value) return true;
  return Boolean(currentUserId.value) && currentUserId.value === String(item.userId ?? '');
}

/** 加载更多按钮的显示条件：已取到的条数少于总数 */
const hasMore = computed(() => commentList.value.length > 0 && commentList.value.length < commentTotal.value);

async function loadComments(append = false) {
  if (!props.taskId) return;
  loading.value = true;
  try {
    const data = await fetchCrmTaskCommentPage(props.taskId, pageNo.value, pageSize);
    const list = data?.rows ?? [];
    commentList.value = append ? [...commentList.value, ...list] : list;
    commentTotal.value = Number(data?.total ?? 0);
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  } finally {
    loading.value = false;
  }
}

/** 任务切换（KeepAlive 下同一组件实例复用）时重置分页并重新拉取 */
watch(
  () => props.taskId,
  () => {
    pageNo.value = 1;
    commentList.value = [];
    commentTotal.value = 0;
    // 输入框草稿与待提交附件都属于当前任务，切换后必须清掉，避免串到另一个任务
    content.value = '';
    attachments.value = [];
    cancelReplyTarget();
    loadComments();
  },
  { immediate: true }
);

function loadMore() {
  if (loading.value || !hasMore.value) return;
  pageNo.value += 1;
  loadComments(true);
}

/** 开始回复某条（一级或二级都作为该一级的子回复） */
function startReply(item: CrmTaskComment, parent?: CrmTaskComment) {
  parentReplyId.value = String(parent?.id ?? item.id);
  parentReplyName.value = item.userName || '这位用户';
  placeholder.value = `回复 ${parentReplyName.value}：`;
}

function cancelReplyTarget() {
  parentReplyId.value = '';
  parentReplyName.value = '';
  placeholder.value = '友善评论，理性发言';
}

/** 发表评论 / 回复 */
async function submitComment() {
  const text = content.value.trim();
  if (!text) {
    message.warning('请输入内容');
    return;
  }
  submitting.value = true;
  try {
    await addCrmTaskComment(props.taskId, {
      replyId: parentReplyId.value || undefined,
      content: text,
      // 附件以 JSON 数组文本提交，后端原样存入 fe_crm_task_comment.file_urls
      fileUrls: attachments.value.length ? JSON.stringify(attachments.value) : undefined
    });
    message.success('已发表');
    content.value = '';
    attachments.value = [];
    cancelReplyTarget();
    pageNo.value = 1;
    await loadComments();
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 删除评论（本人或管理员，级联删子回复；后端鉴权，失败原因由请求层展示） */
async function handleDelete(item: CrmTaskComment) {
  try {
    await removeCrmTaskComment(item.id);
    message.success('已删除');
    pageNo.value = 1;
    await loadComments();
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  }
}

/** 点赞/取消点赞：后端返回 1=已赞 0=已取消 */
async function handleLike(item: CrmTaskComment) {
  try {
    const liked = Number(await likeCrmTaskComment(item.id)) === 1;
    item.isZan = liked ? '1' : '0';
    item.likeNum = Math.max(0, Number(item.likeNum ?? 0) + (liked ? 1 : -1));
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  }
}

/** 置顶/取消置顶 */
async function handleTop(item: CrmTaskComment) {
  const flag = item.topFlag === '1' ? '0' : '1';
  try {
    await topCrmTaskComment(item.id, flag);
    item.topFlag = flag;
    message.success(flag === '1' ? '已置顶' : '已取消置顶');
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  }
}

/** 加精/取消加精 */
async function handleElite(item: CrmTaskComment) {
  const flag = item.eliteFlag === '1' ? '0' : '1';
  try {
    await eliteCrmTaskComment(item.id, flag);
    item.eliteFlag = flag;
    message.success(flag === '1' ? '已加精' : '已取消加精');
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  }
}

/** 采纳/取消采纳最佳评论 */
async function handleAccept(item: CrmTaskComment) {
  const flag = item.isAcception === '1' ? '0' : '1';
  try {
    await acceptCrmTaskComment(item.id, flag);
    item.isAcception = flag;
    message.success(flag === '1' ? '已采纳' : '已取消采纳');
  } catch {
    // 20261123-chenweihua：请求层已冒泡。
  }
}
</script>

<template>
  <div class="task-comment">
    <div class="reply-title">评论记录（{{ commentTotal }}）</div>

    <div class="reply-input">
      <NInput v-model:value="content" type="textarea" :placeholder="placeholder" :rows="3" maxlength="500" show-count />
      <!-- 待提交附件 chip 单独成行（数量不固定，与操作同行会被挤压换行导致按钮错位） -->
      <div v-if="attachments.length" class="reply-attach-list reply-attach-list--pending">
        <span v-for="(att, index) in attachments" :key="att.url" class="reply-attach-chip">
          <NIcon><i class="i-ant-paper-clip-outlined" /></NIcon>
          <span class="reply-attach-name" :title="att.name">{{ att.name }}</span>
          <span class="reply-attach-remove" role="button" tabindex="0" @click="removeAttachment(index)">×</span>
        </span>
      </div>
      <div class="reply-input-actions">
        <span v-if="parentReplyId" class="reply-target">回复 {{ parentReplyName }}</span>
        <NButton v-if="parentReplyId" size="small" quaternary @click="cancelReplyTarget">取消</NButton>
        <NUpload :show-file-list="false" :custom-request="handleAttachmentUpload" multiple>
          <NButton size="small" quaternary :loading="uploading">添加附件</NButton>
        </NUpload>
        <NButton type="primary" size="small" :loading="submitting" @click="submitComment">发表评论</NButton>
      </div>
    </div>

    <NSpin :show="loading && commentList.length === 0">
      <NEmpty v-if="!commentList.length && !loading" description="暂无评论" />
      <div v-else class="reply-list">
        <div v-for="item in commentList" :key="item.id" class="reply-item">
          <NAvatar class="reply-avatar" :size="32" round>
            {{ (item.userName || '').charAt(0) }}
          </NAvatar>
          <div class="reply-main">
            <div class="reply-head">
              <NTag v-if="item.topFlag === '1'" type="warning" size="tiny">置顶</NTag>
              <NTag v-if="item.eliteFlag === '1'" type="success" size="tiny">精华</NTag>
              <NTag v-if="item.isAcception === '1'" type="info" size="tiny">已采纳</NTag>
              <span v-if="item.userName" class="reply-name">{{ item.userName }}</span>
              <span class="reply-time">{{ formatCrmDateTime(item.createTime) }}</span>
              <div class="reply-actions">
                <span
                  class="reply-action"
                  :class="{ 'reply-action-on': item.isZan === '1' }"
                  role="button"
                  tabindex="0"
                  @click="handleLike(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true">
                    <i :class="item.isZan === '1' ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
                  </NIcon>
                  {{ item.likeNum ?? 0 }}
                </span>
                <span class="reply-action" role="button" tabindex="0" @click="startReply(item)">回复</span>
                <span
                  v-if="canDelete(item)"
                  class="reply-action reply-action-danger"
                  role="button"
                  tabindex="0"
                  @click="handleDelete(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  删除
                </span>
                <NPopover v-if="canModerate || canAccept" trigger="click" placement="bottom-end">
                  <template #trigger>
                    <span class="reply-action">管理</span>
                  </template>
                  <div class="reply-manage-pop">
                    <NButton v-if="canAccept" size="tiny" quaternary block @click="handleAccept(item)">
                      {{ item.isAcception === '1' ? '取消采纳' : '采纳为最佳' }}
                    </NButton>
                    <template v-if="canModerate">
                      <NButton size="tiny" quaternary block @click="handleTop(item)">
                        {{ item.topFlag === '1' ? '取消置顶' : '置顶' }}
                      </NButton>
                      <NButton size="tiny" quaternary block @click="handleElite(item)">
                        {{ item.eliteFlag === '1' ? '取消加精' : '加精' }}
                      </NButton>
                    </template>
                  </div>
                </NPopover>
              </div>
            </div>
            <div class="reply-content">{{ item.content }}</div>

            <!-- 评论附件：点击新窗口下载/预览 -->
            <div v-if="commentAttachments(item).length" class="reply-attach-list reply-attach-list--inline">
              <span
                v-for="(att, index) in commentAttachments(item)"
                :key="index"
                class="reply-attach-chip"
                role="button"
                tabindex="0"
                @click="openCommentAttachment(att)"
              >
                <NIcon><i class="i-ant-paper-clip-outlined" /></NIcon>
                <span class="reply-attach-name" :title="att.name">{{ att.name }}</span>
              </span>
            </div>

            <!-- 二级回复 -->
            <div v-if="item.replyChildren?.length" class="sub-reply-list">
              <div v-for="sub in item.replyChildren" :key="sub.id" class="sub-reply-item">
                <span v-if="sub.userName" class="sub-reply-name">{{ sub.userName }}</span>
                ：
                <span class="sub-reply-content">{{ sub.content }}</span>
                <!-- 二级回复附件：与正文同一行，窄屏自动换行 -->
                <span
                  v-for="(att, index) in commentAttachments(sub)"
                  :key="index"
                  class="reply-attach-chip"
                  role="button"
                  tabindex="0"
                  @click="openCommentAttachment(att)"
                >
                  <NIcon><i class="i-ant-paper-clip-outlined" /></NIcon>
                  <span class="reply-attach-name" :title="att.name">{{ att.name }}</span>
                </span>
                <span class="sub-reply-time">{{ formatCrmDateTime(sub.createTime) }}</span>
                <span
                  class="sub-reply-action"
                  :class="{ 'reply-action-on': sub.isZan === '1' }"
                  role="button"
                  tabindex="0"
                  @click="handleLike(sub)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true">
                    <i :class="sub.isZan === '1' ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
                  </NIcon>
                  {{ sub.likeNum ?? 0 }}
                </span>
                <span class="sub-reply-action" role="button" tabindex="0" @click="startReply(sub, item)">回复</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="hasMore" class="load-more">
        <NButton :loading="loading" @click="loadMore">加载更多评论</NButton>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
/* 分区标题（嵌在详情页 section 内，不再自带分隔线） */
.reply-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.reply-input-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

/* naive-ui 的 .n-upload 根节点默认 width:100%，作为 flex 项会占满整行把按钮挤开，改回按内容取宽 */
.reply-input-actions .n-upload {
  width: auto;
}

/* 评论附件 chip（已上传/待提交共用） */
.reply-attach-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* 待提交附件：紧跟输入框下方，与下方操作行同留 8px */
.reply-attach-list--pending {
  margin-top: 8px;
}

.reply-attach-list--inline {
  margin-top: 6px;
}

.reply-attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 220px;
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--fill-2);
  font-size: 12px;
  line-height: 20px;
  color: var(--text-2);
  cursor: pointer;
}

.reply-attach-chip:hover {
  background: var(--hover-strong);
  color: rgb(var(--primary-color));
}

.reply-attach-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reply-attach-remove {
  flex-shrink: 0;
  color: var(--text-3);
  cursor: pointer;
}

.reply-attach-remove:hover {
  color: #d03050;
}

.reply-target {
  margin-right: auto;
  font-size: 13px;
  color: rgb(var(--primary-color));
}

.reply-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 16px;
}

.reply-item {
  display: flex;
  gap: 10px;
}

.reply-avatar {
  flex-shrink: 0;
  background: rgb(var(--primary-color));
}

.reply-main {
  flex: 1;
  min-width: 0;
}

.reply-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.reply-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.reply-time {
  font-size: 12px;
  color: var(--text-3);
}

.reply-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}

.reply-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
}

.reply-action:hover {
  color: rgb(var(--primary-color));
}

.reply-action-on {
  color: rgb(var(--primary-color));
}

.reply-action-danger:hover {
  color: #d03050;
}

.reply-content {
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-1);
  word-break: break-all;
}

.reply-manage-pop {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 120px;
}

.sub-reply-list {
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--rich-table-header-bg);
}

.sub-reply-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  font-size: 13px;
}

.sub-reply-name {
  color: rgb(var(--primary-color));
}

.sub-reply-content {
  color: var(--text-1);
  word-break: break-all;
}

.sub-reply-time {
  font-size: 12px;
  color: var(--text-3);
}

.sub-reply-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
}

.sub-reply-action:hover,
.sub-reply-action-on {
  color: rgb(var(--primary-color));
}

.load-more {
  margin-top: 16px;
  text-align: center;
}

/* ---------------------------------------------------------------------------
 * 深色主题适配（与 InfoArticleReplies 同口径）：
 * 亮色字面量不动，只在 html.dark 下用 global.css 令牌覆盖。
 * NInput / NButton / NTag / NPopover 自身的深色由 naive-ui darkTheme 负责。
 * --------------------------------------------------------------------------- */

/* 主文字：标题、昵称、正文（一级/二级） */
html.dark .reply-title,
html.dark .reply-name,
html.dark .reply-content,
html.dark .sub-reply-content {
  color: var(--text-1);
}

/* 弱文字：时间 */
html.dark .reply-time,
html.dark .sub-reply-time {
  color: var(--text-3);
}

/*
 * 操作项（点赞/回复/删除/管理）：html.dark 覆盖的特异性高于本组件的 :hover 规则与
 * .reply-action-on 已赞态，会同时吃掉悬停反馈和「已赞变蓝」，
 * 故用两次 :not() 只接管「未悬停且未点赞」的静态色。
 */
html.dark .reply-action:not(:hover):not(.reply-action-on),
html.dark .sub-reply-action:not(:hover):not(.reply-action-on) {
  color: var(--text-2);
}

/* 附件 chip：浅灰底 + 深灰字 → 三级填充；同理用 :not(:hover) 保住悬停加亮 */
html.dark .reply-attach-chip:not(:hover) {
  background: var(--fill-3);
  color: var(--text-2);
}

/* chip 悬停态：亮色是「比静置更深一档」，暗色同向走 --fill-2（比 --fill-3 深一档） */
html.dark .reply-attach-chip:hover {
  background: var(--fill-2);
}

/* chip 上的移除 × ：同样要避开 :hover 变红的特异性问题 */
html.dark .reply-attach-remove:not(:hover) {
  color: var(--text-3);
}

/* 二级回复区：浅灰底块 → 次级填充 */
html.dark .sub-reply-list {
  background: var(--fill-2);
}
</style>
