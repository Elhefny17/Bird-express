import { Scene, MeshBuilder, StandardMaterial, Color3 } from "@babylonjs/core";

// أرض بعيدة تحت المدينة (بتتحرك مع الطائر): بتشيل الأزرق تحت الأفق
export function setupFarGround(scene: Scene) {
  const g = MeshBuilder.CreateDisc("farGround", { radius: 3200, tessellation: 24 }, scene);
  g.rotation.x = Math.PI / 2; g.position.y = -4; g.isPickable = false; g.alwaysSelectAsActiveMesh = true;
  const col = Color3.FromHexString("#8f9d86");
  const m = new StandardMaterial("farGroundM", scene);
  m.diffuseColor = col; m.emissiveColor = col.scale(0.55); m.specularColor = Color3.Black();
  g.material = m;
  scene.onBeforeRenderObservable.add(() => {
    const B = (window as any).__bird;
    if (B) { g.position.x = B.x; g.position.z = B.z; }
  });
}
