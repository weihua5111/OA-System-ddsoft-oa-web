/**
 * 业务容器模拟数据
 * @description 后期替换为后端API接口
 */

// 通用选项接口
export interface SelectOption {
  id: string;
  name: string;
}

// 带分类的选项接口
export interface CategoryOption extends SelectOption {
  categoryId: string;
}

// 轮播图样式选项
export interface CarouselStyleOption extends SelectOption {
  preview: string;
}

// 页面列表
export const mockPageList: SelectOption[] = [
  { id: '1', name: '首页' },
  { id: '2', name: '产品中心' },
  { id: '3', name: '新闻动态' },
  { id: '4', name: '关于我们' },
  { id: '5', name: '联系我们' }
];

// 菜单列表
export const mockMenuList: SelectOption[] = [
  { id: '1', name: '主导航菜单' },
  { id: '2', name: '侧边栏菜单' },
  { id: '3', name: '底部菜单' },
  { id: '4', name: '快捷菜单' }
];

// 布局列表
export const mockLayoutList: SelectOption[] = [
  { id: '1', name: '水平布局' },
  { id: '2', name: '垂直布局' },
  { id: '3', name: '网格布局' },
  { id: '4', name: '下拉布局' }
];

// 轮播图样式
export const mockCarouselStyles: CarouselStyleOption[] = [
  { id: '1', name: '样式1', preview: '' },
  { id: '2', name: '样式2', preview: '' },
  { id: '3', name: '样式3', preview: '' }
];

// 应用分类
export const mockAppCategories: SelectOption[] = [
  { id: '1', name: '办公应用' },
  { id: '2', name: '协作工具' },
  { id: '3', name: '数据分析' },
  { id: '4', name: '项目管理' },
  { id: '5', name: '人事管理' }
];

// 应用列表
export const mockAppList: CategoryOption[] = [
  { id: '1', name: 'OA办公系统', categoryId: '1' },
  { id: '2', name: '企业邮箱', categoryId: '1' },
  { id: '3', name: '在线文档', categoryId: '2' },
  { id: '4', name: '视频会议', categoryId: '2' },
  { id: '5', name: '数据报表', categoryId: '3' },
  { id: '6', name: '项目看板', categoryId: '4' },
  { id: '7', name: '考勤系统', categoryId: '5' }
];

// 文件夹列表
export const mockFolderList: SelectOption[] = [
  { id: '1', name: '公司文档' },
  { id: '2', name: '项目资料' },
  { id: '3', name: '培训资料' },
  { id: '4', name: '章节制度' },
  { id: '5', name: '会议纪要' }
];

// 栏目列表
export const mockColumnList: SelectOption[] = [
  { id: '1', name: '公司新闻' },
  { id: '2', name: '行业动态' },
  { id: '3', name: '产品资讯' },
  { id: '4', name: '技术分享' },
  { id: '5', name: '员工风采' }
];

// 文章类型
export const mockArticleTypes: SelectOption[] = [
  { id: '1', name: '图文' },
  { id: '2', name: '视频' },
  { id: '3', name: '公告' },
  { id: '4', name: '通知' },
  { id: '5', name: '活动' }
];

// 字号选项
export const fontSizeOptions: number[] = [12, 14, 16, 18, 20, 24, 28, 32, 36];

// 根据分类ID筛选应用
export function getAppsByCategory(categoryIds: string[]): CategoryOption[] {
  if (categoryIds.length === 0) return mockAppList;
  return mockAppList.filter(app => categoryIds.includes(app.categoryId));
}
