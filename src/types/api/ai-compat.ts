/**
 * AI 原生兼容映射契约类型。20261224：对齐后端 AiCompatController（/ai-compat/*）
 * 与 AiCompatActionService 的 FEATURES 映射结构。
 */

export interface AiCompatFeature {
  feature: string;
  legacyController: string;
  legacyRoute: string;
  kernelEndpoint: string;
  kernelAction: string;
  permission: string;
  parity: string;
}

export interface AiCompatRegressionItem extends AiCompatFeature {
  legacyRouteRetained: boolean;
  dataCompatible: boolean;
  permissionConsistent: boolean;
  kernelAvailable: boolean;
  traceable: boolean;
  passed: boolean;
  checked: string[];
}

export interface AiCompatRegressionResult {
  total: number;
  passed: number;
  failed: number;
  parity: boolean;
  security: string;
  features: AiCompatRegressionItem[];
}

export interface AiCompatRouteRequest {
  feature: string;
  correlationId?: string;
}

export interface AiCompatRouteResult extends AiCompatFeature {
  delegate: string;
  correlationId: string;
  legacyPageIntact: boolean;
}
