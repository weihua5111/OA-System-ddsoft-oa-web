/** Default theme settings */
export const themeSettings: App.Theme.ThemeSetting = {
  themeScheme: 'auto',
  grayscale: false,
  colourWeakness: false,
  recommendColor: false,
  // macOS design system: system accent colors (see doc/macOS风格UI改造方案.md)
  themeColor: '#007AFF',
  themeRadius: 8,
  otherColor: {
    info: '#007AFF',
    success: '#34C759',
    warning: '#FF9500',
    error: '#FF3B30'
  },
  isInfoFollowPrimary: true,
  layout: {
    mode: 'vertical',
    scrollMode: 'content'
  },
  page: {
    animate: true,
    animateMode: 'fade-slide'
  },
  header: {
    height: 52,
    breadcrumb: {
      visible: true,
      showIcon: true
    },
    multilingual: {
      visible: true
    },
    globalSearch: {
      visible: true
    }
  },
  tab: {
    visible: true,
    cache: true,
    height: 40,
    mode: 'chrome',
    closeTabByMiddleClick: true
  },
  fixedHeaderAndTab: true,
  sider: {
    inverted: false,
    width: 220,
    collapsedWidth: 64,
    mixWidth: 90,
    mixCollapsedWidth: 64,
    mixChildMenuWidth: 200,
    autoSelectFirstMenu: false
  },
  // 20261201-页脚默认关闭：全局页脚只放一个「技术支持」，对日常使用是打扰。
  // 组件、插槽与「页脚可见」开关都保留，只把默认值设为 false；需要的人在主题抽屉里打开。
  // 许可不受影响：LICENSE 第 2.2 条要求的两处标识是登录页页脚与登录后头像下拉菜单。
  footer: {
    visible: false,
    fixed: false,
    height: 48,
    right: true
  },
  fontSize: {
    base: 14,
    header: 14,
    sider: 14,
    tab: 14,
    content: 14
  },
  // 20261120-chenweihua：顶页浮空间隙——默认不开启；开启后工作台整页四周按 size 注入内边距，
  // 整体浮在布局背景上（观感同 HR 工作台在标签页打开）；旧缓存经 defu 深合并自动补默认值
  homeFloat: {
    visible: false,
    size: 16
  },
  background: {
    type: 'none',
    color: '#F5F5F5',
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    image: '',
    repeat: 'no-repeat',
    size: 'cover',
    position: 'center'
  },
  menuBackground: {
    type: 'none',
    color: '#ffffff',
    gradient: 'linear-gradient(180deg, #1a1a2e 0%, #16213e 100%)',
    image: '',
    repeat: 'no-repeat',
    size: 'cover',
    position: 'center'
  },
  menuIconSize: 18,
  menuItemHeight: 40,
  // 20260902-陈伟华-菜单文字颜色：为空表示跟随系统默认色，仅在手动设置时覆盖各级菜单文字
  menuTextColor: '',
  // 菜单选中态文字颜色：为空时回退使用 menuTextColor；二者皆空则用系统默认
  activeTextColor: '',
  // 菜单选中态背景颜色：为空表示使用系统默认选中背景色
  activeBgColor: '',
  watermark: {
    visible: import.meta.env.VITE_WATERMARK === 'Y',
    text: 'RuoYi-Plus-Soybean',
    enableUserName: true,
    enableTime: false,
    timeFormat: 'YYYY-MM-DD HH:mm'
  },
  table: {
    // macOS relies on background-level hierarchy rather than borders
    bordered: false,
    bottomBordered: true,
    singleColumn: false,
    singleLine: false,
    size: 'small',
    striped: false
  },
  tokens: {
    // macOS layering: light mode keeps levels close, dark mode spreads them apart.
    // Never mirror/invert — each mode is designed independently.
    light: {
      colors: {
        // window background #F2F2F7, cards stay pure white
        container: 'rgb(255, 255, 255)',
        layout: 'rgb(242, 242, 247)',
        inverted: 'rgb(28, 28, 30)',
        'base-text': 'rgb(29, 29, 31)'
      },
      // Layered shadows with the signature 0.5px hairline edge
      boxShadow: {
        header: '0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.05)',
        sider: '0 0 0 0.5px rgba(0, 0, 0, 0.05), 1px 0 4px rgba(0, 0, 0, 0.04)',
        tab: '0 0 0 0.5px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.04)'
      }
    },
    dark: {
      colors: {
        // #2C2C2E surface over #1C1C1E window background — spread apart for depth
        container: 'rgb(44, 44, 46)',
        layout: 'rgb(28, 28, 30)',
        'base-text': 'rgb(245, 245, 247)'
      }
    }
  }
};

/**
 * Override theme settings
 *
 * If publish new version, use `overrideThemeSettings` to override certain theme settings
 */
export const overrideThemeSettings: Partial<App.Theme.ThemeSetting> = {
  /**
   * 20261201-页脚默认关闭
   *
   * 老版本里 footer.visible 的默认值是 true，凡是打开过主题抽屉的用户，localStorage
   * 里都已经存了 true，改默认值对他们是无效的。这里借「发布新版强制覆盖一次」的既有
   * 机制把 visible 归位到 false（其余三项沿用当前默认值），之后用户仍可自行打开。
   */
  footer: {
    ...themeSettings.footer,
    visible: false
  }
};
