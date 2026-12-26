<script setup lang="ts">
/**
 * 指标汇总页面
 * @author chenweihua
 * @description 指标汇总展示，包含分类列表、关注列表、全部指标卡片展示
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { Heart as HeartFilledIcon, HeartOutline as HeartIcon } from '@vicons/ionicons5';
import {
  type IndicatorCard,
  type TreeNode,
  fetchIndicatorOverview,
  toggleIndicatorFollow
} from '@/service/api/onlineform/indicator';
import { getLocale } from '@/utils/format';
import { $t } from '@/locales';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({
  name: 'IndicatorOverview'
});

// 路由与状态
const router = useRouter();
const message = useMessage();

// 加载状态
const loading = ref(false);
const followLoading = ref<number | null>(null);

// Tab 类型
const activeTab = ref('category');

// 统计信息
const stats = reactive({
  total: 0,
  normal: 0,
  warning: 0,
  exceed: 0,
  followCount: 0,
  categoryCount: 0
});

// 搜索条件
const searchKeyword = ref('');

// 指标卡片列表
const indicatorCards = ref<IndicatorCard[]>([]);

// 分类树数据
const treeData = ref<TreeOption[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

// 分类统计
const categoryStats = ref<Map<string, { normal: number; warning: number; exceed: number }>>(new Map());

// 计算属性

// 过滤后的卡片
const filteredCards = computed(() => {
  if (!searchKeyword.value) return indicatorCards.value;
  return indicatorCards.value.filter(card => card.formName?.toLowerCase().includes(searchKeyword.value.toLowerCase()));
});

// 生命周期
onMounted(() => {
  fetchData();
});

// 数据获取
async function fetchData() {
  loading.value = true;
  try {
    const res = await fetchIndicatorOverview({
      formGroupId: selectedCategoryId.value || undefined,
      type: activeTab.value === 'follow' ? 2 : 1
    });

    // 服务层泛型声明载荷为 { data: IndicatorOverview }，flat 响应需再取一层 data
    const data = res?.data?.data;
    if (data) {
      // 更新统计
      stats.total = data.indicators?.length || 0;
      stats.followCount = data.followCount || 0;
      stats.categoryCount = data.categoryCount || 0;

      if (data.warningStats) {
        stats.normal = data.warningStats.normal || 0;
        stats.warning = data.warningStats.warning || 0;
        stats.exceed = data.warningStats.exceed || 0;
      }

      // 更新卡片数据
      indicatorCards.value = data.indicators || [];

      // 更新树形数据
      if (data.treeData) {
        treeData.value = convertToTreeOptions(data.treeData);
        if (treeData.value.length > 0 && expandedKeys.value.length === 0) {
          expandedKeys.value = [treeData.value[0].key as string];
        }
      }
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

// 转换树形数据
function convertToTreeOptions(data: TreeNode[]): TreeOption[] {
  return data.map(item => ({
    key: item.value || item.key,
    label: item.title,
    num: item.num,
    children: item.children ? convertToTreeOptions(item.children) : undefined
  }));
}

// 操作方法

// Tab切换
function handleTabChange(key: string) {
  activeTab.value = key;
  selectedCategoryId.value = null;
  fetchData();
}

// 刷新
function handleRefresh() {
  fetchData();
}

// 搜索
function handleSearch() {
  // 搜索已在 computed 中处理
}

// 重置
function handleReset() {
  searchKeyword.value = '';
}

// 分类树选择
function handleCategorySelect(keys: string[]) {
  selectedCategoryId.value = keys[0] || null;
  fetchData();
}

// 切换关注
async function handleToggleFollow(card: IndicatorCard) {
  if (!card.id) return;
  followLoading.value = card.id;
  try {
    const res = await toggleIndicatorFollow(card.id);
    const followed = res?.data?.data;
    if (followed !== undefined) {
      card.isFollowed = followed;
      message.success(followed ? '关注成功' : '取消关注');
      // 如果在关注列表，刷新数据
      if (activeTab.value === 'follow') {
        fetchData();
      }
    }
  } catch {
    message.error('操作失败');
  } finally {
    followLoading.value = null;
  }
}

// 跳转到报表
function handleViewReport(card: IndicatorCard) {
  if (card.formId) {
    router.push({ name: 'ReportDashboard', query: { formId: card.formId } });
  }
}

// 跳转到配置
function handleConfig(card: IndicatorCard) {
  if (card.id) {
    router.push({ name: 'TargetConfig', query: { id: card.id } });
  }
}

// 获取预警颜色
function getWarningColor(status: number | undefined): string {
  if (status === 2) return '#f5222d'; // 超限 - 红色
  if (status === 1) return '#faad14'; // 预警 - 黄色
  return '#52c41a'; // 正常 - 绿色
}

// 获取预警标签类型
function getWarningTagType(status: number | undefined): 'success' | 'warning' | 'error' {
  if (status === 2) return 'error';
  if (status === 1) return 'warning';
  return 'success';
}

// 获取预警文字
function getWarningText(status: number | undefined): string {
  if (status === 2) return '超限';
  if (status === 1) return '预警';
  return '正常';
}

// 渲染预警指示点
function renderWarningDot(status: number | undefined) {
  return h('span', {
    class: 'warning-dot',
    style: { backgroundColor: getWarningColor(status) }
  });
}

// 渲染指标卡片
function renderIndicatorCard(card: IndicatorCard) {
  return h(
    NCard,
    {
      class: 'indicator-card',
      hoverable: true,
      segmented: { content: true, footer: true }
    },
    {
      header: () =>
        h(NSpace, { justify: 'space-between', align: 'center' }, () => [
          h(
            NSpace,
            { align: 'center', size: 'small' },
            {
              default: () => [renderWarningDot(card.warningStatus), h('span', { class: 'card-title' }, card.formName)]
            }
          ),
          h(
            NButton,
            {
              text: true,
              size: 'small',
              loading: followLoading.value === card.id,
              onClick: () => handleToggleFollow(card)
            },
            {
              icon: () =>
                h(NIcon, null, {
                  default: () =>
                    h(card.isFollowed ? HeartFilledIcon : HeartIcon, {
                      style: { color: card.isFollowed ? '#f5222d' : '' }
                    })
                })
            }
          )
        ]),
      default: () =>
        h(
          'div',
          { class: 'card-content' },
          {
            default: () => [
              // 当前值
              h('div', { class: 'value-section' }, [
                h('span', { class: 'value-label' }, '当前值'),
                h(
                  'span',
                  { class: 'value-number', style: { color: getWarningColor(card.warningStatus) } },
                  card.currentValue?.toLocaleString(getLocale()) || '-'
                )
              ]),
              // 预警状态
              h(
                NTag,
                {
                  type: getWarningTagType(card.warningStatus),
                  size: 'small',
                  round: true
                },
                { default: () => getWarningText(card.warningStatus) }
              )
            ]
          }
        ),
      footer: () =>
        h(NSpace, { justify: 'end', size: 'small' }, () => [
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              ghost: true,
              onClick: () => handleViewReport(card)
            },
            { default: () => '查看报表' }
          ),
          h(
            NButton,
            {
              size: 'small',
              ghost: true,
              onClick: () => handleConfig(card)
            },
            { default: () => '配置' }
          )
        ])
    }
  );
}
</script>

<template>
  <div class="indicator-overview-container">
    <NSpin :show="loading">
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <!-- 左侧分类树 -->
        <NGridItem :span="1">
          <NCard class="left-panel" :content-style="{ padding: '12px' }">
            <template #header>
              <NText strong>指标分类</NText>
            </template>

            <NTree
              v-model:expanded-keys="expandedKeys"
              :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
              :data="treeData"
              :selectable="true"
              block-line
              expand-on-click
              virtual-scroll
              :style="{ maxHeight: 'calc(100vh - 300px)', overflow: 'auto' }"
              @update:selected-keys="handleCategorySelect"
            />

            <template #action>
              <NSpace justify="center">
                <NButton size="small" @click="handleRefresh">
                  <template #icon>
                    <NIcon aria-hidden="true"><RefreshIcon /></NIcon>
                  </template>
                  刷新
                </NButton>
              </NSpace>
            </template>
          </NCard>
        </NGridItem>

        <!-- 右侧内容区 -->
        <NGridItem :span="3">
          <!-- 统计卡片 -->
          <NGrid :cols="4" :x-gap="12" :y-gap="12" style="margin-bottom: 16px">
            <NGridItem>
              <NCard class="stat-card" size="small">
                <div class="stat-content">
                  <div class="stat-value" style="color: #1890ff">{{ stats.total }}</div>
                  <div class="stat-label">全部指标</div>
                </div>
              </NCard>
            </NGridItem>
            <NGridItem>
              <NCard class="stat-card" size="small">
                <div class="stat-content">
                  <div class="stat-value" style="color: #52c41a">{{ stats.normal }}</div>
                  <div class="stat-label">正常</div>
                </div>
              </NCard>
            </NGridItem>
            <NGridItem>
              <NCard class="stat-card" size="small">
                <div class="stat-content">
                  <div class="stat-value" style="color: #faad14">{{ stats.warning }}</div>
                  <div class="stat-label">预警</div>
                </div>
              </NCard>
            </NGridItem>
            <NGridItem>
              <NCard class="stat-card" size="small">
                <div class="stat-content">
                  <div class="stat-value" style="color: #f5222d">{{ stats.exceed }}</div>
                  <div class="stat-label">超限</div>
                </div>
              </NCard>
            </NGridItem>
          </NGrid>

          <!-- Tab切换 + 搜索 -->
          <NCard class="content-card">
            <template #header>
              <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
                <NTabPane name="category" tab="全部指标" />
                <NTabPane name="follow" tab="关注列表">
                  <template #tab>
                    关注列表
                    <NBadge
                      v-if="stats.followCount > 0"
                      :value="stats.followCount"
                      :max="99"
                      :offset="[10, -5]"
                      type="error"
                    />
                  </template>
                </NTabPane>
              </NTabs>
            </template>

            <!-- 搜索栏 -->
            <div class="search-bar">
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索指标名称"
                clearable
                style="width: 240px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><SearchIcon /></NIcon>
                </template>
              </NInput>
              <NButton type="primary" @click="handleSearch">搜索</NButton>
              <NButton @click="handleReset">重置</NButton>
            </div>

            <!-- 指标卡片网格 -->
            <div v-if="filteredCards.length > 0" class="cards-grid">
              <div v-for="card in filteredCards" :key="card.id" class="indicator-card-wrapper">
                <NCard class="indicator-card" hoverable :bordered="true" :content-style="{ padding: '12px' }">
                  <template #header>
                    <NSpace justify="space-between" align="center">
                      <NSpace align="center" :size="8">
                        <span
                          class="warning-dot"
                          :style="{ backgroundColor: getWarningColor(card.warningStatus) }"
                        ></span>
                        <NText
                          strong
                          style="
                            font-size: 14px;
                            max-width: 160px;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            white-space: nowrap;
                          "
                        >
                          {{ card.formName }}
                        </NText>
                      </NSpace>
                      <NButton text size="small" :loading="followLoading === card.id" @click="handleToggleFollow(card)">
                        <template #icon>
                          <NIcon aria-hidden="true">
                            <HeartFilledIcon v-if="card.isFollowed" style="color: #f5222d" />
                            <HeartIcon v-else />
                          </NIcon>
                        </template>
                      </NButton>
                    </NSpace>
                  </template>

                  <div class="card-body">
                    <div class="value-display">
                      <span class="value-label">当前值</span>
                      <span class="value-number" :style="{ color: getWarningColor(card.warningStatus) }">
                        {{ formatNumber(card.currentValue) }}
                      </span>
                    </div>
                    <NTag :type="getWarningTagType(card.warningStatus)" size="small" round>
                      {{ getWarningText(card.warningStatus) }}
                    </NTag>
                  </div>

                  <template #action>
                    <NSpace justify="end" :size="8">
                      <NButton size="small" type="primary" @click="handleViewReport(card)">
                        <template #icon>
                          <NIcon aria-hidden="true"><AnalyticsIcon /></NIcon>
                        </template>
                        报表
                      </NButton>
                      <NButton size="small" @click="handleConfig(card)">
                        <template #icon>
                          <NIcon aria-hidden="true"><EditIcon /></NIcon>
                        </template>
                        配置
                      </NButton>
                    </NSpace>
                  </template>
                </NCard>
              </div>
            </div>

            <!-- 空状态 -->
            <NEmpty v-else description="暂无指标数据" style="margin-top: 48px">
              <template #icon>
                <NIcon size="48" color="#ccc" aria-hidden="true">
                  <FolderIcon />
                </NIcon>
              </template>
            </NEmpty>
          </NCard>
        </NGridItem>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.indicator-overview-container {
  padding: 16px;
  height: calc(100vh - 120px);
  overflow: auto;
}

.left-panel {
  border-radius: 8px;
  height: fit-content;
  max-height: calc(100vh - 160px);
}

.content-card {
  border-radius: 8px;
}

.stat-card {
  border-radius: 8px;
  text-align: center;
}

.stat-content {
  padding: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

.search-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.indicator-card-wrapper {
  min-width: 0;
}

.indicator-card {
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.indicator-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.warning-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.card-body {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.value-display {
  display: flex;
  flex-direction: column;
}

.value-label {
  font-size: 12px;
  color: var(--text-3);
}

.value-number {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
}

:deep(.n-tree) {
  font-size: 14px;
}

:deep(.n-tree-node) {
  padding: 4px 0;
}

:deep(.n-tree-node--selected) {
  background-color: var(--primary-color-hover, #18a05820);
}

:deep(.n-card-header) {
  padding: 12px;
}

:deep(.n-card__footer) {
  padding: 8px 12px;
}
</style>
