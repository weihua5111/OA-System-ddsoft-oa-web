export const SERVICE_PAGE_PAGE_KEY = 'service-page';
export const SERVICE_PAGE_PAGE_NAME = '服务页';

export type ServicePageIconKey =
  | 'apply'
  | 'search'
  | 'progress'
  | 'guide'
  | 'notice'
  | 'topic'
  | 'service'
  | 'star';

export interface ServicePageNotice {
  id: string;
  tag: string;
  title: string;
  date: string;
}

export interface ServicePageQuickEntry {
  id: string;
  icon: ServicePageIconKey;
  label: string;
  link: string;
}

export interface ServicePageTopic {
  id: string;
  badge: string;
  title: string;
  description: string;
  color: string;
}

export interface ServicePageCard {
  id: string;
  icon: ServicePageIconKey;
  title: string;
  description: string;
  tags: string[];
  link: string;
}

export interface ServicePageConfig {
  bannerTitle: string;
  bannerSubtitle: string;
  bannerButtonText: string;
  searchPlaceholder: string;
  quickEntries: ServicePageQuickEntry[];
  notices: ServicePageNotice[];
  topics: ServicePageTopic[];
  services: ServicePageCard[];
  footerText: string;
}

export interface ServicePagePayload {
  pageKey: string;
  pageName: string;
  draftJson: string;
}

const iconTemplates: Record<ServicePageIconKey, string> = {
  apply:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>',
  progress:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
  guide:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg>',
  notice:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  topic:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
  service:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
  star:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
};

export const servicePageIconOptions: Array<{ label: string; value: ServicePageIconKey }> = [
  { label: '办理', value: 'apply' },
  { label: '搜索', value: 'search' },
  { label: '进度', value: 'progress' },
  { label: '指南', value: 'guide' },
  { label: '通知', value: 'notice' },
  { label: '专题', value: 'topic' },
  { label: '服务', value: 'service' },
  { label: '收藏', value: 'star' }
];

export function getServicePageIconSvg(icon: ServicePageIconKey): string {
  return iconTemplates[icon] || iconTemplates.service;
}

export function createDefaultServicePageConfig(): ServicePageConfig {
  return {
    bannerTitle: '政务服务一站通办',
    bannerSubtitle: '围绕群众和企业高频事项，提供统一入口、统一搜索、统一办理。',
    bannerButtonText: '开始办事',
    searchPlaceholder: '请输入事项名称、部门或关键词',
    quickEntries: [
      { id: 'quick-1', icon: 'apply', label: '我要办事', link: '/service' },
      { id: 'quick-2', icon: 'search', label: '我要查询', link: '/service' },
      { id: 'quick-3', icon: 'progress', label: '进度查询', link: '/service' },
      { id: 'quick-4', icon: 'guide', label: '办事指南', link: '/service' }
    ],
    notices: [
      { id: 'notice-1', tag: '通知', title: '关于优化服务页在线入口的公告', date: '2026-08-13' },
      { id: 'notice-2', tag: '动态', title: '新增常见事项搜索与快捷入口', date: '2026-08-12' },
      { id: 'notice-3', tag: '提示', title: '编辑内容保存后将同步到后台并生成版本', date: '2026-08-11' }
    ],
    topics: [
      {
        id: 'topic-1',
        badge: '热门',
        title: '企业开办一件事',
        description: '一次提交、一表受理、一网联办。',
        color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      },
      {
        id: 'topic-2',
        badge: '推荐',
        title: '新生儿出生一件事',
        description: '出生证明、户口登记、医保参保联动办理。',
        color: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
      },
      {
        id: 'topic-3',
        badge: '便捷',
        title: '退休一件事',
        description: '退休资格核定、医保退休、公积金提取。',
        color: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)'
      },
      {
        id: 'topic-4',
        badge: '专题',
        title: '军人退役一件事',
        description: '退役安置、社保转移、就业推荐。',
        color: 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)'
      }
    ],
    services: [
      {
        id: 'service-1',
        icon: 'service',
        title: '居民身份证办理',
        description: '居民身份证申领、换领、补领。',
        tags: ['即办件', '最多跑一次'],
        link: '/service'
      },
      {
        id: 'service-2',
        icon: 'service',
        title: '社保信息查询',
        description: '养老、医保账户查询。',
        tags: ['网上办理', '自助服务'],
        link: '/service'
      },
      {
        id: 'service-3',
        icon: 'service',
        title: '企业注册登记',
        description: '公司设立、变更、注销。',
        tags: ['承诺件', '限时办理'],
        link: '/service'
      },
      {
        id: 'service-4',
        icon: 'service',
        title: '政策法规查询',
        description: '法规检索、政策解读、办事指南。',
        tags: ['查询服务', '咨询服务'],
        link: '/service'
      }
    ],
    footerText: '© 2026 FlowEngine 服务页'
  };
}

export function normalizeServicePageConfig(raw?: Partial<ServicePageConfig> | null): ServicePageConfig {
  const defaults = createDefaultServicePageConfig();
  if (!raw) {
    return defaults;
  }
  const config: ServicePageConfig = {
    bannerTitle: raw.bannerTitle?.trim() || defaults.bannerTitle,
    bannerSubtitle: raw.bannerSubtitle?.trim() || defaults.bannerSubtitle,
    bannerButtonText: raw.bannerButtonText?.trim() || defaults.bannerButtonText,
    searchPlaceholder: raw.searchPlaceholder?.trim() || defaults.searchPlaceholder,
    quickEntries: Array.isArray(raw.quickEntries) && raw.quickEntries.length > 0 ? raw.quickEntries : defaults.quickEntries,
    notices: Array.isArray(raw.notices) && raw.notices.length > 0 ? raw.notices : defaults.notices,
    topics: Array.isArray(raw.topics) && raw.topics.length > 0 ? raw.topics : defaults.topics,
    services: Array.isArray(raw.services) && raw.services.length > 0 ? raw.services : defaults.services,
    footerText: raw.footerText?.trim() || defaults.footerText
  };

  return {
    ...config,
    quickEntries: config.quickEntries.map((item, index) => ({
      id: item.id || `quick-${index + 1}`,
      icon: item.icon || 'apply',
      label: item.label || `快捷入口${index + 1}`,
      link: item.link || '/service'
    })),
    notices: config.notices.map((item, index) => ({
      id: item.id || `notice-${index + 1}`,
      tag: item.tag || '通知',
      title: item.title || `公告${index + 1}`,
      date: item.date || '2026-08-13'
    })),
    topics: config.topics.map((item, index) => ({
      id: item.id || `topic-${index + 1}`,
      badge: item.badge || '专题',
      title: item.title || `专题${index + 1}`,
      description: item.description || '',
      color: item.color || defaults.topics[index % defaults.topics.length].color
    })),
    services: config.services.map((item, index) => ({
      id: item.id || `service-${index + 1}`,
      icon: item.icon || 'service',
      title: item.title || `服务事项${index + 1}`,
      description: item.description || '',
      tags: Array.isArray(item.tags) && item.tags.length > 0 ? item.tags : ['网上办理'],
      link: item.link || '/service'
    }))
  };
}

export function cloneServicePageConfig(config: ServicePageConfig): ServicePageConfig {
  return JSON.parse(JSON.stringify(config)) as ServicePageConfig;
}

export function createServicePagePayload(config: ServicePageConfig): ServicePagePayload {
  return {
    pageKey: SERVICE_PAGE_PAGE_KEY,
    pageName: SERVICE_PAGE_PAGE_NAME,
    draftJson: JSON.stringify(config)
  };
}
