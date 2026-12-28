/**
 * 门户文案兜底表单测。
 *
 * 兜底链末级是「原样返回 key」，所以本表缺键 = 界面直接渲染 `provider_serving`
 * 这类内部键名（英文键泄漏）。本文件把「五形态键集一致」与「状态码全覆盖」钉死，
 * 避免新增页面用到的键悄悄漏进表里。
 */
import { describe, expect, it } from 'vitest';
import { COMMON_COPY, PORTAL_DEFAULT_COPY, STATUS_FALLBACK_COLOR } from '@/store/modules/reservation/portal-copy';

const BIZ_FORMS = ['booking', 'signup', 'workorder', 'repair', 'onsite'] as const;

/** 与 OrderStatusEnum 的 18 个 code 对齐（见 src/typings/api/reservation.d.ts） */
const ORDER_STATUSES = [
  'draft',
  'submitted',
  'accepted',
  'assigned',
  'provider_confirmed',
  'confirmed',
  'pending_payment',
  'pending_service_form',
  'ready',
  'servicing',
  'finished',
  'result_confirmed',
  'completed',
  'cancelled',
  'rejected',
  'noshow',
  'expired',
  'passed'
];

describe('store/modules/reservation/portal-copy', () => {
  describe('PORTAL_DEFAULT_COPY', () => {
    it('覆盖全部 5 个形态', () => {
      expect(Object.keys(PORTAL_DEFAULT_COPY).sort()).toEqual([...BIZ_FORMS].sort());
    });

    it('五个形态的 nav 键集完全一致（便于对照维护，避免某档漏键）', () => {
      const baseline = Object.keys(PORTAL_DEFAULT_COPY.booking.nav).sort();
      for (const form of BIZ_FORMS) {
        expect(Object.keys(PORTAL_DEFAULT_COPY[form].nav).sort(), `${form}.nav 键集不一致`).toEqual(baseline);
      }
    });

    it('五个形态的 action 键集完全一致', () => {
      const baseline = Object.keys(PORTAL_DEFAULT_COPY.booking.action).sort();
      for (const form of BIZ_FORMS) {
        expect(Object.keys(PORTAL_DEFAULT_COPY[form].action).sort(), `${form}.action 键集不一致`).toEqual(baseline);
      }
    });

    it('五个形态的 status 键集完全一致', () => {
      const baseline = Object.keys(PORTAL_DEFAULT_COPY.booking.status).sort();
      for (const form of BIZ_FORMS) {
        expect(Object.keys(PORTAL_DEFAULT_COPY[form].status).sort(), `${form}.status 键集不一致`).toEqual(baseline);
      }
    });

    it('status 档覆盖全部 18 个订单状态码（漏一个就会在界面泄漏键名）', () => {
      for (const form of BIZ_FORMS) {
        for (const status of ORDER_STATUSES) {
          expect(PORTAL_DEFAULT_COPY[form].status[status], `${form}.status 缺 ${status}`).toBeTruthy();
        }
      }
    });

    it('工作台页签键（provider_ / wb_ 前缀）必须存在，否则页签显示内部键名', () => {
      const providerTabs = [
        'provider_pending_confirm',
        'provider_pending_service',
        'provider_serving',
        'provider_finished'
      ];
      const wbTabs = ['wb_pending_accept', 'wb_pending_dispatch', 'wb_sla_warn'];
      for (const form of BIZ_FORMS) {
        for (const key of [...providerTabs, ...wbTabs]) {
          expect(PORTAL_DEFAULT_COPY[form].nav[key], `${form}.nav 缺 ${key}`).toBeTruthy();
        }
      }
    });

    it('受约人工作台动作键 provider_confirm 存在（缺失会在按钮上露出内部键名）', () => {
      for (const form of BIZ_FORMS) {
        expect(PORTAL_DEFAULT_COPY[form].action.provider_confirm, `${form}.action 缺 provider_confirm`).toBeTruthy();
      }
    });

    it('任何档位的任何文案都不允许为空串（空串会穿透到兜底链下一级）', () => {
      for (const form of BIZ_FORMS) {
        const bundle = PORTAL_DEFAULT_COPY[form];
        for (const group of ['nav', 'action', 'status'] as const) {
          for (const [key, value] of Object.entries(bundle[group])) {
            expect(value, `${form}.${group}.${key} 为空`).toBeTruthy();
          }
        }
      }
    });
  });

  describe('COMMON_COPY', () => {
    it('action 通用档包含后台管理页通用按钮键', () => {
      for (const key of ['add', 'edit', 'delete', 'save', 'refresh', 'query', 'export_excel']) {
        expect(COMMON_COPY.action[key], `COMMON_COPY.action 缺 ${key}`).toBeTruthy();
      }
    });

    it('nav 通用档包含五个「我的单据」页签键（避免五个 Tab 同名）', () => {
      for (const key of ['my_booking', 'my_signup', 'my_workorder', 'my_repair', 'my_onsite']) {
        expect(COMMON_COPY.nav[key], `COMMON_COPY.nav 缺 ${key}`).toBeTruthy();
      }
    });

    it('status 通用档为空对象（状态文案一律由形态默认档提供）', () => {
      expect(Object.keys(COMMON_COPY.status)).toHaveLength(0);
    });
  });

  describe('STATUS_FALLBACK_COLOR', () => {
    it('覆盖全部 18 个订单状态码', () => {
      for (const status of ORDER_STATUSES) {
        expect(STATUS_FALLBACK_COLOR[status], `色表缺 ${status}`).toBeTruthy();
      }
    });

    it('取值均为 #RRGGBB 形式（组件直接塞进 color 属性）', () => {
      for (const [key, value] of Object.entries(STATUS_FALLBACK_COLOR)) {
        expect(value, `${key} 颜色格式不对`).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    });
  });
});
