/**
 * 轮播图类型定义扩展
 * 扩展现有的 HomeCarousel 类型，添加轮播样式和播放设置相关字段
 */
import { computed } from 'vue';
import { $t } from '@/locales';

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
export const CAROUSEL_STYLE_OPTIONS = computed(
  () =>
    [
      { value: '1', label: $t('portal.carousel.style1Label'), description: $t('portal.carousel.style1Desc') },
      { value: '2', label: $t('portal.carousel.style2Label'), description: $t('portal.carousel.style2Desc') },
      { value: '3', label: $t('portal.carousel.style3Label'), description: $t('portal.carousel.style3Desc') },
      { value: '4', label: $t('portal.carousel.style4Label'), description: $t('portal.carousel.style4Desc') }
    ] as const
);

/** 打开方式选项 */
export const OPEN_MODE_OPTIONS = computed(
  () =>
    [
      { value: 'current', label: $t('portal.carousel.openModeCurrent') },
      { value: 'new', label: $t('portal.carousel.openModeNew') }
    ] as const
);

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
