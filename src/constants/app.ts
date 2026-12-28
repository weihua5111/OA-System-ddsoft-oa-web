import { transformRecordToOption } from '@/utils/common';

export const GLOBAL_HEADER_MENU_ID = '__GLOBAL_HEADER_MENU__';

export const GLOBAL_SIDER_MENU_ID = '__GLOBAL_SIDER_MENU__';

export const themeSchemaRecord = {
  light: 'theme.appearance.themeSchema.light',
  dark: 'theme.appearance.themeSchema.dark',
  auto: 'theme.appearance.themeSchema.auto'
} as const;

export const themeSchemaOptions = transformRecordToOption(themeSchemaRecord);

export const loginModuleRecord = {
  'pwd-login': 'page.login.pwdLogin.title',
  'code-login': 'page.login.codeLogin.title',
  register: 'page.login.register.title',
  'reset-pwd': 'page.login.resetPwd.title',
  'bind-wechat': 'page.login.bindWeChat.title',
  // 20260324-陈伟华-SSO 登录模块
  'sso-pwd-login': 'page.login.ssoPwdLogin.title'
} as const satisfies Record<UnionKey.LoginModule, string>;

export const themeLayoutModeRecord = {
  vertical: 'theme.layout.layoutMode.vertical',
  'vertical-mix': 'theme.layout.layoutMode.vertical-mix',
  'vertical-hybrid-header-first': 'theme.layout.layoutMode.vertical-hybrid-header-first',
  horizontal: 'theme.layout.layoutMode.horizontal',
  'top-hybrid-sidebar-first': 'theme.layout.layoutMode.top-hybrid-sidebar-first',
  'top-hybrid-header-first': 'theme.layout.layoutMode.top-hybrid-header-first'
} as const satisfies Record<UnionKey.ThemeLayoutMode, string>;

export const themeLayoutModeOptions = transformRecordToOption(themeLayoutModeRecord);

export const themeScrollModeRecord = {
  wrapper: 'theme.layout.content.scrollMode.wrapper',
  content: 'theme.layout.content.scrollMode.content'
} as const satisfies Record<UnionKey.ThemeScrollMode, string>;

export const themeScrollModeOptions = transformRecordToOption(themeScrollModeRecord);

export const themeTabModeRecord = {
  chrome: 'theme.layout.tab.mode.chrome',
  button: 'theme.layout.tab.mode.button',
  slider: 'theme.layout.tab.mode.slider'
} as const satisfies Record<UnionKey.ThemeTabMode, string>;

export const themeTabModeOptions = transformRecordToOption(themeTabModeRecord);

export const themePageAnimationModeRecord = {
  'fade-slide': 'theme.layout.content.page.mode.fade-slide',
  fade: 'theme.layout.content.page.mode.fade',
  'fade-bottom': 'theme.layout.content.page.mode.fade-bottom',
  'fade-scale': 'theme.layout.content.page.mode.fade-scale',
  'zoom-fade': 'theme.layout.content.page.mode.zoom-fade',
  'zoom-out': 'theme.layout.content.page.mode.zoom-out',
  none: 'theme.layout.content.page.mode.none'
} as const satisfies Record<UnionKey.ThemePageAnimateMode, string>;

export const themePageAnimationModeOptions = transformRecordToOption(themePageAnimationModeRecord);

export const DARK_CLASS = 'dark';

export const watermarkTimeFormatOptions = [
  { label: 'YYYY-MM-DD HH:mm', value: 'YYYY-MM-DD HH:mm' },
  { label: 'YYYY-MM-DD HH:mm:ss', value: 'YYYY-MM-DD HH:mm:ss' },
  { label: 'YYYY/MM/DD HH:mm', value: 'YYYY/MM/DD HH:mm' },
  { label: 'YYYY/MM/DD HH:mm:ss', value: 'YYYY/MM/DD HH:mm:ss' },
  { label: 'HH:mm', value: 'HH:mm' },
  { label: 'HH:mm:ss', value: 'HH:mm:ss' },
  { label: 'MM-DD HH:mm', value: 'MM-DD HH:mm' }
];

export const themeTableSizeRecord = {
  small: 'theme.table.size.small',
  medium: 'theme.table.size.medium',
  large: 'theme.table.size.large'
} as const satisfies Record<UnionKey.ThemeTableSize, string>;

export const themeTableSizeOptions = transformRecordToOption(themeTableSizeRecord);
