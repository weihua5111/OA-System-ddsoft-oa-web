/**
 * 20261228-chenweihua：按会话 AI 接管后台引擎。
 *
 * 用户在某个单聊/群聊启动接管后，仅对该会话生效，不影响其他会话：
 * 1. L4 全代理：监听该会话最新消息，只处理启动后收到的对方文本消息，历史消息/本人消息不触发；
 * 2. L4 全代理：复用 /im/ai-native/agent/run 生成回复草稿，敏感检查通过后以本人身份自动发送；
 * 3. L4 全代理：智能体识别出的待办自动写入本机提醒并落库到 AI 工作台；
 * 4. L2-L4：扫描已接管会话的 @我 未读数并写入本机提醒，未接管会话不会被扫描；
 * 5. 多 Tab 只由实时通道 Leader 执行自动发送，避免多个标签页重复发送；
 * 6. 用户手动回复或停止接管时取消待发内容，不影响其他会话的接管状态。
 */
import { watch } from 'vue';
import { checkImAiSensitive, persistImAiTodo, runImAiAgent } from '@/service/api/im-ai-native';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import type { ImAiAgentRunResult } from '@/types/api/im-ai-native';
import {
  type ImAiTakeoverSession,
  addImAiReminder,
  imAiTakeover
} from '@/views/_business/im/im/composables/useImAiTakeover';
import { isImTabLeader, isImTabLeadershipStarted } from '@/views/_business/im/im/utils/im-tab-leader';
import { messageFromId, messageKey, sessionPeerId } from '@/views/_business/im/im/utils/im-ids';
import { getCurrentUserId } from '@/views/_business/im/im/utils/user-cache';

/** 消息突发防抖：连续多条消息合并后只针对最新一条生成回复 */
const REPLY_DEBOUNCE_MS = 1200;
const AGENT_TIMEOUT_MS = 60000;
const SENSITIVE_TIMEOUT_MS = 8000;

interface PendingIncoming {
  key: string;
  msg: any;
  session: any;
}

interface SessionRuntime {
  /** 所属 L4 绑定的启动时间，停止后同会话快速重启时用于识别并重置旧运行时 */
  bindingEnabledAt: number;
  /** 只处理该时间之后到达的消息，避免启动时补历史/刷新回填触发旧消息自动回复 */
  trackedAt: number;
  seenKey: string;
  timer: number | null;
  busy: boolean;
  pending: PendingIncoming | null;
}

const runtimes = new Map<string, SessionRuntime>();
/** 记录每个已接管会话上次观察到的 @我 未读数，避免已提醒的 @ 在用户移除后被重复补回 */
const mentionSeen = new Map<string, number>();
let engineStartedAt = 0;
let stopWatcher: (() => void) | null = null;

/** 读取消息时间戳（统一毫秒；兼容秒级时间戳，缺失返回 0） */
function msgTime(msg: any): number {
  const raw = Number(msg?.timestamp ?? msg?.createTime ?? msg?.sendTime ?? 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return raw < 1e12 ? raw * 1000 : raw;
}

/** 消息稳定键：优先 msgId，极端缺字段时用时间 + 内容兜底 */
function autopilotMsgKey(msg: any): string {
  if (!msg) return '';
  return messageKey(msg) || `${msgTime(msg)}:${String(msg.content || '').slice(0, 32)}`;
}

/** 是否本人消息（自己发的 / 手动回复 / L4 自动发送的回复），用于防回环 */
function isSelfMessage(msg: any): boolean {
  if (msg?.mine === true) return true;
  const uid = getCurrentUserId();
  return Boolean(uid && messageFromId(msg) === uid);
}

/** 是否撤回/系统类消息：不自动回复 */
function isIgnoredMessage(msg: any): boolean {
  const type = String(msg?.contentType || '').toUpperCase();
  if (type === 'WITHDRAW' || type === 'SYS_HELPER') return true;
  return (
    msg?.isWithdraw === 1 ||
    msg?.isWithdraw === '1' ||
    msg?.isWithdrawn === 1 ||
    msg?.isWithdrawn === '1' ||
    msg?.withdrawn === true ||
    msg?.status === 'withdrawn'
  );
}

/** 是否可自动回复的文本消息 */
function isTextMessage(msg: any): boolean {
  return String(msg?.contentType || 'TEXT').toUpperCase() === 'TEXT' && Boolean(String(msg?.content || '').trim());
}

/** 当前浏览器标签页是否有权执行自动发送：多 Tab 下仅实时通道 Leader 执行 */
function canRunHere(): boolean {
  return !isImTabLeadershipStarted() || isImTabLeader();
}

/** 接管绑定是否仍归属当前登录账号，避免同浏览器切换账号后误用旧绑定 */
function isOwnerSession(session: ImAiTakeoverSession): boolean {
  const uid = getCurrentUserId();
  if (!uid) return false;
  return !session.ownerUserId || session.ownerUserId === uid;
}

/** 仅返回仍处于 L4 且归属当前账号的会话绑定，L1-L3 不参与自动回复 */
function activeL4Binding(key: string): ImAiTakeoverSession | undefined {
  const binding = imAiTakeover.sessions[key];
  if (!binding || binding.level !== 'L4' || !isOwnerSession(binding)) return undefined;
  return binding;
}

/** 校验异步任务手里的绑定是否仍是同一次启动，避免停止后快速重启时旧任务误发 */
function isSameL4Binding(l4: ImAiTakeoverSession): boolean {
  const latest = activeL4Binding(l4.key);
  return Boolean(latest && latest.enabledAt === l4.enabledAt);
}

/** 会话的消息表 session_id（与后端 im_message.session_id 口径一致） */
function getSessionMessageId(session: any): string {
  return String(session?.sessionId || session?.msgSessionId || session?.chatSessionId || sessionPeerId(session) || '');
}

/** 按接管绑定查找 store 里的会话，兼容单聊对端 ID 与会话记录 session_id 两种匹配 */
function findSessionFor(store: any, l4: ImAiTakeoverSession): any | null {
  const target = String(l4.sessionId || '');
  if (!target) return null;
  const list = store.messageList || [];
  const wantGroup = l4.sessionType === 'group';
  return (
    list.find((s: any) => {
      const type = String(s?.type || s?.sessionType || '').toLowerCase();
      const isGroup = type === 'group' || (!type && Boolean(s?.groupId));
      if (type && isGroup !== wantGroup) return false;
      const candidates = [
        getSessionMessageId(s),
        s?.id,
        s?.sessionId,
        s?.msgSessionId,
        s?.chatSessionId,
        sessionPeerId(s),
        s?.groupId,
        s?.toUserId,
        s?.targetUserId,
        s?.fromId,
        s?.fromid,
        s?.userId
      ];
      return candidates.some(c => c != null && String(c) === target);
    }) || null
  );
}

function sessionDisplayName(l4: ImAiTakeoverSession, session?: any): string {
  return String(session?.name || session?.toUserName || l4.sessionName || l4.sessionId || '当前会话');
}

function getLastMessage(session: any): any {
  const list = session?.message;
  return Array.isArray(list) && list.length ? list[list.length - 1] : null;
}

function messagePreview(msg: any): string {
  return String(msg?.content || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function withTimeout<T>(promise: Promise<T>, timeout: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeout);
    promise.then(
      value => {
        window.clearTimeout(timer);
        resolve(value);
      },
      err => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function clearRuntimeTimer(rt: SessionRuntime) {
  if (rt.timer !== null) {
    window.clearTimeout(rt.timer);
    rt.timer = null;
  }
}

/** 清理已停止绑定对应的运行时状态与定时器 */
function cleanupRemovedSessions() {
  for (const [key, rt] of runtimes) {
    if (activeL4Binding(key)) continue;
    clearRuntimeTimer(rt);
    runtimes.delete(key);
  }
}

function scheduleReply(store: any, l4: ImAiTakeoverSession, rt: SessionRuntime) {
  clearRuntimeTimer(rt);
  rt.timer = window.setTimeout(() => {
    rt.timer = null;
    void processPending(store, l4, rt);
  }, REPLY_DEBOUNCE_MS);
}

/** 智能体识别出的待办：写入本机提醒 + 落库到 AI 工作台（失败只告警，不影响聊天回复） */
function handleTodos(l4: ImAiTakeoverSession, name: string, todos: unknown[]) {
  const items = (Array.isArray(todos) ? todos : [])
    .map(todo => (typeof todo === 'string' ? todo : String((todo as any)?.text || '')))
    .map(text => text.trim())
    .filter(Boolean)
    .slice(0, 5);
  for (const text of items) {
    addImAiReminder(l4.sessionId, name, text);
    persistImAiTodo({
      sessionId: l4.sessionId,
      sessionType: l4.sessionType,
      sessionName: name,
      content: text
    }).catch(err => console.warn('[useImAiAutopilot] 待办落库失败:', err));
  }
}

/** 调用智能体生成回复；降级/转人工/低置信返回 null 并记提醒 */
async function requestAgentReply(
  l4: ImAiTakeoverSession,
  session: any,
  incoming: any
): Promise<ImAiAgentRunResult | null> {
  const name = sessionDisplayName(l4, session);
  try {
    const res = await withTimeout(
      runImAiAgent({
        sessionId: l4.sessionId,
        sessionType: l4.sessionType,
        limit: 20,
        // 短幂等键：仅用于本次智能体调用的审计/重放关联，避免超长 sessionId 触发字段长度限制
        requestKey: `l4-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        userRequest: [
          '你是本人的 L4 全权聊天代理，正在代理本人处理当前单聊/群聊。',
          `当前会话：${name}。`,
          `对方最新消息：${messagePreview(incoming)}`,
          '请先读取当前会话上下文，再以本人第一人称直接起草一条可立即发送的回复并放入 draftText 字段。',
          '要求：简洁、礼貌、贴合上下文；不确定的信息明确说明需要确认，不编造事实，不代表本人做未授权承诺。',
          '如消息包含待办、负责人或截止时间，请同时提取到 todos 字段。'
        ].join('\n')
      }),
      AGENT_TIMEOUT_MS,
      'AI 代理回复超时'
    );
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI 代理请求失败';
    addImAiReminder(l4.sessionId, name, `AI 自动回复失败，请人工跟进：${messagePreview(incoming) || msg}`);
    return null;
  }
}

/**
 * 处理某会话的新消息：生成回复 → 校验仍为最新消息 → 敏感检查 → 自动发送。
 * 整个异步过程结束后若期间又有新消息，交由外层的 pending 继续处理。
 */
async function processPending(store: any, l4: ImAiTakeoverSession, rt: SessionRuntime) {
  if (rt.busy) return;
  const pending = rt.pending;
  if (!pending || !isSameL4Binding(l4)) return;
  rt.pending = null;
  rt.busy = true;
  try {
    if (!canRunHere() || !isOwnerSession(l4)) return;
    const session = findSessionFor(store, l4) || pending.session;
    const last = getLastMessage(session);
    if (!last || autopilotMsgKey(last) !== pending.key) return;
    const name = sessionDisplayName(l4, session);
    const incoming = last;
    if (!isTextMessage(incoming)) {
      addImAiReminder(l4.sessionId, name, '收到非文本消息，L4 未自动回复，请人工查看');
      return;
    }
    const res = await requestAgentReply(l4, session, incoming);
    if (!res) return;
    // 待办属于工作处理，即使回复转人工也先把识别出的待办记录下来
    if (Array.isArray(res.todos) && res.todos.length) {
      handleTodos(l4, name, res.todos);
    }
    // 校验接管在生成期间未停止、未被切换账号，且当前页仍具备发送权限
    if (!isSameL4Binding(l4) || !canRunHere()) return;
    const draft = String(res.draftText || '').trim();
    if (!res.success || res.autoSend !== false || res.degraded || res.handoff || res.lowConfidence || !draft) {
      addImAiReminder(
        l4.sessionId,
        name,
        `AI 未能自动回复，请人工跟进：${messagePreview(incoming) || res.handoffReason || '低置信度'}`
      );
      return;
    }
    // 生成期间用户可能已手动回复或又收到新消息：放弃过期回复，避免答非所问
    const latest = getLastMessage(findSessionFor(store, l4) || session);
    if (!latest || autopilotMsgKey(latest) !== pending.key) return;
    // 发送前再做一次敏感检查，命中拦截则转为人工提醒，绝不自动外发
    try {
      const check = await withTimeout(checkImAiSensitive(draft), SENSITIVE_TIMEOUT_MS, '敏感检查超时');
      if (check.blocked) {
        addImAiReminder(
          l4.sessionId,
          name,
          `AI 回复被敏感检查拦截（${check.reasons.join('、') || '命中规则'}），请人工处理`
        );
        return;
      }
    } catch {
      addImAiReminder(l4.sessionId, name, 'AI 回复发送前检查失败，请人工处理');
      return;
    }
    if (!isSameL4Binding(l4) || !canRunHere()) return;
    try {
      // 复用现有 store 发送逻辑（占位、服务端回填、会话最后消息更新），指定目标会话避免切走用户当前会话
      await store.sendMessageAction(
        { content: draft, contentType: 'TEXT' },
        {
          sessionId: getSessionMessageId(session) || l4.sessionId,
          sessionType: l4.sessionType
        }
      );
    } catch (err) {
      console.warn('[useImAiAutopilot] 自动发送回复失败:', err);
      addImAiReminder(l4.sessionId, name, `AI 自动回复发送失败，请人工处理：${draft.slice(0, 80)}`);
    }
  } finally {
    rt.busy = false;
    // 处理期间若又收到新消息，继续处理最新一条
    if (rt.pending && isSameL4Binding(l4)) {
      scheduleReply(store, l4, rt);
    }
  }
}

/** L2-L4 接管会话的 @我 提醒：只扫描已启动接管的会话，不会扫描未接管会话 */
function scanMentionReminders(store: any) {
  const activeMentionKeys = new Set<string>();
  for (const binding of Object.values(imAiTakeover.sessions)) {
    if (binding.level === 'L1' || !isOwnerSession(binding)) continue;
    activeMentionKeys.add(binding.key);
    const session = findSessionFor(store, binding);
    const mention = Number(session?.mentionUnread || 0);
    const seen = mentionSeen.get(binding.key);
    mentionSeen.set(binding.key, mention);
    // 只在首次观察到已有@、或 @未读数新增时写入提醒；计数不变时不重复补回用户已移除的提醒
    if (mention <= 0 || (seen !== undefined && mention <= seen)) continue;
    const name = sessionDisplayName(binding, session);
    addImAiReminder(binding.sessionId, name, `${name} 有人@我，请及时查看`);
  }
  for (const key of Array.from(mentionSeen.keys())) {
    if (!activeMentionKeys.has(key)) mentionSeen.delete(key);
  }
}

/** 扫描所有会话接管绑定：L4 纳入自动回复队列，L2-L4 同步 @我 提醒 */
function scanSessions(store: any) {
  cleanupRemovedSessions();
  scanMentionReminders(store);
  const activeKeys = new Set<string>();
  for (const key of Object.keys(imAiTakeover.sessions)) {
    const l4 = activeL4Binding(key);
    if (!l4) continue;
    activeKeys.add(key);
    const session = findSessionFor(store, l4);
    if (!session) continue;
    const last = getLastMessage(session);
    const lastKey = autopilotMsgKey(last);
    let rt = runtimes.get(key);
    const bindingEnabledAt = Number(l4.enabledAt) || 0;
    // 绑定被停止后在同会话快速重启：旧运行时已失效，清掉定时器并按新绑定重建基线
    if (rt && rt.bindingEnabledAt !== bindingEnabledAt) {
      clearRuntimeTimer(rt);
      runtimes.delete(key);
      rt = undefined;
    }
    if (!rt) {
      // 首次观察：只把启动接管之前已有的最后一条消息作为基线，启动后到达的新消息才触发
      const trackedAt = Math.max(engineStartedAt, bindingEnabledAt);
      const ts = last ? msgTime(last) : 0;
      const baselineKey = last && ts && ts > trackedAt ? '' : lastKey;
      rt = {
        bindingEnabledAt,
        trackedAt,
        seenKey: baselineKey,
        timer: null,
        busy: false,
        pending: null
      };
      runtimes.set(key, rt);
    }
    if (!last) continue;
    if (lastKey === rt.seenKey) continue;
    rt.seenKey = lastKey;
    // 本人消息（含 L4 自动发送回显）：若还有待发自动回复，说明本人已手动介入，直接取消
    if (isSelfMessage(last)) {
      if (rt.pending) {
        rt.pending = null;
        clearRuntimeTimer(rt);
      }
      continue;
    }
    if (isIgnoredMessage(last)) continue;
    // 历史消息回填/补拉的时间早于接管跟踪起点，不自动回复
    const ts = msgTime(last);
    if (ts && ts < rt.trackedAt) continue;
    // 多 Tab Follower 只更新 seenKey 基线，不实际发送
    if (!canRunHere() || !isOwnerSession(l4)) continue;
    rt.pending = { key: lastKey, msg: last, session };
    scheduleReply(store, l4, rt);
  }
  // 兼容单个会话对象被替换的场景，其余已清理 runtime 均不在 activeKeys
  for (const key of Array.from(runtimes.keys())) {
    if (!activeKeys.has(key)) runtimes.delete(key);
  }
}

/** 构造监听签名：只依赖已接管会话的等级/末条消息/@我未读数，避免深度监听整个消息列表带来性能开销 */
function buildSignature(store: any): string {
  const bindings = Object.values(imAiTakeover.sessions);
  if (!bindings.length) return '';
  return bindings
    .map(binding => {
      const session = findSessionFor(store, binding);
      const msgs = session?.message;
      const last = Array.isArray(msgs) && msgs.length ? msgs[msgs.length - 1] : null;
      return `${binding.key}#${binding.level}#${binding.enabledAt}#${Number(session?.mentionUnread || 0)}#${Array.isArray(msgs) ? msgs.length : 0}#${autopilotMsgKey(last)}#${last?.mine ? 1 : 0}#${last?.status || ''}`;
    })
    .join('|');
}

/** 启动按会话 AI 接管后台引擎（幂等），由 useImBootstrap 在 IM 引导阶段调用 */
export function startImAiAutopilot(): void {
  if (stopWatcher) return;
  const store = useSystemDesignStore();
  engineStartedAt = Date.now();
  stopWatcher = watch(
    () => buildSignature(store),
    () => scanSessions(store),
    { immediate: true, flush: 'post' }
  );
}

/** 停止按会话 AI 接管后台引擎并清理全部定时器（登出/重置 IM 时调用） */
export function stopImAiAutopilot(): void {
  stopWatcher?.();
  stopWatcher = null;
  for (const rt of runtimes.values()) clearRuntimeTimer(rt);
  runtimes.clear();
  mentionSeen.clear();
  engineStartedAt = 0;
}
