<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { useLoading } from '@sa/hooks';
import { fetchNoticeOptionsList } from '@/service/api/system/notice-options';
import {
  type SysNotice as MessageModule,
  type SysMessage as MessageNotice,
  fetchMessageList as fetchFindNoticeList,
  fetchMessageStatistics as fetchFindUnreadCountList,
  markMessageAsRead as fetchReadNotice
} from '@/service/api/notification';
import { resolveSafeUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';

/**
 * 模块未读数视图模型：统计/自定义设置接口返回 code/name/count/sort/status，
 * 共享 SysNotice 类型未声明这些字段，在视图内补齐。
 */
type ModuleUnreadItem = MessageModule & {
  name?: string;
  code?: string;
  count?: number;
  sort?: number | string;
  status?: string;
};

defineOptions({
  name: 'MessageMini'
});

/** 模块未读数列表 */
const moduleUnreadList = ref<ModuleUnreadItem[]>([]);

/** 消息列表 */
const messageList = ref<MessageNotice[]>([]);

/** 自定义设置列表 */
const customSettingList = ref<ModuleUnreadItem[]>([]);

/** 当前模块索引 */
const currentModuleIndex = ref(-1);

/** 当前模块编码 */
const currentModuleCode = ref('');

/** 当前模块名称 */
const currentModuleName = ref('全部未读');

/** 分页参数 */
const pagination = reactive({
  pageNo: 1,
  pageSize: 10
});

/** 总未读数 */
const totalUnreadCount = ref(0);

/** 总消息数 */
const totalMessageCount = ref(0);

/** 是否显示遮罩 */
const maskShow = ref(false);

/** 加载状态 */
const { loading, startLoading, endLoading } = useLoading();

/** 消息详情弹窗 */
const showDetail = ref(false);

/** 消息详情URL */
const messageDetailUrl = ref('');

/** 详情弹窗标题 */
const modalTitle = ref('');

/** 是否有两行模块 */
const twoLine = ref(false);

/** 模块容器高度 */
const moduleContainerHeight = ref(0);

/** 合并后的模块列表（支持排序和状态过滤） */
const mergedModuleList = computed(() => {
  const deepList: ModuleUnreadItem[] = JSON.parse(JSON.stringify(moduleUnreadList.value));

  if (moduleUnreadList.value.length > 0 && customSettingList.value.length > 0) {
    deepList.forEach((item) => {
      const customItem = customSettingList.value.find(s => s.name === item.name);
      if (customItem) {
        item.sort = customItem.sort;
        item.status = customItem.status;
      }
      if (item.code === '9999') {
        item.sort = 0;
      }
    });
  }

  deepList.sort((a, b) => Number.parseInt(String(a.sort || '0'), 10) - Number.parseInt(String(b.sort || '0'), 10));

  const countNotZero: ModuleUnreadItem[] = [];
  const countZero: ModuleUnreadItem[] = [];
  deepList.forEach((e) => {
    if (e.count !== 0) {
      countNotZero.push(e);
    } else {
      countZero.push(e);
    }
  });

  return [...countNotZero, ...countZero];
});

/** 总未读数 */
const totalUnreadCountDisplay = computed(() => {
  if (totalUnreadCount.value > 99) {
    return '99+';
  }
  return totalUnreadCount.value;
});

/** 20261202-chenweihua：统一用 dayjs 格式化通知时间（之前 .slice(0,-3) 只截掉毫秒，输出 ISO 残留） */
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = dayjs(dateStr);
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm') : dateStr;
}

/** 获取用户头像 */
function getAvatarUrl(message: MessageNotice): string {
  if (message.userPhoto) {
    return message.userPhoto;
  }
  if (message.userName === '小助理') {
    return '/image/xiaozhulitouxiang_nan.svg';
  }
  return '';
}

/** 获取未读数列表 */
async function getUnreadCountList() {
  const { data, error } = await fetchFindUnreadCountList();
  if (!error && data) {
    moduleUnreadList.value = [
      { code: '10000', name: '未读消息', count: Number(data.totalCount || 0) }
    ] as unknown as ModuleUnreadItem[];
    checkModuleContainerHeight();
  } else {
    moduleUnreadList.value = [];
  }
}

/** 获取未读消息列表 */
async function getUnreadList() {
  startLoading();
  const { data, error } = await fetchFindNoticeList({
    readFlag: '0',
    pageNo: pagination.pageNo,
    pageSize: pagination.pageSize
  });
  if (!error && data) {
    messageList.value = Array.isArray(data.data) ? data.data : [];
    totalUnreadCount.value = Number(data.totalCount || 0);
    totalMessageCount.value = Number(data.totalCount || 0);
  }
  endLoading();
}

/** 获取系统消息 */
async function getSystemNotice() {
  startLoading();
  const { data, error } = await fetchFindNoticeList({
    moduleCode: '9999',
    pageNo: pagination.pageNo,
    pageSize: pagination.pageSize
  });
  if (!error && data) {
    messageList.value = Array.isArray(data.data) ? data.data : [];
    totalMessageCount.value = Number(data.totalCount || 0);
  }
  endLoading();
}

/** 获取模块消息列表 */
async function getModuleNotice() {
  startLoading();
  const params: any = {
    pageNo: pagination.pageNo,
    pageSize: pagination.pageSize
  };

  if (currentModuleCode.value.length === 3) {
    params.functionCode = currentModuleCode.value;
  } else {
    params.moduleCode = currentModuleCode.value;
  }

  const { data, error } = await fetchFindNoticeList(params);
  if (!error && data) {
    messageList.value = Array.isArray(data.data) ? data.data : [];
    totalMessageCount.value = Number(data.totalCount || 0);
  }
  endLoading();
}

/** 模块名称点击 */
function handleModuleNameClick(code: string, index: number, name: string) {
  currentModuleIndex.value = index;
  currentModuleCode.value = code;
  currentModuleName.value = name;
  pagination.pageNo = 1;
  maskShow.value = false;

  if (index === -1) {
    getUnreadList();
  } else if (code === '9999') {
    getSystemNotice();
  } else {
    getModuleNotice();
  }
}

/** 查看消息详情 */
async function handleViewDetails(item: MessageNotice) {
  if (item.readFlag === '0') {
    if (item.id === undefined || item.id === null) return;
    const { error } = await fetchReadNotice(item.id);
    if (!error) {
      totalUnreadCount.value--;
      item.readFlag = '1';
      getUnreadCountList();
      handleModuleNameClick(currentModuleCode.value, currentModuleIndex.value, currentModuleName.value);
    }
  }

  if (item.isDelete === '1') {
    window.$message?.error($t('page.notification.cannotViewDeleted'));
    return;
  }

  if (item.isRiCheng === 'true') {
    const id = item.contentUrl?.substring(item.contentUrl.indexOf('=') + 1);
  } else if (item.contentUrl) {
    // 20261112-chenweihua：contentUrl 由后台配置，javascript:/data: 载荷直进 iframe 即执行；被拦截时不打开详情弹窗
    const safeUrl = resolveSafeUrl(item.contentUrl);
    if (!safeUrl) {
      window.$message?.error('链接不安全，已拦截');
      return;
    }
    showDetail.value = true;
    modalTitle.value = item.moduleName || '';
    messageDetailUrl.value = safeUrl;
  }
}

/** 检查模块容器高度 */
function checkModuleContainerHeight() {
  // 简单判断是否超过一行
  moduleContainerHeight.value = mergedModuleList.value.length > 0 ? 42 : 0;
  twoLine.value = Boolean(moduleContainerListRef.value && moduleContainerListRef.value.clientHeight > 34);
}

const moduleContainerListRef = ref<HTMLElement | null>(null);

/** 显示更多点击 */
function handleShowMoreClick() {
  maskShow.value = true;
}

/** 遮罩点击 */
function handleMaskClick() {
  maskShow.value = false;
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.pageNo = page;
  if (currentModuleIndex.value === -1) {
    getUnreadList();
  } else if (currentModuleCode.value === '9999') {
    getSystemNotice();
  } else {
    getModuleNotice();
  }
}

/** 关闭详情弹窗 */
function handleCloseDetail() {
  messageDetailUrl.value = '';
  showDetail.value = false;
}

/** 获取自定义设置 */
async function getCustomSetting() {
  const { data, error } = await fetchNoticeOptionsList({ optionType: '1' });
  if (!error && data && data.length > 0) {
    customSettingList.value = data.map(item => ({
      code: String(item.optionKey || ''),
      name: item.optionLabel || String(item.optionKey || ''),
      count: 0,
      sort: Number(item.orderNum || 0),
      status: String(item.status ?? 1)
    })) as unknown as ModuleUnreadItem[];
  }
}

// 初始化
onMounted(() => {
  getUnreadCountList();
  getUnreadList();
  getCustomSetting();
});
</script>

<template>
  <div class="message-mini-wrapper">
    <!-- 模块选择区域 -->
    <div class="module-container">
      <div ref="moduleContainerListRef" class="module-list">
        <NTag
          :type="currentModuleIndex === -1 ? 'primary' : 'default'"
          :bordered="currentModuleIndex !== -1"
          round
          checkable
          :checked="currentModuleIndex === -1"
          @click="handleModuleNameClick('', -1, $t('page.notification.allUnread'))"
        >
          {{ $t('page.notification.allUnread') }}
          <NBadge v-if="totalUnreadCount > 0" :value="totalUnreadCount" :max="99" type="warning" class="module-badge" />
        </NTag>

        <NTag
          v-for="(item, index) in mergedModuleList"
          :key="item.code"
          :type="currentModuleIndex === index ? 'primary' : 'default'"
          :bordered="currentModuleIndex !== index"
          round
          checkable
          :checked="currentModuleIndex === index"
          @click="handleModuleNameClick(item.code ?? '', index, item.name ?? '')"
        >
          {{ item.name }}
          <NBadge v-if="(item.count ?? 0) > 0" :value="item.count ?? 0" :max="99" type="warning" class="module-badge" />
        </NTag>
      </div>

      <NButton v-if="twoLine" text type="primary" class="show-more-btn" @click="handleShowMoreClick">
        {{ $t('common.expand') }}
      </NButton>
    </div>

    <!-- 标题提示 -->
    <div class="title-tips">{{ $t('page.notification.messageManagement') }} - {{ currentModuleName }}</div>

    <!-- 消息列表 -->
    <div class="message-list-area">
      <NSpin :show="loading" class="loading-spin">
        <NEmpty v-if="messageList.length === 0 && !loading" :description="$t('page.notification.noData')" />
        <div v-else class="message-list">
          <div
            v-for="item in messageList"
            :key="item.id"
            class="message-item"
            role="button"
            tabindex="0"
            @click="handleViewDetails(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="message-avatar">
              <NAvatar v-if="getAvatarUrl(item)" :src="getAvatarUrl(item)" :size="40" round />
              <div v-else class="avatar-placeholder">
                <SvgIcon local-icon="robot" class="robot-icon" />
              </div>
              <span v-if="item.readFlag === '0'" class="unread-dot"></span>
            </div>
            <div class="message-info">
              <div class="message-user">{{ item.userName }}</div>
              <div class="message-content">
                <NEllipsis :line-clamp="2" class="content-text">{{ item.content }}</NEllipsis>
              </div>
              <div class="message-date">{{ formatDate(item.createDate || '') }}</div>
            </div>
          </div>
        </div>
      </NSpin>
    </div>

    <!-- 分页 -->
    <div class="pagination-area">
      <NPagination
        v-model:page="pagination.pageNo"
        :page-size="pagination.pageSize"
        :item-count="totalMessageCount"
        :page-sizes="[10, 20, 50]"
        size="small"
        @update:page="handlePageChange"
      />
    </div>

    <!-- 展开遮罩 -->
    <Transition name="fade">
      <div
        v-if="maskShow"
        class="module-mask"
        role="button"
        tabindex="0"
        @click="handleMaskClick"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="mask-content" @click.stop>
          <div class="mask-header">
            <span>{{ $t('page.notification.selectModule') }}</span>
            <NButton
              quaternary
              circle
              size="small"
              :aria-label="$t('common.ariaLabel.close')"
              @click="maskShow = false"
            >
              <template #icon>
                <SvgIcon local-icon="close" />
              </template>
            </NButton>
          </div>
          <div class="mask-module-list">
            <NTag
              :type="currentModuleIndex === -1 ? 'primary' : 'default'"
              round
              checkable
              @click="handleModuleNameClick('', -1, $t('page.notification.allUnread'))"
            >
              {{ $t('page.notification.allUnread') }}
              <NBadge v-if="totalUnreadCount > 0" :value="totalUnreadCount" :max="99" type="warning" />
            </NTag>

            <NTag
              v-for="(item, index) in mergedModuleList"
              :key="item.code"
              :type="currentModuleIndex === index ? 'primary' : 'default'"
              round
              checkable
              @click="handleModuleNameClick(item.code ?? '', index, item.name ?? '')"
            >
              {{ item.name }}
              <NBadge v-if="(item.count ?? 0) > 0" :value="item.count ?? 0" :max="99" type="warning" />
            </NTag>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 详情弹窗 -->
    <NModal
      v-model:show="showDetail"
      preset="card"
      :title="modalTitle"
      class="message-detail-modal"
      :style="{ width: '100vw', height: '100vh' }"
      :bordered="false"
      :segmented="false"
    >
      <iframe :src="messageDetailUrl" class="detail-iframe" frameborder="0" />
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.message-mini-wrapper {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: var(--body-color);
  overflow: hidden;

  .module-container {
    flex-shrink: 0;
    padding: 14px 16px;
    background-color: var(--body-color);

    .module-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .module-badge {
        margin-left: 6px;
      }
    }

    .show-more-btn {
      margin-top: 8px;
    }
  }

  .title-tips {
    flex-shrink: 0;
    padding: 8px 16px;
    background-color: rgba(24, 144, 255, 0.08);
    color: var(--primary-color);
    font-size: 13px;
  }

  .message-list-area {
    flex: 1;
    overflow: auto;
    background-color: rgb(var(--container-bg-color));

    .loading-spin {
      min-height: 200px;
    }

    .message-list {
      padding: 0 16px;

      .message-item {
        display: flex;
        align-items: flex-start;
        padding: 12px 0;
        border-bottom: 1px solid var(--border-color);
        cursor: pointer;
        transition: background-color 0.2s;

        &:hover {
          background-color: var(--hover-color);
        }

        .message-avatar {
          position: relative;
          flex-shrink: 0;
          margin-right: 12px;

          .avatar-placeholder {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background-color: var(--hover-color);
            display: flex;
            justify-content: center;
            align-items: center;

            .robot-icon {
              font-size: 24px;
              color: var(--primary-color);
            }
          }

          .unread-dot {
            position: absolute;
            top: 0;
            right: 0;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background-color: #ff4d4f;
            border: 2px solid #fff;
          }
        }

        .message-info {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;

          .message-user {
            font-size: 14px;
            font-weight: 500;
            color: var(--text-color-1);
          }

          .message-content {
            .content-text {
              font-size: 13px;
              color: var(--text-color-2);
            }
          }

          .message-date {
            font-size: 12px;
            color: var(--text-color-3);
          }
        }
      }
    }
  }

  .pagination-area {
    flex-shrink: 0;
    padding: 12px 16px;
    background-color: rgb(var(--container-bg-color));
    border-top: 1px solid var(--border-color);
    display: flex;
    justify-content: center;
  }

  .module-mask {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.8);
    z-index: 100;
    display: flex;
    flex-direction: column;

    .mask-content {
      background-color: var(--body-color);
      padding: 16px;

      .mask-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        font-size: 16px;
        font-weight: 500;
      }

      .mask-module-list {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
    }
  }

  .message-detail-modal {
    :deep(.n-card) {
      border-radius: 0;
    }

    :deep(.n-card__content) {
      padding: 0;
    }
  }

  .detail-iframe {
    width: 100%;
    height: calc(100vh - 60px);
    border: none;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
