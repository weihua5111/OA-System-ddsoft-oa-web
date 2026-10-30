/**
 * 协作帧「readonly → unlocked」的完整链路回归。
 *
 * 20261006-chenweihua
 *
 * 要防的是「永久卡在只读」：占用者拿到 readonly 后，自己写不了这一页，
 * 于是永远等不到 ack 来解除 —— 只有服务端主动广播 unlocked 才能恢复。
 * 这条链路一旦断掉，用户表现是「对方早就关掉页面了，我这边还是灰的」，
 * 而且没有任何自愈路径（刷新前无法恢复）。
 *
 * 这里用假 WebSocket 打通真实链路：构造帧 → 断言只读标记与补发行为，
 * 而不是只测 bus 的单个函数 —— 断点恰恰在「帧有没有被消费」这一段。
 */

import { effectScope, nextTick, ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import {
  collabClaimPending,
  collabReadonlyPages,
  isCollabPageReadonly,
  markCollabPageReadonly,
  requestCollabClaim,
  resetCollabReadonlyPages
} from '../core/collab/bus';
import { createPage, useDocumentStore } from '../stores';
import { useOnlineCollab } from './useOnlineCollab';

// 握手票据是网络调用，mock 成固定值，避免测试依赖后端。
// 必须走 importOriginal 做「局部 mock」：这个模块还导出 getSessionToken，
// stores/document.ts 建 store 时会调它（auth/shared.ts 的 getToken），整体替换会把
// 它抹掉，所有用例都会在 setup 阶段抛「No "getSessionToken" export is defined on the mock」。
// 20261029-chenweihua
vi.mock('@/utils/auth/tokenStore', async importOriginal => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, issueConnectionTicket: vi.fn(async () => 'ticket-for-test') };
});

// 偏好读取是 load 的必经路径，mock 掉避免打真实请求
vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

/** 记录所有假 socket 建连时发出过的帧，供断言「补发了整页重放」 */
const sentFrames: Array<Record<string, unknown>> = [];

/** 每次建连产生的假 socket，按建连顺序排列 */
const fakeSockets: FakeSocket[] = [];

interface FakeSocket {
  url: string;
  readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onclose: (() => void) | null;
  send: (raw: string) => void;
  close: () => void;
  /** 由测试推送一帧，等价于服务端广播 */
  push: (frame: unknown) => void;
}

const OPEN = 1;

/**
 * 假 WebSocket。用工厂函数而不是 class：它的方法都不碰实例状态，
 * 写成 class 会撞上 class-methods-use-this，而 eslint --fix 会在
 * 「箭头属性」与「规则要求」之间来回改，无法收敛。20261006-chenweihua
 */
function createFakeSocket(url: string): FakeSocket {
  const socket: FakeSocket = {
    url,
    readyState: OPEN,
    onopen: null,
    onmessage: null,
    onclose: null,
    send: raw => {
      sentFrames.push(JSON.parse(raw) as Record<string, unknown>);
    },
    close: () => {
      socket.readyState = 3;
    },
    push: frame => {
      socket.onmessage?.({ data: JSON.stringify(frame) });
    }
  };
  fakeSockets.push(socket);
  return socket;
}

function makeNode(id: string): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {}
  };
}

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST',
    name: '测试文档',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#ffffff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId,
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

/** 起一个连上协作的 composable，返回最后一根假 socket */
async function connectCollab(projectId: string) {
  const scope = effectScope();
  const pid = ref(projectId);
  scope.run(() => useOnlineCollab(pid));
  await nextTick();
  await nextTick();
  const socket = fakeSockets.at(-1);
  if (!socket) throw new Error('协作连接未建立');
  socket.onopen?.();
  return { scope, socket };
}

describe('协作只读解除链路', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetCollabReadonlyPages();
    localStorage.clear();
    sessionStorage.clear();
    sentFrames.length = 0;
    fakeSockets.length = 0;
    // composable 只读 WebSocket.OPEN 做就绪判定，所以要挂上这个静态字段
    vi.stubGlobal('WebSocket', Object.assign(createFakeSocket, { OPEN }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('收到 unlocked 帧后该页恢复可写', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      socket.push({ t: 'readonly', pageId: page.id, holder: '张三' });
      expect(isCollabPageReadonly(page.id)).toBe(true);

      socket.push({ t: 'unlocked', pageId: page.id });
      expect(isCollabPageReadonly(page.id)).toBe(false);
    } finally {
      scope.stop();
    }
  });

  it('解除后补发整页重放，把 readonly 期间丢掉的本地改动送回房间', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      socket.push({ t: 'readonly', pageId: page.id, holder: '张三' });
      sentFrames.length = 0;

      socket.push({ t: 'unlocked', pageId: page.id });
      // 重放有 120ms 去抖窗口，等它到点
      await new Promise(resolve => {
        setTimeout(resolve, 200);
      });

      const replay = sentFrames.filter(frame => frame.t === 'op');
      expect(replay.length).toBeGreaterThan(0);
      const op = replay.at(-1)!.op as { kind: string; pageId: string };
      // 必须是整页替换（page.patch），补单条节点补不回脱节状态
      expect(op.kind).toBe('page.patch');
      expect(op.pageId).toBe(page.id);
    } finally {
      scope.stop();
    }
  });

  it('只解除被点名的那一页，不影响其它被占用的页', async () => {
    const store = useDocumentStore();
    const page1 = createPage('页面 1');
    const page2 = createPage('页面 2');
    page1.components = [makeNode('a')];
    page2.components = [makeNode('b')];
    store.load({ document: makeDocument([page1, page2], page1.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      socket.push({ t: 'readonly', pageId: page1.id, holder: '张三' });
      socket.push({ t: 'readonly', pageId: page2.id, holder: '李四' });

      socket.push({ t: 'unlocked', pageId: page1.id });
      expect(isCollabPageReadonly(page1.id)).toBe(false);
      expect(isCollabPageReadonly(page2.id)).toBe(true);
    } finally {
      scope.stop();
    }
  });

  it('对未被占用的页收到 unlocked 不做任何事，也不重放', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      sentFrames.length = 0;
      // 别人（非本会话）在等解除时会收到同一帧，不该被误判成本页要重放
      socket.push({ t: 'unlocked', pageId: page.id });
      await new Promise(resolve => {
        setTimeout(resolve, 200);
      });
      expect(sentFrames.filter(frame => frame.t === 'op')).toHaveLength(0);
    } finally {
      scope.stop();
    }
  });

  it('换项目重连时清空全部占用标记，避免旧标记卡住新项目', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    // 不经过连接直接种一个标记，模拟上个项目遗留
    markCollabPageReadonly(page.id, '张三');

    const { scope, socket } = await connectCollab('p-2');
    try {
      expect(isCollabPageReadonly(page.id)).toBe(false);
      socket.push({ t: 'readonly', pageId: page.id, holder: '张三' });
      expect(isCollabPageReadonly(page.id)).toBe(true);
    } finally {
      scope.stop();
    }
  });

  it('ack 仍能解除本页只读（自己抢到编辑权这条路没被破坏）', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      // 先正常发一条 op，让 sentIds 记下它的落点
      store.setNodeProps(['a'], { text: 'x' });
      const opFrame = sentFrames.filter(frame => frame.t === 'op').at(-1);
      expect(opFrame).toBeDefined();
      expect((opFrame!.op as { pageId: string }).pageId).toBe(page.id);
      const clientOpId = (opFrame!.op as { clientOpId: string }).clientOpId;

      // 收到 readonly 转只读，随后这条 op 的 ack 表明服务端已受理本页 → 解除
      markCollabPageReadonly(page.id, '张三');
      expect(isCollabPageReadonly(page.id)).toBe(true);
      socket.push({ t: 'ack', seq: 1, clientOpId });
      expect(isCollabPageReadonly(page.id)).toBe(false);
    } finally {
      scope.stop();
    }
  });

  /**
   * 抢占全链路：点按钮 → 发 claim 帧 → 服务端回 claimed → 本页转可写。
   * 这里要验的是「帧有没有被消费」这一段 —— bus 层的单测覆盖不到 onMessage 分支，
   * 而漏掉分支的表现是按钮卡在「抢占中…」，用户只能刷新。20261030-chenweihua
   */
  it('抢占成功：发出 claim 帧，收到 claimed 后该页转可写并整页重放', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      socket.push({ t: 'readonly', pageId: page.id, holder: '张三' });
      expect(isCollabPageReadonly(page.id)).toBe(true);
      sentFrames.length = 0;

      requestCollabClaim(page.id);
      expect(sentFrames).toEqual([{ t: 'claim', pageId: page.id }]);
      expect(collabClaimPending.value[page.id]).toBe(true);

      sentFrames.length = 0;
      socket.push({ t: 'claimed', pageId: page.id });
      expect(isCollabPageReadonly(page.id)).toBe(false);
      expect(collabClaimPending.value[page.id]).toBeUndefined();

      await new Promise(resolve => {
        setTimeout(resolve, 200);
      });
      const replay = sentFrames.filter(frame => frame.t === 'op');
      expect(replay.length).toBeGreaterThan(0);
      expect((replay.at(-1)!.op as { kind: string }).kind).toBe('page.patch');
    } finally {
      scope.stop();
    }
  });

  it('抢占失败：收到 readonly 时保持只读，但必须结算在飞标记', async () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a')];
    store.load({ document: makeDocument([page], page.id) });

    const { scope, socket } = await connectCollab('p-1');
    try {
      socket.push({ t: 'readonly', pageId: page.id, holder: '张三' });
      requestCollabClaim(page.id);
      expect(collabClaimPending.value[page.id]).toBe(true);

      socket.push({ t: 'readonly', pageId: page.id, holder: '李四' });
      // 页仍是别人的（这次没抢到），但按钮不能永久禁用，用户得能再试一次
      expect(isCollabPageReadonly(page.id)).toBe(true);
      expect(collabReadonlyPages.value[page.id]).toBe('李四');
      expect(collabClaimPending.value[page.id]).toBeUndefined();
    } finally {
      scope.stop();
    }
  });
});
