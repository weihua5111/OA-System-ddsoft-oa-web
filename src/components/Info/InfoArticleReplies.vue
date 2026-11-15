<script setup lang="ts">
/**
 * 信息平台 - 文章评论区（两级回复）
 * 依赖 / 被依赖 / 约束：
 * 依赖：/fe/info-c/reply/*（分页、发布、删除、点赞、审核、置顶、加精、采纳）。
 * 被依赖：views/info/news/detail.vue（信息详情页）。
 * 约束：审核结论一律下发 '1'/'2'（后端原样写 info_article_reply.audit_status，门户口径判的是 '1'，
 * 传 'approved' 会出现「审核通过但评论仍不显示」）；采纳仅文章作者或管理员可操作，
 * 前端只负责隐藏入口，真正的越权拦截在后端 Service。
 * 失败口径：所有请求都过 settleRequest() —— 本仓的 createFlatRequest 对「业务失败」是 re-throw、
 * 对「传输失败」才返回 error，只读一条会让后端的拒绝答复弹成「操作成功」（详见 utils/info.ts）。
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NEmpty, NIcon, NInput, NPopover, NSpin, NTag, NUpload, useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  deleteInfoReply,
  fetchInfoReplyPage,
  saveInfoReply,
  saveInfoReplyAccept,
  saveInfoReplyAudit,
  saveInfoReplyElite,
  saveInfoReplyLike,
  saveInfoReplyTop
} from '@/service/api/info/reply';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';
import type { InfoReply } from '@/service/api/info/types';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { formatTime, requestErrorText, resolveMediaUrl, settleRequest } from '@/utils/info';

const props = withDefaults(defineProps<Props>(), {
  closed: false,
  authorId: ''
});

const emit = defineEmits<{
  /** 评论总数变化（详情页要同步标题上的「N 条评论」） */
  (e: 'count', value: number): void;
}>();

/** 组件入参 */
interface Props {
  /** 文章ID */
  articleId: string;
  /** 是否已关闭评论（文章 comment_switch=1 时关闭） */
  closed?: boolean;
  /** 文章作者ID，用于判断能否采纳回复 */
  authorId?: string;
}

defineOptions({ name: 'InfoArticleReplies' });

const message = useMessage();
const auth = useAuth();
const authStore = useAuthStore();

const replyList = ref<InfoReply[]>([]);
const replyTotal = ref(0);
const pageNo = ref(1);
const pageSize = 20;
const loading = ref(false);

/** 发表/回复输入态 */
const content = ref('');
const placeholder = ref('友善评论，理性发言');
const parentReplyId = ref('');
const parentReplyName = ref('');
const submitting = ref(false);

/**
 * 评论附件（20261107）：待发表的附件先暂存在这里，发表成功才随 fileUrls 一起落到后端，
 * 失败不落地；页面上同时把已上传附件以 chip 形式展示，可单个移除。
 */
interface ReplyAttachment {
  name: string;
  url: string;
}

const attachments = ref<ReplyAttachment[]>([]);
const uploading = ref(false);

/**
 * 解析回复附件：后端存 JSON 数组文本，元素兼容 {name,url} 与纯 URL 字符串；
 * 解析失败/字段缺失一律按无附件处理，脏数据不能让整个评论区渲染报错。
 * 用 WeakMap 按回复对象缓存，避免模板每次渲染都 JSON.parse。
 */
const attachmentCache = new WeakMap<InfoReply, ReplyAttachment[]>();

function replyAttachments(item: InfoReply): ReplyAttachment[] {
  const cached = attachmentCache.get(item);
  if (cached) return cached;

  let list: ReplyAttachment[] = [];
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

/** 新窗口打开回复附件（相对地址按接口基址补全） */
function openReplyAttachment(att: ReplyAttachment) {
  window.open(resolveMediaUrl(att.url), '_blank');
}

/** 上传回复附件：成功仅暂存到本次评论，发表时统一提交 */
async function handleAttachmentUpload({ file, onFinish, onError }: UploadCustomRequestOptions) {
  if (!file.file) {
    onError();
    return;
  }
  uploading.value = true;
  try {
    // 与信息发布页附件同走统一文件接口，避免两套目录/权限口径
    const uploaded = await uploadFile(file.file, 'filemanager');
    const info = (Array.isArray(uploaded) ? uploaded[0] : uploaded) as Partial<FileInfo> | undefined;
    if (!info?.fileHref) throw new Error('上传未返回文件地址');
    attachments.value.push({ name: info.fileName || file.name || '附件', url: info.fileHref });
    onFinish();
  } catch (error) {
    onError();
    message.error(requestErrorText(error, '附件上传失败'));
  } finally {
    uploading.value = false;
  }
}

/** 移除待提交附件 */
function removeAttachment(index: number) {
  attachments.value.splice(index, 1);
}

/** 管理员才能置顶/加精/审核；采纳限作者本人或管理员（后端同样校验，这里只是不收口就露出入口） */
const canModerate = computed(() => auth.hasRole(['admin', 'superadmin']));
// userId 未加载完成时是 undefined，必须和 authorId 同时非空才比对，否则空串相等会把入口暴露给所有人
const canAccept = computed(() => {
  if (canModerate.value) return true;
  const currentUserId = String(authStore.userInfo.user?.userId ?? '');
  return Boolean(currentUserId) && currentUserId === String(props.authorId ?? '');
});

/** 加载更多按钮的显示条件：已取到的条数少于总数 */
const hasMore = computed(() => replyList.value.length > 0 && replyList.value.length < replyTotal.value);

async function loadReplies(append = false) {
  if (!props.articleId) return;
  loading.value = true;
  try {
    const result = await settleRequest(() => fetchInfoReplyPage(props.articleId, pageNo.value, pageSize));
    if (!result.ok) {
      message.error(requestErrorText(result.error, '评论加载失败'));
      return;
    }
    const list = result.data?.list ?? [];
    replyList.value = append ? [...replyList.value, ...list] : list;
    replyTotal.value = Number(result.data?.total ?? 0);
    emit('count', replyTotal.value);
  } finally {
    loading.value = false;
  }
}

/** 文章切换（KeepAlive 下同一组件实例复用）时重置分页并重新拉取 */
watch(
  () => props.articleId,
  () => {
    pageNo.value = 1;
    replyList.value = [];
    replyTotal.value = 0;
    // 输入框草稿与待提交附件都属于当前文章，切换后必须清掉，避免串到另一篇
    content.value = '';
    attachments.value = [];
    cancelReplyTarget();
    loadReplies();
  },
  { immediate: true }
);

function loadMore() {
  if (loading.value || !hasMore.value) return;
  pageNo.value += 1;
  loadReplies(true);
}

/** 开始回复某条（一级或二级都作为该一级的子回复） */
function startReply(item: InfoReply, parent?: InfoReply) {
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
async function submitReply() {
  const text = content.value.trim();
  if (!text) {
    message.warning('请输入内容');
    return;
  }
  submitting.value = true;
  try {
    const result = await settleRequest(() =>
      saveInfoReply({
        articleId: props.articleId,
        replyId: parentReplyId.value || undefined,
        content: text,
        // 附件以 JSON 数组文本提交，后端原样存入 info_article_reply.file_urls
        fileUrls: attachments.value.length ? JSON.stringify(attachments.value) : undefined
      })
    );
    if (!result.ok) {
      message.error(requestErrorText(result.error, '发表失败'));
      return;
    }
    message.success('已发表');
    content.value = '';
    attachments.value = [];
    cancelReplyTarget();
    pageNo.value = 1;
    await loadReplies();
  } finally {
    submitting.value = false;
  }
}

/** 删除回复（本人或管理员，级联删子回复；后端鉴权，失败时把原因如实展示） */
async function handleDelete(item: InfoReply) {
  const result = await settleRequest(() => deleteInfoReply(item.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '删除失败'));
    return;
  }
  message.success('已删除');
  pageNo.value = 1;
  await loadReplies();
}

/** 点赞/取消点赞：后端返回 1=已赞 0=已取消（Long 序列化成字符串，先转数值再判） */
async function handleLike(item: InfoReply) {
  const result = await settleRequest(() => saveInfoReplyLike(item.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  const liked = Number(result.data) === 1;
  item.isZan = liked ? '1' : '0';
  item.likeNum = Math.max(0, Number(item.likeNum ?? 0) + (liked ? 1 : -1));
}

/** 审核回复（1通过 2拒绝） */
async function handleAudit(item: InfoReply, status: '1' | '2') {
  const result = await settleRequest(() => saveInfoReplyAudit({ id: item.id, auditStatus: status }));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '审核失败'));
    return;
  }
  item.auditStatus = status;
  message.success(status === '1' ? '已通过' : '已拒绝');
}

/** 置顶/取消置顶 */
async function handleTop(item: InfoReply) {
  const flag = item.topFlag === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoReplyTop(item.id, flag));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  item.topFlag = flag;
  message.success(flag === '1' ? '已置顶' : '已取消置顶');
}

/** 加精/取消加精 */
async function handleElite(item: InfoReply) {
  const flag = item.eliteFlag === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoReplyElite(item.id, flag));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  item.eliteFlag = flag;
  message.success(flag === '1' ? '已加精' : '已取消加精');
}

/** 采纳/取消采纳最佳回复 */
async function handleAccept(item: InfoReply) {
  const flag = item.isAcception === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoReplyAccept(item.id, flag));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  item.isAcception = flag;
  message.success(flag === '1' ? '已采纳' : '已取消采纳');
}
</script>

<template>
  <div class="reply-section">
    <div class="reply-title">评论（{{ replyTotal }}）</div>

    <div v-if="closed" class="reply-closed">该文章已关闭评论</div>

    <div v-else class="reply-input">
      <NInput v-model:value="content" type="textarea" :placeholder="placeholder" :rows="3" maxlength="500" show-count />
      <!--
        20261112-chenweihua：上传入口从独立附件条移到操作行，与「发表评论」同行靠右。
        待提交附件 chip 仍单独成行（数量不固定，同行会被挤压换行导致按钮错位）。
      -->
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
        <NButton type="primary" size="small" :loading="submitting" @click="submitReply">发表评论</NButton>
      </div>
    </div>

    <NSpin :show="loading && replyList.length === 0">
      <NEmpty v-if="!replyList.length && !loading" description="暂无评论" />
      <div v-else class="reply-list">
        <div v-for="item in replyList" :key="item.id" class="reply-item">
          <NAvatar class="reply-avatar" :size="32" round :src="resolveMediaUrl(item.userPhoto)">
            {{ (item.userName || '').charAt(0) }}
          </NAvatar>
          <div class="reply-main">
            <div class="reply-head">
              <NTag v-if="item.topFlag === '1'" type="warning" size="tiny">置顶</NTag>
              <NTag v-if="item.eliteFlag === '1'" type="success" size="tiny">精华</NTag>
              <NTag v-if="item.isAcception === '1'" type="info" size="tiny">已采纳</NTag>
              <span v-if="item.userName" class="reply-name">{{ item.userName }}</span>
              <span class="reply-time">{{ formatTime(item.createTime) }}</span>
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
                      <NButton size="tiny" quaternary block @click="handleAudit(item, '1')">通过审核</NButton>
                      <NButton size="tiny" quaternary block type="error" @click="handleAudit(item, '2')">
                        拒绝审核
                      </NButton>
                    </template>
                  </div>
                </NPopover>
              </div>
            </div>
            <div class="reply-content">{{ item.content }}</div>

            <!-- 回复附件：点击新窗口下载/预览 -->
            <div v-if="replyAttachments(item).length" class="reply-attach-list reply-attach-list--inline">
              <span
                v-for="(att, index) in replyAttachments(item)"
                :key="index"
                class="reply-attach-chip"
                role="button"
                tabindex="0"
                @click="openReplyAttachment(att)"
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
                  v-for="(att, index) in replyAttachments(sub)"
                  :key="index"
                  class="reply-attach-chip"
                  role="button"
                  tabindex="0"
                  @click="openReplyAttachment(att)"
                >
                  <NIcon><i class="i-ant-paper-clip-outlined" /></NIcon>
                  <span class="reply-attach-name" :title="att.name">{{ att.name }}</span>
                </span>
                <span class="sub-reply-time">{{ formatTime(sub.createTime) }}</span>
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
.reply-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.reply-title {
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.reply-closed {
  padding: 16px 0;
  font-size: 13px;
  color: var(--text-3);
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
  background: #f5f6f8;
  font-size: 12px;
  line-height: 20px;
  color: #555;
  cursor: pointer;
}

.reply-attach-chip:hover {
  background: #eef1f5;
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
  color: #ff4d4f;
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
  background: #007aff;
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
  color: #ff4d4f;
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
 * 20261112-chenweihua：深色主题适配（评论区挂在信息详情页正文卡内）。
 * 本组件的标题/正文/时间/附件 chip 全是写死的亮色字面量，深色下正文卡一深底化就会露白。
 * 同详情页口径：亮色字面量不动，只在 html.dark 下用 global.css 令牌覆盖。
 * 写 `html.dark .xxx` 而非 `:global(html.dark)`：后者会被编译成裸 html.dark 把样式挂到 <html>。
 * NInput / NButton / NTag / NPopover 自身的深色由 naive-ui darkTheme 负责，此处不覆盖。
 * --------------------------------------------------------------------------- */

/* 分区上沿分隔线 */
html.dark .reply-section {
  border-top-color: var(--line-color);
}

/* 主文字：评论标题、昵称、正文（一级/二级） */
html.dark .reply-title,
html.dark .reply-name,
html.dark .reply-content,
html.dark .sub-reply-content {
  color: var(--text-1);
}

/* 弱文字：时间、关闭评论提示 */
html.dark .reply-time,
html.dark .sub-reply-time,
html.dark .reply-closed {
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

/* 二级回复区：#fafafa 浅灰底块 → 次级填充 */
html.dark .sub-reply-list {
  background: var(--fill-2);
}
</style>
