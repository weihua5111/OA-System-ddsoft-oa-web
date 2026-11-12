/**
 * 菜单链接工具
 * 从旧项目 trunk/src/utils/menu.js 迁移
 * 仅提供 openLinkage 所需功能
 */

import { safeOpenUrl } from '@/utils/safeUrl';

interface LinkageData {
  linkType?: string;
  href?: string;
  target?: string;
  openMode?: string;
  width?: string;
  height?: string;
  menuName?: string;
  menuZIndex?: string;
}

interface HrefData {
  href: string;
  isRedirect: boolean;
  baseURL: string;
  target?: string;
  componentName?: string;
}

function resetHrefData(href: string | undefined): HrefData {
  if (!href) return { href: '', isRedirect: false, baseURL: '/api' };
  const result: HrefData = {
    href,
    isRedirect: false,
    baseURL: '/api'
  };
  const urlRegex = /^((https|http|ftp|rtsp|mms)?:\/\/)[^\s]+/;
  if (!urlRegex.test(result.href) && !result.href.includes('/api')) {
    result.isRedirect = true;
  }
  return result;
}

function openNewPage(menuData: HrefData, _name?: string, specs?: string) {
  // 20261112-chenweihua：href 来自后台菜单配置，javascript:/data: 载荷点击即执行，打开前过协议白名单
  const opened = specs ? safeOpenUrl(menuData.href, _name || '_blank', specs) : safeOpenUrl(menuData.href);
  if (!opened) console.warn('链接不安全，已拦截', menuData.href);
}

/**
 * 处理菜单链接点击事件
 */
export function openLinkage(data: LinkageData) {
  if (data.linkType === 'noLinkage' || !data.linkType) return;

  const hrefData = resetHrefData(data.href);
  hrefData.target = data.target;

  const maxWidth = data.openMode === 'popupBox' ? screen.width : window.innerWidth;
  const maxHeight = data.openMode === 'popupBox' ? screen.height : window.innerHeight;
  let winWidth = Number.parseInt(data.width || '') || maxWidth;
  let winHeight = Number.parseInt(data.height || '') || maxHeight;

  if (data.width && data.width.indexOf('%') > 0) {
    winWidth = (Number.parseInt(data.width) * maxWidth) / 100;
  }
  if (data.height && data.height.indexOf('%') > 0) {
    winHeight = (Number.parseInt(data.height) * maxHeight) / 100;
  }

  const left = (maxWidth - winWidth) * 0.5;
  const top = (maxHeight - winHeight) * 0.5;

  if (data.openMode === 'newPage') {
    openNewPage(hrefData);
  } else if (data.openMode === 'popupBox') {
    const specs = `height=${winHeight}, width=${winWidth}, top=${top}, left=${left}, toolbar=no, menubar=no, scrollbars=no, resizable=no, location=no, status=no`;
    openNewPage(hrefData, 'popupBox', specs);
  } else if (data.openMode === 'modalWindow') {
    // 模态窗口 - 简化为新页面打开
    openNewPage(hrefData);
  } else {
    // 默认行为
    openNewPage(hrefData);
  }
}

export function refactorMenuList(data: any[]): any[] {
  const result: any[] = [];
  data.forEach(d => {
    if (['1', null, undefined].includes(d.isShow)) {
      d.key = d.id;
      d.value = d.id;
      d.title = d.name;
      if (d.children) {
        d.children = refactorMenuList(d.children);
      }
      result.push(d);
    }
  });
  return result;
}
