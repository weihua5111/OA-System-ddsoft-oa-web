/**
 * 文件域快捷任务与命令面板项（20261228-chenweihua）。
 * 快捷 prompt 全部映射已登记能力；不可自动执行的高风险动作明确引导传统视图。
 */
import { FILEMANAGER_CLASSIC_LINKS, FILEMANAGER_ROUTES } from '../semantic/objects';

export interface CommandItem {
  id: string;
  label: string;
  hint: string;
  kind: 'PROMPT' | 'ROUTE';
  prompt?: string;
  route?: string;
}

export const FILEMANAGER_QUICK_TASKS: CommandItem[] = [
  { id: 'q-list', label: '查询我的文件', hint: 'L0 只读 · 可见文件列表与数量', kind: 'PROMPT', prompt: '查询我的文件' },
  { id: 'q-search', label: '搜索合同文件', hint: 'L0 只读 · 关键词语义检索', kind: 'PROMPT', prompt: '搜索关键词=合同' },
  { id: 'q-detail', label: '查看文件详情', hint: 'L0 只读 · 示例文件 ID 可替换', kind: 'PROMPT', prompt: '查看文件详情 id=1' },
  { id: 'q-folder', label: '新建文件夹', hint: 'L1 · 前端二次确认后经网关执行', kind: 'PROMPT', prompt: '新建文件夹 项目资料' },
  { id: 'q-rename', label: '重命名文件', hint: 'L2 · 网关确认单批准后才写入', kind: 'PROMPT', prompt: '重命名文件 id=1 新名称=年度合同.xlsx' },
  { id: 'q-move', label: '移动文件到根目录', hint: 'L2 · 网关确认单批准后才写入', kind: 'PROMPT', prompt: '移动文件 id=1 到根目录' },
  { id: 'q-delete', label: '删除文件（人工办理）', hint: 'L4 · 不自动执行，引导传统视图', kind: 'PROMPT', prompt: '删除文件 id=1' }
];

export function buildFilemanagerCommandItems(): CommandItem[] {
  const routes: CommandItem[] = FILEMANAGER_CLASSIC_LINKS.map(link => ({
    id: `route-${link.key}`,
    label: link.label,
    hint: link.hint,
    kind: 'ROUTE',
    route: link.route
  }));
  return [...FILEMANAGER_QUICK_TASKS, ...routes];
}

export const FILEMANAGER_FALLBACK_ROUTE: string = FILEMANAGER_ROUTES.traditional;
