declare namespace defs.flowengine {
  /** 菜单类型 */
  interface MenuType {
    id?: string | number;
    name?: string;
    choose?: string;
    sortOrder?: number;
  }

  /** 菜单节点 */
  interface MenuNode {
    id?: string | number;
    parentId?: string | number;
    name?: string;
    url?: string;
    icon?: string;
    iconType?: string;
    sortOrder?: number;
    menuType?: string;
    level?: number;
    subNameOne?: string;
    more?: string;
  }

  /** 菜单项 */
  interface MenuItem {
    id?: string | number;
    menuType?: string;
    name?: string;
    subNameOne?: string;
    level?: number;
    more?: string;
    createDate?: string;
    children?: MenuItem[];
  }

  /** 菜单类型配置 */
  interface MenuTypeConfig {
    id?: string | number;
    menuType?: string;
    configKey?: string;
    configValue?: string;
  }

  /** 样式配置 */
  interface StyleConfig {
    /** 配置ID */
    id?: string | number;
    /** 新建流程样式，1-列表模式 2-图标应用 3-方块应用 */
    flowCss?: string;
    /** 工作应用样式，1-列表应用 2-长方卡片应用 3-方块应用 */
    workCss?: string;
    /** 菜单折叠样式，1-自然下拉 2-列表模式 3-图标应用 4-方块应用 */
    menuCss?: string;
    /** 菜单宽度 */
    menuWidth?: number;
    /** 折叠图标 */
    collapseIcon?: string;
    /** 菜单位置，1-靠左 2-靠右 */
    menuAddress?: string;
    /** 菜单边距，1-左边距 2-右边距 */
    menuAddressMargin?: string;
    /** 菜单边距值 */
    menuAddressValue?: number;
    /** 菜单边距单位，1-px 2-rem 3-vw */
    menuAddressSuffix?: string;
    /** 颜色配置列表 */
    cssSettinList?: SkinConfig[];
  }

  /** 颜色配置 */
  interface SkinConfig {
    /** 颜色ID */
    id?: string | number;
    /** 颜色名称 */
    name?: string;
    /** 有效用户列表 */
    useMemberList?: SkinUserItem[];
    /** 有效部门列表 */
    departmentList?: SkinDeptItem[];
  }

  /** 颜色用户项 */
  interface SkinUserItem {
    /** 用户ID */
    id?: number;
    /** 用户编码 */
    userId?: number;
    /** 用户姓名 */
    userName?: string;
    /** 用户昵称 */
    nickName?: string;
    /** 头像地址 */
    photo?: string;
  }

  /** 颜色部门项 */
  interface SkinDeptItem {
    /** 部门ID */
    departmentId?: number;
    /** 部门名称 */
    departmentName?: string;
  }
}
