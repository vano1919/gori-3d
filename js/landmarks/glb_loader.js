import { GLTFLoader } from '../../lib/three/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * Load a local Blender-exported WebP-compressed GLB landmark into a THREE.Group.
 * Enables shadows on all meshes and invokes optional onLoad(gltf.scene) callback.
 */
export function attachLandmarkGLB(targetGroup, url, { castShadow = true, receiveShadow = true, onLoad = null } = {}) {
  loader.load(
    url,
    (gltf) => {
      const root = gltf.scene;
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = castShadow;
          obj.receiveShadow = receiveShadow;
          if (obj.material) {
            obj.material.needsUpdate = true;
          }
        }
      });
      targetGroup.add(root);
      if (onLoad) onLoad(root);
    },
    undefined,
    (err) => {
      console.error(`[GLB] Failed loading ${url}:`, err);
    }
  );
}
