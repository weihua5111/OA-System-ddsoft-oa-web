/**
 * 20261112-chenweihua：帮文库（help-docs）首页配置契约。
 *
 * <p>配置整体存在后端 personal_config_kv 的 help_docs_config 键下（见 SystemConfigApplicationService），
 * 后端只做 JSON 存取、不解析字段，所以这里就是唯一的口径来源。</p>
 */

/** 文件夹引用：id 用字符串承载（后端全局把雪花 ID 序列化成字符串，禁止转 number） */
export interface HelpDocsFolderRef {
  /** 文件管理器文件夹 ID */
  id: string;
  /** 文件夹名称（用于 tab / 展示，避免每次再查一次详情） */
  name: string;
}

/** 帮文库首页配置 */
export interface HelpDocsConfig {
  /** 顶部菜单：绑定的菜单类型（/menu-admin/home 的菜单套）ID */
  menuTypeId?: string;
  /** 常用文档：只允许选一个文件夹，展示其中的全部文件 */
  commonFolder?: HelpDocsFolderRef | null;
  /** 热门文档：可选多个文件夹，首页按文件夹出 tab */
  hotFolders?: HelpDocsFolderRef[];
  /** logo 图片地址（相对路径，未配置时前端显示「帮」字占位） */
  logoUrl?: string;
  /** 文库名称（顶栏标题） */
  name?: string;
}
