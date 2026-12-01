/* Ambient material for a transparent canvas placed over the hall illustration. */
(() => {
  "use strict";
  const instances = new WeakMap();
  const cssLight = "radial-gradient(ellipse at 75% 12%, rgba(250,220,152,.09), transparent 43%), radial-gradient(ellipse at 47% 86%, rgba(116,193,176,.065), transparent 42%)";
  const vertex = `
    attribute vec2 corner;
    varying vec2 uv;
    void main() {
      uv = corner * .5 + .5;
      gl_Position = vec4(corner, 0., 1.);
    }`;
  const fragment = `
    precision mediump float;
    varying vec2 uv;
    uniform float elapsed, aspect;
    float seed(vec2 p) {
      vec3 n = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
      n += dot(n, n.yzx + 21.13);
      return fract((n.x + n.y) * n.z);
    }
    void main() {
      vec2 p = uv;
      vec2 ray = (p - vec2(.76,.89)) * vec2(aspect,1.);
      float moon = .105 * exp(-5.0*dot(ray,ray));
      float t = elapsed*.095;
      float folds = sin(5.1*p.x + t) * .035 + sin(10.*p.x - t*.6) * .013;
      float fog = .055 * exp(-abs(p.y-.22-folds)*13.) * (.55+.45*sin(p.x*4.+t*.36));
      vec2 field = vec2(p.x * aspect * 10., p.y * 10.-elapsed*.085);
      vec2 id = floor(field);
      float h = seed(id);
      vec2 mote = vec2(.18+.64*h,.18+.64*seed(id+vec2(3.,7.)));
      vec2 delta = fract(field) - mote;
      delta.x += .06*sin(t*2.+id.y*1.4);
      float spark = (1.-smoothstep(.002,.020,length(delta))) * step(.73,h);
      spark *= .23 + .17 * sin(elapsed*.75 + h*6.);
      // Pre-multiplied RGB for browser composition over the painted scene.
      vec3 rgb = moon * vec3(1.,.85,.56) + fog*vec3(.44,.80,.72) + spark*vec3(1.,.88,.61);
      gl_FragColor = vec4(rgb, moon + fog + spark);
    }`;

  function mount(canvas) {
    if (instances.has(canvas)) return instances.get(canvas);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const page = canvas.closest(".page");
    let gl = null, program = null, buffer = null, timeUniform, aspectUniform;
    let failed = false, intersecting = true, destroyed = false;
    let frame = 0, timer = 0, elapsed = 0, lastFrame = null;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.pointerEvents = "none";
    const oldBackground = canvas.style.backgroundImage;
    const visible = () => !destroyed && !document.hidden && intersecting &&
      (!page || page.classList.contains("show")) && canvas.clientWidth && canvas.clientHeight;

    function compile(kind, source) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    }
    function init() {
      try {
        gl = canvas.getContext("webgl",{alpha:true, premultipliedAlpha:true, antialias:false,
          depth:false, stencil:false, powerPreference:"low-power"});
      } catch { return false; }
      if (!gl) return false;
      const vert = compile(gl.VERTEX_SHADER,vertex);
      const frag = compile(gl.FRAGMENT_SHADER,fragment);
      if (!vert || !frag) {
        if (vert) gl.deleteShader(vert);
        if (frag) gl.deleteShader(frag);
        return false;
      }
      program = gl.createProgram();
      gl.attachShader(program,vert);
      gl.attachShader(program,frag);
      gl.linkProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        program = null;
        return false;
      }
      gl.useProgram(program);
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(program,"corner");
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
      timeUniform = gl.getUniformLocation(program,"elapsed");
      aspectUniform = gl.getUniformLocation(program,"aspect");
      return true;
    }
    function stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = timer = 0;
      lastFrame = null;
    }
    function draw(now) {
      frame = 0;
      if (!visible() || reduce.matches || !program || failed) return sync();
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(.8, 960 / Math.max(rect.width,rect.height));
      const w = Math.max(1,Math.round(rect.width*scale));
      const h = Math.max(1,Math.round(rect.height*scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0,0,w,h);
      elapsed += lastFrame === null ? 0 : Math.min((now-lastFrame)/1000,.15);
      lastFrame = now;
      gl.uniform1f(timeUniform, elapsed%3600);
      gl.uniform1f(aspectUniform,w/h);
      gl.drawArrays(gl.TRIANGLES,0,3);
      timer = setTimeout(() => { timer = 0; frame = requestAnimationFrame(draw); }, 40);
    }
    function sync() {
      if (!visible()) {
        stop();
        canvas.dataset.materialState = "paused";
        return;
      }
      if (!reduce.matches && !failed && !program) failed = !init();
      if (reduce.matches || failed) {
        stop();
        if (program && !gl.isContextLost()) { gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); }
        canvas.style.backgroundImage = cssLight;
        canvas.dataset.materialState = "static";
      } else {
        canvas.style.backgroundImage = "none";
        canvas.dataset.materialState = "animated";
        if (!frame && !timer) frame = requestAnimationFrame(draw);
      }
    }
    const onLost = e => { e.preventDefault(); failed = true; program = buffer = null; sync(); };
    const onRestored = () => { failed = false; sync(); };
    const io = new IntersectionObserver(entries => { intersecting = entries[0].isIntersecting; sync(); });
    const resize = new ResizeObserver(sync);
    const pageObserver = page && new MutationObserver(sync);
    io.observe(canvas); resize.observe(canvas);
    if (page) pageObserver.observe(page,{attributes:true,attributeFilter:["class","hidden"]});
    reduce.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    canvas.addEventListener("webglcontextlost",onLost);
    canvas.addEventListener("webglcontextrestored",onRestored);
    const controller = {destroy() {
      destroyed = true;
      stop(); io.disconnect(); resize.disconnect(); pageObserver?.disconnect();
      reduce.removeEventListener("change",sync);
      document.removeEventListener("visibilitychange",sync);
      canvas.removeEventListener("webglcontextlost",onLost);
      canvas.removeEventListener("webglcontextrestored",onRestored);
      if (gl && !gl.isContextLost()) {
        gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
      canvas.style.backgroundImage = oldBackground;
      delete canvas.dataset.materialState;
      instances.delete(canvas);
    }};
    instances.set(canvas,controller);
    sync();
    return controller;
  }
  window.YueMoonlight = Object.freeze({mount});
  const scan = () => document.querySelectorAll("canvas[data-yue-moonlight]").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",scan,{once:true});
  else scan();
})();
