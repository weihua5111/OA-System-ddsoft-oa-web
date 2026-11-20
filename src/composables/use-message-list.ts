/**
 * 通知消息列表通用逻辑（composable）
 *
 * 设计目标：让 FlowTodoTab / CarbonCopyTab / SystemMessageTab / index.vue
 * 都复用同一套"分页 + 筛选 + 标记已读 + 选中"的状态管理，避免每个组件重写。
 *
 * 用法：
 * ```ts
 * const panel = useMessageList({
 *   buildParams: () => ({ moduleCode: '01', functionCode: '201' }),
 *   pageSize: 10,
 *   emitUnread: true
 * });
 * // panel.messageList / panel.totalCount / panel.loading / panel.currentPage
 * // panel.fetch() / panel.handlePageChange() / panel.handleMarkSelectedRead()
 * ```
 */
import { computed, reactive, ref } from 'vue';
import { useLoading } from '@sa/hooks';
import {
  type MessageQuery,
  type SysMessage,
  fetchMessageList,
  markAllMessageAsRead,
  markMessageAsRead
} from '@/service/api/notification';
// 20261121-chenweihua：已读成功后广播，通知页/其他标签页角标实时刷新
import { emitNoticeRead } from '@/utils/notice-read-sync';

export interface UseMessageListOptions {
  /** 构建 fetch 参数（受外部过滤条件影响：moduleCode/functionCode/readFlag 等） */
  buildParams: () => MessageQuery;
  /** 每页大小，默认 10 */
  pageSize?: number;
  /** 默认 readFlag：'0' 仅未读、'1' 仅已读、'' 不限（默认） */
  defaultReadFlag?: '' | '0' | '1';
  /** 消息加载完成后是否 emit 未读总数 */
  emitUnread?: boolean;
  /** emit 未读总数的回调 */
  onUnreadCountChange?: (count: number) => void;
}

export function useMessageList(options: UseMessageListOptions) {
  const {
    buildParams,
    pageSize: defaultPageSize = 10,
    defaultReadFlag = '',
    emitUnread = false,
    onUnreadCountChange
  } = options;

  /** 消息列表 */
  const messageList = ref<SysMessage[]>([]);

  /** 总数 */
  const totalCount = ref(0);

  /** 分页 */
  const pagination = reactive({ page: 1, pageSize: defaultPageSize });

  /** 加载状态 */
  const { loading, startLoading, endLoading } = useLoading();

  /** 选中消息 */
  const checkedMessages = ref<SysMessage[]>([]);

  /** 已读过滤 */
  const readFlag = ref<'' | '0' | '1'>(defaultReadFlag);

  /** 是否半选 */
  const isIndeterminate = computed(() => {
    const len = checkedMessages.value.length;
    return len > 0 && len < messageList.value.length;
  });

  /** 是否全选 */
  const isAllSelected = computed(() => {
    const len = checkedMessages.value.length;
    return len === messageList.value.length && messageList.value.length > 0;
  });

  /** fetch 列表 */
  async function fetch() {
    startLoading();
    try {
      const params: MessageQuery = {
        ...buildParams(),
        pageNo: pagination.page,
        pageSize: pagination.pageSize
      };
      if (readFlag.value) {
        params.readFlag = readFlag.value;
      }
      const { data, error } = await fetchMessageList(params);
      if (!error && data) {
        messageList.value = Array.isArray(data.data) ? data.data : [];
        totalCount.value = data.totalCount || 0;
        if (emitUnread && (readFlag.value === '0' || !readFlag.value)) {
          onUnreadCountChange?.(Number(data.totalCount || 0));
        }
      } else {
        messageList.value = [];
        totalCount.value = 0;
      }
    } finally {
      endLoading();
    }
  }

  /** 分页变化 */
  function handlePageChange(page: number) {
    pagination.page = page;
    fetch();
  }

  /** 每页大小变化 */
  function handlePageSizeChange(size: number) {
    pagination.pageSize = size;
    pagination.page = 1;
    fetch();
  }

  /** 已读过滤切换 */
  function handleReadFlagChange(flag: '' | '0' | '1') {
    readFlag.value = flag;
    pagination.page = 1;
    checkedMessages.value = [];
    fetch();
  }

  /** 单选 */
  function handleCheck(message: SysMessage) {
    const index = checkedMessages.value.findIndex(m => m.id === message.id);
    if (index > -1) {
      checkedMessages.value.splice(index, 1);
    } else {
      checkedMessages.value.push(message);
    }
  }

  /** 全选/取消全选 */
  function handleSelectAll() {
    if (isAllSelected.value) {
      checkedMessages.value = [];
    } else {
      checkedMessages.value = [...messageList.value];
    }
  }

  /** 单条已读 */
  async function handleMarkOne(message: SysMessage) {
    if (message.readFlag === '1' || !message.id) return;
    const { error } = await markMessageAsRead(Number(message.id));
    if (!error) {
      message.readFlag = '1';
      // 通知父组件未读数 -1（>0 时才减）
      if (emitUnread && totalCount.value > 0) {
        onUnreadCountChange?.(totalCount.value - 1);
      }
      // 20261121-chenweihua：广播已读（本页 + 其他标签页角标实时递减）
      emitNoticeRead();
    }
    return !error;
  }

  /** 批量已读 */
  async function handleMarkSelectedRead() {
    const unread = checkedMessages.value.filter(m => m.readFlag === '0' && m.id);
    if (unread.length === 0) return;
    const results = await Promise.allSettled(unread.map(m => markMessageAsRead(Number(m.id))));
    const ok = results.some(r => r.status === 'fulfilled' && !r.value.error);
    if (ok) {
      messageList.value.forEach(msg => {
        if (unread.some(u => u.id === msg.id)) msg.readFlag = '1';
      });
      checkedMessages.value = [];
      // 重新 fetch 获取最新未读数
      await fetch();
      // 20261121-chenweihua：广播已读（本页 + 其他标签页角标实时递减）
      emitNoticeRead();
    }
  }

  /** 全部已读（调用后端批量已读接口，一次性标记当前用户所有未读消息） */
  async function handleMarkAllRead() {
    const unread = messageList.value.filter(m => m.readFlag === '0' && m.id);
    if (unread.length === 0) return;
    const { error } = await markAllMessageAsRead();
    if (!error) {
      messageList.value.forEach(msg => {
        if (msg.readFlag === '0') msg.readFlag = '1';
      });
      checkedMessages.value = [];
      if (emitUnread) onUnreadCountChange?.(0);
      // 20261121-chenweihua：广播已读（本页 + 其他标签页角标实时递减）
      emitNoticeRead();
    }
  }

  /** 查看详情（已读 + 跳转） */
  async function handleViewDetails(message: SysMessage, onAfterRead?: (msg: SysMessage) => void) {
    if (message.readFlag === '0') {
      const ok = await handleMarkOne(message);
      if (ok && onAfterRead) onAfterRead(message);
    } else {
      onAfterRead?.(message);
    }
  }

  /** 重置（切 tab 时调用） */
  function reset() {
    messageList.value = [];
    totalCount.value = 0;
    pagination.page = 1;
    checkedMessages.value = [];
    readFlag.value = defaultReadFlag;
  }

  return {
    // state
    messageList,
    totalCount,
    pagination,
    loading,
    checkedMessages,
    readFlag,
    // computed
    isIndeterminate,
    isAllSelected,
    // actions
    fetch,
    handlePageChange,
    handlePageSizeChange,
    handleReadFlagChange,
    handleCheck,
    handleSelectAll,
    handleMarkOne,
    handleMarkSelectedRead,
    handleMarkAllRead,
    handleViewDetails,
    reset
  };
}
