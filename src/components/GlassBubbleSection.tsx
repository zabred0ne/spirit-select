import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createSpeechBubbleGeometry } from '../three/createSpeechBubbleGeometry';

gsap.registerPlugin(ScrollTrigger);

type RotationStyle = 'z-only' | 'z-plus-tilt';
type DispersionPreset = 'soft' | 'rich' | 'prism';

const DISPERSION_VALUES: Record<DispersionPreset, number> = {
  soft: 4.0,
  rich: 8.5,
  prism: 13.5,
};

/**
 * Generates a high-contrast dark studio environment map with vivid white, cyan,
 * periwinkle, and subtle magenta lightformers for jewel-like chromatic glass reflections.
 */
function createStudioGlassEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#04060f');

  const addPanel = (
    color: string,
    intensity: number,
    size: [number, number],
    position: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    mesh.position.set(...position);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Primary gleaming white rim strip (upper-left arc -> signature bright top-left highlight)
  addPanel('#ffffff', 5.2, [10, 2.2], [-6.5, 5.5, 4.5]);
  // Crisp white lower-right accent strip -> creates specular rim edge along bottom-right curve
  addPanel('#eef5ff', 4.6, [8, 1.8], [6.5, -4.8, 4.2]);
  // Cool Spirit periwinkle-cyan backlight ring panels -> double-wall luminous rim
  addPanel('#6ea4ff', 3.8, [12, 3.0], [0, 7.5, -4.0]);
  addPanel('#7de2ff', 4.0, [9, 2.5], [-7.5, -4.5, -2.5]);
  // Subtle spectral warm-magenta / gold accents to ignite rainbow iridescence & dispersion
  addPanel('#ff96e8', 3.0, [6, 2.0], [7.2, 4.0, -2.5]);
  addPanel('#ffd58a', 2.4, [5, 1.6], [-2.5, 6.5, 5.5]);
  addPanel('#7dffcf', 2.8, [6, 1.8], [3.5, -6.5, -3.5]);

  // Subtle back ring to illuminate the inner edge of the curved rim
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#9ab8ff').multiplyScalar(2.1),
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.4, 64), ringMat);
  ring.position.set(0, 0, -6.5);
  envScene.add(ring);

  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  // Dispose temporary envScene resources
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });

  return envRT.texture;
}

/**
 * Renders the crisp InterDisplay headline onto a high-DPI OPAQUE CanvasTexture
 * placed behind the glass bubble inside WebGL.
 * IMPORTANT: Must be opaque (transparent: false) so Three.js's transmission pass
 * captures it and physically refracts + prism-splits the letters through the glass!
 */
function createRefractedTextTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Exact solid #050710 base matching scene.background (seamless edges)
  ctx.fillStyle = '#050710';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle deep navy radial ambient glow behind the glass
  const bgGrad = ctx.createRadialGradient(1024, 540, 60, 1024, 540, 760);
  bgGrad.addColorStop(0, 'rgba(34, 50, 106, 0.36)');
  bgGrad.addColorStop(0.55, 'rgba(14, 20, 46, 0.16)');
  bgGrad.addColorStop(1, 'rgba(5, 7, 16, 0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp editorial typography overlapping behind the top rim of the glass bubble
  ctx.font =
    '600 250px "InterDisplay", "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textGrad = ctx.createLinearGradient(320, 0, 1720, 0);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(1, '#d3ddf8');
  ctx.fillStyle = textGrad;

  // Positioned right behind the top third of the bubble just like the reference
  ctx.fillText('Закрытый чат.', 1024, 325);

  // Subtle secondary accent line below
  ctx.font =
    '400 42px "InterDisplay", "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = 'rgba(211, 221, 248, 0.55)';
  ctx.fillText(
    'Прямой доступ к команде и закрытым анонсам Spirit Select',
    1024,
    845
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a soft 4-point optical star-glint sprite texture for specular rim sparkles
 */
function createStarGlintTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // Soft core halo
  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.65);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.2, 'rgba(220, 236, 255, 0.75)');
  core.addColorStop(0.55, 'rgba(141, 170, 255, 0.14)');
  core.addColorStop(1, 'rgba(141, 170, 255, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point lens flare rays
  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 2; i++) {
    const ray = ctx.createLinearGradient(-half, 0, half, 0);
    ray.addColorStop(0, 'rgba(255,255,255,0)');
    ray.addColorStop(0.45, 'rgba(235,244,255,0.45)');
    ray.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    ray.addColorStop(0.55, 'rgba(235,244,255,0.45)');
    ray.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-half, -1.4, size, 2.8);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function GlassBubbleSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  const [rotationStyle, setRotationStyle] =
    useState<RotationStyle>('z-plus-tilt');
  const [dispersionPreset, setDispersionPreset] =
    useState<DispersionPreset>('rich');
  const [scrollDeg, setScrollDeg] = useState(0);

  // Refs synced into the RAF loop without re-creating the WebGL context
  const rotationStyleRef = useRef<RotationStyle>(rotationStyle);
  const glassMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  useEffect(() => {
    rotationStyleRef.current = rotationStyle;
  }, [rotationStyle]);

  useEffect(() => {
    if (glassMatRef.current) {
      glassMatRef.current.dispersion = DISPERSION_VALUES[dispersionPreset];
    }
  }, [dispersionPreset]);

  useEffect(() => {
    const container = mountRef.current;
    const section = sectionRef.current;
    if (!container || !section) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Renderer tuned for silky glass transmission + crisp DPR
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050710');

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.05, 5.4);

    // Custom high-contrast studio lightformers environment
    const envTex = createStudioGlassEnvMap(renderer);
    scene.environment = envTex;

    // Subtle key + rim point lights to enrich specular sparkle during rotation
    const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
    keyLight.position.set(-4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#8daaff', 1.8);
    rimLight.position.set(4.5, -3.5, 3);
    scene.add(rimLight);

    // Background refracted typography plane (OPAQUE inside WebGL so transmission refracts & splits it!)
    let textTex = createRefractedTextTexture();
    const textPlaneGeo = new THREE.PlaneGeometry(9.6, 4.8);
    const textPlaneMat = new THREE.MeshBasicMaterial({
      map: textTex,
      transparent: false,
      depthWrite: true,
    });
    const textPlane = new THREE.Mesh(textPlaneGeo, textPlaneMat);
    textPlane.position.set(0, 0.12, -1.2);
    scene.add(textPlane);

    // Re-render text texture once InterDisplay webfont finishes loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const refreshed = createRefractedTextTexture();
        textPlaneMat.map = refreshed;
        textPlaneMat.needsUpdate = true;
        textTex.dispose();
        textTex = refreshed;
      });
    }

    // Procedural sculpted blown-glass speech bubble
    const bubbleGeo = createSpeechBubbleGeometry(5);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      transmission: 1.0,
      opacity: 1.0,
      transparent: false,
      roughness: 0.025,
      metalness: 0.0,
      ior: 1.52,
      thickness: 1.45,
      dispersion: DISPERSION_VALUES[dispersionPreset],
      iridescence: 0.92,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [130, 520],
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      specularIntensity: 1.45,
      specularColor: new THREE.Color('#eef5ff'),
      attenuationColor: new THREE.Color('#c8dcff'),
      attenuationDistance: 6.5,
      envMapIntensity: 1.65,
    });
    glassMatRef.current = glassMat;

    const bubbleGroup = new THREE.Group();
    const bubbleMesh = new THREE.Mesh(bubbleGeo, glassMat);
    bubbleGroup.add(bubbleMesh);

    // Two delicate optical star glints perched on the upper-left & lower-right rim
    const glintTex = createStarGlintTexture();
    const glintMat1 = new THREE.SpriteMaterial({
      map: glintTex,
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glint1 = new THREE.Sprite(glintMat1);
    glint1.position.set(-0.98, 0.68, 0.28);
    glint1.scale.set(0.42, 0.42, 1);
    bubbleGroup.add(glint1);

    const glintMat2 = glintMat1.clone();
    glintMat2.opacity = 0.78;
    const glint2 = new THREE.Sprite(glintMat2);
    glint2.position.set(0.92, -0.62, 0.28);
    glint2.scale.set(0.48, 0.48, 1);
    bubbleGroup.add(glint2);

    // Slight downward framing so the top edge overlaps "Закрытый чат." like the reference
    bubbleGroup.position.set(0, -0.14, 0.15);
    scene.add(bubbleGroup);

    // Scroll-driven Z rotation (and gentle optional X/Y tilt) via GSAP ScrollTrigger
    const scrollState = { progress: 0.5 };
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      scrub: 0.6,
      onUpdate: (self) => {
        scrollState.progress = self.progress;
        const deg = Math.round((self.progress - 0.5) * 34);
        setScrollDeg(deg);
      },
    });

    // Subtle pointer tracking for live reflections
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      pointer.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };
    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave, { passive: true });

    // Responsive sizing
    const updateSize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      // Scale framing gracefully for narrow/wide screens
      camera.position.z = w < 768 ? 6.9 : 5.35;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    updateSize();

    // Only render WebGL while section is visible in viewport (0% GPU usage elsewhere!)
    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '150px 0px' }
    );
    io.observe(section);

    // Smooth animation loop
    let rafId = 0;
    let currentRotZ = 0;
    let currentRotX = 0;
    let currentRotY = 0;
    let currentPosY = -0.14;
    const clock = new THREE.Clock();

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const t = clock.getElapsedTime();

      // Smooth pointer damping
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      // Primary scroll-driven Z-axis rotation (-17° -> +17°)
      const centered = scrollState.progress - 0.5;
      const targetRotZ = prefersReduced ? 0.08 : -centered * 0.62;

      const allowTilt =
        !prefersReduced && rotationStyleRef.current === 'z-plus-tilt';
      const targetRotX = allowTilt
        ? centered * 0.22 + pointer.y * 0.14 + Math.sin(t * 0.7) * 0.025
        : 0;
      const targetRotY = allowTilt
        ? centered * 0.28 + pointer.x * 0.18 + Math.cos(t * 0.55) * 0.03
        : 0;

      // Subtle vertical float + scroll parallax
      const targetPosY =
        -0.14 +
        (prefersReduced ? 0 : centered * 0.24 + Math.sin(t * 0.9) * 0.025);

      currentRotZ += (targetRotZ - currentRotZ) * 0.085;
      currentRotX += (targetRotX - currentRotX) * 0.085;
      currentRotY += (targetRotY - currentRotY) * 0.085;
      currentPosY += (targetPosY - currentPosY) * 0.085;

      bubbleGroup.rotation.set(currentRotX, currentRotY, currentRotZ);
      bubbleGroup.position.y = currentPosY;

      // Subtle shimmer on optical star glints tied to rotation
      const shimmer = 0.65 + 0.35 * Math.sin(t * 1.4 + currentRotZ * 4.0);
      glintMat1.opacity = 0.55 + shimmer * 0.35;
      glintMat2.opacity = 0.5 + (1 - shimmer * 0.5) * 0.38;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      st.kill();
      io.disconnect();
      ro.disconnect();
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);

      bubbleGeo.dispose();
      glassMat.dispose();
      textPlaneGeo.dispose();
      textPlaneMat.dispose();
      textTex.dispose();
      glintTex.dispose();
      glintMat1.dispose();
      glintMat2.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      glassMatRef.current = null;
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="glass-bubble-demo"
      aria-label="3D Glass Speech Bubble Prototype"
      className="relative flex min-h-[115svh] w-full flex-col items-center justify-center overflow-hidden bg-[#050710]"
    >
      {/* Top gradient bridge seamlessly continuing from Features horizon (#95ADFA -> #050710) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-44"
        style={{
          backgroundImage:
            'linear-gradient(180deg, rgb(149, 173, 250) 0%, rgba(47, 59, 108, 0.45) 45%, rgba(5, 7, 16, 0) 100%)',
        }}
      />

      {/* Live WebGL Glass Canvas */}
      <div ref={mountRef} className="h-[100svh] w-full" />

      {/* Minimal Prototype HUD overlaid cleanly at the bottom */}
      <div className="pointer-events-auto absolute bottom-8 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0b0f22]/70 px-4 py-2.5 text-[11px] text-white/80 backdrop-blur-xl">
        <span className="font-medium tracking-[0.06em] text-[#8daaff] uppercase">
          3D Glass · Z: {scrollDeg >= 0 ? `+${scrollDeg}°` : `${scrollDeg}°`}
        </span>

        <span className="h-3.5 w-px bg-white/12" />

        {/* Rotation mode toggle */}
        <div className="flex items-center gap-1 rounded-lg bg-white/6 p-0.5">
          {(
            [
              { id: 'z-only', label: 'Только Z' },
              { id: 'z-plus-tilt', label: 'Z + 3D-блики' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRotationStyle(opt.id)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-all active:scale-[0.97] ${
                rotationStyle === opt.id
                  ? 'bg-white text-[#050710]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <span className="h-3.5 w-px bg-white/12" />

        {/* Dispersion preset toggle */}
        <div className="flex items-center gap-1 rounded-lg bg-white/6 p-0.5">
          {(
            [
              { id: 'soft', label: 'Мягкая' },
              { id: 'rich', label: 'Призма' },
              { id: 'prism', label: 'Макс RGB' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDispersionPreset(opt.id)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-all active:scale-[0.97] ${
                dispersionPreset === opt.id
                  ? 'bg-[#567de9] text-white'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
