/**
 * 轮播图类型定义扩展
 * 扩展现有的 HomeCarousel 类型，添加轮播样式和播放设置相关字段
 */

/** 轮播图图片项。
 * url 统一保存后端返回的 fileHref 或兼容旧数据的相对路径。
 */
export interface CarouselImageItem {
  id: string | number;
  url: string;
  description: string;
  showDescription: boolean;
  link: string;
  openMode: 'current' | 'new';
}

/** 播放设置 */
export interface PlaySettings {
  autoPlay: boolean;
  displayTime: number;
  transitionSpeed: number;
}

/** 轮播配置 */
export interface CarouselDisplayConfig {
  styleId: string;
  gridColumns: number;
  playSettings: PlaySettings;
  images: CarouselImageItem[];
}

/** 轮播样式枚举 */
export type CarouselStyleType = '1' | '2' | '3' | '4';

/** 轮播样式选项 */
export const CAROUSEL_STYLE_OPTIONS = [
  { value: '1', label: '样式1：通栏轮播', description: '外部指示器轮播，大图展示' },
  { value: '2', label: '样式2：多图网格', description: '可配置列数的网格展示' },
  { value: '3', label: '样式3：普通轮播', description: '无指示器+卡片样式' },
  { value: '4', label: '样式4：图文网格', description: '图片在上文字在下的卡片' }
] as const;

/** 打开方式选项 */
export const OPEN_MODE_OPTIONS = [
  { value: 'current', label: '当前窗口' },
  { value: 'new', label: '新窗口' }
] as const;

/** 默认播放设置 */
export const DEFAULT_PLAY_SETTINGS: PlaySettings = {
  autoPlay: true,
  displayTime: 4.0,
  transitionSpeed: 0.8
};

/** 默认轮播配置 */
export const DEFAULT_CAROUSEL_CONFIG: CarouselDisplayConfig = {
  styleId: '1',
  gridColumns: 5,
  playSettings: { ...DEFAULT_PLAY_SETTINGS },
  images: []
};
