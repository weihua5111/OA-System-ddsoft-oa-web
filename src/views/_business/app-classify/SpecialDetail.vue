<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NResult, NSpin, useMessage } from 'naive-ui';
import {
  StyleEight,
  StyleFive,
  StyleFour,
  StyleOne,
  StyleSeven,
  StyleSix,
  StyleThree,
  StyleTwo
} from './components/StyleTemplates';

defineOptions({
  name: 'SpecialDetail'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const detailData = ref<Record<string, any>>({});

// 获取样式类型
const styleType = computed(() => {
  return Number(route.query.style) || 1;
});

// 根据样式类型选择组件
const currentComponent = computed(() => {
  const style = styleType.value;
  const styleMap: Record<number, any> = {
    1: StyleOne,
    2: StyleTwo,
    3: StyleThree,
    4: StyleFour,
    5: StyleFive,
    6: StyleSix,
    7: StyleSeven,
    8: StyleEight
  };
  return styleMap[style] || StyleOne;
});

// 获取专题详情
async function fetchSpecialDetail(id: string | number) {
  try {
    const res = await fetch(`/api/appSpecial/${id}`);
    const data = await res.json();
    if (data.code === 0) {
      return data.data;
    }
    return null;
  } catch {
    return null;
  }
}

// 获取应用详情
async function fetchAppDetail(id: string | number) {
  try {
    const res = await fetch(`/api/app/findOne?id=${id}`);
    const data = await res.json();
    if (data.code === 0) {
      return data.data;
    }
    return null;
  } catch {
    return null;
  }
}

// 获取应用列表
async function fetchAppListByIds(ids: string[]) {
  if (!ids || ids.length === 0) return [];
  try {
    const res = await fetch(`/api/app/findByIds?ids=${ids.join(',')}`);
    const data = await res.json();
    if (data.code === 0) {
      return data.data || [];
    }
    return [];
  } catch {
    return [];
  }
}

// 获取应用分类树
async function fetchClassifyTree(groupName: string) {
  try {
    const res = await fetch(`/api/application/groupTreeData?groupName=${encodeURIComponent(groupName)}&typeStatus=1`);
    const data = await res.json();
    if (data.code === 0) {
      return data.data?.[0] || null;
    }
    return null;
  } catch {
    return null;
  }
}

// 获取分类下的应用列表
async function fetchAppsByGroup(groupId: string) {
  try {
    const res = await fetch(`/api/application/findList?appGroup=${groupId}`);
    const data = await res.json();
    if (data.code === 0) {
      return data.data || [];
    }
    return [];
  } catch {
    return [];
  }
}

// 获取任务统计数据
async function fetchTaskStats(groupId?: string) {
  try {
    const params = groupId ? `?groupId=${groupId}` : '';
    const res = await fetch(`/api/flow/countDoAndDealInstNumByGroupId${params}`);
    const data = await res.json();
    if (data.code === 0) {
      return data.data || { doNum: 0, dealNum: 0 };
    }
    return { doNum: 0, dealNum: 0 };
  } catch {
    return { doNum: 0, dealNum: 0 };
  }
}

async function fetchDetail() {
  // route.query.id 可能是 string | string[] | null，统一收敛成 string
  const id = String(route.query.id ?? '');
  if (!id) {
    message.warning('缺少专题ID参数');
    return;
  }

  loading.value = true;
  try {
    // 获取专题详情
    const specialData = await fetchSpecialDetail(id);
    if (!specialData) {
      message.error('未找到该专题');
      return;
    }

    // 解析专题数据
    const themeObj = specialData.serviceId ? JSON.parse(specialData.serviceId) : {};
    const classifiList = specialData.classificationName ? JSON.parse(specialData.classificationName) : [];
    const appIds = specialData.applicationId ? JSON.parse(specialData.applicationId) : [];

    // 获取主题应用详情
    let appDetails = null;
    if (themeObj.id) {
      appDetails = await fetchAppDetail(themeObj.id);
    }

    // 获取分类树和分类下的应用
    const menuList: any[] = [];
    const allApps: any[] = [];

    if (classifiList.length > 0) {
      for (const classify of classifiList) {
        const menuItem: any = {
          key: classify.id || String(menuList.length + 1),
          title: classify.className || '',
          children: []
        };

        if (classify.idList && classify.idList.length > 0) {
          const apps = await fetchAppListByIds(classify.idList);
          apps.forEach((app: any) => {
            menuItem.children.push({
              key: String(app.id),
              title: app.appName || app.name || ''
            });
            allApps.push(app);
          });
        }

        menuList.push(menuItem);
      }
    }

    // 获取推荐专题
    const recommendList: any[] = [];
    const allSpecials = await fetch(`/api/appSpecial/list`)
      .then(r => r.json())
      .catch(() => ({ code: 0, data: [] }));
    if (allSpecials.code === 0 && allSpecials.data) {
      for (const s of allSpecials.data) {
        if (appIds.includes(String(s.id)) && String(s.id) !== String(id)) {
          recommendList.push(s);
        }
      }
    }

    // 获取任务统计
    const flowStats = await fetchTaskStats();

    // 组装完整数据
    detailData.value = {
      id,
      title: specialData.title || '',
      description: specialData.content || '',
      backgroundImage: specialData.backgroundType === '1' ? specialData.image : '',
      titleColor: '#fff',
      descColor: 'rgba(255,255,255,0.8)',
      themeApp: appDetails,
      themeReason: specialData.tJdesp || '',
      menuList,
      appList: allApps,
      newsTabs: [
        {
          id: '1',
          name: '新闻公告',
          newsList: []
        }
      ],
      groupParameter: {},
      flowStats,
      unreadCount: 0,
      recommendList,
      classifyList
    };
  } catch (error) {
    console.error('加载专题详情失败:', error);
    message.error('加载专题详情失败');
  } finally {
    loading.value = false;
  }
}

// 打开应用
function handleOpenApp(app: any) {
  // 兼容处理应用打开
  if (app.url) {
    window.open(app.url, app.target || '_self');
  } else if (app.systemUrl) {
    window.open(app.systemUrl, '_blank');
  } else if (app.id) {
    // 跳转到应用详情
    router.push({ path: '/app-admin/detail', query: { id: String(app.id) } });
  }
}

// 跳转到专题详情
function goToSpecialDetail(item: any) {
  router.push({
    path: '/app-special/detail',
    query: { id: String(item.id), style: String(item.style || 1) }
  });
}

// 返回列表
function goBack() {
  router.push('/app-special');
}

// 跳转到消息中心
function handleGoToMessage() {
  router.push('/message');
}

// 跳转到我发起的
function handleGoToSponsor() {
  router.push('/flow/my-initiated');
}

// 跳转到待办
function handleGoToTodo() {
  router.push('/process/task?tab=todo');
}

// 跳转到已阅
function handleGoToRead() {
  router.push('/process/task?tab=read');
}

// 菜单选择
function handleSelectMenu(menu: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

// Tab切换
function handleSelectTab(tab: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

// 搜索
function handleSearch(keyword: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

onMounted(() => {
  fetchDetail();
});

// 暴露方法给子组件使用
defineExpose({
  handleOpenApp,
  goToSpecialDetail,
  goBack
});
</script>

<template>
  <div class="special-detail">
    <NSpin :show="loading">
      <NResult v-if="!detailData.id && !loading" status="warning" title="未找到专题" description="专题不存在或已被删除">
        <template #footer>
          <NButton @click="goBack">返回</NButton>
        </template>
      </NResult>

      <template v-else>
        <!-- 返回按钮 -->
        <div class="mb-16px">
          <NButton quaternary @click="goBack">
            <template #icon>
              <span class="i-material-symbols:arrow-back-rounded" />
            </template>
            返回列表
          </NButton>
        </div>

        <component
          :is="currentComponent"
          :title="detailData.title"
          :description="detailData.description"
          :background-image="detailData.backgroundImage"
          :title-color="detailData.titleColor"
          :desc-color="detailData.descColor"
          :menu-list="detailData.menuList"
          :app-list="detailData.appList"
          :news-tabs="detailData.newsTabs"
          :group-parameter="detailData.groupParameter"
          :flow-stats="detailData.flowStats"
          :unread-count="detailData.unreadCount"
          :display-diagram="detailData.displayDiagram"
          :user-info="detailData.userInfo"
          :theme-app="detailData.themeApp"
          :theme-reason="detailData.themeReason"
          :recommend-list="detailData.recommendList"
          @open-app="handleOpenApp"
          @go-to-special="goToSpecialDetail"
          @go-to-message="handleGoToMessage"
          @go-to-sponsor="handleGoToSponsor"
          @go-to-todo="handleGoToTodo"
          @go-to-read="handleGoToRead"
          @select-menu="handleSelectMenu"
          @select-tab="handleSelectTab"
          @search="handleSearch"
        />
      </template>
    </NSpin>
  </div>
</template>

<style scoped>
.special-detail {
  min-height: calc(100vh - 120px);
  padding: 16px;
  border-radius: 8px;
}
</style>
