/**
 * 2026-10-09
 * BanShiTong 核心类型定义（从 useBanShiTong.ts 提取）
 * 消除 types/business/index.ts ↔ components/biz/banShiTong/useBanShiTong.ts 的循环依赖
 */

export interface BanShiTongDynamicStat {
  id: string;
  name: string;
  apiUrl: string;
  fallbackValue: string;
}

export interface BanShiTongFooterLink {
  id: string;
  label: string;
  url: string;
  anchor: '' | 'hot' | 'things' | 'track';
}

export interface BanShiTongHeroBackground {
  type: 'preset' | 'color' | 'image';
  presetId: string;
  color: string;
  customColors?: {
    linearStart?: string;
    linearMid?: string;
    linearEnd?: string;
    radialTop?: string;
    radialBottom?: string;
  };
  imageUrl: string;
}

export interface SectionColors {
  tag: string;
  title: string;
  intro: string;
  tagColor: string;
  titleColor: string;
  introColor: string;
  appIds: string[];
}

export interface BanShiTongFooterConfig {
  background: string;
  desc: string;
  quickTitle: string;
  quickLinks: BanShiTongFooterLink[];
  supportTitle: string;
  supportLinks: BanShiTongFooterLink[];
  hotlineLabel: string;
  hotlineNumber: string;
  brandColor: string;
  descColor: string;
  colTitleColor: string;
  linkColor: string;
  hotlineLabelColor: string;
  hotlineNumberColor: string;
}

export interface BanShiTongConfig {
  logoUrl: string;
  systemName: string;
  platformName: string;
  slogan: string;
  intro: string;
  sloganColor: string;
  introColor: string;
  searchPlaceholder: string;
  searchInputColor: string;
  searchPlaceholderColor: string;
  hotTagsLabel: string;
  hotTagsLabelColor: string;
  hotTagColor: string;
  heroBackground: BanShiTongHeroBackground;
  themeCategory: SectionColors;
  hotMatters: SectionColors;
  integrated: SectionColors;
  hotMattersMoreText: string;
  hotMattersMoreColor: string;
  hotMattersMoreUrl: string;
  hotAppsMode: 'recent' | 'specified';
  hotAppIds: string[];
  contentBackground: string;
  showFooter: boolean;
  footer: BanShiTongFooterConfig;
  progressQueryLabel: string;
  progressQueryLabelColor: string;
  progressQueryPlaceholder: string;
  progressQueryPlaceholderColor: string;
  progressQueryButtonText: string;
  dynamicStats: BanShiTongDynamicStat[];
}
