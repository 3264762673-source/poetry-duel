(() => {
  "use strict";

  const VERSION = "5.12.0";
  const NS = "POEM512_VFX";
  const DEFAULTS = Object.freeze({
    shader: true,
    audio: true,
    quality: "auto",
    accent: "#e9c46a",
    volume: 0.32,
    cardDuration: 720,
    particleScale: 1
  });

  const state = {
    ready: false,
    destroyed: false,
    options: { ...DEFAULTS },
    root: null,
    stage: null,
    callouts: null,
    routeLayer: null,
    routeMark: null,
    flash: null,
    canvas: null,
    fallback: null,
    gl: null,
    program: null,
    buffer: null,
    uniforms: null,
    raf: 0,
    startedAt: 0,
    lastFrame: 0,
    shaderEnergy: 0,
    pointer: { x: .5, y: .5 },
    visible: true,
    reduced: false,
    media: null,
    audio: null,
    master: null,
    activeAudio: new Set(),
    timers: new Set(),
    listeners: [],
    routeToken: 0,
    calloutToken: 0,
    networkConnected: null,
    buttonDown: null,
    qualityScale: 1,
    resizePending: false
  };

  const VERTEX = `
    attribute vec2 a_position;
    void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
  `;

  const FRAGMENT = `
    precision highp float;
    uniform vec2 u_resolution;
    uniform vec2 u_pointer;
    uniform float u_time;
    uniform float u_energy;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.31));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                 mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = .52;
      mat2 r = mat2(.83, -.56, .56, .83);
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = r * p * 2.03 + 17.1;
        a *= .5;
      }
      return v;
    }
    void main() {
      vec2 frag = gl_FragCoord.xy;
      vec2 uv = frag / max(u_resolution, vec2(1.));
      vec2 p = (frag * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
      float t = u_time * .045;
      vec2 drift = vec2(t, -t * .63);
      float broad = fbm(p * 1.14 + drift);
      float detail = fbm(p * 2.75 - drift * 1.6 + broad * 1.35);
      float cloud = smoothstep(.39, .82, broad * .68 + detail * .48);
      float wash = smoothstep(.72, .26, length(p - vec2(-.58, .2))) * (.25 + detail * .45);

      float riverY = sin(p.x * 1.47 + t * 6.0 + broad * 2.0) * .12 - .25;
      float river = exp(-abs(p.y - riverY) * (4.2 + detail * 2.0));
      float veinNoise = fbm(vec2(p.x * 4.2 + t, p.y * 7.8 - t));
      float vein = 1.0 - smoothstep(.025, .085, abs(fract(veinNoise * 4.5 + p.x * .27) - .5));
      vein *= smoothstep(.16, .78, broad) * .5;

      vec2 mouse = (u_pointer * u_resolution * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
      mouse.y *= -1.0;
      float d = length(p - mouse);
      float ripple = sin(d * 28.0 - u_time * 2.6) * exp(-d * 5.4) * (.025 + u_energy * .07);

      vec3 ink = vec3(.018, .031, .034);
      vec3 mist = vec3(.19, .27, .27);
      vec3 jade = vec3(.19, .48, .43);
      vec3 gold = vec3(.93, .69, .25);
      vec3 color = ink;
      color += mist * cloud * .32;
      color += jade * river * (.08 + detail * .1);
      color += gold * vein * (.18 + u_energy * .26);
      color += gold * wash * .065;
      color += vec3(ripple * (.65 + detail));
      float edge = smoothstep(1.45, .3, length(p * vec2(.72, 1.)));
      float alpha = (.17 + cloud * .18 + river * .08 + vein * .12 + u_energy * .045) * edge;
      gl_FragColor = vec4(color, clamp(alpha, .0, .56));
    }
  `;

  function now() { return performance.now(); }
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function random(min, max) { return min + Math.random() * (max - min); }
  function css(value) { return typeof value === "number" ? `${value}px` : String(value); }
  function isElement(value) { return value && value.nodeType === 1; }
  function isPoint(value) { return value && Number.isFinite(value.x) && Number.isFinite(value.y); }

  function setTimer(callback, delay) {
    const id = window.setTimeout(() => {
      state.timers.delete(id);
      if (!state.destroyed) callback();
    }, Math.max(0, delay));
    state.timers.add(id);
    return id;
  }

  function later(delay) {
    return new Promise(resolve => setTimer(resolve, state.reduced ? Math.min(delay, 120) : delay));
  }

  function listen(target, type, handler, options) {
    if (!target?.addEventListener) return;
    target.addEventListener(type, handler, options);
    state.listeners.push(() => target.removeEventListener(type, handler, options));
  }

  function pointOf(target, fallback = { x: innerWidth / 2, y: innerHeight / 2 }) {
    if (isPoint(target)) return { x: target.x, y: target.y };
    if (isElement(target)) {
      const rect = target.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    if (typeof target === "string") {
      let found = null;
      try { found = document.querySelector(target); } catch (_) { /* invalid selector */ }
      if (found) return pointOf(found, fallback);
    }
    return { ...fallback };
  }

  function rectOf(target, fallback) {
    if (isElement(target)) return target.getBoundingClientRect();
    if (typeof target === "string") {
      let found = null;
      try { found = document.querySelector(target); } catch (_) { /* invalid selector */ }
      if (found) return found.getBoundingClientRect();
    }
    if (target && Number.isFinite(target.left)) return target;
    const point = pointOf(target, fallback);
    return { left: point.x - 70, top: point.y - 100, width: 140, height: 200, right: point.x + 70, bottom: point.y + 100 };
  }

  function addNode(className, parent = state.stage, tag = "div") {
    if (!parent || state.destroyed) return null;
    const node = document.createElement(tag);
    node.className = className;
    node.setAttribute("aria-hidden", "true");
    parent.appendChild(node);
    return node;
  }

  function removeAfter(node, duration) {
    if (!node) return Promise.resolve();
    return later(duration).then(() => node.remove());
  }

  function colorFor(kind, fallback = state.options.accent) {
    const colors = {
      attack: "#ef6c61", damage: "#ef6c61", danger: "#ef6c61", refute: "#f08a76",
      guard: "#72b9dc", shield: "#72b9dc", defend: "#72b9dc",
      heal: "#72d3bf", harmony: "#72d3bf", draw: "#9fcbd5",
      poem: "#fff0a8", full: "#fff0a8", victory: "#f4d578", defeat: "#aab6b8"
    };
    return colors[String(kind || "").toLowerCase()] || fallback;
  }

  function kickEnergy(amount = .65) {
    state.shaderEnergy = clamp(state.shaderEnergy + amount, 0, 2.4);
  }

  function ensureLayers() {
    if (!document.body || state.root) return !!state.root;

    const fallback = document.createElement("div");
    fallback.className = "p512-ambient-fallback";
    fallback.setAttribute("aria-hidden", "true");
    document.body.insertBefore(fallback, document.body.firstChild);

    const canvas = document.createElement("canvas");
    canvas.className = "p512-ambient-canvas";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, fallback.nextSibling);

    const root = document.createElement("div");
    root.className = "p512-vfx-root";
    root.innerHTML = `
      <div class="p512-vignette"></div>
      <div class="p512-vfx-stage"></div>
      <div class="p512-screen-flash"></div>
      <div class="p512-callout-host" aria-live="polite" aria-atomic="true"></div>
      <div class="p512-route-layer">
        <div class="p512-route-ink"></div>
        <div class="p512-route-gold"></div>
        <div class="p512-route-mark"></div>
      </div>`;
    document.body.appendChild(root);

    state.root = root;
    state.stage = root.querySelector(".p512-vfx-stage");
    state.callouts = root.querySelector(".p512-callout-host");
    state.routeLayer = root.querySelector(".p512-route-layer");
    state.routeMark = root.querySelector(".p512-route-mark");
    state.flash = root.querySelector(".p512-screen-flash");
    state.canvas = canvas;
    state.fallback = fallback;
    return true;
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function useFallback() {
    if (state.canvas) state.canvas.hidden = true;
    state.fallback?.classList.add("is-active");
    state.gl = null;
    state.program = null;
    state.buffer = null;
    state.uniforms = null;
  }

  function resizeShader() {
    state.resizePending = false;
    const canvas = state.canvas;
    const gl = state.gl;
    if (!canvas || !gl) return;
    const dpr = clamp(devicePixelRatio || 1, 1, state.qualityScale > .8 ? 1.7 : 1.15);
    const width = Math.max(1, Math.round(innerWidth * dpr * state.qualityScale));
    const height = Math.max(1, Math.round(innerHeight * dpr * state.qualityScale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${innerWidth}px`;
      canvas.style.height = `${innerHeight}px`;
      gl.viewport(0, 0, width, height);
    }
  }

  function scheduleResize() {
    if (state.resizePending) return;
    state.resizePending = true;
    requestAnimationFrame(resizeShader);
  }

  function renderShader(timestamp) {
    state.raf = 0;
    if (!state.gl || !state.program || state.destroyed || !state.visible) return;
    if (state.reduced && state.lastFrame) return;

    const gl = state.gl;
    const elapsed = Math.min(3600, (timestamp - state.startedAt) / 1000);
    state.shaderEnergy *= .94;
    gl.useProgram(state.program);
    gl.uniform2f(state.uniforms.resolution, state.canvas.width, state.canvas.height);
    gl.uniform2f(state.uniforms.pointer, state.pointer.x, state.pointer.y);
    gl.uniform1f(state.uniforms.time, elapsed);
    gl.uniform1f(state.uniforms.energy, state.shaderEnergy);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    state.lastFrame = timestamp;
    if (!state.reduced) state.raf = requestAnimationFrame(renderShader);
  }

  function startShader() {
    if (!state.options.shader || !state.canvas || state.destroyed) {
      useFallback();
      return false;
    }
    const gl = state.canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: state.qualityScale > .8 ? "high-performance" : "low-power"
    });
    if (!gl) {
      useFallback();
      return false;
    }
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    if (!vertex || !fragment) {
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
      useFallback();
      return false;
    }
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      useFallback();
      return false;
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    state.gl = gl;
    state.program = program;
    state.buffer = buffer;
    state.uniforms = {
      resolution: gl.getUniformLocation(program, "u_resolution"),
      pointer: gl.getUniformLocation(program, "u_pointer"),
      time: gl.getUniformLocation(program, "u_time"),
      energy: gl.getUniformLocation(program, "u_energy")
    };
    state.fallback?.classList.remove("is-active");
    state.canvas.hidden = false;
    state.startedAt = now();
    state.lastFrame = 0;
    resizeShader();
    state.raf = requestAnimationFrame(renderShader);

    listen(state.canvas, "webglcontextlost", event => {
      event.preventDefault();
      if (state.raf) cancelAnimationFrame(state.raf);
      useFallback();
    });
    return true;
  }

  function detectQuality(requested) {
    if (requested === "high") return 1;
    if (requested === "low") return .62;
    const memory = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    const saving = navigator.connection?.saveData;
    return saving || memory <= 3 || cores <= 4 ? .68 : 1;
  }

  function updateMotionPreference() {
    state.reduced = Boolean(state.options.reducedMotion ?? state.media?.matches);
    document.documentElement.style.setProperty("--p512-vfx-speed", state.reduced ? ".01" : "1");
    if (state.gl) {
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
      state.lastFrame = 0;
      state.startedAt = now();
      state.raf = requestAnimationFrame(renderShader);
    }
  }

  function installInteractionFeedback() {
    const onPointerMove = event => {
      state.pointer.x = clamp(event.clientX / Math.max(1, innerWidth), 0, 1);
      state.pointer.y = clamp(1 - event.clientY / Math.max(1, innerHeight), 0, 1);
      const card = event.target.closest?.(".poem-card, .card, [data-card]");
      if (card && card !== state.buttonDown) {
        state.buttonDown?.classList?.remove("p512-card-lit");
        card.classList.add("p512-card-lit");
        state.buttonDown = card;
      } else if (!card && state.buttonDown) {
        state.buttonDown.classList.remove("p512-card-lit");
        state.buttonDown = null;
      }
    };
    const onPointerLeave = () => {
      state.buttonDown?.classList?.remove("p512-card-lit");
      state.buttonDown = null;
    };
    const onPointerDown = event => {
      const unlocked = unlockAudio();
      const button = event.target.closest?.("button:not(:disabled), [role='button']:not([aria-disabled='true'])");
      if (!button || state.reduced) return;
      const point = { x: event.clientX, y: event.clientY };
      const ripple = addNode("p512-button-ripple");
      if (ripple) {
        ripple.style.setProperty("--p512-x", css(point.x));
        ripple.style.setProperty("--p512-y", css(point.y));
        removeAfter(ripple, 520);
      }
      particles(point, { count: 5, color: "#efd68c", spread: 34, life: 420, className: "p512-button-spark" });
      if (unlocked?.then) unlocked.then(() => tone("ui", { volume: .45 }));
      else tone("ui", { volume: .45 });
    };
    const onVisibility = () => {
      state.visible = !document.hidden;
      if (state.visible && state.gl && !state.raf) {
        state.startedAt += now() - (state.lastFrame || now());
        state.raf = requestAnimationFrame(renderShader);
      } else if (!state.visible && state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
    };
    listen(window, "pointermove", onPointerMove, { passive: true });
    listen(document.documentElement, "pointerleave", onPointerLeave, { passive: true });
    listen(document, "pointerdown", onPointerDown, { passive: true });
    listen(document, "visibilitychange", onVisibility);
    listen(window, "resize", scheduleResize, { passive: true });
  }

  function init(options = {}) {
    if (state.ready && !state.destroyed) return api;
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", () => init(options), { once: true });
      return api;
    }
    state.destroyed = false;
    state.options = { ...DEFAULTS, ...options };
    state.qualityScale = detectQuality(state.options.quality);
    state.media = matchMedia("(prefers-reduced-motion: reduce)");
    ensureLayers();
    updateMotionPreference();
    const mediaHandler = () => updateMotionPreference();
    if (state.media.addEventListener) listen(state.media, "change", mediaHandler);
    else if (state.media.addListener) {
      state.media.addListener(mediaHandler);
      state.listeners.push(() => state.media?.removeListener?.(mediaHandler));
    }
    document.documentElement.style.setProperty("--p512-gold", state.options.accent);
    document.body.classList.add("p512-ready");
    installInteractionFeedback();
    startShader();
    state.ready = true;
    document.dispatchEvent(new CustomEvent("poem512:vfx-ready", { detail: { version: VERSION, reducedMotion: state.reduced } }));
    return api;
  }

  async function route(name, options = {}) {
    if (typeof name === "object") {
      options = name;
      name = options.name || options.label || options.to || "转场";
    }
    if (!state.ready) init();
    const token = ++state.routeToken;
    const layer = state.routeLayer;
    if (!layer) return;
    layer.className = "p512-route-layer is-covering";
    state.routeMark.textContent = String(options.mark || name || "诗").trim().slice(0, 4);
    tone("route");
    kickEnergy(.35);
    const coverTime = state.reduced ? 100 : (options.coverTime || 580);
    await later(coverTime);
    if (token !== state.routeToken) return;
    layer.className = "p512-route-layer is-covered";
    if (typeof options.swap === "function") await options.swap();
    if (typeof options.onCovered === "function") await options.onCovered();
    document.dispatchEvent(new CustomEvent("poem512:route-covered", { detail: { name, token } }));
    await later(state.reduced ? 35 : (options.hold || 150));
    if (token !== state.routeToken) return;
    layer.className = "p512-route-layer is-revealing";
    await later(state.reduced ? 100 : (options.revealTime || 680));
    if (token !== state.routeToken) return;
    layer.className = "p512-route-layer";
  }

  function callout(message, options = {}) {
    if (!state.ready) init();
    if (!state.callouts || !message) return Promise.resolve();
    const token = ++state.calloutToken;
    const node = document.createElement("div");
    const kind = options.kind || options.type || "normal";
    node.className = `p512-callout p512-callout--${kind}`;
    node.style.setProperty("--p512-callout-color", options.color || colorFor(kind));
    node.innerHTML = `<span class="p512-callout__kicker"></span><span class="p512-callout__text"></span>`;
    node.querySelector(".p512-callout__kicker").textContent = options.kicker || (kind === "turn" ? "TURN" : "POEM DUEL");
    node.querySelector(".p512-callout__text").textContent = String(message);
    state.callouts.replaceChildren(node);
    node.setAttribute("aria-hidden", "false");
    tone(options.sound || (kind === "danger" ? "alert" : "turn"), { volume: options.volume });
    kickEnergy(kind === "poem" ? .8 : .25);
    const duration = state.reduced ? 720 : (options.duration || 1720);
    return later(duration).then(() => {
      if (token === state.calloutToken) node.remove();
    });
  }

  function makeCardGhost(source, options = {}) {
    const element = isElement(source) ? source : options.element;
    const label = options.label || options.text || source?.label || source?.line || element?.getAttribute("aria-label") || element?.textContent?.trim().slice(0, 48) || "诗牌";
    const ghost = addNode("p512-card-ghost");
    if (!ghost) return null;
    ghost.textContent = label;
    const computed = element ? getComputedStyle(element) : null;
    const image = options.image || source?.image || computed?.backgroundImage;
    const color = options.color || colorFor(options.kind || source?.kind || source?.type);
    if (image && image !== "none") ghost.style.setProperty("--p512-card-image", image.startsWith?.("url(") ? image : `url("${String(image).replaceAll('"', '%22')}")`);
    ghost.style.setProperty("--p512-card-color", color);
    return ghost;
  }

  function flyCard(source, options = {}, mode = "flying") {
    if (!state.ready) init();
    if (state.reduced) {
      if (options.to) flash(options.to, { color: options.color || colorFor(options.kind), subtle: true });
      return Promise.resolve();
    }
    const fromRect = rectOf(options.from || (isElement(source) ? source : source?.element), { x: innerWidth * .5, y: innerHeight * .82 });
    const toRect = rectOf(options.to, { x: innerWidth * .5, y: innerHeight * .46 });
    const from = { x: fromRect.left + fromRect.width / 2, y: fromRect.top + fromRect.height / 2 };
    const to = { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 };
    const ghost = makeCardGhost(source, options);
    if (!ghost) return Promise.resolve();
    ghost.style.setProperty("--p512-from-x", css(from.x));
    ghost.style.setProperty("--p512-from-y", css(from.y));
    ghost.style.setProperty("--p512-to-x", css(to.x));
    ghost.style.setProperty("--p512-to-y", css(to.y));
    ghost.style.setProperty("--p512-r0", `${random(-8, 8)}deg`);
    ghost.style.setProperty("--p512-r1", `${random(-2, 2)}deg`);
    const duration = options.duration || state.options.cardDuration;
    ghost.style.setProperty("--p512-duration", `${duration}ms`);
    requestAnimationFrame(() => ghost.classList.add(`is-${mode}`));
    tone(mode === "drawing" ? "draw" : "play", { volume: options.volume });
    kickEnergy(mode === "flying" ? .55 : .28);
    return removeAfter(ghost, duration + 60).then(() => {
      if (options.impact) impact(options.to || to, { kind: options.kind, value: options.value });
    });
  }

  function cardPlay(source, options = {}) {
    if (source && !isElement(source) && !Array.isArray(source) && typeof source === "object" && !source.nodeType) {
      options = { ...source, ...options };
      source = options.element || options.card || null;
    }
    return flyCard(source, options, options.flip ? "flipping" : "flying");
  }

  function draw(source, options = {}) {
    if (typeof source === "object" && !isElement(source) && !isPoint(source)) {
      options = { ...source, ...options };
      source = options.element || null;
    }
    return flyCard(source, { kind: "draw", ...options }, "drawing");
  }

  function particles(target, options = {}) {
    if (!state.ready) init();
    if (state.reduced || !state.stage) return [];
    const center = pointOf(target);
    const nodes = [];
    const count = Math.round(clamp((options.count || 14) * (state.options.particleScale || 1), 1, 80));
    const spread = options.spread || 130;
    const life = options.life || 880;
    for (let index = 0; index < count; index += 1) {
      const node = addNode(options.className || "p512-mote");
      if (!node) continue;
      const angle = options.direction != null ? options.direction + random(-.65, .65) : random(0, Math.PI * 2);
      const distance = random(spread * .35, spread);
      node.style.setProperty("--p512-x", css(center.x + random(-6, 6)));
      node.style.setProperty("--p512-y", css(center.y + random(-6, 6)));
      node.style.setProperty("--p512-dx", css(Math.cos(angle) * distance));
      node.style.setProperty("--p512-dy", css(Math.sin(angle) * distance));
      node.style.setProperty("--p512-size", css(random(options.minSize || 2, options.maxSize || 7)));
      node.style.setProperty("--p512-life", `${random(life * .72, life * 1.2)}ms`);
      node.style.setProperty("--p512-delay", `${random(0, options.delaySpread || 90)}ms`);
      node.style.setProperty("--p512-rotate", `${random(-360, 360)}deg`);
      node.style.setProperty("--p512-particle-color", options.color || colorFor(options.kind));
      nodes.push(node);
      removeAfter(node, life * 1.35 + 180);
    }
    return nodes;
  }

  function flash(target, options = {}) {
    const point = pointOf(target);
    if (state.flash && !state.reduced) {
      state.flash.style.setProperty("--p512-flash", options.color ? `color-mix(in srgb, ${options.color} ${options.subtle ? 15 : 28}%, transparent)` : "rgba(255,238,174,.25)");
      state.flash.classList.remove("is-active");
      void state.flash.offsetWidth;
      state.flash.classList.add("is-active");
      setTimer(() => state.flash?.classList.remove("is-active"), 520);
    }
    particles(point, { count: options.subtle ? 5 : 11, color: options.color, spread: options.subtle ? 50 : 105, life: 580 });
  }

  function shake(power = "normal") {
    if (state.reduced || !document.body) return;
    const className = power === "heavy" || Number(power) > 1 ? "p512-heavy-shake" : "p512-shake";
    document.body.classList.remove("p512-shake", "p512-heavy-shake");
    void document.body.offsetWidth;
    document.body.classList.add(className);
    setTimer(() => document.body?.classList.remove(className), className === "p512-heavy-shake" ? 520 : 380);
  }

  function ring(target, className, color) {
    if (state.reduced) return null;
    const point = pointOf(target);
    const node = addNode(className);
    if (!node) return null;
    node.style.setProperty("--p512-x", css(point.x));
    node.style.setProperty("--p512-y", css(point.y));
    if (color) node.style.setProperty("--p512-ring-color", color);
    removeAfter(node, 820);
    return node;
  }

  function number(target, value, color) {
    if (value == null || value === "") return null;
    const point = pointOf(target);
    const node = addNode("p512-float-number");
    if (!node) return null;
    node.textContent = String(value);
    node.style.setProperty("--p512-x", css(point.x));
    node.style.setProperty("--p512-y", css(point.y));
    node.style.setProperty("--p512-number-color", color);
    removeAfter(node, state.reduced ? 380 : 1120);
    return node;
  }

  function impact(target, options = {}) {
    if (target && !isElement(target) && !isPoint(target) && typeof target === "object") {
      options = target;
      target = options.target;
    }
    if (!state.ready) init();
    const point = pointOf(target);
    const kind = options.kind || options.type || "attack";
    const color = options.color || colorFor(kind);
    if (!state.reduced) {
      const slash = addNode("p512-brush-slash");
      if (slash) {
        slash.style.setProperty("--p512-x", css(point.x));
        slash.style.setProperty("--p512-y", css(point.y));
        slash.style.setProperty("--p512-angle", `${options.angle ?? random(-18, -6)}deg`);
        slash.style.setProperty("--p512-slash-color", color);
        removeAfter(slash, 720);
      }
      ring(point, "p512-impact-ring", color);
      particles(point, { count: options.particles || 18, color, spread: options.spread || 180, life: 760 });
      flash(point, { color, subtle: options.subtle });
      shake(options.heavy ? "heavy" : "normal");
    }
    number(point, options.value ?? options.amount, color);
    tone(options.sound || "hit", { intensity: options.heavy ? 1.25 : 1, volume: options.volume });
    kickEnergy(options.heavy ? 1.2 : .72);
    return later(state.reduced ? 160 : 760);
  }

  function guard(target, options = {}) {
    if (target && !isElement(target) && !isPoint(target) && typeof target === "object") {
      options = target;
      target = options.target;
    }
    if (!state.ready) init();
    const point = pointOf(target);
    ring(point, "p512-guard-ring", options.color || colorFor("guard"));
    particles(point, { count: options.particles || 16, color: options.color || colorFor("guard"), spread: 112, life: 820 });
    number(point, options.value ?? options.amount, options.color || colorFor("guard"));
    tone("guard", { volume: options.volume });
    kickEnergy(.42);
    return later(state.reduced ? 160 : 820);
  }

  function heal(target, options = {}) {
    if (target && !isElement(target) && !isPoint(target) && typeof target === "object") {
      options = target;
      target = options.target;
    }
    if (!state.ready) init();
    const point = pointOf(target);
    ring(point, "p512-heal-ring", options.color || colorFor("heal"));
    particles(point, { count: options.particles || 18, color: options.color || colorFor("heal"), spread: 95, life: 1050, direction: -Math.PI / 2 });
    const value = options.value ?? options.amount;
    number(point, value == null ? null : String(value).startsWith("+") ? value : `+${value}`, options.color || colorFor("heal"));
    flash(point, { color: options.color || colorFor("heal"), subtle: true });
    tone("heal", { volume: options.volume });
    kickEnergy(.48);
    return later(state.reduced ? 160 : 960);
  }

  function seal(target, glyph = "成", options = {}) {
    if (typeof glyph === "object") {
      options = glyph;
      glyph = options.glyph || "成";
    }
    const point = pointOf(target);
    const node = addNode("p512-seal");
    if (!node) return Promise.resolve();
    node.textContent = String(glyph).slice(0, 2);
    node.style.setProperty("--p512-x", css(point.x));
    node.style.setProperty("--p512-y", css(point.y));
    node.style.setProperty("--p512-seal-color", options.color || colorFor(options.kind || "poem"));
    return removeAfter(node, state.reduced ? 400 : 1020);
  }

  function fullPoem(name, options = {}) {
    if (typeof name === "object") {
      options = name;
      name = options.name || options.title || "落笔成章";
    }
    if (!state.ready) init();
    const banner = addNode("p512-poem-banner");
    if (!banner) return Promise.resolve();
    const copy = document.createElement("div");
    copy.className = "p512-poem-banner__copy";
    const title = document.createElement("b");
    const subtitle = document.createElement("span");
    title.textContent = String(name || "落笔成章");
    subtitle.textContent = options.subtitle || options.poet || "一气呵成 · 诗意圆满";
    copy.append(title, subtitle);
    banner.appendChild(copy);
    const center = options.target || { x: innerWidth / 2, y: innerHeight / 2 };
    seal(center, options.glyph || "章", { color: options.color || colorFor("poem") });
    particles(center, { count: options.particles || 52, className: "p512-gold-leaf", color: options.color || colorFor("poem"), spread: Math.min(innerWidth, 760), life: 1800 });
    tone("fullPoem", { volume: options.volume });
    flash(center, { color: options.color || colorFor("poem") });
    kickEnergy(1.8);
    return removeAfter(banner, state.reduced ? 700 : (options.duration || 2180));
  }

  function result(outcome, options = {}) {
    if (typeof outcome === "object") {
      options = outcome;
      outcome = options.outcome ?? options.win ?? options.result;
    }
    if (!state.ready) init();
    const win = outcome === true || /win|victory|胜|赢|甲方/.test(String(outcome));
    const drawResult = /draw|平|和局/.test(String(outcome));
    const title = options.title || (drawResult ? "诗逢知己" : win ? "吟胜千秋" : "再候佳章");
    const subtitle = options.subtitle || (drawResult ? "此局未分高下" : win ? "落笔有神 · 对令告捷" : "胜负已定 · 来日再吟");
    const banner = addNode(`p512-result-banner${win || drawResult ? "" : " p512-result-banner--defeat"}`);
    if (!banner) return Promise.resolve();
    const copy = document.createElement("div");
    copy.className = "p512-result-banner__copy";
    const heading = document.createElement("b");
    const note = document.createElement("span");
    heading.textContent = title;
    note.textContent = subtitle;
    copy.append(heading, note);
    banner.appendChild(copy);
    if (win) particles({ x: innerWidth / 2, y: innerHeight * .4 }, { count: 64, className: "p512-gold-leaf", color: colorFor("victory"), spread: Math.min(innerWidth * .65, 820), life: 2200 });
    else if (!drawResult) particles({ x: innerWidth / 2, y: innerHeight * .42 }, { count: 25, className: "p512-ink-drop", color: "#607174", spread: 360, life: 1550 });
    tone(drawResult ? "fullPoem" : win ? "victory" : "defeat", { volume: options.volume });
    kickEnergy(win ? 2.1 : .55);
    return removeAfter(banner, state.reduced ? 820 : (options.duration || 2500));
  }

  function ensureAudio() {
    if (!state.options.audio || state.destroyed) return null;
    if (state.audio) return state.audio;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    try {
      const context = new Context();
      const master = context.createGain();
      master.gain.value = clamp(state.options.volume, 0, 1);
      master.connect(context.destination);
      state.audio = context;
      state.master = master;
      return context;
    } catch (_) {
      state.options.audio = false;
      return null;
    }
  }

  function unlockAudio() {
    const context = ensureAudio();
    if (!context) return Promise.resolve(false);
    if (context.state === "running") return Promise.resolve(true);
    if (context.state === "suspended") return context.resume().then(() => true).catch(() => false);
    return Promise.resolve(false);
  }

  function oscillator(context, frequency, start, duration, options = {}) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const destination = state.master;
    osc.type = options.type || "sine";
    osc.frequency.setValueAtTime(Math.max(30, frequency), start);
    if (options.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, options.to), start + duration);
    const peak = clamp((options.volume ?? .15) * (options.intensity ?? 1), .001, .7);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(.018, duration * .22));
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + duration + .02);
    state.activeAudio.add(osc);
    osc.onended = () => {
      state.activeAudio.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
    return osc;
  }

  function noise(context, start, duration, options = {}) {
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * (options.smooth ?? .18) + white * (1 - (options.smooth ?? .18));
      data[i] = last;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    filter.type = options.filter || "bandpass";
    filter.frequency.value = options.frequency || 1600;
    filter.Q.value = options.q || .8;
    gain.gain.setValueAtTime(options.volume || .05, start);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(state.master);
    source.start(start);
    source.stop(start + duration);
    state.activeAudio.add(source);
    source.onended = () => {
      state.activeAudio.delete(source);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  function tone(name = "ui", options = {}) {
    const context = ensureAudio();
    if (!context || context.state !== "running") return false;
    const time = context.currentTime + .006;
    const volume = options.volume == null ? 1 : options.volume;
    const intensity = options.intensity || 1;
    const note = (frequency, offset, duration, extra = {}) => oscillator(context, frequency, time + offset, duration, { volume: (extra.volume ?? .12) * volume, intensity, ...extra });
    switch (String(name).toLowerCase()) {
      case "hover": note(760, 0, .035, { volume: .025, type: "sine", to: 820 }); break;
      case "ui": case "click": note(690, 0, .045, { volume: .045, type: "sine", to: 930 }); break;
      case "confirm": note(440, 0, .08, { volume: .075, type: "triangle", to: 660 }); note(880, .055, .11, { volume: .055, type: "sine", to: 1040 }); break;
      case "route": note(150, 0, .22, { volume: .045, type: "sine", to: 84 }); noise(context, time, .18, { volume: .018 * volume, frequency: 720, smooth: .72 }); break;
      case "turn": note(392, 0, .16, { volume: .07, type: "sine", to: 523 }); note(784, .1, .16, { volume: .045, type: "sine", to: 880 }); break;
      case "alert": note(230, 0, .11, { volume: .075, type: "square", to: 185 }); note(185, .11, .15, { volume: .06, type: "square", to: 150 }); break;
      case "draw": note(280, 0, .12, { volume: .055, type: "triangle", to: 760 }); noise(context, time, .09, { volume: .024 * volume, frequency: 2300, smooth: .65 }); break;
      case "play": note(520, 0, .09, { volume: .07, type: "triangle", to: 250 }); noise(context, time + .02, .11, { volume: .032 * volume, frequency: 1850, smooth: .52 }); break;
      case "hit": noise(context, time, .115, { volume: .085 * volume * intensity, frequency: 620, smooth: .12, q: 1.1 }); note(112, 0, .16, { volume: .11, type: "sine", to: 58 }); break;
      case "guard": note(510, 0, .18, { volume: .07, type: "triangle", to: 310 }); note(1020, .025, .22, { volume: .035, type: "sine", to: 760 }); noise(context, time, .08, { volume: .018 * volume, frequency: 3200, smooth: .6 }); break;
      case "heal": note(392, 0, .18, { volume: .055, type: "sine", to: 523 }); note(659, .09, .25, { volume: .055, type: "sine", to: 880 }); note(1046, .18, .28, { volume: .03, type: "sine", to: 1174 }); break;
      case "fullpoem": case "full_poem":
        [261.6, 392, 523.3, 659.3, 784].forEach((frequency, i) => note(frequency, i * .085, .34, { volume: .052 - i * .004, type: i < 2 ? "triangle" : "sine", to: frequency * 1.012 }));
        noise(context, time + .08, .42, { volume: .018 * volume, frequency: 2800, smooth: .8 });
        break;
      case "victory": [261.6, 329.6, 392, 523.3, 659.3].forEach((frequency, i) => note(frequency, i * .12, .4, { volume: .065, type: "triangle", to: frequency * 1.01 })); break;
      case "defeat": note(220, 0, .5, { volume: .065, type: "triangle", to: 110 }); note(164.8, .18, .56, { volume: .05, type: "sine", to: 82.4 }); break;
      default: note(520, 0, .08, { volume: .045, type: "sine", to: 650 });
    }
    return true;
  }

  function setVolume(value) {
    state.options.volume = clamp(Number(value) || 0, 0, 1);
    if (state.master && state.audio) state.master.gain.setTargetAtTime(state.options.volume, state.audio.currentTime, .02);
  }

  function setReducedMotion(value) {
    state.options.reducedMotion = Boolean(value);
    updateMotionPreference();
    return state.reduced;
  }

  /* 兼容5.12重制壳层的语义事件；仍全部转译到上方稳定API。 */
  function prompt(payload, options = {}) {
    if (typeof payload === "string") return callout(payload, options);
    const toneName = payload?.tone || payload?.kind || "normal";
    const kind = /warn|error|lose|danger/.test(toneName) ? "danger"
      : /success|complete|poem|win/.test(toneName) ? "poem"
      : /guard|shield/.test(toneName) ? "guard"
      : /heal/.test(toneName) ? "heal"
      : toneName === "route" ? "turn" : "normal";
    const existing = document.querySelector("#centerPrompt.show, .center-callout.is-visible");
    if (existing) {
      const color = colorFor(kind);
      particles(existing, { count: kind === "poem" ? 18 : 8, color, spread: kind === "poem" ? 150 : 80, life: 620 });
      tone(kind === "danger" ? "alert" : kind === "poem" ? "fullPoem" : "turn", { volume: payload?.volume });
      kickEnergy(kind === "poem" ? .72 : .22);
      return later(state.reduced ? 120 : Math.min(payload?.duration || 720, 720));
    }
    return callout(payload?.message || payload?.text || "", {
      ...payload,
      kind,
      duration: payload?.duration || options.duration
    });
  }

  function transition(payload = {}) {
    if (typeof payload === "string") return route(payload);
    const marks = { home: "序", hero: "择", deck: "藏", battle: "战", online: "联", codex: "鉴", forge: "铸", guide: "习" };
    return route(payload.to || payload.name || "转场", { ...payload, mark: payload.mark || marks[payload.to] });
  }

  function button(payload = {}) {
    const target = payload.element || payload.target;
    if (state.reduced) return Promise.resolve();
    particles(target, { count: 4, color: payload.color || "#efd68c", spread: 30, life: 360, className: "p512-button-spark" });
    return later(380);
  }

  function card(payload = {}) {
    const target = payload.element || payload.target;
    if (!target) return Promise.resolve();
    const color = payload.color || (payload.selected ? colorFor("poem") : "#9fcbd5");
    particles(target, { count: payload.selected ? 9 : 4, color, spread: payload.selected ? 66 : 34, life: 480 });
    if (payload.selected) seal(target, "选", { color });
    return later(payload.selected ? 680 : 360);
  }

  function play(payload = {}) {
    const cards = Array.isArray(payload.cards) ? payload.cards : [];
    const count = clamp(payload.count || cards.length || 1, 1, 4);
    const jobs = [];
    for (let index = 0; index < count; index += 1) {
      const cardData = cards[index] || {};
      jobs.push(new Promise(resolve => setTimer(() => {
        cardPlay({
          label: cardData.line || cardData.text || cardData.name || "吟诵诗句",
          kind: cardData.type || "poem",
          from: { x: innerWidth * (.42 + index * .055), y: innerHeight * .88 },
          to: { x: innerWidth * (.46 + index * .028), y: innerHeight * .46 },
          duration: 640,
          impact: index === count - 1
        }).then(resolve);
      }, index * 92)));
    }
    if (payload.complete) {
      const poemName = cards[0]?.poem || cards[0]?.name || "落笔成章";
      setTimer(() => fullPoem(poemName), 760 + count * 85);
    }
    return Promise.all(jobs);
  }

  function network(payload = {}) {
    if (typeof payload.connected === "boolean") {
      const previous = state.networkConnected;
      state.networkConnected = payload.connected;
      if (previous === null) return Promise.resolve();
      if (previous && !payload.connected) {
        return callout(payload.message || "联机中断 · 对局已暂停", { kind: "danger", kicker: "NETWORK", duration: 1400 });
      }
      if (!previous && payload.connected) {
        particles(payload.target || "#netBadge", { count: 12, color: colorFor("heal"), spread: 70, life: 640 });
        tone("confirm");
      }
      return Promise.resolve();
    }
    const status = String(payload.status || payload.state || payload.type || "").toLowerCase();
    if (/disconnect|offline|error|closed|断/.test(status)) {
      return callout(payload.message || "联机中断 · 对局已暂停", { kind: "danger", kicker: "NETWORK", duration: 1400 });
    }
    if (/connect|ready|joined|open|online|已连接/.test(status)) {
      particles(payload.target || "#netBadge", { count: 12, color: colorFor("heal"), spread: 70, life: 640 });
      tone("confirm");
    }
    return Promise.resolve();
  }

  function destroy() {
    if (state.destroyed) return;
    state.destroyed = true;
    state.ready = false;
    state.routeToken += 1;
    state.calloutToken += 1;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    for (const timer of state.timers) clearTimeout(timer);
    state.timers.clear();
    for (const unlisten of state.listeners.splice(0)) {
      try { unlisten(); } catch (_) { /* noop */ }
    }
    state.buttonDown?.classList?.remove("p512-card-lit");
    document.body?.classList.remove("p512-ready", "p512-shake", "p512-heavy-shake");
    if (state.gl) {
      if (state.buffer) state.gl.deleteBuffer(state.buffer);
      if (state.program) state.gl.deleteProgram(state.program);
      state.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    for (const source of state.activeAudio) {
      try { source.stop(); } catch (_) { /* already stopped */ }
    }
    state.activeAudio.clear();
    if (state.audio && state.audio.state !== "closed") state.audio.close().catch(() => {});
    state.root?.remove();
    state.canvas?.remove();
    state.fallback?.remove();
    state.root = state.stage = state.callouts = state.routeLayer = state.routeMark = state.flash = null;
    state.canvas = state.fallback = state.gl = state.program = state.buffer = state.uniforms = null;
    state.audio = state.master = null;
    state.media = null;
    state.networkConnected = null;
    document.documentElement.style.removeProperty("--p512-vfx-speed");
  }

  const api = Object.freeze({
    version: VERSION,
    init,
    boot: init,
    mount: init,
    route,
    transition,
    pageTransition: transition,
    callout,
    prompt,
    notice: prompt,
    centerPrompt: prompt,
    cardPlay,
    play,
    playCards: play,
    cardLaunch: play,
    card,
    cardSelect: card,
    cardPulse: card,
    button,
    buttonPulse: button,
    click: button,
    impact,
    guard,
    heal,
    draw,
    fullPoem,
    result,
    settlement: result,
    end: result,
    network,
    connection: network,
    tone,
    particles,
    flash,
    shake,
    seal,
    setVolume,
    setReducedMotion,
    unlockAudio,
    destroy,
    get reducedMotion() { return state.reduced; },
    get ready() { return state.ready && !state.destroyed; }
  });

  window[NS]?.destroy?.();
  window[NS] = api;
})();
