// 20261117-chenweihua：采购首页「招采首页栏目配置」的只读数据层。
// 配置存于信息系统配置（/fe/info-c/system/config 的 procurement_home_config，入口在 /info/system/config 的
// 【招采首页栏目配置】卡片）；各栏目区块内容统一取「信息文章门户口径」的最新文章，未配置的区块返回空数组，
// 页面渲染空态（与 /wecom/services 同口径，不用演示数据兜底）。
// 依赖：/fe/info-c/system/config（配置）、/fe/info-c/home/articles（门户文章）、@/service/api/info/system、home。
// 被依赖：site/home 下的 PqHeroPanel / PqNoticeColumns / PqNoticeTable / PqInfoBottom。
// 约束：配置与全量门户文章只拉一次（Promise 单例，多组件 onMounted 复用同一请求）；文章按「分类名/栏目名」归组，
//       区块按栏目名筛选——因为首页配置存的是应用分类树 id，与文章表 column_id 不是同一套 ID，只能按名称对上。
import { ref } from 'vue';
import { fetchInfoSystemConfig, readInfoConfigMap } from '@/service/api/info/system';
import { fetchInfoPortalArticles } from '@/service/api/info/home';
import type { InfoArticle } from '@/service/api/info/types';

/** 单个栏目绑定（columnId 仅作标识，检索按 columnName 匹配） */
export interface ProcurementColumn {
  columnId: string;
  columnName: string;
}

/** 绑定应用条目（20261117-chenweihua）：配置页保存时已解析好展示字段，前台（含访客）不再依赖管理端接口 */
export interface ProcurementBoundApp {
  appId: string;
  appName: string;
  /** app-link 解析出的绝对访问地址（外链原样，站内含 origin 与 _full=1） */
  link: string;
  /** 应用 PC 图标（相对路径或 http URL），空则前台用默认图标 */
  icon: string;
  /** 入口描述（取应用备注） */
  desc: string;
}

/** 绑定菜单条目（20261117-chenweihua）：显示在招采首页顶部导航「首页」之后 */
export interface ProcurementBoundMenu {
  menuId: string;
  menuName: string;
  /** 菜单路由地址（sys_menu.href），外链以 http 开头 */
  path: string;
}

/** 招采首页栏目配置（procurement_home_config 的 JSON 结构） */
export interface ProcurementHomeConfig {
  /** 首页轮播：/portal/portal/carousel 里选中的轮播 ID */
  carouselId: string;
  /** 头部通知公告（Hero tab 首屏） */
  headerColumns: ProcurementColumn[];
  /** 中标公告 */
  awardColumns: ProcurementColumn[];
  /** 澄清变更公告 */
  changeColumns: ProcurementColumn[];
  /** 招标询比价公告 */
  tenderColumns: ProcurementColumn[];
  /** 行业动态 */
  newsColumns: ProcurementColumn[];
  /** 法律法规 */
  rulesColumns: ProcurementColumn[];
  /** 帮助中心 */
  helpColumns: ProcurementColumn[];
  /** 绑定应用：显示在首页中部侧栏会员服务面板（沿用 side-service 样式） */
  boundApps: ProcurementBoundApp[];
  /** 绑定菜单：显示在首页顶部导航（「首页」保留在最左，绑定菜单在其右侧） */
  boundMenus: ProcurementBoundMenu[];
}

const EMPTY_CONFIG: ProcurementHomeConfig = {
  carouselId: '',
  headerColumns: [],
  awardColumns: [],
  changeColumns: [],
  tenderColumns: [],
  newsColumns: [],
  rulesColumns: [],
  helpColumns: [],
  boundApps: [],
  boundMenus: []
};

/** 当前配置（模块级单例，各组件共享同一份响应式数据） */
export const procurementConfig = ref<ProcurementHomeConfig>({ ...EMPTY_CONFIG });

/** 全量门户文章按「分类名/栏目名」归组的结果（名称 -> 文章数组） */
const articlesByColumn = ref<Record<string, InfoArticle[]>>({});

let loadPromise: Promise<void> | null = null;

function toColumns(value: unknown): ProcurementColumn[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map(item => ({
      columnId: String(item.columnId ?? ''),
      columnName: String(item.columnName ?? '')
    }))
    .filter(item => item.columnName);
}

/** 绑定应用解析（20261117-chenweihua）：只保留字段完整的条目，缺访问地址的不展示，避免死链 */
function toBoundApps(value: unknown): ProcurementBoundApp[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && Boolean(item.link))
    .map(item => ({
      appId: String(item.appId ?? ''),
      appName: String(item.appName ?? ''),
      link: String(item.link),
      icon: String(item.icon ?? ''),
      desc: String(item.desc ?? '')
    }));
}

/** 绑定菜单解析（20261117-chenweihua）：只保留带路由地址的条目 */
function toBoundMenus(value: unknown): ProcurementBoundMenu[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && Boolean(item.path))
    .map(item => ({
      menuId: String(item.menuId ?? ''),
      menuName: String(item.menuName ?? ''),
      path: String(item.path)
    }));
}

function normalize(raw: unknown): ProcurementHomeConfig {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_CONFIG };
  const o = raw as Record<string, unknown>;
  return {
    carouselId: String(o.carouselId ?? ''),
    headerColumns: toColumns(o.headerColumns),
    awardColumns: toColumns(o.awardColumns),
    changeColumns: toColumns(o.changeColumns),
    tenderColumns: toColumns(o.tenderColumns),
    newsColumns: toColumns(o.newsColumns),
    rulesColumns: toColumns(o.rulesColumns),
    helpColumns: toColumns(o.helpColumns),
    boundApps: toBoundApps(o.boundApps),
    boundMenus: toBoundMenus(o.boundMenus)
  };
}

/** 拉取配置 + 全量门户文章（只执行一次，后续调用复用同一个 Promise） */
export function loadProcurementHomeData(): Promise<void> {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const [configRes, articleRes] = await Promise.all([
      fetchInfoSystemConfig(),
      fetchInfoPortalArticles({ pageNo: 1, pageSize: 200 })
    ]);
    const map = readInfoConfigMap(configRes);
    if (map.procurement_home_config) {
      try {
        procurementConfig.value = normalize(JSON.parse(map.procurement_home_config));
      } catch {
        procurementConfig.value = { ...EMPTY_CONFIG };
      }
    }
    const articles: InfoArticle[] = articleRes.data?.list ?? [];
    const grouped: Record<string, InfoArticle[]> = {};
    articles.forEach(article => {
      // 一篇文章可能同时带分类名与栏目名，两个名都登记，保证按「栏目」或「子栏目」都能检索到
      const names = [article.className?.trim(), article.columnName?.trim()].filter(Boolean) as string[];
      names.forEach(name => {
        if (!grouped[name]) grouped[name] = [];
        grouped[name].push(article);
      });
    });
    articlesByColumn.value = grouped;
  })();
  return loadPromise;
}

/** 按绑定的栏目取文章（去重 + 创建时间倒序），供各区块展示 */
export function articlesFor(columns: ProcurementColumn[]): InfoArticle[] {
  if (!columns.length) return [];
  const seen = new Set<string>();
  const out: InfoArticle[] = [];
  columns.forEach(col => {
    (articlesByColumn.value[col.columnName] ?? []).forEach(article => {
      if (!seen.has(article.id)) {
        seen.add(article.id);
        out.push(article);
      }
    });
  });
  out.sort((a, b) => (b.createTime ?? '').localeCompare(a.createTime ?? ''));
  return out;
}
