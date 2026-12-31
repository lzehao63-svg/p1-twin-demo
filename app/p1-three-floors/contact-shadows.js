// Work in orthographic eye space so the contact radius is measured in metres at every zoom.
// Reconstruct the surface normal from the nearer depth derivatives at silhouettes.
const fragmentShader = `
  uniform sampler2D colorTexture;
  uniform sampler2D depthTexture;
  uniform float metresPerPixel;
  in vec2 v_textureCoordinates;

  vec3 positionAt(vec2 offset, out bool valid) {
    vec2 uv = v_textureCoordinates + offset / czm_viewport.zw;
    float depth = texture(depthTexture, uv).r;
    valid = depth < 1. && all(greaterThanEqual(uv,vec2(0.))) && all(lessThanEqual(uv,vec2(1.)));
    return vec3(offset*metresPerPixel,-mix(czm_currentFrustum.x,czm_currentFrustum.y,depth));
  }

  float occlusion(vec2 pixelOffset, vec3 center, vec3 normal, float radius) {
    bool valid;
    vec3 delta = positionAt(pixelOffset,valid) - center;
    float separation = length(delta);
    if (!valid || separation >= radius) return 0.;
    float angle = dot(normal,delta)/max(.0001,separation);
    return smoothstep(.14,.68,angle)*(1.-smoothstep(.16,radius,separation));
  }

  void main() {
    vec4 color = texture(colorTexture,v_textureCoordinates);
    bool valid;
    vec3 center = positionAt(vec2(0.),valid);
    if (!valid) {
      out_FragColor = color;
      return;
    }

    vec3 left = center - positionAt(vec2(-1.,0.),valid);
    vec3 right = positionAt(vec2(1.,0.),valid) - center;
    vec3 down = center - positionAt(vec2(0.,-1.),valid);
    vec3 up = positionAt(vec2(0.,1.),valid) - center;
    vec3 dx = length(left) < length(right) ? left : right;
    vec3 dy = length(down) < length(up) ? down : up;
    vec3 normal = normalize(cross(dx,dy));
    float radius = max(1.30,2.9*metresPerPixel);
    float reach = clamp(radius/metresPerPixel,2.9,44.);
    float sum = 0.;
    for (int i = 0; i < 8; ++i) {
      float angle = float(i)*.78539816 + .19;
      vec2 direction = vec2(cos(angle),sin(angle));
      sum += occlusion(direction*max(1.35,reach*.28),center,normal,radius);
      sum += .65*occlusion(direction*reach*.64,center,normal,radius);
    }
    float contact = min(.28,sum*.076);
    out_FragColor = vec4(color.rgb*(1.-contact*vec3(1.04,1.,.93)),color.a);
  }
`;

export function contactShadows(Cesium, metresPerPixel) {
  return new Cesium.PostProcessStage({
    name: 'p1-floor-contact-shadows',
    fragmentShader,
    uniforms: { metresPerPixel },
  });
}

// Darken the higher side of a depth step, leaving open areas of floor free of outlines.
export function planEdges(Cesium) {
  const fragmentShader = `
    uniform sampler2D colorTexture;
    uniform sampler2D depthTexture;
    in vec2 v_textureCoordinates;
    float separation(float center, vec2 offset) {
      float neighbor = texture(depthTexture,v_textureCoordinates+offset/czm_viewport.zw).r;
      if (neighbor >= 1.) return .85;
      return (neighbor-center)*(czm_currentFrustum.y-czm_currentFrustum.x);
    }
    void main() {
      vec4 color = texture(colorTexture,v_textureCoordinates);
      float center = texture(depthTexture,v_textureCoordinates).r;
      float edge = 0.;
      if (center < 1.) {
        edge = max(max(separation(center,vec2(1.7,0.)), separation(center,vec2(-1.7,0.))),
                   max(separation(center,vec2(0.,1.7)), separation(center,vec2(0.,-1.7))));
      }
      out_FragColor = vec4(color.rgb*(1.-.27*smoothstep(.14,.82,edge)),color.a);
    }
  `;
  return new Cesium.PostProcessStage({ name: 'p1-plan-depth-edges', fragmentShader });
}
