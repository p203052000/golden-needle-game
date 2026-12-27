// Golden Needle - High-Performance WebGL2 Instanced Renderer & GPU Picking Engine
window.GoldenNeedle = window.GoldenNeedle || {};

(function (GN) {
  'use strict';

  const { Mat4 } = GN.Math;

  // =========================================================================
  // Shaders (GLSL ES 3.00)
  // =========================================================================
  const NEEDLE_VS = `#version 300 es
  precision highp float;

  // Per-vertex attributes (sewing needle mesh)
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aNormal;

  // Per-instance attributes
  layout(location = 2) in vec3 aInstPos;
  layout(location = 3) in vec3 aInstDir;
  layout(location = 4) in vec4 aInstMeta; // x=len, y=rad, z=matType, w=ao

  uniform mat4 uViewProj;
  uniform float uSliceY;
  uniform float uSliceAngle; // 0 = no wedge cut, >0 = cutaway wedge angle
  uniform float uTime;
  uniform int uGoldenId;
  uniform int uHoverId;
  uniform float uFoundTime; // >= 0 once found

  out vec3 vWorldPos;
  out vec3 vNormal;
  out vec3 vLocalPos;
  out float vMatType;
  out float vAO;
  out float vHighlight;
  out float vSliceGlow;
  out float vClipped;

  void main() {
    float len = aInstMeta.x;
    float rad = aInstMeta.y;
    vMatType = aInstMeta.z;
    vAO = aInstMeta.w;
    vLocalPos = aPos;

    // Slice checks (Y horizontal slice & radial wedge cutaway)
    float clipped = 0.0;
    float sliceGlow = 0.0;

    if (aInstPos.y > uSliceY) {
      clipped = 1.0;
    } else if (uSliceY < 90.0) {
      float dy = uSliceY - aInstPos.y;
      if (dy < 0.75) sliceGlow = max(sliceGlow, 1.0 - dy / 0.75);
    }

    if (uSliceAngle > 0.01) {
      float ang = atan(aInstPos.z, aInstPos.x); // -PI..PI
      float normAng = mod(ang + 6.2831853, 6.2831853);
      if (normAng < uSliceAngle) {
        clipped = 1.0;
      } else {
        float d1 = normAng - uSliceAngle;
        float d2 = 6.2831853 - normAng;
        float minD = min(d1, d2);
        if (minD < 0.09) sliceGlow = max(sliceGlow, 1.0 - minD / 0.09);
      }
    }

    vClipped = clipped;
    vSliceGlow = sliceGlow;

    // Never clip the golden needle once it has been discovered!
    bool isGolden = (gl_InstanceID == uGoldenId);
    if (isGolden && uFoundTime >= 0.0) {
      vClipped = 0.0;
    }

    if (vClipped > 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    // Build orthonormal basis from needle direction
    vec3 up = normalize(aInstDir);
    vec3 refVec = abs(up.y) < 0.985 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 right = normalize(cross(refVec, up));
    vec3 fwd = cross(up, right);

    vec3 instPos = aInstPos;
    float scaleBoost = 1.0;

    // Dramatic celebration elevation & enlargement when Golden Needle is found
    if (isGolden && uFoundTime >= 0.0) {
      float ft = clamp(uFoundTime * 1.4, 0.0, 1.0);
      float ease = 1.0 - pow(1.0 - ft, 3.0);
      scaleBoost = 1.0 + ease * 0.55;
      instPos.y += ease * 0.35 + sin(uTime * 3.2) * 0.06 * ease;
    }

    vec3 localScaled = vec3(aPos.x * rad * scaleBoost, aPos.y * len * scaleBoost, aPos.z * rad * scaleBoost);
    vec3 worldPos = instPos + right * localScaled.x + up * localScaled.y + fwd * localScaled.z;

    // Correct normal for non-uniform rad/len scaling
    vec3 nScaled = vec3(aNormal.x / max(rad, 0.01), aNormal.y / max(len, 0.01), aNormal.z / max(rad, 0.01));
    vec3 worldNorm = normalize(right * nScaled.x + up * nScaled.y + fwd * nScaled.z);

    vWorldPos = worldPos;
    vNormal = worldNorm;
    vHighlight = (gl_InstanceID == uHoverId) ? 1.0 : 0.0;

    gl_Position = uViewProj * vec4(worldPos, 1.0);
  }
  `;

  const NEEDLE_FS = `#version 300 es
  precision highp float;

  in vec3 vWorldPos;
  in vec3 vNormal;
  in vec3 vLocalPos;
  in float vMatType;
  in float vAO;
  in float vHighlight;
  in float vSliceGlow;
  in float vClipped;

  uniform vec3 uCamPos;
  uniform vec3 uLightDir;
  uniform float uTime;
  uniform float uGoldGlint;
  uniform float uFoundTime;
  uniform vec3 uSonarPos;
  uniform float uSonarRadius;
  uniform float uSonarAlpha;

  out vec4 fragColor;

  vec3 getMaterialAlbedo(float m) {
    if (m > 0.92) {
      // TRUE 24K GOLDEN NEEDLE
      return vec3(1.00, 0.80, 0.18);
    } else if (m > 0.74) {
      // Antique bronze / copper decoy
      return vec3(0.68, 0.45, 0.29);
    } else if (m > 0.58) {
      // Brushed brass decoy
      return vec3(0.75, 0.64, 0.37);
    } else if (m > 0.42) {
      // Pale champagne silver
      return vec3(0.82, 0.78, 0.69);
    } else if (m > 0.24) {
      // Titanium / Gunmetal
      return vec3(0.46, 0.52, 0.60);
    } else if (m > 0.08) {
      // Brushed silver steel
      return vec3(0.70, 0.75, 0.83);
    }
    // Bright polished stainless steel
    return vec3(0.84, 0.89, 0.96);
  }

  void main() {
    if (vClipped > 0.5) discard;

    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uLightDir);
    vec3 L2 = normalize(vec3(-L.x * 0.8, 0.55, -L.z * 0.8)); // cool fill light

    bool isGold = (vMatType > 0.92);
    vec3 albedo = getMaterialAlbedo(vMatType);

    // Subtle needle-eye slot detail near the flattened head (y in 0.35..0.45)
    float eyeY = abs(vLocalPos.y - 0.405);
    float eyeX = abs(vLocalPos.x);
    if (eyeY < 0.048 && eyeX < 0.013) {
      float eyeMask = smoothstep(0.048, 0.025, eyeY) * smoothstep(0.013, 0.005, eyeX);
      albedo *= mix(1.0, 0.14, eyeMask);
    }

    // Halfway vectors for metallic specular
    vec3 H1 = normalize(L + V);
    vec3 H2 = normalize(L2 + V);

    float ndotl1 = max(dot(N, L), 0.0);
    float ndotl2 = max(dot(N, L2), 0.0);
    float ndotv = max(dot(N, V), 0.0);
    float ndoth1 = max(dot(N, H1), 0.0);
    float ndoth2 = max(dot(N, H2), 0.0);

    // Studio environment reflection gradient (crucial for realistic polished metal!)
    vec3 R = reflect(-V, N);
    float skyGrad = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 envTop = vec3(0.42, 0.54, 0.72);
    vec3 envMid = vec3(0.18, 0.22, 0.30);
    vec3 envBot = vec3(0.09, 0.08, 0.11);
    vec3 envColor = skyGrad > 0.5
      ? mix(envMid, envTop, (skyGrad - 0.5) * 2.0)
      : mix(envBot, envMid, skyGrad * 2.0);

    // Bright studio softbox band in reflection
    float softbox = smoothstep(0.65, 0.96, dot(R, normalize(vec3(L.x, 0.45, L.z))));
    envColor += vec3(0.95, 0.96, 1.0) * softbox * (isGold ? 0.9 : 0.65);

    // Fresnel (Schlick)
    float fresnel = pow(1.0 - ndotv, 3.8);
    vec3 F0 = albedo;

    float shininess = isGold ? 72.0 : 54.0;
    float spec1 = pow(ndoth1, shininess) * (isGold ? 1.85 : 1.25);
    float spec2 = pow(ndoth2, 28.0) * 0.42;

    // Metallic lighting composition
    vec3 diffuse = albedo * (0.14 + 0.44 * ndotl1 + 0.20 * ndotl2);
    vec3 specCol = mix(albedo, vec3(1.0, 0.97, 0.88), isGold ? 0.35 : 0.55);
    vec3 specular = specCol * (spec1 + spec2);
    vec3 envReflect = envColor * mix(F0 * 0.65, vec3(1.0), fresnel * 0.45);

    vec3 color = (diffuse + envReflect) * vAO + specular * (0.55 + 0.45 * vAO);

    // Subtle warm uplight from museum pedestal
    float uplight = clamp(1.0 - vWorldPos.y * 0.055, 0.0, 1.0) * max(-N.y, 0.0);
    color += albedo * vec3(0.32, 0.26, 0.18) * uplight * 0.35;

    // Golden needle signature richness & optional difficulty glint
    if (isGold) {
      color += vec3(0.24, 0.16, 0.02) * (0.45 + 0.55 * fresnel);
      if (uGoldGlint > 0.01) {
        float pulse = pow(max(0.0, sin(uTime * 2.6 + vWorldPos.y * 0.8)), 6.0);
        color += vec3(1.0, 0.88, 0.40) * pulse * uGoldGlint * 0.55;
      }
      if (uFoundTime >= 0.0) {
        float glow = 0.55 + 0.45 * sin(uTime * 5.0);
        color += vec3(1.0, 0.85, 0.25) * (0.55 + glow * 0.45);
      }
    } else if (uFoundTime >= 0.0) {
      // Gently dim non-golden needles on victory to spotlight the golden needle
      float dim = clamp(uFoundTime * 1.2, 0.0, 0.52);
      color *= (1.0 - dim);
    }

    // Hover highlight
    if (vHighlight > 0.5) {
      color = mix(color, vec3(0.65, 0.95, 1.0), 0.45);
      color += vec3(0.18, 0.32, 0.40);
    }

    // Cross-section cut edge rim glow
    if (vSliceGlow > 0.01) {
      color += vec3(0.25, 0.78, 0.95) * vSliceGlow * 0.42;
    }

    // 3D Sonar Hint Pulse shell wave
    if (uSonarAlpha > 0.005) {
      float dSonar = abs(distance(vWorldPos, uSonarPos) - uSonarRadius);
      float band = smoothstep(1.6, 0.0, dSonar) * uSonarAlpha;
      color += vec3(1.0, 0.82, 0.25) * band * 1.15;
    }

    // Atmospheric gallery depth fog
    float camDist = length(uCamPos - vWorldPos);
    float fog = 1.0 - exp(-pow(camDist * 0.0105, 2.0));
    vec3 fogColor = vec3(0.043, 0.055, 0.086);
    color = mix(color, fogColor, clamp(fog, 0.0, 0.85));

    // Filmic tone-mapping & gamma
    color = color / (color + vec3(0.85));
    color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.1));

    fragColor = vec4(color, 1.0);
  }
  `;

  // GPU Picking Shaders (encodes gl_InstanceID + 1 as 24-bit RGB)
  const PICK_VS = `#version 300 es
  precision highp float;

  layout(location = 0) in vec3 aPos;
  layout(location = 2) in vec3 aInstPos;
  layout(location = 3) in vec3 aInstDir;
  layout(location = 4) in vec4 aInstMeta;

  uniform mat4 uPickViewProj;
  uniform float uSliceY;
  uniform float uSliceAngle;

  flat out uint vId;
  out float vClipped;

  void main() {
    float clipped = 0.0;
    if (aInstPos.y > uSliceY) clipped = 1.0;
    if (uSliceAngle > 0.01) {
      float normAng = mod(atan(aInstPos.z, aInstPos.x) + 6.2831853, 6.2831853);
      if (normAng < uSliceAngle) clipped = 1.0;
    }
    vClipped = clipped;
    vId = uint(gl_InstanceID + 1);
    if (clipped > 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float len = aInstMeta.x;
    float rad = aInstMeta.y * 1.35; // Slight pick-radius generosity for thin needles

    vec3 up = normalize(aInstDir);
    vec3 refVec = abs(up.y) < 0.985 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 right = normalize(cross(refVec, up));
    vec3 fwd = cross(up, right);

    vec3 localScaled = vec3(aPos.x * rad, aPos.y * len, aPos.z * rad);
    vec3 worldPos = aInstPos + right * localScaled.x + up * localScaled.y + fwd * localScaled.z;

    gl_Position = uPickViewProj * vec4(worldPos, 1.0);
  }
  `;

  const PICK_FS = `#version 300 es
  precision highp float;

  flat in uint vId;
  in float vClipped;

  out vec4 fragColor;

  void main() {
    if (vClipped > 0.5) discard;
    float r = float(vId & 255u) / 255.0;
    float g = float((vId >> 8u) & 255u) / 255.0;
    float b = float((vId >> 16u) & 255u) / 255.0;
    fragColor = vec4(r, g, b, 1.0);
  }
  `;

  // Architectural Museum Plinth Floor Shader
  const FLOOR_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  uniform mat4 uViewProj;
  out vec3 vWorldPos;
  void main() {
    vWorldPos = aPos;
    gl_Position = uViewProj * vec4(aPos, 1.0);
  }
  `;

  const FLOOR_FS = `#version 300 es
  precision highp float;
  in vec3 vWorldPos;
  uniform float uPlinthRadius;
  uniform float uTime;
  out vec4 fragColor;

  void main() {
    float r = length(vWorldPos.xz);
    if (r > uPlinthRadius * 2.6) discard;

    // Subtle architectural compass rings & radial grid
    float ring1 = smoothstep(0.07, 0.0, abs(fract(r * 0.25) - 0.5) - 0.46);
    float outerRim = smoothstep(0.18, 0.0, abs(r - uPlinthRadius));
    float angle = atan(vWorldPos.z, vWorldPos.x);
    float spokes = smoothstep(0.015, 0.0, abs(sin(angle * 8.0)) * (r / max(uPlinthRadius, 1.0)));

    float fade = 1.0 - smoothstep(uPlinthRadius * 0.85, uPlinthRadius * 2.5, r);
    vec3 baseCol = vec3(0.055, 0.068, 0.105);
    vec3 lineCol = vec3(0.28, 0.34, 0.45);
    vec3 goldRim = vec3(0.76, 0.62, 0.28);

    vec3 col = baseCol;
    col = mix(col, lineCol, clamp(ring1 * 0.25 + spokes * 0.15, 0.0, 0.4));
    col = mix(col, goldRim, outerRim * 0.55);

    // Soft center pedestal pool glow
    float centerGlow = exp(-r * r / (uPlinthRadius * uPlinthRadius * 0.55));
    col += vec3(0.07, 0.09, 0.14) * centerGlow;

    fragColor = vec4(col, fade * 0.92);
  }
  `;

  // 3D Effect Points / Beacon / Sparkles Shader
  const FX_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec4 aColor;
  layout(location = 2) in float aSize;

  uniform mat4 uViewProj;
  uniform float uPixelRatio;

  out vec4 vColor;

  void main() {
    vColor = aColor;
    vec4 clip = uViewProj * vec4(aPos, 1.0);
    gl_Position = clip;
    gl_PointSize = clamp((aSize * 260.0 * uPixelRatio) / max(clip.w, 0.5), 2.0, 72.0);
  }
  `;

  const FX_FS = `#version 300 es
  precision highp float;
  in vec4 vColor;
  out vec4 fragColor;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    if (d > 1.0) discard;
    float core = exp(-d * d * 4.5);
    float ring = smoothstep(0.95, 0.72, d) * smoothstep(0.45, 0.72, d);
    float alpha = (core + ring * 0.35) * vColor.a;
    fragColor = vec4(vColor.rgb * (1.0 + core * 0.6), alpha);
  }
  `;

  // =========================================================================
  // Procedural 3D Sewing Needle Geometry
  // =========================================================================
  function createNeedleGeometry() {
    const segs = 6;
    // Rings along Y from -0.5 (sharp tip) to +0.5 (head cap)
    // [y, rx, rz]
    const profile = [
      [-0.50, 0.000, 0.000], // 0: tip point
      [-0.26, 0.025, 0.025], // 1: lower taper
      [0.31,  0.031, 0.031], // 2: main shaft top
      [0.40,  0.046, 0.021], // 3: flattened needle eye widest
      [0.465, 0.036, 0.021], // 4: upper eye shoulder
      [0.50,  0.000, 0.000]  // 5: crown apex
    ];

    const positions = [];
    const normals = [];
    const indices = [];

    for (let r = 0; r < profile.length; r++) {
      const [y, rx, rz] = profile[r];
      const prev = profile[Math.max(0, r - 1)];
      const next = profile[Math.min(profile.length - 1, r + 1)];
      const dy = next[0] - prev[0];
      const dr = ((next[1] + next[2]) * 0.5) - ((prev[1] + prev[2]) * 0.5);

      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        positions.push(ca * rx, y, sa * rz);

        let nx = ca * dy;
        let ny = -dr;
        let nz = sa * dy;
        if (r === 0) { nx = ca * 0.35; ny = -0.94; nz = sa * 0.35; }
        if (r === profile.length - 1) { nx = ca * 0.35; ny = 0.94; nz = sa * 0.35; }
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / nLen, ny / nLen, nz / nLen);
      }
    }

    for (let r = 0; r < profile.length - 1; r++) {
      for (let s = 0; s < segs; s++) {
        const sNext = (s + 1) % segs;
        const i0 = r * segs + s;
        const i1 = r * segs + sNext;
        const i2 = (r + 1) * segs + s;
        const i3 = (r + 1) * segs + sNext;
        indices.push(i0, i1, i3, i0, i3, i2);
      }
    }

    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint16Array(indices)
    };
  }

  function compileShader(gl, type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile error: ' + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      throw new Error('Program link error: ' + log);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  // =========================================================================
  // Renderer Class
  // =========================================================================
  class NeedleRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      if (!gl) {
        throw new Error('您的瀏覽器不支援 WebGL2，請使用新版 Chrome、Edge、Firefox 或 Safari。');
      }
      this.gl = gl;

      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
      this.width = 1;
      this.height = 1;

      this.instanceCount = 0;
      this.goldenIndex = -1;
      this.hoverIndex = -1;
      this.plinthRadius = 15.0;

      // Matrices
      this.projMatrix = Mat4.create();
      this.viewMatrix = Mat4.create();
      this.viewProjMatrix = Mat4.create();
      this.pickProjMatrix = Mat4.create();
      this.pickViewProjMatrix = Mat4.create();

      // Dynamic state
      this.sliceY = 100.0;
      this.sliceAngle = 0.0;
      this.lightAngle = 0.72;
      this.goldGlint = 1.0;
      this.foundTime = -1.0;

      // Sonar & FX particles
      this.sonarPos = new Float32Array([0, 0, 0]);
      this.sonarRadius = 0;
      this.sonarAlpha = 0;
      this.fxParticles = []; // { x, y, z, vx, vy, vz, r, g, b, a, size, life, maxLife }
      this.hintBeaconPos = null;

      this._initPrograms();
      this._initNeedleMesh();
      this._initFloorMesh();
      this._initPickFBO();
      this._initFXBuffer();
      this._initAmbientDust();
    }

    _initPrograms() {
      const gl = this.gl;

      // Main needle program
      this.needleProg = createProgram(gl, NEEDLE_VS, NEEDLE_FS);
      this.uNeedle = {
        viewProj: gl.getUniformLocation(this.needleProg, 'uViewProj'),
        sliceY: gl.getUniformLocation(this.needleProg, 'uSliceY'),
        sliceAngle: gl.getUniformLocation(this.needleProg, 'uSliceAngle'),
        time: gl.getUniformLocation(this.needleProg, 'uTime'),
        goldenId: gl.getUniformLocation(this.needleProg, 'uGoldenId'),
        hoverId: gl.getUniformLocation(this.needleProg, 'uHoverId'),
        foundTime: gl.getUniformLocation(this.needleProg, 'uFoundTime'),
        camPos: gl.getUniformLocation(this.needleProg, 'uCamPos'),
        lightDir: gl.getUniformLocation(this.needleProg, 'uLightDir'),
        goldGlint: gl.getUniformLocation(this.needleProg, 'uGoldGlint'),
        sonarPos: gl.getUniformLocation(this.needleProg, 'uSonarPos'),
        sonarRadius: gl.getUniformLocation(this.needleProg, 'uSonarRadius'),
        sonarAlpha: gl.getUniformLocation(this.needleProg, 'uSonarAlpha')
      };

      // Pick program
      this.pickProg = createProgram(gl, PICK_VS, PICK_FS);
      this.uPick = {
        viewProj: gl.getUniformLocation(this.pickProg, 'uPickViewProj'),
        sliceY: gl.getUniformLocation(this.pickProg, 'uSliceY'),
        sliceAngle: gl.getUniformLocation(this.pickProg, 'uSliceAngle')
      };

      // Floor program
      this.floorProg = createProgram(gl, FLOOR_VS, FLOOR_FS);
      this.uFloor = {
        viewProj: gl.getUniformLocation(this.floorProg, 'uViewProj'),
        plinthRadius: gl.getUniformLocation(this.floorProg, 'uPlinthRadius'),
        time: gl.getUniformLocation(this.floorProg, 'uTime')
      };

      // FX Point program
      this.fxProg = createProgram(gl, FX_VS, FX_FS);
      this.uFX = {
        viewProj: gl.getUniformLocation(this.fxProg, 'uViewProj'),
        pixelRatio: gl.getUniformLocation(this.fxProg, 'uPixelRatio')
      };
    }

    _initNeedleMesh() {
      const gl = this.gl;
      const geo = createNeedleGeometry();
      this.needleIndexCount = geo.indices.length;

      this.needleVAO = gl.createVertexArray();
      gl.bindVertexArray(this.needleVAO);

      // Static vertex buffers
      this.vboPos = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
      gl.bufferData(gl.ARRAY_BUFFER, geo.positions, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      this.vboNorm = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboNorm);
      gl.bufferData(gl.ARRAY_BUFFER, geo.normals, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      this.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

      // Instanced attribute buffers
      this.instPosBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instPosBuf);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(2, 1);

      this.instDirBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instDirBuf);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(3, 1);

      this.instMetaBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instMetaBuf);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(4, 1);

      gl.bindVertexArray(null);
    }

    _initFloorMesh() {
      const gl = this.gl;
      const s = 60.0;
      const verts = new Float32Array([
        -s, 0, -s,
         s, 0, -s,
         s, 0,  s,
        -s, 0, -s,
         s, 0,  s,
        -s, 0,  s
      ]);
      this.floorVAO = gl.createVertexArray();
      gl.bindVertexArray(this.floorVAO);
      this.floorVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.floorVBO);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    }

    _initPickFBO() {
      const gl = this.gl;
      this.pickSize = 11; // 11x11 neighborhood around cursor
      this.pickPixels = new Uint8Array(this.pickSize * this.pickSize * 4);

      this.pickFBO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFBO);

      this.pickTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.pickTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.pickSize, this.pickSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.pickTex, 0);

      this.pickDepth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.pickDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.pickSize, this.pickSize);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.pickDepth);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    _initFXBuffer() {
      const gl = this.gl;
      this.maxFX = 600;
      this.fxData = new Float32Array(this.maxFX * 8); // pos3 + col4 + size1

      this.fxVAO = gl.createVertexArray();
      gl.bindVertexArray(this.fxVAO);
      this.fxVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fxVBO);
      gl.bufferData(gl.ARRAY_BUFFER, this.fxData.byteLength, gl.DYNAMIC_DRAW);

      const stride = 8 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 7 * 4);
      gl.bindVertexArray(null);
    }

    _initAmbientDust() {
      this.ambientDust = [];
      for (let i = 0; i < 95; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 4 + Math.random() * 24;
        this.ambientDust.push({
          x: Math.cos(a) * r,
          y: 1 + Math.random() * 32,
          z: Math.sin(a) * r,
          phase: Math.random() * Math.PI * 2,
          speed: 0.25 + Math.random() * 0.45,
          size: 0.14 + Math.random() * 0.18
        });
      }
    }

    uploadLevel(level) {
      const gl = this.gl;
      this.instanceCount = level.count;
      this.goldenIndex = level.goldenIndex;
      this.hoverIndex = -1;
      this.plinthRadius = level.building.maxRadius;
      this.goldGlint = level.difficulty.goldGlint;
      this.foundTime = -1.0;
      this.sliceY = level.building.maxY + 2.0;
      this.sliceAngle = 0.0;
      this.hintBeaconPos = null;
      this.fxParticles = [];
      this.sonarAlpha = 0;

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instPosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, level.positions, gl.STATIC_DRAW);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instDirBuf);
      gl.bufferData(gl.ARRAY_BUFFER, level.directions, gl.STATIC_DRAW);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.instMetaBuf);
      gl.bufferData(gl.ARRAY_BUFFER, level.meta, gl.STATIC_DRAW);
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * this.pixelRatio));
      const h = Math.max(1, Math.round(rect.height * this.pixelRatio));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.width = w;
      this.height = h;
    }

    setQuality(high) {
      this.pixelRatio = high ? Math.min(window.devicePixelRatio || 1, 1.75) : 1.0;
      this.resize();
    }

    triggerSonar(pos) {
      this.sonarPos[0] = pos[0];
      this.sonarPos[1] = pos[1];
      this.sonarPos[2] = pos[2];
      this.sonarRadius = 0.2;
      this.sonarAlpha = 1.0;
    }

    setHintBeacon(pos) {
      this.hintBeaconPos = pos ? new Float32Array(pos) : null;
    }

    spawnTapSpark(pos, isWarm, isDecoy) {
      const count = 14;
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const spd = 1.2 + Math.random() * 2.4;
        this.fxParticles.push({
          x: pos[0], y: pos[1], z: pos[2],
          vx: Math.sin(phi) * Math.cos(theta) * spd,
          vy: Math.cos(phi) * spd * 0.8 + 0.6,
          vz: Math.sin(phi) * Math.sin(theta) * spd,
          r: isDecoy ? 0.95 : (isWarm ? 1.0 : 0.55),
          g: isDecoy ? 0.68 : (isWarm ? 0.62 : 0.82),
          b: isDecoy ? 0.28 : (isWarm ? 0.25 : 1.0),
          a: 0.95,
          size: 0.16 + Math.random() * 0.16,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35
        });
      }
    }

    spawnVictoryBurst(pos) {
      for (let i = 0; i < 160; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const spd = 1.5 + Math.random() * 6.5;
        this.fxParticles.push({
          x: pos[0], y: pos[1], z: pos[2],
          vx: Math.sin(phi) * Math.cos(theta) * spd,
          vy: Math.cos(phi) * spd + 1.8,
          vz: Math.sin(phi) * Math.sin(theta) * spd,
          r: 1.0,
          g: 0.78 + Math.random() * 0.2,
          b: 0.18 + Math.random() * 0.32,
          a: 1.0,
          size: 0.24 + Math.random() * 0.34,
          life: 0,
          maxLife: 1.4 + Math.random() * 1.4
        });
      }
    }

    updateCamera(camPos, camTarget) {
      const aspect = this.width / Math.max(1, this.height);
      Mat4.perspective(this.projMatrix, 44 * Math.PI / 180, aspect, 0.12, 220.0);
      Mat4.lookAt(this.viewMatrix, camPos, camTarget, [0, 1, 0]);
      Mat4.multiply(this.viewProjMatrix, this.projMatrix, this.viewMatrix);
      this._camPos = camPos;
    }

    // Pixel-accurate GPU picking in an 11x11 window around cursor
    pickAt(cssX, cssY, isTouch = false) {
      if (this.instanceCount === 0) return -1;
      const gl = this.gl;
      const rect = this.canvas.getBoundingClientRect();
      const px = Math.round((cssX - rect.left) * this.pixelRatio);
      const py = Math.round((cssY - rect.top) * this.pixelRatio);
      const pyGL = this.height - 1 - py;

      if (px < 0 || py < 0 || px >= this.width || py >= this.height) return -1;

      Mat4.pickProjection(this.pickProjMatrix, this.projMatrix, px, pyGL, this.width, this.height, this.pickSize);
      Mat4.multiply(this.pickViewProjMatrix, this.pickProjMatrix, this.viewMatrix);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFBO);
      gl.viewport(0, 0, this.pickSize, this.pickSize);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(this.pickProg);
      gl.uniformMatrix4fv(this.uPick.viewProj, false, this.pickViewProjMatrix);
      gl.uniform1f(this.uPick.sliceY, this.sliceY);
      gl.uniform1f(this.uPick.sliceAngle, this.sliceAngle);

      gl.bindVertexArray(this.needleVAO);
      gl.drawElementsInstanced(gl.TRIANGLES, this.needleIndexCount, gl.UNSIGNED_SHORT, 0, this.instanceCount);
      gl.bindVertexArray(null);

      gl.readPixels(0, 0, this.pickSize, this.pickSize, gl.RGBA, gl.UNSIGNED_BYTE, this.pickPixels);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      const half = Math.floor(this.pickSize / 2);
      let bestId = -1;
      let bestDistSq = 9999;

      for (let y = 0; y < this.pickSize; y++) {
        for (let x = 0; x < this.pickSize; x++) {
          const idx = (y * this.pickSize + x) * 4;
          const a = this.pickPixels[idx + 3];
          if (a === 0) continue;
          const rawId = this.pickPixels[idx] | (this.pickPixels[idx + 1] << 8) | (this.pickPixels[idx + 2] << 16);
          if (rawId === 0) continue;
          const instId = rawId - 1;
          const dx = x - half;
          const dy = y - half;
          const dSq = dx * dx + dy * dy;

          // Generous precision assist: if the Golden Needle is near cursor/finger, prioritize it!
          const goldRadiusSq = isTouch ? 24 : 12;
          if (instId === this.goldenIndex && dSq <= goldRadiusSq) {
            return instId;
          }
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestId = instId;
          }
        }
      }
      return bestId;
    }

    render(timeSec, dt) {
      const gl = this.gl;
      this.resize();

      // Update sonar wave
      if (this.sonarAlpha > 0) {
        this.sonarRadius += dt * 11.5;
        this.sonarAlpha = Math.max(0, this.sonarAlpha - dt * 0.42);
      }

      // Update victory clock
      if (this.foundTime >= 0) {
        this.foundTime += dt;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      gl.clearColor(0.043, 0.055, 0.086, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      // 1. Draw Instanced Needles
      if (this.instanceCount > 0) {
        const lx = Math.cos(this.lightAngle) * 0.78;
        const ly = 0.72;
        const lz = Math.sin(this.lightAngle) * 0.78;

        gl.useProgram(this.needleProg);
        gl.uniformMatrix4fv(this.uNeedle.viewProj, false, this.viewProjMatrix);
        gl.uniform1f(this.uNeedle.sliceY, this.sliceY);
        gl.uniform1f(this.uNeedle.sliceAngle, this.sliceAngle);
        gl.uniform1f(this.uNeedle.time, timeSec);
        gl.uniform1i(this.uNeedle.goldenId, this.goldenIndex);
        gl.uniform1i(this.uNeedle.hoverId, this.hoverIndex);
        gl.uniform1f(this.uNeedle.foundTime, this.foundTime);
        gl.uniform3fv(this.uNeedle.camPos, this._camPos);
        gl.uniform3f(this.uNeedle.lightDir, lx, ly, lz);
        gl.uniform1f(this.uNeedle.goldGlint, this.goldGlint);
        gl.uniform3fv(this.uNeedle.sonarPos, this.sonarPos);
        gl.uniform1f(this.uNeedle.sonarRadius, this.sonarRadius);
        gl.uniform1f(this.uNeedle.sonarAlpha, this.sonarAlpha);

        gl.bindVertexArray(this.needleVAO);
        gl.drawElementsInstanced(gl.TRIANGLES, this.needleIndexCount, gl.UNSIGNED_SHORT, 0, this.instanceCount);
        gl.bindVertexArray(null);
      }

      // 2. Draw Museum Plinth Floor (alpha blended)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      gl.useProgram(this.floorProg);
      gl.uniformMatrix4fv(this.uFloor.viewProj, false, this.viewProjMatrix);
      gl.uniform1f(this.uFloor.plinthRadius, this.plinthRadius);
      gl.uniform1f(this.uFloor.time, timeSec);
      gl.bindVertexArray(this.floorVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);

      // 3. Draw Additive Particles (Ambient dust, Hint Beacon, Tap sparks, Victory gold burst)
      let fxCount = 0;
      const pushFX = (x, y, z, r, g, b, a, size) => {
        if (fxCount >= this.maxFX) return;
        const o = fxCount * 8;
        this.fxData[o] = x;
        this.fxData[o + 1] = y;
        this.fxData[o + 2] = z;
        this.fxData[o + 3] = r;
        this.fxData[o + 4] = g;
        this.fxData[o + 5] = b;
        this.fxData[o + 6] = a;
        this.fxData[o + 7] = size;
        fxCount++;
      };

      // Subtle floating gallery dust motes
      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        const y = d.y + Math.sin(timeSec * d.speed + d.phase) * 0.6;
        const twinkle = 0.16 + 0.14 * Math.sin(timeSec * 1.4 + d.phase);
        pushFX(d.x, y, d.z, 0.92, 0.84, 0.62, twinkle, d.size);
      }

      // Soft pulsing ring around Hint Region (when hint level >= 2)
      if (this.hintBeaconPos && this.foundTime < 0) {
        const bx = this.hintBeaconPos[0];
        const by = this.hintBeaconPos[1];
        const bz = this.hintBeaconPos[2];
        const pulseR = 1.65 + Math.sin(timeSec * 2.8) * 0.35;
        const ringN = 18;
        for (let k = 0; k < ringN; k++) {
          const a = (k / ringN) * Math.PI * 2 + timeSec * 0.9;
          pushFX(
            bx + Math.cos(a) * pulseR,
            by + Math.sin(a * 2.0) * 0.25,
            bz + Math.sin(a) * pulseR,
            1.0, 0.84, 0.28, 0.55, 0.34
          );
        }
      }

      // Dynamic particles (sparks & victory celebration)
      for (let i = this.fxParticles.length - 1; i >= 0; i--) {
        const p = this.fxParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.fxParticles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 2.4 * dt; // subtle gravity
        p.vx *= 0.97;
        p.vz *= 0.97;
        const alpha = p.a * (1.0 - p.life / p.maxLife);
        pushFX(p.x, p.y, p.z, p.r, p.g, p.b, alpha, p.size);
      }

      if (fxCount > 0) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(this.fxProg);
        gl.uniformMatrix4fv(this.uFX.viewProj, false, this.viewProjMatrix);
        gl.uniform1f(this.uFX.pixelRatio, this.pixelRatio);

        gl.bindVertexArray(this.fxVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.fxVBO);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.fxData.subarray(0, fxCount * 8));
        gl.drawArrays(gl.POINTS, 0, fxCount);
        gl.bindVertexArray(null);
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  GN.Renderer = NeedleRenderer;
})(window.GoldenNeedle);
