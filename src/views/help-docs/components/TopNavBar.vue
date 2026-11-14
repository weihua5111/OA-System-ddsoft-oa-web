<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NModal, NSelect } from 'naive-ui';
import { saveHelpDocs } from '@/service/api/help-docs';
import { fetchGetMenuByMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { MenuTreeResponse, MenuType } from '@/service/api/system/menu-admin';
import { uploadFile } from '@/service/api/system/personal-setting';
// 20261112-chenweihua：logo 存的是相对路径（/filemanager/...），直接用 <img> 会缺前缀导致 404，
// 统一走预览 URL 归一化（剥掉误加的 /api、保留静态模块原样交给 Vite 代理）
import { useAuthStore } from '@/store/modules/auth';
import { resolvePreviewFileUrl } from '@/components/file-viewer/resolve-file-url';
import type { FileListItem } from '@/types/api/filemanager';
import type { HelpDocsConfig, HelpDocsFolderRef } from '@/types/api/help-docs';
import FileSelector from '@/views/_business/filemanager/filemanager/components/FileSelector.vue';
import { isFolderItem } from '../doc-mapper';
import { useHelpDocsConfig } from '../useHelpDocsConfig';

const router = useRouter();
const keyword = ref('');
const { config, loadHelpDocsConfig, setHelpDocsConfig } = useHelpDocsConfig();
const authStore = useAuthStore();

/**
 * 20261114-chenweihua：「文库配置」入口仅管理员可见。
 * 判定与 useAuth/hasAuth、v-auth 指令的超管口径完全一致：
 * 角色 admin / superadmin、权限通配符 *:*:*、静态路由超管，任一命中即管理员。只有用户是admin时才显示这个按钮。以外可以改为用角色控制
 */
const isAdmin = computed(
  () =>
    authStore.isLogin &&
    (authStore.userInfo.roles.includes('admin') ||
      authStore.userInfo.roles.includes('superadmin') ||
      authStore.userInfo.permissions.includes('*:*:*') ||
      authStore.isStaticSuper)
);

function search() {
  if (!keyword.value.trim()) return;
  router.push(`/help-docs/category/all?q=${encodeURIComponent(keyword.value.trim())}`);
}

// ==================== 顶栏展示 ====================

/** 文库名称：配置为空时回退到默认文案 */
const displayName = computed(() => config.value.name?.trim() || '帮文库');
/** logo 地址：配置为空时回退为「帮」字占位块；非空时归一化成浏览器可直取的地址 */
const logoUrl = computed(() => resolvePreviewFileUrl(config.value.logoUrl));

/** 顶部导航二级项（文件夹链接） */
interface NavSub {
  name: string;
  folderId: string;
}

/** 顶部导航一级项（分组）；folderId 非空表示一级自己就是文件夹链接，可直接点 */
interface NavCategory {
  name: string;
  folderId?: string;
  subs: NavSub[];
}

/**
 * 20261112-chenweihua：顶部菜单 = 配置里绑定菜单套（/menu-admin/home 的菜单类型）下
 * 「链接类型=文件(12) 且对应链接是文件夹」的菜单。
 *
 * <p>渲染两种结构：一级分组 + 二级文件夹链接；或一级直接就是文件夹链接（菜单只建一层）。
 * 三级及更深一律不显示，与需求一致。一级若是分组则本身不可点 —— 点二级才进文件夹详情页。</p>
 */
const FOLDER_LINK_TYPE = '12';
const categories = ref<NavCategory[]>([]);

/** 兼容后端两种列名口径（驼峰别名 / 原始蛇形） */
function field(row: Record<string, any>, camel: string, snake: string) {
  return row[camel] ?? row[snake];
}

/** 平铺菜单 → 一级(含二级文件夹) 结构，过滤掉没有文件夹子项的分组 */
function buildCategories(rows: Array<Record<string, any>>): NavCategory[] {
  if (!rows.length) return [];
  const childrenMap = new Map<string, Array<Record<string, any>>>();
  const idSet = new Set<string>();
  rows.forEach(row => {
    const id = String(field(row, 'id', 'menuId') ?? '');
    if (id) idSet.add(id);
  });
  rows.forEach(row => {
    const pid = String(field(row, 'parentId', 'parent_id') ?? '');
    if (!pid || !idSet.has(pid)) return;
    const list = childrenMap.get(pid) ?? [];
    list.push(row);
    childrenMap.set(pid, list);
  });

  const isFolderMenu = (row: Record<string, any>) =>
    String(field(row, 'urlType', 'url_type') ?? '') === FOLDER_LINK_TYPE &&
    Boolean(String(field(row, 'urlCorresponding', 'url_corresponding') ?? ''));

  return (
    rows
      .filter(row => {
        const pid = String(field(row, 'parentId', 'parent_id') ?? '');
        return !pid || !idSet.has(pid);
      })
      .map(row => {
        const id = String(field(row, 'id', 'menuId') ?? '');
        // 20261114-chenweihua：一级菜单本身也可能就是文件夹链接（菜单只建一层时最常见）。
        // 以前只认「一级分组 + 二级文件夹」，这种单层结构会被下面的 subs.length>0 过滤掉，
        // 表现为「文库配置里选了菜单，但首页顶部导航什么都不显示」。
        const selfFolderId = isFolderMenu(row)
          ? String(field(row, 'urlCorresponding', 'url_corresponding') ?? '').trim()
          : '';
        return {
          name: String(field(row, 'name', 'menuName') ?? ''),
          folderId: selfFolderId || undefined,
          subs: (childrenMap.get(id) ?? []).filter(isFolderMenu).map(sub => ({
            name: String(field(sub, 'name', 'menuName') ?? ''),
            folderId: String(field(sub, 'urlCorresponding', 'url_corresponding') ?? '')
          }))
        };
      })
      // 既没有文件夹子项、自己也不是文件夹链接的分组没有任何可点内容，直接不渲染
      .filter(category => category.name && (category.folderId || category.subs.length > 0))
  );
}

/**
 * 20261112-chenweihua：顶部菜单短时缓存。
 *
 * <p>首页 ↔ 文件夹详情 ↔ 文件详情之间来回跳转时本组件会被反复挂载，每次都重新请求
 * 菜单树属于纯浪费。这里按菜单套ID缓存 60 秒：既扛住连续跳转，又不会在菜单被改动后
 * 长时间显示过期导航（保存配置时还会主动失效一次）。</p>
 */
const CATEGORIES_TTL = 60 * 1000;
const categoriesCache = new Map<string, { at: number; list: NavCategory[] }>();

/** 按菜单套ID加载顶部导航 */
async function loadCategories(menuTypeId?: string) {
  const typeId = String(menuTypeId ?? '').trim();
  if (!typeId) {
    categories.value = [];
    return;
  }
  const cached = categoriesCache.get(typeId);
  if (cached && Date.now() - cached.at < CATEGORIES_TTL) {
    categories.value = cached.list;
    return;
  }
  try {
    const res = await fetchGetMenuByMenuType(typeId);
    // 菜单接口是 flat 模式：正常返回 { data, error }，这里兼容两种取值
    const payload = ((res as any)?.data ?? res) as MenuTreeResponse;
    categories.value = buildCategories((payload?.menuList ?? []) as Array<Record<string, any>>);
    categoriesCache.set(typeId, { at: Date.now(), list: categories.value });
  } catch {
    categories.value = [];
  }
}

/** 点二级菜单 → 文件夹详情页（folderId 即文件管理器文件夹ID，name 用于页面标题） */
function openFolder(sub: NavSub) {
  router.push({ path: `/help-docs/category/${sub.folderId}`, query: { name: sub.name } });
}

/**
 * 20261114-chenweihua：二级菜单「收起/展开」高度。
 *
 * <p>需求：两行以内直接全显示，第三行起才靠鼠标悬浮展开。
 * 三个常量与模板里的 grid-cols-3 / leading-[18px] / gap-y-1 一一对应，改样式时同步改这里。</p>
 *
 * <p>为什么算出精确像素而不是写死一个 max-h：菜单项数量不定，写死的值要么把长菜单裁掉、
 * 要么让过渡动画大部分时间在空跑。行数 ≤ 2 时收起值与展开值相等，悬浮天然不产生变化，
 * 不需要额外加判断。</p>
 */
const SUB_COLUMNS = 3;
const SUB_ROW_HEIGHT = 18;
const SUB_ROW_GAP = 4;
const SUB_VISIBLE_ROWS = 2;

function subsHeightStyle(count: number) {
  const rows = Math.ceil(count / SUB_COLUMNS);
  const toPx = (n: number) => `${n * SUB_ROW_HEIGHT + Math.max(0, n - 1) * SUB_ROW_GAP}px`;
  return {
    '--subs-collapsed': toPx(Math.min(rows, SUB_VISIBLE_ROWS)),
    '--subs-full': toPx(rows)
  };
}

// ==================== 文库配置弹框 ====================

const showConfig = ref(false);
const saving = ref(false);
/** 弹框草稿：打开时从共享配置深拷贝，取消不影响已保存值 */
const draft = ref<HelpDocsConfig>({});
/** 弹框里的 logo 预览地址（同样需要归一化，否则上传后预览是坏图） */
const draftLogoUrl = computed(() => resolvePreviewFileUrl(draft.value.logoUrl));

const menuTypeOptions = ref<Array<{ label: string; value: string }>>([]);

async function loadMenuTypes() {
  try {
    const res = await fetchGetMenuTypeList();
    // flat 模式返回 { data, error }；取不到数组时直接当空列表，避免对对象调 map
    const raw = (res as any)?.data ?? (res as any);
    const list: MenuType[] = Array.isArray(raw) ? raw : [];
    menuTypeOptions.value = list
      .map(item => {
        // idStr 是后端显式给出的字符串 ID（防大数精度丢失），优先用它
        const value = String(item.idStr || item.id || item.menuTypeId || '');
        return { label: item.name || `菜单套-${value}`, value };
      })
      .filter(option => option.value);
  } catch {
    menuTypeOptions.value = [];
  }
}

async function openConfig() {
  draft.value = JSON.parse(JSON.stringify(config.value ?? {}));
  if (!menuTypeOptions.value.length) await loadMenuTypes();
  showConfig.value = true;
}

// ---- 文件夹选择（复用文件管理器的 FileSelector，只选文件夹） ----
const pickerVisible = ref(false);
const pickerMode = ref<'common' | 'hot'>('common');

function openPicker(mode: 'common' | 'hot') {
  pickerMode.value = mode;
  pickerVisible.value = true;
}

/** 选择器确认：只接受文件夹（需求：常用/热门文档都只能选文件夹）；常用取第一个，热门去重追加 */
function handleFolderPicked(files: FileListItem[]) {
  const picked: HelpDocsFolderRef[] = (files ?? [])
    .filter(file => isFolderItem(file))
    .map(file => ({ id: String(file.id ?? ''), name: file.fileName || '' }))
    .filter(item => item.id);
  if (!picked.length) {
    window.$message?.warning('请选择文件夹');
    return;
  }
  if (pickerMode.value === 'common') {
    draft.value.commonFolder = picked[0];
    return;
  }
  const merged = [...(draft.value.hotFolders ?? [])];
  picked.forEach(item => {
    if (!merged.some(exist => exist.id === item.id)) merged.push(item);
  });
  draft.value.hotFolders = merged;
}

/** 移除热门文件夹中的一个 */
function removeHotFolder(id: string) {
  draft.value.hotFolders = (draft.value.hotFolders ?? []).filter(item => item.id !== id);
}

/** 清空常用文件夹（只读输入框没有清除入口，单独给一个） */
function clearCommonFolder() {
  draft.value.commonFolder = null;
}

// ---- logo 上传（走统一附件上传，存相对路径） ----
const logoUploading = ref(false);

async function handleLogoPick(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = ''; // 允许再次选择同一个文件
  if (!file) return;
  logoUploading.value = true;
  try {
    const uploaded = await uploadFile(file, 'filemanager');
    const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    draft.value.logoUrl = info?.fileHref || '';
    window.$message?.success('logo 上传成功');
  } catch {
    window.$message?.error('logo 上传失败');
  } finally {
    logoUploading.value = false;
  }
}

async function handleSave() {
  saving.value = true;
  try {
    // 存一份快照：既提交给后端，也作为共享配置。
    // 不能把 draft 本身交给 setHelpDocsConfig —— 那是同一个引用，
    // 用户保存后继续在弹框里改（不点保存就关闭），顶栏会跟着变化且与后端不一致。
    const snapshot: HelpDocsConfig = JSON.parse(JSON.stringify(draft.value ?? {}));
    // 20261114-chenweihua：request 是 flat 封装，业务失败不会抛异常（返回 { data, error }），
    // 必须显式判断 error，否则保存失败也会关弹框并提示「已保存」，与后端真实状态不一致。
    const res = await saveHelpDocs(snapshot);
    if (res.error) throw res.error;
    setHelpDocsConfig(snapshot);
    // 菜单可能刚在菜单管理里改过，主动失效缓存后重新拉取
    categoriesCache.delete(String(snapshot.menuTypeId ?? '').trim());
    await loadCategories(snapshot.menuTypeId);
    showConfig.value = false;
    window.$message?.success('文库配置已保存');
  } catch {
    window.$message?.error('文库配置保存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  const cfg = await loadHelpDocsConfig();
  await loadCategories(cfg.menuTypeId);
});
</script>

<template>
  <header class="sticky top-0 z-40 bg-[var(--hd-surface)]">
    <div class="grid grid-cols-[1fr_auto_1fr] mx-auto max-w-[1440px] items-center gap-4 px-6 py-3">
      <RouterLink to="/help-docs" class="flex shrink-0 items-center justify-self-start gap-2">
        <!-- 配置了 logo 就用图片，否则用「帮」字占位块（需求7：这个块就是 logo 按钮的展示） -->
        <img v-if="logoUrl" :src="logoUrl" alt="logo" class="h-8 w-8 rounded-lg object-cover" />
        <span
          v-else
          class="h-8 w-8 flex items-center justify-center rounded-lg bg-[#1e6fff] text-[16px] text-white font-bold"
        >
          帮
        </span>
        <span class="text-[20px] text-[var(--hd-text-1)] font-bold">{{ displayName }}</span>
      </RouterLink>

      <div class="max-w-[800px] w-full justify-self-center">
        <div class="h-9 flex items-center rounded-full bg-[var(--hd-fill)] px-4">
          <input
            v-model="keyword"
            class="flex-1 border-none bg-transparent text-[14px] text-[var(--hd-text-1)] outline-none placeholder:text-[var(--hd-text-4)]"
            placeholder="搜索文档、模板、合同、试题..."
            @keyup.enter="search"
          />
          <button
            class="h-7 cursor-pointer rounded-full bg-[#1e6fff] px-4 text-[13px] text-white font-medium transition-colors hover:bg-[#1a5ce0]"
            @click="search"
          >
            搜索
          </button>
        </div>
      </div>

      <!-- 20261115-chenweihua：第三列放两个按钮：【记录】所有登录用户可见，【文库配置】保持仅管理员 -->
      <div class="flex items-center justify-self-end gap-1">
        <button
          class="h-8 flex cursor-pointer items-center gap-1.5 rounded-full border-none bg-transparent px-3 text-[13px] text-[var(--hd-text-2)] transition-colors hover:bg-[var(--hd-fill)] hover:text-[#1e6fff]"
          @click="router.push('/help-docs/records')"
        >
          <SvgIcon icon="lucide:history" class="text-[15px]" />
          记录
        </button>
        <!-- 20261114-chenweihua：配置入口只给管理员看 -->
        <button
          v-if="isAdmin"
          class="h-8 flex cursor-pointer items-center gap-1.5 rounded-full border-none bg-transparent px-3 text-[13px] text-[var(--hd-text-2)] transition-colors hover:bg-[var(--hd-fill)] hover:text-[#1e6fff]"
          @click="openConfig"
        >
          <SvgIcon icon="lucide:settings" class="text-[15px]" />
          文库配置
        </button>
      </div>
    </div>

    <!-- 顶部菜单：来自「文库配置→选择顶部菜单」绑定的菜单套（一级分组 + 二级文件夹，或一级即文件夹） -->
    <!-- 20261114-chenweihua：与上方「logo + 搜索」行之间加一条浅色分隔线，区分两个区域 -->
    <nav v-if="categories.length" class="border-t border-[var(--hd-border)] bg-[var(--hd-surface)]">
      <!--
        20261114-chenweihua：菜单行与下方正文用同一套宽度约束（max-w-[1440px] + px-6，
        与 index.vue / doc.vue 的 main 完全一致），卡片再 flex-1 均分剩余空间，
        所有卡片加起来的宽度就正好等于正文容器宽度，不再是「居中一小簇」。
      -->
      <div class="mx-auto max-w-[1440px] w-full flex flex-wrap gap-x-3 gap-y-2 px-6 py-3">
        <div
          v-for="category in categories"
          :key="category.folderId || category.name"
          class="group min-w-[160px] flex-1 border border-[var(--hd-border)] rounded-lg bg-[var(--hd-surface)] px-4 py-3 transition-all duration-200 hover:border-[var(--hd-nav-hover)] hover:shadow-[0_8px_24px_var(--hd-shadow)] hover:-translate-y-0.5"
          :class="category.folderId ? 'cursor-pointer' : ''"
          @click="category.folderId && openFolder({ name: category.name, folderId: category.folderId })"
        >
          <div
            class="text-center text-[16px] text-[var(--hd-text-1)] font-bold transition-colors group-hover:text-[#1e6fff]"
          >
            {{ category.name }}
          </div>
          <!-- 一级本身就是文件夹链接时没有二级项，不渲染空网格（否则卡片底部会多出一段空白） -->
          <div
            v-if="category.subs.length"
            class="nav-subs grid grid-cols-3 mt-1.5 gap-x-3 gap-y-1 overflow-hidden text-[12px] text-[var(--hd-text-3)] transition-all duration-200"
            :style="subsHeightStyle(category.subs.length)"
          >
            <span
              v-for="sub in category.subs"
              :key="sub.folderId"
              class="cursor-pointer whitespace-nowrap text-center leading-[18px] hover:text-[#1e6fff]"
              @click.stop="openFolder(sub)"
            >
              {{ sub.name }}
            </span>
          </div>
        </div>
      </div>
    </nav>

    <!-- 文库配置弹框 -->
    <NModal
      :show="showConfig"
      preset="card"
      title="文库配置"
      class="max-w-[92vw] w-[640px]"
      :bordered="false"
      @update:show="showConfig = $event"
    >
      <div class="grid grid-cols-2 gap-x-6 gap-y-5">
        <div>
          <div class="mb-2 text-[13px] text-[var(--hd-text-2)]">选择顶部菜单</div>
          <NSelect
            :value="draft.menuTypeId"
            :options="menuTypeOptions"
            placeholder="请选择"
            filterable
            clearable
            @update:value="draft.menuTypeId = $event"
          />
        </div>
        <div>
          <div class="mb-2 text-[13px] text-[var(--hd-text-2)]">选择常用文档</div>
          <!-- 常用只有一个文件夹：已选就显示成可删除的标签，未选显示添加按钮 -->
          <div class="min-h-[34px] flex flex-wrap items-center gap-2">
            <span
              v-if="draft.commonFolder?.id"
              class="inline-flex items-center gap-1 rounded bg-[var(--hd-fill)] px-2 py-1 text-[12px] text-[var(--hd-text-2)]"
            >
              {{ draft.commonFolder.name }}
              <button
                class="cursor-pointer border-none bg-transparent p-0 text-[12px] text-[var(--hd-text-3)] hover:text-[#f5222d]"
                @click="clearCommonFolder"
              >
                ×
              </button>
            </span>
            <button
              v-else
              class="h-[26px] cursor-pointer border border-[var(--hd-dash)] rounded border-dashed bg-transparent px-2 text-[12px] text-[var(--hd-text-3)] transition-colors hover:border-[#1e6fff] hover:text-[#1e6fff]"
              @click="openPicker('common')"
            >
              + 选择文件夹
            </button>
          </div>
        </div>
        <div>
          <div class="mb-2 text-[13px] text-[var(--hd-text-2)]">选择热门文档</div>
          <div class="min-h-[34px] flex flex-wrap items-center gap-2">
            <span
              v-for="folder in draft.hotFolders ?? []"
              :key="folder.id"
              class="inline-flex items-center gap-1 rounded bg-[var(--hd-fill)] px-2 py-1 text-[12px] text-[var(--hd-text-2)]"
            >
              {{ folder.name }}
              <button
                class="cursor-pointer border-none bg-transparent p-0 text-[12px] text-[var(--hd-text-3)] hover:text-[#f5222d]"
                @click="removeHotFolder(folder.id)"
              >
                ×
              </button>
            </span>
            <button
              class="h-[26px] cursor-pointer border border-[var(--hd-dash)] rounded border-dashed bg-transparent px-2 text-[12px] text-[var(--hd-text-3)] transition-colors hover:border-[#1e6fff] hover:text-[#1e6fff]"
              @click="openPicker('hot')"
            >
              + 添加文件夹
            </button>
          </div>
        </div>
        <div>
          <div class="mb-2 text-[13px] text-[var(--hd-text-2)]">上传logo</div>
          <label
            class="h-[34px] flex cursor-pointer items-center gap-2 border border-[var(--hd-dash)] rounded-md border-dashed px-3 text-[13px] text-[var(--hd-text-3)] transition-colors hover:border-[#1e6fff] hover:text-[#1e6fff]"
          >
            <img v-if="draftLogoUrl" :src="draftLogoUrl" alt="logo" class="h-5 w-5 rounded object-cover" />
            <SvgIcon v-else icon="lucide:cloud-upload" class="text-[16px]" />
            <span class="truncate">
              {{ logoUploading ? '上传中...' : draft.logoUrl ? '已上传，点击替换' : '上传文件' }}
            </span>
            <input type="file" accept="image/*" class="hidden" @change="handleLogoPick" />
          </label>
        </div>
        <div class="col-span-2">
          <div class="mb-2 text-[13px] text-[var(--hd-text-2)]">文库名称</div>
          <NInput
            :value="draft.name"
            placeholder="请输入文库名称（默认：帮文库）"
            :maxlength="20"
            @update:value="draft.name = $event"
          />
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton size="small" @click="showConfig = false">取消</NButton>
          <NButton type="primary" size="small" :loading="saving" @click="handleSave">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 文件夹选择器：常用单选，热门多选 -->
    <FileSelector
      v-model="pickerVisible"
      allow-folder
      :allow-multiple="pickerMode === 'hot'"
      title="选择文件夹"
      @confirm="handleFolderPicked"
    />
  </header>
</template>

<style scoped>
/*
 * 20261114-chenweihua：二级菜单默认只露两行，第三行起鼠标悬浮到卡片上才展开。
 * 两个高度由 subsHeightStyle() 按实际行数算好写在元素行内，这里只负责「平时 / 悬浮」的切换。
 * 用 CSS 变量而不是工具类，是因为行数动态、UnoCSS 无法为每个数量生成静态类。
 */
.nav-subs {
  max-height: var(--subs-collapsed);
}

.group:hover .nav-subs {
  max-height: var(--subs-full);
}
</style>
