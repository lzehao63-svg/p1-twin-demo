import { cross, dot, toLocal, toWorld } from '../v03/build/geometry.js';
import { contactShadows, planEdges } from './contact-shadows.js';

let C;
const MiB = 2 ** 20;
export const lightDirection = [-.48, -.43, .765];
const v3 = xyz => new C.Cartesian3(...xyz);
const v4 = xyzw => new C.Cartesian4(...xyzw);
const xyz = vector => [vector.x, vector.y, vector.z];

export function axes(heading, pitch) {
  const h = heading * Math.PI / 180;
  const p = pitch * Math.PI / 180;
  const right = [Math.cos(h), -Math.sin(h), 0];
  const direction = [Math.sin(h) * Math.cos(p), Math.cos(h) * Math.cos(p), Math.sin(p)];
  return { right, up: cross(right, direction), direction };
}

const shaderText = `
  float p1Shadow(vec2 uv, float elevation, float bias, vec2 tap) {
    vec2 rg = texture(u_shadow, uv + u_texel * tap).rg;
    float encoded = u_packedDepth ? dot(rg,vec2(65280.,255.))/65535. : pow(rg.r,u_gamma);
    return smoothstep(bias, bias + .34, u_depthRange.x + u_depthRange.y * encoded - elevation);
  }

  void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial m) {
    vec3 eye = fsInput.attributes.positionEC;
    vec3 local = u_camera + vec3(dot(eye,u_east),dot(eye,u_north),dot(eye,u_up));
    vec3 normal = normalize(fsInput.attributes.normalEC);
    vec3 face = normalize(cross(dFdx(eye), dFdy(eye)));
    face *= dot(face,normal) < 0. ? -1. : 1.;
    float edge = min(min(min(abs(local.x-u_sides.x),abs(local.x-53.99)),abs(local.x-u_sides.y)),
                     min(abs(local.y-u_sides.z),abs(local.y-u_sides.w)));
    float cap = edge < u_cut.z ? u_cut.y : u_cut.x;
    if(local.z > cap) discard;
    if (u_bake) {
      float code = floor(clamp((local.z-u_depthRange.x)/u_depthRange.y,0.,1.)*65535.+.5);
      m.diffuse = czm_srgbToLinear(vec3(floor(code/256.), mod(code,256.), 0.)/255.);
      return;
    }

    vec3 original = m.diffuse;
    float value = dot(original,vec3(.2126,.7152,.0722));
    float chroma = max(original.r,max(original.g,original.b))-min(original.r,min(original.g,original.b));
    float vertical = 1.-smoothstep(.12,.26,abs(dot(face,u_up)));
    float axis = max(abs(dot(face,u_east)),abs(dot(face,u_north)));
    float neutral = 1.-smoothstep(.055,.22,chroma);
    float floorMask = (1.-smoothstep(u_floorPlane+.02,u_floorPlane+.21,local.z))*smoothstep(.83,.99,abs(dot(face,u_up)));
    float wallMask = neutral*vertical*smoothstep(.94,.998,axis)*smoothstep(.29,.66,value)*(1.-floorMask);
    normal = normalize(mix(normal,face,wallMask*.92));

    // Retain the equipment's painted parts, labels and texture variation while remapping neutral metal.
    vec3 steel = mix(vec3(.024,.049,.079),vec3(.48,.56,.63),smoothstep(.035,.79,value));
    vec3 equipment = mix(original,steel,neutral*.42);
    equipment = mix(equipment,vec3(value*.98,value,value*1.02),.19*(1.-neutral));
    vec3 wall = mix(vec3(.86,.88,.89),original,.12);
    vec3 floor = mix(vec3(.36,.43,.49),original,.18);
    vec3 albedo = mix(mix(equipment,wall,wallMask),floor,floorMask);

    float lightDot = dot(normal,u_key);
    float visibility = 1.;
    if(u_hasShadow) {
      vec4 point = vec4(local,1.);
      vec2 uv = vec2(dot(u_lightU,point),dot(u_lightV,point));
      // A larger receiver bias on near-vertical faces suppresses shadow-map self-shadowing.
      float bias = mix(.40,.15,smoothstep(.12,.86,lightDot));
      float shade = p1Shadow(uv,local.z,bias,vec2(0.))*2.;
      shade += p1Shadow(uv,local.z,bias,vec2(1.55,.35));
      shade += p1Shadow(uv,local.z,bias,vec2(-1.55,-.35));
      shade += p1Shadow(uv,local.z,bias,vec2(-.35,1.55));
      shade += p1Shadow(uv,local.z,bias,vec2(.35,-1.55));
      shade += .6*p1Shadow(uv,local.z,bias,vec2(2.7,-1.9));
      shade += .6*p1Shadow(uv,local.z,bias,vec2(-2.7,1.9));
      shade += .6*p1Shadow(uv,local.z,bias,vec2(1.9,2.7));
      shade += .6*p1Shadow(uv,local.z,bias,vec2(-1.9,-2.7));
      visibility -= .72*shade/8.4;
    }
    float up = max(0.,dot(normal,u_up));
    float key = visibility*max(lightDot,0.);
    float fill = max(0.,dot(normal,u_fill));
    vec3 light = mix(vec3(.36,.398,.445),vec3(.46,.495,.525),up)
               + vec3(.71,.65,.56)*key + vec3(.14,.19,.26)*fill;

    // Broad softbox reflection plus a narrower highlight on curved steel and pipes.
    vec3 view = vec3(0.,0.,1.);
    float vDot = clamp(dot(normal,view),0.,1.);
    float mainHalf = max(0.,dot(normal,normalize(u_key+view)));
    float fillHalf = max(0.,dot(normal,normalize(u_fill+view)));
    float gloss = pow(mainHalf,9.)*.14 + pow(mainHalf,44.)*.14;
    float reflection = pow(fillHalf,14.)*.22 + pow(1.-vDot,4.)*.16*up;
    float metal = (1.-wallMask)*(1.-floorMask)*mix(.30,.94,neutral)*smoothstep(.018,.12,value);
    vec3 specular = metal*(gloss*visibility*vec3(1.,.95,.87)+reflection*vec3(.76,.88,1.));

    // A slim highlight marks the existing cut line without extruding or filling open meshes.
    float cutLight = (1.-smoothstep(.025,.105,cap-local.z))*wallMask;
    vec3 lit = albedo*light + specular + .15*cutLight*vec3(1.,.98,.93);
    if (u_plan) {
      vec3 planBase = mix(albedo,mix(vec3(.66,.72,.76),original,.10),floorMask);
      lit = planBase*mix(vec3(.69,.73,.78),vec3(.93,.96,.99),up)*(1.-.40*(1.-visibility))
            + specular*.17 + cutLight*.15;
    }
    m.diffuse = clamp(lit,0.,1.);
  }
`;

function material(floor, depth, capture) {
  const { bounds, cuts } = floor;
  const u = (type, value) => ({ type: C.UniformType[type], value });
  return new C.CustomShader({
    lightingModel: C.LightingModel.UNLIT,
    uniforms: {
      u_camera: u('VEC3', v3([0, 0, 0])), u_east: u('VEC3', v3([1, 0, 0])),
      u_north: u('VEC3', v3([0, 1, 0])), u_up: u('VEC3', v3([0, 0, 1])),
      u_key: u('VEC3', v3([0, 0, 1])), u_fill: u('VEC3', v3([0, 0, 1])),
      u_sides: u('VEC4', v4([bounds[0][0], bounds[1][0], ...floor.wallN])),
      u_cut: u('VEC3', v3([cuts.top, cuts.exteriorHeight, cuts.exteriorWidth])),
      u_floorPlane: u('FLOAT', floor.floorPlane),
      u_depthRange: u('VEC2', new C.Cartesian2(...depth)),
      u_bake: u('BOOL', capture === 'light'), u_plan: u('BOOL', capture === 'plan'),
      u_packedDepth: u('BOOL', false),
      u_hasShadow: u('BOOL', false), u_gamma: u('FLOAT', 1),
      u_lightU: u('VEC4', v4([0, 0, 0, 0])), u_lightV: u('VEC4', v4([0, 0, 0, 0])),
      u_texel: u('VEC2', new C.Cartesian2(1, 1)),
      u_shadow: u('SAMPLER_2D', new C.TextureUniform({ typedArray: new Uint8Array([0,0,0,255]), width: 1, height: 1 })),
    },
    fragmentShaderText: shaderText,
  });
}

async function fetchJson(file, signal) {
  const response = await fetch(file, { signal });
  if (!response.ok) throw new Error(`读取模型配置失败（HTTP ${response.status}）`);
  return response.json();
}

function setLightAtlas(shader, atlas, image) {
  const { width, height, coefficients, gamma, reverseTextureY } = atlas;
  shader.setUniform('u_lightU', v4(coefficients[0].map(value => value / width)));
  shader.setUniform('u_lightV', v4(coefficients[1].map((value, i) => reverseTextureY ? (i === 3 ? 1 : 0) - value / height : value / height)));
  shader.setUniform('u_texel', new C.Cartesian2(1 / width, 1 / height));
  shader.setUniform('u_gamma', gamma);
  shader.setUniform('u_packedDepth', atlas.packedDepth === true);
  shader.setUniform('u_shadow', new C.TextureUniform({
    url: image, repeat: false,
    minificationFilter: C.TextureMinificationFilter.NEAREST, magnificationFilter: C.TextureMagnificationFilter.NEAREST,
  }));
  shader.setUniform('u_hasShadow', true);
}

export async function loadSection(container, credits, floor, initial, { onProgress = () => {}, onError = () => {}, signal, capture, overview = false, onQuality = () => {} } = {}) {
  C = window.Cesium;
  if (!C) throw new Error('本地三维引擎加载失败');
  const [audit, atlas] = await Promise.all([
    fetchJson(floor.frame, signal),
    capture === 'light' ? null : fetchJson(floor.light, signal),
  ]);
  signal?.throwIfAborted();
  const frame = audit.localToECEF;
  const depth = atlas?.depthRange ?? (capture === 'light' ? [floor.bounds[0][2] - 1, 12] : [7, 12]);
  C.CreditDisplay.cesiumCredit = new C.Credit('CesiumJS', true);
  const widget = new C.CesiumWidget(container, {
    globe: false, baseLayer: false, skyBox: false, skyAtmosphere: false, scene3DOnly: true, shadows: false,
    orderIndependentTranslucency: false, showRenderLoopErrors: false, creditContainer: credits,
    useBrowserRecommendedResolution: true, requestRenderMode: true, maximumRenderTimeChange: Infinity,
    contextOptions: { webgl: { alpha: false, antialias: false, preserveDrawingBuffer: Boolean(capture), powerPreference: 'high-performance' } },
  });
  const { scene } = widget;
  const { camera } = scene;
  scene.backgroundColor = capture === 'light' ? C.Color.BLACK : C.Color.fromCssColorString('#e4ebef');
  scene.fog.enabled = false;
  scene.highDynamicRange = false;
  scene.screenSpaceCameraController.enableInputs = false;
  // A single linear orthographic depth range supports stable metric contact shadows.
  scene.logarithmicDepthBuffer = false;
  scene.farToNearRatio = 10000;
  scene.msaaSamples = capture === 'light' ? 1 : 4;
  scene.postProcessStages.fxaa.enabled = capture !== 'light' && scene.msaaSamples < 2;
  if (scene.sun) scene.sun.show = false;
  if (scene.moon) scene.moon.show = false;
  widget.clock.shouldAnimate = false;
  let metresPerPixel = 1;
  if (!capture) scene.postProcessStages.add(contactShadows(C, () => metresPerPixel));
  if (capture === 'plan') scene.postProcessStages.add(planEdges(C));
  const shader = material(floor, depth, capture);
  let activeSet, highSet, inFlight, timer, wantsDetail = false, lastState, displayed = '', nLoaded=0;
  const quality = overview && document.getElementById('quality');
  const label = value => { if (value !== displayed) { displayed = value; onQuality(value); } };
  const updateQuality = () => { if(lastState) setCamera(lastState); };
  quality?.addEventListener?.('change', updateQuality);
  function stayLight() {
    if (signal.aborted || widget.isDestroyed())return;
    wantsDetail=false;
    activeSet.show=true;
    if(highSet){highSet.show=false;highSet.preloadWhenHidden=false;}
    quality.value='lite';label('fallback');scene.requestRender();
  }
  async function refine() {
    if (signal.aborted || widget.isDestroyed())return;
    wantsDetail=true; label('loading');
    try {
      if(!inFlight) inFlight=C.Cesium3DTileset.fromUrl(floor.modelEntry.replace('floor.json','detail.json'),{
        customShader:shader,maximumScreenSpaceError:8,dynamicScreenSpaceError:false,foveatedScreenSpaceError:false,
        cullRequestsWhileMoving:true,shadows:C.ShadowMode.DISABLED,show:false,preloadWhenHidden:false,
        cacheBytes:136 * MiB,maximumCacheOverflowBytes:480 * MiB,
      }).then(set=>{
        if(signal.aborted || widget.isDestroyed()){set.destroy();return;}
        highSet=set;
        set.tileLoad.addEventListener(()=>nLoaded++);
        set.tileFailed.addEventListener(stayLight);
        scene.primitives.add(set);
        scene.postRender.addEventListener(()=>{
          if(!wantsDetail || signal.aborted || !nLoaded)return;
          if(set.tilesLoaded){
            if(!set.show){
              activeSet.show=false;set.show=true;set.preloadWhenHidden=false;scene.requestRender();
            }else label('detail');
          }else if(set.show){
            set.show=false;activeSet.show=true;set.preloadWhenHidden=true;label('loading');scene.requestRender();
          }
        });
      });
      await inFlight;
      if(signal.aborted || !wantsDetail || !highSet)return;
      highSet.preloadWhenHidden=true;scene.requestRender();
    } catch(e){inFlight=null;stayLight();}
  }
  const dispose = () => {
    clearTimeout(timer);
    quality?.removeEventListener?.('change', updateQuality);

    signal?.removeEventListener('abort', dispose);
    if (!widget.isDestroyed()) widget.destroy();
    if (!shader.isDestroyed()) shader.destroy();
  };
  signal?.addEventListener('abort', dispose, { once: true });
  let failure;
  const fail = error => { failure = error; onError(error); };
  scene.renderError.addEventListener((_scene, error) => fail(error));
  const directionWorld = value => v3([0,1,2].map(i => frame[i]*value[0]+frame[4+i]*value[1]+frame[8+i]*value[2]));
  const directionLocal = value => [0,4,8].map(i => frame[i]*value.x+frame[i+1]*value.y+frame[i+2]*value.z);

  function setCamera(state) {
    lastState=state;
    if (overview && activeSet) {
      const high = quality.value === 'original' || (quality.value === 'auto' && state.span <= 156);
      clearTimeout(timer);
      if (high && !wantsDetail) {
        label('pending');
        timer=setTimeout(refine,220);
      } else if (!high) {
        wantsDetail=false;
        activeSet.show=true;
        if(highSet){ highSet.show=false;highSet.preloadWhenHidden=false; }
        label('preview');
      }
    }
    // Resolve fine rails and pipework above CSS-pixel resolution without an unbounded DPR multiplier.
    const longSide = Math.max(container.clientWidth, container.clientHeight, 1);
    widget.resolutionScale = capture ? 1 : Math.min(1.4, Math.max(1, 2160 / longSide));
    widget.resize();
    const { direction, up } = axes(state.heading, state.pitch);
    const distance = Math.max(330, state.span * 1.6);
    const eye = state.target.map((coordinate, i) => coordinate - direction[i] * distance);
    const aspect = Math.max(1, scene.canvas.width) / Math.max(1, scene.canvas.height);
    metresPerPixel = state.span / Math.max(1, scene.canvas.width);
    if (!(camera.frustum instanceof C.OrthographicFrustum)) camera.frustum = new C.OrthographicFrustum();
    camera.frustum.width = state.span;
    camera.frustum.aspectRatio = aspect;
    camera.frustum.near = .5;
    camera.frustum.far = distance + 680;
    camera.setView({ destination: v3(toWorld(frame, eye)), orientation: { direction: directionWorld(direction), up: directionWorld(up) } });
    camera.frustum.width = state.span;
    const r = directionLocal(camera.rightWC), u = directionLocal(camera.upWC), d = directionLocal(camera.directionWC);
    const toEye = value => v3([dot(value, r), dot(value, u), -dot(value, d)]);
    shader.setUniform('u_camera', v3(toLocal(frame, xyz(camera.positionWC))));
    shader.setUniform('u_east', toEye([1, 0, 0]));
    shader.setUniform('u_north', toEye([0, 1, 0]));
    shader.setUniform('u_up', toEye([0, 0, 1]));
    shader.setUniform('u_key', toEye(lightDirection));
    shader.setUniform('u_fill', toEye([.64, -.19, .744]));
    scene.requestRender();
  }

  try {
    if (atlas) setLightAtlas(shader, atlas, floor.lightImage);
    setCamera(initial);
    const tileset = await C.Cesium3DTileset.fromUrl(overview ? floor.modelEntry.replace('floor.json','lite.json') : floor.modelEntry, {
      customShader: shader, maximumScreenSpaceError: overview ? 256 : 8, dynamicScreenSpaceError: false,
      foveatedScreenSpaceError: false, cullRequestsWhileMoving: false, shadows: C.ShadowMode.DISABLED,
      cacheBytes: 384 * MiB, maximumCacheOverflowBytes: 768 * MiB,
    });
    if (signal?.aborted) {
      tileset.destroy();
      signal.throwIfAborted();
    }
    const seen = new WeakSet();
    const loaded = new Set();
    tileset.tileLoad.addEventListener(tile => { loaded.add(tile); onProgress(loaded.size); });
    tileset.tileFailed.addEventListener(() => fail(new Error('楼层切片加载失败')));
    tileset.tileVisible.addEventListener(({ content }) => {
      if (seen.has(content)) return;
      for (let i = 0; i < content.featuresLength; i++) {
        const feature = content.getFeature(i);
        feature.show = feature.getProperty('name') === floor.floorId;
      }
      seen.add(content);
    });
    if(overview){
      activeSet = tileset;
      label('preview');
    }
    scene.primitives.add(tileset);
    const start = performance.now();
    while (!loaded.size || !tileset.tilesLoaded) {
      signal?.throwIfAborted();
      if (failure) throw failure;
      if (performance.now() - start > 120000) throw new Error('楼层模型加载超时');
      scene.requestRender();
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    signal?.throwIfAborted();
    const render = () => scene.requestRender();
    const pickSurface = ([x, y]) => {
      if (!scene.pickPositionSupported) return undefined;
      widget.render();
      const position = scene.pickPosition(new C.Cartesian2(x, y));
      return position && toLocal(frame, xyz(position));
    };
    const projectPoint = local => {
      const position = C.SceneTransforms.worldToWindowCoordinates(scene, v3(toWorld(frame, local)));
      return position && [position.x, position.y];
    };
    return { setCamera, dispose, canvas: scene.canvas, depth, render, pickSurface, projectPoint,
      surfacePickingSupported: scene.pickPositionSupported };
  } catch (error) {
    dispose();
    throw error;
  }
}
