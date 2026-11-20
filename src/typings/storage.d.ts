/** The storage namespace */
declare namespace StorageType {
  interface Session {
    /** The theme color */
    themeColor: string;
    // /**
    //  * the theme settings
    //  */
    // themeSettings: App.Theme.ThemeSetting;
    sessionObj: {
      url: string;
      data: any;
      time: number;
    };
  }

  interface Local {
    /** The i18n language */
    lang: App.I18n.LangType;
    /** Whether the user has explicitly switched language (see locales/index.ts setLocale, 20260617) */
    lang_user_set: App.I18n.LangType;
    /** The token */
    token: string;
    /** Fixed sider with mix-menu */
    mixSiderFixed: CommonType.YesOrNo;
    /** The refresh token */
    refreshToken: string;
    /** The theme color */
    themeColor: string;
    /** The dark mode */
    darkMode: boolean;
    /** The theme scheme (light | dark | auto), used for cross-tab sync */
    themeScheme: UnionKey.ThemeScheme;
    /**
     * The snapshot of default theme in `src/theme/settings.ts` (dev only)
     *
     * Used to detect source changes so runtime overrides can be discarded
     */
    devThemeBase: string;
    /** The theme settings */
    themeSettings: App.Theme.ThemeSetting;
    /**
     * The override theme flags
     *
     * The value is the build time of the project
     */
    overrideThemeFlag: string;
    /** The global tabs */
    globalTabs: App.Global.Tab[];
    /** The backup theme setting before is mobile */
    backupThemeSettingBeforeIsMobile: {
      layout: UnionKey.ThemeLayoutMode;
      siderCollapse: boolean;
    };
    /** The last login user id */
    lastLoginUserId: CommonType.IdType;
    /** The login form rember */
    loginRember: string;
    /** The tenant id */
    tenantId: CommonType.IdType;
    /** Whether the EULA has been agreed */
    eulaAgreed: boolean;
    /**
     * 用户设置防重复提交记录：最近一次成功保存到后端的载荷签名与时间戳，
     * 用于避免页面加载 / beforeunload 期间对相同内容重复 PUT 触发后端"不允许重复提交"。
     */
    userSettingsLastSave: { sig: string; time: number };
  }
}
