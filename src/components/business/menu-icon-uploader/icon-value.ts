/**
 * 20261105-chenweihua-图标值单字段编解码
 *
 * 菜单（sys_menu）与应用分类（sys_app_classify）都只有「一个 varchar 列」要装下三种来源的图标，
 * 因此统一编码成单个字符串，规则与 SmartIcon.vue 的解析完全对应：
 *   本地上传 → 直接存图片路径（如 /upload/2026/11/05/a.png），与历史数据完全兼容
 *   图标库   → library://<图片路径>
 *   在线图标 → iconify://<图标名>#<颜色>（颜色缺省时形如 iconify://mdi:home）
 *
 * MenuIconUploader 只认 MenuIconConfig 对象，接口/库只认字符串，本模块负责两者互转，
 * 供「编辑表单回填」与「保存前序列化」共用，避免菜单与分类各写一份导致编码规则漂移。
 */
import type { MenuIconConfig } from './MenuIconUploader.vue';

/**
 * 字符串（库/接口值）→ MenuIconConfig（MenuIconUploader 的 v-model 值）
 *
 * 普通图片路径原样返回字符串即可：MenuIconUploader 内部把纯字符串识别为 type='upload'。
 */
export function parseIconValue(val: string | undefined | null): MenuIconConfig | string {
  if (!val) return '';
  if (val.startsWith('iconify://')) {
    const rest = val.slice('iconify://'.length);
    // 20261028-陈伟华-自定义颜色丢失修复：序列化格式为 name + '#' + color，
    // 而 color 自身以 '#' 开头（如 #FF0000），落库实为 `mdi:home##FF0000`。
    // 原实现 rest.split('#') 取第二段得到空串 → 颜色永远回落到默认 #333333。
    // 只按第一个 '#' 切分：前段是图标名（iconify 名只含 ':' 和 '-'，不含 '#'），
    // 其余整体当颜色并补齐前导 '#'，同时兼容历史"颜色不带 #"的单井号写法。
    const sep = rest.indexOf('#');
    const name = sep === -1 ? rest : rest.slice(0, sep);
    const rawColor = sep === -1 ? '' : rest.slice(sep + 1);
    let color = '#333333';
    // 只对"纯十六进制且不带前导 #"的历史写法补 '#'；
    // `#RRGGBB`、`#RRGGBBAA`、以及 NColorPicker 开了 alpha 后产出的 `rgba(...)` 一律原样保留，
    // 否则会被拼成 `#rgba(...)` 这种非法颜色，图标直接不显示。
    if (rawColor) color = /^[0-9a-f]{3,8}$/i.test(rawColor) ? `#${rawColor}` : rawColor;
    return { type: 'iconify', iconifyName: name, color };
  }
  if (val.startsWith('library://')) {
    const url = val.slice('library://'.length);
    return { type: 'library', url };
  }
  // 普通路径 → 原样返回，MenuIconUploader 内部自动识别为 upload
  return val;
}

/**
 * MenuIconConfig（MenuIconUploader 的 v-model 值）→ 字符串（库/接口值）
 *
 * 未选图标（upload 且无 url / iconify 且无名）统一收敛成空串，
 * 空串即「未配置图标」的唯一表示，渲染方据此决定要不要留图标位。
 */
export function iconConfigToString(config: MenuIconConfig | string | undefined | null): string {
  if (!config) return '';
  if (typeof config === 'string') return config;
  switch (config.type) {
    case 'upload':
      return config.url || '';
    case 'library':
      return config.url ? `library://${config.url}` : '';
    case 'iconify':
      return config.iconifyName ? `iconify://${config.iconifyName}#${config.color || ''}` : '';
    default:
      return '';
  }
}
