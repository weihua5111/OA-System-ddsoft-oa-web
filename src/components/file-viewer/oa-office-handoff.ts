/**
 * 20261113-chenweihua：oa-office 启动上下文的「标签页内交递」通道。
 *
 * <p><b>为什么从 URL query 搬到 sessionStorage</b>：iframe 地址原先要把 fileId、
 * fileName、mode、definitionId、procVersion、stepId、modelKey、instId、apiBase 和
 * 一次性 token 全部拼进 query —— 这些值会留在浏览器历史、被用户复制的链接带走、
 * 出现在 Referer 里，同页任何脚本也都能读到。改成「地址栏只留一个随机交递号，
 * 内容放 sessionStorage」之后，URL 只剩 {@code ?embedded=1&h=<id>}，
 * 业务上下文与凭证都不再出现在地址上。</p>
 *
 * <p><b>为什么 sessionStorage 够用</b>：编辑器 iframe 与本页同源，同源嵌套上下文
 * 共用同一个 sessionStorage（按顶层标签页分区），宿主写入、iframe 读取天然互通，
 * 且只随本标签页存活、不落盘。隐私模式等拿不到存储时 {@link writeOaStartContext}
 * 返回空串，调用方退回旧的 query 拼法 —— 桥接层两套都认，不会因存储不可用打不开文档。</p>
 *
 * <p><b>为什么读完不删</b>：iframe 内部 reload（重试、编辑器自刷新、浏览器恢复标签页）
 * 之后还要靠同一条记录重新启动，删掉就变成「缺 fileId」。改用 TTL + 限量清扫：
 * 宿主每次写入顺手回收过期/超量记录，长会话也不会越积越多。</p>
 */

/** 交递记录的存储键前缀，键 = 前缀 + 交递号 */
const KEY_PREFIX = 'oa-office:start:';
/** 记录寿命：超过这个时间还没被编辑器读走，就一定属于已关闭的旧标签页 */
const TTL_MS = 8 * 60 * 60 * 1000;
/** 单标签页最多保留的记录数，防止反复重试把 sessionStorage 塞满 */
const MAX_RECORDS = 50;

/** 编辑器启动上下文：宿主写入、桥接层读取 */
export interface OaOfficeStartContext {
  /** 文件 ID（fe_file_manager 主键），桥接层据此读写文档 */
  fileId: string;
  /** 文件后缀：docx / xlsx / pptx，桥接层用它决定同后缀才覆盖原记录 */
  fileType: string;
  /** 展示名，桥接层用来拼下载名与保存名 */
  fileName?: string;
  /** 启动模式：edit 编辑 / view 只读 / fill 流程填写 */
  mode?: 'edit' | 'view' | 'fill';
  /** 流程上下文：字段权限与已填值按这四项定位 */
  definitionId?: string;
  procVersion?: string;
  stepId?: string;
  /** 表单模型标识，桥接层只在排查时透出，不参与请求 */
  modelKey?: string;
  instId?: string;
  /** 后端前缀（/dev-api 或 /prod-api），桥接层用它发请求 */
  apiBase?: string;
  /** 一次性访问令牌，读完即由桥接层消费，不进 URL、不进历史 */
  token?: string;
  /**
   * 20261128-chenweihua：宿主已经取好的文档字节（同源 blob: 地址）。
   * 桥接层优先用它，不再按 fileId 下一份 —— 同一份文件下载两遍会白等一遍。
   */
  bytesUrl?: string;
  /** 写入时刻，用于 TTL 清扫 */
  at: number;
}

/** sessionStorage 可能被隐私模式或组织策略禁用，所有读写都必须能安全失败 */
function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function makeId(): string {
  try {
    // crypto.randomUUID 在非安全上下文（http 内网地址）下不可用，必须留兜底
    if (window.crypto?.randomUUID) return window.crypto.randomUUID().replace(/-/g, '');
  } catch {
    /* 落到下面的兜底实现 */
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** 清扫过期与超量记录；失败不影响写入本身 */
function sweep(store: Storage, now: number) {
  try {
    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && key.startsWith(KEY_PREFIX)) keys.push(key);
    }
    if (keys.length >= MAX_RECORDS) {
      // 键里没有时间信息，按记录自带的 at 排序，先丢最旧的
      const dated = keys.map(key => {
        let at = 0;
        try {
          at = Number(JSON.parse(store.getItem(key) || '{}').at) || 0;
        } catch {
          at = 0;
        }
        return { key, at };
      });
      dated.sort((a, b) => a.at - b.at);
      dated.slice(0, dated.length - MAX_RECORDS + 1).forEach(item => store.removeItem(item.key));
      return;
    }
    keys.forEach(key => {
      try {
        const at = Number(JSON.parse(store.getItem(key) || '{}').at) || 0;
        if (!at || now - at > TTL_MS) store.removeItem(key);
      } catch {
        // 解析不了的记录一定是坏数据，直接清掉
        store.removeItem(key);
      }
    });
  } catch {
    /* 清扫失败只是多留几条记录，不能阻断本次打开 */
  }
}

/**
 * 写入一份启动上下文，返回交递号。
 *
 * <p>返回空串表示存储不可用，调用方必须退回旧的 query 拼法 ——
 * 不能因为写不进去就让文档打不开。</p>
 */
export function writeOaStartContext(ctx: Omit<OaOfficeStartContext, 'at'>): string {
  const store = storage();
  if (!store) return '';
  const id = makeId();
  const record: OaOfficeStartContext = { ...ctx, at: Date.now() };
  try {
    sweep(store, record.at);
    store.setItem(KEY_PREFIX + id, JSON.stringify(record));
    return id;
  } catch {
    // 配额满（上一次超量写入没清掉）时退化为无交递，旧路径仍可打开
    return '';
  }
}

/** 主动回收：仅用于宿主明确知道这份上下文再也用不到时（如切到别的文件） */
export function clearOaStartContext(id: string) {
  if (!id) return;
  try {
    storage()?.removeItem(KEY_PREFIX + id);
  } catch {
    /* 记录会随标签页关闭自动消失，清理失败无需上报 */
  }
}
