import { rad, type Camera, type Frame } from "./camera";
import type { Patch, Texture } from "./texture";

// The same mesh can wrap the global texture or one WGS84 detail tile.
// Geometry, camera rotation and the horizon test all run on the GPU.
const vertex = `#version 300 es
in vec2 uv;
uniform vec4 bounds;
uniform vec4 view;
uniform vec2 rotation;
uniform float longitude;
out vec2 lines;
out vec2 tex;
out float depth;
void main(){
  vec2 ll = bounds.xy + uv * bounds.zw;
  float east = cos(ll.y)*sin(ll.x);
  float z = cos(ll.y)*cos(ll.x);
  float north = sin(ll.y)*rotation.x - z*rotation.y;
  depth = sin(ll.y)*rotation.y + z*rotation.x;
  gl_Position=vec4(view.xy+view.zw*vec2(east,north),0.,1.);
  tex=uv;
  lines=(ll+vec2(longitude,0.)) * 5.7295779513;
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform float gridWidth;
in vec2 lines;
in vec2 tex;
in float depth;
out vec4 color;
void main(){
  if(depth<=0.)discard;
  color=texture(surface,tex);
  // Distance to the nearest 10-degree line in framebuffer pixels.
  if(gridWidth>0.){
    vec2 dist=abs(fract(lines+.5)-.5)/max(fwidth(lines),vec2(1.e-7));
    float stroke=1.-smoothstep(0.,max(1.,gridWidth),min(dist.x,dist.y));
    color.rgb=mix(color.rgb,vec3(.96,1.,1.),stroke*.31*min(1.,gridWidth));
  }
}`;
type GL = WebGL2RenderingContext;
function compile(gl: GL, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}
function grid(gl: GL, location: number, n: number, m: number) {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  const vertices = new Float32Array((n + 1) * (m + 1) * 2);
  const cells = new Uint16Array(n * m * 6);
  let k = 0;
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const index = j * (n + 1) + i;
      vertices[index * 2] = i / n;
      vertices[index * 2 + 1] = j / m;
      if (i === n || j === m) continue;
      cells[k++] = index;
      cells[k++] = index + n + 1;
      cells[k++] = index + 1;
      cells[k++] = index + 1;
      cells[k++] = index + n + 1;
      cells[k++] = index + n + 2;
    }
  const positions = gl.createBuffer(),
    indices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positions);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cells, gl.STATIC_DRAW);
  return { vao, count: cells.length, positions, indices };
}

export function globeGPU(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!context) return null;
  const gl = context;
  const program = gl.createProgram()!;
  for (const shader of [
    compile(gl, gl.VERTEX_SHADER, vertex),
    compile(gl, gl.FRAGMENT_SHADER, fragment),
  ]) {
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const get = (n: string) => gl.getUniformLocation(program, n);
  const bounds = get("bounds"),
    view = get("view"),
    rotation = get("rotation");
  const longitude = get("longitude"),
    gridWidth = get("gridWidth");
  const uv = gl.getAttribLocation(program, "uv");
  const sphere = grid(gl, uv, 192, 96),
    coarse = grid(gl, uv, 88, 44),
    patch = grid(gl, uv, 10, 10),
    relief = grid(gl, uv, 64, 64);
  gl.enable(gl.CULL_FACE);
  let region = "";
  const textures = new Map<Texture, WebGLTexture>();
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  let political: WebGLTexture | null = null;
  function upload(image: HTMLImageElement | HTMLCanvasElement) {
    const id = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, id);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return id;
  }
  function attach(surface: Texture) {
    const found = textures.get(surface);
    if (found) {
      gl.bindTexture(gl.TEXTURE_2D, found);
      return;
    }
    const id = upload(surface.image);
    textures.set(surface, id);
  }
  function release(t: Texture) {
    const id = textures.get(t);
    if (id) gl.deleteTexture(id);
    textures.delete(t);
  }
  return {
    limit,
    release,
    prepareInk(image?: HTMLCanvasElement) {
      if (political) gl.deleteTexture(political);
      political = image ? upload(image) : null;
    },
    draw(
      c: Camera,
      f: Frame,
      ratio: number,
      base: Texture,
      detail: Patch[],
      moving: boolean,
      grid: boolean,
      withInk: boolean,
    ) {
      if (gl.isContextLost()) return false;
      // Limit both framebuffer memory and fill rate during a gesture.
      const factor = moving ? Math.min(ratio, Math.sqrt(265000 / (f.width * f.height))) : ratio;
      // The transparent area outside the planet needs no drawing buffer.
      // Round allocations up in blocks so wheel events reuse the same buffers.
      const diameter = Math.ceil((2 * c.scale + 2) / 64) * 64;
      const w = Math.min(f.width, diameter),
        h = Math.min(f.height, diameter);
      const left = Math.round(Math.max(0, Math.min(f.width - w, f.x - w / 2)));
      const top = Math.round(Math.max(0, Math.min(f.height - h, f.y - h / 2)));
      const nextRegion = [left, top, w, h].join(",");
      if (nextRegion !== region) {
        region = nextRegion;
        Object.assign(canvas.style, {
          left: left + "px",
          top: top + "px",
          width: w + "px",
          height: h + "px",
        });
      }
      const width = Math.round(w * factor),
        height = Math.round(h * factor);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(
        view,
        (2 * (f.x - left)) / w - 1,
        1 - (2 * (f.y - top)) / h,
        (2 * c.scale) / w,
        (2 * c.scale) / h,
      );
      gl.uniform1f(longitude, c.lon * rad);
      gl.uniform1f(gridWidth, grid ? factor : 0);
      gl.uniform2f(rotation, Math.cos(c.lat * rad), Math.sin(c.lat * rad));
      const mesh = moving && c.scale < 1800 ? coarse : sphere;
      gl.bindVertexArray(mesh.vao);
      gl.uniform4f(bounds, (-180 - c.lon) * rad, Math.PI / 2, 2 * Math.PI, -Math.PI);
      if (withInk && political) gl.bindTexture(gl.TEXTURE_2D, political);
      else attach(base);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      if (detail.length) {
        const overlay = detail[0].tile.z <= 2 ? relief : patch;
        gl.bindVertexArray(overlay.vao);
        for (const { tile, texture } of detail) {
          if (moving && !textures.has(texture)) continue;
          gl.uniform4f(
            bounds,
            (tile.west - c.lon) * rad,
            tile.north * rad,
            tile.span * rad,
            -tile.span * rad,
          );
          attach(texture);
          gl.drawElements(gl.TRIANGLES, overlay.count, gl.UNSIGNED_SHORT, 0);
        }
      }
      return true;
    },
    dispose() {
      if (political) gl.deleteTexture(political);
      textures.forEach((id) => gl.deleteTexture(id));
      for (const g of [sphere, coarse, patch, relief]) {
        gl.deleteVertexArray(g.vao);
        gl.deleteBuffer(g.positions);
        gl.deleteBuffer(g.indices);
      }
      gl.deleteProgram(program);
    },
  };
}
