// 图纸扩展物件 3D 生成：把图纸「手动新增」图元按 symbolId 分类生成拟真三维物件，
// 带「扩展」铭牌以区别台账设备；点击扩展物件可回图纸定位。纯程序化建模、自有实现。
// 被依赖：DcimRoomScene3D.ts。颜色由调色板注入适配浅色主题。
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry
} from 'three';
import type { DcimExtra } from '../dcim-extras-store';
import type { DcimPalette } from './scene-types';

export interface ExtraPickInfo {
  extraId: string;
  sourceItemId: string;
  label: string;
  symbolId: string;
}

export interface ExtraLayer {
  group: Group;
  pickTargets: Mesh[];
  dispose: () => void;
}

function mat(color: number, rough = 0.6, metal = 0.25): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

/** 按 symbolId 分类生成物件几何；未知类型落灰盒 + 铭牌。 */
function buildExtraMesh(extra: DcimExtra, p: DcimPalette): Mesh {
  const body = mat(p.metal, 0.62, 0.3);
  const accent = new MeshBasicMaterial({ color: p.primary });
  const mark = new MeshBasicMaterial({ color: p.warning }); // 「扩展」铭牌色
  let m: Mesh;

  if (extra.symbolId.startsWith('rack.')) {
    m = new Mesh(new BoxGeometry(extra.w, extra.h, extra.d), body);
    const led = new Mesh(new SphereGeometry(0.02, 8, 6), accent);
    led.position.set(0, extra.h / 2 - 0.12, extra.d / 2 + 0.01);
    m.add(led);
  } else if (extra.symbolId.startsWith('power.')) {
    m = new Mesh(new BoxGeometry(extra.w, extra.h, extra.d), body);
    const panel = new Mesh(new BoxGeometry(extra.w * 0.6, extra.h * 0.35, 0.01), accent);
    panel.position.set(0, 0.1, extra.d / 2 + 0.006);
    m.add(panel);
  } else if (extra.symbolId.startsWith('cooling.')) {
    m = new Mesh(new BoxGeometry(extra.w, extra.h, extra.d), body);
    const grill = new Mesh(new BoxGeometry(extra.w * 0.7, extra.h * 0.5, 0.01), accent);
    grill.position.set(0, 0, extra.d / 2 + 0.006);
    m.add(grill);
  } else if (extra.symbolId.startsWith('safety.smoke')) {
    m = new Mesh(new CylinderGeometry(0.09, 0.09, 0.05, 12), body);
  } else if (extra.symbolId.startsWith('safety.water')) {
    m = new Mesh(new BoxGeometry(Math.max(0.4, extra.w), 0.02, 0.06), body);
  } else if (extra.symbolId.startsWith('safety.camera')) {
    m = new Mesh(new SphereGeometry(0.11, 12, 8), body);
  } else if (extra.symbolId.startsWith('safety.extinguisher')) {
    m = new Mesh(new CylinderGeometry(0.05, 0.05, 0.45, 10), mat(p.error, 0.5, 0.3));
  } else if (extra.symbolId.startsWith('safety.') || extra.symbolId.startsWith('sensor.')) {
    m = new Mesh(new BoxGeometry(0.16, 0.22, 0.06), body);
    const screen = new Mesh(new BoxGeometry(0.12, 0.09, 0.01), accent);
    screen.position.z = 0.035;
    m.add(screen);
  } else if (extra.symbolId.startsWith('cable.tray')) {
    m = new Mesh(new BoxGeometry(Math.max(0.4, extra.w), 0.05, 0.3), body);
  } else if (extra.symbolId.startsWith('building.column')) {
    m = new Mesh(new BoxGeometry(0.4, extra.h || 3, 0.4), mat(p.wall, 0.8, 0.1));
  } else if (extra.symbolId.startsWith('building.glass')) {
    m = new Mesh(
      new BoxGeometry(Math.max(0.4, extra.w), 2.2, 0.04),
      new MeshBasicMaterial({ color: p.glass, transparent: true, opacity: 0.5 })
    );
  } else {
    // 未知类型：灰盒 + 顶部锥标
    m = new Mesh(new BoxGeometry(extra.w, extra.h, extra.d), mat(p.idle, 0.8, 0.1));
    const flag = new Mesh(new ConeGeometry(0.06, 0.14, 6), mark);
    flag.position.y = extra.h / 2 + 0.08;
    m.add(flag);
  }

  // 「扩展」铭牌：顶部小色块，明确区别台账设备
  const plaque = new Mesh(new BoxGeometry(0.18, 0.04, 0.02), mark);
  plaque.position.set(0, extra.h / 2 + 0.03, extra.d / 2);
  m.add(plaque);
  return m;
}

/** 构建扩展物件图层。 */
export function buildExtraLayer(extras: DcimExtra[], p: DcimPalette): ExtraLayer {
  const group = new Group();
  group.name = '图纸扩展物件';
  const pickTargets: Mesh[] = [];
  for (const extra of extras) {
    // 标注类不生成 3D
    const isFlat =
      extra.symbolId.startsWith('annot.') || extra.symbolId === 'room.boundary' || extra.symbolId === 'room.aisle';
    if (!isFlat) {
      const mesh = buildExtraMesh(extra, p);
      mesh.position.set(extra.x, Math.max(0.1, extra.h / 2), extra.z);
      const info: ExtraPickInfo = {
        extraId: extra.id,
        sourceItemId: extra.sourceItemId,
        label: extra.label,
        symbolId: extra.symbolId
      };
      mesh.userData.extra = info;
      pickTargets.push(mesh);
      group.add(mesh);
    }
  }
  const dispose = (): void => {
    group.traverse(obj => {
      const m = obj as Mesh;
      m.geometry?.dispose();
      if (Array.isArray(m.material)) m.material.forEach(x => x.dispose());
      else m.material?.dispose();
    });
  };
  return { group, pickTargets, dispose };
}
