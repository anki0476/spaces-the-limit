import * as T from 'three'

// Linear HDR buffers. Keep a depth texture for contact shading and lens falloff.
export function lens(renderer,camera,samples=4) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) {
    renderer.toneMapping=T.NeutralToneMapping
    return scene=>renderer.render(scene,camera)
  }
  const hdr=new T.WebGLRenderTarget(1,1,{
    samples,type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const shader=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{
      space:{value:0},beauty:{value:hdr.texture},zBuffer:{value:hdr.depthTexture},focus:{value:20},
      size:{value:new T.Vector2()},nearFar:{value:new T.Vector2(camera.near,camera.far)},
      fov:{value:1},nearFalloff:{value:1},contact:{value:16}
    },
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D beauty;
      uniform float space;
      uniform int contact;
      uniform highp sampler2D zBuffer;
      uniform float focus, fov, nearFalloff;
      uniform vec2 size,nearFar;
      float depth(vec2 at) {
        float z=textureLod(zBuffer,at,0.).r;
        return nearFar.x*nearFar.y/mix(nearFar.y,nearFar.x,z);
      }
      vec3 pos(vec2 at) {
        float d=depth(at);
        return vec3((at-.5)*size/size.y*fov,-1.)*d;
      }
      float contactShade(vec2 uv,vec3 p) {
        vec3 dx=dFdx(p),dy=dFdy(p);
        float spacing=-p.z*fov/size.y;
        vec3 n=normalize(cross(dx,dy));
        if(abs(dx.z)+abs(dy.z)>spacing*4.)return 0.;
        vec2 rot=vec2(.84,.54);
        float amount=0.;
        for(int i=0;i<16;i++) {
          if(i>=contact)break;
          float s=(float(i)+.6)/float(contact);
          vec2 offset=rot*(.018+s*s*.91)*size.y/(-p.z*fov)/size;
          vec3 delta=pos(uv+offset)-p;
          float dist=length(delta)+.002;
          amount+=max(dot(n,delta)/dist-.095,0.)*(1.-smoothstep(.08,.96,dist));
          rot=mat2(-.737,.675,-.675,-.737)*rot;
        }
        return clamp(amount*.218*(16./float(contact)),0.,.53);
      }
      void main() {
        vec3 p=pos(vUv);
        float z=-p.z;
        float farBlur=smoothstep(focus+max(4.,focus*.111),focus+max(18.,focus*.375),z);
        float nearBlur=nearFalloff*(1.-smoothstep(.32,.66,z/focus));
        float tilt=smoothstep(.307,.536,abs(vUv.y-.503));
        float level=clamp(tilt*.91+1.42*farBlur+1.64*nearBlur+log2(max(1.,size.y/1000.))*(.28+.54*farBlur),.0,1.94);
        vec3 c=textureLod(beauty,vUv,level*(1.-.91*space)).rgb;
        float shade=contact>0?contactShade(vUv,p)*(1.-farBlur*.94):0.;
        c*=1.-shade*vec3(.98,1.15,.92);
        vec3 haze=max(textureLod(beauty,vUv,3.4).rgb-.52,0.)*.194+
                  max(textureLod(beauty,vUv,4.6).rgb-.435,0.)*.208+
                  max(textureLod(beauty,vUv,5.7).rgb-.34,0.)*.203;
        c+=haze*.641;
        // Low-frequency bounce from sand and water, fading to the edges.
        c+=textureLod(beauty,vUv,4.72).rgb*.054;
        c=mix(c,textureLod(beauty,vUv,1.59).rgb,.064);
        vec2 q=vUv-.5;
        c*=1.054-.42*dot(q,q);
        // Soft highlight shoulder with a little indigo in the shadow toe.
        c=max(c*vec3(.981,.967,.981),0.);
        c=mix(c,.63+.37*(1.-exp(-max(c-.63,0.)/.37)),step(.63,c));
        // Preserve black behind the distant star field while keeping the
        // indigo shadow lift on the spacecraft and nearby terrain.
        float lift=1.-space*(.32+.58*smoothstep(1500.,2300.,z));
        c=pow(c,vec3(1.042,1.044,1.018)) + vec3(.011,.008,.019)*(1.-c)*lift;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `
  })
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),shader)
  pass.frustumCulled=false
  function render(scene,focus,nearFalloff=1,space=false){
    const u=shader.uniforms
    renderer.getDrawingBufferSize(u.size.value)
    hdr.setSize(u.size.value.x,u.size.value.y)
    u.nearFar.value.set(camera.near,camera.far)
    u.space.value=Number(space)
    u.focus.value=focus
    u.nearFalloff.value=nearFalloff
    u.fov.value=2*Math.tan(camera.fov*Math.PI/360)
    renderer.setRenderTarget(hdr)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(pass,camera)
  }
  // Queue shader links for this exact colour space without drawing a frame.
  // Avoid polling disposed materials when a pilot switches rockets.
  if(renderer.extensions.has('KHR_parallel_shader_compile')){
    render.prepare=scene=>{
      const previous=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(hdr)
        renderer.compile(scene,camera)
      }finally{renderer.setRenderTarget(previous)}
    }
  }
  render.contact=count=>{shader.uniforms.contact.value=count}
  return render
}
