/**
 * 文件图标 key 的集中契约。
 *
 * FileIcons.vue 的 type prop 使用字面量联合类型，而各处调用方持有的是
 * 泛化的 fileType 字符串。若各视图各自实现归一逻辑再返回 string，
 * vue-tsc 会报「string 不能赋给字面量联合」——因此把类型与归一函数抽到
 * 独立 ts 文件（<script setup> 无法 export 类型），供 FileIcons 与各视图共用。
 */

// 图标 key 的合法取值，与 FileIcons.vue 内部的分支一一对应
export type FileIconType =
  | 'folder'
  | 'folder-open'
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'word'
  | 'excel'
  | 'ppt'
  | 'text'
  | 'zip'
  | 'file';

const KNOWN: FileIconType[] = [
  'folder',
  'folder-open',
  'image',
  'video',
  'audio',
  'pdf',
  'word',
  'excel',
  'ppt',
  'text',
  'zip',
  'file'
];

// 将任意文件类型归一为合法图标 key：目录(dir)映射到 folder，
// 未知类型一律兜底 file，保证渲染不会落到 FileIcons 的未定义分支。
export function normalizeFileIcon(rawType: string): FileIconType {
  const t = (rawType || '').toLowerCase();
  if (t === 'dir') return 'folder';
  return (KNOWN.includes(t as FileIconType) ? (t as FileIconType) : 'file');
}
