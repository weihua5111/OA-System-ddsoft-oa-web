/**
 * FlowEngine IM MQTT 集成层
 * 20250515-陈伟华-MQTT over WebSocket 连接封装
 * 
 * 功能说明：
 * 1. 连接 MQTT Broker（EMQX/Mosquitto）
 * 2. 订阅用户/群组主题
 * 3. 发布/接收消息
 * 4. QoS 保证、离线消息、自动重连
 * 
 * 主题设计：
 * - im/user/{userId}：用户私聊消息
 * - im/group/{groupId}：群组消息
 * - im/broadcast：广播消息
 * 
 * 使用场景：
 * - 弱网环境（外勤、移动办公）
 * - 需要离线消息队列
 * - IoT 设备接入
 * 
 * @author ChenWeihua, FlowEngine
 */

import mqtt, { type MqttClient, type IClientOptions } from 'mqtt';
import { ref } from 'vue';
import { getToken } from '@/store/modules/auth/shared';
import { useImStore } from '@/views/_business/im/im/store/im';

/** MQTT 客户端实例 */
let mqttClient: MqttClient | null = null;

/** 连接状态 */
const isConnected = ref(false);

/** 重连次数 */
let reconnectAttempts = 0;

/** 最大重连次数 */
const MAX_RECONNECT_ATTEMPTS = 10;

/** 消息处理回调 */
type MessageHandler = (topic: string, message: any) => void;
const messageHandlers: MessageHandler[] = [];

// ========== MQTT 配置 ==========

/**
 * 获取 MQTT 连接配置
 */
function getMqttOptions(): IClientOptions {
  const token = getToken();
  const userId = getUserId();

  return {
    // 连接地址（WebSocket）
    // 开发环境：ws://localhost:8083/mqtt
    // 生产环境：wss://your-domain.com/mqtt
    protocol: 'ws',
    host: import.meta.env.VITE_MQTT_HOST || 'localhost',
    port: Number(import.meta.env.VITE_MQTT_PORT) || 8083,
    path: import.meta.env.VITE_MQTT_PATH || '/mqtt',

    // 客户端 ID（唯一标识）
    clientId: `flowengine-im-${userId}-${Date.now()}`,

    // 认证（可选）
    username: import.meta.env.VITE_MQTT_USERNAME || undefined,
    password: import.meta.env.VITE_MQTT_PASSWORD || undefined,

    // 会话配置
    clean: false, // 保留会话，支持离线消息
    keepalive: 60, // 心跳间隔（秒）
    connectTimeout: 30 * 1000, // 连接超时（毫秒）
    reconnectPeriod: 5000, // 重连间隔（毫秒）

    // QoS 配置
    qos: 1, // 至少一次

    // 遗嘱消息（客户端异常断开时发布）
    will: {
      topic: 'im/broadcast',
      payload: JSON.stringify({
        type: 'user_status',
        userId,
        status: 'offline',
        timestamp: Date.now()
      }),
      qos: 1,
      retain: false
    },

    // 自定义属性（传递 token）
    properties: {
      userProperties: {
        token: token || ''
      }
    }
  };
}

/**
 * 获取当前用户 ID
 */
function getUserId(): string {
  const imStore = useImStore();
  return imStore.userInfo?.id || 'anonymous';
}

// ========== 连接管理 ==========

/**
 * 连接 MQTT Broker
 */
export function connectMqtt(): Promise<boolean> {
  return new Promise((resolve) => {
    if (mqttClient && mqttClient.connected) {
      console.log('[MQTT] 已连接，跳过重复连接');
      resolve(true);
      return;
    }

    try {
      const options = getMqttOptions();
      const url = `${options.protocol}://${options.host}:${options.port}${options.path}`;

      console.log('[MQTT] 开始连接:', url);
      console.log('[MQTT] ClientId:', options.clientId);

      mqttClient = mqtt.connect(url, options);

      // 连接成功
      mqttClient.on('connect', () => {
        console.log('[MQTT] 连接成功');
        isConnected.value = true;
        reconnectAttempts = 0;

        // 订阅主题
        subscribeTopics();

        // 发布上线状态
        publishUserStatus('online');

        resolve(true);
      });

      // 接收消息
      mqttClient.on('message', (topic, payload) => {
        try {
          const message = JSON.parse(payload.toString());
          console.log('[MQTT] 收到消息:', topic, message);

          // 调用所有消息处理器
          messageHandlers.forEach(handler => handler(topic, message));
        } catch (error) {
          console.error('[MQTT] 解析消息失败:', error);
        }
      });

      // 连接错误
      mqttClient.on('error', (error) => {
        console.error('[MQTT] 连接错误:', error.message);
        isConnected.value = false;
        resolve(false);
      });

      // 重连
      mqttClient.on('reconnect', () => {
        reconnectAttempts++;
        console.log(`[MQTT] 重连中... (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);

        if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
          console.error('[MQTT] 达到最大重连次数，停止重连');
          mqttClient?.end(true);
          isConnected.value = false;
        }
      });

      // 断开连接
      mqttClient.on('close', () => {
        console.log('[MQTT] 连接关闭');
        isConnected.value = false;
      });

      // 离线
      mqttClient.on('offline', () => {
        console.log('[MQTT] 客户端离线');
        isConnected.value = false;
      });

    } catch (error) {
      console.error('[MQTT] 连接失败:', error);
      resolve(false);
    }
  });
}

/**
 * 断开 MQTT 连接
 */
export function disconnectMqtt() {
  if (mqttClient) {
    // 发布下线状态
    publishUserStatus('offline');

    mqttClient.end(false, {}, () => {
      console.log('[MQTT] 已断开连接');
      mqttClient = null;
      isConnected.value = false;
    });
  }
}

// ========== 主题订阅 ==========

/**
 * 订阅主题
 */
function subscribeTopics() {
  if (!mqttClient || !mqttClient.connected) {
    console.warn('[MQTT] 未连接，无法订阅主题');
    return;
  }

  const userId = getUserId();
  const topics = [
    `im/user/${userId}`,    // 用户私聊消息
    'im/broadcast'          // 广播消息
  ];

  mqttClient.subscribe(topics, { qos: 1 }, (error, granted) => {
    if (error) {
      console.error('[MQTT] 订阅失败:', error);
    } else {
      console.log('[MQTT] 订阅成功:', granted);
    }
  });
}

/**
 * 订阅群组主题
 */
export function subscribeGroup(groupId: string) {
  if (!mqttClient || !mqttClient.connected) {
    console.warn('[MQTT] 未连接，无法订阅群组');
    return;
  }

  const topic = `im/group/${groupId}`;
  mqttClient.subscribe(topic, { qos: 1 }, (error) => {
    if (error) {
      console.error('[MQTT] 订阅群组失败:', groupId, error);
    } else {
      console.log('[MQTT] 订阅群组成功:', groupId);
    }
  });
}

/**
 * 取消订阅群组
 */
export function unsubscribeGroup(groupId: string) {
  if (!mqttClient || !mqttClient.connected) {
    return;
  }

  const topic = `im/group/${groupId}`;
  mqttClient.unsubscribe(topic, {}, (error) => {
    if (error) {
      console.error('[MQTT] 取消订阅群组失败:', groupId, error);
    } else {
      console.log('[MQTT] 取消订阅群组成功:', groupId);
    }
  });
}

// ========== 消息发布 ==========

/**
 * 发布私聊消息
 */
export function publishToUser(userId: string, message: any) {
  if (!mqttClient || !mqttClient.connected) {
    console.warn('[MQTT] 未连接，无法发送消息');
    return false;
  }

  const topic = `im/user/${userId}`;
  const payload = JSON.stringify(message);

  mqttClient.publish(topic, payload, { qos: 1 }, (error) => {
    if (error) {
      console.error('[MQTT] 发送消息失败:', error);
    } else {
      console.log('[MQTT] 发送消息成功:', topic);
    }
  });

  return true;
}

/**
 * 发布群聊消息
 */
export function publishToGroup(groupId: string, message: any) {
  if (!mqttClient || !mqttClient.connected) {
    console.warn('[MQTT] 未连接，无法发送消息');
    return false;
  }

  const topic = `im/group/${groupId}`;
  const payload = JSON.stringify(message);

  mqttClient.publish(topic, payload, { qos: 1 }, (error) => {
    if (error) {
      console.error('[MQTT] 发送群消息失败:', error);
    } else {
      console.log('[MQTT] 发送群消息成功:', topic);
    }
  });

  return true;
}

/**
 * 发布用户状态
 */
export function publishUserStatus(status: 'online' | 'offline') {
  if (!mqttClient || !mqttClient.connected) {
    return;
  }

  const message = {
    type: 'user_status',
    userId: getUserId(),
    status,
    timestamp: Date.now()
  };

  mqttClient.publish('im/broadcast', JSON.stringify(message), { qos: 1 });
}

// ========== 消息处理 ==========

/**
 * 添加消息处理器
 */
export function addMessageHandler(handler: MessageHandler) {
  messageHandlers.push(handler);
}

/**
 * 移除消息处理器
 */
export function removeMessageHandler(handler: MessageHandler) {
  const index = messageHandlers.indexOf(handler);
  if (index !== -1) {
    messageHandlers.splice(index, 1);
  }
}

// ========== 状态查询 ==========

/**
 * 获取连接状态
 */
export function isMqttConnected(): boolean {
  return isConnected.value && mqttClient?.connected === true;
}

/**
 * 获取 MQTT 客户端实例
 */
export function getMqttClient(): MqttClient | null {
  return mqttClient;
}

/**
 * 获取统计信息
 */
export function getMqttStats() {
  return {
    connected: isConnected.value,
    reconnectAttempts,
    clientId: mqttClient?.options.clientId || '',
    subscriptions: mqttClient ? Object.keys((mqttClient as any)._resubscribeTopics || {}) : []
  };
}
