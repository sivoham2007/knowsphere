import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../lib/webglUtils';

export type MultiversePortalPhase = 'idle' | 'activating' | 'entering';

// Pre-allocated scratch helpers for zero-GC per-frame updates
const _dummy = new THREE.Object3D();
const _tempVec = new THREE.Vector3();
const _tempColor = new THREE.Color();

function createHologramDocTexture(
  tag: string,
  accentHex: string,
  sublabel: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 192, 256);
  grad.addColorStop(0, 'rgba(14, 34, 84, 0.94)');
  grad.addColorStop(0.6, 'rgba(9, 19, 48, 0.94)');
  grad.addColorStop(1, 'rgba(18, 12, 52, 0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 192, 256);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 184, 248);

  // Subtle holographic scanlines
  ctx.fillStyle = 'rgba(125, 211, 252, 0.08)';
  for (let y = 12; y < 244; y += 10) {
    ctx.fillRect(10, y, 172, 2);
  }

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(22, 24, 148, 44, 10);
  ctx.fill();

  ctx.fillStyle = '#040817';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, 96, 47);

  ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(sublabel, 96, 92);

  // Simulated semantic lines & triple bars
  ctx.fillStyle = 'rgba(148, 197, 255, 0.45)';
  ctx.fillRect(24, 118, 136, 7);
  ctx.fillRect(24, 134, 118, 7);
  ctx.fillRect(24, 150, 144, 7);
  ctx.fillRect(24, 174, 104, 7);
  ctx.fillRect(24, 190, 128, 7);

  // Mini knowledge triad glyph at bottom
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 224);
  ctx.lineTo(96, 212);
  ctx.lineTo(146, 224);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Deep procedural nebula cloud shader backdrop */
function CosmicNebulaBackdrop({
  portalPhase,
}: {
  portalPhase: MultiversePortalPhase;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    }),
    []
  );

  useFrame((state, delta) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
    const target = portalPhase === 'entering' ? 1.85 : portalPhase === 'activating' ? 1.35 : 1.0;
    matRef.current.uniforms.uIntensity.value = THREE.MathUtils.damp(
      matRef.current.uniforms.uIntensity.value,
      target,
      4.5,
      delta
    );
  });

  return (
    <mesh position={[0, 0, -18]} scale={[44, 28, 1]}>
      <planeGeometry args={[1, 1, 1, 1]} />
      <shaderMaterial
        ref={matRef}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform float uTime;
          uniform float uIntensity;
          varying vec2 vUv;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }

          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          float fbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * noise(p);
              p = p * 2.02 + vec2(13.1, 7.7);
              a *= 0.5;
            }
            return v;
          }

          void main() {
            vec2 uv = vUv;
            vec2 centered = uv - 0.5;
            float dist = length(centered * vec2(1.35, 1.0));

            float t = uTime * 0.045;
            float n1 = fbm(uv * 3.1 + vec2(t, -t * 0.6));
            float n2 = fbm(uv * 5.2 + vec2(-t * 0.8, t * 0.5) + n1 * 0.8);

            vec3 deepSpace = vec3(0.012, 0.022, 0.068);
            vec3 nebulaBlue = vec3(0.06, 0.22, 0.58);
            vec3 nebulaCyan = vec3(0.12, 0.68, 0.92);
            vec3 nebulaViolet = vec3(0.42, 0.16, 0.72);

            float cloudCyan = smoothstep(0.32, 0.88, n1) * smoothstep(0.85, 0.12, dist);
            float cloudViolet = smoothstep(0.38, 0.86, n2) * smoothstep(0.95, 0.2, length(uv - vec2(0.72, 0.35)));
            float cloudLeft = smoothstep(0.35, 0.84, n1 * 0.9 + n2 * 0.2) * smoothstep(0.85, 0.15, length(uv - vec2(0.24, 0.65)));

            vec3 col = deepSpace;
            col += nebulaBlue * cloudCyan * 0.42;
            col += nebulaCyan * pow(cloudCyan, 1.8) * 0.26;
            col += nebulaViolet * (cloudViolet + cloudLeft * 0.7) * 0.36;

            // Central dimensional ambient halo
            float centerGlow = exp(-dist * 3.6);
            col += mix(nebulaCyan, nebulaViolet, 0.45) * centerGlow * 0.28 * uIntensity;

            gl_FragColor = vec4(col, 0.92);
          }
        `}
      />
    </mesh>
  );
}

/** Multi-depth parallax cosmic starfield */
function DeepSpaceStarfield({ count }: { count: number }) {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, uniforms } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#e0f2fe'),
      new THREE.Color('#7dd3fc'),
      new THREE.Color('#93c5fd'),
      new THREE.Color('#c4b5fd'),
      new THREE.Color('#f8fafc'),
    ];

    for (let i = 0; i < count; i++) {
      const r = 13 + ((i * 53) % 240) / 10;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * ((i + 0.5) / count)));
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      positions[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) * 0.95 + 3;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = (i * 1.37) % (Math.PI * 2);
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    return {
      geometry: geom,
      uniforms: { uTime: { value: 0 } },
    };
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, delta) => {
    uniforms.uTime.value = state.clock.getElapsedTime();
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.012;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        vertexShader={`
          attribute float aPhase;
          uniform float uTime;
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            vColor = color;
            float twinkle = 0.55 + 0.45 * sin(uTime * 1.4 + aPhase);
            vAlpha = twinkle;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp((38.0 / max(1.0, -mvPosition.z)) * (0.75 + twinkle * 0.5), 1.4, 4.8);
            gl_Position = projectionMatrix * mvPosition;
          }
        `}
        fragmentShader={`
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float radial = smoothstep(0.5, 0.05, d);
            gl_FragColor = vec4(vColor, radial * vAlpha * 0.92);
          }
        `}
      />
    </points>
  );
}

/** Spiral mini-galaxy representing a distinct knowledge dimension */
function MiniKnowledgeGalaxy({
  position,
  tilt,
  scale,
  coreColorHex,
  armColorHex,
  spinSpeed,
  starCount = 260,
}: {
  position: [number, number, number];
  tilt: [number, number, number];
  scale: number;
  coreColorHex: string;
  armColorHex: string;
  spinSpeed: number;
  starCount?: number;
}) {
  const galaxyRef = useRef<THREE.Group>(null);

  const geometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const coreColor = new THREE.Color(coreColorHex);
    const armColor = new THREE.Color(armColorHex);
    const arms = 3;

    for (let i = 0; i < starCount; i++) {
      const t = i / starCount;
      const radius = Math.pow(t, 0.72) * 1.95;
      const armAngle = ((i % arms) / arms) * Math.PI * 2;
      const spinAngle = radius * 2.45;
      const scatter = (((i * 31) % 100) / 100 - 0.5) * (0.28 + radius * 0.14);
      const yOffset = (((i * 19) % 100) / 100 - 0.5) * (0.18 * (1 - t * 0.6));

      positions[i * 3] = Math.cos(armAngle + spinAngle) * radius + scatter;
      positions[i * 3 + 1] = yOffset;
      positions[i * 3 + 2] = Math.sin(armAngle + spinAngle) * radius + scatter * 0.8;

      _tempColor.copy(coreColor).lerp(armColor, t);
      colors[i * 3] = _tempColor.r;
      colors[i * 3 + 1] = _tempColor.g;
      colors[i * 3 + 2] = _tempColor.b;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, [armColorHex, coreColorHex, starCount]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (galaxyRef.current) {
      galaxyRef.current.rotation.y += delta * spinSpeed;
    }
  });

  return (
    <group position={position} rotation={tilt} scale={scale}>
      <group ref={galaxyRef}>
        {/* Galactic core jewel */}
        <mesh>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshBasicMaterial color={coreColorHex} transparent opacity={0.92} />
        </mesh>
        <mesh>
          <ringGeometry args={[0.2, 0.65, 32]} />
          <meshBasicMaterial
            color={armColorHex}
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <points geometry={geometry}>
          <pointsMaterial
            size={0.075}
            vertexColors
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      </group>
    </group>
  );
}

/** Central AI Knowledge Sphere containing hundreds of instanced glowing nodes & neural filaments */
function CentralAIKnowledgeSphere({
  nodeCount,
  portalPhase,
}: {
  nodeCount: number;
  portalPhase: MultiversePortalPhase;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const cageRef = useRef<THREE.Mesh>(null);

  const { nodeMeta, lineGeometry } = useMemo(() => {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const palette = ['#38bdf8', '#60a5fa', '#818cf8', '#a855f7', '#22d3ee'];
    const positions: THREE.Vector3[] = [];
    const meta: Array<{ basePos: THREE.Vector3; scale: number; phase: number; color: string }> = [];

    for (let i = 0; i < nodeCount; i++) {
      const y = 1 - (i / Math.max(1, nodeCount - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const shell = 1.08 + (i % 4) * 0.21;
      const pos = new THREE.Vector3(
        Math.cos(theta) * radiusAtY * shell,
        y * shell,
        Math.sin(theta) * radiusAtY * shell
      );
      positions.push(pos);
      meta.push({
        basePos: pos,
        scale: i % 7 === 0 ? 1.45 : i % 3 === 0 ? 1.15 : 0.85,
        phase: (i * 0.43) % (Math.PI * 2),
        color: palette[i % palette.length],
      });
    }

    // Build interconnected neural edges between nearby nodes
    const segPositions: number[] = [];
    const segColors: number[] = [];
    const c1 = new THREE.Color('#38bdf8');
    const c2 = new THREE.Color('#a855f7');

    for (let i = 0; i < positions.length; i++) {
      let connections = 0;
      for (let j = i + 1; j < positions.length && connections < 3; j++) {
        const dSq = positions[i].distanceToSquared(positions[j]);
        if (dSq < 0.56) {
          segPositions.push(
            positions[i].x,
            positions[i].y,
            positions[i].z,
            positions[j].x,
            positions[j].y,
            positions[j].z
          );
          const mixA = i % 2 === 0 ? c1 : c2;
          const mixB = j % 2 === 0 ? c1 : c2;
          segColors.push(mixA.r, mixA.g, mixA.b, mixB.r, mixB.g, mixB.b);
          connections++;
        }
      }
    }

    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(segPositions, 3));
    lines.setAttribute('color', new THREE.Float32BufferAttribute(segColors, 3));

    return { nodeMeta: meta, lineGeometry: lines };
  }, [nodeCount]);

  useEffect(() => {
    return () => {
      lineGeometry.dispose();
    };
  }, [lineGeometry]);

  // Initialize instance transforms and per-instance tints once
  useEffect(() => {
    const mesh = instancedRef.current;
    if (!mesh) return;
    nodeMeta.forEach((n, i) => {
      _dummy.position.copy(n.basePos);
      _dummy.scale.setScalar(n.scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      _tempColor.set(n.color);
      mesh.setColorAt(i, _tempColor);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [nodeMeta]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const speedMult = portalPhase === 'entering' ? 4.2 : portalPhase === 'activating' ? 2.1 : 1.0;

    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.22 * speedMult;
      groupRef.current.rotation.x = Math.sin(t * 0.35) * 0.12;
      groupRef.current.position.y = Math.sin(t * 0.85) * 0.12;
      const targetGroupScale = portalPhase === 'entering' ? 1.18 : portalPhase === 'activating' ? 1.06 : 1.0;
      const s = THREE.MathUtils.damp(groupRef.current.scale.x, targetGroupScale, 5, delta);
      groupRef.current.scale.setScalar(s);
    }

    if (cageRef.current) {
      cageRef.current.rotation.z -= delta * 0.15 * speedMult;
    }

    const mesh = instancedRef.current;
    if (mesh) {
      for (let i = 0; i < nodeMeta.length; i++) {
        const n = nodeMeta[i];
        const pulse = 1 + Math.sin(t * 2.2 + n.phase) * 0.18;
        _tempVec.copy(n.basePos).multiplyScalar(1 + Math.sin(t * 1.1 + n.phase) * 0.025);
        _dummy.position.copy(_tempVec);
        _dummy.scale.setScalar(n.scale * pulse);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Core translucent energy nucleus */}
      <mesh>
        <icosahedronGeometry args={[0.72, 3]} />
        <meshPhysicalMaterial
          color="#0f2862"
          emissive="#38bdf8"
          emissiveIntensity={portalPhase === 'entering' ? 1.45 : portalPhase === 'activating' ? 0.95 : 0.6}
          roughness={0.18}
          metalness={0.38}
          clearcoat={1}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* Structural geodesic wireframe cage */}
      <mesh ref={cageRef}>
        <icosahedronGeometry args={[1.38, 2]} />
        <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.18} />
      </mesh>

      {/* Neural network filaments connecting nodes */}
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={portalPhase === 'activating' ? 0.52 : 0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>

      {/* Hundreds of instanced glowing AI knowledge nodes */}
      <instancedMesh ref={instancedRef} args={[undefined, undefined, nodeCount]} frustumCulled={false}>
        <icosahedronGeometry args={[0.036, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/** Massive cosmic energy rings & swirling event horizon portal */
function CosmicPortalGate({
  portalPhase,
}: {
  portalPhase: MultiversePortalPhase;
}) {
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const ring3Ref = useRef<THREE.Group>(null);
  const ring4Ref = useRef<THREE.Group>(null);
  const vortexMatRef = useRef<THREE.ShaderMaterial>(null);

  const vortexUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPower: { value: 1.0 },
    }),
    []
  );

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const mult = portalPhase === 'entering' ? 4.4 : portalPhase === 'activating' ? 2.3 : 1.0;

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.42 * mult;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.28 * mult;
      ring2Ref.current.rotation.x = 0.28 + Math.sin(t * 0.35) * 0.08;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.z += delta * 0.19 * mult;
      ring3Ref.current.rotation.y = -0.22 + Math.cos(t * 0.3) * 0.07;
    }
    if (ring4Ref.current) {
      ring4Ref.current.rotation.z -= delta * 0.11 * mult;
    }

    if (vortexMatRef.current) {
      vortexMatRef.current.uniforms.uTime.value = t;
      const targetPower = portalPhase === 'entering' ? 2.4 : portalPhase === 'activating' ? 1.55 : 1.0;
      vortexMatRef.current.uniforms.uPower.value = THREE.MathUtils.damp(
        vortexMatRef.current.uniforms.uPower.value,
        targetPower,
        5,
        delta
      );
    }
  });

  return (
    <group>
      {/* Swirling Dimensional Vortex Shader Plane */}
      <mesh position={[0, 0, -0.4]}>
        <circleGeometry args={[5.4, 72]} />
        <shaderMaterial
          ref={vortexMatRef}
          uniforms={vortexUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform float uPower;
            varying vec2 vUv;

            void main() {
              vec2 p = vUv * 2.0 - 1.0;
              float r = length(p);
              if (r > 1.0) discard;

              float angle = atan(p.y, p.x);
              float spiral1 = sin(angle * 5.0 - r * 14.0 + uTime * 1.9);
              float spiral2 = cos(angle * 3.0 + r * 10.0 - uTime * 1.4);
              float energyRing = exp(-pow((r - 0.62) * 5.2, 2.0));
              float innerSwirl = exp(-r * 2.2) * (0.45 + 0.55 * (spiral1 * 0.5 + spiral2 * 0.5));

              vec3 cyan = vec3(0.22, 0.78, 0.98);
              vec3 blue = vec3(0.24, 0.45, 0.98);
              vec3 violet = vec3(0.62, 0.28, 0.96);

              vec3 col = mix(cyan, blue, r);
              col = mix(col, violet, smoothstep(0.45, 0.92, r));

              float alpha = (energyRing * 0.48 + max(0.0, innerSwirl) * 0.36) * smoothstep(1.0, 0.2, r) * uPower;
              gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
            }
          `}
        />
      </mesh>

      {/* Portal Light Tunnel Volumetric Cone (subtle backward perspective beam) */}
      <mesh position={[0, 0, -4.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[3.2, 5.2, 9, 48, 1, true]} />
        <meshBasicMaterial
          color="#1d4ed8"
          transparent
          opacity={portalPhase === 'entering' ? 0.18 : 0.08}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Ring 1: Inner Cyan Energy Horizon */}
      <group ref={ring1Ref}>
        <mesh>
          <torusGeometry args={[2.85, 0.045, 16, 120]} />
          <meshStandardMaterial
            color="#7dd3fc"
            emissive="#38bdf8"
            emissiveIntensity={portalPhase === 'activating' ? 1.9 : 1.2}
            metalness={0.85}
            roughness={0.15}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[2.98, 0.015, 10, 120]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.65} />
        </mesh>
        {[0, 1, 2, 3].map((idx) => {
          const ang = (idx / 4) * Math.PI * 2;
          return (
            <mesh key={`r1-node-${idx}`} position={[Math.cos(ang) * 2.85, Math.sin(ang) * 2.85, 0]}>
              <octahedronGeometry args={[0.11, 0]} />
              <meshBasicMaterial color="#e0f2fe" />
            </mesh>
          );
        })}
      </group>

      {/* Ring 2: Mid Electric-Blue Portal Accelerator */}
      <group ref={ring2Ref} rotation={[0.28, 0.14, 0]}>
        <mesh>
          <torusGeometry args={[3.65, 0.055, 16, 128]} />
          <meshStandardMaterial
            color="#3b82f6"
            emissive="#2563eb"
            emissiveIntensity={1.15}
            metalness={0.88}
            roughness={0.18}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[3.82, 0.016, 10, 128]} />
          <meshBasicMaterial color="#60a5fa" transparent opacity={0.58} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((idx) => {
          const ang = (idx / 6) * Math.PI * 2;
          return (
            <mesh key={`r2-node-${idx}`} position={[Math.cos(ang) * 3.65, Math.sin(ang) * 3.65, 0]}>
              <icosahedronGeometry args={[0.095, 1]} />
              <meshBasicMaterial color="#38bdf8" />
            </mesh>
          );
        })}
      </group>

      {/* Ring 3: Outer Violet Multiverse Halo */}
      <group ref={ring3Ref} rotation={[-0.22, -0.18, 0]}>
        <mesh>
          <torusGeometry args={[4.55, 0.048, 16, 140]} />
          <meshStandardMaterial
            color="#a855f7"
            emissive="#8b5cf6"
            emissiveIntensity={portalPhase === 'entering' ? 1.85 : 1.05}
            metalness={0.84}
            roughness={0.2}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[4.74, 0.014, 10, 140]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.48} />
        </mesh>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => {
          const ang = (idx / 8) * Math.PI * 2;
          return (
            <mesh key={`r3-node-${idx}`} position={[Math.cos(ang) * 4.55, Math.sin(ang) * 4.55, 0]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshBasicMaterial color="#d8b4fe" />
            </mesh>
          );
        })}
      </group>

      {/* Ring 4: Deep Orbital Boundary Frame */}
      <group ref={ring4Ref} rotation={[0.12, 0.25, 0]}>
        <mesh>
          <torusGeometry args={[5.55, 0.018, 10, 144]} />
          <meshBasicMaterial color="#6366f1" transparent opacity={0.34} />
        </mesh>
      </group>
    </group>
  );
}

/** Holographic floating document cards + glowing neural tethers orbiting around the portal */
function OrbitingHolographicDocuments({
  portalPhase,
}: {
  portalPhase: MultiversePortalPhase;
}) {
  const specs = useMemo(
    () => [
      { tag: 'PDF', sub: 'SPO EXTRACTION', color: '#38bdf8', radius: 5.2, speed: 0.16, yAmp: 0.7, phase: 0.2, zBias: 0.6 },
      { tag: 'DOCX', sub: 'HORN CLAUSES', color: '#60a5fa', radius: 5.7, speed: -0.14, yAmp: 0.85, phase: 1.5, zBias: -0.4 },
      { tag: 'GRAPH', sub: '3D TRIPLES', color: '#a855f7', radius: 4.9, speed: 0.19, yAmp: 0.55, phase: 2.9, zBias: 0.9 },
      { tag: 'RULE', sub: 'INFERENCE', color: '#22d3ee', radius: 6.1, speed: 0.12, yAmp: 0.9, phase: 4.2, zBias: -0.8 },
      { tag: 'TXT', sub: 'CITATIONS', color: '#c084fc', radius: 5.3, speed: -0.17, yAmp: 0.65, phase: 5.3, zBias: 0.4 },
    ],
    []
  );

  const textures = useMemo(
    () => specs.map((s) => createHologramDocTexture(s.tag, s.color, s.sub)),
    [specs]
  );

  const tetherGeometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(specs.length * 2 * 3);
    const colors = new Float32Array(specs.length * 2 * 3);
    const cInner = new THREE.Color('#38bdf8');
    specs.forEach((s, i) => {
      const cOuter = new THREE.Color(s.color);
      const base = i * 6;
      colors[base] = cOuter.r;
      colors[base + 1] = cOuter.g;
      colors[base + 2] = cOuter.b;
      colors[base + 3] = cInner.r;
      colors[base + 4] = cInner.g;
      colors[base + 5] = cInner.b;
    });
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, [specs]);

  useEffect(() => {
    return () => {
      textures.forEach((t) => t.dispose());
      tetherGeometry.dispose();
    };
  }, [tetherGeometry, textures]);

  const refs = useRef<Array<THREE.Group | null>>([]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const boost = portalPhase === 'entering' ? 2.5 : portalPhase === 'activating' ? 1.5 : 1.0;
    const posAttr = tetherGeometry.attributes.position as THREE.BufferAttribute;

    specs.forEach((s, i) => {
      const grp = refs.current[i];
      if (!grp) return;
      const angle = t * s.speed * boost + s.phase;
      const dx = Math.cos(angle) * s.radius;
      const dy = Math.sin(angle * 1.3 + s.phase) * 2.1 + Math.sin(t * 0.9 + s.phase) * s.yAmp * 0.25;
      const dz = Math.sin(angle) * 2.1 + s.zBias;

      grp.position.set(dx, dy, dz);
      grp.rotation.y = -angle * 0.4 + Math.sin(t * 0.5 + s.phase) * 0.25;
      grp.rotation.x = Math.cos(t * 0.4 + s.phase) * 0.12;
      grp.rotation.z = Math.sin(t * 0.35 + s.phase) * 0.08;

      // Anchor neural filament from document onto inner cosmic portal ring
      const anchorAng = angle * 0.9;
      posAttr.setXYZ(i * 2, dx, dy, dz);
      posAttr.setXYZ(i * 2 + 1, Math.cos(anchorAng) * 2.85, Math.sin(anchorAng) * 2.85, 0);
    });

    posAttr.needsUpdate = true;
  });

  return (
    <group>
      <lineSegments geometry={tetherGeometry} frustumCulled={false}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={portalPhase === 'activating' ? 0.55 : 0.32}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>

      {specs.map((s, i) => (
        <group
          key={s.tag}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <mesh>
            <boxGeometry args={[0.78, 1.04, 0.035]} />
            <meshPhysicalMaterial
              color="#0b183d"
              emissive={s.color}
              emissiveIntensity={0.25}
              metalness={0.45}
              roughness={0.22}
              transparent
              opacity={0.9}
            />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.74, 1.0]} />
            <meshBasicMaterial map={textures[i]} transparent opacity={0.94} />
          </mesh>
          <mesh position={[0, 0, -0.02]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.74, 1.0]} />
            <meshBasicMaterial map={textures[i]} transparent opacity={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Swirling dimensional data particles around the portal */
function PortalDataParticles({
  count,
  portalPhase,
}: {
  count: number;
  portalPhase: MultiversePortalPhase;
}) {
  const ptsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c1 = new THREE.Color('#38bdf8');
    const c2 = new THREE.Color('#60a5fa');
    const c3 = new THREE.Color('#a855f7');

    for (let i = 0; i < count; i++) {
      const r = 2.6 + ((i * 37) % 100) / 18;
      const angle = i * 2.39996;
      const z = (((i * 23) % 100) / 100 - 0.5) * 6.5;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = Math.sin(angle) * r * 0.85;
      positions[i * 3 + 2] = z;

      const c = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (!ptsRef.current) return;
    const boost = portalPhase === 'entering' ? 4.8 : portalPhase === 'activating' ? 2.2 : 1.0;
    ptsRef.current.rotation.z += delta * 0.085 * boost;
    ptsRef.current.rotation.y += delta * 0.025 * boost;
  });

  return (
    <points ref={ptsRef} geometry={geometry}>
      <pointsMaterial
        size={0.07}
        vertexColors
        transparent
        opacity={0.82}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

/** Camera parallax & smooth cinematic portal warp controller */
function MultiverseCameraRig({
  pointerTarget,
  portalPhase,
  reducedMotion,
}: {
  pointerTarget: React.MutableRefObject<{ x: number; y: number }>;
  portalPhase: MultiversePortalPhase;
  reducedMotion: boolean;
}) {
  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const t = state.clock.getElapsedTime();

    const parallaxX = reducedMotion ? 0 : pointerTarget.current.x * 0.85;
    const parallaxY = reducedMotion ? 0 : -pointerTarget.current.y * 0.55;
    const driftX = reducedMotion ? 0 : Math.sin(t * 0.28) * 0.25;
    const driftY = reducedMotion ? 0 : Math.cos(t * 0.22) * 0.16;

    const targetZ = portalPhase === 'entering' ? 3.2 : portalPhase === 'activating' ? 9.7 : 11.4;
    const targetFov = portalPhase === 'entering' ? 68 : portalPhase === 'activating' ? 54 : 50;

    cam.position.x = THREE.MathUtils.damp(cam.position.x, parallaxX + driftX, 3.4, delta);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, 0.28 + parallaxY + driftY, 3.4, delta);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, targetZ, portalPhase === 'entering' ? 4.2 : 3.2, delta);

    if (Math.abs(cam.fov - targetFov) > 0.05) {
      cam.fov = THREE.MathUtils.damp(cam.fov, targetFov, 4.0, delta);
      cam.updateProjectionMatrix();
    }

    cam.lookAt(0, 0, 0);
  });

  return null;
}

export function MultiversePortal3D({
  portalPhase = 'idle',
}: {
  portalPhase?: MultiversePortalPhase;
}) {
  const [contextLost, setContextLost] = useState(false);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const webglReady = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTarget.current = { x: nx, y: ny };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  if (!webglReady || contextLost) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#030614]"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.22) 0%, rgba(59,130,246,0.16) 24%, rgba(139,92,246,0.14) 48%, rgba(3,6,20,0.98) 78%)',
          }}
        />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full border border-cyan-400/25 animate-spin [animation-duration:34s]" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[720px] rounded-full border border-violet-500/20 animate-spin [animation-duration:48s] [animation-direction:reverse]" />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#030614]">
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        gl={{ antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0.28, 11.4], fov: 50, near: 0.1, far: 80 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <color attach="background" args={['#030614']} />
        <fogExp2 attach="fog" args={['#030614', 0.024]} />

        {/* Calibrated Cosmic Lighting */}
        <hemisphereLight args={['#93c5fd', '#090d24', 0.78]} />
        <directionalLight position={[6, 8, 6]} intensity={1.45} color="#f8fafc" />
        <pointLight position={[0, 0, 2]} intensity={portalPhase === 'entering' ? 4.2 : 2.2} color="#38bdf8" distance={18} />
        <pointLight position={[-6, 3, -3]} intensity={1.7} color="#2563eb" distance={20} />
        <pointLight position={[6, -3, -3]} intensity={1.8} color="#a855f7" distance={20} />

        <MultiverseCameraRig
          pointerTarget={pointerTarget}
          portalPhase={portalPhase}
          reducedMotion={reducedMotion}
        />

        {/* 1. Deep Nebula Backdrop & Parallax Starfield */}
        <CosmicNebulaBackdrop portalPhase={portalPhase} />
        <DeepSpaceStarfield count={isSoftwareGl ? 550 : 1100} />

        {/* 2. Four Floating Knowledge-Dimension Mini-Galaxies */}
        <MiniKnowledgeGalaxy
          position={[-6.8, 3.2, -5.2]}
          tilt={[0.75, 0.2, 0.35]}
          scale={1.05}
          coreColorHex="#e0f2fe"
          armColorHex="#38bdf8"
          spinSpeed={0.14}
          starCount={isSoftwareGl ? 150 : 280}
        />
        <MiniKnowledgeGalaxy
          position={[7.1, 2.7, -5.8]}
          tilt={[-0.65, -0.35, -0.25]}
          scale={1.15}
          coreColorHex="#f3e8ff"
          armColorHex="#a855f7"
          spinSpeed={-0.12}
          starCount={isSoftwareGl ? 150 : 280}
        />
        <MiniKnowledgeGalaxy
          position={[-6.2, -3.4, -4.4]}
          tilt={[0.92, -0.3, 0.15]}
          scale={0.9}
          coreColorHex="#dbeafe"
          armColorHex="#3b82f6"
          spinSpeed={0.16}
          starCount={isSoftwareGl ? 120 : 240}
        />
        <MiniKnowledgeGalaxy
          position={[6.4, -3.1, -4.8]}
          tilt={[-0.85, 0.25, -0.35]}
          scale={0.95}
          coreColorHex="#cffafe"
          armColorHex="#8b5cf6"
          spinSpeed={-0.15}
          starCount={isSoftwareGl ? 120 : 240}
        />

        {/* 3. Massive Cosmic Portal Energy Rings & Vortex */}
        <CosmicPortalGate portalPhase={portalPhase} />

        {/* 4. Central Floating AI Knowledge Sphere with 240+ Interconnected Nodes */}
        <CentralAIKnowledgeSphere
          nodeCount={isSoftwareGl ? 180 : 260}
          portalPhase={portalPhase}
        />

        {/* 5. Orbiting Holographic Documents & Energized Data Particles */}
        <OrbitingHolographicDocuments portalPhase={portalPhase} />
        <PortalDataParticles count={isSoftwareGl ? 180 : 340} portalPhase={portalPhase} />
      </Canvas>
    </div>
  );
}
