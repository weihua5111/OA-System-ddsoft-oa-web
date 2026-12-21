/**
 * 依赖：dcimChangeCreate API、use-dcim-data、3D 句柄方法、demo/dcim-types。
 * 被依赖：DcimRoom3D.vue。
 * 约束：本地规则意图解析，不调用任何外部大模型；写操作走真实接口并受演示态拦截；
 *       助手只描述已完成动作，不把演示动效说成真实设备控制。
 */
import { ref } from 'vue';
import { dcimChangeCreate } from '@/service/api/asset';
import type { AlertEvent, IdcDevice, RackDetail } from '../demo/dcim-types';
import { blockDcimDemoWrite, dcimState } from './use-dcim-data';

export interface AssistantMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  time: string;
}

export interface AssistantContext {
  racks: () => readonly RackDetail[];
  devices: () => readonly IdcDevice[];
  alerts: () => readonly AlertEvent[];
  focusRack: (rackId: string) => void;
  focusDevice: (deviceId: string) => void;
  toggleDoor: (rackId: string) => void;
  setHeatmap: (mode: string) => void;
  startPatrol: () => void;
  stopPatrol: () => void;
  simulate: (type: string) => void;
  setOrbitView: () => void;
  notify: (type: 'success' | 'warning' | 'error', text: string) => void;
}

function stamp(): string {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

function matchRack(text: string): string {
  const dash = text.match(/(?:^|[^A-Za-z0-9])([A-Za-z])\s*-?\s*(\d{1,2})(?:$|[^A-Za-z0-9])/);
  if (dash) return `${dash[1].toUpperCase()}-${dash[2].padStart(2, '0')}`;
  const zone = text.match(/([A-Za-z])\s*区\s*(\d{1,2})\s*号?柜?/);
  if (zone) return `${zone[1].toUpperCase()}-${zone[2].padStart(2, '0')}`;
  return '';
}

export function useDcimAssistant(ctx: AssistantContext) {
  const messages = ref<AssistantMessage[]>([
    {
      id: 1,
      role: 'assistant',
      text: '我是机房智能巡检助手。可输入「巡检 A-02」「当前告警」「电力数据」「生成工单」「开始巡检」。',
      time: stamp()
    }
  ]);
  const input = ref('');
  const busy = ref(false);
  let seq = 1;

  function push(role: AssistantMessage['role'], text: string): void {
    seq += 1;
    messages.value.push({ id: seq, role, text, time: stamp() });
  }

  function rackByCode(code: string): RackDetail | undefined {
    // 台账编码可能是 A02 或 A-02，指令两种写法都要能命中。
    const norm = (v: string) => v.replace(/[-\s]/g, '').toUpperCase();
    const key = norm(code);
    return ctx.racks().find(r => norm(r.rackCode) === key || norm(r.id) === key);
  }

  function inspect(code: string): string {
    const rack = rackByCode(code);
    if (!rack) return `未找到机柜 ${code || '（未指定）'}，请确认编码格式，例如 A-02。`;
    ctx.focusRack(rack.id);
    ctx.toggleDoor(rack.id);
    const key = code.replace(/[-\s]/g, '').toUpperCase();
    const ledger = dcimState.racks.find(r => r.rackCode.replace(/[-\s]/g, '').toUpperCase() === key);
    const status = ledger?.status ?? '状态未知';
    return `已定位 ${rack.rackCode}：U 位 ${rack.uUsed}/${rack.uTotal}，功率 ${rack.powerUsedKw}/${rack.powerBudgetKw} kW，承重 ${rack.weightUsedKg}/${rack.weightLimitKg} kg，状态 ${status}。柜门已切换，温度等实时值需接入采集器。`;
  }

  function activeAlerts(): string {
    const list = ctx.alerts().filter(a => a.status !== '已关闭');
    if (!list.length) return '当前没有未关闭告警。';
    return list
      .slice(0, 5)
      .map(a => `${a.level} · ${a.message}（${a.triggerTime}）`)
      .join('；');
  }

  function powerSummary(): string {
    const total = ctx.racks().reduce((sum, r) => sum + (r.powerUsedKw || 0), 0);
    return `当前台账登记功率合计 ${total.toFixed(1)} kW。UPS 三相电压、电池后备时间等需接入动环网关后展示，本页不会伪造实时读数。`;
  }

  async function createWorkOrder(): Promise<string> {
    if (blockDcimDemoWrite(t => ctx.notify('warning', t))) return '演示模拟态不生成真实工单；请先在后台录入真实数据。';
    const first = ctx.alerts().find(a => a.status !== '已关闭');
    const now = new Date();
    const no = `WO-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getTime()).slice(-4)}`;
    try {
      await dcimChangeCreate({
        changeNo: no,
        type: '巡检工单',
        deviceId: first?.pointId || undefined,
        planTime: now.toISOString().slice(0, 16).replace('T', ' '),
        riskLevel: first?.level === '严重' ? '高' : '中',
        approver: '值班负责人'
      });
      return `已生成工单 ${no}，关联 ${first?.message || '机房巡检'}。如需派单，请在运维流程中确认责任人。`;
    } catch {
      return '工单创建失败，请检查后端连接与权限后重试。';
    }
  }

  async function closeLoop(): Promise<string> {
    if (blockDcimDemoWrite(t => ctx.notify('warning', t)))
      return '演示模拟态不执行告警闭环；现场处理完成后请在告警中心确认。';
    const first = ctx.alerts().find(a => a.status !== '已关闭');
    if (!first) return '没有待闭环的告警。';
    ctx.notify('warning', '闭环需现场核验，助手不会把派单或回复当作维修完成');
    return `告警 ${first.message} 仍待现场核验。请在告警中心完成确认与关闭，助手不会自动判定故障已消除。`;
  }

  /** 系统级指令：与机柜定位无关的动作用独立函数分发，保持 answer 的分支数量可控。 */
  async function handleCommand(q: string): Promise<string | null> {
    if (/帮助|能做什么|指令/.test(q)) {
      return '支持：巡检 A-02 / 当前告警 / 电力数据 / 温度热力 / 开始巡检 / 停止巡检 / 上架推演 / 断电推演 / 生成工单 / 复核归档 / 返回总览。';
    }
    if (/生成工单|派人处理|创建工单/.test(q)) return createWorkOrder();
    if (/复核|归档|处理完成/.test(q)) return closeLoop();
    if (/当前告警|有哪些告警|告警/.test(q)) return `当前告警：${activeAlerts()}`;
    if (/电力|供电|PDU|UPS|负载/.test(q)) return powerSummary();
    if (/温度|热力|热点/.test(q)) {
      const code = matchRack(q);
      if (code) ctx.focusRack(rackByCode(code)?.id || code);
      ctx.setHeatmap('temperature');
      const where = code ? `并定位 ${code}` : '';
      return `已开启温度热力叠加${where}。热力值为演示模拟，非真实采集。`;
    }
    if (/开始巡检|巡航|自动巡检/.test(q)) {
      ctx.startPatrol();
      return '已启动自动巡检巡航，可在下方控制条暂停或调速。';
    }
    if (/停止巡检|暂停巡检/.test(q)) {
      ctx.stopPatrol();
      return '已停止巡检巡航。';
    }
    if (/推演|模拟/.test(q)) {
      let type = 'expand';
      let label = '扩容';
      if (/断电|停机/.test(q)) {
        type = 'power-off';
        label = '断电';
      } else if (/扩容|上架/.test(q)) {
        type = 'rack-add';
        label = '上架';
      }
      ctx.simulate(type);
      return `已执行${label}推演预览；推演不会修改真实台账。`;
    }
    if (/总览|整间机房|返回/.test(q)) {
      ctx.setOrbitView();
      ctx.stopPatrol();
      ctx.setHeatmap('none');
      return '已回到机房鸟瞰总览。';
    }
    return null;
  }

  async function answer(text: string): Promise<string> {
    const q = text.trim();
    if (!q) return '请输入指令，例如「巡检 A-02」。';
    const systemReply = await handleCommand(q);
    if (systemReply !== null) return systemReply;
    const code = matchRack(q);
    if (/巡检|看看|查看|状态|定位|开门/.test(q) || code) return inspect(code);
    return `未识别指令。可以说「巡检 A-02」「当前告警」「生成工单」或输入「帮助」查看全部指令。`;
  }

  async function send(text = input.value): Promise<string> {
    const value = text.trim();
    if (!value || busy.value) return '';
    input.value = '';
    push('user', value);
    busy.value = true;
    try {
      const reply = await answer(value);
      push('assistant', reply);
      return reply;
    } catch (error) {
      // 指令执行异常也要给用户明确反馈，不能让助手静默丢消息。
      const detail = error instanceof Error ? error.message : String(error);
      const reply = `指令执行失败：${detail}。请重试或输入「帮助」。`;
      push('assistant', reply);
      return reply;
    } finally {
      busy.value = false;
    }
  }

  return { messages, input, busy, send };
}
