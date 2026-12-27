// Minimal WebGL 2 renderer: one sky pass and GPU-instanced boxes / cylinders.
import { mat4Compose, mat4Perspective, mat4LookAt, mat4Multiply } from './math.js';

const SKY_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p + vec2(11.3, 7.1); a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / uResolution.y;
  float horizon = 0.67;
  float h = clamp((uv.y - horizon) / (1.0 - horizon), 0.0, 1.0);
  vec3 cLow = vec3(0.80, 0.91, 0.99);
  vec3 cMid = vec3(0.36, 0.70, 0.97);
  vec3 cTop = vec3(0.07, 0.33, 0.78);
  vec3 sky = mix(cLow, cMid, smoothstep(0.0, 0.45, h));
  sky = mix(sky, cTop, smoothstep(0.32, 1.0, h));
  if (uv.y < horizon) sky = cLow;

  vec2 sunUV = vec2(0.68, 0.81);
  vec2 d = (uv - sunUV) * vec2(aspect, 1.0);
  float sd = length(d);
  sky += vec3(1.0, 0.70, 0.36) * exp(-sd * 6.0) * 0.38;
  sky = mix(sky, vec3(1.0, 0.96, 0.80), smoothstep(0.070, 0.058, sd));

  vec2 cp = vec2((uv.x * aspect + uTime * 0.005) * 2.5, (uv.y - horizon) * 6.2);
  float cloud = smoothstep(0.52, 0.74, fbm(cp));
  cloud *= smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.74, 1.0, h));
  sky = mix(sky, vec3(1.0, 0.99, 0.96), cloud * 0.72);
  sky += vec3(1.0, 0.62, 0.32) * (1.0 - smoothstep(0.0, 0.20, h)) * 0.12;
  outColor = vec4(sky, 1.0);
}`;

const WORLD_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in mat4 aModel;
layout(location = 6) in vec4 aColor;
uniform mat4 uViewProj;
out vec3 vNormal;
out vec3 vWorldPos;
out vec4 vColor;
void main() {
  vec4 wp = aModel * vec4(aPos, 1.0);
  gl_Position = uViewProj * wp;
  vNormal = mat3(aModel) * aNormal;
  vWorldPos = wp.xyz;
  vColor = aColor;
}`;

const WORLD_FS = `#version 300 es
precision highp float;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
in vec3 vNormal;
in vec3 vWorldPos;
in vec4 vColor;
out vec4 outColor;
void main() {
  vec3 n = normalize(vNormal);
  float hemi = 0.62 + 0.20 * (n.y * 0.5 + 0.5);
  float diff = max(dot(n, uSunDir), 0.0);
  vec3 col = vColor.rgb * (hemi + diff * 0.48);
  col = min(col, vec3(1.0));
  float fog = smoothstep(uFogNear, uFogFar, distance(vWorldPos, uCamPos));
  col = mix(col, uFogColor, fog);
  outColor = vec4(col, vColor.a);
}`;

function makeBoxMesh() {
  const faces = [
    [[0, 0, 1], [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]]],
    [[0, 0, -1], [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]]],
    [[1, 0, 0], [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]]],
    [[-1, 0, 0], [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]]],
    [[0, 1, 0], [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]]],
    [[0, -1, 0], [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]]],
  ];
  const verts = [], idx = [];
  for (const [n, pts] of faces) {
    const base = verts.length / 6;
    for (const p of pts) verts.push(p[0], p[1], p[2], n[0], n[1], n[2]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

function makeCylinderMesh(segments = 16) {
  const verts = [], idx = [];
  const R = 0.5, H = 0.5;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2, a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const base = verts.length / 6;
    verts.push(R * c0, -H, R * s0, c0, 0, s0);
    verts.push(R * c0, H, R * s0, c0, 0, s0);
    verts.push(R * c1, H, R * s1, c1, 0, s1);
    verts.push(R * c1, -H, R * s1, c1, 0, s1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  for (const side of [1, -1]) {
    const center = verts.length / 6;
    verts.push(0, side * H, 0, 0, side, 0);
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      verts.push(R * Math.cos(a), side * H, R * Math.sin(a), 0, side, 0);
    }
    for (let i = 0; i < segments; i++) {
      const p0 = center + 1 + i, p1 = center + 1 + ((i + 1) % segments);
      if (side === 1) idx.push(center, p1, p0);
      else idx.push(center, p0, p1);
    }
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('Shader compile error: ' + gl.getShaderInfoLog(sh));
  }
  return sh;
}

function link(gl, vsSrc, fsSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

const STRIDE = 20; // 16 matrix floats + 4 color floats

class Batch {
  constructor(gl, mesh, max) {
    this.gl = gl;
    this.max = max;
    this.count = 0;
    this.data = new Float32Array(max * STRIDE);
    this.indexCount = mesh.idx.length;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);

    this.inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, max * STRIDE * 4, gl.DYNAMIC_DRAW);
    const bytes = STRIDE * 4;
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(2 + i);
      gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, bytes, i * 16);
      gl.vertexAttribDivisor(2 + i, 1);
    }
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 4, gl.FLOAT, false, bytes, 64);
    gl.vertexAttribDivisor(6, 1);
    gl.bindVertexArray(null);
  }

  begin() { this.count = 0; }

  add(m, color, alpha = 1) {
    if (this.count >= this.max) return;
    const o = this.count * STRIDE;
    this.data.set(m, o);
    this.data[o + 16] = color[0];
    this.data[o + 17] = color[1];
    this.data[o + 18] = color[2];
    this.data[o + 19] = alpha;
    this.count++;
  }

  draw() {
    if (!this.count) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * STRIDE);
    gl.drawElementsInstanced(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0, this.count);
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL 2 is not supported by this browser.');
    this.gl = gl;
    this.aspect = 16 / 9;
    this.width = 1;
    this.height = 1;

    this.skyProg = link(gl, SKY_VS, SKY_FS);
    this.skyU = {
      resolution: gl.getUniformLocation(this.skyProg, 'uResolution'),
      time: gl.getUniformLocation(this.skyProg, 'uTime'),
    };
    this.worldProg = link(gl, WORLD_VS, WORLD_FS);
    this.worldU = {};
    for (const name of ['uViewProj', 'uCamPos', 'uSunDir', 'uFogColor', 'uFogNear', 'uFogFar']) {
      this.worldU[name] = gl.getUniformLocation(this.worldProg, name);
    }
    this.skyVao = gl.createVertexArray();

    this.boxMesh = this._mesh(makeBoxMesh());
    this.cylMesh = this._mesh(makeCylinderMesh(16));
    this.boxes = new Batch(gl, this.boxMesh, 3200);
    this.cyls = new Batch(gl, this.cylMesh, 700);
    this.shadows = new Batch(gl, this.boxMesh, 360);

    this.proj = new Float32Array(16);
    this.view = new Float32Array(16);
    this.viewProj = new Float32Array(16);
    this._m = new Float32Array(16);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
  }

  _mesh(geom) {
    const gl = this.gl;
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.verts, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.idx, gl.STATIC_DRAW);
    return { vbo, ibo, idx: geom.idx };
  }

  resize(cssW, cssH, dpr) {
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    this.width = w;
    this.height = h;
    this.aspect = w / h;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  begin() {
    this.boxes.begin();
    this.cyls.begin();
    this.shadows.begin();
  }

  // Add an axis-aligned (optionally rotated) box. Color is [r, g, b] in 0..1.
  box(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, alpha = 1) {
    mat4Compose(this._m, x, y, z, rx, ry, rz, sx, sy, sz);
    this.boxes.add(this._m, color, alpha);
  }

  // Add a cylinder. rx = PI/2 turns its axis to face the camera.
  cylinder(x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, alpha = 1) {
    mat4Compose(this._m, x, y, z, rx, ry, rz, sx, sy, sz);
    this.cyls.add(this._m, color, alpha);
  }

  // Soft flat blob under an object.
  shadow(x, z, sx, sz, alpha = 0.24, y = 0.046) {
    mat4Compose(this._m, x, y, z, 0, 0, 0, sx, 0.01, sz);
    this.shadows.add(this._m, [0.04, 0.07, 0.14], alpha);
  }

  present(camPos, camTarget, time) {
    const gl = this.gl;
    mat4Perspective(this.proj, (58 * Math.PI) / 180, this.aspect, 0.1, 220);
    mat4LookAt(this.view, camPos, camTarget, [0, 1, 0]);
    mat4Multiply(this.viewProj, this.proj, this.view);

    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // Sky fills the screen behind the depth buffer.
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.uniform2f(this.skyU.resolution, this.width, this.height);
    gl.uniform1f(this.skyU.time, time);
    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);

    gl.useProgram(this.worldProg);
    gl.uniformMatrix4fv(this.worldU.uViewProj, false, this.viewProj);
    gl.uniform3f(this.worldU.uCamPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform3f(this.worldU.uSunDir, 0.453, 0.785, 0.423);
    gl.uniform3f(this.worldU.uFogColor, 0.74, 0.86, 0.96);
    gl.uniform1f(this.worldU.uFogNear, 42);
    gl.uniform1f(this.worldU.uFogFar, 112);
    this.boxes.draw();
    this.cyls.draw();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    this.shadows.draw();
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}
