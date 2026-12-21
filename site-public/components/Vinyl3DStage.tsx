'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  subscribeVinylOpacity,
  vinylScrollStore,
} from '@/lib/vinyl-scroll-store';

function buildVinylFaceTexture(side: 'A' | 'B'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  for (let r = 98; r < 248; r += 3) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 9 === 0 ? '#2A2A2A' : '#191919';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const isA = side === 'A';
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.fillStyle = isA ? '#D7261E' : '#FFFFFF';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.strokeStyle = isA ? '#FFFFFF' : '#111111';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = isA ? '#FFFFFF' : '#111111';
  ctx.textAlign = 'center';
  ctx.font = '900 24px Impact, sans-serif';
  ctx.fillText('SEVEN TRUTH', cx, cy - 26);

  ctx.font = '700 13px monospace';
  ctx.fillText(isA ? 'FACE A : STUDIO' : 'FACE B : PRODUCTION', cx, cy + 36);
  ctx.font = '500 11px monospace';
  ctx.fillText('THIES · SENEGAL · 33T', cx, cy + 55);

  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#111111';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

function VinylDiscMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const spinRef = useRef(0);

  const materials = useMemo(() => {
    const texA = buildVinylFaceTexture('A');
    const texB = buildVinylFaceTexture('B');
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#111111',
      roughness: 0.42,
      metalness: 0.22,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: texA,
      roughness: 0.34,
      metalness: 0.28,
    });
    const bottomMat = new THREE.MeshStandardMaterial({
      map: texB,
      roughness: 0.34,
      metalness: 0.28,
    });
    return [edgeMat, topMat, bottomMat];
  }, []);

  useEffect(() => {
    return () => {
      materials.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    };
  }, [materials]);

  useFrame((_state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;

    const dt = Math.min(delta, 0.05);
    spinRef.current += dt * 0.55;

    grp.position.x = THREE.MathUtils.damp(
      grp.position.x,
      vinylScrollStore.targetX,
      5,
      dt
    );
    grp.position.y = THREE.MathUtils.damp(
      grp.position.y,
      vinylScrollStore.targetY,
      5,
      dt
    );

    const nextScale = THREE.MathUtils.damp(
      grp.scale.x,
      vinylScrollStore.targetScale,
      5,
      dt
    );
    grp.scale.setScalar(nextScale);

    const desiredRotX = Math.PI * 0.4 + vinylScrollStore.targetFlipX;
    grp.rotation.x = THREE.MathUtils.damp(grp.rotation.x, desiredRotX, 4.5, dt);
    grp.rotation.z = THREE.MathUtils.damp(
      grp.rotation.z,
      vinylScrollStore.targetTiltZ,
      4.5,
      dt
    );
    grp.rotation.y = spinRef.current + vinylScrollStore.scrollSpin;
  });

  return (
    <group ref={groupRef} position={[1.48, 0.08, 0]}>
      <mesh material={materials}>
        <cylinderGeometry args={[1.28, 1.28, 0.03, 64]} />
      </mesh>
    </group>
  );
}

export default function Vinyl3DStage() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [isActiveOpacity, setIsActiveOpacity] = useState(
    vinylScrollStore.opacity > 0.02
  );

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    el.style.opacity = String(vinylScrollStore.opacity);

    const io = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.01 }
    );
    io.observe(el);

    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);

    const unsubscribe = subscribeVinylOpacity((nextOpacity) => {
      if (wrapperRef.current) {
        wrapperRef.current.style.opacity = String(nextOpacity);
      }
      setIsActiveOpacity(nextOpacity > 0.02);
    });

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      unsubscribe();
    };
  }, []);

  const shouldRenderFrames = inView && tabVisible && isActiveOpacity;

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      data-testid="r3f-vinyl-stage"
      className="fixed inset-0 z-10 pointer-events-none hidden lg:block transition-opacity duration-base ease-editorial"
    >
      <Canvas
        frameloop={shouldRenderFrames ? 'always' : 'never'}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.2, 4.8], fov: 34 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={1.45} color="#FFFFFF" />
        <directionalLight position={[3, 4, 4]} intensity={2.2} color="#FFFFFF" />
        <directionalLight position={[-3, -2, 2]} intensity={0.85} color="#F7F7F7" />
        <VinylDiscMesh />
      </Canvas>
    </div>
  );
}
