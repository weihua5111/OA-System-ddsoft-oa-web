/**
 * 应用链接打开工具
 * 20261109-chenweihua：
 *   /app-admin 应用列表的「查看」按钮与 /wecom 应用宫格（独立页 /wecom/apps-standalone 同组件）
 *   点击应用必须打开同一地址，这里把「设置链接」的解析规则收口到一处，避免两处逻辑各写一份后漂移。
 *   - 配置了 linkUrl（url / task / fileList 等保存到了 linkUrl）：直接使用
 *   - 未配置 linkUrl：按 linkType 推导对应类型的默认站内地址
 *   - 站内地址统一补前端 origin 并追加 _full=1，隐藏系统布局，与菜单「新浏览器窗口」打开规则一致
 */

/** 解析应用地址所需字段（App 结构体的子集，工具函数不绑定具体页面模型） */
export interface AppOpenLink {
  linkType?: string;
  linkUrl?: string;
  busFlowId?: string;
  busFlowStepId?: string;
  tableFormId?: string;
  dataSelectorId?: string;
  fileHref?: string;
  /** 应用名称：作为新窗口标签标题通过 _title 参数带给目标页面 */
  appName?: string;
}

/** 未配置 linkUrl 时按 linkType 推导默认站内地址；推不出来返回空串 */
function resolveByLinkType(row: AppOpenLink): string {
  switch ((row.linkType || '').toString()) {
    case 'task':
      return '/task/list';
    case 'fileList':
      return '/file';
    case 'file': {
      const fileHref = row.fileHref || '';
      if (!fileHref) return '';
      // 文件类型直接跳预览/下载静态资源，统一成站内绝对路径
      return fileHref.startsWith('/') ? fileHref : `/${fileHref}`;
    }
    case 'bussProcess': {
      if (!row.busFlowId) return '';
      const params = new URLSearchParams();
      params.set('flowId', String(row.busFlowId));
      if (row.busFlowStepId) params.set('stepId', String(row.busFlowStepId));
      return `/form-market/form-market?${params.toString()}`;
    }
    case 'table':
      return row.tableFormId ? `/formdesign/table-design/${row.tableFormId}` : '';
    case 'tableSelector':
      return row.dataSelectorId ? `/fe/excel/dataSelector/preview/${row.dataSelectorId}` : '';
    case 'menu':
      // 菜单类型走菜单管理主页，后续由菜单管理解析 menuId
      return '/menu-admin/home?_nav=1';
    default:
      return '';
  }
}

/**
 * 解析应用可访问地址。
 * 返回绝对地址（外链原样返回，站内路径补 origin）；应用未配置可用地址时返回空串，由调用方提示。
 */
export function resolveAppOpenUrl(row: AppOpenLink): string {
  // 显式配置了 linkUrl 优先，否则按链接类型推导默认页
  const target = row.linkUrl || resolveByLinkType(row);
  if (!target) return '';

  // 外部链接原样打开；站内路径补 origin，并追加 _full=1（新窗口只显示业务内容）
  // 与 _title（应用名，目标页首帧即用作标签标题，避免标题从系统名跳到应用名）
  if (/^https?:\/\//i.test(target)) return target;
  const sep = target.includes('?') ? '&' : '?';
  const base = target.endsWith('/') ? target.slice(0, -1) : target;
  const params = ['_full=1'];
  if (row.appName) params.push(`_title=${encodeURIComponent(row.appName)}`);
  return `${window.location.origin}${base.startsWith('/') ? '' : '/'}${base}${sep}${params.join('&')}`;
}

/**
 * 新窗口打开应用。
 * 返回是否已打开：false 表示应用未配置可用地址，提示文案由调用方按场景决定。
 */
export function openAppInNewWindow(row: AppOpenLink): boolean {
  const target = resolveAppOpenUrl(row);
  if (!target) return false;
  window.open(target, '_blank', 'noopener,noreferrer');
  return true;
}
