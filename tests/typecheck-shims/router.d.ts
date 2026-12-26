/**
 * 20261226-chenweihua：定向类型检查垫片，替代 src/router/index.ts 的对外签名。
 * 只为切断 demo/identity.ts 动态 import('@/router') 拉入的全站路由/视图类型图；
 * 真实实现以 src/router/index.ts 为准，不参与运行时构建。
 */
import type { Router } from 'vue-router';

export declare const router: Router;
