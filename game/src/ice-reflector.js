// Fjord & Granite — real-time planar blurred ice reflection pass (inspired by MeshReflectorMaterial).
// Renders an inverted virtual camera below the Y = 0 ice plane into an offscreen render target
// so granite stones, handles, brooms, cedar boards, and pavilion lamps mirror inside the ice.

import * as THREE from '../vendor/three.module.min.js';

const BIAS_MATRIX = new THREE.Matrix4().set(
  0.5, 0.0, 0.0, 0.5,
  0.0, 0.5, 0.0, 0.5,
  0.0, 0.0, 0.5, 0.5,
  0.0, 0.0, 0.0, 1.0
);

export class PlanarIceReflector {
  constructor(width = 1024, height = 512) {
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    this.renderTarget.texture.generateMipmaps = false;

    this.virtualCamera = new THREE.PerspectiveCamera();
    this.textureMatrix = new THREE.Matrix4();
    this._lookVec = new THREE.Vector3();
    this._target = new THREE.Vector3();
  }

  get texture() {
    return this.renderTarget.texture;
  }

  /** Render the mirrored scene across the Y = 0 ice plane while hiding non-reflective floor overlays. */
  renderMirroredIcePass(renderer, scene, mainCamera, lookTarget, hiddenObjects = []) {
    // Reflect virtual camera position & look target symmetrically across y = 0
    this.virtualCamera.fov = mainCamera.fov;
    this.virtualCamera.aspect = mainCamera.aspect;
    this.virtualCamera.near = mainCamera.near;
    this.virtualCamera.far = mainCamera.far;
    this.virtualCamera.position.set(mainCamera.position.x, -mainCamera.position.y, mainCamera.position.z);

    this._target.set(lookTarget.x, -lookTarget.y, lookTarget.z);
    this._lookVec.subVectors(this._target, this.virtualCamera.position).normalize();

    // Guard against gimbal lock in pure top-down 90° camera mode
    if (Math.abs(this._lookVec.y) > 0.992) {
      this.virtualCamera.up.set(0, 0, -1);
    } else {
      this.virtualCamera.up.set(0, 1, 0);
    }

    this.virtualCamera.lookAt(this._target);
    this.virtualCamera.updateMatrixWorld();
    this.virtualCamera.updateProjectionMatrix();

    // Build projective lookup matrix: world pos on Y=0 -> UV in reflection render target
    this.textureMatrix.copy(BIAS_MATRIX);
    this.textureMatrix.multiply(this.virtualCamera.projectionMatrix);
    this.textureMatrix.multiply(this.virtualCamera.matrixWorldInverse);

    // Temporarily hide ice plane, overlays & sub-ice apron so mirrored camera sees cleanly upward
    const prevVis = [];
    for (let i = 0; i < hiddenObjects.length; i++) {
      const obj = hiddenObjects[i];
      prevVis[i] = obj ? obj.visible : false;
      if (obj) obj.visible = false;
    }

    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(this.renderTarget);
    renderer.clear();
    renderer.render(scene, this.virtualCamera);

    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadowAuto;

    for (let i = 0; i < hiddenObjects.length; i++) {
      if (hiddenObjects[i]) hiddenObjects[i].visible = prevVis[i];
    }
  }

  dispose() {
    this.renderTarget.dispose();
  }
}
