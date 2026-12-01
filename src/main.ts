import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const container = document.querySelector<HTMLDivElement>('#canvas-container');

if (!container) {
  throw new Error('Não foi possível encontrar o elemento #canvas-container.');
}

const soundButton = document.querySelector<HTMLButtonElement>('#sound-button');
const sound = document.querySelector<HTMLAudioElement>('#black-hole-sound');
const soundError = document.querySelector<HTMLParagraphElement>('#sound-error');

if (!soundButton || !sound || !soundError) {
  throw new Error('Não foi possível encontrar os controles de áudio.');
}

const showSoundError = (error: unknown): void => {
  console.error('Não foi possível reproduzir o áudio:', error);
  soundError.textContent = 'Não foi possível reproduzir o áudio. Tente novamente.';
  soundError.hidden = false;
};

soundButton.addEventListener('click', () => {
  if (!sound.paused) {
    sound.pause();
    return;
  }

  soundError.hidden = true;
  if (sound.error) sound.load();
  sound.play().catch(showSoundError);
});

sound.addEventListener('error', () => {
  showSoundError(sound.error);
  soundButton.textContent = 'Ativar som';
});
sound.addEventListener('play', () => {
  soundButton.textContent = 'Pausar som';
});
sound.addEventListener('pause', () => {
  soundButton.textContent = 'Ativar som';
});
sound.addEventListener('ended', () => {
  soundButton.textContent = 'Ativar som';
});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#030108');

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.1,
  120,
);
camera.position.set(0, 8.5, -0.5);
const renderCamera = camera.clone();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
const rayTarget = new THREE.WebGLRenderTarget(1, 1);
const rayScene = new THREE.Scene();
const lensingScene = new THREE.Scene();
const lensingCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
lensingCamera.position.z = 1;
const colorCycle = { value: 0 };

const lensingMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uScene: { value: rayTarget.texture },
    uTime: { value: 0 },
    uColorCycle: colorCycle,
    uResolution: {
      value: new THREE.Vector2(window.innerWidth, window.innerHeight),
    },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uDistantView: { value: 0 },
    uHorizonRadius: { value: 0 },
    uBackground: { value: scene.background },
  },
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uScene;
    uniform float uTime;
    uniform float uColorCycle;
    uniform vec2 uResolution;
    uniform vec2 uCenter;
    uniform float uDistantView;
    uniform float uHorizonRadius;
    uniform vec3 uBackground;
    varying vec2 vUv;

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 offset = (vUv - uCenter) * vec2(aspect, 1.0);
      float radius = length(offset);
      float angle = atan(offset.y, offset.x);
      float ringRadius = mix(uHorizonRadius, 0.22, uDistantView);
      // Map the rendered scene into an increasingly narrow circular band.
      float compression = mix(1.0, 0.018, uDistantView);
      float sourceRadius = uHorizonRadius + (radius - ringRadius) / compression;
      vec2 direction = offset / max(radius, 0.00001);
      vec2 sourceUv = uCenter + direction * max(sourceRadius, 0.0) / vec2(aspect, 1.0);
      float sourceInside = step(0.0, sourceRadius)
                         * step(0.0, sourceUv.x) * step(sourceUv.x, 1.0)
                         * step(0.0, sourceUv.y) * step(sourceUv.y, 1.0);
      vec3 sceneColor = mix(
        uBackground,
        texture2D(uScene, clamp(sourceUv, 0.0, 1.0)).rgb,
        sourceInside
      );

      if (uDistantView < 0.999 && sourceInside > 0.0) {
        vec2 bloomStep = vec2(0.012 / aspect, 0.012);
        vec3 bloom = vec3(0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv + vec2(bloomStep.x, 0.0), 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv - vec2(bloomStep.x, 0.0), 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv + vec2(0.0, bloomStep.y), 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv - vec2(0.0, bloomStep.y), 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv + bloomStep, 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv - bloomStep, 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv + vec2(bloomStep.x, -bloomStep.y), 0.0, 1.0)).rgb - 0.45, 0.0);
        bloom += max(texture2D(uScene, clamp(sourceUv + vec2(-bloomStep.x, bloomStep.y), 0.0, 1.0)).rgb - 0.45, 0.0);
        sceneColor += bloom * 0.16 * (1.0 - uDistantView);
      }

      float thickness = mix(0.014, 0.0028, uDistantView);
      float primary = exp(-pow((radius - ringRadius) / thickness, 2.0));
      float secondary = exp(-pow(
        (radius - ringRadius + thickness * 1.9) / (thickness * 0.48),
        2.0
      ));
      float glow = exp(-pow((radius - ringRadius) / (thickness * 4.5), 2.0));
      float distantShimmer = 0.88 + 0.12 * sin(angle * 4.0 + uTime * 0.45);
      float ringStrength = smoothstep(0.35, 1.0, uDistantView);

      vec3 ringColor = mix(vec3(0.55, 0.05, 0.9), vec3(0.80, 0.08, 0.55), uColorCycle);
      vec3 ringHighlight = mix(vec3(0.85, 0.65, 1.0), vec3(1.0, 0.86, 0.65), uColorCycle);
      vec3 light = ringColor * glow * 0.35
                 + mix(ringColor, ringHighlight, 0.65) * primary * 0.85
                 + ringHighlight * secondary * 0.5;
      gl_FragColor = vec4(sceneColor + light * distantShimmer * ringStrength, 1.0);
      #include <colorspace_fragment>
    }
  `,
  depthTest: false,
  depthWrite: false,
});

const distantLensingRing = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  lensingMaterial,
);
lensingScene.add(distantLensingRing);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.8;
controls.minDistance = 3.6;
controls.maxDistance = 18;
controls.minPolarAngle = 0.015;
controls.maxPolarAngle = Math.PI - 0.015;
controls.update();

const starsGeometry = new THREE.BufferGeometry();
const starPositions = new Float32Array(1500 * 3);

for (let index = 0; index < starPositions.length; index += 3) {
  const direction = new THREE.Vector3(
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
  ).normalize();
  const distance = 28 + Math.random() * 30;

  starPositions[index] = direction.x * distance;
  starPositions[index + 1] = direction.y * distance;
  starPositions[index + 2] = direction.z * distance;
}

starsGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(starPositions, 3),
);

const starField = new THREE.Points(
  starsGeometry,
  new THREE.PointsMaterial({
    color: '#bcb4ff',
    size: 0.055,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
    depthWrite: false,
  }),
);
scene.add(starField);

const accretionDisk = new THREE.Group();
accretionDisk.rotation.x = -0.1;
accretionDisk.rotation.y = 0.06;
scene.add(accretionDisk);

const noiseSize = 32;
const noiseData = new Uint8Array(noiseSize ** 3);
for (let index = 0; index < noiseData.length; index++) {
  noiseData[index] = Math.floor(Math.random() * 256);
}
const gasNoise = new THREE.Data3DTexture(noiseData, noiseSize, noiseSize, noiseSize);
gasNoise.format = THREE.RedFormat;
gasNoise.minFilter = THREE.LinearFilter;
gasNoise.magFilter = THREE.LinearFilter;
gasNoise.wrapS = THREE.RepeatWrapping;
gasNoise.wrapT = THREE.RepeatWrapping;
gasNoise.wrapR = THREE.RepeatWrapping;
gasNoise.unpackAlignment = 1;
gasNoise.needsUpdate = true;

const rayMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: {
    uBackground: { value: sceneTarget.texture },
    uTime: { value: 0 },
    uColorCycle: colorCycle,
    uNoise: { value: gasNoise },
    uCameraPosition: { value: new THREE.Vector3() },
    uCameraWorld: { value: new THREE.Matrix4() },
    uProjectionInverse: { value: new THREE.Matrix4() },
    uWorldToDisk: { value: new THREE.Matrix4() },
    uDistantView: { value: 0 },
  },
  vertexShader: `
    out vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uBackground;
    uniform float uTime;
    uniform float uColorCycle;
    uniform highp sampler3D uNoise;
    uniform vec3 uCameraPosition;
    uniform mat4 uCameraWorld;
    uniform mat4 uProjectionInverse;
    uniform mat4 uWorldToDisk;
    uniform float uDistantView;
    in vec2 vUv;
    out vec4 outColor;

    void main() {
      vec3 background = texture(uBackground, vUv).rgb;
      if (uDistantView >= 0.999) {
        outColor = vec4(background, 1.0);
        return;
      }

      vec4 viewPoint = uProjectionInverse * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
      vec3 direction = normalize(mat3(uWorldToDisk) * mat3(uCameraWorld)
                               * (viewPoint.xyz / viewPoint.w));
      vec3 point = uCameraPosition;
      vec3 velocity = direction;
      vec3 angularMomentum = cross(point, velocity);
      float angularMomentumSquared = dot(angularMomentum, angularMomentum);
      if (dot(point, velocity) >= 0.0 || angularMomentumSquared > 36.0) {
        outColor = vec4(background, 1.0);
        return;
      }

      const float horizonRadius = 0.4;
      float escapeRadius = max(length(point) + 1.0, 8.0);
      vec3 light = vec3(0.0);
      float opacity = 0.0;
      bool captured = false;
      bool escaped = false;
      // Approximate Schwarzschild photon trajectories using adaptive steps.
      for (int i = 0; i < 240; i++) {
        float distance = length(point);
        if (distance <= horizonRadius) {
          captured = true;
          break;
        }
        if (distance > escapeRadius && dot(point, velocity) > 0.0) {
          escaped = true;
          break;
        }

        float stepLength = clamp(distance * 0.06, 0.018, 0.32);
        if (abs(point.z) < 0.7 && distance < 5.5) stepLength = min(stepLength, 0.065);
        float stepTime = stepLength / max(length(velocity), 0.2);
        vec3 acceleration = -1.5 * horizonRadius * angularMomentumSquared * point
                          / pow(distance, 5.0);
        vec3 midpoint = point + velocity * (stepTime * 0.5);
        vec3 midpointVelocity = velocity + acceleration * (stepTime * 0.5);
        float midpointDistance = max(length(midpoint), horizonRadius);
        vec3 midpointAcceleration = -1.5 * horizonRadius * angularMomentumSquared * midpoint
                                  / pow(midpointDistance, 5.0);
        point += midpointVelocity * stepTime;
        velocity += midpointAcceleration * stepTime;

        float radius = length(midpoint.xy);
        if (abs(midpoint.z) > 0.7 || radius < 1.02 || radius > 5.15) continue;
        float edge = smoothstep(1.02, 1.35, radius)
                   * (1.0 - smoothstep(2.8, 5.15, radius));
        float orbit = uTime * (0.08 + 0.24 / (radius + 0.6)) + 0.75 * log(radius);
        mat2 rotation = mat2(cos(orbit), -sin(orbit), sin(orbit), cos(orbit));
        vec2 flow = rotation * midpoint.xy;
        vec3 coordinates = vec3(flow * 0.075, midpoint.z * 0.18);
        float cloud = textureLod(uNoise, coordinates + vec3(0.0, 0.0, uTime * 0.003), 0.0).r;
        float detail = textureLod(uNoise, coordinates * 2.3
                                + vec3(0.31, 0.17, -uTime * 0.004), 0.0).r;
        float height = 0.09 + 0.15 * smoothstep(1.1, 3.4, radius);
        float vertical = exp(-pow(midpoint.z / height, 2.0) * 1.7);
        float density = edge * vertical * smoothstep(0.32, 0.72, cloud * 0.7 + detail * 0.3);
        float heat = 1.0 - smoothstep(1.2, 4.6, radius);
        float hotGas = smoothstep(0.43, 0.72, cloud * 0.6 + detail * 0.4 + heat * 0.12);
        vec3 violet = mix(vec3(0.30, 0.025, 0.75), vec3(0.58, 0.035, 0.62), uColorCycle);
        vec3 gold = mix(vec3(1.0, 0.42, 0.20), vec3(1.0, 0.60, 0.12), uColorCycle);
        vec3 white = mix(vec3(1.0, 0.84, 0.80), vec3(1.0, 0.95, 0.72), uColorCycle);
        float innerHeat = smoothstep(0.2, 0.85, heat);
        vec3 color = mix(violet, gold, innerHeat * (0.7 + hotGas * 0.3));
        color = mix(color, white, innerHeat * (0.45 + hotGas * 0.5));
        float viewBrightness = mix(1.0, 3.5, abs(direction.z));
        float sampleOpacity = 1.0 - exp(-density * stepLength * (0.9 + heat * 2.1) * viewBrightness);
        light += (1.0 - opacity) * sampleOpacity * color;
        opacity += (1.0 - opacity) * sampleOpacity;
      }
      if (captured || !escaped) background = vec3(0.0);
      outColor = vec4(light + (1.0 - opacity) * background, 1.0);
    }
  `,
  depthTest: false,
  depthWrite: false,
});

rayScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rayMaterial));

const clock = new THREE.Clock();
const starMaterial = starField.material;
const horizonScreenPosition = new THREE.Vector3();
const viewDirection = new THREE.Vector3();
let renderDistance = camera.position.distanceTo(controls.target);

function onResize(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderCamera.aspect = camera.aspect;
  renderCamera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  const drawingBufferSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  sceneTarget.setSize(drawingBufferSize.x, drawingBufferSize.y);
  rayTarget.setSize(
    Math.max(1, Math.floor(drawingBufferSize.x * 0.8)),
    Math.max(1, Math.floor(drawingBufferSize.y * 0.8)),
  );
  lensingMaterial.uniforms.uResolution.value.set(
    drawingBufferSize.x,
    drawingBufferSize.y,
  );
}

function animate(): void {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.1);
  colorCycle.value = (1 + Math.cos(clock.elapsedTime * 0.22)) * 0.5;
  controls.update();
  viewDirection.copy(camera.position).sub(controls.target);
  const targetDistance = viewDirection.length();
  // Smooth only the rendered distance; OrbitControls keeps the user's angle.
  renderDistance += (targetDistance - renderDistance) * (1 - Math.exp(-7 * delta));
  renderCamera.position.copy(controls.target).addScaledVector(
    viewDirection.normalize(),
    renderDistance,
  );
  renderCamera.quaternion.copy(camera.quaternion);
  renderCamera.updateMatrixWorld();

  const distantView = THREE.MathUtils.smoothstep(renderDistance, 10.5, 15.5);
  const closeView = 1 - distantView;

  horizonScreenPosition.set(0, 0, 0).project(renderCamera);
  accretionDisk.updateMatrixWorld();
  rayMaterial.uniforms.uCameraPosition.value.copy(renderCamera.position);
  accretionDisk.worldToLocal(rayMaterial.uniforms.uCameraPosition.value);
  rayMaterial.uniforms.uCameraWorld.value.copy(renderCamera.matrixWorld);
  rayMaterial.uniforms.uProjectionInverse.value.copy(renderCamera.projectionMatrixInverse);
  rayMaterial.uniforms.uWorldToDisk.value.copy(accretionDisk.matrixWorld).invert();
  rayMaterial.uniforms.uTime.value = clock.elapsedTime;
  rayMaterial.uniforms.uDistantView.value = distantView;
  lensingMaterial.uniforms.uTime.value = clock.elapsedTime;
  lensingMaterial.uniforms.uCenter.value.set(
    horizonScreenPosition.x * 0.5 + 0.5,
    horizonScreenPosition.y * 0.5 + 0.5,
  );
  lensingMaterial.uniforms.uDistantView.value = distantView;
  lensingMaterial.uniforms.uHorizonRadius.value =
    1 / (2 * Math.tan(THREE.MathUtils.degToRad(renderCamera.fov) / 2)
      * Math.sqrt(renderDistance * renderDistance - 1));
  starField.rotation.y += 0.009 * delta;
  starMaterial.opacity = 0.8 * closeView;
  renderer.setRenderTarget(sceneTarget);
  renderer.render(scene, renderCamera);
  renderer.setRenderTarget(rayTarget);
  renderer.render(rayScene, lensingCamera);
  renderer.setRenderTarget(null);
  renderer.render(lensingScene, lensingCamera);
}

window.addEventListener('resize', onResize);
onResize();
animate();
