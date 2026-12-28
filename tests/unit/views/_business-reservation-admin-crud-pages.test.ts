/**
 * admin/ 下 11 个「纯配置化」页面 —— 它们自己不含业务逻辑，只是把
 * `xxxApi` 的三个方法与 columns/fields 透传给 AdminCrud。
 *
 * 为什么值得单独测：
 *   这批页面是复制粘贴产物，最典型的缺陷是**串页**——比如 resource 页误接了
 *   serviceApi.page，页面照样渲染、单测照样过，但保存写进了另一张表。
 *   这里逐个断言「页面用的 API 对象身份正确」+「下拉选项枚举与 DDL 一致」，
 *   把这类缺陷钉死在测试里。
 *
 * AdminCrud 用录制型 stub 替换：既避免重复挂载重型组件，
 * 又能直接拿到页面透传进来的 props 做身份比对。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv } from './reservation-harness';

const { crudProps } = vi.hoisted(() => ({
  crudProps: { current: null as Record<string, any> | null }
}));

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@/views/_business/reservation/components/AdminCrud.vue', () => ({
  default: {
    name: 'AdminCrud',
    props: ['fetchPage', 'onSave', 'onRemove', 'columns', 'fields', 'rowKey', 'title', 'icon', 'description'],
    setup(p: Record<string, any>) {
      crudProps.current = p;
      return () => null;
    }
  }
}));

/** 页面文件 → 它应当消费的 API 对象名 + 页头配置 */
const PAGES: Array<{ dir: string; api: string; title: string; icon: string }> = [
  { dir: 'scene', api: 'sceneApi', title: '场景管理', icon: 'grid' },
  { dir: 'catalog', api: 'catalogApi', title: '目录管理', icon: 'book' },
  { dir: 'part', api: 'partApi', title: '配件管理', icon: 'box' },
  { dir: 'service-area', api: 'serviceAreaApi', title: '服务区域', icon: 'pin' },
  { dir: 'dispatch-rule', api: 'dispatchRuleApi', title: '派单规则', icon: 'route' },
  { dir: 'maint-plan', api: 'maintPlanApi', title: '保养计划', icon: 'wrench' },
  { dir: 'asset', api: 'assetApi', title: '资产档案', icon: 'tag' },
  { dir: 'sla', api: 'slaApi', title: 'SLA 策略', icon: 'clock' },
  { dir: 'prio-rule', api: 'prioRuleApi', title: '优先级规则', icon: 'flag' },
  { dir: 'resource', api: 'resourceApi', title: '资源管理', icon: 'box' },
  { dir: 'service', api: 'serviceApi', title: '服务目录', icon: 'layers' }
];

async function mountPage(dir: string) {
  const mod = await import(`@/views/_business/reservation/admin/${dir}/index.vue`);
  const wrapper = mountRsv(mod.default);
  return { wrapper, props: crudProps.current! };
}

async function rsvApi() {
  return (await import('@/service/api/reservation')) as unknown as Record<string, any>;
}

beforeEach(() => {
  setActivePinia(createPinia());
  crudProps.current = null;
});

describe('admin 配置化页面：API 接线与列/字段声明', () => {
  for (const { dir, api, title, icon } of PAGES) {
    it(`${dir}/index.vue 接线到 ${api}，列与字段均非空，页头配置齐全`, async () => {
      const { wrapper, props } = await mountPage(dir);
      const apiObj = (await rsvApi())[api];

      expect(apiObj).toBeTruthy();
      // 身份比对：必须是同一个函数引用，而不是「长得像」的另一个接口
      expect(props.fetchPage).toBe(apiObj.page);
      expect(props.onSave).toBe(apiObj.save);
      expect(props.onRemove).toBe(apiObj.remove);

      expect(wrapper.findComponent({ name: 'AdminCrud' }).exists()).toBe(true);
      expect(props.columns.length).toBeGreaterThan(0);
      expect(props.fields.length).toBeGreaterThan(0);
      // 页头：标题 / 图标 / 白话说明缺一不可，避免 11 个页面共用一个默认标题
      expect(props.title).toBe(title);
      expect(props.icon).toBe(icon);
      expect(typeof props.description).toBe('string');
      expect((props.description as string).length).toBeGreaterThan(0);
      // 每个字段都要有 label，否则 AdminCrud 的中文化映射拿不到键、抽屉里出现空白标签
      for (const f of props.fields as Array<{
        key: string;
        label: string;
        options?: Array<{ label: string; value: unknown }>;
      }>) {
        expect(typeof f.key).toBe('string');
        expect(typeof f.label).toBe('string');
        expect(f.label.length).toBeGreaterThan(0);
        // 声明了 status 字段的页面，选项必须是中文「启用/停用」且取值固定 enabled/disabled
        if (f.key === 'status') {
          expect(f.options?.map(o => o.value)).toEqual(['enabled', 'disabled']);
          expect(f.options?.map(o => o.label)).toEqual(['启用', '停用']);
        }
      }
      // 列必须声明 key，否则 NDataTable 取不到值
      for (const c of props.columns as Array<{ key?: string; render?: unknown }>) {
        expect(c.render !== undefined || typeof c.key === 'string').toBe(true);
      }
    });
  }

  it('resource：resourceType(3 库存语义) 与 resourceKind(6 展示语义) 正交且走下拉', async () => {
    const { props } = await mountPage('resource');
    const fields = props.fields as Api.Reservation.CrudField[];
    const byKey = Object.fromEntries(fields.map(f => [f.key, f]));

    expect(byKey.resourceType.type).toBe('select');
    expect(byKey.resourceType.options?.map(o => o.value)).toEqual(['person', 'asset', 'virtual']);
    expect(byKey.resourceKind.type).toBe('select');
    expect(byKey.resourceKind.options?.map(o => o.value)).toEqual([
      'person',
      'room',
      'vehicle',
      'equipment',
      'site',
      'quota'
    ]);
    // 两字段不能共用同一套枚举，否则又退回「一个字段两种语义」的老问题
    expect(byKey.resourceKind.options).not.toEqual(byKey.resourceType.options);
  });

  it('service：九项 need_* 与 hostCanModify 全部是开关，三种 select 枚举正确', async () => {
    const { props } = await mountPage('service');
    const fields = props.fields as Api.Reservation.CrudField[];
    const byKey = Object.fromEntries(fields.map(f => [f.key, f]));

    const needKeys = fields.filter(f => f.key.startsWith('need')).map(f => f.key);
    expect(needKeys).toEqual([
      'needAccept',
      'needDispatch',
      'needDoubleConfirm',
      'needApproval',
      'needServiceForm',
      'needStart',
      'needFinish',
      'needResultConfirm',
      'needReview',
      'needPay'
    ]);
    for (const k of needKeys) expect(byKey[k].type).toBe('switch');
    expect(byKey.hostCanModify.type).toBe('switch');

    expect(byKey.bizForm.options?.map(o => o.value)).toEqual(['booking', 'signup', 'workorder', 'repair', 'onsite']);
    expect(byKey.slotMode.options?.map(o => o.value)).toEqual(['interval', 'session', 'quota']);
    expect(byKey.qrMode.options?.map(o => o.value)).toEqual(['dynamic', 'static_inline']);
    expect(byKey.dynamicRefreshSec.type).toBe('number');
    expect(byKey.description.type).toBe('textarea');
  });

  it('sla：时钟类型是 dual/single 下拉，时限与预警比例是数字，仅工作日是开关', async () => {
    const { props } = await mountPage('sla');
    const fields = props.fields as Api.Reservation.CrudField[];
    const byKey = Object.fromEntries(fields.map(f => [f.key, f]));

    expect(byKey.clockType.type).toBe('select');
    expect(byKey.clockType.options?.map(o => o.value)).toEqual(['dual', 'single']);
    expect(byKey.firstResponseMin.type).toBe('number');
    expect(byKey.resolveMin.type).toBe('number');
    expect(byKey.warnRatio.type).toBe('number');
    expect(byKey.businessHourOnly.type).toBe('switch');
  });

  it('prio-rule：优先级四档下拉 + 条件走 JSON 文本域，且用的是同域 prioRuleApi', async () => {
    const { props } = await mountPage('prio-rule');
    const fields = props.fields as Api.Reservation.CrudField[];
    const byKey = Object.fromEntries(fields.map(f => [f.key, f]));

    expect(byKey.prio.type).toBe('select');
    expect(byKey.prio.options?.map(o => o.value)).toEqual(['urgent', 'high', 'normal', 'low']);
    expect(byKey.condition.type).toBe('textarea');
  });

  it('asset：档案字段覆盖编号/分类路径/型号/位置/责任人/维保到期', async () => {
    const { props } = await mountPage('asset');
    const keys = (props.fields as Api.Reservation.CrudField[]).map(f => f.key);
    expect(keys).toEqual([
      'assetNo',
      'name',
      'categoryPath',
      'model',
      'location',
      'deptName',
      'ownerName',
      'maintExpireAt'
    ]);
  });

  it('dispatch-rule / maint-plan：都带 status 字段，且分属不同 API 对象', async () => {
    const a = await mountPage('dispatch-rule');
    const b = await mountPage('maint-plan');
    expect((a.props.fields as Api.Reservation.CrudField[]).map(f => f.key)).toContain('status');
    expect((b.props.fields as Api.Reservation.CrudField[]).map(f => f.key)).toContain('status');
    expect(a.props.fetchPage).not.toBe(b.props.fetchPage);
  });
});
