/**
 * 富文本消毒已上移到公共工具 `@/utils/sanitizeHtml`，供所有 v-html 汇点共用。
 * 这里保留转发，避免大量既有引用一次性改动；
 * 待各调用点逐步改为直接引用公共路径后，本文件即可删除。
 */

export { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
