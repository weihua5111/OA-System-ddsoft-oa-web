/**
 * Pinia Store: msg
 * 旧jees-系统消息中心 WebSocket 状态管理（从 Vuex 迁移到 Pinia）
 * @author chenweihua
 */
import { defineStore } from 'pinia';
import { resolveWsScheme } from '@/utils/wsScheme';

interface State {
  msgcSocketLoginFlag: boolean;
  msgcSocket: WebSocket | null;
  newMessageCount: number;
  newMessageCountLoadFlag: boolean;
  msgcUpdateFlag: boolean;
  msgcNewMessage: any;
  msgcErrorCount: number;
}

const msgApi = {
  webSocketIp: (() => {
    const protocol = resolveWsScheme();
    const hostname = window.location.hostname;
    const port = window.location.port || '443';
    return `${protocol}//${hostname}:${port}/msgWebsocket`;
  })()
};

export const useMsgStore = defineStore('msg', {
  state: (): State => ({
    msgcSocketLoginFlag: false,
    msgcSocket: null,
    newMessageCount: 0,
    newMessageCountLoadFlag: false,
    msgcUpdateFlag: false,
    msgcNewMessage: {},
    msgcErrorCount: 0
  }),

  getters: {
    newMessageCountVal(state): number {
      return state.newMessageCount;
    }
  },

  actions: {
    initMsgcSocket(payload: { id: string }) {
      if (typeof WebSocket === 'undefined') {
        console.error('您的浏览器不支持 WebSocket');
        return;
      }
      const path = `${msgApi.webSocketIp}/?user_id=${payload.id}&option_type=PC`;
      this.msgcSocket = new WebSocket(path);

      this.msgcSocket.onopen = () => {
        this.msgcSocketLoginFlag = true;
      };
      this.msgcSocket.onclose = () => {
        this.msgcSocketLoginFlag = false;
        this.msgcSocket = null;
      };
      this.msgcSocket.onerror = () => {
        this.msgcErrorCount++;
      };
      this.msgcSocket.onmessage = (data: any) => {
        this.msgcGetMessage(data);
      };
    },

    msgcGetMessage(data: any) {
      try {
        JSON.parse(data.data);
        this.msgcErrorCount = 0;
      } catch {
        this.msgcErrorCount++;
        if (this.msgcErrorCount >= 12) {
          this.msgcSocket?.close();
        }
        return;
      }
      try {
        const newMessage = JSON.parse(data.data);
        if (newMessage.type === '1' || newMessage.type === '2') {
          this.msgcNewMessage = newMessage.message;
          this.msgcUpdateFlag = true;
          if (this.newMessageCountLoadFlag) this.newMessageCount++;
          setTimeout(() => {
            this.msgcUpdateFlag = false;
          }, 0);
        }
      } catch {
        /* ignore */
      }
    },

    setNewMessageCount(count: number) {
      this.newMessageCount = count;
      this.newMessageCountLoadFlag = true;
    }
  }
});
