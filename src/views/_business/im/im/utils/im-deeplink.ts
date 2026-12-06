/**
 * IM 深链协议
 *
 * 二维码 / 外链统一两种形态：
 * 1) Web：/wecom?sessionId={id}&type=friend|group&from=qr
 * 2) 自定义：flowengine-im:user:{id} 或 flowengine-im:group:{id}
 */
export type ImDeepLinkChatType = 'friend' | 'group';

export interface ImDeepLinkTarget {
  sessionId: string;
  chatType: ImDeepLinkChatType;
  from?: string;
}

const CUSTOM_RE = /^flowengine-im:(user|group|friend):([^/?#\s]+)$/i;

/** 生成用户二维码内容（优先可被手机相机直接打开的 Web 路径） */
export function buildImUserQrContent(userId: string, origin?: string): string {
  const id = String(userId || '').trim();
  if (!id) return '';
  const base = (origin || (typeof window !== 'undefined' ? window.location.origin : '') || '').replace(/\/$/, '') || '';
  const path = `/wecom?sessionId=${encodeURIComponent(id)}&type=friend&from=qr`;
  return base ? `${base}${path}` : path;
}

/** 生成自定义协议（应用内扫描器 / 调试） */
export function buildImCustomScheme(sessionId: string, chatType: ImDeepLinkChatType = 'friend'): string {
  const id = String(sessionId || '').trim();
  if (!id) return '';
  const kind = chatType === 'group' ? 'group' : 'user';
  return `flowengine-im:${kind}:${id}`;
}

/**
 * 生成群邀请落地链接（20261206-chenweihua）。
 * 落地页 /wecom 读取 inviteToken 后弹出「加入群聊」确认框，确认即调接口入群。
 * hash 路由部署时真实路径必须放在 # 之后，否则刷新会落到根路由丢参数。
 */
export function buildGroupInviteLink(token: string, origin?: string): string {
  const t = String(token || '').trim();
  if (!t) return '';
  const base = (origin || (typeof window !== 'undefined' ? window.location.origin : '') || '').replace(/\/$/, '');
  const query = `/wecom?inviteToken=${encodeURIComponent(t)}`;
  const hashMode = typeof window !== 'undefined' && window.location.hash.startsWith('#/');
  const path = hashMode && !origin ? `/#${query}` : query;
  return base ? `${base}${path}` : path;
}

/** 解析任意深链字符串 / URL / 当前 location */
export function parseImDeepLink(raw?: string | null): ImDeepLinkTarget | null {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  if (!text) return null;

  // 1) 自定义协议
  const custom = text.match(CUSTOM_RE);
  if (custom) {
    const kind = custom[1].toLowerCase();
    return {
      sessionId: decodeURIComponent(custom[2]),
      chatType: kind === 'group' ? 'group' : 'friend',
      from: 'scheme'
    };
  }

  // 2) URL / 相对路径
  try {
    const url =
      text.startsWith('http') || text.startsWith('/')
        ? new URL(text, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
        : null;
    if (url) {
      const sessionId = url.searchParams.get('sessionId') || url.searchParams.get('userId') || '';
      const typeRaw = (url.searchParams.get('type') || 'friend').toLowerCase();
      const imParam = url.searchParams.get('im');
      if (imParam) {
        const nested = parseImDeepLink(imParam);
        if (nested) return { ...nested, from: url.searchParams.get('from') || nested.from || 'qr' };
      }
      if (sessionId && (url.pathname.includes('/wecom') || url.searchParams.has('sessionId'))) {
        return {
          sessionId: String(sessionId),
          chatType: typeRaw === 'group' ? 'group' : 'friend',
          from: url.searchParams.get('from') || undefined
        };
      }
    }
  } catch {
    /* ignore */
  }

  return null;
}

/** 从当前浏览器地址解析（含 hash 里的自定义协议） */
export function parseImDeepLinkFromLocation(loc: Location = window.location): ImDeepLinkTarget | null {
  const fromSearch = parseImDeepLink(`${loc.pathname}${loc.search}`);
  if (fromSearch) return fromSearch;

  const hash = (loc.hash || '').replace(/^#/, '');
  if (hash) {
    const fromHash = parseImDeepLink(hash) || parseImDeepLink(`/${hash}`);
    if (fromHash) return fromHash;
  }

  const im = new URLSearchParams(loc.search).get('im');
  if (im) return parseImDeepLink(im);

  return null;
}
