import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FILEMANAGER_ROUTES, normalizeClassicRoute, normalizeSourceRefs, withHandoffQuery } from '../semantic/objects';
import { getFileCapability, listFileCapabilities, validateFileCapabilityInput } from '../capabilities/registry';
import { filemanagerPlanner, validateFilePlan } from '../agent/planner';
import { projectReadResult } from '../capabilities/projection';
import { createFilemanagerAgentRuntime } from '../agent/runtime';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  createActionRequestKey: vi.fn((action: string) => `rk-${action}-1`)
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  confirmActionHitl: mocks.confirmActionHitl,
  createActionRequestKey: mocks.createActionRequestKey
}));

const LIST_SUCCESS = {
  status: 'SUCCESS',
  invocationId: 101,
  result: {
    count: 2,
    items: [
      { fileId: '11', fileName: '合同.docx', fileType: 'word', fileSize: 2048, updateTime: '2026-12-28 10:00:00' },
      { fileId: '12', fileName: '报告.pdf', fileType: 'pdf', fileSize: 4096, updateTime: '2026-12-28 11:00:00' }
    ],
    dataReady: true,
    sourceRefs: [
      { type: 'FileRecord', id: '11', title: '合同.docx', metricKey: 'filemanager.file_count' },
      { type: 'FileRecord', id: '12', title: '报告.pdf', metricKey: 'filemanager.file_count' }
    ],
    metricRefs: ['filemanager.file_count', 'filemanager.storage_total_bytes']
  }
};

describe('文件域语义与能力契约', () => {
  it('登记六条能力，且 L4 删除为 handoffOnly', () => {
    expect(listFileCapabilities().map(cap => cap.id)).toEqual([
      'file.list',
      'file.detail',
      'file.folder.create',
      'file.rename',
      'file.move',
      'file.delete'
    ]);
    expect(getFileCapability('file.delete')?.handoffOnly).toBe(true);
    expect(getFileCapability('file.delete')?.riskLevel).toBe(4);
  });

  it('输入校验严格按 schema，file.move.parentId 允许空串表示根目录', () => {
    const list = getFileCapability('file.list')!;
    expect(validateFileCapabilityInput(list, { keyword: '合同', limit: 5, unknown: 1 })).toEqual({
      ok: true,
      errors: [],
      args: { keyword: '合同', limit: 5 }
    });
    expect(validateFileCapabilityInput(list, { limit: 31 }).ok).toBe(false);
    const move = getFileCapability('file.move')!;
    expect(validateFileCapabilityInput(move, { id: 11, parentId: '' })).toEqual({
      ok: true,
      errors: [],
      args: { id: 11, parentId: '' }
    });
  });

  it('sourceRefs 只接受登记对象与真实 ID，经典深链拒绝站外地址', () => {
    expect(normalizeSourceRefs([{ type: 'FileRecord', id: '11', title: '合同' }, { type: 'unknown', id: 'x' }])).toEqual([
      { type: 'FileRecord', id: '11', title: '合同' }
    ]);
    expect(normalizeClassicRoute('https://evil.example', '/fallback')).toBe('/fallback');
    expect(withHandoffQuery(FILEMANAGER_ROUTES.traditional, { fileId: '11' })).toContain('aiHandoff=1');
  });
});

describe('确定性 Planner 与块投影', () => {
  it('固定前缀与业务语句映射到已登记能力并抽取参数', () => {
    expect(filemanagerPlanner.plan({ prompt: '【本页解读】/filemanager/filemanager' })[0].capabilityId).toBe('file.list');
    expect(filemanagerPlanner.plan({ prompt: '搜索关键词=合同，最多 5 条' })[0].args).toEqual({ keyword: '合同', limit: 5 });
    expect(filemanagerPlanner.plan({ prompt: '查看文件详情 id=11' })[0].args).toEqual({ id: 11 });
    expect(filemanagerPlanner.plan({ prompt: '新建文件夹 项目资料' })[0].args).toEqual({ folderName: '项目资料' });
    expect(filemanagerPlanner.plan({ prompt: '移动文件 id=11 到根目录' })[0].args).toEqual({ id: 11, parentId: '' });
    expect(filemanagerPlanner.plan({ prompt: '无关语句' })).toEqual([]);
  });

  it('计划校验拒绝未注册能力', () => {
    const result = validateFilePlan([{ stepId: 's1', capabilityId: 'file.sql', args: {}, reason: 'x' }], {
      maxSteps: 8,
      availableIds: listFileCapabilities().map(cap => cap.id)
    });
    expect(result.ok).toBe(false);
  });

  it('空结果 dataReady=false + notice，不编造来源引用', () => {
    const result = projectReadResult('file.list', { count: 0, items: [], dataReady: false, notice: '无可见文件', sourceRefs: [] });
    expect(result.dataReady).toBe(false);
    expect(result.sourceRefs).toEqual([]);
    expect(result.notice).toContain('无可见文件');
    expect(result.blocks.some(block => block.type === 'notice')).toBe(true);
  });
});

describe('FilemanagerAgentRuntime：真实 Action 流与确认闸门', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
  });

  it('只读查询经 invokeAction 投影 kpiGrid + dataTable + nextActions', async () => {
    mocks.invokeAction.mockResolvedValueOnce(LIST_SUCCESS);
    const runtime = createFilemanagerAgentRuntime();
    const run = await runtime.start('查询我的文件');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(mocks.invokeAction.mock.calls[0][0].action).toBe('file.list');
    expect(run.status).toBe('completed');
    expect(run.blocks.filter(block => block.type === 'kpiGrid')).toHaveLength(1);
    expect(run.blocks.filter(block => block.type === 'dataTable')).toHaveLength(1);
    expect(run.blocks.filter(block => block.type === 'nextActions')).toHaveLength(1);
    expect(run.sourceRefs).toHaveLength(2);
  });

  it('L2 写操作须经网关确认单，批准前零写入；拒绝后不执行', async () => {
    mocks.invokeAction.mockResolvedValueOnce({ status: 'PENDING_CONFIRMATION', hitlId: 77, confirmCode: 'c77' });
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 77, state: 'REJECTED' });
    const runtime = createFilemanagerAgentRuntime();
    const run = await runtime.start('重命名文件 id=11 新名称=年度合同.docx');
    expect(run.status).toBe('awaiting_approval');
    expect((run.pendingProposal as { hitlId?: number | string } | undefined)?.hitlId).toBe(77);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    await runtime.rejectProposal(run.id);
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(77, 'REJECT', false);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(run.status).toBe('cancelled');
  });

  it('L2 写操作批准后携带相同 requestKey 重放一次', async () => {
    mocks.invokeAction
      .mockResolvedValueOnce({ status: 'PENDING_CONFIRMATION', hitlId: 78, confirmCode: 'c78' })
      .mockResolvedValueOnce({ status: 'SUCCESS', result: { success: true, fileId: '11', fileName: '年度合同.docx' } });
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 78, state: 'APPROVED' });
    const runtime = createFilemanagerAgentRuntime();
    const run = await runtime.start('重命名文件 id=11 新名称=年度合同.docx');
    await runtime.approveProposal(run.id);
    expect(run.error).toBeUndefined();
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    const first = mocks.invokeAction.mock.calls[0][0];
    const second = mocks.invokeAction.mock.calls[1][0];
    expect(second.requestKey).toBe(first.requestKey);
    expect(second.confirmCode).toBe('c78');
    expect(run.status).toBe('completed');
  });

  it('L4 删除不调用网关，只输出 approvalCard 与经典深链', async () => {
    const runtime = createFilemanagerAgentRuntime();
    const run = await runtime.start('删除文件 id=11');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(run.blocks.some(block => block.type === 'approvalCard')).toBe(true);
    expect(run.status).toBe('awaiting_approval');
  });
});
