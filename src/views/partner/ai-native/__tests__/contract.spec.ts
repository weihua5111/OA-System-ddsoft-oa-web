// 20261225-chenweihua：伙伴域 AI 原生语义契约的机器证据——白名单投影、同源双轨、降级接手。
// 依赖：vitest、../contract、../../demo/store。被依赖：无（仅测试）。
// 约束：断言白名单合法性与双轨口径同源，不锁死演示种子具体条数。
import { describe, expect, it } from 'vitest';
import {
  PARTNER_INTENTS,
  buildPartnerHandoff,
  buildPartnerProjection,
  partnerMetrics,
  resolvePartnerIntent
} from '../contract';
import { stats } from '../../demo/store';

describe('伙伴域 AI 原生语义契约', () => {
  it('五批全部已登记意图都投影为合法白名单 Schema 且带经典页回退', () => {
    expect(PARTNER_INTENTS.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    for (const intent of PARTNER_INTENTS) {
      expect(ids.has(intent.id), `重复意图 id: ${intent.id}`).toBe(false);
      ids.add(intent.id);
      const p = buildPartnerProjection(intent);
      expect(p.validation.valid, `${intent.id}: ${p.validation.errors.join('; ')}`).toBe(true);
      expect(p.validation.fallbackRoute).toBe(intent.classicRoute);
      expect(intent.classicRoute).toMatch(/^\/partner\//);
      expect(p.dualTrack.actionCount).toBe(1);
      expect(p.schema).toMatchObject({ component: 'page', fallback: { classicRoute: intent.classicRoute } });
      const body = intent.body();
      expect(body.stats.length, `${intent.id} 至少 1 个指标`).toBeGreaterThan(0);
      for (const s of body.stats) {
        expect(s.label.length).toBeGreaterThan(0);
        expect(s.name.length).toBeGreaterThan(0);
      }
    }
  });

  it('总量与结构投影的指标与经典工作台 stats 同源', () => {
    const intent = PARTNER_INTENTS.find(i => i.id === 'partner.overview');
    expect(intent).toBeTruthy();
    const projection = buildPartnerProjection(intent!);
    const statNodes = (
      projection.schema as { children: Array<{ children?: Array<{ name?: string; value?: number }> }> }
    ).children[0].children!;
    const byName = Object.fromEntries(statNodes.filter(n => n.name).map(n => [n.name, n.value]));
    expect(byName.total).toBe(stats.value.total);
    expect(byName.qualified).toBe(stats.value.qualified);
    expect(byName.suppliers).toBe(stats.value.suppliers);
    expect(byName.dealers).toBe(stats.value.dealers);
    expect(partnerMetrics().total).toBe(stats.value.total);
  });

  it('意图解析确定性命中，未登记表述返回 null 交人工接手', () => {
    expect(resolvePartnerIntent('有哪些待审核的准入申请')?.id).toBe('admission.pending');
    expect(resolvePartnerIntent('资质临期')?.id).toBe('qualification.expiring');
    expect(resolvePartnerIntent('完全不相关的闲聊')).toBeNull();
    expect(resolvePartnerIntent('   ')).toBeNull();
  });

  it('降级人工接手携带原因并落到同源经典页', () => {
    const intent = PARTNER_INTENTS[0];
    const handoff = buildPartnerHandoff(intent, 'AI 服务不可用', { keyword: '准入' });
    expect(handoff.classicRoute).toBe(intent.classicRoute);
    expect(handoff.reason).toBe('AI 服务不可用');
    expect(handoff.formValues).toEqual({ keyword: '准入' });
  });
});
