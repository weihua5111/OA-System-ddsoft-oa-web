<!--
  服务页配置实例 - 大厅页面
  
  说明：
  - 这是 /wecom/edit 中某一条配置的实例页面
  - 访问路径：/wecom/hall/{id}，其中 {id} 是配置的主键
  - 页面复用 wecom-hall.vue 组件，通过 config prop 传入配置数据
  - wecom-hall.vue 接收到 config 后，用配置值替换默认的硬编码内容
  
  配置与页面元素的对应关系：
  1. 头部设置
     - 欢迎语 → 顶部通栏的 <span>{{welcomeText}}</span>
     - 系统名称 → 政府头部的 <h1>{{systemName}}</h1>
     - 系统副标题 → 政府头部的 <p>{{systemSubtitle}}</p>
     - Logo → 政府头部的 logo 区域（配置了显示图片，否则显示默认 emoji）
     - 头部链接 → 顶部通栏右侧的链接列表
  2. 菜单设置
     - 菜单绑定 → 主导航栏的菜单项（数据来自 /menu-admin/home 菜单管理）
  3. 横幅设置
     - 轮播图 → Banner 背景区域的轮播内容
     - 应用 → Banner 右侧区域显示的应用入口
     - 通知公告栏目 → Banner 右侧的通知公告卡片标题和内容
  4. 动态数据开关
     - 打开 → 显示数据统计看板（进驻事项总数、全程网办率等）
     - 关闭 → 不显示数据统计看板
  5. 内容区设置
     - 高频办事入口 tab 名称 → 内容区第 1 块的 section 标题
     - 主题集成服务 tab 名称 → 内容区第 2 块的 section 标题
     - 资讯信息标题 → 内容区第 3 块的 section 标题
     - 政策速递标题 → 内容区第 4 块的 section 标题
     - 便民服务矩阵 tab 名称 → 内容区第 5 块的 section 标题
     - 每块的"更多"链接 → section 右侧的"更多 >"链接
     - 每块的样式 → 应用卡片的显示样式（正方形/长方形/卡片）
-->

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NSpin } from 'naive-ui';
import { fetchServicePageConfigById } from '@/service/api/modules/servicePageConfig';
import { $t } from '@/locales';
import WecomHall from '../components/wecom-hall.vue';

const route = useRoute();
const router = useRouter();

/** 从 /wecom/edit 保存的 configJson 解析出来的配置结构 */
interface HallConfig {
  welcomeText?: string;
  systemName?: string;
  systemSubtitle?: string;
  themeColor?: string;
  logoUrl?: string;
  menuBinding?: string;
  dynamicData?: boolean;
  bannerCarousel?: string;
  bannerApp?: string;
  bannerNoticeColumn?: string;
  headerLinks?: Array<{ name: string; url: string }>;
  contentRows?: Array<{
    kind: 'app' | 'info';
    title: string;
    app?: string;
    column?: string;
    moreUrl?: string;
    style?: string;
    repeatable?: boolean;
    label?: string;
  }>;
}

const loading = ref(true);
const error = ref<string | null>(null);
/** 传给 WecomHall 的配置数据，undefined 时 WecomHall 用默认值 */
const hallConfig = ref<HallConfig | undefined>(undefined);

/** 加载配置数据 */
async function loadConfig() {
  loading.value = true;
  error.value = null;

  try {
    const id = route.params.id as string;
    if (!id) {
      error.value = $t('wecom.errMissingConfigId');
      return;
    }

    const res = await fetchServicePageConfigById(id);
    // createFlatRequest 的外层 data 是请求结果；部分场景内层仍保留后端 R.data，统一展开到实体对象。
    const firstLayer = (res as any)?.data ?? res;
    const data = firstLayer?.configJson ? firstLayer : (firstLayer?.data ?? firstLayer);

    if (!data) {
      error.value = $t('wecom.errConfigNotFound');
      return;
    }

    // 解析 configJson
    if (data.configJson) {
      try {
        hallConfig.value = JSON.parse(data.configJson) as HallConfig;
      } catch (e) {
        console.error('解析 configJson 失败:', e);
        error.value = $t('wecom.errConfigFormat');
      }
    }
  } catch (e) {
    console.error('加载配置失败:', e);
    error.value = $t('wecom.errLoadConfig');
  } finally {
    loading.value = false;
  }
}

/** 返回编辑页面 */
function goBack() {
  router.push('/wecom/edit');
}

onMounted(loadConfig);
</script>

<template>
  <div class="hall-page-wrapper">
    <!-- 加载中 -->
    <div v-if="loading" class="loading-mask">
      <NSpin size="large" />
      <p class="loading-text">{{ $t('wecom.loadingConfig') }}</p>
    </div>

    <!-- 错误提示 -->
    <div v-else-if="error" class="error-mask">
      <div class="error-card">
        <p class="error-msg">{{ error }}</p>
        <button class="back-btn" @click="goBack">{{ $t('wecom.backToConfigList') }}</button>
      </div>
    </div>

    <!-- 正常内容：把配置传给 WecomHall 组件渲染完整大厅页面 -->
    <WecomHall v-else :config="hallConfig" :instance-id="String(route.params.id || '')" />
  </div>
</template>

<style scoped>
.hall-page-wrapper {
  width: 100%;
  /* 20261101-改为 100%：大厅已由 BlankLayout 迁到框架布局（菜单 tab 标签页要在应用框架内打开），
     100vh 会超出内容区高度并撑出滚动条；100% 在两种模式下都能贴合内容区。 */
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.hall-page-wrapper :deep(.hall-shell) {
  flex: 1;
  min-height: 0;
}

.loading-mask {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
}

.loading-text {
  color: var(--text-2);
  font-size: 14px;
}

.error-mask {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
}

.error-card {
  text-align: center;
}

.error-msg {
  color: #f53f3f;
  margin-bottom: 16px;
}

.back-btn {
  padding: 8px 24px;
  background: #165dff;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}

.back-btn:hover {
  opacity: 0.9;
}
</style>
