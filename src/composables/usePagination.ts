/**
 * usePagination - 分页状态管理
 *
 * 提供列表分页的完整状态管理，支持页码切换、每页大小调整、数据重置等功能
 */
import { type Ref, computed, ref } from 'vue';

export interface PaginationOptions<T = unknown> {
  /** 默认每页大小 */
  defaultPageSize?: number;
  /** 每页大小选项 */
  pageSizeOptions?: number[];
  /** 是否立即加载数据 */
  immediate?: boolean;
  /** 数据加载函数 */
  fetchFn?: (page: number, pageSize: number) => Promise<{ list: T[]; total: number }>;
  /** 数据变化回调 */
  onChange?: (data: { list: T[]; total: number; page: number; pageSize: number }) => void;
}

export interface UsePaginationReturn<T = unknown> {
  /** 列表数据 */
  list: Ref<T[]>;
  /** 总记录数 */
  total: ReturnType<typeof ref<number>>;
  /** 加载状态 */
  loading: ReturnType<typeof ref<boolean>>;
  /** 当前页码 */
  page: ReturnType<typeof ref<number>>;
  /** 每页大小 */
  pageSize: ReturnType<typeof ref<number>>;
  /** 总页数 */
  totalPages: ReturnType<typeof ref<number>>;
  /** 是否有更多数据 */
  hasMore: ReturnType<typeof ref<boolean>>;
  /** 设置页码 */
  setPage: (p: number) => void;
  /** 设置每页大小 */
  setPageSize: (size: number) => void;
  /** 重新加载当前页 */
  reload: () => Promise<void>;
  /** 重置到第一页 */
  reset: () => void;
  /** 切换到下一页 */
  nextPage: () => void;
  /** 切换到上一页 */
  prevPage: () => void;
  /** 是否为第一页 */
  isFirstPage: ReturnType<typeof ref<boolean>>;
  /** 是否为最后一页 */
  isLastPage: ReturnType<typeof ref<boolean>>;
}

export function usePagination<T = unknown>(options: PaginationOptions<T> = {}): UsePaginationReturn<T> {
  const { defaultPageSize = 10, pageSizeOptions = [10, 20, 50, 100], immediate = false, fetchFn, onChange } = options;

  /** 列表数据 */
  const list = ref<T[]>([]);

  /** 总记录数 */
  const total = ref(0);

  /** 加载状态 */
  const loading = ref(false);

  /** 当前页码 */
  const page = ref(1);

  /** 每页大小 */
  const pageSize = ref(defaultPageSize);

  /**
   * 总页数
   */
  const totalPages = computed(() => {
    if (total.value <= 0) return 0;
    return Math.ceil(total.value / pageSize.value);
  });

  /**
   * 是否有更多数据
   */
  const hasMore = computed(() => page.value < totalPages.value);

  /**
   * 是否为第一页
   */
  const isFirstPage = computed(() => page.value === 1);

  /**
   * 是否为最后一页
   */
  const isLastPage = computed(() => page.value >= totalPages.value);

  /**
   * 执行数据加载
   */
  async function doFetch(): Promise<void> {
    if (!fetchFn) return;

    loading.value = true;
    try {
      const result = await fetchFn(page.value, pageSize.value);
      list.value = result.list;
      total.value = result.total;
      onChange?.({ list: result.list, total: result.total, page: page.value, pageSize: pageSize.value });
    } finally {
      loading.value = false;
    }
  }

  /**
   * 设置页码
   */
  function setPage(p: number): void {
    const targetPage = Math.max(1, p);
    if (targetPage !== page.value) {
      page.value = targetPage;
      doFetch();
    }
  }

  /**
   * 设置每页大小
   */
  function setPageSize(size: number): void {
    if (!pageSizeOptions.includes(size)) {
      size = pageSizeOptions[0];
    }
    pageSize.value = size;
    page.value = 1;
    doFetch();
  }

  /**
   * 重新加载当前页数据
   */
  async function reload(): Promise<void> {
    await doFetch();
  }

  /**
   * 重置分页状态
   */
  function reset(): void {
    page.value = 1;
    total.value = 0;
    list.value = [];
  }

  /**
   * 切换到下一页
   */
  function nextPage(): void {
    if (hasMore.value) {
      setPage(page.value + 1);
    }
  }

  /**
   * 切换到上一页
   */
  function prevPage(): void {
    if (!isFirstPage.value) {
      setPage(page.value - 1);
    }
  }

  if (immediate && fetchFn) {
    doFetch();
  }

  return {
    // ref<T[]>([]) 的推导类型带 UnwrapRef 包装，与接口声明的 Ref<T[]> 存在不变性差异；
    // 仅在返回边界断言，运行时仍是同一个 ref。
    list: list as unknown as Ref<T[]>,
    total,
    loading,
    page,
    pageSize,
    totalPages,
    hasMore,
    setPage,
    setPageSize,
    reload,
    reset,
    nextPage,
    prevPage,
    isFirstPage,
    isLastPage
  };
}
