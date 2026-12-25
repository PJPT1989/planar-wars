// The last step to the screen: glow, tone mapping, a warm grade and a soft vignette.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const Final = {
  uniforms: { tDiffuse: { value: null }, uAspect: { value: 1.78 }, uExp: { value: .92 }, uFade: { value: 1 }, uBlur: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uAspect, uExp, uFade;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081;
      return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / b), 0., 1.); }
    void main(){
      vec3 c = aces(texture2D(tDiffuse, vUv).rgb * uExp * 1.45);
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, 1.12); c += vec3(-.004, .000, .010) * (1. - l) * (1. - l); c *= mix(vec3(1.), vec3(1.03, 1.0, .95), l);
      c *= 1. - .26 * pow(length((vUv - .5) * vec2(uAspect, 1.)) / 1.02, 2.4);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
      gl_FragColor = vec4((c + (h(gl_FragCoord.xy) - .5) * .008) * uFade, 1.);
    }`,
};

export class Post {
  constructor(renderer) { this.renderer = renderer; }

  setup(scene, camera, q, w, h, ratio) {
    this.composer?.dispose();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: [0, 2, 4][q] });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    if (q > 0) this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), .24, .5, 1.15));
    this.final = new ShaderPass(Final); this.composer.addPass(this.final);
    this.composer.setPixelRatio(ratio); this.composer.setSize(w, h); this.final.uniforms.uAspect.value = w / h;
  }

  render() { this.composer.render(); }
}
