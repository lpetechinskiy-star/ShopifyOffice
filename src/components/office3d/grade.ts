import { Uniform } from "three";
import { Effect } from "postprocessing";
import { wrapEffect } from "@react-three/postprocessing";

/**
 * Final colour grade, after tone mapping: a gentle S-curve for contrast and
 * a touch of warmth in the mid-tones only (shadows and highlights keep their
 * colour). Done in a gamma-like space so "mid-tones" are perceptual ones.
 */
const fragment = /* glsl */ `
uniform float contrast;
uniform float warmth;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = pow(max(inputColor.rgb, 0.0), vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), contrast);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float mid = 4.0 * l * (1.0 - l);
  c += vec3(1.0, 0.42, -0.4) * warmth * mid;
  outputColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), inputColor.a);
}
`;

export class GradeEffect extends Effect {
  constructor({ contrast = 0.12, warmth = 0.02 } = {}) {
    super("GradeEffect", fragment, {
      uniforms: new Map<string, Uniform>([
        ["contrast", new Uniform(contrast)],
        ["warmth", new Uniform(warmth)],
      ]),
    });
  }
}

export const Grade = wrapEffect(GradeEffect);
