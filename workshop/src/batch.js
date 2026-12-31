import * as THREE from 'three';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function batchRigidParts(model, key) {
  const group = model.parts.get(key);
  const buckets = new Map();
  for (const mesh of group.children.filter(child=>child.isMesh)) {
    if (!buckets.has(mesh.material)) buckets.set(mesh.material,[]);
    buckets.get(mesh.material).push(mesh);
  }
  for (const [material,meshes] of buckets) {
    if (meshes.length < 2) continue;
    const geometry = meshes.map(mesh=>{
      mesh.updateMatrix();
      const copy = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return copy.applyMatrix4(mesh.matrix);
    });
    const merged = new THREE.Mesh(mergeGeometries(geometry),material);
    merged.userData.inspectionPart = key;
    group.add(merged);
    for (const mesh of meshes) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    geometry.forEach(mesh=>mesh.dispose());
  }
}
