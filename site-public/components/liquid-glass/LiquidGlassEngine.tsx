'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { ArrowUpRight, Check, ChevronDown, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface SurfaceEntry {
  id: string;
  el: HTMLElement;
  radius: number;
  tint: 'clear' | 'red' | 'dark';
  pressed: number;
  targetPressed: number;
  hovered: number;
  targetHovered: number;
  pointerX: number;
  pointerY: number;
}

interface LiquidGlassContextValue {
  register: (
    id: string,
    el: HTMLElement,
    opts: { radius?: number; tint?: 'clear' | 'red' | 'dark' }
  ) => void;
  unregister: (id: string) => void;
  setInteraction: (
    id: string,
    patch: Partial<{
      targetPressed: number;
      targetHovered: number;
      pointerX: number;
      pointerY: number;
    }>
  ) => void;
  webglReady: boolean;
}

const LiquidGlassContext = createContext<LiquidGlassContextValue | null>(null);

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision mediump float;
uniform vec2 u_res;
uniform vec4 u_rect;
uniform float u_radius;
uniform vec2 u_pointer;
uniform float u_hover;
uniform float u_press;
uniform int u_tint;
out vec4 outColor;

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 center = u_rect.xy + u_rect.zw * 0.5;
  vec2 halfSize = u_rect.zw * 0.5;
  float d = sdRoundedBox(frag - center, halfSize, u_radius);
  if (d > 0.0) discard;

  float aa = 1.0 - smoothstep(-1.2, 0.0, d);
  vec2 localUv = clamp((frag - u_rect.xy) / max(u_rect.zw, vec2(1.0)), 0.0, 1.0);

  float rim = smoothstep(-5.0, -0.8, d) * aa;
  float distToPtr = distance(localUv, u_pointer);
  float caustic = exp(-distToPtr * 3.2) * (0.14 + u_hover * 0.24 + u_press * 0.28);

  vec3 highlight = vec3(1.0);
  vec3 tintRim = (u_tint == 1) ? vec3(1.0, 0.85, 0.82) : vec3(0.95, 0.96, 1.0);
  vec3 finalCol = mix(tintRim, highlight, 0.68);
  float sheen = rim * (0.48 + u_hover * 0.32 + u_press * 0.26) + caustic * 0.62;
  float alpha = clamp(sheen, 0.0, 0.72) * aa;

  outColor = vec4(finalCol * alpha, alpha);
}`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function LiquidGlassProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfacesRef = useRef<Map<string, SurfaceEntry>>(new Map());
  const glStateRef = useRef<{
    gl: WebGL2RenderingContext;
    prog: WebGLProgram;
    uRes: WebGLUniformLocation | null;
    uRect: WebGLUniformLocation | null;
    uRadius: WebGLUniformLocation | null;
    uPointer: WebGLUniformLocation | null;
    uHover: WebGLUniformLocation | null;
    uPress: WebGLUniformLocation | null;
    uTint: WebGLUniformLocation | null;
  } | null>(null);
  const rafRef = useRef<number | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const drawFrame = useCallback(() => {
    rafRef.current = null;
    const state = glStateRef.current;
    const canvas = canvasRef.current;
    if (!state || !canvas) return;

    const { gl, prog } = state;
    const dpr =
      window.innerWidth < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    const w = Math.max(1, Math.round(cw * dpr));
    const h = Math.max(1, Math.round(ch * dpr));

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform2f(state.uRes, w, h);

    let needsMoreFrames = false;

    surfacesRef.current.forEach((entry) => {
      const rect = entry.el.getBoundingClientRect();
      if (
        rect.bottom < 0 ||
        rect.top > window.innerHeight ||
        rect.width <= 0 ||
        rect.height <= 0
      ) {
        return;
      }

      const dh = entry.targetHovered - entry.hovered;
      const dp = entry.targetPressed - entry.pressed;
      entry.hovered += dh * 0.22;
      entry.pressed += dp * 0.28;

      if (Math.abs(dh) > 0.004 || Math.abs(dp) > 0.004) {
        needsMoreFrames = true;
      } else {
        entry.hovered = entry.targetHovered;
        entry.pressed = entry.targetPressed;
      }

      gl.uniform4f(
        state.uRect,
        rect.left * dpr,
        rect.top * dpr,
        rect.width * dpr,
        rect.height * dpr
      );
      gl.uniform1f(state.uRadius, entry.radius * dpr);
      gl.uniform2f(state.uPointer, entry.pointerX, entry.pointerY);
      gl.uniform1f(state.uHover, entry.hovered);
      gl.uniform1f(state.uPress, entry.pressed);
      gl.uniform1i(
        state.uTint,
        entry.tint === 'red' ? 1 : entry.tint === 'dark' ? 2 : 0
      );

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });

    if (needsMoreFrames) {
      rafRef.current = requestAnimationFrame(drawFrame);
    }
  }, []);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current === null && glStateRef.current) {
      rafRef.current = requestAnimationFrame(drawFrame);
    }
  }, [drawFrame]);

  useEffect(() => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    setReducedMotion(reduced);
    if (reduced) {
      setWebglReady(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      setWebglReady(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    glStateRef.current = {
      gl,
      prog,
      uRes: gl.getUniformLocation(prog, 'u_res'),
      uRect: gl.getUniformLocation(prog, 'u_rect'),
      uRadius: gl.getUniformLocation(prog, 'u_radius'),
      uPointer: gl.getUniformLocation(prog, 'u_pointer'),
      uHover: gl.getUniformLocation(prog, 'u_hover'),
      uPress: gl.getUniformLocation(prog, 'u_press'),
      uTint: gl.getUniformLocation(prog, 'u_tint'),
    };
    setWebglReady(true);
    scheduleDraw();

    const onScrollOrResize = () => scheduleDraw();
    window.addEventListener('scroll', onScrollOrResize, {
      passive: true,
      capture: true,
    });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScrollOrResize, {
        capture: true,
      });
      window.removeEventListener('resize', onScrollOrResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
      glStateRef.current = null;
    };
  }, [scheduleDraw]);

  const register = useCallback(
    (
      id: string,
      el: HTMLElement,
      opts: { radius?: number; tint?: 'clear' | 'red' | 'dark' }
    ) => {
      surfacesRef.current.set(id, {
        id,
        el,
        radius: opts.radius ?? 14,
        tint: opts.tint ?? 'clear',
        pressed: 0,
        targetPressed: 0,
        hovered: 0,
        targetHovered: 0,
        pointerX: 0.5,
        pointerY: 0.5,
      });
      scheduleDraw();
    },
    [scheduleDraw]
  );

  const unregister = useCallback(
    (id: string) => {
      surfacesRef.current.delete(id);
      scheduleDraw();
    },
    [scheduleDraw]
  );

  const setInteraction = useCallback(
    (
      id: string,
      patch: Partial<{
        targetPressed: number;
        targetHovered: number;
        pointerX: number;
        pointerY: number;
      }>
    ) => {
      const entry = surfacesRef.current.get(id);
      if (!entry) return;
      Object.assign(entry, patch);
      scheduleDraw();
    },
    [scheduleDraw]
  );

  return (
    <LiquidGlassContext.Provider
      value={{ register, unregister, setInteraction, webglReady }}
    >
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          data-testid="liquid-glass-canvas"
          className="fixed inset-0 w-full h-full pointer-events-none z-[25]"
        />
      )}
      {children}
    </LiquidGlassContext.Provider>
  );
}

function useLiquidGlassSurface(
  ref: React.RefObject<HTMLElement | null>,
  opts: { radius?: number; tint?: 'clear' | 'red' | 'dark' }
) {
  const ctx = useContext(LiquidGlassContext);
  const id = useId();

  useEffect(() => {
    const el = ref.current;
    if (!ctx || !el) return;
    ctx.register(id, el, opts);
    return () => ctx.unregister(id);
  }, [ctx, id, ref, opts.radius, opts.tint]);

  const handlers = {
    onPointerEnter: () => ctx?.setInteraction(id, { targetHovered: 1 }),
    onPointerLeave: () =>
      ctx?.setInteraction(id, { targetHovered: 0, targetPressed: 0 }),
    onPointerDown: () => ctx?.setInteraction(id, { targetPressed: 1 }),
    onPointerUp: () => ctx?.setInteraction(id, { targetPressed: 0 }),
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const el = ref.current;
      if (!ctx || !el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        ctx.setInteraction(id, {
          pointerX: (e.clientX - r.left) / r.width,
          pointerY: (e.clientY - r.top) / r.height,
        });
      }
    },
  };

  return {
    ready: Boolean(ctx?.webglReady),
    handlers,
  };
}

/** 01. Press — GlassButton: swells under pointer, bends behind it */
export function GlassButton({
  children,
  variant = 'clear',
  href,
  target,
  rel,
  className = '',
  testId,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'red' | 'white' | 'dark' | 'clear';
  href?: string;
  target?: string;
  rel?: string;
  testId?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const tint = variant === 'red' ? 'red' : variant === 'dark' ? 'dark' : 'clear';
  const { ready, handlers } = useLiquidGlassSurface(ref, {
    radius: 14,
    tint,
  });

  const baseStyle =
    variant === 'red'
      ? 'bg-vermilion/95 text-white border-white/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_8px_20px_rgba(215,38,30,0.22)]'
      : variant === 'dark'
        ? 'bg-ink/95 text-white border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_8px_20px_rgba(17,17,17,0.18)]'
        : variant === 'white'
          ? 'bg-white/95 text-ink border-white shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_8px_20px_rgba(17,17,17,0.12)]'
          : 'bg-white/75 text-ink border-neutral-300 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_6px_16px_rgba(17,17,17,0.06)]';

  const classes = `relative z-20 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[14px] border backdrop-blur-md text-sm font-semibold cursor-pointer transition-transform duration-200 hover:scale-[1.03] active:scale-[0.95] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${baseStyle} ${className}`;

  if (href) {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        data-testid={testId}
        data-glass-host=""
        data-glass-ready={ready ? 'true' : undefined}
        {...handlers}
        className={`no-underline ${classes}`}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      data-testid={testId}
      data-glass-host=""
      data-glass-ready={ready ? 'true' : undefined}
      {...handlers}
      {...props}
      className={classes}
    >
      {children}
    </button>
  );
}

/** 02. Merge — GlassActionButton: arrow droplet glides and melts in on press */
export function GlassActionButton({
  href,
  children,
  className = '',
  testId,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const { ready, handlers } = useLiquidGlassSurface(ref, {
    radius: 14,
    tint: 'red',
  });

  return (
    <a
      ref={ref}
      href={href}
      data-testid={testId}
      data-glass-host=""
      data-glass-ready={ready ? 'true' : undefined}
      {...handlers}
      className={`group relative z-20 st-btn-accent no-underline overflow-hidden backdrop-blur-md border border-white/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_10px_24px_rgba(215,38,30,0.24)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.95] ${className}`}
    >
      <span>{children}</span>
      <ArrowUpRight
        className="w-4 h-4 transition-all duration-200 ease-out group-hover:translate-x-1 group-hover:-translate-y-0.5 group-active:scale-0 group-active:opacity-0"
        aria-hidden="true"
      />
    </a>
  );
}

/** 04. Flow — GlassBadge: frosted liquid pill */
export function GlassBadge({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const { ready, handlers } = useLiquidGlassSurface(ref, {
    radius: 14,
    tint: 'red',
  });

  return (
    <span
      ref={ref}
      data-glass-host=""
      data-glass-ready={ready ? 'true' : undefined}
      {...handlers}
      className={`relative z-20 inline-flex items-center px-4 py-1.5 rounded-[14px] bg-vermilion/90 backdrop-blur-md text-white font-mono-num text-xs font-medium tracking-wide border border-white/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_6px_18px_rgba(215,38,30,0.22)] transition-transform duration-200 hover:scale-[1.03] ${className}`}
    >
      {children}
    </span>
  );
}

/** 06. Hold — GlassCard: frosted glass rim bends what slides behind */
export function GlassCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { ready, handlers } = useLiquidGlassSurface(ref, {
    radius: 14,
    tint: 'clear',
  });

  return (
    <div
      ref={ref}
      data-glass-host=""
      data-glass-ready={ready ? 'true' : undefined}
      {...handlers}
      className={`relative z-20 rounded-[14px] border border-white/85 bg-white/75 backdrop-blur-xl shadow-[0_10px_28px_rgba(17,17,17,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.01] hover:border-vermilion/40 hover:shadow-[0_16px_36px_rgba(215,38,30,0.12),inset_0_1px_0_rgba(255,255,255,1)] ${className}`}
    >
      {children}
    </div>
  );
}

/** 03. Travel — GlassTabs: magnifying lens slides across tabs */
export function GlassTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
}) {
  const groupId = useId();
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="relative z-20 inline-flex flex-wrap gap-1.5 p-1.5 rounded-[14px] border border-neutral-200 bg-neutral-50/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
    >
      {items.map((item) => (
        <GlassTabButton
          key={item.value}
          groupId={groupId}
          active={value === item.value}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </GlassTabButton>
      ))}
    </div>
  );
}

function GlassTabButton({
  groupId,
  active,
  onClick,
  children,
}: {
  groupId: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const { ready, handlers } = useLiquidGlassSurface(ref, {
    radius: 12,
    tint: active ? 'dark' : 'clear',
  });

  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={active}
      data-glass-host=""
      data-glass-ready={ready ? 'true' : undefined}
      onClick={onClick}
      {...handlers}
      className={`relative z-20 min-h-[40px] px-4 py-1.5 rounded-[12px] text-sm font-medium cursor-pointer transition-colors duration-200 ${
        active ? 'text-white' : 'text-ink hover:text-vermilion'
      }`}
    >
      {active && (
        <motion.span
          layoutId={`glass-lens-${groupId}`}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="absolute inset-0 rounded-[12px] bg-ink shadow-[0_4px_14px_rgba(17,17,17,0.22),inset_0_1px_0_rgba(255,255,255,0.25)] -z-10"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

/** 09. Tick — GlassCheckbox: clear glass cap that swells when pressed + animated checkmark */
export function GlassCheckbox({
  name,
  checked,
  onChange,
  required,
  label,
}: {
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  required?: boolean;
  label: React.ReactNode;
}) {
  return (
    <label className="relative flex items-start gap-3 text-sm cursor-pointer select-none">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        required={required}
        className="peer absolute left-0 top-0.5 w-5 h-5 opacity-0 cursor-pointer z-10"
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 w-5 h-5 shrink-0 rounded-[6px] border backdrop-blur-md inline-flex items-center justify-center transition-all duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-white active:scale-110 ${
          checked
            ? 'bg-white text-vermilion border-white shadow-[0_2px_8px_rgba(17,17,17,0.18)]'
            : 'bg-white/25 text-transparent border-white/70 hover:bg-white/40'
        }`}
      >
        <Check
          className={`w-3.5 h-3.5 transition-transform duration-200 ${
            checked ? 'scale-100' : 'scale-0'
          }`}
          strokeWidth={2.5}
        />
      </span>
      <span>{label}</span>
    </label>
  );
}

/** 16. Type — GlassInput: field with droplet clear button that appears when text is present */
export function GlassInput({
  value,
  onChangeValue,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  onChangeValue?: (val: string) => void;
}) {
  const hasText = typeof value === 'string' && value.length > 0;
  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => {
          props.onChange?.(e);
          onChangeValue?.(e.target.value);
        }}
        {...props}
        className={`st-input pr-10 transition-shadow duration-200 ${className}`}
      />
      <AnimatePresence>
        {hasText && onChangeValue && (
          <motion.button
            type="button"
            aria-label="Effacer le champ"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            onClick={() => onChangeValue('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-neutral-100 hover:bg-vermilion/15 text-ink inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/** 10. Stretch — GlassSelect: select control with glass chevron pill */
export function GlassSelect({
  children,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...props} className={`st-select appearance-none pr-10 ${className}`}>
        {children}
      </select>
      <ChevronDown
        className="w-4 h-4 text-ink/70 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
        aria-hidden="true"
      />
    </div>
  );
}

/** 18. Expand — GlassAccordionRow: glass pill expands smoothly into a card */
export function GlassAccordionRow({
  isOpen,
  onToggle,
  number,
  title,
  children,
}: {
  isOpen: boolean;
  onToggle: () => void;
  number?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-[14px] border transition-all duration-200 overflow-hidden ${
        isOpen
          ? 'border-vermilion/40 bg-white/90 backdrop-blur-md shadow-[0_10px_28px_rgba(215,38,30,0.08)]'
          : 'border-neutral-200 bg-neutral-50/80 hover:border-neutral-300 hover:bg-white'
      }`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer min-h-[58px]"
      >
        <div className="flex items-baseline gap-3.5">
          {number && (
            <span className="font-mono-num text-xs text-vermilion font-semibold">
              {number}
            </span>
          )}
          <span className="font-display text-lg lg:text-xl text-ink">
            {title}
          </span>
        </div>
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-full border border-ink/80 inline-flex items-center justify-center shrink-0 transition-transform duration-200"
          style={{
            transform: isOpen ? 'rotate(45deg)' : 'rotate(0deg)',
          }}
        >
          <Plus className="w-4 h-4" />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 text-base text-neutral-700 leading-relaxed">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
