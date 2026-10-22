/**
 * 已读回执微批合批器
 *
 * 背景：每条自己发出的消息都挂一个 MessageReadReceipt，组件在 onMounted 里各拉一次
 * GET /fe/im/message/readInfo。MessageArea 的 DOM 渲染窗口是 80 条，一屏就是 25~30 个
 * 并发请求；浏览器对同一域只有 6 条 HTTP/1.1 连接，readInfo 把连接占满后，
 * 排在后面的 history 等请求拿不到连接，10s 到点被 axios abort，
 * 页面上就刷出「请求超时（10s）：GET /fe/im/message/history / readInfo」。
 *
 * 后端这个接口一直支持批量（ids 逗号分隔，上限 200，返回带 msgId 的扁平 ReadRecord[]），
 * 所以这里只做客户端合批：把同一小窗口内挂载的 msgId 攒成一次请求，再按 msgId 归位分发。
 * 谁调用、什么时候调用都不用改，展示语义与逐条请求时完全一致。
 */
import { getMsgReadInfo } from '@/service/api/im-message';
import type { ReadRecord } from '../types/im';

/** 收集窗口：这段时间内挂载的组件共用一次请求，窗口结束立即发批 */
const COLLECT_WINDOW_MS = 50;

/**
 * 单批上限：后端 MAX_READ_INFO_BATCH 是 200，超出会被静默截断（多余 ids 直接没有记录），
 * 留一半余量，避免将来 DOM 窗口调大后悄悄丢数据。
 */
const CHUNK_SIZE = 100;

/** 待收集的 msgId（保持挂载顺序，便于同批内稳定分发） */
const queue: string[] = [];

/** msgId → 本轮的完成回调，flush 时快照后即删除，新挂载的下一轮重新登记 */
const resolvers = new Map<string, (records: ReadRecord[]) => void>();

/** msgId → 在途 Promise：同一 msgId 复用，既不重复请求，也不会出现两个 waiter 抢一份结果 */
const inflight = new Map<string, Promise<ReadRecord[]>>();

let flushTimer: ReturnType<typeof setTimeout> | null = null;

/** 兼容 request 平铺结果（{ data } 里的数组）与直接返回数组两种形状 */
function extractRecords(res: unknown): ReadRecord[] {
  if (Array.isArray(res)) return res as ReadRecord[];
  const data = (res as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as ReadRecord[]) : [];
}

/** 把扁平记录按 msgId 分组，后端每条记录都自带 msgId，不依赖返回顺序 */
function groupByMsgId(records: ReadRecord[], chunk: string[]): Map<string, ReadRecord[]> {
  const grouped = new Map<string, ReadRecord[]>();
  // 预置空数组：未读、或后端判定无权限（非会话参与者）而跳过的消息，都得到「无人已读」
  for (const msgId of chunk) grouped.set(msgId, []);
  for (const record of records) {
    const bucket = grouped.get(String(record?.msgId ?? ''));
    if (bucket) bucket.push(record);
  }
  return grouped;
}

async function flush(): Promise<void> {
  flushTimer = null;
  const ids = queue.splice(0, queue.length);
  if (ids.length === 0) return;

  const batch = new Map<string, (records: ReadRecord[]) => void>();
  for (const msgId of ids) {
    const done = resolvers.get(msgId);
    if (done) {
      batch.set(msgId, done);
      resolvers.delete(msgId);
    }
  }

  // createFlatRequest 会把 HTTP 失败（含超时）resolve 成 { data: null, error } 而不 throw，
  // 所以下面的 catch 只兜意外；两种情况都按「无人已读」处理，
  // 与合批前一致：组件拿到空数组显示未读，错误提示由全局拦截器统一弹（合批后整轮只弹一次）。
  try {
    for (let offset = 0; offset < ids.length; offset += CHUNK_SIZE) {
      const chunk = ids.slice(offset, offset + CHUNK_SIZE);
      let records: ReadRecord[] = [];
      try {
        // 分片刻意串行发：一次窗口里攒出多片说明消息量异常大，
        // 并发发等于把刚消掉的请求风暴又造回来（正常量下只会有一片）。
        // eslint-disable-next-line no-await-in-loop
        records = extractRecords(await getMsgReadInfo({ msgIds: chunk }));
      } catch (error) {
        console.error('[im] 批量获取已读回执失败:', error);
      }

      const grouped = groupByMsgId(records, chunk);
      for (const msgId of chunk) {
        inflight.delete(msgId);
        batch.get(msgId)?.(grouped.get(msgId) ?? []);
      }
    }
  } finally {
    // 兜底清扫：Promise 重复 resolve 是空操作，所以这里无条件把整批再过一遍，
    // 万一上面的分组/分发抛异常，waiter 也不会永远挂起（组件会卡在「加载中」）。
    for (const [msgId, done] of batch) {
      inflight.delete(msgId);
      done([]);
    }
  }
}

/**
 * 取一条消息的已读人列表（合批后按 msgId 归位）。
 * 失败、超时、后端跳过都返回空数组，调用方无需 catch。
 */
export function loadReaders(msgId: string): Promise<ReadRecord[]> {
  const existing = inflight.get(msgId);
  if (existing) return existing;

  const promise = new Promise<ReadRecord[]>(resolve => {
    resolvers.set(msgId, resolve);
    queue.push(msgId);
    if (flushTimer === null) flushTimer = setTimeout(flush, COLLECT_WINDOW_MS);
  });

  inflight.set(msgId, promise);
  return promise;
}
