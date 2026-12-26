// 20261226-chenweihua：伙伴域 v5 架构对齐的机器证据——§3.8 UI Schema、§2.7 写入分级、
// A.14 任务卡片、L5 Interaction Gateway 一致性与双轨同源。
// 依赖：vitest、../gateway、../action-catalog、../task-cards、../contract。被依赖：无（仅测试）。
// 约束：断言契约结构与边界，不锁死演示种子具体条数。
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PARTNER_ACTION_CATALOG,
  getCatalogEntry,
  isFrontendExecutable,
  riskLabelOf,
  riskLevelOf
} from '../action-catalog';
import { PARTNER_INTENTS, buildPartnerUiSchema, classicComponentOf } from '../contract';
import {
  auditPartnerGateway,
  gatewayContextOfRoute,
  handoffFromGateway,
  interpretPartnerQuery,
  projectIntentThroughGateway
} from '../gateway';
import { PARTNER_TASK_CARDS, getPartnerTaskCard, getPartnerTaskCardByRoute } from '../task-cards';
import type { PartnerUiSchema } from '../types';

const WEB_ROOT = resolve(__dirname, '../../../../..');

describe('伙伴域 v5 §3.8 UI Schema 契约', () => {
  it('42 个意图均产出完整 v5 UI Schema 字段且绑定白名单已注册 Action', () => {
    const ids = new Set<string>();
    const features = new Set<string>();
    for (const intent of PARTNER_INTENTS) {
      const s: PartnerUiSchema = buildPartnerUiSchema(intent);
      expect(ids.has(s.uiSchemaId), `重复 uiSchemaId: ${s.uiSchemaId}`).toBe(false);
      ids.add(s.uiSchemaId);
      expect(features.has(s.featureId), `重复 featureId: ${s.featureId}`).toBe(false);
      features.add(s.featureId);

      expect(s.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(s.mode).toBe('dynamic');
      expect(s.semanticRefs.objectType.length).toBeGreaterThan(0);
      expect(s.semanticRefs.metrics).toEqual(intent.body().stats.map(stat => stat.name));
      expect(s.semanticRefs.terms).toContain(intent.label);
      expect(s.fallback.classicRoute).toBe(intent.classicRoute);
      expect(s.fallback.component).toBe(classicComponentOf(intent.classicRoute));
      expect(s.components.length).toBeGreaterThan(0);
      expect(s.bindings.fallbackAction).toBe('task.query');
      for (const comp of s.components) {
        if (comp.source) expect(comp.source).toBe('task.query');
        for (const action of comp.actions ?? []) expect(action).toBe('task.query');
      }
    }
  });

  it('fallback.component 指向真实存在的经典页组件文件', () => {
    for (const intent of PARTNER_INTENTS) {
      const schema = buildPartnerUiSchema(intent);
      const file = resolve(WEB_ROOT, schema.fallback.component);
      expect(existsSync(file), `${intent.id} 回退组件不存在: ${schema.fallback.component}`).toBe(true);
    }
  });
});

describe('伙伴域 v5 §2.7 写入分级与前端可执行边界', () => {
  it('仅 L0 查询动作可前端执行，L1–L4 写入一律交后端 Policy Kernel', () => {
    expect(PARTNER_ACTION_CATALOG.length).toBeGreaterThan(0);
    const executable = PARTNER_ACTION_CATALOG.filter(e => isFrontendExecutable(e.action));
    expect(executable.map(e => e.action)).toEqual(['task.query']);
    for (const entry of PARTNER_ACTION_CATALOG) {
      if (entry.riskLevel > 0) {
        expect(entry.frontendExecutable, `${entry.action} 不得前端执行`).toBe(false);
        expect(entry.kind !== 'QUERY').toBe(true);
        expect(entry.permission.length).toBeGreaterThan(0);
      }
    }
    expect(riskLevelOf('task.query')).toBe(0);
    expect(riskLevelOf('未登记动作')).toBeNull();
    expect(getCatalogEntry('task.query')?.label.length).toBeGreaterThan(0);
    expect(riskLabelOf(4)).toBe('L4 高风险');
  });
});

describe('伙伴域 v5 A.14 任务卡片与 L5 Interaction Gateway', () => {
  it('10 张任务卡覆盖侧栏全部已登记意图，且路由与组件同源', () => {
    expect(PARTNER_TASK_CARDS.length).toBe(10);
    const covered = new Set<string>();
    for (const card of PARTNER_TASK_CARDS) {
      expect(card.intentIds.length).toBeGreaterThan(0);
      for (const id of card.intentIds) {
        expect(covered.has(id), `意图被多张卡重复登记: ${id}`).toBe(false);
        covered.add(id);
      }
      expect(getPartnerTaskCard(card.taskId)?.title).toBe(card.title);
      expect(getPartnerTaskCardByRoute(card.fallback.classicRoute)?.taskId).toBe(card.taskId);
    }
    expect(covered.size).toBe(PARTNER_INTENTS.length);
  });

  it('网关一致性自检无错误：所有投影落在 L0 可执行边界内', () => {
    expect(auditPartnerGateway()).toEqual([]);
  });

  it('自然语言经网关确定性解析，命中即产出可执行 v5 投影', () => {
    const r = interpretPartnerQuery('有哪些待审核的准入申请');
    expect(r?.intent.id).toBe('admission.pending');
    expect(r?.frontendExecutable).toBe(true);
    expect(r?.v5Schema.uiSchemaId).toBe('partner.admission.pending');
    expect(r?.card.taskId).toBe('PV-T00');
    expect(r?.projection.dualTrack.actionCount).toBe(1);
    expect(interpretPartnerQuery('完全不相关的闲聊')).toBeNull();
  });

  it('路由上下文与人工接手保留同源经典页与原因', () => {
    expect(gatewayContextOfRoute('/partner/admission').title).toBe('准入与合规');
    const r = projectIntentThroughGateway(PARTNER_INTENTS[0]);
    const handoff = handoffFromGateway(r, 'AI 服务不可用', { keyword: '准入' });
    expect(handoff.classicRoute).toBe(r.fallbackRoute);
    expect(handoff.reason).toBe('AI 服务不可用');
    expect(handoff.formValues).toEqual({ keyword: '准入' });
  });
});
