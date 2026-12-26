<script setup lang="ts">
/**
 * 微博首页
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NModal,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { PaperPlaneOutline, TrashOutline } from '@vicons/ionicons5';
import type {
  CommunityWeibo,
  CommunityWeiboCommentListResp,
  CommunityWeiboLikeResp,
  CommunityWeiboListResp,
  CommunityWeiboPublishDTO,
  CommunityWeiboQuery
} from '@/service/api/community/types';
import { request } from '@/service/request';
import { getLocale } from '@/utils/format';
import { $t } from '@/locales';

// 20261226 p04：service 层未导出 weibo 系列函数（见分区汇报），按 /community/weibo/*
// 约定在视图内补类型化适配并解包 flat 响应；视图使用的部分展示字段在 service 类型外，
// 以交叉类型补齐，保持模板原有取值不变。
type WeiboItem = CommunityWeibo & {
  isLiked?: boolean;
  avatarUrl?: string;
  nickname?: string;
  deptName?: string;
  createDate?: string;
  images?: string[];
};

async function fetchWeiboList(params: CommunityWeiboQuery): Promise<CommunityWeiboListResp> {
  const { data, error } = await request<CommunityWeiboListResp>({
    url: '/community/weibo/list',
    method: 'post',
    data: params
  });
  if (error || !data) throw error ?? new Error('微博列表加载失败');
  return data;
}

async function fetchWeiboPublish(data: { content: string; images: string[] }) {
  const payload: CommunityWeiboPublishDTO = {
    content: data.content,
    imageUrls: JSON.stringify(data.images ?? [])
  };
  const { error } = await request({ url: '/community/weibo/publish', method: 'post', data: payload });
  if (error) throw error;
}

async function fetchWeiboLike(id: string | number) {
  const { error } = await request<CommunityWeiboLikeResp>({
    url: '/community/weibo/like',
    method: 'post',
    data: { id }
  });
  if (error) throw error;
}

async function fetchWeiboCommentList(
  id: string | number,
  params: { pageNo: number; pageSize: number }
): Promise<CommunityWeiboCommentListResp> {
  const { data, error } = await request<CommunityWeiboCommentListResp>({
    url: '/community/weibo/comment/list',
    method: 'post',
    data: { weiboId: id, ...params }
  });
  if (error || !data) throw error ?? new Error('评论列表加载失败');
  return data;
}

async function fetchWeiboComment(id: string | number, content: string) {
  const { error } = await request({
    url: '/community/weibo/comment',
    method: 'post',
    data: { weiboId: id, comment: content }
  });
  if (error) throw error;
}

async function fetchWeiboDelete(id: string | number) {
  const { error } = await request({ url: `/community/weibo/${id}`, method: 'delete' });
  if (error) throw error;
}

defineOptions({ name: 'CommunityWeiboIndex' });

const message = useMessage();
const dialog = useDialog();

// 列表数据
const loading = ref(false);
const refreshing = ref(false);
const weiboList = ref<WeiboItem[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
  hasMore: true
});

// 发布微博
const publishModalVisible = ref(false);
const publishLoading = ref(false);
const publishForm = reactive({
  content: '',
  images: [] as string[]
});

// 评论区
const commentModalVisible = ref(false);
const currentWeibo = ref<WeiboItem | null>(null);
const commentList = ref<any[]>([]);
const commentLoading = ref(false);
const commentContent = ref('');
const commentPage = ref(1);

// 加载微博列表
async function loadWeiboList(isRefresh = false) {
  if (isRefresh) {
    refreshing.value = true;
    pagination.page = 1;
  } else {
    loading.value = true;
  }
  try {
    const params: CommunityWeiboQuery = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    const res = await fetchWeiboList(params);
    if (res) {
      const list = res.list || [];
      if (isRefresh) {
        weiboList.value = list;
      } else {
        weiboList.value.push(...list);
      }
      pagination.total = res.total || 0;
      pagination.hasMore = list.length >= pagination.pageSize;
    }
  } catch (e) {
    message.error('加载微博列表失败');
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

// 滚动加载更多
function handleScroll(e: Event) {
  const target = e.target as HTMLElement;
  const scrollBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
  if (scrollBottom < 200 && !loading.value && pagination.hasMore) {
    pagination.page++;
    loadWeiboList();
  }
}

// 打开发布弹窗
function openPublishModal() {
  publishForm.content = '';
  publishForm.images = [];
  publishModalVisible.value = true;
}

// 发布微博
async function handlePublish() {
  if (!publishForm.content?.trim()) {
    message.warning('请输入微博内容');
    return;
  }
  publishLoading.value = true;
  try {
    await fetchWeiboPublish({
      content: publishForm.content,
      images: publishForm.images
    });
    message.success('发布成功');
    publishModalVisible.value = false;
    loadWeiboList(true);
  } catch (e: any) {
    message.error(e.message || '发布失败');
  } finally {
    publishLoading.value = false;
  }
}

// 点赞/取消点赞（列表项为带 isLiked 展示字段的 WeiboItem）
async function handleLike(weibo: WeiboItem) {
  try {
    await fetchWeiboLike(weibo.id!);
    weibo.isLiked = !weibo.isLiked;
    weibo.likeCount = (weibo.likeCount || 0) + (weibo.isLiked ? 1 : -1);
  } catch (e) {
    message.error('操作失败');
  }
}

// 打开评论区
async function handleOpenComment(weibo: CommunityWeibo) {
  currentWeibo.value = weibo;
  commentPage.value = 1;
  commentList.value = [];
  commentLoading.value = true;
  try {
    const res = await fetchWeiboCommentList(weibo.id!, { pageNo: 1, pageSize: 20 });
    if (res) {
      commentList.value = res.list || [];
    }
  } catch (e) {
    message.error('加载评论失败');
  } finally {
    commentLoading.value = false;
    commentModalVisible.value = true;
  }
}

// 加载更多评论
async function handleLoadMoreComments() {
  commentPage.value++;
  commentLoading.value = true;
  try {
    const res = await fetchWeiboCommentList(currentWeibo.value!.id!, {
      pageNo: commentPage.value,
      pageSize: 20
    });
    if (res) {
      commentList.value.push(...(res.list || []));
    }
  } catch (e) {
    message.error('加载评论失败');
  } finally {
    commentLoading.value = false;
  }
}

// 提交评论
async function handleSubmitComment() {
  if (!commentContent.value?.trim() || !currentWeibo.value) return;
  try {
    await fetchWeiboComment(currentWeibo.value.id!, commentContent.value);
    message.success('评论成功');
    commentContent.value = '';
    handleOpenComment(currentWeibo.value);
  } catch (e: any) {
    message.error(e.message || '评论失败');
  }
}

// 删除微博
function handleDelete(weibo: CommunityWeibo) {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该微博吗？',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchWeiboDelete(weibo.id!);
        message.success('删除成功');
        loadWeiboList(true);
      } catch (e) {
        message.error('删除失败');
      }
    }
  });
}

// 转发
function handleShare(weibo: CommunityWeibo) {
  message.info('转发功能开发中');
}

// 更多操作
function handleMore(weibo: CommunityWeibo, key: string) {
  switch (key) {
    case 'delete':
      handleDelete(weibo);
      break;
    case 'report':
      message.info('举报功能开发中');
      break;
  }
}

// 获取操作选项
function getMoreOptions(weibo: CommunityWeibo): DropdownOption[] {
  return [
    { label: '转发', key: 'share', icon: () => h(NIcon, null, { default: () => h(PaperPlaneOutline) }) },
    { label: '删除', key: 'delete', icon: () => h(NIcon, null, { default: () => h(TrashOutline) }) }
  ];
}

// 格式化时间
function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return date.toLocaleDateString(getLocale());
}

onMounted(() => {
  loadWeiboList();
});
</script>

<template>
  <div class="community-weibo-index" @scroll="handleScroll">
    <!-- 发布区域 -->
    <NCard class="mb-16px">
      <div class="flex items-center gap-12px">
        <NAvatar round size="large" src="/api/avatar/default.png" />
        <NInput placeholder="分享新鲜事..." class="flex-1" readonly @click="openPublishModal" />
      </div>
    </NCard>

    <!-- 微博列表 -->
    <NSpin :show="loading && !refreshing">
      <div v-if="weiboList.length === 0 && !loading" class="p-40px text-center">
        <NEmpty description="暂无微博" />
      </div>

      <NCard v-for="weibo in weiboList" :key="weibo.id" class="mb-16px">
        <!-- 用户信息 -->
        <div class="mb-12px flex items-start gap-12px">
          <NAvatar round size="large" :src="weibo.avatarUrl || '/api/avatar/default.png'" />
          <div class="flex-1">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-14px font-medium">{{ weibo.nickname || weibo.userName }}</span>
                <span class="ml-8px text-12px text-gray-500">{{ weibo.deptName }}</span>
              </div>
              <NDropdown
                :options="getMoreOptions(weibo)"
                trigger="click"
                @select="key => handleMore(weibo, key as string)"
              >
                <NButton quaternary circle size="small" :aria-label="$t('common.ariaLabel.more')">
                  <template #icon><Icon icon="ion:-ellipsis-horizontal-outline" aria-hidden="true" /></template>
                </NButton>
              </NDropdown>
            </div>
            <div class="mt-4px text-12px text-gray-400">
              {{ formatTime(weibo.createTime || weibo.createDate || '') }}
            </div>
          </div>
        </div>

        <!-- 微博内容 -->
        <div class="weibo-content mb-12px whitespace-pre-wrap text-14px">{{ weibo.content }}</div>

        <!-- 图片 -->
        <NImageGroup v-if="weibo.images?.length">
          <NSpace>
            <NImage
              v-for="(img, idx) in weibo.images"
              :key="idx"
              :src="img"
              width="100"
              height="100"
              object-fit="cover"
              class="rounded-8px"
            />
          </NSpace>
        </NImageGroup>

        <!-- 操作栏 -->
        <div class="mt-12px flex items-center justify-between border-t border-gray-100 pt-12px">
          <div class="flex items-center gap-24px">
            <NButton text @click="handleShare(weibo)">
              <template #icon><Icon icon="ion:-share-outline" aria-hidden="true" /></template>
              <span class="ml-4px">{{ weibo.forwardCount || 0 }}</span>
            </NButton>
            <NButton text @click="handleOpenComment(weibo)">
              <template #icon><Icon icon="ion:-chatbubble-outline" aria-hidden="true" /></template>
              <span class="ml-4px">{{ weibo.commentCount || 0 }}</span>
            </NButton>
            <NButton text @click="handleLike(weibo)">
              <template #icon>
                <NIcon aria-hidden="true">
                  <Heart v-if="weibo.isLiked" class="text-red" />
                  <HeartOutline v-else />
                </NIcon>
              </template>
              <span class="ml-4px">{{ weibo.likeCount || 0 }}</span>
            </NButton>
          </div>
        </div>
      </NCard>

      <div v-if="loading && weiboList.length > 0" class="p-16px text-center">
        <NButton text loading>加载中...</NButton>
      </div>
    </NSpin>

    <!-- 发布弹窗 -->
    <NModal
      v-model:show="publishModalVisible"
      preset="card"
      title="发布微博"
      style="width: 500px"
      :mask-closable="false"
    >
      <NFormItem label="内容">
        <NInput
          v-model:value="publishForm.content"
          type="textarea"
          :rows="4"
          placeholder="分享新鲜事..."
          maxlength="500"
          show-count
        />
      </NFormItem>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="publishModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="publishLoading" @click="handlePublish">发布</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 评论区 -->
    <NModal v-model:show="commentModalVisible" preset="card" title="评论" style="width: 600px">
      <div v-if="currentWeibo" class="mb-16px">
        <div class="flex items-start gap-12px rounded-8px bg-gray-50 p-12px">
          <NAvatar round size="small" :src="currentWeibo.avatarUrl" />
          <div class="flex-1">
            <div class="text-12px text-gray-500">{{ currentWeibo.nickname }}</div>
            <div class="mt-4px text-14px">{{ currentWeibo.content }}</div>
          </div>
        </div>
      </div>

      <!-- 评论列表 -->
      <div class="max-h-400px overflow-y-auto">
        <div
          v-for="comment in commentList"
          :key="comment.id"
          class="flex items-start gap-12px border-b border-gray-100 p-12px"
        >
          <NAvatar round size="small" :src="comment.avatarUrl" />
          <div class="flex-1">
            <div class="flex items-center justify-between">
              <span class="text-12px text-gray-500">{{ comment.nickname || comment.userName }}</span>
              <span class="text-10px text-gray-400">{{ formatTime(comment.createTime || '') }}</span>
            </div>
            <div class="mt-4px text-14px">{{ comment.content }}</div>
          </div>
        </div>
        <div v-if="commentLoading" class="p-12px text-center">
          <NButton text loading size="small">加载中...</NButton>
        </div>
        <div v-else-if="commentList.length === 0" class="p-24px text-center text-gray-400">暂无评论，快来抢沙发吧~</div>
      </div>

      <!-- 输入框 -->
      <div class="mt-16px flex gap-12px">
        <NInput v-model:value="commentContent" placeholder="写下你的评论..." @keyup.enter="handleSubmitComment" />
        <NButton type="primary" @click="handleSubmitComment">发送</NButton>
      </div>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.community-weibo-index {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
  padding: 16px;
}
</style>
