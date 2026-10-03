<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  Bell,
  Clock,
  Document,
  Folder,
  Grid,
  OfficeBuilding,
  Search,
  Share,
  Star,
  Tickets,
  User
} from '@element-plus/icons-vue';
import { getFavorites } from '@/views/design/api/globalSearch';
import { getSharedToMe } from '@/views/design/api/user';
import SearchBar from './components/SearchBar.vue';
import TrendingSearches from './components/TrendingSearches.vue';
import SearchHistory from './components/SearchHistory.vue';
import SearchFilters from './components/SearchFilters.vue';
import ResultCard from './components/ResultCard.vue';
import ResultDetail from './components/ResultDetail.vue';
import EmptyState from './components/EmptyState.vue';
import { useSearch } from './composables/useSearch';

// 搜索状态
const searchKeyword = ref('');
const loading = ref(false);
const hasSearched = ref(false);
const results = ref<any[]>([]);
const allResults = ref<any[]>([]); // 20260128-陈伟华：保存所有搜索结果
const total = ref(0);
const currentPage = ref(1);
const pageSize = ref(20);
const sortBy = ref('relevance');
const filters = ref({
  types: [] as string[],
  timeRange: 'all',
  customDateRange: null,
  author: '',
  department: ''
});
const aggregations = ref({});
const selectedResult = ref<any>(null);
const showHistory = ref(false);
const showMyShares = ref(false);
const showFavorites = ref(false);
const currentFilter = ref('');

// 计算属性
const hasResults = computed(() => hasSearched.value && results.value.length > 0);

// 20260128-陈伟华：根据筛选条件过滤结果
const filteredResults = computed(() => {
  if (!currentFilter.value) {
    return results.value;
  }
  return results.value.filter(item => {
    const type = item._source?.type || '';
    return type === currentFilter.value;
  });
});

// 20260128-陈伟华：筛选后的总数
const filteredTotal = computed(() => filteredResults.value.length);

// 20260128-陈伟华：汇总类型的数量
const typeCounts = computed(() => {
  const counts: Record<string, number> = {
    all: results.value.length,
    document: 0,
    process: 0,
    notice: 0,
    user: 0,
    department: 0,
    file: 0,
    app: 0
  };

  results.value.forEach(item => {
    const type = item._source?.type || '';
    if (counts[type] !== undefined) {
      counts[type]++;
    }
  });

  return counts;
});

// 使用搜索组合函数
const { performSearch, saveHistory } = useSearch();

// 搜索处理
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) return;

  loading.value = true;
  hasSearched.value = true;

  try {
    const response = await performSearch({
      keyword: searchKeyword.value,
      page: currentPage.value,
      size: pageSize.value,
      sortBy: sortBy.value,
      filters: filters.value
    });

    results.value = response.hits || [];
    total.value = response.total || 0;
    aggregations.value = response.aggregations || {};

    // 20260129-陈伟华：搜索完成后，默认按相关度排序
    if (results.value.length > 0) {
      results.value.sort((a, b) => (b._score || 0) - (a._score || 0));
      console.log(
        '搜索完成，已按相关度排序:',
        results.value.map(r => ({
          id: r._id,
          title: r._source?.title || r._source?.name,
          score: r._score,
          percentage: `${Math.round((r._score / 10) * 100)}%`
        }))
      );
    }

    // 保存搜索历史
    await saveHistory({
      keyword: searchKeyword.value,
      resultCount: total.value
    });
  } catch (error) {
    console.error('搜索失败:', error);
    ElMessage.error('搜索失败，请稍后重试');
  } finally {
    loading.value = false;
  }
};

// 输入处理
const handleInput = (value: string) => {
  searchKeyword.value = value;
  // 20260127-陈伟华：如果清空了输入框，重置搜索状态
  if (!value.trim() && hasSearched.value) {
    handleClearSearch();
  }
};

// 选择热门搜索 - 20260129-陈伟华：点击后关闭浮层
const handleSelectTrending = (keyword: string) => {
  searchKeyword.value = keyword;
  showHistory.value = false; // 关闭历史记录浮层
  handleSearch();
};

// 选择历史记录 - 20260129-陈伟华：点击后关闭浮层
const handleSelectHistory = (keyword: string) => {
  searchKeyword.value = keyword;
  showHistory.value = false; // 关闭历史记录浮层
  handleSearch();
};

// 筛选变化
const handleFilterChange = () => {
  currentPage.value = 1;
  // 这里可以添加筛选的处理逻辑
  console.log('当前筛选?', currentFilter.value);
  // handleSearch()  // 暂时不重新搜索
};

// 排序变化
const handleSortChange = () => {
  currentPage.value = 1;

  // 20260129-陈伟华：调试：打印排序前的数据
  console.log(
    '排序前的结果:',
    results.value.map(r => ({
      title: r._source?.title || r._source?.name,
      score: r._score,
      percentage: Math.round((r._score / 10) * 100)
    }))
  );

  // 20260129-陈伟华：根据排序方式对结果进行排序
  if (sortBy.value === 'relevance') {
    // 按相关度排序（score降序）
    results.value.sort((a, b) => (b._score || 0) - (a._score || 0));

    // 20260129-陈伟华：调试：打印排序后的数据
    console.log(
      '按相关度排序后:',
      results.value.map(r => ({
        title: r._source?.title || r._source?.name,
        score: r._score,
        percentage: Math.round((r._score / 10) * 100)
      }))
    );
  } else if (sortBy.value === 'time_desc') {
    // 按时间降序
    results.value.sort((a, b) => {
      const timeA = new Date(a._source?.createTime || 0).getTime();
      const timeB = new Date(b._source?.createTime || 0).getTime();
      return timeB - timeA;
    });
  } else if (sortBy.value === 'time_asc') {
    // 按时间升序
    results.value.sort((a, b) => {
      const timeA = new Date(a._source?.createTime || 0).getTime();
      const timeB = new Date(b._source?.createTime || 0).getTime();
      return timeA - timeB;
    });
  }
};

// 分页变化
const handlePageChange = () => {
  handleSearch();
  // 滚动到顶部
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 每页大小变化
const handleSizeChange = () => {
  currentPage.value = 1;
  handleSearch();
};

// 结果点击
const handleResultClick = (item: any) => {
  selectedResult.value = item;
};

// 收藏
const handleFavorite = async (item: any) => {
  try {
    // 收藏功能已在ResultCard组件中实现
    ElMessage.success('收藏成功');
  } catch (error) {
    ElMessage.error('收藏失败');
  }
};

// 20260129-陈伟华：显示收藏列表（在搜索页面显示）
const handleShowFavorites = async () => {
  try {
    const favoritesData = await getFavorites(50);
    console.log('收藏数据:', favoritesData);

    // 20260129-陈伟华：处理响应数据格式
    const favoritesList = Array.isArray(favoritesData) ? favoritesData : favoritesData.data || [];

    if (favoritesList && favoritesList.length > 0) {
      // 将收藏数据转换为搜索结果格式显示
      hasSearched.value = true;
      results.value = favoritesList.map((fav: any) => ({
        _id: fav.docId || fav.id,
        _index: fav.indexName || 'favorites',
        _score: 1,
        _source: {
          id: fav.docId || fav.id,
          title: fav.title,
          content: fav.content,
          url: fav.url,
          type: 'favorite',
          createTime: fav.createTime,
          favoriteId: fav.id // 20260129-陈伟华：保存收藏ID，用于取消收藏
        }
      }));
      total.value = favoritesList.length;
      searchKeyword.value = '';
      currentFilter.value = '';
      ElMessage.success(`找到 ${favoritesList.length} 条收藏`);
    } else {
      ElMessage.info('暂无收藏内容');
    }
  } catch (error) {
    console.error('获取收藏列表失败:', error);
    ElMessage.error('获取收藏列表失败');
  }
};

// 20260129-陈伟华：显示分享给我的列表
const handleShowMyShares = async () => {
  try {
    const sharesData = await getSharedToMe(50);
    console.log('分享数据:', sharesData);

    // 20260129-陈伟华：处理响应数据格式
    const sharesList = sharesData.data?.shares || sharesData.shares || [];
    const unreadCount = sharesData.data?.unreadCount || sharesData.unreadCount || 0;

    if (sharesList && sharesList.length > 0) {
      // 将分享数据转换为搜索结果格式显示
      hasSearched.value = true;
      results.value = sharesList.map((share: any) => ({
        _id: share.docId || share.id,
        _index: share.indexName || 'shared',
        _score: 1,
        _source: {
          id: share.docId || share.id,
          title: share.title,
          content: share.content,
          url: share.url,
          type: 'shared',
          createTime: share.shareTime || share.createTime,
          readFlag: share.readFlag,
          shareId: share.id // 20260129-陈伟华：保存分享ID，用于标记已阅读
        }
      }));
      total.value = sharesList.length;
      searchKeyword.value = '';
      currentFilter.value = '';

      if (unreadCount > 0) {
        ElMessage.success(`找到 ${sharesList.length} 条分享，其中 ${unreadCount} 条未阅读`);
      } else {
        ElMessage.success(`找到 ${sharesList.length} 条分享`);
      }
    } else {
      ElMessage.info('暂无分享内容');
    }
  } catch (error: any) {
    console.error('获取分享列表失败:', error);

    // 20260129-陈伟华：如果是404错误，提示用户后端服务并创建数据库表
    if (error.message?.includes('404') || error.response?.status === 404) {
      ElMessage.warning('分享功能尚未启用，请用户后端服务后创建数据库表');
      console.log('请执行以下步骤：');
      console.log('1. 创建数据库表: mysql -u root -p < 20260129-create_global_search_share_table.sql');
      console.log('2. 重启后端服务后');
      console.log('3. 刷新页面重试');
    } else {
      ElMessage.error('获取分享列表失败');
    }
  }
};

// 清除搜索
const handleClearSearch = () => {
  searchKeyword.value = '';
  hasSearched.value = false;
  results.value = [];
  total.value = 0;
  currentPage.value = 1;
  filters.value = {
    types: [],
    timeRange: 'all',
    customDateRange: null,
    author: '',
    department: ''
  };
  selectedResult.value = null;
  currentFilter.value = '';

  // 20260127-陈伟华：清空搜索后显示热门搜索/历史记录
  showHistory.value = false;
};

// 组件挂载
onMounted(() => {
  // 以后在首次加载初试数据
});
</script>

<template>
  <div class="global-search-portal">
    <!-- 顶部导航 -->
    <div class="search-header">
      <div class="header-content">
        <div class="logo">
          <ElIcon><Search /></ElIcon>
          <h1>统一信息检索门户</h1>
        </div>
        <div class="header-actions">
          <ElButton text @click="showHistory = !showHistory">
            <ElIcon><Clock /></ElIcon>
            历史记录
          </ElButton>
          <ElButton text @click="handleShowMyShares">
            <ElIcon><Share /></ElIcon>
            分享给我
          </ElButton>
          <ElButton text @click="handleShowFavorites">
            <ElIcon><Star /></ElIcon>
            我的收藏
          </ElButton>
        </div>
      </div>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section" :class="{ 'has-results': hasResults }">
      <div class="search-container">
        <SearchBar v-model="searchKeyword" :loading="loading" @search="handleSearch" @input="handleInput" />

        <!-- 热门搜索和历史记录 -->
        <div v-if="!hasResults" class="search-hints">
          <TrendingSearches @select="handleSelectTrending" />
        </div>

        <!-- 20260129-陈伟华：历史记录弹窗显示，任何时候都可以点击 -->
        <div v-if="showHistory" class="search-hints">
          <SearchHistory @select="handleSelectHistory" />
        </div>
      </div>
    </div>

    <!-- 搜索结果区域 -->
    <div v-if="hasResults" class="results-section">
      <div class="results-container">
        <!-- 左侧过滤器 -->
        <!-- 20260127-陈伟华：暂时注释掉筛选器，排除问题 -->
        <!--
        <div class="filters-panel">
          <SearchFilters
            v-model="filters"
            :aggregations="aggregations"
            @change="handleFilterChange"
          />
        </div>
        -->

        <!-- 中间结果列表 -->
        <div class="results-panel">
          <div class="results-header">
            <div class="results-info">
              找到
              <strong>{{ filteredTotal }}</strong>
              条结果
              <span v-if="searchKeyword">关于 "{{ searchKeyword }}"</span>
              <span v-if="currentFilter" class="filter-hint">（已筛选）</span>
            </div>
            <div class="results-sort">
              <ElRadioGroup v-model="sortBy" size="default" @change="handleSortChange">
                <ElRadioButton value="relevance">相关性</ElRadioButton>
                <ElRadioButton value="time_desc">时间降序</ElRadioButton>
                <ElRadioButton value="time_asc">时间升序</ElRadioButton>
              </ElRadioGroup>
            </div>
          </div>

          <!-- 筛选选项 - 扁平化设计 -->
          <div v-if="hasResults" class="filter-options-flat">
            <ElRadioGroup v-model="currentFilter" size="default" @change="handleFilterChange">
              <ElRadioButton value="">
                <ElIcon><Grid /></ElIcon>
                <span>全部</span>
                <span v-if="typeCounts.all > 0" class="count">({{ typeCounts.all }})</span>
              </ElRadioButton>
              <ElRadioButton value="document">
                <ElIcon><Document /></ElIcon>
                <span>文档</span>
                <span v-if="typeCounts.document > 0" class="count">({{ typeCounts.document }})</span>
              </ElRadioButton>
              <ElRadioButton value="process">
                <ElIcon><Tickets /></ElIcon>
                <span>流程</span>
                <span v-if="typeCounts.process > 0" class="count">({{ typeCounts.process }})</span>
              </ElRadioButton>
              <ElRadioButton value="notice">
                <ElIcon><Bell /></ElIcon>
                <span>通知</span>
                <span v-if="typeCounts.notice > 0" class="count">({{ typeCounts.notice }})</span>
              </ElRadioButton>
              <ElRadioButton value="user">
                <ElIcon><User /></ElIcon>
                <span>用户</span>
                <span v-if="typeCounts.user > 0" class="count">({{ typeCounts.user }})</span>
              </ElRadioButton>
              <ElRadioButton value="department">
                <ElIcon><OfficeBuilding /></ElIcon>
                <span>部门</span>
                <span v-if="typeCounts.department > 0" class="count">({{ typeCounts.department }})</span>
              </ElRadioButton>
              <ElRadioButton value="file">
                <ElIcon><Folder /></ElIcon>
                <span>文件</span>
                <span v-if="typeCounts.file > 0" class="count">({{ typeCounts.file }})</span>
              </ElRadioButton>
              <ElRadioButton value="app">
                <ElIcon><Grid /></ElIcon>
                <span>应用</span>
                <span v-if="typeCounts.app > 0" class="count">({{ typeCounts.app }})</span>
              </ElRadioButton>
            </ElRadioGroup>
          </div>

          <!-- 结果列表 -->
          <div v-loading="loading" class="results-list">
            <ResultCard
              v-for="item in filteredResults"
              :key="item._id"
              :result="item"
              :keyword="searchKeyword"
              @click="handleResultClick(item)"
              @favorite="handleFavorite(item)"
            />
          </div>

          <!-- 分页 -->
          <div v-if="filteredTotal > pageSize" class="results-pagination">
            <ElPagination
              v-model:current-page="currentPage"
              v-model:page-size="pageSize"
              :total="filteredTotal"
              :page-sizes="[10, 20, 50, 100]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="handlePageChange"
              @size-change="handleSizeChange"
            />
          </div>
        </div>

        <!-- 右侧详情面板 - 20260127-陈伟华：已移除，不需要详情面板 -->
        <!--
 <div v-if="selectedResult" class="detail-panel">
          <ResultDetail
            :result="selectedResult"
            @close="selectedResult = null"
          />
        </div> 
-->
      </div>
    </div>

    <!-- 空状态 -->
    <EmptyState
      v-if="!loading && hasSearched && results.length === 0"
      :keyword="searchKeyword"
      @clear="handleClearSearch"
    />
  </div>
</template>

<style scoped lang="scss">
// 20260127：覆盖全局的overflow:hidden，允许页面滚动
:global(body) {
  overflow: auto !important;
}

.global-search-portal {
  min-height: 100vh;
  background: #ffffff;
}

.search-header {
  background: #ffffff;
  border-bottom: 1px solid #e4e7ed;
  position: sticky;
  top: 0;
  z-index: 100;

  .header-content {
    max-width: 1400px;
    margin: 0 auto;
    padding: 12px 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .logo {
    display: flex;
    align-items: center;
    gap: 8px;

    .el-icon {
      font-size: 24px;
    }

    h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
      color: #409eff;
    }
  }

  .header-actions {
    display: flex;
    gap: 8px;

    :deep(.el-button) {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      padding: 8px 12px;

      .el-icon {
        font-size: 16px;
        margin: 0;
      }
    }
  }
}

.search-section {
  padding: 120px 24px 40px;
  transition: all 0.3s ease;

  &.has-results {
    padding: 30px 24px 20px;
  }

  .search-container {
    max-width: 640px;
    margin: 0 auto;
  }

  .search-hints {
    margin-top: 30px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
}

.results-section {
  background: #f5f7fa;
  padding: 24px;
  padding-bottom: 60px;

  .results-container {
    max-width: 1400px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: 1fr;
    gap: 24px;

    @media (max-width: 1200px) {
      grid-template-columns: 1fr;
    }
  }

  .filters-panel {
    @media (max-width: 1200px) {
      display: none;
    }
  }

  .results-panel {
    .results-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding: 16px 20px;
      background: white;
      border-radius: 4px;
      border: 1px solid #e4e7ed;

      .results-info {
        font-size: 14px;
        color: #606266;

        strong {
          color: #409eff;
          font-size: 18px;
          font-weight: 600;
        }

        .filter-hint {
          color: #e6a23c;
          font-size: 12px;
          margin-left: 4px;
        }
      }
    }

    .filter-options-flat {
      margin-bottom: 16px;
      padding: 16px 20px;
      background: white;
      border-radius: 4px;
      border: 1px solid #e4e7ed;

      :deep(.el-radio-group) {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      :deep(.el-radio-button) {
        .el-radio-button__inner {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border-radius: 4px;
          border: 1px solid #dcdfe6;
          background: white;
          color: #606266;
          font-size: 14px;
          transition: all 0.2s;

          .el-icon {
            font-size: 16px;
          }

          .count {
            color: #f56c6c;
            font-weight: 600;
            margin-left: 2px;
          }

          &:hover {
            color: #409eff;
            border-color: #c6e2ff;
            background: #ecf5ff;

            .count {
              color: #f56c6c;
            }
          }
        }

        &.is-active {
          .el-radio-button__inner {
            color: white;
            background: #409eff;
            border-color: #409eff;

            .count {
              color: #fff;
              background: rgba(245, 108, 108, 0.3);
              padding: 0 4px;
              border-radius: 2px;
            }
          }
        }
      }
    }

    .results-list {
      // 不设置固定高度，让内容自由展开
    }

    .results-pagination {
      margin-top: 24px;
      display: flex;
      justify-content: center;
      padding: 16px;
      background: white;
      border-radius: 4px;
      border: 1px solid #e4e7ed;
    }
  }
}
</style>
