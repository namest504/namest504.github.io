// Texture coordinates start at the top left of each print.
const POSTER_VERT = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const POSTER_FRAG = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D painting;
uniform int scene;
uniform float time;
uniform float strength;

// Each shoreline is different. Keep the chairs, hulls and headlands still.
float water(vec2 p) {
  float x = p.x, y = p.y;
  if (scene == 0) {
    float top = x < .55 ? .46 : x > .71 ? .48 : .36;
    float shore = x < .55 ? .565 : .66 + .1 * x;
    float pole = smoothstep(.012, .02, abs(x - (.242 + .094 * y)));
    return smoothstep(top, top+.035, y) * (1. - smoothstep(shore-.05, shore, y)) * pole;
  }
  if (scene == 1) {
    vec2 q = p - vec2(.48,.54);
    q.y -= .34 * q.x;
    float boat = smoothstep(.98, 1.14, length(q / vec2(.285,.175)));
    float edge = smoothstep(.13, .27, x) * smoothstep(.36,.43,y);
    float rope = smoothstep(.008,.018,abs(x - (.39 + .48*y)));
    return edge * boat * rope;
  }
  if (scene == 2) {
    float coast = .44 - (y - .5) * 1.18;
    return smoothstep(.48,.51,y) * (1. - smoothstep(coast-.08,coast,x));
  }
  return smoothstep(.53,.58,y) * smoothstep(.13,.23,x);
}

void main() {
  float a = sin(uv.y * 157. + 5. * sin(uv.x * 8. + time * .56) - time * 1.18);
  float b = sin(uv.y * 264. + uv.x * 32. + time * 1.62);
  vec2 offset = vec2(.0032 * a, .0024 * b + .0018 * a);
  color = texture(painting, uv + offset * water(uv) * strength);
}`;
