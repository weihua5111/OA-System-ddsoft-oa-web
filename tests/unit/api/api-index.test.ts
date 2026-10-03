/**
 * API入口文件测试
 * @description 测试 api/index.ts 中重导出的所有模块
 */
import { describe, expect, it } from 'vitest';

describe('API 入口模块重导出验证', () => {
  it('应该能够导入 auth 模块', async () => {
    const module = await import('@/service/api/auth');
    expect(module).toBeDefined();
  });

  it('应该能够导入 route 模块', async () => {
    const module = await import('@/service/api/route');
    expect(module).toBeDefined();
  });

  it('应该能够导入 market 模块', async () => {
    const module = await import('@/service/api/market');
    expect(module).toBeDefined();
  });

  it('应该能够导入 workRecord 模块', async () => {
    const module = await import('@/service/api/workRecord');
    expect(module).toBeDefined();
  });

  it('应该能够导入 workflow 模块', async () => {
    const module = await import('@/service/api/workflow');
    expect(module).toBeDefined();
  });

  it('应该能够导入 freeflow 模块', async () => {
    const module = await import('@/service/api/freeflow');
    expect(module).toBeDefined();
  });

  it('应该能够导入 system-compare 模块', async () => {
    const module = await import('@/service/api/system-compare');
    expect(module).toBeDefined();
  });

  it('应该能够导入 session 模块', async () => {
    const module = await import('@/service/api/session');
    expect(module).toBeDefined();
  });

  it('应该能够导入 recruit 模块', async () => {
    const module = await import('@/service/api/recruit');
    expect(module).toBeDefined();
  });

  it('应该能够导入 document-api 模块', async () => {
    const module = await import('@/service/api/document-api');
    expect(module).toBeDefined();
  });

  it('应该能够导入 carousel 模块', async () => {
    const module = await import('@/service/api/carousel');
    expect(module).toBeDefined();
  });

  it('应该能够导入 bazaar 模块', async () => {
    const module = await import('@/service/api/bazaar');
    expect(module).toBeDefined();
  });

  it('应该能够导入 formDesign 模块', async () => {
    const module = await import('@/service/api/formDesign');
    expect(module).toBeDefined();
  });

  it('应该能够导入 onlineform 模块', async () => {
    const module = await import('@/service/api/onlineform');
    expect(module).toBeDefined();
  });
});

describe('API 模块完整性检查', () => {
  it('workflow 模块应该包含核心函数', async () => {
    const { fetchCategoryTree, fetchDefinitionList, fetchStartProcess } = await import('@/service/api/workflow');
    expect(typeof fetchCategoryTree).toBe('function');
    expect(typeof fetchDefinitionList).toBe('function');
    expect(typeof fetchStartProcess).toBe('function');
  });

  it('freeflow 模块应该包含应用分组函数', async () => {
    const { fetchAppGroupTree, fetchApplicationList } = await import('@/service/api/freeflow');
    expect(typeof fetchAppGroupTree).toBe('function');
    expect(typeof fetchApplicationList).toBe('function');
  });

  it('onlineform 模块应该包含表单操作函数', async () => {
    const { fetchOnlineFormList, createOnlineForm } = await import('@/service/api/onlineform');
    expect(typeof fetchOnlineFormList).toBe('function');
    expect(typeof createOnlineForm).toBe('function');
  });
});
