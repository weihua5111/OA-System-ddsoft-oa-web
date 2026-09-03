<script setup lang="ts">
/**
 * 图标生成器页面 - Icon Generator Page
 *
 * 功能：
 * 1. 设置图标大小（预设选项）
 * 2. 设置圆角度（预设选项）
 * 3. 设置背景色（纯色/渐变，渐变方向）
 * 4. 上传或在线选择中间图标
 * 5. 调整中间图标大小
 * 6. 下载为 PNG / SVG 格式
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + @iconify/vue
 */
import { reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTooltip,
  NUpload,
  type SelectOption,
  type UploadCustomRequestOptions,
  useDialog,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';
import { saveAs } from 'file-saver';
import {
  AddOutline,
  AnalyticsOutline,
  AppsOutline,
  CheckmarkCircleOutline,
  CloudDownloadOutline,
  ColorPaletteOutline,
  ImageOutline,
  LayersOutline,
  SearchOutline,
  SparklesOutline
} from '@vicons/ionicons5';
import { uploadFile } from '@/service/api/system/personal-setting';
import {
  fetchIconCategories,
  saveIcon,
  type SysIcon
} from '@/service/api/system/icon';
import IconLibrarySelector, {
  getIconUrl,
  parseGeneratorConfig,
  type IconGeneratorFormConfig
} from '@/components/business/icon-library/IconLibrarySelector.vue';

defineOptions({ name: 'IconGenerator' });

const message = useMessage();
const dialog = useDialog();

// ==================== 预设选项 ====================

const sizeOptions: SelectOption[] = [
  { label: '16 × 16 (小图标)', value: 16 },
  { label: '24 × 24 (工具栏)', value: 24 },
  { label: '32 × 32 (菜单)', value: 32 },
  { label: '48 × 48 (按钮)', value: 48 },
  { label: '64 × 64 (标准)', value: 64 },
  { label: '128 × 128 (APP 图标)', value: 128 },
  { label: '256 × 256 (高清)', value: 256 },
  { label: '512 × 512 (超清)', value: 512 }
];

const radiusOptions: SelectOption[] = [
  { label: '0 (直角)', value: 0 },
  { label: '4px (小圆角)', value: 4 },
  { label: '8px (中圆角)', value: 8 },
  { label: '12px (大圆角)', value: 12 },
  { label: '16px (特大圆角)', value: 16 },
  { label: '24px (超大圆角)', value: 24 },
  { label: '50% (圆形)', value: -1 }
];

const iconSizeOptions: SelectOption[] = [
  { label: '25%', value: 25 },
  { label: '40%', value: 40 },
  { label: '50% (推荐)', value: 50 },
  { label: '60%', value: 60 },
  { label: '75%', value: 75 }
];

const gradientDirectionOptions: SelectOption[] = [
  { label: '从上到下 (↓)', value: 'to bottom' },
  { label: '从下到上 (↑)', value: 'to top' },
  { label: '从左到右 (→)', value: 'to right' },
  { label: '从右到左 (←)', value: 'to left' },
  { label: '左上到右下 (↘)', value: 'to bottom right' },
  { label: '右上到左下 (↙)', value: 'to bottom left' },
  { label: '左下到右上 (↗)', value: 'to top right' },
  { label: '右下到左上 (↖)', value: 'to top left' }
];

const formatOptions: SelectOption[] = [
  { label: 'PNG (位图，通用)', value: 'png' },
  { label: 'SVG (矢量，无损)', value: 'svg' }
];

// 内置常用图标（在线图库）
const builtinIconCategories = [
  {
    name: '常用',
    icons: [
      'mdi:home',
      'mdi:account',
      'mdi:cog',
      'mdi:bell',
      'mdi:magnify',
      'mdi:heart',
      'mdi:star',
      'mdi:check',
      'mdi:close',
      'mdi:plus',
      'mdi:minus',
      'mdi:pencil',
      'mdi:trash-can',
      'mdi:folder',
      'mdi:file',
      'mdi:download',
      'mdi:upload',
      'mdi:share',
      'mdi:email',
      'mdi:phone'
    ]
  },
  {
    name: '办公',
    icons: [
      'mdi:calendar',
      'mdi:clock',
      'mdi:clipboard-list',
      'mdi:format-list-checks',
      'mdi:file-document',
      'mdi:file-excel',
      'mdi:file-pdf-box',
      'mdi:presentation',
      'mdi:chart-bar',
      'mdi:chart-line',
      'mdi:chart-pie',
      'mdi:note',
      'mdi:notebook',
      'mdi:book-open',
      'mdi:briefcase',
      'mdi:office-building',
      'mdi:printer',
      'mdi:paperclip',
      'mdi:inbox',
      'mdi:send'
    ]
  },
  {
    name: '社交',
    icons: [
      'mdi:wechat',
      'mdi:qqchat',
      'mdi:weibo',
      'mdi:facebook',
      'mdi:twitter',
      'mdi:instagram',
      'mdi:linkedin',
      'mdi:youtube',
      'mdi:github',
      'mdi:message-text',
      'mdi:message-badge',
      'mdi:comment',
      'mdi:chat',
      'mdi:forum',
      'mdi:thumb-up',
      'mdi:thumb-down',
      'mdi:share-variant',
      'mdi:account-group',
      'mdi:account-multiple',
      'mdi:at'
    ]
  },
  {
    name: '购物',
    icons: [
      'mdi:cart',
      'mdi:shopping',
      'mdi:store',
      'mdi:cash',
      'mdi:credit-card',
      'mdi:wallet',
      'mdi:ticket',
      'mdi:gift',
      'mdi:package',
      'mdi:truck-delivery',
      'mdi:tag',
      'mdi:sale',
      'mdi:percent',
      'mdi:coin',
      'mdi:currency-usd',
      'mdi:basket',
      'mdi:bag-personal',
      'mdi:receipt-text',
      'mdi:invoice-text',
      'mdi:bank'
    ]
  },
  {
    name: '方向',
    icons: [
      'mdi:arrow-up',
      'mdi:arrow-down',
      'mdi:arrow-left',
      'mdi:arrow-right',
      'mdi:arrow-top-right',
      'mdi:arrow-top-left',
      'mdi:arrow-bottom-right',
      'mdi:arrow-bottom-left',
      'mdi:chevron-up',
      'mdi:chevron-down',
      'mdi:chevron-left',
      'mdi:chevron-right',
      'mdi:refresh',
      'mdi:reload',
      'mdi:swap-horizontal',
      'mdi:swap-vertical',
      'mdi:arrow-expand',
      'mdi:arrow-collapse',
      'mdi:fullscreen',
      'mdi:minimize'
    ]
  },
  {
    name: '天气',
    icons: [
      'mdi:weather-sunny',
      'mdi:weather-cloudy',
      'mdi:weather-rainy',
      'mdi:weather-snowy',
      'mdi:weather-stormy',
      'mdi:weather-fog',
      'mdi:weather-night',
      'mdi:weather-partly-cloudy',
      'mdi:white-balance-sunny',
      'mdi:thermometer',
      'mdi:water-percent',
      'mdi:air-humidifier',
      'mdi:wind',
      'mdi:leaf',
      'mdi:flower',
      'mdi:fire',
      'mdi:lightning-bolt',
      'mdi:snowflake',
      'mdi:rainbow',
      'mdi:umbrella'
    ]
  }
];

// ==================== 状态 ====================

const form = reactive({
  // 图标整体大小
  size: 128,
  // 圆角：-1 表示 50%
  radius: 16,
  // 背景
  bgColor1: '#1890FF',
  bgColor2: '#69C0FF',
  useGradient: false,
  gradientDirection: 'to bottom right',
  // 中间图标类型: 'iconify' | 'upload'
  centerIconType: 'iconify' as 'iconify' | 'upload',
  // Iconify 图标名
  iconifyName: 'mdi:home',
  // 上传的图标 DataURL
  uploadedIconData: '' as string,
  // 中间图标颜色（仅 iconify 生效）
  centerIconColor: '#FFFFFF',
  // 中间图标占比 (%)
  centerIconSizePercent: 50,
  // 下载格式
  downloadFormat: 'png' as 'png' | 'svg'
});

// 预览区域引用
const previewRef = ref<HTMLElement | null>(null);
// 导出中的 loading
const exporting = ref(false);
// 在线图库弹窗
const iconPickerVisible = ref(false);
const iconPickerSearch = ref('');
const iconPickerCategory = ref(builtinIconCategories[0].name);

// ==================== 保存到图标库相关 ====================

const DEFAULT_SAVE_CATEGORIES: SelectOption[] = [
  { label: '应用图标', value: 'app' },
  { label: '菜单图标', value: 'menu' },
  { label: '工具图标', value: 'tool' },
  { label: '业务图标', value: 'business' },
  { label: '头像标识', value: 'avatar' },
  { label: '其他', value: 'other' }
];

const saving = ref(false);
const saveModalVisible = ref(false);
const saveCategories = ref<SelectOption[]>([...DEFAULT_SAVE_CATEGORIES]);
const saveForm = reactive({
  name: '',
  category: 'app'
});
// 图标库选择器显隐
const librarySelectorVisible = ref(false);
// 正在编辑的图标ID（有值时 saveIcon 走更新逻辑）
const editingIconId = ref<number | null>(null);
// 上次选择的图标信息（用于展示提示等）
const lastSelectedIcon = ref<{ icon: SysIcon; url: string } | null>(null);

// ==================== 计算属性 ====================

const computedRadius = () => {
  if (form.radius === -1) {
    return '50%';
  }
  return `${form.radius}px`;
};

const computedBackground = () => {
  if (!form.useGradient) {
    return form.bgColor1;
  }
  return `linear-gradient(${form.gradientDirection}, ${form.bgColor1}, ${form.bgColor2})`;
};

const computedCenterIconSizePx = () => {
  return Math.floor(form.size * (form.centerIconSizePercent / 100));
};

const filteredCategoryIcons = () => {
  const category = builtinIconCategories.find(c => c.name === iconPickerCategory.value);
  if (!category) return [];
  const keyword = iconPickerSearch.value.trim().toLowerCase();
  if (!keyword) return category.icons;
  return category.icons.filter(i => i.toLowerCase().includes(keyword));
};

// ==================== 方法 ====================

/**
 * 把图标配置直接绘制到 Canvas，生成高清 PNG 的 DataURL。
 *
 * 为什么不用 html-to-image：当预览区使用 @iconify/vue（动态注入 SVG shadow DOM）
 * 或外部图标资源时，toPng 会把 SVG 画成空白小方框且抓不到节点背景色，导致
 * 保存/下载的图片和页面预览完全不一致。这里直接按配置重新绘制，保证
 * 保存结果和预览 1:1 一致。
 *
 * @param cfg 图标配置（即当前 form 全量）
 * @param outSize 输出尺寸（像素），0 或 falsy 则取 cfg.size；默认保证高清。
 * @returns PNG DataURL
 */
async function renderIconToDataURL(
  cfg: typeof form,
  outSize: number = 0
): Promise<string> {
  const base = outSize > 0 ? outSize : Math.max(512, Number(cfg.size) || 128);
  const size = Math.max(1, Math.floor(base));
  const ratio = size / (Number(cfg.size) || 128);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('不支持 Canvas 上下文');

  // --- 1. 背景（纯色/渐变） ---
  ctx.save();
  // 圆角裁剪
  const radiusPx =
    cfg.radius === -1 ? size / 2 : Math.max(0, Number(cfg.radius) || 0) * ratio;
  if (radiusPx > 0) {
    roundRectPath(ctx, 0, 0, size, size, radiusPx);
    ctx.clip();
  }

  // 绘制背景填充
  if (cfg.useGradient) {
    const grad = createDirectionGradient(
      ctx,
      size,
      size,
      cfg.gradientDirection,
      cfg.bgColor1,
      cfg.bgColor2
    );
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = cfg.bgColor1 || '#1890FF';
  }
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // --- 2. 中间图标 ---
  const centerPx = Math.max(
    1,
    Math.floor(
      (Number(cfg.size) || 128) * ((cfg.centerIconSizePercent || 50) / 100) * ratio
    )
  );
  const cx = (size - centerPx) / 2;
  const cy = (size - centerPx) / 2;

  if (cfg.centerIconType === 'upload' && cfg.uploadedIconData) {
    // 用户上传的图片：作为图像绘制（含 alpha 透明）
    try {
      const img = await loadImage(cfg.uploadedIconData);
      ctx.drawImage(img, cx, cy, centerPx, centerPx);
    } catch (e) {
      console.warn('[renderIcon] 上传图加载失败，跳过中心图标', e);
    }
  } else if (cfg.centerIconType === 'iconify' && cfg.iconifyName) {
    // Iconify 在线 SVG：通过 IconifyAPI 拿到 SVG 字符串，然后转 Image 画到 Canvas
    try {
      const svgStr = await iconifyToSvgString(
        cfg.iconifyName,
        centerPx,
        cfg.centerIconColor
      );
      if (svgStr) {
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          svgStr
        )}`;
        const img = await loadImage(dataUrl);
        ctx.drawImage(img, cx, cy, centerPx, centerPx);
      }
    } catch (e) {
      console.warn('[renderIcon] Iconify 渲染失败，降级占位', e);
    }
  }

  return canvas.toDataURL('image/png');
}

/**
 * 在 Canvas 上构造「圆角矩形」路径（不填充不描边，便于后续 clip/stroke/fill）。
 */
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * 按 CSS 的方向（to bottom / to bottom right / to top right ...）创建线性渐变。
 */
function createDirectionGradient(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  direction: string,
  color1: string,
  color2: string
): CanvasGradient {
  let x0 = 0,
    y0 = 0,
    x1 = w,
    y1 = 0;
  const d = (direction || '').toLowerCase().replace(/\s+/g, '');
  switch (d) {
    case 'totop':
      x0 = w / 2; y0 = h; x1 = w / 2; y1 = 0;
      break;
    case 'tobottom':
      x0 = w / 2; y0 = 0; x1 = w / 2; y1 = h;
      break;
    case 'toleft':
      x0 = w; y0 = h / 2; x1 = 0; y1 = h / 2;
      break;
    case 'toright':
      x0 = 0; y0 = h / 2; x1 = w; y1 = h / 2;
      break;
    case 'totopleft':
      x0 = w; y0 = h; x1 = 0; y1 = 0;
      break;
    case 'totopright':
      x0 = 0; y0 = h; x1 = w; y1 = 0;
      break;
    case 'tobottomleft':
      x0 = w; y0 = 0; x1 = 0; y1 = h;
      break;
    case 'tobottomright':
    default:
      x0 = 0; y0 = 0; x1 = w; y1 = h;
      break;
  }
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, color1 || '#1890FF');
  g.addColorStop(1, color2 || '#69C0FF');
  return g;
}

/**
 * Promise 包装 Image.onload。
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = e => reject(e);
    img.src = src;
  });
}

/**
 * 通过 Iconify 官方 API 将图标名渲染成指定颜色/尺寸的 SVG 字符串。
 *
 * 说明：此前尝试过 @iconify/vue 的本地 icon.getIconData，由于项目按需加载，
 * 非内置图标大概率取不到，所以直接走 CDN fetch，能保证 mdi 系列等在线
 * 图标集都能真实拿到 SVG body，Canvas 画出来和预览一致。
 */
async function iconifyToSvgString(
  iconName: string,
  size: number,
  color: string
): Promise<string | null> {
  try {
    const [prefix, name] = iconName.split(':');
    if (!prefix || !name) return null;
    const url = `https://api.iconify.design/${prefix}/${name}.svg?color=${encodeURIComponent(
      color || 'currentColor'
    )}&height=${size}`;
    const resp = await fetch(url, { cache: 'force-cache' });
    if (!resp.ok) return null;
    const txt = await resp.text();
    return txt && txt.startsWith('<svg') ? txt : null;
  } catch (e) {
    console.warn('[iconifyToSvgString] 在线渲染失败', iconName, e);
    return null;
  }
}

/**
 * dataURL → File 对象。
 */
function dataUrlToFile(dataUrl: string, filename: string): File {
  const [meta, base64] = dataUrl.split(',');
  const mimeMatch = /^data:(.*?);base64$/.exec(meta);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

/**
 * 处理上传图标（自定义 request）
 */
function handleUpload(options: UploadCustomRequestOptions) {
  const { file, onFinish, onError } = options;
  const fileObj = file.file as File;
  if (!fileObj) {
    onError();
    return;
  }
  if (!fileObj.type.startsWith('image/')) {
    message.error('请上传图片文件');
    onError();
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    form.uploadedIconData = e.target?.result as string;
    form.centerIconType = 'upload';
    onFinish();
    message.success('图标上传成功');
  };
  reader.onerror = () => {
    onError();
    message.error('读取文件失败');
  };
  reader.readAsDataURL(fileObj);
}

/**
 * 选择内置图标
 */
function pickIconify(iconName: string) {
  form.iconifyName = iconName;
  form.centerIconType = 'iconify';
  iconPickerVisible.value = false;
  message.success('已选择图标');
}

/**
 * 生成导出文件名
 */
function buildExportFileName() {
  const ts = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `icon-${form.size}x${form.size}-${ts.getFullYear()}${pad(ts.getMonth() + 1)}${pad(ts.getDate())}-${pad(ts.getHours())}${pad(ts.getMinutes())}${pad(ts.getSeconds())}`;
}

/**
 * 下载 PNG（直接用 Canvas 绘制，保证和预览一致；不再依赖 html-to-image 截 DOM）
 */
async function exportPng(_node: HTMLElement) {
  const scale = Math.max(2, 512 / form.size); // 至少 2x，保证高清
  const outSize = Math.max(1, Math.floor(form.size * scale));
  const dataUrl = await renderIconToDataURL(form, outSize);
  saveAs(dataUrl, `${buildExportFileName()}.png`);
}

/**
 * 下载 SVG
 *
 * 不用 html-to-image 截 DOM（会漏掉背景和 Iconify 图标），而是直接生成
 * 矢量 SVG：圆角矩形背景 + 中心图标（iconify 或上传图），和预览完全一致。
 */
async function exportSvg() {
  // 与 PNG 一样至少 2x / 512px，保证高清可无损缩放
  const scale = Math.max(2, 512 / form.size);
  const size = Math.max(1, Math.floor(form.size * scale));

  // 圆角（-1 表示半圆/圆形），按目标 size 成比例缩放
  const radiusPx =
    form.radius === -1 ? size / 2 : Math.max(0, Number(form.radius) || 0) * scale;

  // 居中图标边长（按百分比），按目标 size 成比例缩放
  const centerPx = Math.max(
    1,
    Math.floor(size * ((form.centerIconSizePercent || 50) / 100))
  );
  const cx = (size - centerPx) / 2;
  const cy = (size - centerPx) / 2;

  // 背景 fill：纯色或按方向渐变
  let bgFill = `fill="${escapeXml(form.bgColor1 || '#1890FF')}"`;
  let gradDef = '';
  if (form.useGradient) {
    bgFill = `fill="url(#iconGrad)"`;
    gradDef = `<defs><linearGradient id="iconGrad" gradientUnits="userSpaceOnUse" ${gradientSvgAttrs(
      form.gradientDirection,
      size
    )}>
  <stop offset="0%" stop-color="${escapeXml(form.bgColor1 || '#1890FF')}"/>
  <stop offset="100%" stop-color="${escapeXml(form.bgColor2 || '#69C0FF')}"/>
</linearGradient></defs>`;
  }

  // 中心图标内容
  let iconContent = '';
  if (form.centerIconType === 'iconify' && form.iconifyName) {
    // 与 PNG 完全一致：通过 IconifyAPI 拿已着色的完整 SVG（颜色已应用到 path，
    // 自带 width/height/viewBox）。直接作为「嵌套 <svg>」定位到居中区域，
    // 复用浏览器自身的 viewBox + preserveAspectRatio=meet 缩放逻辑，
    // 与 PNG 用 <img> 渲染是同一套缩放，保证位置/大小/颜色 100% 还原。
    const svgStr = await iconifyToSvgString(
      form.iconifyName,
      centerPx,
      form.centerIconColor
    );
    if (svgStr) {
      // 在开标签注入 x/y，把图标定位到居中区域；width/height/viewBox 维持原样
      iconContent = svgStr.replace(/^<svg([^>]*)>/, (_m, attrs) => {
        return `<svg${attrs} x="${cx}" y="${cy}">`;
      });
    }
  } else if (
    form.centerIconType === 'upload' &&
    form.uploadedIconData
  ) {
    iconContent = `<image href="${escapeXml(
      form.uploadedIconData
    )}" x="${cx}" y="${cy}" width="${centerPx}" height="${centerPx}" preserveAspectRatio="xMidYMid meet"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${gradDef}
  <rect x="0" y="0" width="${size}" height="${size}" rx="${radiusPx}" ry="${radiusPx}" ${bgFill}/>
  ${iconContent}
</svg>`;

  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  saveAs(dataUrl, `${buildExportFileName()}.svg`);
}

/**
 * 按 CSS 方向生成 SVG linearGradient 的 x1/y1/x2/y2 属性（基于目标尺寸）。
 */
function gradientSvgAttrs(direction: string, size: number): string {
  const d = (direction || '').toLowerCase().replace(/\s+/g, '');
  // 使用 0~1 归一化坐标，SVG 自动按 viewBox 缩放，方向保持正确
  switch (d) {
    case 'totop':
      return 'x1="0" y1="1" x2="0" y2="0"';
    case 'tobottom':
      return 'x1="0" y1="0" x2="0" y2="1"';
    case 'toleft':
      return 'x1="1" y1="0" x2="0" y2="0"';
    case 'toright':
      return 'x1="0" y1="0" x2="1" y2="0"';
    case 'totopleft':
      return 'x1="1" y1="1" x2="0" y2="0"';
    case 'totopright':
      return 'x1="0" y1="1" x2="1" y2="0"';
    case 'tobottomleft':
      return 'x1="1" y1="0" x2="0" y2="1"';
    case 'tobottomright':
    default:
      return 'x1="0" y1="0" x2="1" y2="1"';
  }
}

/** 转义 XML 特殊字符，避免颜色/名称含特殊字符破坏 SVG */
function escapeXml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 执行导出
 */
async function handleExport() {
  if (!previewRef.value) {
    message.error('预览节点未就绪');
    return;
  }
  exporting.value = true;
  try {
    if (form.downloadFormat === 'png') {
      await exportPng(previewRef.value);
    } else {
      await exportSvg();
    }
    message.success('导出成功');
  } catch (e) {
    console.error(e);
    message.error('导出失败，请重试');
  } finally {
    exporting.value = false;
  }
}

/**
 * 重置为默认设置
 */
function handleReset() {
  dialog.warning({
    title: '确认重置',
    content: '会将所有设置恢复为默认值，是否继续？',
    positiveText: '重置',
    negativeText: '取消',
    onPositiveClick: () => {
      form.size = 128;
      form.radius = 16;
      form.bgColor1 = '#1890FF';
      form.bgColor2 = '#69C0FF';
      form.useGradient = false;
      form.gradientDirection = 'to bottom right';
      form.centerIconType = 'iconify';
      form.iconifyName = 'mdi:home';
      form.uploadedIconData = '';
      form.centerIconColor = '#FFFFFF';
      form.centerIconSizePercent = 50;
      form.downloadFormat = 'png';
      editingIconId.value = null;
      lastSelectedIcon.value = null;
      message.success('已重置');
    }
  });
}

// ==================== 保存到图标库 ====================

async function loadSaveCategories() {
  try {
    const res = await fetchIconCategories();
    if (res && Array.isArray(res) && res.length > 0) {
      const valid = (res as SelectOption[]).filter(
        r => !!r && typeof r.value === 'string' && r.value.length > 0
      );
      if (valid.length > 0) {
        saveCategories.value = valid;
        if (!valid.some(v => v.value === saveForm.category)) {
          saveForm.category = String(valid[0].value);
        }
        return;
      }
    }
  } catch (e) {
    console.warn('[IconGenerator] 加载分类失败，使用默认', e);
  }
  saveCategories.value = [...DEFAULT_SAVE_CATEGORIES];
}

/**
 * 把当前 form 配置序列化为用于存入 remark 的 JSON 字符串
 * （避免 uploadedIconData 太大导致截断，可做裁剪）
 */
function getGeneratorRemark(): string {
  // uploadedIconData 可能非常大（base64），超过数据库字段限制，这里设置一个阈值：
  // 超过 120KB 时不保存上传的 data（上传的原图一般另有 fileHref 在 icon.url）
  const MAX_DATA_LEN = 120 * 1024;
  const cfg: IconGeneratorFormConfig = {
    size: form.size,
    radius: form.radius,
    bgColor1: form.bgColor1,
    bgColor2: form.bgColor2,
    useGradient: form.useGradient,
    gradientDirection: form.gradientDirection,
    centerIconType: form.centerIconType,
    iconifyName: form.iconifyName,
    uploadedIconData:
      form.uploadedIconData.length < MAX_DATA_LEN ? form.uploadedIconData : '',
    centerIconColor: form.centerIconColor,
    centerIconSizePercent: form.centerIconSizePercent
  };
  return JSON.stringify(cfg);
}

/**
 * 打开「保存到图标库」弹窗
 */
async function openSaveModal() {
  if (!previewRef.value) {
    message.error('预览未就绪，无法保存');
    return;
  }
  // 如果是编辑模式，预填原来的名称+分类
  if (editingIconId.value != null && lastSelectedIcon.value) {
    saveForm.name = lastSelectedIcon.value.icon.name || '';
    if (lastSelectedIcon.value.icon.category) {
      saveForm.category = lastSelectedIcon.value.icon.category;
    }
  } else if (!saveForm.name) {
    saveForm.name = `图标_${form.size}x${form.size}`;
  }
  await loadSaveCategories();
  saveModalVisible.value = true;
}

/**
 * 确认保存
 */
async function handleSaveConfirm() {
  if (!saveForm.name.trim()) {
    message.error('请填写图标名称');
    return;
  }
  if (!saveForm.category) {
    message.error('请选择分类');
    return;
  }

  saving.value = true;
  try {
    // 1. 直接用 Canvas 按配置生成高清 PNG（不再截 DOM，避免 Iconify SVG 画成空框）
    const scale = Math.max(2, 512 / form.size);
    const outSize = Math.max(1, Math.floor(form.size * scale));
    const dataUrl = await renderIconToDataURL(form, outSize);

    // 2. 转成 File，上传到统一附件（模块用 app：应用图标/截图）
    const fileName =
      `${saveForm.name.trim().replace(/[\\/:*?"<>|\s]+/g, '_')}` +
      `_${form.size}x${form.size}_${Date.now()}.png`;
    const pngFile = dataUrlToFile(dataUrl, fileName);
    const uploaded = await uploadFile(pngFile, 'app');
    // normalize 结果
    const fileInfo: any = Array.isArray(uploaded)
      ? uploaded[0]
      : (uploaded as any)?.data
        ? Array.isArray((uploaded as any).data)
          ? (uploaded as any).data[0]
          : (uploaded as any).data
        : uploaded;
    const fileHref = fileInfo?.fileHref;
    if (!fileHref) {
      throw new Error('上传接口未返回文件路径');
    }

    // 3. 保存图标记录
    const payload: SysIcon = {
      name: saveForm.name.trim(),
      category: saveForm.category,
      type: 'user',
      operation: 'user',
      image: fileHref,
      size: form.size,
      color: form.bgColor1,
      remark: getGeneratorRemark()
    };
    if (editingIconId.value != null) {
      payload.id = editingIconId.value;
    }
    await saveIcon(payload);

    message.success(editingIconId.value != null ? '已更新到图标库' : '已保存到图标库');
    saveModalVisible.value = false;
  } catch (e: any) {
    console.error('[IconGenerator] 保存到图标库失败', e);
    message.error(e?.message || '保存失败，请重试');
  } finally {
    saving.value = false;
  }
}

// ==================== 图标库选择器事件处理 ====================

/**
 * 把配置加载到表单
 */
function loadConfigIntoForm(cfg: IconGeneratorFormConfig) {
  form.size = cfg.size;
  form.radius = cfg.radius;
  form.bgColor1 = cfg.bgColor1;
  form.bgColor2 = cfg.bgColor2;
  form.useGradient = cfg.useGradient;
  form.gradientDirection = cfg.gradientDirection;
  form.centerIconType = cfg.centerIconType;
  form.iconifyName = cfg.iconifyName;
  form.uploadedIconData = cfg.uploadedIconData;
  form.centerIconColor = cfg.centerIconColor;
  form.centerIconSizePercent = cfg.centerIconSizePercent;
}

function handleLibrarySelect(icon: SysIcon, imageUrl: string) {
  lastSelectedIcon.value = { icon, url: imageUrl };
  message.success(`已选择：${icon.name || '未命名'}（URL 已可直接使用）`);
}

function handleLibraryEdit(icon: SysIcon, cfg: IconGeneratorFormConfig | null) {
  if (icon.id != null) {
    editingIconId.value = Number(icon.id);
  }
  lastSelectedIcon.value = { icon, url: getIconUrl(icon.image) };
  if (cfg) {
    loadConfigIntoForm(cfg);
    message.success('已加载图标参数，修改后点击「保存到图标库」即可更新');
  } else {
    // remark 中没有配置时，把分类/名称等基础信息回填，其他保持默认
    if (icon.category) saveForm.category = icon.category;
    if (icon.name) saveForm.name = icon.name;
    if (typeof icon.size === 'number') form.size = icon.size;
    if (icon.color) form.bgColor1 = icon.color;
    editingIconId.value = icon.id ?? null;
    message.info('该图标未携带生成参数，基础信息已回填，其他参数保持当前默认');
  }
}

function handleLibraryCreate() {
  // 清空编辑态，回到「新建」模式
  editingIconId.value = null;
  lastSelectedIcon.value = null;
  message.info('可调整参数后点击「保存到图标库」创建新图标');
}
</script>

<template>
  <div class="icon-generator p-4">
    <NCard title="图标生成器" :bordered="false">
      <template #header-extra>
        <div class="flex flex-col items-end gap-2">
          <div v-if="lastSelectedIcon" class="last-selected-tip">
            <NTooltip trigger="hover" :show-arrow="true">
              <template #trigger>
                <span>
                  上次选择：<b>{{ lastSelectedIcon.icon.name || '未命名' }}</b>
                </span>
              </template>
              <div>URL：<code>{{ lastSelectedIcon.url }}</code></div>
            </NTooltip>
            <span
              v-if="editingIconId != null"
              class="badge-edit"
            >编辑模式 #{{ editingIconId }}</span>
          </div>
          <NSpace>
            <NButton type="default" @click="librarySelectorVisible = true">
              <template #icon>
                <NIcon aria-hidden="true"><AppsOutline /></NIcon>
              </template>
              图标库
            </NButton>
            <NButton type="info" @click="openSaveModal">
              <template #icon>
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </template>
              {{ editingIconId != null ? '更新到图标库' : '保存到图标库' }}
            </NButton>
            <NButton type="default" @click="handleReset">重置</NButton>
            <NButton type="primary" :loading="exporting" @click="handleExport">
              <template #icon>
                <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
              </template>
              下载 {{ form.downloadFormat.toUpperCase() }}
            </NButton>
          </NSpace>
        </div>
      </template>

      <NGrid :cols="12" :x-gap="24" :y-gap="16">
        <!-- 左侧：预览区 -->
        <NGi :span="5">
          <NCard class="preview-card">
            <template #header>
              <div class="flex items-center gap-2">
                <NIcon size="18" aria-hidden="true"><LayersOutline /></NIcon>
                <span>实时预览</span>
              </div>
            </template>

            <div class="preview-stage">
              <div
                ref="previewRef"
                class="preview-box"
                :style="{
                  width: form.size + 'px',
                  height: form.size + 'px',
                  borderRadius: computedRadius(),
                  background: computedBackground()
                }"
              >
                <div
                  class="preview-center"
                  :style="{
                    width: computedCenterIconSizePx() + 'px',
                    height: computedCenterIconSizePx() + 'px'
                  }"
                >
                  <template v-if="form.centerIconType === 'iconify'">
                    <Icon
                      :icon="form.iconifyName"
                      :width="computedCenterIconSizePx()"
                      :height="computedCenterIconSizePx()"
                      :color="form.centerIconColor" aria-hidden="true"
                    />
                  </template>
                  <template v-else-if="form.uploadedIconData">
                    <img
                      :src="form.uploadedIconData"
                      alt="icon"
                      :style="{
                        width: computedCenterIconSizePx() + 'px',
                        height: computedCenterIconSizePx() + 'px',
                        objectFit: 'contain'
                      }"
                    />
                  </template>
                  <template v-else>
                    <div class="empty-icon">
                      <NIcon size="24" color="rgba(255,255,255,0.6)" aria-hidden="true">
                        <ImageOutline />
                      </NIcon>
                    </div>
                  </template>
                </div>
              </div>

              <div class="preview-info mt-4">
                <NSpace vertical size="small">
                  <div class="text-xs text-gray-500">
                    实际尺寸：{{ form.size }} × {{ form.size }} px
                  </div>
                  <div class="text-xs text-gray-500">
                    中间图标：{{ computedCenterIconSizePx() }} × {{ computedCenterIconSizePx() }} px
                  </div>
                  <div class="text-xs text-gray-500">
                    背景：{{ form.useGradient ? '渐变' : '纯色' }}
                  </div>
                </NSpace>
              </div>
            </div>

            <NDivider class="my-4" />

            <!-- 多尺寸预览 -->
            <div class="multi-size">
              <div class="text-sm text-gray-600 mb-3 font-medium">多尺寸预览</div>
              <NSpace align="end" :size="20">
                <div v-for="sz in [24, 32, 48, 64]" :key="sz" class="flex flex-col items-center gap-1">
                  <div
                    class="mini-icon"
                    :style="{
                      width: sz + 'px',
                      height: sz + 'px',
                      borderRadius: form.radius === -1 ? '50%' : `${Math.max(0, (form.radius / form.size) * sz)}px`,
                      background: computedBackground()
                    }"
                  >
                    <div
                      :style="{
                        width: Math.floor(sz * (form.centerIconSizePercent / 100)) + 'px',
                        height: Math.floor(sz * (form.centerIconSizePercent / 100)) + 'px'
                      }"
                    >
                      <template v-if="form.centerIconType === 'iconify'">
                        <Icon
                          :icon="form.iconifyName"
                          :width="Math.floor(sz * (form.centerIconSizePercent / 100))"
                          :height="Math.floor(sz * (form.centerIconSizePercent / 100))"
                          :color="form.centerIconColor" aria-hidden="true"
                        />
                      </template>
                      <template v-else-if="form.uploadedIconData">
                        <img :src="form.uploadedIconData"
                          :style="{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain'
                          }" alt="" />
                      </template>
                    </div>
                  </div>
                  <span class="text-[11px] text-gray-400">{{ sz }}</span>
                </div>
              </NSpace>
            </div>
          </NCard>
        </NGi>

        <!-- 右侧：设置面板 -->
        <NGi :span="7">
          <NCard class="settings-card">
            <template #header>
              <div class="flex items-center gap-2">
                <NIcon size="18" aria-hidden="true"><SparklesOutline /></NIcon>
                <span>设置</span>
              </div>
            </template>

            <NForm label-placement="left" label-width="110px" size="medium">
              <!-- 整体大小 -->
              <NFormItem label="图标大小">
                <NSelect
                  v-model:value="form.size"
                  :options="sizeOptions"
                  style="width: 100%"
                />
              </NFormItem>

              <!-- 圆角度 -->
              <NFormItem label="圆角度">
                <NSelect
                  v-model:value="form.radius"
                  :options="radiusOptions"
                  style="width: 100%"
                />
              </NFormItem>

              <NDivider>
                <div class="flex items-center gap-2 text-sm">
                  <NIcon size="16" aria-hidden="true"><ColorPaletteOutline /></NIcon>
                  <span>背景设置</span>
                </div>
              </NDivider>

              <!-- 是否渐变 -->
              <NFormItem label="启用渐变">
                <NSwitch v-model:value="form.useGradient" />
              </NFormItem>

              <!-- 主色 -->
              <NFormItem :label="form.useGradient ? '起始颜色' : '背景颜色'">
                <div class="flex items-center gap-3 w-full">
                  <NColorPicker v-model:value="form.bgColor1" :modes="['hex']" show-alpha />
                  <NInput v-model:value="form.bgColor1" style="flex: 1" />
                </div>
              </NFormItem>

              <!-- 次色 + 方向 -->
              <template v-if="form.useGradient">
                <NFormItem label="结束颜色">
                  <div class="flex items-center gap-3 w-full">
                    <NColorPicker v-model:value="form.bgColor2" :modes="['hex']" show-alpha />
                    <NInput v-model:value="form.bgColor2" style="flex: 1" />
                  </div>
                </NFormItem>
                <NFormItem label="渐变方向">
                  <NSelect
                    v-model:value="form.gradientDirection"
                    :options="gradientDirectionOptions"
                    style="width: 100%"
                  />
                </NFormItem>
              </template>

              <NDivider>
                <div class="flex items-center gap-2 text-sm">
                  <NIcon size="16" aria-hidden="true"><ImageOutline /></NIcon>
                  <span>中间图标</span>
                </div>
              </NDivider>

              <!-- 图标来源 -->
              <NFormItem label="图标来源">
                <NRadioGroup v-model:value="form.centerIconType">
                  <NSpace>
                    <NRadio value="iconify">在线图标</NRadio>
                    <NRadio value="upload">上传图片</NRadio>
                  </NSpace>
                </NRadioGroup>
              </NFormItem>

              <!-- 在线图标 -->
              <template v-if="form.centerIconType === 'iconify'">
                <NFormItem label="选择图标">
                  <div class="flex items-center gap-2 w-full">
                    <div
                      class="icon-preview-box flex items-center justify-center"
                      :style="{
                        width: '44px',
                        height: '44px',
                        borderRadius: '8px',
                        background: computedBackground()
                      }"
                    >
                      <Icon
                        :icon="form.iconifyName"
                        width="26"
                        height="26"
                        :color="form.centerIconColor" aria-hidden="true"
                      />
                    </div>
                    <NInput v-model:value="form.iconifyName" style="flex: 1" placeholder="如 mdi:home" />
                    <NButton type="default" @click="iconPickerVisible = true">
                      <template #icon>
                        <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                      </template>
                      图库
                    </NButton>
                  </div>
                </NFormItem>

                <NFormItem label="图标颜色">
                  <div class="flex items-center gap-3 w-full">
                    <NColorPicker v-model:value="form.centerIconColor" :modes="['hex']" show-alpha />
                    <NInput v-model:value="form.centerIconColor" style="flex: 1" />
                  </div>
                </NFormItem>
              </template>

              <!-- 上传图片 -->
              <template v-else>
                <NFormItem label="上传图标">
                  <div class="flex items-start gap-4">
                    <NUpload
                      :show-file-list="false"
                      accept="image/*"
                      :custom-request="handleUpload"
                      :max="1"
                    >
                      <NButton type="default">
                        <template #icon>
                          <NIcon aria-hidden="true"><AddOutline /></NIcon>
                        </template>
                        选择图片
                      </NButton>
                    </NUpload>
                    <div
                      v-if="form.uploadedIconData"
                      class="uploaded-preview flex items-center justify-center border border-dashed rounded-lg"
                      :style="{
                        width: '80px',
                        height: '80px'
                      }"
                    >
                      <img :src="form.uploadedIconData"
                        :style="{
                          maxWidth: '100%',
                          maxHeight: '100%',
                          objectFit: 'contain'
                        }" alt="" />
                    </div>
                  </div>
                </NFormItem>
              </template>

              <!-- 图标大小 -->
              <NFormItem label="图标占比">
                <NSelect
                  v-model:value="form.centerIconSizePercent"
                  :options="iconSizeOptions"
                  style="width: 100%"
                />
              </NFormItem>

              <NDivider>
                <div class="flex items-center gap-2 text-sm">
                  <NIcon size="16" aria-hidden="true"><CloudDownloadOutline /></NIcon>
                  <span>导出设置</span>
                </div>
              </NDivider>

              <NFormItem label="下载格式">
                <NSelect
                  v-model:value="form.downloadFormat"
                  :options="formatOptions"
                  style="width: 100%"
                />
              </NFormItem>
            </NForm>
          </NCard>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 在线图标选择弹窗 -->
    <NModal
      v-model:show="iconPickerVisible"
      preset="card"
      title="在线图标库"
      style="width: 760px; max-width: 92vw"
    >
      <NSpace vertical style="width: 100%">
        <!-- 搜索 + 分类 -->
        <NSpace style="width: 100%">
          <NInput
            v-model:value="iconPickerSearch"
            clearable
            placeholder="搜索图标名，如 home、heart..."
            style="flex: 1"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </template>
          </NInput>
          <NSelect
            v-model:value="iconPickerCategory"
            :options="builtinIconCategories.map(c => ({ label: c.name, value: c.name }))"
            style="width: 140px"
          />
        </NSpace>

        <!-- 图标网格 -->
        <div class="icon-grid">
          <div
            v-for="iconName in filteredCategoryIcons()"
            :key="iconName"
            class="icon-cell"
            :class="{ active: iconName === form.iconifyName }"
            @click="pickIconify(iconName)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <Icon :icon="iconName" width="28" height="28" aria-hidden="true" />
            <div class="icon-name">{{ iconName.split(':').pop() }}</div>
          </div>
          <NEmpty v-if="filteredCategoryIcons().length === 0" description="没有匹配的图标" />
        </div>
      </NSpace>
    </NModal>

    <!-- 保存到图标库弹窗 -->
    <NModal
      v-model:show="saveModalVisible"
      preset="card"
      :title="editingIconId != null ? '更新到图标库' : '保存到图标库'"
      style="width: 480px; max-width: 92vw"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="90px" size="medium">
        <NFormItem label="图标名称" required>
          <NInput
            v-model:value="saveForm.name"
            maxlength="60"
            show-count
            placeholder="建议填写可读名称，如「首页入口-蓝色」"
          />
        </NFormItem>
        <NFormItem label="图标分类" required>
          <NSelect
            v-model:value="saveForm.category"
            :options="saveCategories"
            style="width: 100%"
          />
        </NFormItem>
        <NFormItem label="预览">
          <div class="flex items-center gap-4">
            <div
              class="mini-icon-save"
              :style="{
                width: '64px',
                height: '64px',
                borderRadius: computedRadius(),
                background: computedBackground()
              }"
            >
              <div
                :style="{
                  width: Math.floor(64 * (form.centerIconSizePercent / 100)) + 'px',
                  height: Math.floor(64 * (form.centerIconSizePercent / 100)) + 'px'
                }"
                class="flex items-center justify-center"
              >
                <template v-if="form.centerIconType === 'iconify'">
                  <Icon
                    :icon="form.iconifyName"
                    :width="Math.floor(64 * (form.centerIconSizePercent / 100))"
                    :height="Math.floor(64 * (form.centerIconSizePercent / 100))"
                    :color="form.centerIconColor" aria-hidden="true"
                  />
                </template>
                <template v-else-if="form.uploadedIconData">
                  <img :src="form.uploadedIconData"
                    style="width: 100%; height: 100%; object-fit: contain" alt="" />
                </template>
              </div>
            </div>
            <div class="text-xs text-gray-500">
              尺寸：{{ form.size }} × {{ form.size }} px<br />
              类型：{{ form.downloadFormat.toUpperCase() }}
            </div>
          </div>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="saveModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="saving"
            @click="handleSaveConfirm"
          >
            {{ editingIconId != null ? '更新' : '保存' }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 图标库选择器 -->
    <IconLibrarySelector
      v-model:show="librarySelectorVisible"
      title="图标库"
      @select="handleLibrarySelect"
      @edit="handleLibraryEdit"
      @create="handleLibraryCreate"
    />
  </div>
</template>

<style scoped>
.icon-generator {
  /* BlankLayout 外层 overflow-hidden 无滚动容器：自身固定高度并开启内部纵向滚动，
     否则内容超过一屏时会被裁剪无法下拉 */
  height: 100%;
  overflow-y: auto;
  background: var(--n-color-embedded);
}

.flex {
  display: flex;
}
.items-center {
  align-items: center;
}
.items-end {
  align-items: flex-end;
}
.justify-center {
  justify-content: center;
}
.gap-1 {
  gap: 4px;
}
.gap-2 {
  gap: 8px;
}
.gap-3 {
  gap: 12px;
}
.gap-4 {
  gap: 16px;
}
.flex-col {
  flex-direction: column;
}
.text-xs {
  font-size: 12px;
}
.text-sm {
  font-size: 14px;
}
.text-\[11px\] {
  font-size: 11px;
}
.text-gray-400 {
  color: #999;
}
.text-gray-500 {
  color: #888;
}
.text-gray-600 {
  color: #555;
}
.font-medium {
  font-weight: 500;
}
.mt-4 {
  margin-top: 16px;
}
.mb-3 {
  margin-bottom: 12px;
}
.my-4 {
  margin-top: 16px;
  margin-bottom: 16px;
}
.w-full {
  width: 100%;
}

/* 预览卡片 */
.preview-card .preview-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  background:
    linear-gradient(45deg, #f3f3f3 25%, transparent 25%),
    linear-gradient(-45deg, #f3f3f3 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #f3f3f3 75%),
    linear-gradient(-45deg, transparent 75%, #f3f3f3 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
  border-radius: 12px;
}

.preview-box {
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.preview-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-icon {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.multi-size .mini-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* 设置面板 */
.settings-card :deep(.n-form-item-label) {
  padding-right: 8px;
}

.icon-preview-box {
  flex-shrink: 0;
  border: 1px solid #eee;
}

.uploaded-preview {
  background: var(--hover-bg-color);
  border-color: #e5e7eb;
}

/* 在线图标库 */
.icon-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 8px;
  max-height: 420px;
  overflow-y: auto;
  padding: 4px;
}

.icon-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px 4px;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.15s ease, opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  user-select: none;
}

.icon-cell:hover {
  background: var(--n-color-hover);
  border-color: var(--n-border-color);
}

.icon-cell.active {
  background: var(--n-primary-color-suppl);
  border-color: var(--n-primary-color);
}

.icon-name {
  font-size: 11px;
  color: #666;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ========== 新增：顶部状态 & 保存弹窗 ========== */

.last-selected-tip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--n-info-color-suppl);
  color: var(--n-info-color);
  font-size: 12px;
  max-width: 560px;
}

.last-selected-tip b {
  color: var(--n-text-color);
  font-weight: 500;
}

.last-selected-tip code {
  background: rgba(0, 0, 0, 0.06);
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  color: #555;
  word-break: break-all;
}

.badge-edit {
  display: inline-block;
  padding: 0 8px;
  border-radius: 10px;
  background: var(--n-warning-color-suppl);
  color: var(--n-warning-color);
  font-size: 11px;
  line-height: 18px;
}

.mini-icon-save {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #eee;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
</style>
