/**
 * Design Editor Web Worker
 * 将复杂计算移到后台线程，避免阻塞主线程
 */

// 模板数据处理相关函数
interface TemplateData {
  id: string;
  name: string;
  width: number;
  height: number;
  objects: any[];
  [key: string]: any;
}

/**
 * 验证模板数据
 */
function validateTemplateData(data: any): boolean {
  if (!data || typeof data !== 'object') {
    return false;
  }
  
  if (!data.id || typeof data.id !== 'string') {
    return false;
  }
  
  if (!data.width || typeof data.width !== 'number') {
    return false;
  }
  
  if (!data.height || typeof data.height !== 'number') {
    return false;
  }
  
  if (!Array.isArray(data.objects)) {
    return false;
  }
  
  return true;
}

/**
 * 标准化模板数据
 */
function normalizeTemplateData(data: any): TemplateData {
  return {
    id: data.id || '',
    name: data.name || '未命名',
    width: data.width || 1920,
    height: data.height || 1080,
    objects: Array.isArray(data.objects) ? data.objects : [],
    version: data.version || '6.0.0',
    zoom: data.zoom || 1,
    opacity: data.opacity || 1,
    angle: data.angle || 0,
    ...data
  };
}

/**
 * 批量处理模板数据
 */
function processTemplates(templates: any[]): TemplateData[] {
  return templates.map(template => {
    if (validateTemplateData(template)) {
      return normalizeTemplateData(template);
    }
    return null;
  }).filter((t): t is TemplateData => t !== null);
}

/**
 * 计算对象位置
 */
function calculateObjectPosition(
  obj: any,
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number; scaledX: number; scaledY: number } {
  const x = obj.left || 0;
  const y = obj.top || 0;
  const scaleX = obj.scaleX || 1;
  const scaleY = obj.scaleY || 1;
  
  return {
    x,
    y,
    scaledX: x * scaleX,
    scaledY: y * scaleY
  };
}

/**
 * 批量计算对象位置
 */
function calculateAllPositions(
  objects: any[],
  canvasWidth: number,
  canvasHeight: number
): Map<string, { x: number; y: number; scaledX: number; scaledY: number }> {
  const result = new Map();
  
  objects.forEach(obj => {
    if (obj.id) {
      result.set(obj.id, calculateObjectPosition(obj, canvasWidth, canvasHeight));
    }
  });
  
  return result;
}

/**
 * 验证对象属性
 */
function validateObject(obj: any): boolean {
  if (!obj || typeof obj !== 'object') {
    return false;
  }
  
  if (!obj.id || typeof obj.id !== 'string') {
    return false;
  }
  
  return true;
}

/**
 * 批量验证对象
 */
function validateObjects(objects: any[]): { valid: any[]; invalid: any[] } {
  const valid: any[] = [];
  const invalid: any[] = [];
  
  objects.forEach(obj => {
    if (validateObject(obj)) {
      valid.push(obj);
    } else {
      invalid.push(obj);
    }
  });
  
  return { valid, invalid };
}

/**
 * 搜索对象
 */
function searchObjects(
  objects: any[],
  keyword: string,
  fields: string[] = ['name', 'id']
): any[] {
  if (!keyword) {
    return objects;
  }
  
  const lowerKeyword = keyword.toLowerCase();
  
  return objects.filter(obj => {
    return fields.some(field => {
      const value = obj[field];
      if (typeof value === 'string') {
        return value.toLowerCase().includes(lowerKeyword);
      }
      return false;
    });
  });
}

/**
 * 统计模板信息
 */
function calculateTemplateStats(templates: TemplateData[]): {
  totalTemplates: number;
  totalObjects: number;
  avgObjectsPerTemplate: number;
  totalSize: number;
} {
  const totalTemplates = templates.length;
  const totalObjects = templates.reduce((sum, t) => sum + t.objects.length, 0);
  const avgObjectsPerTemplate = totalTemplates > 0 ? totalObjects / totalTemplates : 0;
  const totalSize = templates.reduce((sum, t) => sum + (t.width * t.height), 0);
  
  return {
    totalTemplates,
    totalObjects,
    avgObjectsPerTemplate,
    totalSize
  };
}

// 监听主线程消息
self.addEventListener('message', (event: MessageEvent) => {
  const { type, data, id } = event.data;
  
  try {
    let result;
    
    switch (type) {
      case 'validateTemplate':
        result = validateTemplateData(data);
        break;
        
      case 'normalizeTemplate':
        result = normalizeTemplateData(data);
        break;
        
      case 'processTemplates':
        result = processTemplates(data);
        break;
        
      case 'calculatePosition':
        result = calculateObjectPosition(data.object, data.canvasWidth, data.canvasHeight);
        break;
        
      case 'calculateAllPositions':
        result = calculateAllPositions(data.objects, data.canvasWidth, data.canvasHeight);
        break;
        
      case 'validateObjects':
        result = validateObjects(data);
        break;
        
      case 'searchObjects':
        result = searchObjects(data.objects, data.keyword, data.fields);
        break;
        
      case 'calculateTemplateStats':
        result = calculateTemplateStats(data);
        break;
        
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
    
    // 发送结果回主线程
    self.postMessage({
      id,
      type,
      success: true,
      result
    });
    
  } catch (error) {
    // 发送错误回主线程
    self.postMessage({
      id,
      type,
      success: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

// 导出类型信息（供 TypeScript 使用）
export type {};