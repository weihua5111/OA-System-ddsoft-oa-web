<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NIcon, NInput, NLayout, NLayoutContent, NLayoutHeader, NSpin, useMessage } from 'naive-ui';
import { fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import Logo from '@/components/Logo.vue';
import FaMenu from '@/components/Menu/FaMenu.vue';
import PageFrame from '@/components/PageFrame.vue';
import RightOperateArea from './components/RightOperateArea.vue';

defineOptions({ name: 'MenuNavigation' });

const route = useRoute();
const message = useMessage();

// 配置
const siderWidth = 200;
const headerHeight = 60;
const menusMaxNum = 8;

// 状态
const loading = ref(false);
const menus = ref<any[]>([]);
const searchKeyword = ref('');
const roleButton = ref('');
const navTheme = ref('light');
const selectedMenu = ref<any>({});

// 计算属性
const showLogo = computed(() => roleButton.value.includes('1'));
const showSearch = computed(() => roleButton.value.includes('4'));

// 加载菜单数据
async function loadMenus() {
  loading.value = true;
  try {
    const menuTypeId = route.params.id;
    if (!menuTypeId) {
      message.warning('菜单类型ID不存在');
      return;
    }

    const res = await fetchGetMenuByMenuType(menuTypeId as string, { parentId: 0 });
    if (!res.error && res.data) {
      menus.value = res.data.menuList ?? [];
    } else if (res.error) {
      message.error(res.error?.message || '加载菜单失败');
    }
  } catch (error) {
    message.error('加载菜单失败');
  } finally {
    loading.value = false;
  }
}

// 加载应用配置
async function loadAppConfig() {
  // 实际项目中应该调用API获取应用配置
  // const res = await fetchGetAppConfig();
  // if (res.code === 0) {
  //   roleButton.value = res.data.roleButton || '';
  // }
  roleButton.value = '1234'; // 默认显示所有按钮
}

// 菜单选择
function handleMenuSelect(menu: any) {
  selectedMenu.value = menu;
}

// 菜单链接
function handleMenuLink() {
  if (!selectedMenu.value.id) {
    loadMenus();
  }
  // 打开菜单
  // window.openLinkage(selectedMenu.value);
}

// 搜索
function handleSearch(value: string) {
  if (!value) {
    message.warning('请输入搜索关键词');
    return;
  }
  message.info(`搜索: ${value}`);
}

// 生命周期
onMounted(() => {
  loadMenus();
  loadAppConfig();
});
</script>

<template>
  <NLayout class="menu-navigation-container">
    <NLayoutHeader class="header" :style="{ height: `${headerHeight}px` }">
      <div class="header-content">
        <!-- Logo -->
        <Logo v-if="showLogo" :style="{ minWidth: `${siderWidth}px`, width: `${siderWidth}px` }" />

        <!-- 菜单导航 -->
        <div v-if="menus.length > 0" class="menu-area">
          <FaMenu
            :style="{ height: `${headerHeight}px`, lineHeight: `${headerHeight}px` }"
            :menus="menus"
            mode="horizontal"
            :theme="navTheme"
            @select="handleMenuSelect"
          />

          <!-- 应用按钮 -->
          <div
            class="apply-button"
            role="button"
            tabindex="0"
            @click="handleMenuLink"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <img src="/png/menu_icon_app.png" alt="应用" />
          </div>
        </div>

        <!-- 搜索栏 -->
        <div v-if="showSearch" class="search-area">
          <NInput v-model:value="searchKeyword" placeholder="搜一搜" @search="handleSearch" />
        </div>

        <!-- 右侧操作区 -->
        <RightOperateArea :role-button="roleButton" class="header-right" />
      </div>
    </NLayoutHeader>

    <!-- 内部容器区域 -->
    <NLayoutContent class="content">
      <PageFrame ref="pageFrame" />
    </NLayoutContent>
  </NLayout>
</template>

<style scoped lang="scss">
.menu-navigation-container {
  height: 100vh;
  overflow: hidden;
}

.header {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  padding: 0 16px;
}

.header-content {
  display: flex;
  align-items: center;
  height: 100%;
}

.menu-area {
  display: flex;
  align-items: center;
  flex: 1;
}

.apply-button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  cursor: pointer;

  img {
    width: 24px;
    height: 24px;
  }
}

.search-area {
  display: flex;
  align-items: center;
  margin-left: 16px;
}

.header-right {
  margin-left: auto;
}

.content {
  height: calc(100vh - 60px);
  padding: 0;
  margin: 0;
}
</style>
