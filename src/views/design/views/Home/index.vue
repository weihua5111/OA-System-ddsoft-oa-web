<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { ElMessage, ElMessageBox } from 'element-plus';
import { CopyDocument, Delete, Document, Edit, More, Search, Star, StarFilled, View } from '@element-plus/icons-vue';
import { useAuthStore as useMainAuthStore } from '@/store/modules/auth';
import { getSessionToken } from '@/utils/auth/tokenStore';
import GlobalLogo from '@/layouts/modules/global-logo/index.vue';
import { useUserStore } from '@/views/design/store';
// 2026-09-14 chenweihua：img 的 src="@/..." 不会被 Vite 解析，需 import
// 20260109-新增：导入用户模板API
// 20260327-新增：移除 duplicateUserTemplate 导入用useUserTemplateInEditor 已不再调用的旧入口
import {
  deleteUserTemplate as deleteUserTemplateApi,
  duplicateUserTemplate,
  getUserTemplateDetail,
  getUserTemplateList
} from '@/views/design/api/userTemplate';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import { TEMPLATE_BUSINESS_CATEGORIES, normalizeTemplateCategory } from '@/views/design/configs/templateCategories';
import { parseUserTemplateExtra } from '@/views/design/utils/userTemplateExtra';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 20260322-新增：补充缺失：Vue 组合式API 导入

const router = useRouter();
const userStore = useUserStore();
const { loginStatus, username } = storeToRefs(userStore);

// 2026-09-14 chenweihua：与 editor 一致——集成登录看 token/loginStatus，不依赖 design username
function hasDesignAccessToken(): boolean {
  const t = getSessionToken();
  return Boolean(t && t.length > 0 && !t.startsWith('{') && !t.startsWith('['));
}

function isIntegratedAuthMode(): boolean {
  return Boolean(
    window.localStorage.getItem('token') ||
    window.localStorage.getItem('pro__Access-Token') ||
    window.localStorage.getItem('pro__USER_ID') ||
    hasDesignAccessToken()
  );
}

function readMainDisplayName(): string {
  try {
    const mainAuth = useMainAuthStore();
    const u = mainAuth?.userInfo?.user as Record<string, any> | undefined;
    if (!u) return '';
    return String(u.nickName || u.nickname || u.userName || u.username || u.realName || u.name || '');
  } catch {
    return '';
  }
}

const displayName = computed(() => {
  if (username.value) return username.value;
  const fromMain = readMainDisplayName();
  if (fromMain) return fromMain;
  if (loginStatus.value || hasDesignAccessToken()) return '已登录';
  return '';
});

/** 仅独立运行且未登录时展示设计器自有「登录/注册」 */
const showStandaloneLoginBtn = computed(() => {
  if (isIntegratedAuthMode()) return false;
  return !displayName.value;
});

const syncIntegratedLoginToDesignStore = () => {
  if (!hasDesignAccessToken()) return;
  if (!userStore.loginStatus) userStore.setLoginStatus(true);
  if (!userStore.username) {
    const name = readMainDisplayName();
    if (name) userStore.username = name;
  }
};

// 20260322-性能优化：骨架屏加载状态，数据加载完成变为 true时显示骨架屏
const isLoading = ref(true);

// 20260329-性能优化：打开时调用延迟，按需加载
const IS_DEV = import.meta.env.DEV;
const devLog = IS_DEV ? console.log.bind(console) : () => {};
const devError = IS_DEV ? console.error.bind(console) : () => {};
const devWarn = IS_DEV ? console.warn.bind(console) : () => {};

// 20260322-新增：搜索按钮默认隐藏，点击用户头像显示入口
const showSearch = ref(false);
const searchKeyword = ref('');

// 用户模板关键词：computed 过滤前声明：
interface UserTemplate {
  id: string;
  name: string;
  description: string;
  preview: string;
  createTime?: number;
  createDate?: string;
  category?: string;
  extraJson?: string;
  /** 创建模板标记重点与当前用户同时显示：用于编辑页 */
  ownerUserId?: number;
  data: any;
}

const userTemplates = ref<UserTemplate[]>([]);
const collectedIds = ref<string[]>([]);
/** 所有模板分类标签汇总 all 筛选权限 */
const selectedMyCategory = ref<string>('all');

// 20260329-Claude-预解析 extraJson 避免在 filter/highlight 中重复调用 parseUserTemplateExtra
const userTemplatesWithExtras = computed(() =>
  userTemplates.value.map(t => {
    let _extra: ReturnType<typeof parseUserTemplateExtra> | null = null;
    return {
      ...t,
      get extra() {
        if (!_extra) _extra = parseUserTemplateExtra(t.extraJson);
        return _extra;
      }
    };
  })
);

/** 20260322-新增：搜索关键词即时过滤占位所在 */
const normalizedSearch = computed(() => searchKeyword.value.trim().toLowerCase());

const filteredUserTemplates = computed(() => {
  const q = normalizedSearch.value;
  if (!q) return userTemplatesWithExtras.value;
  return userTemplatesWithExtras.value.filter(t => {
    const extra = t.extra;
    const catLabel = normalizeTemplateCategory(t.category);
    return (
      (t.name || '').toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (extra.brief || '').toLowerCase().includes(q) ||
      (t.category || '').toLowerCase().includes(q) ||
      catLabel.toLowerCase().includes(q)
    );
  });
});

const templatesByCategory = computed(() => {
  const m = new Map<string, UserTemplate[]>();
  for (const c of TEMPLATE_BUSINESS_CATEGORIES) {
    m.set(c, []);
  }
  for (const t of filteredUserTemplates.value) {
    const cat = normalizeTemplateCategory(t.category);
    if (!m.has(cat)) m.set(cat, []);
    m.get(cat)!.push(t);
  }
  return m;
});

function templatesInCategory(cat: string) {
  return templatesByCategory.value.get(cat) || [];
}

// 20260323-新增：分类按钮字符色和空格与界面显示一致的问题
const myCategorySegments = computed(() => {
  const total = filteredUserTemplates.value.length;
  const opts: { label: string; value: string }[] = [{ label: `全部 (${total})`, value: 'all' }];
  for (const c of TEMPLATE_BUSINESS_CATEGORIES) {
    const n = (templatesByCategory.value.get(c) || []).length;
    if (n > 0) opts.push({ label: `${c} (${n})`, value: c });
  }
  return opts;
});

watch(myCategorySegments, opts => {
  const vals = new Set(opts.map(o => o.value));
  if (!vals.has(selectedMyCategory.value)) {
    selectedMyCategory.value = 'all';
  }
});

const displayedUserTemplates = computed(() => {
  if (selectedMyCategory.value === 'all') {
    const out: UserTemplate[] = [];
    for (const c of TEMPLATE_BUSINESS_CATEGORIES) {
      out.push(...(templatesByCategory.value.get(c) || []));
    }
    return out;
  }
  return templatesInCategory(selectedMyCategory.value);
});

const handleHeaderSearch = () => {
  const q = searchKeyword.value.trim();
  if (!q) return;
  if (filteredUserTemplates.value.length === 0) {
    ElMessage.info('没有找到匹配结果，请尝试其他关键词');
  }
};

/** 搜索高亮仅输出已替换成HTML的字符串用于 <mark> 中 */
function escapeHtml(s: string) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function highlightHtml(text: string, q: string): string {
  const t = text ?? '';
  const query = (q || '').trim();
  if (!query) return escapeHtml(t);
  try {
    const re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const parts = t.split(re);
    const matches = t.match(re);
    if (!matches?.length) return escapeHtml(t);
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      out += escapeHtml(parts[i]);
      if (i < matches.length) {
        out += `<mark class="search-highlight">${escapeHtml(matches[i])}</mark>`;
      }
    }
    return out;
  } catch {
    return escapeHtml(t);
  }
}

// 20260329-Claude-使用 WeakMap 通过缓存模板列表避免每次都重新解析的 Map 对象：
const _cardIntroCache = new WeakMap<UserTemplate, string>();

const userTemplateCategoryLabel = (item: UserTemplate) => normalizeTemplateCategory(item.category);

function cardIntroText(item: UserTemplate) {
  if (_cardIntroCache.has(item)) return _cardIntroCache.get(item)!;
  const ex = parseUserTemplateExtra(item.extraJson);
  const t = (ex.brief || item.description || '').trim() || '暂无介绍';
  _cardIntroCache.set(item, t);
  return t;
}

// 20260323-新增：用户模板介绍页新建浏览器窗口打开返回首页问题
// 20260329-新增：Fix: Home 与BlankLayout 中useRouter() 与soybean 主应用router不匹配userTemplateDetail 路径
// 使用并修复路径 + window.open 与设计器复用导致路径冲突的逻辑：
const openUserTemplateDetail = (item: UserTemplate) => {
  const base = window.location.origin;
  const path = `${base}/design/user-template/${item.id}`;
  window.open(path, '_blank');
};

/** 仅创建人可编辑的用于编辑器，后端会返回权限 */
const canEditUserTemplate = (item: UserTemplate) => {
  const oid = item.ownerUserId;
  if (oid == null || oid === 0) return true;
  return userStore.id === oid;
};

// 20260109-新增：从后端加载用户模板
const loadUserTemplates = async () => {
  try {
    const response = await getUserTemplateList();
    if (isBizSuccess(response) && Array.isArray(response.data)) {
      userTemplates.value = response.data.map((item: any) => ({
        id: String(item.id),
        name: item.name,
        description: item.description || '',
        preview: item.preview || '',
        createDate: item.createDate,
        category: item.category || item.typeName || item.templateType,
        ownerUserId: (() => {
          const v = item.createUserId ?? item.userId ?? item.creatorId ?? item.ownerId ?? item.createById;
          if (v == null || v === '') return undefined;
          const n = Number(v);
          return Number.isFinite(n) ? n : undefined;
        })(),
        extraJson: item.extraJson ?? item.extra_json ?? '',
        data: null
      }));
      devLog('[Home] 从后端加载用户模板成功，共', userTemplates.value.length, '个');
    } else {
      userTemplates.value = [];
    }
  } catch (e) {
    devError('[Home] 加载用户模板失败:', e);
    userTemplates.value = [];
  }
};

// 20260109-新增：从后端加载收藏的模板ID列表
const loadCollectedIds = async () => {
  try {
    const { getCollectedTemplateList } = await import('@/views/design/api/userTemplate');
    const response = await getCollectedTemplateList();
    if (isBizSuccess(response) && Array.isArray(response.data)) {
      collectedIds.value = response.data.map((item: any) => String(item.id));
      devLog('[Home] 从后端加载收藏列表成功，共', collectedIds.value.length, '个');
    } else {
      collectedIds.value = [];
    }
  } catch (e) {
    devError('[Home] 加载收藏列表失败:', e);
    collectedIds.value = [];
  }
};

const isCollected = (id: string | number) => {
  const s = String(id);
  return collectedIds.value.some(x => String(x) === s);
};

// 20260109-新增：切换收藏状态（调用后端API）
const toggleCollect = async (template: UserTemplate) => {
  try {
    const { collectUserTemplate } = await import('@/views/design/api/userTemplate');
    const currentlyCollected = collectedIds.value.includes(template.id);
    const newCollected = currentlyCollected ? '0' : '1';
    const response = await collectUserTemplate(template.id, newCollected);

    if (isBizSuccess(response)) {
      // 保存新的收藏状态
      if (currentlyCollected) {
        collectedIds.value = collectedIds.value.filter(x => String(x) !== String(template.id));
        ElMessage.success('已取消收藏');
      } else {
        collectedIds.value.push(String(template.id));
        ElMessage.success('收藏成功');
      }
    } else {
      ElMessage.error(bizErrorMessage(response, '操作失败'));
    }
  } catch (e) {
    devError('收藏操作失败:', e);
    ElMessage.error('操作失败');
  }
};

// 格式化日期 - 20260109-新增：转换返回的时间字符串格式
const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  // 格式返回娇兰格式如"2026-01-09 10:30:00" 和 ISO 格式
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  } catch (e) {
    return dateStr;
  }
};

const PREVIEW_DATA_KEY = 'yft_preview_data';

// 预览用户模板 - 20260109-新增：直接使用模板ID访问从后端获取数据
// 20260329-新增：当前页面定位嵌入sessionStorage快照后新窗口优先选择无token/SSO端内中对舰岛入口
const previewUserTemplate = async (template: UserTemplate) => {
  const displayParam = 'original' as const;
  try {
    const res: any = await getUserTemplateDetail(template.id);
    if (isBizSuccess(res) && res.data?.data) {
      let parsed = JSON.parse(res.data.data) as Record<string, unknown> | Record<string, unknown>[];
      // appendUserTemplate / 预览页共用逻辑：data 可能是 JSON 字符串或多个页面逗号分隔
      if (Array.isArray(parsed) && parsed.length > 0) {
        parsed = parsed[0] as Record<string, unknown>;
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const snapshotKey = `design_ut_preview_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
        const templateData = {
          ...parsed,
          previewDisplayMode: displayParam
        };
        sessionStorage.setItem(snapshotKey, JSON.stringify({ templateData, display: displayParam }));
        const { href } = router.resolve({
          path: '/design/preview',
          query: { snapshotKey, templateId: template.id, display: displayParam }
        });
        window.open(href, '_blank');
        return;
      }
    }
  } catch (e) {
    devWarn('[Home] 预览页处理模板数据失败:', e);
  }
  const { href } = router.resolve({
    path: '/design/preview',
    query: { templateId: template.id }
  });
  window.open(href, '_blank');
};

// 20260323-新增：编辑仅创建人可编辑；窗口打开当前模板 ID保存在此次记录中内容改为最新版本
const editUserTemplate = (template: UserTemplate) => {
  const { href } = router.resolve({
    path: '/design/editor',
    query: { templateId: template.id }
  });
  window.open(href, '_blank');
};

// 20260327-新增：useUserTemplateOpening防止重复：重试/duplicate/open
const useUserTemplateOpening = ref(false);
// 防止重复，使用模板 = 复制该模板到新的工作空间创建新 ID 后打开编辑器？保存会覆盖原模板不影响测试
const useUserTemplateInEditor = async (item: UserTemplate) => {
  if (useUserTemplateOpening.value) return;
  useUserTemplateOpening.value = true;
  try {
    const res: any = await duplicateUserTemplate(item.id);
    if (isBizSuccess(res)) {
      const newId =
        typeof res.data === 'string'
          ? res.data
          : res.data && typeof res.data === 'object' && 'id' in res.data
            ? String((res.data as { id: string }).id)
            : '';
      if (newId) {
        const { href } = router.resolve({
          path: '/design/editor',
          // appendToWorkspace优先添加到工作空间操作区，先把一份复制和作为新页面
          query: { templateId: newId, appendToWorkspace: '1' }
        });
        window.open(href, '_blank');
        ElMessage.success('已复制并加入到当前设计器页面列表');
      } else {
        ElMessage.error('复制成功但无法获取新模板ID');
      }
    } else {
      ElMessage.error(bizErrorMessage(res, '复制失败'));
    }
  } catch (e: any) {
    devError(e);
    ElMessage.error(e?.message || '打开失败');
  } finally {
    useUserTemplateOpening.value = false;
  }
};

// 删除用户模板 - 20260109-新增：使用
const handleDeleteUserTemplate = async (id: string) => {
  try {
    await ElMessageBox.confirm('确定要删除这一块吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });

    const response = await deleteUserTemplateApi(id);
    if (isBizSuccess(response)) {
      // 从列表中移除
      userTemplates.value = userTemplates.value.filter(t => t.id !== id);
      ElMessage.success('删除成功');
    } else {
      ElMessage.error(`删除失败: ${bizErrorMessage(response)}`);
    }
  } catch (e: any) {
    if (e !== 'cancel') {
      devError('删除模板失败:', e);
    }
  }
};

const handleLoginDialog = (status: boolean) => {
  if (!status) return;
  // 2026-09-14 chenweihua：集成模式下走主应用登录，不再弹设计器登录框
  if (isIntegratedAuthMode()) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    router.push(`/login?redirect=${redirect}`);
    return;
  }
  const event = new CustomEvent('show-login-dialog');
  window.dispatchEvent(event);
};

const handleUserCardCommand = (cmd: string, item: UserTemplate) => {
  switch (cmd) {
    case 'intro':
      openUserTemplateDetail(item);
      break;
    case 'preview':
      previewUserTemplate(item);
      break;
    case 'use':
      useUserTemplateInEditor(item);
      break;
    case 'edit':
      editUserTemplate(item);
      break;
    case 'delete':
      handleDeleteUserTemplate(item.id);
      break;
    default:
      break;
  }
};

/** 20260328-新增：建立DesignLoginBridge 的凭证存储与token 的白名单
 * 20260329-Claude-仅使用CustomEvent 监听token 变化到账触发，不再需要轮询 */
async function waitForDesignAuth(maxMs = 8000) {
  if (getSessionToken()) return;
  return new Promise<void>(resolve => {
    const handler = () => {
      window.removeEventListener('design:auth-ready', handler);
      resolve();
    };
    window.addEventListener('design:auth-ready', handler);
    setTimeout(() => {
      window.removeEventListener('design:auth-ready', handler);
      resolve();
    }, maxMs);
  });
}

onMounted(async () => {
  syncIntegratedLoginToDesignStore();
  await waitForDesignAuth();
  syncIntegratedLoginToDesignStore();
  await Promise.all([loadUserTemplates(), loadCollectedIds()]);
  isLoading.value = false;
  await nextTick();
});
</script>

<template>
  <div>
    <ElContainer>
      <!-- 2026-09-16 chenweihua：顶栏左右分布——左 logo+系统名，右搜索+用户名 -->
      <ElHeader class="home-header border-b-[1px]">
        <div class="home-logo-col">
          <GlobalLogo class="home-site-logo" />
        </div>
        <div class="col-user">
          <div v-if="showSearch" class="header-search">
            <ElInput
              v-model="searchKeyword"
              class="search-input"
              placeholder="搜索模板..."
              clearable
              size="small"
              @keyup.enter="handleHeaderSearch"
              @clear="handleHeaderSearch"
            >
              <template #prefix>
                <ElIcon style="width: 14px; height: 14px"><Search /></ElIcon>
              </template>
            </ElInput>
          </div>
          <ElTooltip :content="showSearch ? '收起搜索' : '展开搜索'" placement="bottom">
            <ElIcon class="search-btn" :class="{ active: showSearch }" @click="showSearch = !showSearch">
              <Search />
            </ElIcon>
          </ElTooltip>
          <div v-if="displayName" class="ml-2 cursor-pointer">
            <ElTag>{{ displayName }}</ElTag>
          </div>
          <!-- 2026-09-14 chenweihua：集成登录（与 editor 一致）不展示设计器自有登录/注册 -->
          <div v-else-if="showStandaloneLoginBtn" class="ml-2">
            <ElButton type="primary" size="small" @click="handleLoginDialog(true)">登录/注册</ElButton>
          </div>
        </div>
      </ElHeader>
      <ElContainer>
        <ElMain id="main" class="h-lvh">
          <!-- 性能优化：骨架屏优化首次加载数据创建骨架屏数量完成显示，切换速度 -->
          <!-- v-if/v-else 骨架屏优化：懒加载骨架屏创建时机骨架屏标记加载完成立即显示真实内容 -->
          <div v-if="isLoading">
            <!-- 骨架屏加载：分类标签栏双层与实际列表对比显示：先显示全部标签骨架加载完成才显示真实数据 -->
            <div class="skeleton-segmented-bar mb-1 mt-[18px]"></div>
            <div class="template-cards-grid">
              <div v-for="i in 3" :key="i" class="template-card skeleton-card-layout">
                <div class="card-header">
                  <div class="skeleton-thumb"></div>
                  <div class="skeleton-info-col">
                    <div class="skeleton-line w-3/4"></div>
                    <div class="skeleton-pill mt-2"></div>
                  </div>
                  <div class="skeleton-actions">
                    <div class="skeleton-mini"></div>
                    <div class="skeleton-mini"></div>
                  </div>
                </div>
                <div class="skeleton-line mt-3 w-full"></div>
                <div class="skeleton-line mt-2 w-full"></div>
              </div>
            </div>
          </div>

          <!-- 首次加载模板：筛选模板完成显示全部项目名称模板数量，去除骨架屏加载后的临时标签 -->
          <!-- v-if 判断有用户模板才显示此区域 -->
          <template v-if="userTemplates.length > 0">
            <!-- 分类标签lock=false时增加展开折叠布局和内部el-segmented block 使得每页分类 -->
            <div class="home-category-segmented mb-1 mt-[18px]">
              <ElSegmented v-model="selectedMyCategory" :options="myCategorySegments" />
            </div>
            <!-- 无匹配时显示提示 -->
            <div v-if="searchKeyword.trim() && displayedUserTemplates.length === 0" class="mb-3 text-sm text-gray-400">
              无匹配结果
            </div>
            <!-- 卡片加载必须避免触发悬浮动作导致重复触发 -->
            <div class="template-cards-grid">
              <div
                v-for="item in displayedUserTemplates"
                :key="item.id"
                class="template-card"
                role="button"
                tabindex="0"
                @click="openUserTemplateDetail(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="card-header">
                  <div class="card-thumb">
                    <img v-if="item.preview" :src="item.preview" alt="" class="thumb-img" />
                    <div v-else class="thumb-placeholder">
                      <ElIcon :size="28"><Document /></ElIcon>
                    </div>
                  </div>
                  <div class="card-info">
                    <div class="card-title" :title="item.name">
                      <span v-if="!searchKeyword.trim()">{{ item.name }}</span>
                      <span v-else v-html="sanitizeRichTextHtml(highlightHtml(item.name, searchKeyword))"></span>
                    </div>
                    <!-- 分类标签下每个卡片类型样式显示全部分组类别 -->
                    <span class="card-category">
                      <template v-if="!searchKeyword.trim()">{{ userTemplateCategoryLabel(item) }}</template>
                      <span v-else v-html="sanitizeRichTextHtml(highlightHtml(userTemplateCategoryLabel(item), searchKeyword))"></span>
                    </span>
                  </div>
                  <!-- 操作栏整体定位样式设置距离三点菜单水平导航链接 -->
                  <div class="card-actions" @click.stop>
                    <ElTooltip :content="isCollected(item.id) ? '取消收藏' : '添加收藏'" placement="top">
                      <span
                        class="card-star-mini"
                        :class="{ 'is-collected': isCollected(item.id) }"
                        role="button"
                        tabindex="0"
                        @click.stop="toggleCollect(item)"
                        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                      >
                        >
                        <ElIcon :size="16">
                          <StarFilled v-if="isCollected(item.id)" />
                          <Star v-else />
                        </ElIcon>
                      </span>
                    </ElTooltip>
                    <ElDropdown trigger="click" @command="(cmd: string) => handleUserCardCommand(cmd, item)">
                      <span class="card-more" @click.stop>
                        <ElIcon :size="14"><More /></ElIcon>
                      </span>
                      <template #dropdown>
                        <!-- 预览/ 使用此模板/ 仅创建人可编辑/ 删除 -->
                        <ElDropdownMenu>
                          <ElDropdownItem command="intro">
                            <ElIcon class="mr-1"><View /></ElIcon>
                            介绍
                          </ElDropdownItem>
                          <ElDropdownItem command="preview">
                            <ElIcon class="mr-1"><View /></ElIcon>
                            预览
                          </ElDropdownItem>
                          <ElDropdownItem command="use">
                            <ElIcon class="mr-1"><CopyDocument /></ElIcon>
                            使用此模板
                          </ElDropdownItem>
                          <ElDropdownItem v-if="canEditUserTemplate(item)" command="edit">
                            <ElIcon class="mr-1"><Edit /></ElIcon>
                            编辑
                          </ElDropdownItem>
                          <ElDropdownItem command="delete" divided>
                            <ElIcon class="mr-1"><Delete /></ElIcon>
                            删除
                          </ElDropdownItem>
                        </ElDropdownMenu>
                      </template>
                    </ElDropdown>
                  </div>
                </div>
                <div class="card-desc">
                  <template v-if="!searchKeyword.trim()">{{ cardIntroText(item) }}</template>
                  <span v-else v-html="sanitizeRichTextHtml(highlightHtml(cardIntroText(item), searchKeyword))"></span>
                </div>
              </div>
            </div>
          </template>
        </ElMain>
      </ElContainer>
    </ElContainer>
  </div>
</template>

<style lang="scss" scoped>
.home-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0 16px;
  box-sizing: border-box;
}
.home-logo-col {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  height: 50px;
  overflow: visible;
}
.home-site-logo {
  width: auto;
  max-width: none;
  /* GlobalLogo 自带 overflow-hidden，顶栏需露出完整系统名 */
  :deep(a) {
    overflow: visible;
    padding-left: 0;
  }
  :deep(h2) {
    display: block;
    white-space: nowrap;
  }
}
.col-user {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  margin-left: auto;
  gap: 8px;

  .search-btn {
    font-size: 18px;
    color: #666;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
    transition:
      color 0.2s,
      background-color 0.2s;
    &:hover {
      color: $themeColor;
      background-color: rgba($themeColor, 0.08);
    }
    &.active {
      color: $themeColor;
    }
  }

  .header-search {
    .search-input {
      width: 220px;
    }
  }
}
.el-aside .el-menu .el-menu-item {
  height: 40px;
  padding-left: 0;
  padding-right: 0;
  margin-left: var(--el-menu-level-padding);
  border-radius: 5px;
  &:hover {
    background-color: #f1f2f4;
  }
}
.el-aside .el-menu .is-active {
  background-color: #f1f2f4;
}
// 20260322-新增：加载占位骨架：逻辑 + 标/类别 + 标题 + 操作栏
// 20260323-新增：分类按钮横排导致下沉；每个区块固定不触发，做显示超 + 数量顶，避免 el-segmented 超出容器宽度溢出
.home-category-segmented {
  display: block;
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  box-sizing: border-box;
  padding-bottom: 2px;
  :deep(.el-segmented) {
    width: max-content;
    max-width: none;
    --el-segmented-item-padding: 8px 14px;
    --el-border-radius-base: 8px;
  }
  :deep(.el-segmented__group) {
    flex-wrap: nowrap !important;
  }
  :deep(.el-segmented__item) {
    flex: 0 0 auto !important;
    flex-shrink: 0 !important;
    max-width: none !important;
    white-space: nowrap !important;
    overflow: visible !important;
    text-overflow: clip !important;
    padding: var(--el-segmented-item-padding);
    font-size: 13px;
  }
  :deep(.el-segmented-item) {
    flex: 0 0 auto !important;
    flex-shrink: 0 !important;
    max-width: none !important;
    white-space: nowrap !important;
  }
}

.template-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
  padding: 12px 0 16px;
}

.template-card {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 14px;
  padding: 16px 18px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
  transition:
    box-shadow 0.25s,
    border-color 0.25s;
  cursor: pointer;

  &:hover {
    border-color: #dcdcdc;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  }

  .card-header {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .card-thumb {
    flex-shrink: 0;
    width: 64px;
    height: 64px;
    border-radius: 8px;
    border: 1px solid #eee;
    overflow: hidden;
    cursor: pointer;
    background: #f7f7f7;

    .thumb-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .thumb-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ccc;
    }
  }

  .card-info {
    flex: 1;
    min-width: 0;
    padding-top: 2px;
  }

  .card-title {
    font-size: 16px;
    font-weight: 600;
    color: #1a1a1a;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .card-category {
    display: inline-block;
    margin-top: 8px;
    padding: 2px 10px;
    font-size: 12px;
    color: #333;
    background: #f0f0f0;
    border-radius: 999px;
  }

  .card-actions {
    display: flex;
    align-items: center;
    gap: 0;
    flex-shrink: 0;
  }

  .card-star-mini {
    cursor: pointer;
    padding: 6px 4px;
    color: #c0c4cc;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    border-radius: 4px;
    &.is-collected {
      color: #e6a23c;
    }
    &:hover {
      color: #e6a23c;
      background: rgba(230, 162, 60, 0.08);
    }
  }

  /* 三点菜单 */
  .card-more {
    flex-shrink: 0;
    cursor: pointer;
    padding: 6px 4px;
    color: #909399;
    line-height: 1;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    transform: rotate(90deg);
    :deep(svg) {
      transform: scale(0.88);
    }

    &:hover {
      color: $themeColor;
      background: rgba($themeColor, 0.08);
    }
  }

  /* 描述最多3行 */
  .card-desc {
    margin-top: 14px;
    font-size: 13px;
    line-height: 1.55;
    color: #666;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
  }
}
</style>

<style scoped>
:deep(.row-home .el-input .el-select) {
  width: 115px;
  height: 40px;
}
:deep(.row-home .el-input .el-select__wrapper) {
  width: 115px;
  height: 40px;
}

/* 性能优化：骨架屏优化首次加载数据创建骨架屏数量完成显示加载后切换速度 */
.skeleton-line {
  height: 12px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
  border-radius: 4px;
}
.skeleton-card-layout {
  border: 1px solid #eee;
  border-radius: 14px;
  padding: 16px 18px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.skeleton-thumb {
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  border-radius: 8px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
}
.skeleton-info-col {
  flex: 1;
  min-width: 0;
  padding-top: 4px;
}
.skeleton-pill {
  height: 22px;
  width: 72px;
  border-radius: 999px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
}
.skeleton-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  margin-top: 2px;
}
.skeleton-mini {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
}
.search-highlight {
  background: #fff3bf;
  color: inherit;
  padding: 0 2px;
  border-radius: 2px;
  font-weight: inherit;
}
.skeleton-segmented-bar {
  height: 36px;
  max-width: 520px;
  border-radius: 8px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
}
@keyframes skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>
