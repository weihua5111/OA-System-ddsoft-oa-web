/**
 * 20261025-chenweihua：OnlyOffice 可用性 —— 只问后台，不让浏览器直连 DS 探活。
 *
 * <p><b>为什么要有这一层</b>：全局切换的口径是「启用了 OnlyOffice 就走 OnlyOffice，
 * 没启用就走原来的预览链」。要判断「现在该不该走 OnlyOffice」，需要知道三件事：
 * 配置上开没开、DS 现在活不活着、哪些扩展名归它管。这三件事都在后台，
 * 所以只问后台一次即可，不该让每个浏览器标签页各自去 ping DS。</p>
 *
 * <p><b>为什么不可用时的缓存更长</b>：DS 挂掉时，探活要等一个超时才返回。
 * 如果每次打开文件都同步一次，用户会先白等一个超时才看到「回退到原预览」。
 * 所以失败结论缓存 10 分钟，期间直接走原预览链，不再重复探活。</p>
 */
import { ref } from 'vue';
import { fetchOfficeEngineStatus, fetchOfficeFilePermission } from '@/service/api/office/preview';
import type { OfficeFilePermission } from '@/service/api/office/preview';
import { getToken } from '@/store/modules/auth/shared';
import { sseBus } from '@/utils/sse';

/** 可用时的缓存时长 */
const TTL_OK_MS = 5 * 60_000;
/**
 * 不可用时的缓存时长。
 *
 * <p>20261025-chenweihua：从 10 分钟缩短到 15 秒。
 * 【为什么】原来是 10 分钟 —— 那意味着「DS 修好之后，用户最长要等 10 分钟才能用上」，
 * 期间他看到的还是旧方案（kkFileView 之类），完全看不出 DS 已经恢复。
 * 而后端探活本身只要 2 秒超时、正常是毫秒级，15 秒完全够用。</p>
 */
const TTL_BAD_MS = 15_000;

/**
 * 20261025-chenweihua：本地结论的「新鲜期」。
 *
 * <p><b>为什么要它</b>：后台自己对探活结果缓存 30 秒，所以「每 30 秒问一次后台」
 * 几乎不花钱（多数时候命中后台缓存）。而本地结论放 5 分钟的问题是：
 * 这 5 分钟里后台可能已经把引擎判成不可用（或者已经恢复），前端却拿着旧结论
 * 继续往 OnlyOffice 送 / 继续把用户挡在门外。</p>
 *
 * <p>改成「本地结论超过 30 秒就在下次打开时重新问后台」，
 * 前端的判断就始终贴着后台的真实状态走，不会出现
 * 「后台早就不用了，前端还在往 OnlyOffice 送」这种漂移。</p>
 */
const STALE_AFTER_MS = 30_000;

type Status = 'unknown' | 'ok' | 'bad';

/**
 * 20261025-chenweihua：<b>这几个状态必须是 ref，不能是普通变量。</b>
 *
 * <p><b>为什么</b>：消费方 {@code CascadeFilePreviewModal} 里
 * {@code canOnlyOffice / showOnlyOffice} 是 {@code computed}。
 * computed 只在「它读过的响应式依赖」发生变化时才重新求值 ——
 * 如果这里的 {@code status} 是普通 {@code let}，Vue 根本不知道它变了，
 * 于是 {@code showOnlyOffice} 会一直拿着「同步之前算出来的 false」这个缓存值，
 * 模板永远不渲染 {@code OnlyOfficePreview}。</p>
 *
 * <p><b>曾经的现场</b>：控制台 {@code [文件预览·通道]} 打出
 * {@code OnlyOffice:{可用:true, 该类型归它管:true}} 但
 * {@code 通道:'open-file-viewer'} —— 因为日志函数直接读普通变量（读到新值），
 * 而模板走 computed（读到旧缓存值）。两者不一致，就是这里的锅。</p>
 *
 * <p>改成 ref 之后：同步成功 → {@code status.value = 'ok'} → computed 依赖变化
 * → 立即重算 → 模板切到 OnlyOffice。</p>
 */
const status = ref<Status>('unknown');
const expireAt = ref(0);
/** 上一次真正拿到后台结论的时刻（毫秒）；0 表示从来没有过结论 */
const syncedAt = ref(0);
let syncedOnce = false;
let syncing: Promise<boolean> | null = null;

/** 归 OnlyOffice 管的扩展名（来自后台配置，前端不另写一份清单） */
const editableTypes = ref<string[]>([]);
const viewableTypes = ref<string[]>([]);

/** 不可用的原因，用于给用户/排查用 */
const lastMessage = ref('');

/**
 * 20261025-chenweihua：前端侧的紧急开关。
 *
 * <p>后端的 {@code flowengine.onlyoffice.enabled} 已经能关掉整套能力；
 * 这个环境变量是给「只想临时停用、不想改后端配置并重启」的场景用的，
 * 口径与既有的 {@code VITE_OPEN_FILE_VIEWER_ENABLED} 一致。</p>
 */
export function isOnlyOfficeEnabledByEnv(): boolean {
  const flag = import.meta.env.VITE_ONLYOFFICE_ENABLED;
  return flag !== 'N' && flag !== 'false';
}

/**
 * 20261025-chenweihua：OnlyOffice 当前是否可用。
 *
 * <p>同步完成前一律返回 false：不知道能不能用的时候，
 * 让用户走原来的预览链（一定有结果），比把它推到 OnlyOffice 再报错要好。</p>
 */
export function isOnlyOfficeLikelyAvailable(): boolean {
  if (!isOnlyOfficeEnabledByEnv()) return false;
  if (status.value === 'bad' && Date.now() < expireAt.value) return false;
  if (status.value === 'ok' && Date.now() < expireAt.value) return true;
  // 已同步过但缓存过期：沿用上次结论，不主动狂探
  if (syncedOnce && status.value === 'bad') return false;
  if (syncedOnce && status.value === 'ok') return true;
  return false;
}

/** 20261025-chenweihua：不可用的原因（排查用） */
export function getOnlyOfficeUnavailableReason(): string {
  return lastMessage.value;
}

/**
 * 20261025-chenweihua：某个文件是否归 OnlyOffice 管。
 *
 * <p>扩展名清单来自后台的 {@code flowengine.onlyoffice.edited-docs / viewed-docs}，
 * 前端不硬编码 —— 两份清单必然漂移，漂移的表现是「某个格式配置里已禁用，
 * 前端却仍然往 OnlyOffice 送，结果打不开」。</p>
 */
export function isOnlyOfficePreviewable(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  const ext = fileName.slice(idx + 1).toLowerCase();
  if (!ext) return false;
  return editableTypes.value.includes(ext) || viewableTypes.value.includes(ext);
}

/**
 * 20261025-chenweihua：某个文件是否<b>可编辑</b>（而不只是可查看）。
 *
 * <p>可查看的格式比可编辑的多（比如 pdf 只能看）。
 * 「编辑」入口只对可编辑的类型开放，否则用户点进去发现改不了，体验更差。</p>
 */
export function isOnlyOfficeEditable(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  const ext = fileName.slice(idx + 1).toLowerCase();
  if (!ext) return false;
  return editableTypes.value.includes(ext);
}

/**
 * 20261025-chenweihua：查当前用户对某文件的权限（可查看 / 可编辑）。
 *
 * <p><b>为什么要有这层缓存</b>：权限每开一次预览都要问一次后台，
 * 而同一个文件在弹窗里可能被反复打开（切编辑模式、失败重试），
 * 每次都打一次接口没有必要。缓存 30 秒 —— 短到权限刚被收回就能生效，
 * 长到够覆盖一次预览会话内的重复查询。</p>
 *
 * <p>权限判定本身在后端（{@code /fe/file/office/status}），
 * 前端只负责拿结果决定「编辑」入口显不显示；真正把只读落死的是
 * 后端下发给 DS 的 {@code document.permissions.edit}。</p>
 */
const PERMISSION_TTL_MS = 30_000;
const permissionCache = new Map<string, { data: OfficeFilePermission; expireAt: number }>();

export async function fetchOfficePermission(fileId: string | number): Promise<OfficeFilePermission | null> {
  const key = String(fileId);
  const cached = permissionCache.get(key);
  if (cached && Date.now() < cached.expireAt) return cached.data;

  try {
    const data = await fetchOfficeFilePermission(fileId);
    permissionCache.set(key, { data, expireAt: Date.now() + PERMISSION_TTL_MS });
    return data;
  } catch {
    // 查不到权限时返回 null：调用方按「不给编辑入口」处理，不阻断预览本身
    permissionCache.delete(key);
    return null;
  }
}

/** 20261025-chenweihua：清空权限缓存（退出登录 / 切换用户时调用） */
export function clearOfficePermissionCache(): void {
  permissionCache.clear();
}

/**
 * 20261025-chenweihua：从后台同步 OnlyOffice 状态（唯一探活入口）。
 *
 * <p>只在登录后调用；未登录时直接标记为不可用，不去打接口。</p>
 *
 * @param force true 时忽略缓存强制重新同步
 */
export async function syncOnlyOfficeStatusFromBackend(force = false): Promise<boolean> {
  if (!isOnlyOfficeEnabledByEnv()) {
    status.value = 'bad';
    lastMessage.value = '前端开关已关闭 OnlyOffice';
    expireAt.value = Date.now() + TTL_BAD_MS;
    syncedOnce = true;
    return false;
  }
  // 20261025-chenweihua：缓存命中条件加一条「结论还新鲜」。
  // 【为什么】本地结论放 5 分钟时，后台早就把引擎状态改了，前端却还在用旧结论 ——
  //   表现就是「后台说 DS 不可用，用户打开文件却还是被推进 OnlyOffice」或反之。
  //   后台自己缓存 30 秒，所以最多 30 秒问一次，成本可以忽略。
  if (!force && syncedOnce && Date.now() < expireAt.value && Date.now() - syncedAt.value < STALE_AFTER_MS) {
    return status.value === 'ok';
  }
  if (syncing) return syncing;

  // 20261005-chenweihua：必须读内存令牌，不能读 localStorage —— 登录页上误判为已登录
  // 会带着 401 反复请求，最后被 onError 硬刷新到 /login，形成刷新死循环。
  const token = getToken();
  if (!token) {
    // 20261025-chenweihua-改：不再把「令牌还没就绪」当成「引擎不可用」并锁死 15 秒。
    // 【为什么这是「明明做了 OnlyOffice 优先，打开的却不是 OnlyOffice」的元凶之一】
    //   登录后的头一两秒里，内存令牌可能还没写进来。原实现此时会：
    //   syncedOnce=true + 15 秒 TTL + 状态仍是 'unknown'
    //   ⇒ isOnlyOfficeLikelyAvailable() 恒 false，且接下来 15 秒内的每次打开
    //     都会直接命中缓存早退、不再问后台 ⇒ 文件全部落到旧预览链。
    // 【现在】不写缓存、不标记已同步：只是这一次不用 OnlyOffice，
    //   下次打开立刻重新问后台。
    lastMessage.value = '登录态未就绪，稍后重试';
    syncedOnce = false;
    expireAt.value = 0;
    return false;
  }

  syncing = (async () => {
    try {
      // 20261025-chenweihua：本地已知「不可用」时，这次同步强制穿透缓存去问后台。
      // 【为什么】用户正要打开文件 —— 这是最该确认真实状态的时机。
      //   如果 DS 恰好在缓存期内被修好，不穿透的话用户会拿到旧的「不可用」，
      //   明明已经能用了却还在走原方案。穿透最多多花 2 秒（探活超时），
      //   换来的是「点了就能用」。
      const shouldRefresh = status.value === 'bad';
      const data = await fetchOfficeEngineStatus(shouldRefresh);
      const enabled = data?.enabled !== false && data?.enabled !== 'false';
      const available = Boolean(data?.available);

      editableTypes.value = (data?.editableTypes ?? []).map(item => String(item).toLowerCase().replace(/^\./, ''));
      viewableTypes.value = (data?.viewableTypes ?? []).map(item => String(item).toLowerCase().replace(/^\./, ''));
      lastMessage.value = data?.message ?? '';
      syncedAt.value = Date.now();

      if (!enabled || !available) {
        status.value = 'bad';
        expireAt.value = Date.now() + TTL_BAD_MS;
        syncedOnce = true;
        return false;
      }
      status.value = 'ok';
      expireAt.value = Date.now() + TTL_OK_MS;
      syncedOnce = true;
      return true;
    } catch {
      // 20261025-chenweihua-改：状态接口请求失败 ≠ 引擎不可用。
      // 【为什么】接口失败（网络抖动、后端重启）与「DS 挂了」是两回事。
      //   原实现一律写 status='bad' 并缓存 15 秒 ⇒ 这 15 秒里所有文件都走旧预览链，
      //   而且界面上看不出是「接口没通」还是「DS 真挂了」。
      // 【现在】沿用上一次结论（'ok' 就继续 'ok'）；本来就没有结论时保持 'unknown'，
      //   并且不写缓存 —— 下次打开会重新问后台。
      lastMessage.value = 'OnlyOffice 状态接口请求失败';
      if (status.value === 'ok') {
        syncedAt.value = Date.now();
        expireAt.value = Date.now() + TTL_OK_MS;
        return true;
      }
      status.value = 'unknown';
      syncedOnce = false;
      expireAt.value = 0;
      return false;
    } finally {
      syncing = null;
    }
  })();

  return syncing;
}

/**
 * 20261025-chenweihua：强制向后台要一次真实的引擎状态。
 *
 * <p>后端会在收到 {@code refresh=true} 时跳过缓存、真去打一次 DS 健康检查。
 * 用途：用户明确表示「我刚把 DS 修好了」这类场景，以及排查
 * 「明明 DS 已经可用，前端却说不可用」。</p>
 */
export async function refreshOnlyOfficeStatus(): Promise<boolean> {
  return syncOnlyOfficeStatusFromBackend(true);
}

/**
 * 20261025-chenweihua：订阅后端推送的引擎状态变化。
 *
 * <p><b>为什么需要</b>：后端有一个后台探活线程，DS 的可用状态一变就通过 SSE 广播。
 * 前端收到后立即更新本地状态 —— 于是「DS 被修好」这件事，
 * 用户不用等缓存过期，也不用手动刷新页面，下一次打开文件就直接用上。</p>
 *
 * <p><b>为什么不清缓存而是直接改状态</b>：收到推送说明后台刚刚确认过，
 * 那就是最新结论，本地这份「不可用」的旧结论必须立刻作废。</p>
 */
function subscribeEngineStatusPush(): void {
  sseBus.on('onlyoffice-status', payload => {
    const data = payload as { available?: boolean; message?: string } | null;
    if (!data || typeof data.available !== 'boolean') return;

    const available = data.available;
    lastMessage.value = data.message ?? '';
    status.value = available ? 'ok' : 'bad';
    syncedOnce = true;
    expireAt.value = Date.now() + (available ? TTL_OK_MS : TTL_BAD_MS);
  });
}

subscribeEngineStatusPush();
