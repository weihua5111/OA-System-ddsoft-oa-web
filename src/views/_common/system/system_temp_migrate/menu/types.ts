/** 菜单导航类型 */
export interface MenuItem {
  id: string | number;
  menuId?: string | number;
  name: string;
  menuName?: string;
  title?: string;
  icon?: string;
  path?: string;
  component?: string;
  children?: MenuItem[];
  structureValue?: string;
  href?: string;
  urlType?: string;
  urlCorresponding?: string;
  urlOpen?: string;
  target?: string;
  subNameOne?: string;
  isShow?: string;
  parentId?: string | number;
  sort?: number;
}

/** 菜单类型 */
export type MenuType = 'M' | 'C' | 'F';

/** 菜单配置 */
export interface MenuConfig {
  id?: string | number;
  menuId?: string | number;
  name?: string;
  fontSize?: number;
  color?: string;
  showCounts?: number;
  roleButton?: string;
  subNameOne?: string;
  subNameOneColor?: string;
  imgList?: string;
  structureValue?: string;
}

/** 图标类型 */
export type IconType = 'system' | 'custom' | 'image';

/** 菜单样式配置 */
export interface MenuStyleConfig {
  fontSize?: number;
  fontColor?: string;
  bgColor?: string;
  iconType?: IconType;
  iconPath?: string;
  customIcon?: string;
}

/** 菜单URL配置 */
export interface MenuUrlConfig {
  href: string;
  urlType: string;
  urlCorresponding: string;
  urlOpen: string;
  target: string;
  isExternal: boolean;
}
