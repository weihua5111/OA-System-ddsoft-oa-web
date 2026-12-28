/**
 * 20261227-chenweihua：底稿能力 —— audit.workpaper.list（draft 见 draft/workpaper.ts）。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { emptyResult, makeRef, makeResult, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';

export const workpaperCapabilities: AuditCapability[] = [
  {
    id: 'audit.workpaper.list',
    title: '审计底稿清单',
    description: '按项目/复核状态返回审计工作底稿台账。',
    kind: 'READ',
    domain: 'workpaper',
    requiresApproval: false,
    inputSchema: objectSchema({ projectId: { type: 'string' }, status: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listWorkpapers({ projectId: str(a.projectId), status: str(a.status) });
      const refs = [makeRef('workpaper', 'workpaper-library', '底稿库', ROUTES.workpaperLibrary, 'workpaper.total')];
      if (!rows.length) return emptyResult('当前筛选条件下没有底稿。', refs, ROUTES.workpaperLibrary);
      const table = tableBlock(
        `审计底稿（${rows.length}）`,
        [
          { key: 'index', label: '索引号', width: '100px' },
          { key: 'title', label: '底稿标题' },
          { key: 'projectId', label: '所属项目', width: '140px' },
          { key: 'version', label: '版本', width: '80px' },
          { key: 'author', label: '编制人', width: '100px' },
          { key: 'reviewStatus', label: '复核状态', width: '110px', format: 'status' },
          { key: 'updatedAt', label: '更新时间', width: '160px' }
        ],
        rows.map(w => ({ ...w })),
        { refs, fallbackRoute: ROUTES.workpaperLibrary }
      );
      return makeResult([table], refs);
    }
  }
];
