<!--
  信息系统配置页面
  功能：
  1. 配置【信息首页】/info/portal 显示哪些栏目（栏目+子栏目）
  2. 配置新建信息文章可选的栏目和子栏目
  数据源：app-classify 中【业务类型】为【信息】下的分类树
  配置存储：后台接口（/fe/info-c/system/config）
-->
<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NCheckbox, NSelect, useMessage } from 'naive-ui';
import { fetchGetAllAppClassifyList } from '@/service/api/app-classify';
import { fetchActiveCarousels } from '@/service/api/carousel';
import { fetchInfoSystemConfig, readInfoConfigMap, saveInfoSystemConfig } from '@/service/api/info/system';
// 20261117-chenweihua：绑定应用/绑定菜单的数据源与链接解析（与 /app-admin、/menu-admin/home 同源）
import { type App, fetchGetAppSimpleList } from '@/service/api/system/app-admin';
import { type MenuItem, fetchGetAllMenus } from '@/service/api/system/menu-admin';
import { resolveAppOpenUrl } from '@/utils/app-link';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_system_config），不能用 PascalCase
defineOptions({ name: 'info_system_config' });

interface ClassifyTreeNode {
  id: string | number;
  name: string;
  children?: ClassifyTreeNode[];
}

interface ConfigItem {
  columnId: string | number;
  columnName: string;
  subIds: (string | number)[];
}

/** 招采首页栏目配置里单个栏目的绑定项 */
interface ProcurementColumnItem {
  columnId: string;
  columnName: string;
}

/** 招采首页栏目配置的存储结构（procurement_home_config 的 JSON） */
interface ProcurementConfigPayload {
  carouselId: string;
  headerColumns: ProcurementColumnItem[];
  awardColumns: ProcurementColumnItem[];
  changeColumns: ProcurementColumnItem[];
  tenderColumns: ProcurementColumnItem[];
  newsColumns: ProcurementColumnItem[];
  rulesColumns: ProcurementColumnItem[];
  helpColumns: ProcurementColumnItem[];
  boundApps: ProcurementBoundAppItem[];
  boundMenus: ProcurementBoundMenuItem[];
}

/** 绑定应用存储项（20261117-chenweihua）：保存时解析好展示字段，前台（含访客）不再调管理端接口 */
interface ProcurementBoundAppItem {
  appId: string;
  appName: string;
  /** app-link 解析出的访问地址（外链原样，站内含 origin 与 _full=1） */
  link: string;
  /** 应用 PC 图标（相对路径或 http URL），空则前台用默认图标 */
  icon: string;
  /** 入口描述（取应用简介） */
  desc: string;
}

/** 绑定菜单存储项（20261117-chenweihua）：显示在招采首页顶部导航「首页」之后 */
interface ProcurementBoundMenuItem {
  menuId: string;
  menuName: string;
  /** 菜单路由地址（sys_menu.href） */
  path: string;
}

/** 7 个栏目区块的槽位 key（表单字段名） */
type ProcSlotKey = 'header' | 'award' | 'change' | 'tender' | 'news' | 'rules' | 'help';

/** 7 个栏目区块的展示元信息：key 对应表单字段，configKey 对应存储字段 */
const PROC_SLOTS: { key: ProcSlotKey; label: string; configKey: keyof ProcurementConfigPayload }[] = [
  { key: 'header', label: '头部通知公告', configKey: 'headerColumns' },
  { key: 'award', label: '中标公告', configKey: 'awardColumns' },
  { key: 'change', label: '澄清变更公告', configKey: 'changeColumns' },
  { key: 'tender', label: '招标询比价公告', configKey: 'tenderColumns' },
  { key: 'news', label: '行业动态', configKey: 'newsColumns' },
  { key: 'rules', label: '法律法规', configKey: 'rulesColumns' },
  { key: 'help', label: '帮助中心', configKey: 'helpColumns' }
];

const message = useMessage();

// 分类树数据
const classifyTree = ref<ClassifyTreeNode[]>([]);
const loading = ref(false);
const savingHome = ref(false);
const savingPublish = ref(false);

// 配置数据（两个区块）
const homeConfig = ref<ConfigItem[]>([]);
const publishConfig = ref<ConfigItem[]>([]);

// 20261117-chenweihua：三张配置卡片的展开/收起状态，默认全部收起。
// 进页面只见三个卡片头，点「展开」才显示配置内容，避免满屏复选框，也方便定位到下方的招采配置。
const cardExpanded = reactive({ home: false, publish: false, procurement: false });

// 招采首页栏目配置相关（20261117-chenweihua）
const savingProcurement = ref(false);
// 轮播下拉选项（/portal/portal/carousel 里的轮播列表）
const carouselOptions = ref<{ label: string; value: string }[]>([]);
// 栏目多选下拉选项（与信息首页同源：业务类型=信息 的分类树扁平化）
const columnOptions = ref<{ label: string; value: string }[]>([]);
// 扁平栏目（id -> name），保存时把选中的栏目 id 映射回栏目名
const flatColumns = ref<{ id: string; name: string }[]>([]);
// 表单：轮播单选 + 7 个栏目多选 + 绑定应用/菜单多选（value 一律存字符串 id，避免数字/字符串混用导致回显失配）
const procurementForm = reactive<
  { carouselId: string | null; boundApps: string[]; boundMenus: string[] } & Record<ProcSlotKey, string[]>
>({
  carouselId: null,
  boundApps: [],
  boundMenus: [],
  header: [],
  award: [],
  change: [],
  tender: [],
  news: [],
  rules: [],
  help: []
});

/** 加载分类树 */
async function loadClassifyTree() {
  loading.value = true;
  try {
    // 20261105 chenweihua：改用不分页的 GET 接口取全量分类。
    // 原先的 POST /list 是分页接口（默认只回第 1 页 10 条），分类总数一多，
    // 「信息」栏目就会因为落到第 2 页而整块丢失（父级缺失时子级还会被顶成一级栏目）。
    const { data, error } = await fetchGetAllAppClassifyList();
    if (error) {
      message.error('加载分类树失败');
      return;
    }
    const list: any[] = Array.isArray(data) ? data : [];
    // id -> 记录：向上追溯父级时直接命中，省掉循环里的 find（原先每层都要 O(n) 扫描，整体 O(n²)）
    const byId = new Map<string, any>();
    list.forEach((item: any) => byId.set(String(item.id), item));
    // 一级栏目（业务类型为 'info'）的 id 集合
    const rootIds = new Set(
      list
        .filter((item: any) => item.businessType === 'info' || item.businessType === '信息')
        .map((item: any) => String(item.id))
    );
    // 保留一级栏目，以及沿 parentId 链能追溯到一级栏目的所有子孙栏目
    const allList = list.filter((item: any) => {
      if (rootIds.has(String(item.id))) return true;
      let parentId = item.parentId;
      while (parentId) {
        if (rootIds.has(String(parentId))) return true;
        parentId = byId.get(String(parentId))?.parentId;
      }
      return false;
    });
    // 招采首页栏目多选直接取扁平列表（一级 + 子孙），配置后按栏目名匹配文章
    flatColumns.value = allList.map((item: any) => ({
      id: String(item.id),
      name: item.name || item.classifyName
    }));
    columnOptions.value = flatColumns.value.map(c => ({ label: c.name, value: c.id }));
    // 转换成树结构（一级栏目 + 子栏目）
    const tree: ClassifyTreeNode[] = [];
    const map: Record<string, ClassifyTreeNode> = {};
    allList.forEach((item: any) => {
      map[String(item.id)] = { id: item.id, name: item.name || item.classifyName, children: [] };
    });
    allList.forEach((item: any) => {
      const node = map[String(item.id)];
      if (item.parentId && map[String(item.parentId)]) {
        map[String(item.parentId)].children!.push(node);
      } else {
        tree.push(node);
      }
    });
    classifyTree.value = tree;
  } catch {
    message.error('加载分类树失败');
  } finally {
    loading.value = false;
  }
}

/** 加载配置（从后台读取） */
async function loadConfig() {
  try {
    const res = await fetchInfoSystemConfig();
    const data = readInfoConfigMap(res);
    if (data.home_config) {
      homeConfig.value = JSON.parse(data.home_config);
    }
    if (data.publish_config) {
      publishConfig.value = JSON.parse(data.publish_config);
    }
    if (data.procurement_home_config) {
      fillProcurementForm(JSON.parse(data.procurement_home_config));
    }
  } catch (e) {
    console.error('加载配置失败', e);
  }
}

/** 加载轮播下拉选项（/portal/portal/carousel 里的轮播列表） */
async function loadCarouselOptions() {
  try {
    const list = await fetchActiveCarousels();
    carouselOptions.value = list.map(item => ({
      label: item.title || item.name || String(item.id),
      value: String(item.id)
    }));
  } catch {
    // 轮播下拉加载失败不阻断整页，保留空选项
  }
}

// 绑定应用/绑定菜单（20261117-chenweihua）：原始列表供保存时回查展示字段，选项供下拉渲染
const appList = ref<App[]>([]);
const menuList = ref<MenuItem[]>([]);
const appOptions = ref<{ label: string; value: string }[]>([]);
const menuOptions = ref<{ label: string; value: string }[]>([]);

/** 应用 id 统一成字符串（兼容个别应用只回 uuid 的情况），避免雪花号精度问题 */
const appIdOf = (a: App) => String(a.id ?? a.uuid ?? '');

/** 加载绑定应用下拉选项（/app-admin 的应用列表） */
async function loadAppOptions() {
  try {
    const res = await fetchGetAppSimpleList();
    // 兼容返回体直出数组或嵌套 data 两种形状（与 /app-admin 页面同口径）
    const raw = res.data as unknown;
    const list = Array.isArray(raw) ? raw : ((raw as Record<string, any>)?.data ?? []);
    appList.value = Array.isArray(list) ? list : [];
    appOptions.value = appList.value
      .filter(a => appIdOf(a))
      .map(a => ({ label: a.appName || appIdOf(a), value: appIdOf(a) }));
  } catch {
    // 下拉加载失败不阻断整页，保留空选项
  }
}

/** 加载绑定菜单下拉选项（/menu-admin/home 的菜单，递归摊平树形，只列有地址且未隐藏的可点菜单） */
async function loadMenuOptions() {
  try {
    const res = await fetchGetAllMenus();
    const flat: MenuItem[] = [];
    const walk = (items: MenuItem[]) => {
      items.forEach(m => {
        if (m.href && m.name && String(m.isShow ?? '1') !== '0') flat.push(m);
        if (Array.isArray(m.children)) walk(m.children);
      });
    };
    walk(Array.isArray(res.data) ? res.data : []);
    menuList.value = flat;
    menuOptions.value = flat.map(m => ({ label: String(m.name), value: String(m.id) }));
  } catch {
    // 下拉加载失败不阻断整页，保留空选项
  }
}

/** 把存储结构回填到表单（栏目只取 id，名称在保存时再由 flatColumns 回查） */
function fillProcurementForm(raw: unknown) {
  if (!raw || typeof raw !== 'object') return;
  const o = raw as Record<string, any>;
  procurementForm.carouselId = o.carouselId ? String(o.carouselId) : null;
  PROC_SLOTS.forEach(slot => {
    const cols = Array.isArray(o[slot.configKey]) ? o[slot.configKey] : [];
    procurementForm[slot.key] = cols.map((c: any) => String(c?.columnId ?? '')).filter(Boolean);
  });
  // 绑定应用/菜单回显：只取 id，名称等展示字段保存时再回查最新数据
  procurementForm.boundApps = Array.isArray(o.boundApps)
    ? o.boundApps.map((a: any) => String(a?.appId ?? '')).filter(Boolean)
    : [];
  procurementForm.boundMenus = Array.isArray(o.boundMenus)
    ? o.boundMenus.map((m: any) => String(m?.menuId ?? '')).filter(Boolean)
    : [];
}

/** 保存招采首页栏目配置 */
async function saveProcurementConfig() {
  savingProcurement.value = true;
  try {
    const toColumns = (ids: string[]) =>
      ids
        .map(id => {
          const col = flatColumns.value.find(c => c.id === id);
          return { columnId: id, columnName: col ? col.name : '' };
        })
        .filter(c => c.columnName);
    const payload: ProcurementConfigPayload = {
      carouselId: procurementForm.carouselId ?? '',
      headerColumns: toColumns(procurementForm.header),
      awardColumns: toColumns(procurementForm.award),
      changeColumns: toColumns(procurementForm.change),
      tenderColumns: toColumns(procurementForm.tender),
      newsColumns: toColumns(procurementForm.news),
      rulesColumns: toColumns(procurementForm.rules),
      helpColumns: toColumns(procurementForm.help),
      // 绑定应用：保存时解析好名称/链接/图标/描述存入 JSON，前台（含访客）零管理端依赖；
      // 解析不出访问地址的应用直接过滤，避免首页出现死链
      boundApps: procurementForm.boundApps
        .map(id => {
          const app = appList.value.find(a => appIdOf(a) === id);
          if (!app) return null;
          const icon = app.webIcon || '';
          return {
            appId: id,
            appName: app.appName || '',
            link: resolveAppOpenUrl(app),
            // 图标相对路径补前导 '/'（与 /app-admin 图片口径一致），http 外链原样
            icon: icon && !icon.startsWith('http') ? `/${icon.replace(/^\//, '')}` : icon,
            desc: app.appDescription || ''
          };
        })
        .filter((a): a is ProcurementBoundAppItem => Boolean(a && a.link)),
      // 绑定菜单：只保留仍有路由地址的菜单，菜单被删/清空地址后自动失效
      boundMenus: procurementForm.boundMenus
        .map(id => {
          const menu = menuList.value.find(m => String(m.id) === id);
          return menu?.href ? { menuId: id, menuName: String(menu.name || ''), path: menu.href } : null;
        })
        .filter((m): m is ProcurementBoundMenuItem => Boolean(m))
    };
    await saveInfoSystemConfig('procurement_home_config', JSON.stringify(payload), '招采首页栏目配置');
    message.success('招采首页配置已保存');
  } catch {
    message.error('保存失败');
  } finally {
    savingProcurement.value = false;
  }
}

/** 轮播下拉变更 */
function onProcurementCarouselChange(value: string | null): void {
  procurementForm.carouselId = value ?? null;
}

/** 栏目多选变更（naive 多选清空时可能回传 null，统一落成空数组） */
function onProcurementColumnChange(key: ProcSlotKey, value: string[] | null): void {
  procurementForm[key] = value ?? [];
}

/** 绑定应用/菜单多选变更（naive 多选清空时可能回传 null，统一落成空数组） */
function onProcurementBindChange(key: 'boundApps' | 'boundMenus', value: string[] | null): void {
  procurementForm[key] = value ?? [];
}

/** 保存配置（保存到后台） */
async function saveConfig(type: 'home' | 'publish') {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const key = type === 'home' ? 'home_config' : 'publish_config';
  const remark = type === 'home' ? '信息首页栏目配置' : '新建文章栏目配置';
  const savingRef = type === 'home' ? savingHome : savingPublish;
  savingRef.value = true;
  try {
    await saveInfoSystemConfig(key, JSON.stringify(config), remark);
    message.success(type === 'home' ? '首页配置已保存' : '发布配置已保存');
  } catch {
    message.error('保存失败');
  } finally {
    savingRef.value = false;
  }
}

/** 切换栏目选中状态 */
function toggleColumn(type: 'home' | 'publish', columnId: string | number, columnName: string) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const index = config.findIndex(item => item.columnId === columnId);
  if (index >= 0) {
    config.splice(index, 1);
  } else {
    config.push({ columnId, columnName, subIds: [] });
  }
}

/** 切换子栏目选中状态 */
function toggleSubColumn(type: 'home' | 'publish', columnId: string | number, subId: string | number) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const item = config.find(c => c.columnId === columnId);
  if (!item) return;
  const idx = item.subIds.indexOf(subId);
  if (idx >= 0) {
    item.subIds.splice(idx, 1);
  } else {
    item.subIds.push(subId);
  }
}

/** 判断栏目是否选中 */
function isColumnSelected(type: 'home' | 'publish', columnId: string | number) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  return config.some(item => item.columnId === columnId);
}

/** 判断子栏目是否选中 */
function isSubColumnSelected(type: 'home' | 'publish', columnId: string | number, subId: string | number) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const item = config.find(c => c.columnId === columnId);
  return item?.subIds.includes(subId) ?? false;
}

onMounted(() => {
  loadClassifyTree();
  loadConfig();
  loadCarouselOptions();
  loadAppOptions();
  loadMenuOptions();
});
</script>

<template>
  <div class="info-config" style="padding: 20px; max-width: 1200px; margin: 0 auto; min-height: 100%">
    <!-- 页面标题 -->
    <div style="margin-bottom: 20px">
      <h2 style="margin: 0 0 8px 0; font-size: 20px">信息系统配置</h2>
      <p style="margin: 0; color: #666; font-size: 14px">配置信息首页显示的栏目和新建文章可选的栏目</p>
    </div>

    <!-- 两张配置卡一行两列并列（20261105 chenweihua） -->
    <div class="info-config__cards">
      <!-- 区块1：配置首页显示的栏目 -->
      <NCard title="信息首页栏目配置" size="small">
        <template #header-extra>
          <!-- 20261117-chenweihua：展开/收起按钮（默认收起），保存按钮保持常驻 -->
          <div style="display: flex; gap: 8px">
            <NButton size="small" quaternary @click="cardExpanded.home = !cardExpanded.home">
              {{ cardExpanded.home ? '收起' : '展开' }}
            </NButton>
            <NButton type="primary" size="small" :loading="savingHome" @click="saveConfig('home')">保存配置</NButton>
          </div>
        </template>

        <!-- 20261117-chenweihua：v-show 收起只隐藏不卸载 DOM，展开时无需重新渲染栏目树 -->
        <div v-show="cardExpanded.home">
          <div v-if="classifyTree.length === 0 && !loading" style="color: #999; text-align: center; padding: 40px">
            暂无分类数据（请先在【应用分类】中添加业务类型为【信息】的分类）
          </div>

          <div
            v-for="column in classifyTree"
            :key="column.id"
            style="margin-bottom: 12px; padding: 12px; border: 1px solid #e8e8e8; border-radius: 6px"
          >
            <!-- 栏目行 -->
            <div style="display: flex; align-items: center; margin-bottom: 8px">
              <NCheckbox
                :checked="isColumnSelected('home', column.id)"
                @update:checked="toggleColumn('home', column.id, column.name)"
              >
                <span style="font-weight: 600">{{ column.name }}</span>
              </NCheckbox>
            </div>

            <!-- 子栏目行（所有级别）：一律用复选框打勾，与一级栏目交互一致（20261105 chenweihua） -->
            <div v-if="isColumnSelected('home', column.id)" style="padding-left: 32px">
              <div v-for="sub in column.children ?? []" :key="sub.id">
                <div style="display: flex; align-items: center; margin-bottom: 6px">
                  <NCheckbox
                    :checked="isSubColumnSelected('home', column.id, sub.id)"
                    @update:checked="toggleSubColumn('home', column.id, sub.id)"
                  >
                    {{ sub.name }}
                  </NCheckbox>
                </div>
                <!-- 三级子栏目：比二级再缩进 32px，逐层对齐成树 -->
                <div v-if="sub.children && sub.children.length > 0" style="padding-left: 32px">
                  <div
                    v-for="sub2 in sub.children"
                    :key="sub2.id"
                    style="display: flex; align-items: center; margin-bottom: 6px"
                  >
                    <NCheckbox
                      :checked="isSubColumnSelected('home', column.id, sub2.id)"
                      @update:checked="toggleSubColumn('home', column.id, sub2.id)"
                    >
                      {{ sub2.name }}
                    </NCheckbox>
                  </div>
                </div>
              </div>
              <span v-if="!column.children || column.children.length === 0" style="color: #999; font-size: 12px">
                （无子栏目）
              </span>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 区块2：配置新建文章可选的栏目 -->
      <NCard title="新建文章栏目配置" size="small">
        <template #header-extra>
          <!-- 20261117-chenweihua：展开/收起按钮（默认收起），保存按钮保持常驻 -->
          <div style="display: flex; gap: 8px">
            <NButton size="small" quaternary @click="cardExpanded.publish = !cardExpanded.publish">
              {{ cardExpanded.publish ? '收起' : '展开' }}
            </NButton>
            <NButton type="primary" size="small" :loading="savingPublish" @click="saveConfig('publish')">
              保存配置
            </NButton>
          </div>
        </template>

        <!-- 20261117-chenweihua：v-show 收起只隐藏不卸载 DOM，展开时无需重新渲染栏目树 -->
        <div v-show="cardExpanded.publish">
          <div v-if="classifyTree.length === 0 && !loading" style="color: #999; text-align: center; padding: 40px">
            暂无分类数据
          </div>

          <div
            v-for="column in classifyTree"
            :key="column.id"
            style="margin-bottom: 12px; padding: 12px; border: 1px solid #e8e8e8; border-radius: 6px"
          >
            <!-- 栏目行 -->
            <div style="display: flex; align-items: center; margin-bottom: 8px">
              <NCheckbox
                :checked="isColumnSelected('publish', column.id)"
                @update:checked="toggleColumn('publish', column.id, column.name)"
              >
                <span style="font-weight: 600">{{ column.name }}</span>
              </NCheckbox>
            </div>

            <!-- 子栏目行（递归显示所有级别）：与区块1 一致，用复选框打勾（20261105 chenweihua） -->
            <div v-if="isColumnSelected('publish', column.id)" style="padding-left: 32px">
              <div v-for="sub in column.children ?? []" :key="sub.id">
                <div style="display: flex; align-items: center; margin-bottom: 6px">
                  <NCheckbox
                    :checked="isSubColumnSelected('publish', column.id, sub.id)"
                    @update:checked="toggleSubColumn('publish', column.id, sub.id)"
                  >
                    {{ sub.name }}
                  </NCheckbox>
                </div>
                <!-- 三级子栏目：比二级再缩进 32px，逐层对齐成树 -->
                <div v-if="sub.children && sub.children.length > 0" style="padding-left: 32px">
                  <div
                    v-for="sub2 in sub.children"
                    :key="sub2.id"
                    style="display: flex; align-items: center; margin-bottom: 6px"
                  >
                    <NCheckbox
                      :checked="isSubColumnSelected('publish', column.id, sub2.id)"
                      @update:checked="toggleSubColumn('publish', column.id, sub2.id)"
                    >
                      {{ sub2.name }}
                    </NCheckbox>
                  </div>
                </div>
              </div>
              <span v-if="!column.children || column.children.length === 0" style="color: #999; font-size: 12px">
                （无子栏目）
              </span>
            </div>
          </div>
        </div>
      </NCard>
    </div>

    <!-- 区块3：招采首页栏目配置，生效于采购首页 /procurement（20261117-chenweihua） -->
    <NCard title="招采首页栏目配置" size="small" style="margin-top: 20px">
      <template #header-extra>
        <!-- 20261117-chenweihua：展开/收起按钮（默认收起），保存按钮保持常驻 -->
        <div style="display: flex; gap: 8px">
          <NButton size="small" quaternary @click="cardExpanded.procurement = !cardExpanded.procurement">
            {{ cardExpanded.procurement ? '收起' : '展开' }}
          </NButton>
          <NButton type="primary" size="small" :loading="savingProcurement" @click="saveProcurementConfig">
            保存配置
          </NButton>
        </div>
      </template>

      <!-- 20261117-chenweihua：v-show 收起只隐藏不卸载 DOM，下拉选项与已选值不丢 -->
      <div v-show="cardExpanded.procurement">
        <!-- 采购首页轮播：下拉绑定 /portal/portal/carousel 里的轮播列表 -->
        <div style="margin-bottom: 16px">
          <div style="margin-bottom: 6px; font-weight: 600">采购首页轮播</div>
          <NSelect
            :value="procurementForm.carouselId"
            :options="carouselOptions"
            placeholder="选择轮播（/portal/portal/carousel）"
            clearable
            style="max-width: 420px"
            @update:value="onProcurementCarouselChange"
          />
        </div>

        <!-- 7 个栏目区块：全部多选，来源与「信息首页栏目配置」同源 -->
        <div v-for="slot in PROC_SLOTS" :key="slot.key" style="margin-bottom: 16px">
          <div style="margin-bottom: 6px; font-weight: 600">{{ slot.label }}</div>
          <NSelect
            :value="procurementForm[slot.key]"
            :options="columnOptions"
            multiple
            clearable
            filterable
            placeholder="选择栏目（可多选）"
            style="max-width: 640px"
            @update:value="onProcurementColumnChange(slot.key, $event)"
          />
        </div>

        <!-- 绑定应用（20261117-chenweihua）：来源 /app-admin 应用列表，生效于采购首页右侧「会员服务」面板末尾 -->
        <div style="margin-bottom: 16px">
          <div style="margin-bottom: 6px; font-weight: 600">绑定应用</div>
          <NSelect
            :value="procurementForm.boundApps"
            :options="appOptions"
            multiple
            clearable
            filterable
            placeholder="选择应用（可多选，/app-admin）"
            style="max-width: 640px"
            @update:value="onProcurementBindChange('boundApps', $event)"
          />
        </div>

        <!-- 绑定菜单（20261117-chenweihua）：来源 /menu-admin/home 菜单，生效于采购首页顶部导航（「首页」保留最左） -->
        <div style="margin-bottom: 16px">
          <div style="margin-bottom: 6px; font-weight: 600">绑定菜单</div>
          <NSelect
            :value="procurementForm.boundMenus"
            :options="menuOptions"
            multiple
            clearable
            filterable
            placeholder="选择菜单（可多选，/menu-admin/home）"
            style="max-width: 640px"
            @update:value="onProcurementBindChange('boundMenus', $event)"
          />
        </div>

        <p style="margin: 0; color: #999; font-size: 12px">
          轮播生效于采购首页轮播位，栏目区块生效于对应区块并展示所选「信息栏目」的最新文章（未配置显示空态）；
          绑定应用生效于首页右侧会员服务面板末尾（新窗口打开）；绑定菜单生效于首页顶部导航（「首页」保留最左，绑定菜单依次排在其右，未绑定则保持默认导航）。
        </p>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.info-config {
  background: var(--surface-bg-color);
  min-height: 100%;
  /* 20261105 chenweihua：必须显式给宽。页面根自带 inline「margin: 0 auto」，
     而 global.css 把 page-host 的直接子元素设成了纵向 flex，交叉轴上 margin:auto
     会让 flex 子项放弃 stretch，宽度退化成 fit-content —— 两张卡因此被压到 226px。
     给回 100% 后，max-width: 1200px + margin auto 的「居中且不超宽」意图不变。 */
  width: 100%;
  /* 20261117-chenweihua：修复「招采首页栏目配置看不到、下拉不了」。
     global.css 的页面级规则把本页根限制在 page-host 的剩余高度内（flex:1 + min-height:0），
     内容再高也不会溢出外层 → 外层滚动条永远不出现；同时第三张卡被 flex:1 + overflow:hidden
     压到接近 0 高并裁剪。这里让页面根自身纵向滚动，展开后的所有内容都能滚动到达。 */
  overflow-y: auto;
}

/* 20261117-chenweihua：卡片一律按内容取高（flex:none），退出 global.css「页面级主卡片
   撑满剩余高度」的分配 —— 否则上方两列卡展开后，第三张卡会被挤没。
   选择器 .info-config[data-v] .n-card 权重高于 global.css 的 .page-host > div > .n-card，可稳定覆盖。 */
.info-config :deep(.n-card) {
  flex: none;
}

/* 20261105 chenweihua：两张配置改为一行两列。
   两个区块配置的是同一棵栏目树，并排后可直接对照勾选，页面也不用纵向拖两屏。
   这里用 grid 而不是 flex：global.css 的「页面级主卡片」规则会给同级卡片下发
   flex:1 / flex:0 0 auto（本意是给纵向「搜索卡+列表卡」分配高度），flex 布局下这些
   声明会落到宽度轴上跟页面样式抢宽度；grid 轨道只认 grid-template-columns，
   两张卡必然等宽，互不影响。 */
.info-config__cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr)); /* minmax(0,…) 允许收缩，长栏目名不撑破列宽 */
  gap: 20px;
  align-items: start; /* 卡片按自身内容取高，避免被容器高度压缩后 overflow:hidden 裁掉行 */
}
</style>
