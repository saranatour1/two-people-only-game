/**
 * Makes the graphics card compress a picture before three.js ever sees it, so
 * the picture takes a quarter of the memory for as long as it is in use.
 */

import {
  CompressedTexture,
  RED_GREEN_RGTC2_Format,
  RGBA_BPTC_Format,
} from 'three'
import type { Texture } from 'three'

/**
 * What the numbers in a picture are. `pair` keeps only red and green, very
 * precisely: enough for bumps, and for how rough something is.
 */
export type Kind = 'colour' | 'numbers' | 'pair'

const CORNERS_SHADER = `#version 300 es
void main() {
  gl_Position = vec4( gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0 );
}`

const READ_PICTURE_SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
uniform highp sampler2D picture;
uniform int level;
uniform bool isColour;
out highp uvec4 block;
vec4 dots[ 16 ];
void read() {
  ivec2 last = textureSize( picture, level ) - 1;
  ivec2 corner = ivec2( gl_FragCoord.xy ) * 4;
  for ( int i = 0; i < 16; i ++ ) {
    vec4 dot4 = texelFetch( picture, min( corner + ivec2( i & 3, i >> 2 ), last ), level );
    if ( isColour )
      dot4.rgb = mix( dot4.rgb * 12.92, 1.055 * pow( dot4.rgb, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, dot4.rgb ) );
    dots[ i ] = dot4 * 255.0;
  }
}`

/**
 * BC7, only ever in its mode 6: two colours for each 4 by 4 dots, and for each
 * dot one of 16 steps between them.
 */
const BC7_SHADER = `${READ_PICTURE_SHADER}
const int STEPS[ 16 ] = int[ 16 ]( 0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64 );
ivec4 ends[ 2 ];
int spare[ 2 ];
int picks[ 16 ];
void put( inout uvec4 bits, int at, uint value ) {
  int word = at >> 5;
  int shift = at & 31;
  bits[ word ] |= value << shift;
  if ( shift > 25 && word < 3 ) bits[ word + 1 ] |= value >> ( 32 - shift );
}
// Seven bits each, and one more that all four parts of a colour share.
void round7( int which, vec4 value, bool isSolid ) {
  float least = 1e9;
  for ( int bit = isSolid ? 1 : 0; bit < 2; bit ++ ) {
    ivec4 seven = clamp( ivec4( round( ( value - float( bit ) ) * 0.5 ) ), 0, 127 );
    vec4 off = vec4( seven * 2 + bit ) - value;
    if ( dot( off, off ) >= least ) continue;
    least = dot( off, off );
    ends[ which ] = seven;
    spare[ which ] = bit;
  }
}
float pick( out int found[ 16 ] ) {
  ivec4 from = ends[ 0 ] * 2 + spare[ 0 ];
  ivec4 to = ends[ 1 ] * 2 + spare[ 1 ];
  vec4 way = vec4( to - from );
  float size = max( dot( way, way ), 1e-4 );
  float off = 0.0;
  for ( int i = 0; i < 16; i ++ ) {
    int near = clamp( int( round( dot( dots[ i ] - vec4( from ), way ) / size * 15.0 ) ), 0, 15 );
    vec4 got = vec4( ( from * ( 64 - STEPS[ near ] ) + to * STEPS[ near ] + 32 ) >> 6 );
    off += dot( got - dots[ i ], got - dots[ i ] );
    found[ i ] = near;
  }
  return off;
}
void main() {
  read();
  vec4 middle = vec4( 0.0 );
  vec4 low = vec4( 255.0 );
  for ( int i = 0; i < 16; i ++ ) {
    middle += dots[ i ] / 16.0;
    low = min( low, dots[ i ] );
  }
  bool isSolid = low.a > 254.5;
  // The way in which the dots differ the most.
  mat4 spread = mat4( 0.0 );
  for ( int i = 0; i < 16; i ++ ) spread += outerProduct( dots[ i ] - middle, dots[ i ] - middle );
  vec4 way = vec4( 0.0 );
  for ( int i = 0; i < 4; i ++ ) if ( dot( spread[ i ], spread[ i ] ) > dot( way, way ) ) way = spread[ i ];
  for ( int turn = 0; turn < 6; turn ++ ) {
    float most = max( max( abs( way.x ), abs( way.y ) ), max( abs( way.z ), abs( way.w ) ) );
    if ( most > 0.0 ) way = spread * ( way / most );
  }
  way = dot( way, way ) > 0.0 ? normalize( way ) : vec4( 0.0 );
  float least = 0.0;
  float most = 0.0;
  for ( int i = 0; i < 16; i ++ ) {
    float along = dot( dots[ i ] - middle, way );
    least = min( least, along );
    most = max( most, along );
  }
  round7( 0, middle + way * least, isSolid );
  round7( 1, middle + way * most, isSolid );
  float off = pick( picks );
  // Moves both colours to where they fit these steps best.
  for ( int turn = 0; turn < 2; turn ++ ) {
    float aa = 0.0;
    float ab = 0.0;
    float bb = 0.0;
    vec4 a = vec4( 0.0 );
    vec4 b = vec4( 0.0 );
    for ( int i = 0; i < 16; i ++ ) {
      float part = float( STEPS[ picks[ i ] ] ) / 64.0;
      aa += ( 1.0 - part ) * ( 1.0 - part );
      ab += ( 1.0 - part ) * part;
      bb += part * part;
      a += dots[ i ] * ( 1.0 - part );
      b += dots[ i ] * part;
    }
    float whole = aa * bb - ab * ab;
    if ( whole < 1e-3 ) break;
    ivec4 oldEnds[ 2 ] = ends;
    int oldSpare[ 2 ] = spare;
    int tried[ 16 ];
    round7( 0, ( a * bb - b * ab ) / whole, isSolid );
    round7( 1, ( b * aa - a * ab ) / whole, isSolid );
    float now = pick( tried );
    if ( now >= off ) {
      ends = oldEnds;
      spare = oldSpare;
      break;
    }
    off = now;
    picks = tried;
  }
  // The first dot has one bit less, so its step has to be in the lower half.
  if ( picks[ 0 ] > 7 ) {
    ivec4 other = ends[ 0 ];
    ends[ 0 ] = ends[ 1 ];
    ends[ 1 ] = other;
    int bit = spare[ 0 ];
    spare[ 0 ] = spare[ 1 ];
    spare[ 1 ] = bit;
    for ( int i = 0; i < 16; i ++ ) picks[ i ] = 15 - picks[ i ];
  }
  block = uvec4( 64u, 0u, 0u, 0u );
  for ( int part = 0; part < 4; part ++ )
    for ( int which = 0; which < 2; which ++ )
      put( block, 7 + part * 14 + which * 7, uint( ends[ which ][ part ] ) );
  put( block, 63, uint( spare[ 0 ] ) );
  put( block, 64, uint( spare[ 1 ] ) );
  put( block, 65, uint( picks[ 0 ] ) );
  for ( int i = 1; i < 16; i ++ ) put( block, 64 + i * 4, uint( picks[ i ] ) );
}`

/** BC5: red and green apart, each with its own two ends and eight steps. */
const BC5_SHADER = `${READ_PICTURE_SHADER}
uvec2 one( int part ) {
  float low = 255.0;
  float high = 0.0;
  for ( int i = 0; i < 16; i ++ ) {
    low = min( low, dots[ i ][ part ] );
    high = max( high, dots[ i ][ part ] );
  }
  uvec2 bits = uvec2( uint( round( high ) ) | uint( round( low ) ) << 8, 0u );
  float size = max( high - low, 1e-4 );
  for ( int i = 0; i < 16; i ++ ) {
    int near = int( round( ( high - dots[ i ][ part ] ) / size * 7.0 ) );
    uint step3 = near == 0 ? 0u : near == 7 ? 1u : uint( near + 1 );
    int at = 16 + i * 3;
    if ( at < 32 ) bits.x |= step3 << at;
    if ( at == 31 ) bits.y |= step3 >> 1;
    if ( at >= 32 ) bits.y |= step3 << ( at - 32 );
  }
  return bits;
}
void main() {
  read();
  block = uvec4( one( 0 ), one( 1 ) );
}`

/** From this many dots on each side, it is worth it. */
const WORTH_FROM_PX = 512
/** From this many on, they take turns, because each needs a lot of memory. */
const TAKES_TURNS_FROM_PX = 2048

type Press = {
  gl: WebGL2RenderingContext
  four: WebGLProgram
  two: WebGLProgram
}

function build(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, CORNERS_SHADER],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error('The graphics card cannot compress pictures')
  return program
}

/** Whether a processor plays the graphics card, which some browsers hide. */
function isSoftware(gl: WebGL2RenderingContext) {
  const names = gl.getExtension('WEBGL_debug_renderer_info')
  const chip = gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  return /swiftshader|llvmpipe|basic render/i.test(chip)
}

/**
 * Null where the graphics card cannot draw compressed pictures, or where there
 * is none, because a processor would need many seconds to compress them.
 */
function setUp(): Press | null {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: true,
    powerPreference: 'high-performance',
  })
  if (!gl || isSoftware(gl)) return null
  if (
    !gl.getExtension('EXT_texture_compression_bptc') ||
    !gl.getExtension('EXT_texture_compression_rgtc')
  )
    return null
  try {
    return { gl, four: build(gl, BC7_SHADER), two: build(gl, BC5_SHADER) }
  } catch {
    return null
  }
}

let press: Press | null | undefined
let last: Promise<unknown> = Promise.resolve()

type Picture = HTMLImageElement | ImageBitmap

/** Waits for the graphics card without holding up the game. */
async function done(gl: WebGL2RenderingContext) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!
  gl.flush()
  while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED)
    await new Promise((resolve) => setTimeout(resolve, 4))
  gl.deleteSync(fence)
}

async function squeeze(picture: Picture, kind: Kind, isFlipped: boolean) {
  press = press === undefined ? setUp() : press
  if (!press || press.gl.isContextLost()) return null
  const { gl, four, two } = press
  const { width, height } = picture
  const levels = Math.floor(Math.log2(Math.max(width, height))) + 1
  const program = kind === 'pair' ? two : four

  const whole = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, whole)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, isFlipped)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  gl.texStorage2D(
    gl.TEXTURE_2D,
    levels,
    kind === 'colour' ? gl.SRGB8_ALPHA8 : gl.RGBA8,
    width,
    height,
  )
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.NEAREST_MIPMAP_NEAREST,
  )

  const sizes = Array.from({ length: levels }, (_, level) => {
    const [w, h] = [width, height].map((side) => Math.max(1, side >> level))
    return { w, h, across: Math.ceil(w / 4), down: Math.ceil(h / 4) }
  })
  const bytes = sizes.reduce((sum, { across, down }) => sum + across * down, 0)
  const pack = gl.createBuffer()
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack)
  gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes * 16, gl.STREAM_READ)
  const blocks = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, blocks)
  gl.renderbufferStorage(
    gl.RENDERBUFFER,
    gl.RGBA32UI,
    sizes[0].across,
    sizes[0].down,
  )
  const frame = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferRenderbuffer(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.RENDERBUFFER,
    blocks,
  )
  gl.useProgram(program)
  gl.uniform1i(
    gl.getUniformLocation(program, 'isColour'),
    Number(kind === 'colour'),
  )
  let start = 0
  const parts = sizes.map(({ w, h, across, down }, level) => {
    gl.uniform1i(gl.getUniformLocation(program, 'level'), level)
    gl.viewport(0, 0, across, down)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.readPixels(
      0,
      0,
      across,
      down,
      gl.RGBA_INTEGER,
      gl.UNSIGNED_INT,
      start * 16,
    )
    const from = start * 16
    start += across * down
    return { width: w, height: h, from, to: start * 16 }
  })
  await done(gl)
  const all = new Uint8Array(bytes * 16)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack)
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, all)
  const isBroken = gl.getError() !== gl.NO_ERROR
  gl.deleteBuffer(pack)
  gl.deleteRenderbuffer(blocks)
  gl.deleteFramebuffer(frame)
  gl.deleteTexture(whole)
  if (isBroken) return null

  const texture = new CompressedTexture(
    parts.map((part) => ({
      width: part.width,
      height: part.height,
      data: all.subarray(part.from, part.to),
    })),
    width,
    height,
    kind === 'pair' ? RED_GREEN_RGTC2_Format : RGBA_BPTC_Format,
  )
  texture.needsUpdate = true
  return texture
}

/**
 * The same picture compressed, or null if it is too small or the graphics card
 * cannot do it.
 */
export function compress(
  picture: Picture,
  kind: Kind,
  isFlipped: boolean,
): Promise<Texture | null> {
  const { width, height } = picture
  if (Math.max(width, height) < WORTH_FROM_PX || width % 4 || height % 4)
    return Promise.resolve(null)
  const start = () => squeeze(picture, kind, isFlipped).catch(() => null)
  if (Math.max(width, height) < TAKES_TURNS_FROM_PX) return start()
  const mine = last.then(start)
  last = mine
  return mine
}
