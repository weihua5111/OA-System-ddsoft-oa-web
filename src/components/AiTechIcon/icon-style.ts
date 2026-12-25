/**
 * 20261226-chenweihua：AI 科技图标风格状态。
 * 悬浮按钮与智能体头像共用同一套风格编号，切换后通过 localStorage 记忆，
 * 方便逐套对比视觉效果；确认最终风格后可删除本文件与对应排序逻辑。
 */
import { ref } from 'vue';

export type AiTechIconStyleId = 1 | 2 | 3 | 4;

export interface AiTechIconStyleOption {
  id: AiTechIconStyleId;
  label: string;
}

/** 4 套预览风格：霓虹机甲、极光漩涡、霓虹 AI 字母、未来终端光标 */
export const AI_TECH_ICON_STYLES: AiTechIconStyleOption[] = [
  { id: 1, label: '霓虹机甲' },
  { id: 2, label: '极光漩涡' },
  { id: 3, label: '霓虹 AI' },
  { id: 4, label: '终端光标' }
];

const STORAGE_KEY = 'ai-tech-icon-style';
const DEFAULT_STYLE: AiTechIconStyleId = 1;

/** 读取本地记忆的风格编号，非法值回退到默认风格 */
function readStoredStyle(): AiTechIconStyleId {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (saved === 1 || saved === 2 || saved === 3 || saved === 4) return saved;
  } catch {
    // 隐私模式或存储不可用时直接使用默认风格
  }
  return DEFAULT_STYLE;
}

export const aiTechIconStyle = ref<AiTechIconStyleId>(readStoredStyle());

/** 切换风格并写入本地存储 */
export function setAiTechIconStyle(id: AiTechIconStyleId): void {
  aiTechIconStyle.value = id;
  try {
    localStorage.setItem(STORAGE_KEY, String(id));
  } catch {
    // 忽略存储异常，仅影响刷新后记忆
  }
}
