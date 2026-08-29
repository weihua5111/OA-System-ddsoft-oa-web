import { defineConfig } from '@unocss/vite';
import transformerDirectives from '@unocss/transformer-directives';
import transformerVariantGroup from '@unocss/transformer-variant-group';
import presetWind3 from '@unocss/preset-wind3';
import presetIcons from '@unocss/preset-icons';
import type { Theme } from '@unocss/preset-uno';
import { presetSoybeanAdmin } from '@sa/uno-preset';
import { themeVars } from './src/theme/vars';
import path from 'node:path';
import process from 'node:process';
import { FileSystemIconLoader } from '@iconify/utils/lib/loader/node-loaders';
// 20260822-性能优化：移除了 14 个 @iconify-json/*\/icons.json 的顶层同步 import。
// 这些完整图标集合计约数十 MB，旧写法在 dev/build 启动时全部同步读入内存，
// 严重拖慢冷启动与构建；现改为下方 presetIcons collections 里的异步加载器，
// 只有真正被用到的图标集才会被按需读取（UnoCSS 支持函数式 collection）。

export default defineConfig<Theme>({
  content: {
    pipeline: {
      // 20260822-性能优化：扩大类名扫描排除范围。
      // 仓库根的 coverage/（约 129MB 的 HTML 覆盖率报告）、tests/、scripts/、target/
      // 等目录不含有效工具类，却会参与 UnoCSS 内容提取：
      //   - 拖慢 dev 冷启动与构建；
      //   - 还可能从覆盖率 HTML 里提取出“假类名”，生成无意义的 CSS。
      // 注意：不排除 packages/（@sa/* 组件源码需要扫描），
      // 也不写 'docs'/'test' 这类宽泛词（会误伤 src/docs、src/test）。
      exclude: [
        'node_modules',
        'dist',
        'coverage',
        'tests',
        'scripts-check',
        'scripts',
        'target',
        '\\.md$'
      ]
    }
  },
  safelist: [
    // 主题色动态生成类
    ...['primary', 'info', 'success', 'warning', 'error'].flatMap(c =>
      [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(n => `${c}-${n}`)
    ),
    // 表格头部按钮图标
    'icon-lucide-plus', 'icon-lucide-trash-2', 'icon-lucide-refresh-cw',
    'icon-lucide-download', 'icon-lucide-upload',
    // Lucide 图标 (菜单使用)
    'i-lucide-layout-template', 'i-lucide-pencil-ruler', 'i-lucide-eye',
    'i-lucide-layout-grid', 'i-lucide-gallery-vertical-end', 'i-lucide-file-text',
    'i-lucide-user', 'i-lucide-search', 'i-lucide-heart', 'i-lucide-github',
    'i-lucide-shield-off', 'i-lucide-file-x-2', 'i-lucide-settings-2',
    'i-lucide-table-2', 'i-lucide-list', 'i-lucide-grid-3x3',
    'i-lucide-layout-dashboard', 'i-lucide-bar-chart-2', 'i-lucide-edit',
    'i-lucide-check-square', 'i-lucide-alert-circle', 'i-lucide-inbox',
    'i-lucide-send', 'i-lucide-book', 'i-lucide-book-open', 'i-lucide-bookmark',
    'i-lucide-briefcase', 'i-lucide-building', 'i-lucide-calendar',
    'i-lucide-camera', 'i-lucide-check-circle', 'i-lucide-chevron-down',
    'i-lucide-chevron-right', 'i-lucide-circle', 'i-lucide-clock',
    'i-lucide-copy', 'i-lucide-credit-card', 'i-lucide-database',
    'i-lucide-delete', 'i-lucide-dollar-sign', 'i-lucide-download-cloud',
    'i-lucide-edit-2', 'i-lucide-edit-3', 'i-lucide-external-link',
    'i-lucide-eye-off', 'i-lucide-fast-forward', 'i-lucide-file',
    'i-lucide-file-minus', 'i-lucide-file-plus', 'i-lucide-filter',
    'i-lucide-flag', 'i-lucide-folder', 'i-lucide-folder-open',
    'i-lucide-frown', 'i-lucide-globe', 'i-lucide-grip-vertical',
    'i-lucide-hash', 'i-lucide-home', 'i-lucide-image', 'i-lucide-info',
    'i-lucide-key', 'i-lucide-link', 'i-lucide-lock', 'i-lucide-log-in',
    'i-lucide-log-out', 'i-lucide-mail', 'i-lucide-map', 'i-lucide-map-pin',
    'i-lucide-meh', 'i-lucide-menu', 'i-lucide-message-circle',
    'i-lucide-message-square', 'i-lucide-minus', 'i-lucide-minus-circle',
    'i-lucide-monitor', 'i-lucide-more-horizontal', 'i-lucide-more-vertical',
    'i-lucide-move', 'i-lucide-music', 'i-lucide-navigation',
    'i-lucide-octagon', 'i-lucide-outdent', 'i-lucide-paperclip',
    'i-lucide-pause', 'i-lucide-pen-tool', 'i-lucide-percent',
    'i-lucide-phone', 'i-lucide-phone-call', 'i-lucide-phone-incoming',
    'i-lucide-phone-missed', 'i-lucide-phone-outgoing', 'i-lucide-pie-chart',
    'i-lucide-play', 'i-lucide-play-circle', 'i-lucide-plus-circle',
    'i-lucide-power', 'i-lucide-printer', 'i-lucide-radio',
    'i-lucide-refresh-cw', 'i-lucide-repeat', 'i-lucide-rewind',
    'i-lucide-rotate-cw', 'i-lucide-save', 'i-lucide-scissors',
    'i-lucide-settings', 'i-lucide-share', 'i-lucide-share-2',
    'i-lucide-shield', 'i-lucide-shopping-bag', 'i-lucide-shopping-cart',
    'i-lucide-smile', 'i-lucide-speaker', 'i-lucide-square',
    'i-lucide-star', 'i-lucide-stop-circle', 'i-lucide-sun',
    'i-lucide-sync', 'i-lucide-tablet', 'i-lucide-tag', 'i-lucide-target',
    'i-lucide-thermometer', 'i-lucide-thumbs-down', 'i-lucide-thumbs-up',
    'i-lucide-toggle-left', 'i-lucide-toggle-right', 'i-lucide-trash',
    'i-lucide-trash-2', 'i-lucide-trending-down', 'i-lucide-trending-up',
    'i-lucide-triangle', 'i-lucide-truck', 'i-lucide-undo',
    'i-lucide-unlock', 'i-lucide-upload', 'i-lucide-upload-cloud',
    'i-lucide-user-check', 'i-lucide-user-minus', 'i-lucide-user-plus',
    'i-lucide-user-x', 'i-lucide-users', 'i-lucide-video',
    'i-lucide-video-off', 'i-lucide-volume', 'i-lucide-volume-1',
    'i-lucide-volume-2', 'i-lucide-volume-x', 'i-lucide-watch',
    'i-lucide-x', 'i-lucide-x-circle', 'i-lucide-zap', 'i-lucide-zoom-in',
    'i-lucide-zoom-out', 'i-lucide-align-center', 'i-lucide-align-justify',
    'i-lucide-align-left', 'i-lucide-align-right', 'i-lucide-anchor',
    'i-lucide-aperture', 'i-lucide-archive', 'i-lucide-arrow-down',
    'i-lucide-arrow-down-circle', 'i-lucide-arrow-down-left',
    'i-lucide-arrow-down-right', 'i-lucide-arrow-left',
    'i-lucide-arrow-left-circle', 'i-lucide-arrow-right',
    'i-lucide-arrow-right-circle', 'i-lucide-arrow-up',
    'i-lucide-arrow-up-circle', 'i-lucide-arrow-up-left',
    'i-lucide-arrow-up-right', 'i-lucide-at-sign', 'i-lucide-award',
    'i-lucide-bar-chart', 'i-lucide-bell', 'i-lucide-bell-off',
    'i-lucide-bluetooth', 'i-lucide-bold', 'i-lucide-bolt',
    // Carbon 图标
    'i-carbon-upload', 'i-carbon-download', 'i-carbon-renew', 'i-carbon-add',
    // Carbon 图标 (SendBox / wecom-chat / ImDialog 工具栏用)
    'i-carbon-close', 'i-carbon-face-activated', 'i-carbon-image', 'i-carbon-document',
    'i-carbon-video', 'i-carbon-crop', 'i-carbon-microphone', 'i-carbon-stop-filled',
    'i-carbon-location', 'i-carbon-phone', 'i-carbon-chart-line',
    'i-carbon-overflow-menu-horizontal', 'i-carbon-trash-can', 'i-carbon-pin',
    'i-carbon-time', 'i-carbon-chevron-down', 'i-carbon-send', 'i-carbon-search',
    'i-carbon-maximize', 'i-carbon-checkmark', 'i-carbon-chat', 'i-carbon-bot',
    'i-carbon-loading', 'i-carbon-arrow-down', 'i-carbon-arrow-left',
    'i-carbon-qr-code', 'i-carbon-copy', 'i-carbon-telephone', 'i-carbon-email',
    'i-carbon-logo-wechat', 'i-carbon-event', 'i-carbon-building', 'i-carbon-folder',
    'i-carbon-user-role', 'i-carbon-company', 'i-carbon-add-circle',
    'i-carbon-close-circle', 'i-carbon-edit', 'i-carbon-no-entry',
    'i-carbon-star', 'i-carbon-star-filled', 'i-carbon-chevron-right',
    'i-carbon-user-avatar', 'i-carbon-information', 'i-carbon-undo',
    'i-carbon-warning', 'i-carbon-exit', 'i-carbon-user-add',
    'i-carbon-user-multiple', 'i-carbon-product', 'i-carbon-application',
    'i-carbon-chip', 'i-carbon-service-desk', 'i-carbon-thumbs-up',
    'i-carbon-thumbs-down', 'i-carbon-user-service', 'i-carbon-stop', 'i-carbon-play',
    // Ant Design 图标
    'i-ant-design-upload-outlined', 'i-ant-design-download-outlined',
    'i-ant-design-plus-outlined', 'i-ant-design-reload-outlined',
    'i-ant-design-setting-outlined', 'i-ant-design-enter-outlined',
    // IC 图标 (搜索、重置)
    'i-ic-round-refresh', 'i-ic-round-search',
    // Material Symbols 图标
    'i-material-symbols-upload-rounded', 'i-material-symbols-download-rounded',
    'i-material-symbols-add', 'i-material-symbols-add-rounded',
    'i-material-symbols-delete-outline', 'i-material-symbols-refresh-rounded',
    'i-material-symbols-search', 'i-material-symbols-refresh',
    'i-material-symbols-close', 'i-material-symbols-visibility-outline',
    'i-material-symbols-add-photo-alternate', 'i-material-symbols-add-photo-alternate-outline',
    'i-material-symbols-error-outline', 'i-material-symbols-sync-outline',
    'i-material-symbols-upload-outline', 'i-material-symbols-image-outline',
    'i-material-symbols-star', 'i-material-symbols-recommend',
    'i-material-symbols-chat-outline', 'i-material-symbols-notifications-outline',
    'i-material-symbols-open-in-new', 'i-material-symbols-person-add-outline',
    'i-material-symbols-content-copy', 'i-material-symbols-drive-file-rename-outline-outline',
    'i-material-symbols-warning-outline-rounded', 'i-material-symbols-verified-outline',
    'i-material-symbols-file-download', 'i-material-symbols-file-download-outline',
    'i-material-symbols-arrow-back', 'i-material-symbols-table-bar',
    'i-material-symbols-history', 'i-material-symbols-favorite',
    'i-material-symbols-download', 'i-material-symbols-auto-awesome',
    'i-material-symbols-article-outline', 'i-material-symbols-account-tree-outline',
    'i-material-symbols:search', 'i-material-symbols:error-outline',
    'i-material-symbols:star', 'i-material-symbols:recommend',
    'i-material-symbols:image-outline', 'i-material-symbols:upload',
    'i-material-symbols:download', 'i-material-symbols:chat-outline',
    'i-material-symbols:favorite', 'i-material-symbols:history',
    'i-material-symbols:add-photo-alternate', 'i-material-symbols:visibility-outline',
    'i-material-symbols:close', 'i-material-symbols:refresh',
    'i-material-symbols:add-photo-alternate-outline', 'i-material-symbols:app-logo-alt-outline',
    // MDI 图标
    'i-mdi-github', 'i-mdi-keyboard-return', 'i-mdi-keyboard-esc',
    'i-mdi-arrow-up-thin', 'i-mdi-arrow-down-thin', 'i-mdi-drag',
    // Gridicons 图标
    'i-gridicons-fullscreen', 'i-gridicons-fullscreen-exit',
    // Simple Icons 图标
    'i-simple-icons-gitee',
    // Quill 图标
    'i-quill-expand', 'i-quill-collapse',
    // UIL 图标
    'i-uil-search',
    // Hugeicons 图标
    'i-hugeicons-configuration-01',
    // Ant Design 图标 (菜单使用)
    'i-ant-design-setting-outlined', 'i-ant-design-menu-outlined',
    'i-ant-design-appstore-outlined', 'i-ant-design-unordered-list-outlined',
    'i-ant-design-cloud-upload-outlined', 'i-ant-design-cloud-download-outlined',
    'i-ant-design-file-search-outlined', 'i-ant-design-solution-outlined',
    'i-ant-design-team-outlined', 'i-ant-design-user-outlined',
    'i-ant-design-home-outlined', 'i-ant-design-dashboard-outlined',
    'i-ant-design-table-outlined', 'i-ant-design-bar-chart-outlined',
    'i-ant-design-line-chart-outlined', 'i-ant-design-pie-chart-outlined',
    'i-ant-design-form-outlined', 'i-ant-design-container-outlined',
    'i-ant-design-desktop-outlined', 'i-ant-design-laptop-outlined',
    'i-ant-design-mobile-outlined', 'i-ant-design-tablet-outlined',
    'i-ant-design-schedule-outlined', 'i-ant-design-calendar-outlined',
    'i-ant-design-clock-circle-outlined', 'i-ant-design-stop-outlined',
    'i-ant-design-pause-circle-outlined', 'i-ant-design-play-circle-outlined',
    'i-ant-design-mail-outlined', 'i-ant-design-send-outlined',
    'i-ant-design-message-outlined', 'i-ant-design-bell-outlined',
    'i-ant-design-notification-outlined', 'i-ant-design-warning-outlined',
    'i-ant-design-info-circle-outlined', 'i-ant-design-question-circle-outlined',
    'i-ant-design-check-circle-outlined', 'i-ant-design-close-circle-outlined',
    'i-ant-design-exclamation-circle-outlined', 'i-ant-design-plus-outlined',
    'i-ant-design-minus-outlined', 'i-ant-design-close-outlined',
    'i-ant-design-delete-outlined', 'i-ant-design-edit-outlined',
    'i-ant-design-save-outlined', 'i-ant-design-copy-outlined',
    'i-ant-design-snippets-outlined', 'i-ant-design-file-outlined',
    'i-ant-design-folder-outlined', 'i-ant-design-folder-open-outlined',
    'i-ant-design-file-add-outlined', 'i-ant-design-file-text-outlined',
    'i-ant-design-download-outlined', 'i-ant-design-upload-outlined',
    'i-ant-design-export-outlined', 'i-ant-design-import-outlined',
    'i-ant-design-logout-outlined', 'i-ant-design-login-outlined',
    'i-ant-design-link-outlined', 'i-ant-design-unlink-outlined',
    'i-ant-design-lock-outlined', 'i-ant-design-unlock-outlined',
    'i-ant-design-key-outlined', 'i-ant-design-safety-outlined',
    'i-ant-design-security-scan-outlined', 'i-ant-design-eye-outlined',
    'i-ant-design-eye-invisible-outlined', 'i-ant-design-search-outlined',
    'i-ant-design-filter-outlined', 'i-ant-design-sort-ascending-outlined',
    'i-ant-design-sort-descending-outlined', 'i-ant-design-swap-outlined',
    'i-ant-design-arrows-alt-outlined', 'i-ant-design-enter-outlined',
    'i-ant-design-expand-alt-outlined', 'i-ant-design-shrink-outlined',
    'i-ant-design-fullscreen-outlined', 'i-ant-design-fullscreen-exit-outlined',
    'i-ant-design-reload-outlined', 'i-ant-design-sync-outlined',
    'i-ant-design-refresh-outlined', 'i-ant-design-poweroff-outlined',
    'i-ant-design-setting-outlined', 'i-ant-design-tool-outlined',
    'i-ant-design-control-outlined', 'i-ant-design-crown-outlined',
    'i-ant-design-gift-outlined', 'i-ant-design-stars-outlined',
    'i-ant-design-like-outlined', 'i-ant-design-dislike-outlined',
    'i-ant-design-rocket-outlined', 'i-ant-design-aim-outlined',
    'i-ant-design-interaction-outlined', 'i-ant-design-swap-right-outlined',
    'i-ant-design-swap-left-outlined', 'i-ant-design-credit-card-outlined',
    'i-ant-design-wallet-outlined', 'i-ant-design-money-collect-outlined',
    'i-ant-design-pay-circle-outlined', 'i-ant-design-account-book-outlined',
    'i-ant-design-red-envelope-outlined', 'i-ant-design-file-sync-outlined',
    'i-ant-design-safety-certificate-outlined', 'i-ant-design-project-outlined',
    'i-ant-design-insurance-outlined', 'i-ant-design-experiment-outlined',
    'i-ant-design-bulb-outlined', 'i-ant-design-book-outlined',
    'i-ant-design-read-outlined', 'i-ant-design-contacts-outlined',
    'i-ant-design-idcard-outlined', 'i-ant-design-medicine-box-outlined',
    'i-ant-design-shop-outlined', 'i-ant-design-shopping-cart-outlined',
    'i-ant-design-global-outlined', 'i-ant-design-inbox-outlined',
    'i-ant-design-carry-out-outlined', 'i-ant-design-carry-out',
    'i-ant-design-reconciliation-outlined', 'i-ant-design-printer-outlined',
    'i-ant-design-schedule-outlined', 'i-ant-design-audit-outlined',
    'i-ant-design-property-safe-outlined', 'i-ant-design-fork-outlined',
    'i-ant-design-stock-outlined', 'i-ant-design-box-plot-outlined',
    'i-ant-design-layout-outlined', 'i-ant-design-appstore-outlined',
    'i-ant-design-add-chart-outlined', 'i-ant-design-area-chart-outlined',
    'i-ant-design-sliders-outlined', 'i-ant-design-cluster-outlined',
    'i-ant-design-deployment-unit-outlined', 'i-ant-design-dashboard-outlined',
    'i-ant-design-menu-unfold-outlined', 'i-ant-design-menu-fold-outlined',
    'i-ant-design-more-outlined', 'i-ant-design-more-vertical-outlined',
    'i-ant-design-down-outlined', 'i-ant-design-up-outlined',
    'i-ant-design-left-outlined', 'i-ant-design-right-outlined',
    'i-ant-design-plus-circle-outlined', 'i-ant-design-minus-circle-outlined',
    'i-ant-design-close-circle-outlined', 'i-ant-design-check-circle-outlined',
    'i-ant-design-up-circle-outlined', 'i-ant-design-down-circle-outlined',
    'i-ant-design-left-circle-outlined', 'i-ant-design-right-circle-outlined',
    'i-ant-design-vertical-align-top-outlined', 'i-ant-design-vertical-align-middle-outlined',
    'i-ant-design-vertical-align-bottom-outlined', 'i-ant-design-horizontal-left-outlined',
    'i-ant-design-horizontal-right-outlined', 'i-ant-design-arrow-up-outlined',
    'i-ant-design-arrow-down-outlined', 'i-ant-design-arrow-left-outlined',
    'i-ant-design-arrow-right-outlined', 'i-ant-design-arrow-double-left-outlined',
    'i-ant-design-arrow-double-right-outlined', 'i-ant-design-arrow-up-right-outlined',
    'i-ant-design-arrow-down-right-outlined', 'i-ant-design-arrow-up-left-outlined',
    'i-ant-design-arrow-down-left-outlined', 'i-ant-design-drag-outlined',
    'i-ant-design-dots-horizontal-outlined', 'i-ant-design-dots-vertical-outlined',
    // Local 图标
    'i-local-logo', 'i-local-banner',
  ],
  theme: {
    ...themeVars,
    fontSize: {
      'icon-xs': '0.875rem',
      'icon-small': '1rem',
      icon: '1.125rem',
      'icon-large': '1.5rem',
      'icon-xl': '2rem'
    }
  },
  // macOS layered shadows — the 0.5px hairline spread gives edges definition
  // without a visible border. This is the signature of the Apple look.
  rules: [
    ['mac-shadow-card', { 'box-shadow': '0 0 0 0.5px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.06)' }],
    ['mac-shadow-pop', { 'box-shadow': '0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 4px 16px rgba(0, 0, 0, 0.1)' }],
    [
      'mac-shadow-window',
      {
        'box-shadow':
          '0 0 0 0.5px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.08), 0 8px 30px rgba(0, 0, 0, 0.14), 0 24px 60px rgba(0, 0, 0, 0.08)'
      }
    ]
  ],
  shortcuts: {
    // Upgraded from `rd-8px shadow-sm` — same radius, layered macOS shadow
    'card-wrapper': 'rd-8px mac-shadow-card',
    // Vibrancy for sidebars / toolbars / floating panels (pair with a translucent bg)
    'mac-vibrancy': 'backdrop-blur-20 backdrop-saturate-180',
    // Floating panel: window radius + vibrancy + heavy layered shadow
    'mac-panel': 'rd-12px mac-vibrancy mac-shadow-window',
    // <kbd> hint box for shortcut display
    'mac-kbd': 'inline-flex items-center rounded-4px px-6px py-2px text-11px'
  },
  transformers: [transformerDirectives(), transformerVariantGroup()],
  presets: [
    presetWind3({ dark: 'class' }),
    presetSoybeanAdmin(),
    presetIcons({
      scale: 1,
      extraProperties: {
        display: 'inline-block'
      },
      warn: true,
      // 20260818-显式传递 @iconify-json/* 图标集合（避免自动发现失败）
      // 20260822-性能优化：由“顶层同步 import 完整 JSON”改为“异步加载器”。
      // UnoCSS 支持函数式 collection：首次使用某图标集时才读取对应 JSON，
      // dev/build 启动不再一次性载入数十 MB 的图标数据。
      collections: {
        carbon: () => import('@iconify-json/carbon/icons.json').then(m => m.default),
        'material-symbols': () => import('@iconify-json/material-symbols/icons.json').then(m => m.default),
        'material-icon-theme': () => import('@iconify-json/material-icon-theme/icons.json').then(m => m.default),
        'ant-design': () => import('@iconify-json/ant-design/icons.json').then(m => m.default),
        ic: () => import('@iconify-json/ic/icons.json').then(m => m.default),
        mdi: () => import('@iconify-json/mdi/icons.json').then(m => m.default),
        uil: () => import('@iconify-json/uil/icons.json').then(m => m.default),
        quill: () => import('@iconify-json/quill/icons.json').then(m => m.default),
        hugeicons: () => import('@iconify-json/hugeicons/icons.json').then(m => m.default),
        gridicons: () => import('@iconify-json/gridicons/icons.json').then(m => m.default),
        'simple-icons': () => import('@iconify-json/simple-icons/icons.json').then(m => m.default),
        lucide: () => import('@iconify-json/lucide/icons.json').then(m => m.default),
        fluent: () => import('@iconify-json/fluent/icons.json').then(m => m.default),
        tabler: () => import('@iconify-json/tabler/icons.json').then(m => m.default),
        // 本地 SVG 图标集合（从 src/assets/svg-icon 目录加载）
        local: FileSystemIconLoader(path.resolve(process.cwd(), 'src/assets/svg-icon'), svg =>
          svg.replace(/^<svg\s/, '<svg width="1em" height="1em" ')
        )
      }
    })
  ]
});
