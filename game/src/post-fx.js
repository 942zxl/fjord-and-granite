// Fjord & Granite — calibrated HDR Bloom & Scandinavian Filmic Vignette post-processing
// built directly on Three.js WebGLRenderTarget (zero external postprocessing addon bloat).

import * as THREE from '../vendor/three.module.min.js';

const FULLSCREEN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLOOM_EXTRACT_FRAG = `
  uniform sampler2D uScene;
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;
  void main() {
    vec3 rawCol = texture2D(uScene, vUv).rgb;
    vec3 col = clamp(max(rawCol, vec3(0.0)), vec3(0.0), vec3(8.0));
    if (col.r != col.r || col.g != col.g || col.b != col.b) col = vec3(0.0);
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp(lum - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = (soft * soft) / (4.0 * uKnee + 1e-5);
    float contrib = max(soft, lum - uThreshold) / max(lum, 1e-5);
    gl_FragColor = vec4(col * max(0.0, contrib), 1.0);
  }
`;

const GAUSS_BLUR_FRAG = `
  uniform sampler2D uInput;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(uInput, vUv).rgb * 0.227027;
    sum += texture2D(uInput, vUv + uStep * 1.384615).rgb * 0.316216;
    sum += texture2D(uInput, vUv - uStep * 1.384615).rgb * 0.316216;
    sum += texture2D(uInput, vUv + uStep * 3.230769).rgb * 0.070270;
    sum += texture2D(uInput, vUv - uStep * 3.230769).rgb * 0.070270;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

const COMPOSITE_FRAG = `
  uniform sampler2D uScene;
  uniform sampler2D uBloom;
  uniform float uBloomStrength;
  uniform float uExposure;
  uniform float uVignette;
  uniform vec3 uVignetteTint;
  varying vec2 vUv;

  vec3 acesToneMap(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec3 hdr = texture2D(uScene, vUv).rgb + texture2D(uBloom, vUv).rgb * uBloomStrength;
    hdr *= uExposure;
    vec3 mapped = acesToneMap(hdr);

    // Subtle cinematic architectural vignette framing the Nordic curling arena
    vec2 centered = (vUv - 0.5) * vec2(1.16, 1.06);
    float vig = smoothstep(0.50, 1.10, length(centered));
    mapped = mix(mapped, mapped * uVignetteTint, vig * uVignette);

    vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
    gl_FragColor = vec4(srgb, 1.0);
  }
`;

export class CinematicPostPipeline {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    const rtType = renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: rtType };

    this.sceneRT = new THREE.WebGLRenderTarget(width, height, {
      ...opts,
      depthBuffer: true,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    const bw = Math.max(64, Math.floor(width / 4));
    const bh = Math.max(64, Math.floor(height / 4));
    this.bloomA = new THREE.WebGLRenderTarget(bw, bh, { ...opts, depthBuffer: false });
    this.bloomB = new THREE.WebGLRenderTarget(bw, bh, { ...opts, depthBuffer: false });

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadMesh = new THREE.Mesh(this.quadGeo, null);
    this.quadScene.add(this.quadMesh);

    this.extractMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLOOM_EXTRACT_FRAG,
      uniforms: {
        uScene: { value: this.sceneRT.texture },
        uThreshold: { value: 1.14 },
        uKnee: { value: 0.28 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: GAUSS_BLUR_FRAG,
      uniforms: {
        uInput: { value: null },
        uStep: { value: new THREE.Vector2(1 / bw, 0) },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        uScene: { value: this.sceneRT.texture },
        uBloom: { value: this.bloomA.texture },
        uBloomStrength: { value: 0.28 },
        uExposure: { value: 1.03 },
        uVignette: { value: 0.32 },
        uVignetteTint: { value: new THREE.Color(0.76, 0.72, 0.68) },
      },
      depthTest: false,
      depthWrite: false,
    });
  }

  /** Adjust bloom & vignette palette for indoor warm cedar vs Svalbard aurora night. */
  setMood(isGlacial) {
    this.extractMat.uniforms.uThreshold.value = isGlacial ? 0.98 : 1.16;
    this.compositeMat.uniforms.uBloomStrength.value = isGlacial ? 0.36 : 0.25;
    this.compositeMat.uniforms.uExposure.value = isGlacial ? 1.08 : 1.02;
    this.compositeMat.uniforms.uVignetteTint.value.setRGB(
      isGlacial ? 0.56 : 0.76,
      isGlacial ? 0.68 : 0.72,
      isGlacial ? 0.84 : 0.68
    );
  }

  resize(width, height) {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const bw = Math.max(64, Math.floor(w / 4));
    const bh = Math.max(64, Math.floor(h / 4));
    this.sceneRT.setSize(w, h);
    this.bloomA.setSize(bw, bh);
    this.bloomB.setSize(bw, bh);
  }

  /** Execute full HDR render -> Bloom extract -> Separable Gaussian Blur -> Vignette composite. */
  renderBloomAndVignette(scene, camera) {
    const r = this.renderer;
    const prevTM = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;

    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    this.quadMesh.material = this.extractMat;
    r.setRenderTarget(this.bloomA);
    r.render(this.quadScene, this.quadCam);

    const bw = this.bloomA.width;
    const bh = this.bloomA.height;
    this.quadMesh.material = this.blurMat;

    for (let pass = 0; pass < 2; pass++) {
      this.blurMat.uniforms.uInput.value = this.bloomA.texture;
      this.blurMat.uniforms.uStep.value.set((pass + 1) / bw, 0);
      r.setRenderTarget(this.bloomB);
      r.render(this.quadScene, this.quadCam);

      this.blurMat.uniforms.uInput.value = this.bloomB.texture;
      this.blurMat.uniforms.uStep.value.set(0, (pass + 1) / bh);
      r.setRenderTarget(this.bloomA);
      r.render(this.quadScene, this.quadCam);
    }

    this.quadMesh.material = this.compositeMat;
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);

    r.toneMapping = prevTM;
  }
}
