/**
 * 20261117-chenweihua：顶栏应用按钮（九点图标）配置解析
 *
 * 配置来源：菜单管理编辑表单「更多设置=应用」的菜单节点（字段存 sys_menu_extend.ext_data，
 * 与 popup* 访问弹框字段同链路透传）。一套默认菜单只允许配置一个应用节点，
 * 这里按菜单顺序取第一个命中的节点。
 *
 * 数据源复用 useDefaultMenu 的生效菜单树：已含可见性级联过滤（隐藏节点不生效），
 * 点击分发复用 handleMenuSelect（打开方式/访问弹框等全部遵循菜单自身配置）。
 */
/* eslint-disable no-underscore-dangle -- _node 是默认菜单树携带后台节点的既有约定（见 use-default-menu），非本次新引入命名 */
import { computed } from 'vue';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { type DefaultMenuOption, useDefaultMenu } from '@/layouts/modules/global-menu/composables/use-default-menu';

/** 应用按钮运行时配置 */
export interface AppLauncherConfig {
  /** 配置了 more=app 的后台菜单节点 */
  node: MenuItem;
  /** 生效菜单树中的菜单项（带 key/children，供点击分发与网格渲染） */
  option: DefaultMenuOption;
  /** 弹框内容类型：menu=子菜单应用网格；url=iframe 加载指定URL；rest=剩余菜单（占位未实现） */
  type: 'menu' | 'url' | 'rest';
  /** 应用网格样式 1-6（对应UI参考图） */
  style: string;
  /** 按钮位置：left=现折叠按钮位置；right=用户头像右边 */
  pos: 'left' | 'right';
  /** type=url 时的 iframe 地址（复用「指定URL」pointUrl 字段） */
  url: string;
  /** type=url 时的 iframe 宽高（复用「弹窗尺寸」，未配置时 960x640） */
  width: number;
  height: number;
}

export function useAppLauncher() {
  const { menuOptions, handleMenuSelect } = useDefaultMenu();

  /** 按菜单顺序深度优先取第一个 more=app 的节点；未配置返回 null（顶栏保持原折叠按钮） */
  const appConfig = computed<AppLauncherConfig | null>(() => {
    const search = (list: DefaultMenuOption[]): DefaultMenuOption | undefined => {
      for (const item of list) {
        if (String(item._node?.more ?? '') === 'app') return item;
        if (item.children?.length) {
          const found = search(item.children);
          if (found) return found;
        }
      }
      return undefined;
    };
    const option = search(menuOptions.value);
    const node = option?._node;
    if (!option || !node) return null;

    // 类型/样式/位置一律带默认值兜底：历史数据可能只写了 more=app 没写子字段
    const type = node.appType === 'url' || node.appType === 'rest' ? node.appType : 'menu';
    return {
      node,
      option,
      type,
      style: String(node.appStyle || '1'),
      pos: node.appPos === 'right' ? 'right' : 'left',
      url: String(node.pointUrl ?? '').trim(),
      width: Number(node.windowWidth) || 960,
      height: Number(node.windowHeight) || 640
    };
  });

  return { appConfig, handleMenuSelect };
}
