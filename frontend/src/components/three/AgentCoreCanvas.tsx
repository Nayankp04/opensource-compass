import React, { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { AgentCoreMotionState } from './AgentCoreScene';
import { CoderDeveloperArt } from './CoderDeveloperArt';

const LazyAgentCoreScene = lazy(() => import('./AgentCoreScene'));

function hasWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function CoreStaticFallback() {
  return (
    <div
      className="relative w-full h-full flex items-center justify-center select-none overflow-visible"
      style={{
        WebkitMaskImage: 'radial-gradient(closest-side, #000 76%, transparent 99%)',
        maskImage: 'radial-gradient(closest-side, #000 76%, transparent 99%)',
      }}
    >
      <div className="relative w-full h-full flex items-center justify-center">
        <CoderDeveloperArt className="w-full h-full max-w-[500px] object-contain drop-shadow-[0_24px_60px_rgba(240,125,36,0.24)]" />
      </div>
    </div>
  );
}

export function AgentCoreCanvas({
  motionRef,
  pointerRef,
  compact = false,
  reducedMotion = false,
}: {
  motionRef: React.MutableRefObject<AgentCoreMotionState>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  compact?: boolean;
  reducedMotion?: boolean;
}) {
  const [webglReady, setWebglReady] = useState(false);
  const coderParallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWebglReady(hasWebGLSupport());
  }, []);

  // Gentle 2.5D pointer parallax synced smoothly with the Three.js holographic code plane
  useEffect(() => {
    if (reducedMotion || !webglReady) return;
    let rafId = 0;
    let curX = 0;
    let curY = 0;

    const tick = () => {
      const targetX = pointerRef.current.x;
      const targetY = pointerRef.current.y;
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;

      if (coderParallaxRef.current) {
        const tx = -curX * 8;
        const ty = curY * 6;
        const rotY = curX * 5.5;
        const rotX = -curY * 4;
        coderParallaxRef.current.style.transform = `perspective(900px) translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [pointerRef, reducedMotion, webglReady]);

  if (!webglReady) {
    return <CoreStaticFallback />;
  }

  return (
    <div
      className="relative w-full h-full overflow-visible"
      style={{
        WebkitMaskImage: 'radial-gradient(closest-side, #000 76%, transparent 99%)',
        maskImage: 'radial-gradient(closest-side, #000 76%, transparent 99%)',
      }}
    >
      {/* Back warm orange & subtle cool-cyan atmospheric studio glow matching #120C08 */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle_at_68%_50%,rgba(240,125,36,0.3),transparent_56%),radial-gradient(circle_at_30%_34%,rgba(56,189,248,0.16),transparent_50%)] blur-2xl"
        aria-hidden="true"
      />

      {/* Base Layer: Dark-themed Coder Developer Illustration with Laptop */}
      <div
        ref={coderParallaxRef}
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center will-change-transform"
      >
        <div className="w-full h-full flex items-center justify-center translate-y-1">
          <CoderDeveloperArt className="w-full h-full max-w-[500px] object-contain drop-shadow-[0_24px_56px_rgba(240,125,36,0.22)]" />
        </div>
      </div>

      {/* Foreground 3D Layer: Floating Holographic Code Screens + Rising Motes + Git Graph */}
      <div className="relative z-20 w-full h-full">
        <WebGLErrorBoundary fallback={<CoreStaticFallback />}>
          <Suspense fallback={null}>
            <LazyAgentCoreScene
              motionRef={motionRef}
              pointerRef={pointerRef}
              compact={compact}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </WebGLErrorBoundary>
      </div>
    </div>
  );
}
