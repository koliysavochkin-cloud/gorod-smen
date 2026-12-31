// A compact fillet for solid props. The same 24 corners as a hard cube, with
// flat centres and interpolated normals over the connecting bevel strips.
const bevelCache=new Map()
function softBox(plain,w,h,d){
    const small=Math.min(w,h,d),big=Math.max(w,h,d)
    if(!(small>.044)||big>32||big>small*42)return plain
    const radius=Math.min(.092,.128*small)
    const dimensions=[w,h,d],steps=dimensions.map(size=>Math.max(1,Math.round(96*radius/size)))
    const key=steps.join('-')
    if(bevelCache.has(key))return bevelCache.get(key)
    const vertices=[],normals=[],uv=[],triangles=[]
    const sign=(i,j)=>(i&(1<<j))?1:-1
    for(let i=0;i<8;i++){
        for(let axis=0;axis<3;axis++){
            for(let j=0;j<3;j++){
                vertices.push(sign(i,j)*(.5-(j===axis?0:steps[j]/96)))
                normals.push(j===axis?sign(i,j):0)
            }
            uv.push((sign(i,(axis+1)%3)+1)/2,(sign(i,(axis+2)%3)+1)/2)
        }
    }
    function tri(i,j,k){
        const p=n=>new T.Vector3().fromArray(vertices,3*n)
        const a=p(i),n=p(j).sub(a).cross(p(k).sub(a))
        if(n.dot(a)<0)triangles.push(i,k,j)
        else triangles.push(i,j,k)
    }
    function quad(a,b,c,d){tri(a,b,c);tri(a,c,d)}
    for(let j=0;j<3;j++){
        const a=(j+1)%3,b=(j+2)%3
        for(let side of [0,1<<j]){
            const u=side*3+j,v=(1<<a)*3,t=(1<<b)*3
            quad(u,u+v,u+v+t,u+t)
        }
        for(let i=0;i<8;i++)if(!(i&(1<<j))){
            const u=i*3,v=(i|(1<<j))*3
            quad(u+a,v+a,v+b,u+b)
        }
    }
    for(let i=0;i<24;i+=3)tri(i,i+1,i+2)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(triangles)
    bevelCache.set(key,geometry)
    return geometry
}

'use strict'
const T=THREE,$=s=>document.getElementById(s),pi=Math.PI,tau=2*pi,{sin,cos,hypot,abs,min,max,round}=Math
const clip=(v,a,b)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),v3=(...a)=>new T.Vector3(...a),pick=(arr,i)=>arr[((i%arr.length)+arr.length)%arr.length]
let seed=17
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function group(p,x=0,y=0,z=0,r=0){let a=new T.Group();a.position.set(x,y,z);a.rotation.y=r;p.add(a);return a}
const renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=T.PCFSoftShadowMap
const eye=new T.PerspectiveCamera(65,1,.045,1160)
function resize(){
    if(typeof jobMode!=="undefined"&&jobMode)return
    eye.aspect=innerWidth/innerHeight
    eye.updateProjectionMatrix()
    renderer.setPixelRatio(min(devicePixelRatio,1.75,(matchMedia("(pointer:fine)").matches?2880:1840)/max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight,false)
}
resize();window.addEventListener('resize',resize)
const allScenes=[]
function scene(kind){
    let s=new T.Scene()
    allScenes.push(s)
    s.background=new T.Color(kind?0xf9cfa2:0xffcfa1)
    if(!kind)s.fog=new T.FogExp2(0xffe6ce,.0039)
    const sun=new T.DirectionalLight(kind?0xffe6c6:0xffd49d,kind?1.38:2.08)
    sun.position.set(kind?4:87,kind?7:79,kind?3:-47)
    sun.castShadow=true
    const m=kind?10:133
    Object.assign(sun.shadow.camera,{left:-m,right:m,top:m,bottom:-m,near:.1,far:kind?34:340})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.setScalar(kind?1024:2048)
    sun.shadow.bias=-.00023;sun.shadow.normalBias=kind?.018:.074;sun.shadow.radius=2
    s.add(sun,sun.target,new T.HemisphereLight(kind?0xfff2e4:0xfff6ff,kind?0xc2a5a4:0xb8a5bd,kind?1.84:1.55))
    s.userData.sun=sun
    return s
}
const shapes={},materials=new Map(),paint=new T.MeshLambertMaterial({vertexColors:true}),lightPaint=new T.MeshBasicMaterial({vertexColors:true})
function mat(color,bright=false){
    if(typeof color==='object')return color
    const key=color+(bright?0x1000000:0)
    if(!materials.has(key))materials.set(key,bright?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}))
    return materials.get(key)
}
function shape(p,geo,c,x,y,z,dx,dy,dz,r=0,rx=0,rz=0){
    let a=new T.Mesh(geo,mat(c))
    a.position.set(x,y,z);a.scale.set(dx,dy,dz);a.rotation.set(rx,r,rz,'YXZ')
    if(!a.material.isMeshBasicMaterial)a.castShadow=a.receiveShadow=true
    p.add(a);return a
}
const cube=new T.BoxGeometry(),icos=[new T.IcosahedronGeometry(1,0),new T.IcosahedronGeometry(1,1),new T.IcosahedronGeometry(1,2)],panel=new T.PlaneGeometry()
function box(p,c,...args){return shape(p,softBox(cube,args[3],args[4],args[5]),c,...args)}
function ball(p,c,x,y,z,a,b=a,d=a,n=1){return shape(p,icos[n],c,x,y,z,a,b,d)}
function tube(p,c,x,y,z,a,h,b=a,n=12,rx=0,rz=0){
    const key=n+'/'+(a/b).toFixed(3)
    const geo=shapes[key]??=new T.CylinderGeometry(a/b,1,1,n)
    return shape(p,geo,c,x,y,z,b,h,b,0,rx,rz)
}
function rod(p,c,from,to,w,b=w,n=8){
    const a=v3(...from),d=v3(...to).sub(a)
    a.addScaledVector(d,.5)
    let o=tube(p,c,a.x,a.y,a.z,b,d.length(),w,n)
    o.quaternion.setFromUnitVectors(v3(0,1,0),d.normalize());return o
}
function canvasMat(w,h,draw,lit=true,alpha=false){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h)
    let map=new T.CanvasTexture(cv)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return new (lit?T.MeshBasicMaterial:T.MeshLambertMaterial)({map,transparent:alpha,depthWrite:!alpha})
}
const decals=new Map()
function face(p,c,x,y,z,w,h,ry=0,rx=0){return shape(p,panel,c,x,y,z,w,h,1,ry,rx)}
function label(p,txt,x,y,z,w,h,bg='#21334b',ink='white',r=0){
    const k=[txt,bg,ink,(w/h).toFixed(2)].join('/')
    let m=decals.get(k)
    if(!m){
        m=canvasMat(512,clip(round(512*h/w),52,512),(g,W,H)=>{
            g.fillStyle=bg;g.fillRect(0,0,W,H)
            g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
            g.font='900 '+round(H*.64)+'px "DejaVu Sans",Arial'
            g.fillText(txt,W/2,H*.54,W*.92)
        })
        decals.set(k,m)
    }
    return face(p,m,x,y,z,w,h,r)
}
const ao=canvasMat(96,96,(g,w,h)=>{
    let a=g.createRadialGradient(48,48,1,48,48,48)
    a.addColorStop(0,'rgba(33,14,39,.63)');a.addColorStop(.64,'rgba(33,14,39,.32)');a.addColorStop(1,'rgba(33,14,39,0)')
    g.fillStyle=a;g.fillRect(0,0,w,h)
},true,true)
function shadow(p,x,z,w,d,y=.009){return face(p,ao,x,y,z,w,d,0,-pi/2)}
// Bake static pieces per room or block. One indexed draw per material.
function bake(root){
    root.updateWorldMatrix(true,true)
    const inv=root.matrixWorld.clone().invert(),buckets=new Map(),pos=v3(),normal=v3(),m=new T.Matrix4(),nm=new T.Matrix3()
    root.traverse(o=>{
        if(!o.isMesh)return
        const src=o.material,geo=o.geometry,tar=src.map?src:src.isMeshBasicMaterial?lightPaint:paint
        if(!buckets.has(tar))buckets.set(tar,{p:[],n:[],c:[],uv:[],i:[]})
        let {p,n,c,uv,i}=buckets.get(tar),start=p.length/3,att=geo.attributes
        m.multiplyMatrices(inv,o.matrixWorld);nm.getNormalMatrix(m)
        for(let j=0;j<att.position.count;j++){
            pos.fromBufferAttribute(att.position,j).applyMatrix4(m).toArray(p,p.length)
            normal.fromBufferAttribute(att.normal,j).applyMatrix3(nm).normalize().toArray(n,n.length)
            if(tar.map)uv.push(att.uv.getX(j),att.uv.getY(j))
            else if(att.color)c.push(att.color.getX(j),att.color.getY(j),att.color.getZ(j))
            else src.color.toArray(c,c.length)
        }
        if(geo.index)for(const j of geo.index.array)i.push(j+start)
        else for(let j=0;j<att.position.count;j++)i.push(j+start)
    })
    keepMarkers(root,inv)
    root.clear()
    for(let [material,{p,n,c,uv,i}] of buckets){
        let g=new T.BufferGeometry()
        for(let [name,a,k] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])if(a.length)g.setAttribute(name,new T.Float32BufferAttribute(a,k))
        g.setIndex(i);g.computeBoundingSphere()
        const mesh=new T.Mesh(g,material)
        mesh.castShadow=material===paint;mesh.receiveShadow=material===paint||!!material.map&&!material.isMeshBasicMaterial
        mesh.userData.baked=true;root.add(mesh)
    }
    return root
}
function disposeScene(s){
    s.traverse(o=>{if(o.userData.baked)o.geometry.dispose();if(o.shadow)o.shadow.dispose()})
    allScenes.splice(allScenes.indexOf(s),1);s.clear()
}
const shine=c=>mat(c,true),iron=0x284054,ink=0x203044,linen=0xffe3bd,oak=0xba6b40
const houses=[
 {name:'Дом с часами',street:'Липовая, 7',number:'7',x:32,z:-76,yaw:0,levels:5,tint:0xbf5a3a,accent:0x275659,paint:0x87a5a2,hex:'#327d77'},
 {name:'Речной квартал',street:'Набережная, 18',number:'18',x:76,z:32,yaw:-pi/2,levels:8,tint:0x47899b,accent:0x2562a2,paint:0xc2e8de,hex:'#24638a'},
 {name:'Оранжерея',street:'Садовая, 3',number:'3',x:-76,z:-32,yaw:pi/2,levels:4,tint:0xeac88d,accent:0x894767,paint:0xf8d9c9,hex:'#883f61'}
]
const {sqrt,atan2,asin,atan,sign,floor,ceil,exp,pow}=Math
function dome(s,tone=0){
    const g=new T.SphereGeometry(960,40,28)
    const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{low:{value:new T.Color([0xffe6ce,0xeedabc,0xffd0ad][tone])},top:{value:new T.Color([0x5190be,0x296992,0x7286b8][tone])}},vertexShader:`
    varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,fragmentShader:`varying vec3 ray;
    uniform vec3 low,top;
    void main(){
       vec3 d=normalize(ray);float y=clamp(d.y,0.,1.);vec3 c=mix(low,top,smoothstep(.00,.68,pow(y,.73)));
       vec3 sun=normalize(vec3(.63,.24,-1.));float a=max(0.,dot(d,sun));
       c+=vec3(.8,.44,.17)*pow(a,28.)+vec3(.92,.8,.54)*smoothstep(.9981,.9986,a);
       float u=d.x*14.+d.z*5.+sin(29.*d.y);
       float cloud=sin(u)+sin(u*2.7+45.*d.y)*.27+sin(62.*d.y+3.*d.z)+.6*cos(130.*d.y-3.*u);
       c=mix(c,vec3(1.,.959,.86),smoothstep(.77,2.38,cloud)*.48*smoothstep(.08,.27,y)*(1.-smoothstep(.42,.82,y)));
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
    }`})
    const a=new T.Mesh(g,m);a.frustumCulled=false;a.renderOrder=-300;s.add(a);s.userData.dome=a
}
function useWorld(s){
    if(s.userData.dome)s.userData.dome.position.copy(eye.position)
    renderer.render(s,eye)
}
function litDisc(g,x,y,z,r,c){
    const t=tube(g,shine(c),x,y,z,r,.038,r,24,pi/2)
    return t
}

// Instancing library for the street meshes exported by Blender.
const districtKit=cityAssets.district
const districtMaps={}
function districtMap(name){
    if(districtMaps[name])return districtMaps[name]
    const tex=new T.TextureLoader().load(districtKit.maps[name],()=>{renderer.shadowMap.needsUpdate=true;dirty=true})
    tex.colorSpace=name==='asphalt'?T.NoColorSpace:T.SRGBColorSpace
    tex.wrapS=T.RepeatWrapping
    tex.wrapT=name==='skydome'||name==='spray'?T.ClampToEdgeWrapping:T.RepeatWrapping
    tex.anisotropy=name==='asphalt'?4:2
    return districtMaps[name]=tex
}
function streetAnchor(parent,name,x,y,z,yaw=0,scale=1,tint=0xffffff){
    const t=group(parent,x,y,z,yaw);t.scale.setScalar(scale)
    t.userData.prop=[name,tint]
    return t
}
// Markers travel with repeated blocks when geometry is batched, including cloned blocks.
function keepMarkers(root,inverse){
    const list=[]
    root.traverse(o=>{
        if(!o.userData.prop)return
        const local=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld)
        list.push([...o.userData.prop,...local.elements])
    })
    if(list.length)root.userData.props=list
}
function streetTree(p,x,z,size=1,autumn=false){
    const t=abs(sin(x*1.231+z*2.611+size)*173.119)
    const col=pick(autumn?[0xee9933,0xe18122,0xc55827,0xd9901b]:[0x97a031,0x569033,0x649338,0x8e9d39,0x929028],floor(t))
    const b=streetAnchor(p,'tree',x,.065,z,t,size*.937,col)
    b.scale.x*=.94+.14*cos(t);b.scale.y*=.99+.12*sin(t)
    shadow(p,x,z,6.45*size,4.237*size,.157)
    shadow(p,x,z,1.43*size,1.21*size,.165)
    if(size<1.53){
        box(p,0x52493a,x,.142,z,1.33,.047,1.33)
        for(let i of [-1,1]){
            box(p,0x68665c,x+.676*i,.171,z,.08,.113,1.44)
            box(p,0x777368,x,.171,z+.676*i,1.44,.113,.08)
        }
    }
}
function avenueLamp(p,x,z,a){
    streetAnchor(p,'lamp',x,.124,z,a)
}
function avenueSeat(p,x,z,a,bin=true){
    const t=streetAnchor(p,'seat',x,.119,z,a)
    if(bin)streetAnchor(t,'litter',1.479,0,0)
}
const streetBatches=new Map()
function propGeometry(asset){
    const [kind,p,q]=districtKit.meshes[asset]
    const buf=binary(p,Uint8Array),data=new DataView(buf.buffer)
    const n=buf.length/14,xyz=new Float32Array(3*n),norm=new Int8Array(3*n),color=new Float32Array(3*n),uv=new Uint8Array(2*n),temp=new T.Color()
    for(let i=0;i<n;i++){
        const s=i*14
        for(let j=0;j<3;j++){xyz[3*i+j]=data.getInt16(s+j*2,true)*.001;norm[3*i+j]=data.getInt8(s+6+j)}
        temp.setRGB(buf[s+9]/255,buf[s+10]/255,buf[s+11]/255,T.SRGBColorSpace).toArray(color,i*3)
        uv[2*i]=buf[s+12];uv[2*i+1]=buf[s+13]
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('normal',new T.BufferAttribute(norm,3,true))
    g.setAttribute('color',new T.BufferAttribute(color,3))
    if(kind==='spray')g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
    g.setIndex(new T.BufferAttribute(binary(q,Uint16Array),1))
    return g
}
function streetMaterial(asset){
    const kind=districtKit.meshes[asset][0]
    if(kind==='glow')return new T.MeshBasicMaterial({vertexColors:true})
    if(kind==='spray'){
        const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:districtMap('spray'),alphaTest:.405})
        m.onBeforeCompile=s=>{
            s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
             .replace('#include <opaque_fragment>',`
                vec3 lightDir=normalize(vec3(.247,.167,-1.));
                vec3 vv=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
                float forwardScatter=pow(max(0.,dot(-vv,lightDir)),4.);
                outgoingLight+=diffuseColor.rgb*(vec3(.16,.18,.142)+forwardScatter*vec3(.68,.35,.19));
                #include <opaque_fragment>`)
        }
        m.customProgramCacheKey=()=>'canopyV2'
        return m
    }
    const m=new T.MeshPhongMaterial({vertexColors:true,shininess:kind==='bark'?4:29,specular:kind==='bark'?0x14100e:0x30373f})
    if(kind==='bark'){
        m.customProgramCacheKey=()=>'city-bark14'
        m.onBeforeCompile=shader=>{
            surfaceMaps(shader)
            shader.vertexShader='varying vec3 trunk;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrunk=position;')
            shader.fragmentShader='varying vec3 trunk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
                vec2 skin=vec2(atan(trunk.x,trunk.z)*.31831,trunk.y*.32);
                vec4 ridges=texture2D(relief,skin);
                vec4 pores=texture2D(relief,skin*vec2(2.,2.74));
                float splits=.38+.66*ridges.r+.35*pores.g+.25*ridges.b;
                outgoingLight*=mix(.48,1.,smoothstep(.0,1.34,trunk.y))*splits;
                outgoingLight+=vec3(.039,.024,.014)*pow(ridges.r,3.);
                #include <opaque_fragment>`)
        }
    }
    return m
}
function haloTexture(){
    return canvasMat(128,128,c=>{
        const g=c.createRadialGradient(64,64,0,64,64,63.8)
        for(let [r,alpha] of [[0,1],[.086,.86],[.215,.31],[.6,.072],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+alpha+')')
        c.fillStyle=g;c.fillRect(0,0,128,128)
    }).map
}
// Group static poses by neighbourhood once. A moving or broken prop is never cached
// as visible: both its exact range and the camera frustum are checked for every frame.
function indexStreetBatch(b,id){
    const tiles=new Map()
    for(const it of b.poses){
        const x=floor(it.loc.x/64),z=floor(it.loc.z/64),key=x*4096+z
        let cell=tiles.get(key)
        if(!cell){cell={x:x*64+32,z:z*64+32,items:[]};tiles.set(key,cell)}
        cell.items.push(it)
    }
    const tree=id.startsWith('trunk')||id.startsWith('leaves')
    Object.assign(b,{cells:Array.from(tiles.values()),candidates:[],slots:[],x:Infinity,z:Infinity,
        radius:tree?10:id==='gable'?24:4.7,height:tree?4:2.4})
}
function updateStreetBatch(b,p,sphere,view,shadowPass){
    const {mesh,slots,candidates}=b
    // Include a guard band so rounding the camera origin cannot drop an object at a border.
    if(abs(p.x-b.x)>=16||abs(p.z-b.z)>=16){
        b.x=p.x;b.z=p.z;candidates.length=0
        const reach=b.far+48
        for(const c of b.cells)if(abs(c.x-p.x)<=reach&&abs(c.z-p.z)<=reach)candidates.push(c)
    }
    let count=0,first=Infinity,last=-1
    const far=b.far*b.far,near=b.near*b.near
    sphere.radius=b.radius
    for(const cell of candidates)for(const it of cell.items){
        if(it.broken)continue
        const d=(it.loc.x-p.x)**2+(it.loc.z-p.z)**2
        if(d>=far||d<near)continue
        sphere.center.copy(it.loc);sphere.center.y+=b.height
        if(!shadowPass&&!view.intersectsSphere(sphere))continue
        if(slots[count]!==it){
            slots[count]=it
            mesh.setMatrixAt(count,it.mat);mesh.setColorAt(count,it.color)
            first=min(first,count);last=count
        }
        count++
    }
    mesh.count=count;mesh.visible=count>0
    if(last<first)return
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        if(attr.usage!==T.DynamicDrawUsage)attr.setUsage(T.DynamicDrawUsage)
        attr.clearUpdateRanges()
        attr.addUpdateRange(first*attr.itemSize,(last-first+1)*attr.itemSize)
        attr.needsUpdate=true
    }
}
// Keep the original baked vertices and triangle order. A whole-city mesh can
// otherwise submit every remote fence, kerb and flower bed for every viewpoint.
function streetSections(scene){
    const unique=new Map(),parts=[]
    scene.traverse(o=>{
        if(!o.isMesh||!o.userData.baked||!o.geometry.index)return
        const g=o.geometry
        if(g.index.count<24000||o.material.transparent)return
        unique.set(g,unique.has(g)?null:o)
    })
    for(const [g,o] of unique){
        if(!o||!g.boundingSphere||g.boundingSphere.radius<110)continue
        const cells=new Map(),runs=[],ix=g.index.array,xyz=g.attributes.position.array
        const v=v3()
        let prev
        for(let i=0;i<ix.length;i+=3){
            const j=ix[i]*3,code=floor(xyz[j]/88)*4096+floor(xyz[j+2]/88)
            let cell=cells.get(code)
            if(!cell){
                cell={bounds:new T.Box3(),active:true}
                cells.set(code,cell)
            }
            // Include all three vertices, even when a triangle straddles grid cells.
            for(let k=i;k<i+3;k++)cell.bounds.expandByPoint(v.fromArray(xyz,ix[k]*3))
            if(prev!==cell){runs.push({cell,first:i,end:i+3});prev=cell}
            else runs[runs.length-1].end+=3
        }
        if(cells.size<4)continue
        const blocks=Array.from(cells.values())
        for(const c of blocks)c.bounds.applyMatrix4(o.matrixWorld).expandByScalar(.07)
        const buf=new T.BufferAttribute(ix.slice(),1).setUsage(T.DynamicDrawUsage)
        g.setIndex(buf);g.setDrawRange(0,ix.length)
        parts.push({g,ix,buf,blocks,runs})
    }
    return parts
}
function cullSections(parts,view,shadows){
    for(const {g,ix,buf,blocks,runs} of parts){
        let changed=false
        for(const cell of blocks){
            const visible=shadows||view.intersectsBox(cell.bounds)
            if(visible!==cell.active){cell.active=visible;changed=true}
        }
        if(!changed)continue
        let n=0,base=-1,end=0
        for(const r of runs){
            if(!r.cell.active)continue
            if(end!==r.first||base===-1){
                if(base!==-1){buf.array.set(ix.subarray(base,end),n);n+=end-base}
                base=r.first
            }
            end=r.end
        }
        if(base!==-1){buf.array.set(ix.subarray(base,end),n);n+=end-base}
        g.setDrawRange(0,n)
        if(n){
            buf.clearUpdateRanges();buf.addUpdateRange(0,n)
            buf.needsUpdate=true
        }
    }
}
function dressBoulevard(s){
    const updateWalkers=cityWalkers(s)
    cityTowers(s)
    const entries=[],m=new T.Matrix4(),a=new T.Vector3(),v=new T.Quaternion(),k=new T.Vector3()
    // The street scene stays at the origin. Rebuilding the root would force
    // THREE to update even the hidden districts and traffic on every frame.
    s.updateMatrixWorld(true)
    s.matrixAutoUpdate=false
    const sections=s.userData.streetSections=streetSections(s)
    s.traverse(o=>{
        if(o.userData.props)for(const data of o.userData.props){
            m.fromArray(data,2).premultiply(o.matrixWorld)
            entries.push([data[0],data[1],m.clone()])
        }
    })
    bakeStreetLight(entries)
    const lamps=signLamps.slice(),fragile=[],custom=new Map()
    const crossing=new T.Group()
    tube(crossing,0x354956,0,1.457,0,.053,2.927)
    box(crossing,iron,0,2.586,0,1.08,1.08,.117)
    face(crossing,crossingSign(),0,2.586,.064,1.035,1.035)
    bake(crossing)
    crossing.children.forEach((part,i)=>custom.set('sign'+i,part))
    function push(id,mat,color,near,far){
        if(!streetBatches.has(id))streetBatches.set(id,{poses:[],near,far})
        const pose={id,mat,color:new T.Color(color),loc:v3().setFromMatrixPosition(mat)}
        streetBatches.get(id).poses.push(pose)
        return pose
    }
    const lightColor=0xffdda4
    for(const [id,tint,mat] of entries){
        mat.decompose(a,v,k)
        if(id==='hedge'){
            push('leaves',mat,tint,0,85)
        }else if(id==='tree'){
            for(let far of [false,true]){
                const suffix=far?'Far':'',nearD=far?56:0,maxD=far?225:56
                push('trunk'+suffix,mat,0xffffff,nearD,maxD)
                push('leaves'+suffix,mat,tint,nearD,maxD)
            }
        }else if(id==='lamp'){
            fragile.push({id,mat,halo:lamps.length,parts:[push('lamp',mat,tint,0,176),push('bulb',mat,tint,0,176)]})
            lamps.push([v3(0,5.095,2.081).applyMatrix4(mat),lightColor,2.317])
        }else if(id==='red'||id==='green'){
            fragile.push({id:'signal',mat,halo:lamps.length,parts:[push('signal',mat,tint,0,96),push(id==='red'?'stop':'go',mat,tint,0,96)]})
            lamps.push([v3(0,id==='red'?4.37:3.458,.453).applyMatrix4(mat),id==='red'?0xff3d16:0x38ffb1,1.206])
        }else if(id==='seat'){
            fragile.push({id,mat,parts:[push(id,mat,tint,0,91)]})
        }else if(id==='crossing'){
            fragile.push({id,mat,parts:[...custom.keys()].map(k=>push(k,mat,tint,0,93))})
        }else push(id,mat,tint,0,({drain:30,cover:27,seat:55,litter:51,roof:89,gable:229,juliet:91,condenser:48,portico:82,sunshade:73,fluted:56})[id]||70)
    }
    for(const [id,b] of streetBatches){
        const part=custom.get(id)
        b.mesh=new T.InstancedMesh(part?.geometry||propGeometry(id),part?.material||streetMaterial(id),b.poses.length)
        b.mesh.frustumCulled=false;b.mesh.castShadow=!['glow','spray'].includes(districtKit.meshes[id]?.[0])&&id!=='cover'&&id!=='drain'
        b.mesh.receiveShadow=true;b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        indexStreetBatch(b,id)
        s.add(b.mesh)
    }
    const geo=new T.BufferGeometry(),pts=[],scales=[],cc=[]
    for(const [w,col,radius] of lamps){pts.push(w.x,w.y,w.z);scales.push(radius);new T.Color(col).toArray(cc,cc.length)}
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setAttribute('scale0',new T.Float32BufferAttribute(scales,1))
    geo.setAttribute('color',new T.Float32BufferAttribute(cc,3))
    const halo=new T.Points(geo,new T.ShaderMaterial({
        uniforms:{tex:{value:haloTexture()},pixelH:{value:renderer.domElement.height}},
        transparent:true,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false,
        vertexShader:`attribute float scale0;uniform float pixelH;varying vec3 tint;
            void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=-p.z;tint=color*step(.01,scale0)*(1.-smoothstep(68.,112.,d));
            gl_PointSize=clamp(scale0*.5*pixelH*projectionMatrix[1][1]/max(.1,d),1.,320.);
            p.z+=.38; gl_Position=projectionMatrix*p;}`,
        fragmentShader:`varying vec3 tint;uniform sampler2D tex;void main(){float a=texture2D(tex,gl_PointCoord).a;gl_FragColor=vec4(tint,a*.6);}`
    }))
    halo.renderOrder=6;s.add(halo)
    s.userData.impacts=streetImpacts(s,fragile,geo.attributes.scale0)
    const view=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere()
    s.onBeforeRender=(renderer,scene,camera)=>{
        s.userData.updateRoads(camera.position)
        s.userData.reflections()
        halo.material.uniforms.pixelH.value=renderer.domElement.height
        view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        const p=camera.position
        cullSections(sections,view,renderer.shadowMap.needsUpdate)
        updateWalkers(p,view)
        for(const b of streetBatches.values())updateStreetBatch(b,p,sphere,view,renderer.shadowMap.needsUpdate)
    }
}

// Tileable relief shared by tarmac, masonry, concrete, grass and bodywork.
// R = aggregate, G = slope into the light, B = stains, A = individual grass blades.
let relief14
function surfaceRelief(){
    if(relief14)return relief14
    let seed=81221
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const N=512,count=N*N,values=new Uint8Array(count*4),stone=new Float32Array(count),soil=new Float32Array(count),blades=new Float32Array(count)
    function addLayer(a,res,amount){
        const nodes=new Float32Array(res*res)
        for(let i=0;i<nodes.length;i++)nodes[i]=amount*(random()-.5)
        for(let y=0;y<N;y++){
            const t=y*res/N,v=t|0,row=res*v,next=res*((v+1)%res)
            for(let x=0;x<N;x++){
                const u=x*res/N,l=u|0,r=(l+1)%res
                a[x+N*y]+=mix(mix(nodes[row+l],nodes[row+r],u-l),mix(nodes[next+l],nodes[next+r],u-l),t-v)
            }
        }
    }
    for(const [res,k] of [[4,.43],[8,.38],[16,.24],[32,.19],[64,.16],[128,.12]])addLayer(soil,res,k)
    for(const [res,k] of [[16,.14],[64,.21],[128,.33],[256,.31]])addLayer(stone,res,k)
    for(let i=0;i<count;i++){
        stone[i]+=(random()-.5)*.24
        blades[i]=.29+.17*random()+soil[i]*.32
    }
    // Brush marks wrap at all four edges. The seed is local so world generation stays fixed.
    for(let j=0;j<39000;j++){
        const x=random()*N,y=random()*N,dx=random()*1.46-.61,dy=.5+random()*.62,l=2+random()*6,k=(random()-.26)*.46
        for(let i=0;i<l;i++){
            const p=((y+i*dy)&511)*N+((x+dx*i)&511)
            blades[p]+=k*(.54+i/l*.56)
        }
    }
    for(let i=0;i<count;i++){
        const a=stone[i],b=stone[(i+N)&(count-1)],c=stone[(i&~511)|((i+1)&511)]
        values[i*4]=clip(128+248*a,0,255)
        values[i*4+1]=clip(128+(a-b+.19*(a-c))*352,0,255)
        values[i*4+2]=clip(128+255*soil[i],0,255)
        values[i*4+3]=clip(255*blades[i],0,255)
    }
    const tex=relief14=new T.DataTexture(values,N,N,T.RGBAFormat)
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.anisotropy=2;tex.needsUpdate=true
    return tex
}
// A single static light field covers both the centre and the outskirts. R = contact,
// G = direct sunlight blocked by buildings, B = crowns. Coordinates match blockTexture.
const streetLightField={value:null}
function bakeStreetLight(entries){
    const c=document.createElement('canvas'),g=c.getContext('2d',{alpha:false})
    c.width=2048;c.height=2560
    g.scale(2,2);g.translate(683,714);g.globalCompositeOperation='lighter'
    const lots=cityBuildings.slice()
    for(const v of holdings)if(!v.placeId)lots.push([v.x,v.bz+20,0,v.kind===2?9.6:v.kind===1?6.8:5.2,4.66,3.8])
    lots.push([163,-284,0,5.2,4.66,3.8])
    for(const x of [-71,-53,-36,38,57,79,99])lots.push([x,341,1,10,8,7])
    for(const x of [-195,-171,-147])lots.push([x,389,0,10,8,7])
    for(const x of [51,72,93,116])lots.push([x,498,2,10,8,7])
    for(const [x,z,id,w,d,h] of lots){
        const a=x-w/2,b=z-d/2,D=h*3.86,L=-D*.196
        for(let i=0;i<4;i++){
            const k=i*.41-.615
            g.fillStyle='#003e00';g.beginPath();g.moveTo(a,b);g.lineTo(a+w,b);g.lineTo(a+w,b+d)
            g.lineTo(a+w+L+k,b+d+D+k);g.lineTo(a+L+k,b+d+D+k);g.lineTo(a+L+k,b+D+k);g.fill()
        }
        for(const [r,m] of [[.33,91],[.69,57],[1.18,42],[2,31],[3.3,21],[4.75,11]]){
            g.fillStyle='rgb('+m+',0,0)';g.beginPath();g.roundRect(a-r,b-r,w+r*2,d+r*2,r);g.fill()
        }
    }
    const spot=(x,z,w,d,color,angle=0)=>{
        g.fillStyle=color;g.beginPath();g.ellipse(x,z,w,d,angle,0,tau);g.fill()
    }
    for(const [id,,mat] of entries){
        if(id!=='tree')continue
        const e=mat.elements,s=hypot(e[4],e[5],e[6]),x=e[12],z=e[14]
        for(let i=1;i<=5;i++)spot(x,z,s*i*.69,s*i*.62,'#310000')
        const end=12.8*s
        g.strokeStyle='#000086';g.lineWidth=.36*s;g.beginPath();g.moveTo(x,z);g.lineTo(x-.196*end,z+end);g.stroke()
        for(let j=0;j<31;j++){
            const t=j*2.39+x+z,delta=end+sin(t)*s*sqrt(j)*1.32
            spot(x-.196*delta+cos(t)*sqrt(j)*s*.36,z+delta,s*.84,s*(1.64+.47*cos(j*2.5)),'#00003c',.196)
        }
    }
    const t=streetLightField.value=new T.CanvasTexture(c)
    t.flipY=false;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
    t.needsUpdate=true
}
const lightFieldShader=`
    uniform sampler2D streetField;
    uniform sampler2D relief;
    vec3 pavementLight(vec2 xz, float breakup){
        vec3 a=texture2D(streetField,(xz+vec2(683.,714.))/vec2(1024.,1280.)).rgb;
        float shade=max(.84*a.g,clamp(a.b*(.85+1.66*breakup),0.,1.));
        vec3 tint=mix(vec3(1.075,1.023,.967),vec3(.50,.575,.706),shade);
        return tint*(1.-.72*a.r);
    }`
function surfaceMaps(shader){
    shader.uniforms.streetField=streetLightField
    shader.uniforms.relief={value:surfaceRelief()}
    shader.fragmentShader=lightFieldShader+'\n'+shader.fragmentShader
}
// Lay out thin paint and kerbs in metres. Only the broad material masks use the street atlas.
// All 192 roads share one indexed mesh and one material.
function finishRoads(s){
    const points=[],indices=[],coords=[],batches=[]
    function quad(a,b,c,d,kind,u=0,v=0,y=.014){
        const id=points.length/3
        for(const [p,h] of [[a,u],[b,u],[c,v],[d,v]]){
            points.push(p[0],p[2]??y,p[1]);coords.push(h,kind)
        }
        indices.push(id,id+1,id+2,id+2,id+1,id+3)
    }
    for(const r of metro.roads){
        if(r.zone)continue
        batches.push({start:indices.length,road:r})
        const line=r.line,w=r.width
        let travel=0
        const borders=[]
        for(let i=0;i<line.length;i++){
            const p=line[i],a=line[max(0,i-1)],b=line[min(line.length-1,i+1)],len=dist(a,b)
            const x=(a.z-b.z)/len,z=(b.x-a.x)/len
            const edge=(k,h)=>[p.x+x*k,p.z+z*k,h]
            const vals=[-1,1].map(k=>{
                const q=edge(k*(w+.07))
                const v=metro.project({x:q[0],z:q[1]})
                return v.d>=v.seg.rd.width-.11
            })
            borders.push({edge,vals})
            if(i===0)continue
            const prev=borders[i-1],len2=dist(line[i-1],p),t=travel+len2
            if(!r.ring&&travel>10.9&&t<r.length-10.9&&line.length>=10){
                quad(prev.edge(-.103),prev.edge(.103),edge(-.103),edge(.103),1,travel,t)
            }
            if(!r.ring)for(let k of [-1,1]){
                const n=k===1?1:0
                if(!vals[n]||!prev.vals[n])continue
                const join=(x,y,b,h,kind)=>quad(prev.edge(x*k,y),prev.edge(b*k,h),edge(x*k,y),edge(b*k,h),kind,travel,t)
                join(w-.37,.013,w-.241,.013,2)
                join(w-.037,.004,w+.015,.078,3)
                join(w+.015,.078,w+.206,.078,4)
                join(w+.206,.078,w+.255,.002,3)
            }
            travel=t
        }
        if(r.ring||r.length<37)continue
        for(const rev of [false,true]){
            const a=line[rev?line.length-1:0],b=line[rev?line.length-4:3]
            if(a.z>251||a.touch.length<2)continue
            const ring=a.touch.some(([s])=>s.ring)
            if(!ring&&a.touch.length===2&&r.id%3)continue
            const dx=(b.x-a.x)/dist(a,b),dz=(b.z-a.z)/dist(a,b)
            const pt=(t,k)=>[a.x+dx*t-dz*k,a.z+dz*t+dx*k]
            const rect=(x,z,u,v)=>quad(pt(x,z),pt(x,z+v),pt(x+u,z),pt(x+u,z+v),0)
            if(ring||w>5.6||abs(a.x)+abs(a.z)<143){
                for(let k=-4;k<=4;k++)rect(8.43,k*(w-.51)/4-.266,2.38,.544)
            }
            rect(11.9,-w+.81,.367,w-1.026)
            if(r.length>47){
                const y=-w*.49
                rect(15.71,y-.153,3.11,.306)
                quad(pt(13.87,y),pt(13.87,y),pt(16.37,y-.723),pt(16.37,y+.723),0)
            }
        }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
    // Roads are contiguous in the index stream. Refresh only after moving a block.
    const all=new Uint32Array(indices),active=new T.BufferAttribute(new Uint32Array(all.length),1)
    geo.setIndex(active.setUsage(T.DynamicDrawUsage));geo.computeBoundingSphere()
    let lastX=Infinity,lastZ=Infinity
    s.userData.updateRoads=p=>{
        if(abs(lastX-p.x)<27&&abs(lastZ-p.z)<27)return
        lastX=p.x;lastZ=p.z
        let n=0
        for(let i=0;i<batches.length;i++){
            const {start,road:r}=batches[i]
            if(p.x<r.x0-204||p.x>r.x1+204||p.z<r.z0-204||p.z>r.z1+204)continue
            const stop=batches[i+1]?.start??all.length
            active.array.set(all.subarray(start,stop),n)
            n+=stop-start
        }
        geo.setDrawRange(0,n)
        if(n){
            active.clearUpdateRanges();active.addUpdateRange(0,n);active.needsUpdate=true
        }
    }
    const m=new T.ShaderMaterial({
        uniforms:{streetField:streetLightField,relief:{value:surfaceRelief()}},
        side:T.DoubleSide,
        vertexShader:`varying vec3 P;varying vec2 lane;
        void main(){P=position;lane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:lightFieldShader+`
        varying vec3 P;varying vec2 lane;
        void main(){
            float d=distance(cameraPosition,P);
            if(d>164.)discard;
            if(lane.y>.5&&lane.y<1.5&&mod(lane.x,6.94)>3.56)discard;
            vec4 fleck=texture2D(relief,P.xz*.78);
            vec4 dust=texture2D(relief,P.xz*.17);
            vec3 c;
            if(lane.y<2.5){
                float wear=fleck.r+.36*(dust.b-.5);
                if(wear<.28)discard;
                c=lane.y>1.5?vec3(.69,.434,.087):vec3(.649,.639,.592);
                c*=.43+.64*smoothstep(.22,.62,wear);
            }else{
                float along=lane.x*.94;
                float gap=abs(fract(along)-.5);
                float df=min(.15,fwidth(along));
                float line=1.-smoothstep(.007,.021+df,gap);
                c=vec3(.323,.306,.283)*(lane.y>3.5?1.:.45);
                c*=.86+fract(floor(along+.5)*.381966)*.24;
                c*=1.-line*(1.-smoothstep(.01,.17,df))*.81;
            }
            c*=(.73+.33*fleck.g+.21*dust.r)*pavementLight(P.xz,dust.g-.5);
            c=mix(c,vec3(.746,.514,.369),1.-exp(-.000041*d*d));
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
        }`
    })
    const lanes=new T.Mesh(geo,m);lanes.frustumCulled=false;s.add(lanes)
}

// Split the original Blender mesh once. Keep its bevels, normals and wood colours.
function splitStreetSeat(mesh){
    const src=mesh.geometry,{position:p,color:c}=src.attributes,idx=src.index.array
    const subsets=Array.from({length:11},()=>[])
    for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],d=idx[i+2]
        const y=(p.getY(a)+p.getY(b)+p.getY(d))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(d))/3
        const part=c.getX(a)>c.getY(a)*1.3?
            (y<.59?clip(round(2-z/.119),0,4):5+clip(round((y-.686)/.124),0,3)):
            (p.getX(a)<0?9:10)
        subsets[part].push(a,b,d)
    }
    const parts=[]
    subsets.forEach((indices,i)=>{
        if(!indices.length)return
        const g=new T.BufferGeometry(),nodes=new Map(),vertices=[]
        g.setIndex(indices.map(j=>{
            if(!nodes.has(j)){nodes.set(j,vertices.length);vertices.push(j)}
            return nodes.get(j)
        }))
        for(const [name,attr] of Object.entries(src.attributes)){
            const buf=new Float32Array(3*vertices.length)
            vertices.forEach((j,k)=>v3().fromBufferAttribute(attr,j).toArray(buf,k*3))
            g.setAttribute(name,new T.BufferAttribute(buf,3))
        }
        g.computeBoundingBox()
        const center=g.boundingBox.getCenter(v3()),size=g.boundingBox.getSize(v3())
        g.translate(-center.x,-center.y,-center.z)
        // The break moves from slat to slat, so the two ends are uneven.
        const cut=i<9?.5+.18*sin(i*31.86+1):1
        for(const [t,u] of (i<9?[[0,cut],[cut,1]]:[[0,1]])){
            const fraction=u-t,offset=center.clone()
            offset.x+=size.x*((u+t)*.5-.5)
            parts.push({g,offset,fraction,half:v3(size.x*fraction,size.y,size.z).multiplyScalar(.5)})
        }
    })
    return parts
}
function streetImpacts(scene,props,halos){
    const walls=new Map(),targets=new Map(),debris=[],broken=[]
    const key=(x,z)=>floor(x/16)*128+floor(z/16)
    function index(map,item,x,z,a,b){
        for(let i=floor((x-a)/16);i<=floor((x+a)/16);i++)for(let j=floor((z-b)/16);j<=floor((z+b)/16);j++){
            const id=i*128+j
            if(!map.has(id))map.set(id,[])
            map.get(id).push(item)
        }
    }
    for(const w of scene.userData.walls)index(walls,w,w[0],w[1],w[2]+2,w[3]+2)
    function wall(x,z,r){
        const cell=walls.get(key(x,z))
        if(cell)for(const w of cell)if(abs(w[0]-x)<w[2]+r&&abs(w[1]-z)<w[3]+r)return true
        return false
    }
    for(const obj of props){
        const e=obj.mat.elements,s=hypot(e[0],e[2]),bench=obj.id==='seat'
        Object.assign(obj,{x:e[12],z:e[14],u:e[0]/s,v:e[2]/s,w:(bench?1.023:.15)*s,d:(bench?.34:.15)*s})
        if(obj.halo!=null)obj.glow=halos.getX(obj.halo)
        index(targets,obj,obj.x,obj.z,9,9)
    }
    function onFoot(x,z,r){
        const cell=targets.get(key(x,z))
        if(cell)for(const a of cell){
            const dx=x-a.x,dz=z-a.z
            if(!a.broken&&abs(dx*a.u+dz*a.v)<a.w+r&&abs(dz*a.u-dx*a.v)<a.d+r)return true
        }
        return false
    }
    const seat=streetBatches.get('seat').mesh,shards=splitStreetSeat(seat)
    const rotation=new T.Quaternion(),axis=v3(),contact=v3(),temp=v3()
    function clearBody(i){
        const b=debris.splice(i,1)[0]
        scene.remove(b.o,b.shade)
    }
    function launch(a,dx,dz,speed,side,part){
        if(debris.length>=64)clearBody(0)
        const o=group(scene),scale=v3()
        a.mat.decompose(o.position,o.quaternion,scale)
        const bench=!!part,lamp=a.id==='lamp',light=a.id==='signal'
        const center=bench?part.offset:v3(0,lamp?2.89:light?2.61:1.75,0)
        const half=bench?part.half:v3(lamp?.18:.12,center.y,lamp?.18:.12)
        const pins=[]
        // Contacts for both ends of a pole and its overhanging lamp head.
        if(bench){
            const board=new T.Mesh(part.g,seat.material)
            board.scale.x=part.fraction;o.add(board)
            for(let u of [-1,1])for(let v of [-1,1])for(let w of [-1,1])pins.push([u*half.x,v*half.y,w*half.z,0])
        }else{
            for(const it of a.parts){
                const mesh=streetBatches.get(it.id).mesh
                if(it.id==='stop'||it.id==='go')continue
                const piece=new T.Mesh(mesh.geometry,it.id==='bulb'?mat(0x989d9a):mesh.material)
                piece.position.copy(center).negate();o.add(piece)
            }
            const top=lamp?6.14:light?4.63:3.13
            pins.push([0,-center.y+.16,0,.16],[0,top-center.y-.07,0,.08])
            if(lamp)pins.push([0,5.25-center.y,2.08,.44],[0,5.82-center.y,1.25,.085])
            else for(let k of [-1,1])for(let h of [0,1])pins.push([k*(light?.3:.54),top-center.y-h*(light?1.45:1.08),light?.28:0,light?.24:.067])
        }
        o.scale.copy(scale);o.position.add(temp.copy(center).multiply(scale).applyQuaternion(o.quaternion))
        const scatter=(n=1)=>(Math.random()-.5)*2*n
        const energy=min(speed,38),push=(bench?.29:.48)*energy+(bench?2.8:4)
        const across=scatter(bench?3.7:1.05)+side*min(4,energy*.15)
        const velocity=v3(dx*push-dz*across,(bench?2.8:3.92)+.14*energy+scatter(bench?1.94:.5),dz*push+dx*across)
        const spin=2.24+.098*energy
        const omega=bench?v3(scatter(11),scatter(8),scatter(13)):v3(-dz*spin,scatter(1.34)+side,dx*spin)
        const shade=shadow(scene,o.position.x,o.position.z,1,1,.031)
        debris.push({o,shade,pins,velocity,omega,inv:2.6/max(.08,half.lengthSq()*scale.x**2),age:0,sleep:false,bench,scale:scale.x})
    }
    function hide(a,state){
        a.broken=state
        for(const pose of a.parts)pose.broken=state
        if(a.halo!=null){halos.setX(a.halo,state?0:a.glow);halos.needsUpdate=true}
        renderer.shadowMap.needsUpdate=true
    }
    // Continuous oriented box test. Only objects in the vehicle's cell can be hit.
    function hit(p,x,z,yaw,w,d,speed){
        const distance=hypot(x-p.x,z-p.z)
        if(distance<1e-6||abs(speed)<.05)return 0
        const cell=targets.get(key(x,z))
        if(!cell)return 0
        const dx=(x-p.x)/distance,dz=(z-p.z)/distance,u=cos(yaw),v=sin(yaw)
        const depth=d+distance*.5
        let hits=0
        for(const a of cell){
            if(a.broken)continue
            const X=a.x-(x+p.x)*.5,Z=a.z-(z+p.z)*.5
            const c=abs(u*a.u+v*a.v),s=abs(u*a.v-v*a.u)
            if(abs(X*u+Z*v)>w+a.w*c+a.d*s||abs(X*v-Z*u)>depth+a.w*s+a.d*c||
               abs(X*a.u+Z*a.v)>a.w+w*c+depth*s||abs(X*a.v-Z*a.u)>a.d+w*s+depth*c)continue
            const side=clip((Z*dx-X*dz)/w,-1,1)
            hide(a,true);broken.push(a);hits++
            if(a.id==='seat'){
                for(const part of shards)launch(a,dx,dz,abs(speed),side,part)
                for(let i=0;i<5;i++)tone(94+57*i,.08,.19,'triangle',i*.018,.26)
            }else{
                launch(a,dx,dz,abs(speed),side)
                tone(81,.16,.28,'triangle',0,.32);tone(591,.24,.085,'sine',.02,.75)
            }
        }
        return hits
    }
    function integrate(b,dt){
        const {o,velocity:v,omega:w,pins,inv}=b
        v.y-=9.81*dt
        const x=o.position.x+v.x*dt,z=o.position.z+v.z*dt
        if(wall(x,z,.1)&&!wall(o.position.x,o.position.z,.1)){v.x*=-.26;v.z*=-.26}
        o.position.addScaledVector(v,dt)
        const angle=w.length()
        if(angle>.001)o.quaternion.premultiply(rotation.setFromAxisAngle(axis.copy(w).normalize(),angle*dt)).normalize()
        let bottom=Infinity
        for(const [x,y,z,r] of pins){
            temp.set(x,y,z).multiply(o.scale).applyQuaternion(o.quaternion)
            if(temp.y-r<bottom){bottom=temp.y-r;contact.copy(temp)}
        }
        if(o.position.y+bottom<.026){
            o.position.y=.026-bottom
            const vn=v.y+w.z*contact.x-w.x*contact.z
            if(vn<0){
                const impulse=-(abs(vn)>1?1.28:1)*vn/(1+inv*(contact.x**2+contact.z**2))
                v.y+=impulse
                w.x-=contact.z*impulse*inv;w.z+=contact.x*impulse*inv
                const friction=max(0,1-impulse*.63/max(.1,hypot(v.x,v.z)))
                v.x*=friction;v.z*=friction
                w.multiplyScalar(exp(-dt*5))
            }
            if(b.age>1.3&&v.lengthSq()<.12&&w.lengthSq()<.15)b.sleep=true
        }
        const shade=b.shade
        shade.position.set(o.position.x,.034,o.position.z)
        axis.set(b.bench?1:0,b.bench?0:1,0).applyQuaternion(o.quaternion)
        shade.rotation.z=atan2(-axis.z,axis.x)
        shade.scale.set((b.bench?1.51:6.14)*hypot(axis.x,axis.z)+.48,b.bench?.48:.93,1)
        shade.visible=o.position.y<1.6
    }
    function tick(dt){
        for(let i=debris.length-1;i>=0;i--){
            const b=debris[i]
            b.age+=dt
            if(b.age>18){clearBody(i);continue}
            if(!b.sleep)for(let left=dt;left>1e-7;left-=1/100)integrate(b,min(.01,left))
            if(b.age>17){b.o.scale.setScalar(b.scale*max(.001,18-b.age));b.shade.visible=false}
        }
    }
    function reset(){
        for(const obj of broken)hide(obj,false)
        broken.length=0
        while(debris.length)clearBody(0)
    }
    return {hit,onFoot,wall,tick,reset,props,debris}
}

// Planar rigid body contact with a short suspension impulse. Directions are in world XZ.
function trafficContact(drivers,p,x,z,yaw,w,d,speed,dt,playerMass){
    const u=cos(yaw),v=sin(yaw)
    let hits=0,peak=0,turn=0,lateral=0,shiftX=0,shiftZ=0
    for(const a of drivers){
        const b=a.o.position,X=b.x-x,Z=b.z-z
        if(abs(X)>d+5||abs(Z)>d+5)continue
        const U=cos(a.o.rotation.y),V=-sin(a.o.rotation.y),W=a.type==='Van'?1.06:.93
        let overlap=Infinity,nx=0,nz=0
        for(const [i,j] of [[u,v],[v,-u],[U,V],[V,-U]]){
            const r=w*abs(i*u+j*v)+d*abs(i*v-j*u)+W*abs(i*U+j*V)+a.half*abs(i*V-j*U)
            const f=X*i+Z*j,penetration=r-abs(f)
            if(penetration<overlap){overlap=penetration;nx=i*(f>=0?1:-1);nz=j*(f>=0?1:-1)}
        }
        if(overlap<=0)continue
        const h=a.bump,flow=a.stopped?0:a.speed
        const mass=a.type==='Van'?2.31:a.type==='SUV'?1.96:1.43
        const closing=(v*speed-V*flow-(h?.vx||0))*nx+(-u*speed+U*flow-(h?.vz||0))*nz
        if(!h&&closing<=.02)continue
        const contact=h||{x:0,z:0}
        {
            // The broad contact continues between traffic updates. Keep the two hulls apart
            // while the first suspension impulse is still active, without a second jump.
            const correction=min(overlap+.006,2.4),push=correction*playerMass/(playerMass+mass)
            const clear=!blockedCity(b.x+nx*push,b.z+nz*push,min(a.half,1.43))
            const retreat=clear?correction-push:correction
            if(clear){
                b.x+=nx*push;b.z+=nz*push
                contact.x+=nx*push;contact.z+=nz*push
            }
            if(!blockedCity(x-nx*retreat,z-nz*retreat,w)){
                shiftX-=nx*retreat;shiftZ-=nz*retreat
            }
            if(h&&(h.cool>0||closing<3.2)){
                if(closing>.02){
                    const exchange=closing/(1/playerMass+1/mass)
                    speed-=(nx*v-nz*u)*exchange/playerMass
                    h.vx+=nx*exchange/mass;h.vz+=nz*exchange/mass
                }
                h.cool=max(h.cool,.12)
                h.time=min(h.time,.33)
                continue
            }
        }
        const impulse=closing*1.14/(1/playerMass+1/mass)
        const loss=min(impulse/playerMass,abs(speed)*.72+1.4)
        const offset=clip((X*u+Z*v)/max(w,1),-1,1)
        const side=offset||.17
        const signFront=nx*v-nz*u
        speed-=signFront*loss
        lateral-=clip((nx*u+nz*v)*loss+side*loss*.13,-6,6)
        turn+=clip((nx*u+nz*v)*loss*.068-side*loss*.039,-.89,.89)
        const kick=min(12.8,impulse/mass)
        const stretch=clip((X*V-Z*U)/a.half,-1,1)
        a.bump={x:contact.x,z:contact.z,vx:nx*kick+u*side*kick*.21,vz:nz*kick+v*side*kick*.21,
            angle:h?.angle||0,spin:clip((stretch*(nx*U+nz*V)+side*.38)*kick*.16,-1.7,1.7),
            lift:0,vy:min(1.86,kick*.146),cool:.67,time:0}
        peak=max(peak,closing);hits++
    }
    return {hits,speed,turn,lateral,peak,shiftX,shiftZ}
}
function moveDeflectedCar(a,world,q,heading,dt){
    const h=a.bump,o=a.o
    h.cool=max(0,h.cool-dt);h.time+=dt
    const test=world.userData.impacts
    for(let left=dt;left>1e-6;left-=.02){
        const f=min(.02,left)
        h.lift+=f*h.vy;h.vy-=f*12.7
        if(h.lift<=0){h.lift=0;h.vy=0}
        const spring=h.time<.38?0:4.7
        h.vx-=(h.x*spring+h.vx*(spring?4.1:2.55))*f
        h.vz-=(h.z*spring+h.vz*(spring?4.1:2.55))*f
        h.spin-=(h.angle*spring+h.spin*3.48)*f
        h.angle+=h.spin*f
        const x=h.x+h.vx*f,z=h.z+h.vz*f
        if(roadBarrier(q.x+x,q.z+z,1.23)||test.wall(q.x+x,q.z+z,1.24)){
            h.vx*=-.23;h.vz*=-.23;h.x*=.95;h.z*=.95
        }else{h.x=x;h.z=z}
    }
    o.position.set(q.x+h.x,.018+h.lift,q.z+h.z)
    o.rotation.set(0,heading+h.angle,h.lift*.32,'YXZ')
    if(h.time>4.5){a.bump=null;o.rotation.set(0,heading,0);o.position.set(q.x,.018,q.z)}
}
function chassisStep(dt){
    auto.slide*=exp(-dt*3.97);auto.spin*=exp(-dt*4.3)
    auto.bounce+=dt*auto.rise
    auto.rise-=dt*13.4
    if(auto.bounce<=0){auto.bounce=0;auto.rise=auto.rise< -1.16?-auto.rise*.19:0}
}
function cityImpact(hit){
    auto.slide=clip(auto.slide+hit.lateral,-6,6)
    auto.spin=clip(auto.spin+hit.turn,-1,1)
    if(hit.peak>2.5){
        auto.rise=max(auto.rise,min(3.21,(hit.peak-2.5)*.117))
        auto.pitchRate-=min(.16,hit.peak*.012)
        if(task)task.damage++
        tone(74,.18,.24,'triangle',0,.33)
        tone(143,.11,.08,'sawtooth',.015,.28)
        if(task)notify('Столкновение · смена продолжается',true)
    }
}
// Each pedestrian keeps its own walking phase. Impact and recovery advance in simulation time.
function footTraffic(world,walkers){
    let nearby=[]
    function tick(dt,p){
        nearby.length=0
        for(const a of walkers){
            if(a.offer&&!a.fall&&!a.rejoin){
                const o=a.offer,dx=p.x-a.x,dz=p.z-a.z,d2=dx*dx+dz*dz
                if(d2>=65**2)continue
                o.moving=d2>7.5**2&&o.stride
                if(o.moving){
                    const b=a.street[o.k],c=a.street[o.k+1]
                    o.walk+=dt*.91
                    const t=.5-.5*cos(o.walk)
                    o.x=mix(b.x,c.x,t);o.z=mix(b.z,c.z,t)
                    a.gait=(a.gait||0)+dt*a.speed
                    a.yaw=atan2(c.x-b.x,c.z-b.z)+(sin(o.walk)<0?pi:0)
                }else a.yaw=atan2(dx,dz)
                a.x=o.x;a.z=o.z;a.height=.105;a.lean=0
                nearby.push(a)
                continue
            }
            const path=a.street,last=path.length-1
            if(abs(path[0].x-p.x)>last*3.6+65||abs(path[0].z-p.z)>last*3.6+65){
                a.fall=null;continue
            }
            if(!a.fall&&!a.rejoin)a.travel=(a.travel||0)+dt*a.speed
            const travel=a.travel||0,arc=(travel*.31+a.id*.64*last)%(last*2)
            const f=arc<=last?arc:2*last-arc,i=min(last-1,floor(f)),b=path[i],c=path[i+1]
            a.x=mix(b.x,c.x,f-i);a.z=mix(b.z,c.z,f-i)
            a.yaw=atan2(c.x-b.x,c.z-b.z)+(arc>last?pi:0)
            if(a.offer){a.x=a.offer.x;a.z=a.offer.z}
            a.height=.105;a.lean=0
            if(a.fall)fallTick(a,dt)
            else if(a.rejoin){
                const r=a.rejoin,d=hypot(r.x,r.z),step=dt*a.speed
                if(d<=step+.02)a.rejoin=null
                else{
                    r.x*=1-step/d;r.z*=1-step/d;a.x+=r.x;a.z+=r.z
                    a.yaw=atan2(-r.x,-r.z)
                    a.gait=(a.gait||0)+step
                }
            }
            if((a.x-p.x)**2+(a.z-p.z)**2<65**2)nearby.push(a)
        }
    }
    function hit(x,z,yaw,w,d,speed){
        if(abs(speed)<.8)return 0
        const u=cos(yaw),v=sin(yaw),dir=sign(speed)
        let count=0
        for(const a of nearby){
            if(a.fall)continue
            const dx=a.x-x,dz=a.z-z,side=dx*u+dz*v
            if(abs(side)>w+.23||abs(dx*v-dz*u)>d+.24)continue
            const skew=clip(side/(w+.2),-1,1)*.84,angle=yaw+skew*dir,s=min(abs(speed),28)
            a.rejoin=null
            a.fall=beginFall(a,angle+(dir<0?pi:0),s,skew,world.userData.impacts)
            count++
        }
        return count
    }
    return {tick,hit,walkers}
}

// Particle indices 0..15 match the MakeHuman hierarchy. End sites resolve the head, hands and feet.
const bodyMotion=Object.freeze([{"points":[[0.0,1.0055,-0.06708],[0.0,1.182,-0.01898],[0.0,1.60117,0.01247],[0.0,1.69536,0.04322],[0.19288,1.49149,0.0146],[0.36552,1.30071,0.02238],[0.49495,1.17815,0.20468],[0.12087,0.99651,-0.00407],[0.1618,0.57489,0.0303],[0.19344,0.10062,0.00678],[-0.19288,1.49149,0.0146],[-0.36552,1.30071,0.02238],[-0.49495,1.17815,0.20468],[-0.12087,0.99651,-0.00407],[-0.1618,0.57489,0.0303],[-0.19344,0.10062,0.00678],[0.0,1.799405,0.022411],[0.540438,1.08915,0.308574],[-0.540438,1.08915,0.308574],[0.190093,0.043699,0.184252],[-0.190093,0.043699,0.184252],[0.203242,0.043699,-0.014798],[-0.204687,0.043699,-0.016177]],"radii":[0.16647,0.16127,0.10925,0.11445,0.10613,0.07179,0.05827,0.13214,0.09988,0.07595,0.10613,0.07179,0.05827,0.13214,0.09988,0.07595,0.09988,0.0541,0.0541,0.04474,0.04474,0.04266,0.04266],"walk":[[-91,-672,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1194,978,-2515,9555,2841,1153,-1242,9437,187,-394,316,9985,-2852,-276,6,9581,1911,147,-394,9807,78,1084,560,9925,-616,660,2508,9638,1969,-874,810,9732,187,394,-316,9985,-471,105,729,9962,3440,-218,-223,9385,-1893,-10,-444,9809],[-17,-707,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1185,971,-2488,9564,2883,1142,-1279,9421,187,-394,323,9985,-2830,-274,4,9587,2135,164,-428,9759,16,1063,600,9925,-636,674,2416,9659,1965,-847,826,9733,187,394,-323,9985,-435,101,719,9964,3908,-250,-212,9199,-1832,-18,-384,9823],[59,-684,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1125,917,-2485,9577,2891,1101,-1312,9419,187,-394,308,9986,-2758,-270,-29,9608,2564,195,-477,9652,-208,1013,643,9926,-592,631,2355,9680,1980,-810,861,9730,187,394,-308,9986,-455,101,696,9965,4364,-283,-162,8991,-1677,-48,-336,9853],[130,-609,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1019,820,-2504,9593,2862,1034,-1337,9432,185,-395,272,9987,-2536,-256,-116,9669,2709,202,-439,9614,-368,930,675,9927,-484,533,2325,9699,2017,-769,915,9721,185,395,-272,9987,-612,114,664,9958,4679,-309,-64,8832,-1575,-105,-310,9870],[193,-501,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,873,686,-2537,9609,2795,949,-1347,9459,183,-396,219,9988,-2236,-236,-229,9741,2602,190,-339,9648,-512,814,701,9929,-320,384,2323,9714,2079,-731,985,9704,183,396,-219,9988,-1013,149,622,9928,4853,-328,81,8737,-1644,-207,-313,9857],[243,-391,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,690,520,-2575,9624,2695,859,-1336,9498,181,-397,151,9989,-1909,-214,-346,9808,2439,174,-227,9694,-701,676,719,9926,-108,193,2340,9720,2169,-709,1063,9678,181,397,-151,9989,-1553,196,551,9861,4898,-339,253,8708,-1770,-348,-342,9830],[276,-306,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,480,328,-2606,9637,2569,782,-1298,9545,177,-399,73,9990,-1589,-191,-454,9861,2274,158,-120,9736,-868,530,721,9922,135,-26,2366,9715,2283,-713,1142,9642,177,399,-73,9990,-2062,236,444,9772,4812,-342,421,8749,-1806,-505,-383,9815],[290,-271,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,253,122,-2621,9646,2431,732,-1234,9593,174,-400,-9,9990,-1287,-169,-546,9900,2138,144,-25,9768,-1040,385,707,9913,390,-255,2391,9699,2414,-750,1210,9599,174,400,9,9990,-2535,271,311,9665,4621,-336,567,8844,-1752,-667,-435,9813],[284,-294,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,24,-85,-2616,9651,2297,716,-1150,9638,171,-402,-91,9990,-1051,-152,-617,9924,2148,141,50,9766,-1281,253,681,9891,633,-475,2411,9673,2547,-818,1258,9553,171,402,91,9990,-2913,297,171,9560,4254,-316,659,9020,-1620,-817,-492,9822],[260,-369,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-192,-280,-2593,9652,2180,733,-1055,9675,168,-403,-165,9989,-921,-144,-670,9934,2409,155,106,9704,-1555,153,638,9856,847,-667,2427,9641,2666,-909,1282,9509,168,403,165,9989,-3112,307,56,9498,3773,-286,681,9231,-1378,-937,-538,9846],[217,-477,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-379,-448,-2560,9649,2086,773,-961,9702,165,-404,-228,9988,-792,-135,-707,9943,2779,178,157,9603,-1762,84,580,9826,1016,-820,2445,9608,2758,-1005,1283,9473,165,404,228,9988,-3145,304,-14,9488,3170,-243,629,9460,-924,-1027,-557,9888],[160,-587,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-524,-577,-2528,9644,2016,824,-878,9720,163,-405,-275,9987,-608,-118,-725,9954,3104,197,201,9502,-1863,34,510,9812,1132,-924,2472,9579,2817,-1090,1267,9448,163,405,275,9987,-3017,291,-25,9529,2418,-186,500,9689,-324,-1078,-554,9921],[91,-672,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-616,-660,-2508,9638,1969,874,-810,9732,162,-405,-303,9986,-471,-105,-729,9962,3440,218,223,9385,-1893,10,444,9809,1194,-978,2515,9555,2841,-1153,1242,9437,162,405,303,9986,-2852,276,-6,9581,1911,-147,394,9807,78,-1084,-560,9925],[17,-707,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-648,-689,-2509,9634,1943,915,-764,9737,162,-405,-309,9986,-435,-101,-719,9964,3908,250,212,9199,-1832,18,384,9823,1200,-981,2577,9537,2832,-1187,1213,9439,162,405,309,9986,-2830,274,-4,9587,2135,-164,428,9759,16,-1063,-600,9925],[-59,-684,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-615,-660,-2535,9631,1936,942,-741,9737,163,-405,-294,9986,-455,-101,-696,9965,4364,283,162,8991,-1677,48,336,9853,1154,-936,2657,9525,2792,-1189,1183,9455,163,405,294,9986,-2758,270,29,9608,2564,-195,477,9652,-208,-1013,-643,9926],[-130,-609,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-515,-571,-2582,9630,1951,955,-743,9733,164,-404,-259,9987,-612,-114,-664,9958,4679,309,64,8832,-1575,105,310,9870,1058,-845,2750,9519,2725,-1163,1153,9481,164,404,259,9987,-2536,256,116,9669,2709,-202,439,9614,-368,-930,-675,9927],[-193,-501,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-350,-424,-2641,9629,1990,957,-770,9723,166,-403,-205,9988,-1013,-149,-622,9928,4853,328,-81,8737,-1644,207,313,9857,914,-712,2843,9517,2634,-1115,1120,9516,166,403,205,9988,-2236,236,229,9741,2602,-190,339,9648,-512,-814,-701,9929],[-243,-391,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-131,-229,-2697,9626,2057,955,-818,9705,169,-402,-137,9990,-1553,-196,-551,9861,4898,339,-253,8708,-1770,348,342,9830,728,-539,2922,9521,2524,-1057,1082,9557,169,402,137,9990,-1909,214,346,9808,2439,-174,227,9694,-701,-676,-719,9926],[-276,-306,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,125,1,-2737,9617,2152,959,-883,9678,172,-401,-59,9990,-2062,-236,-444,9772,4812,342,-421,8749,-1806,505,383,9815,507,-337,2971,9529,2405,-1000,1035,9599,172,401,59,9990,-1589,191,454,9861,2274,-158,120,9736,-868,-530,-721,9922],[-290,-271,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,394,244,-2749,9604,2272,977,-956,9642,176,-400,23,9990,-2535,-271,-311,9665,4621,336,-567,8844,-1752,667,435,9813,265,-119,2977,9542,2287,-955,982,9638,176,400,-23,9990,-1287,169,546,9900,2138,-144,25,9768,-1040,-385,-707,9913],[-284,-294,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,649,476,-2729,9587,2406,1011,-1029,9598,179,-398,105,9990,-2913,-297,-171,9560,4254,316,-659,9020,-1620,817,492,9822,22,100,2937,9559,2181,-925,926,9671,179,398,-105,9990,-1051,152,617,9924,2148,-141,-50,9766,-1281,-253,-681,9891],[-260,-369,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,869,677,-2683,9570,2542,1055,-1095,9551,182,-397,179,9989,-3112,-307,-56,9498,3773,286,-681,9231,-1378,937,538,9846,-204,301,2854,9577,2095,-910,876,9696,182,397,-179,9989,-921,144,670,9934,2409,-155,-106,9704,-1555,-153,-638,9856],[-217,-477,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1037,832,-2623,9558,2666,1102,-1152,9505,184,-396,242,9988,-3145,-304,14,9488,3170,243,-629,9460,-924,1027,557,9888,-393,468,2743,9597,2032,-901,837,9714,184,396,-242,9988,-792,135,707,9943,2779,-178,-157,9603,-1762,-84,-580,9826],[-160,-587,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1146,932,-2563,9553,2767,1138,-1200,9466,186,-395,289,9986,-3017,-291,25,9529,2418,186,-500,9689,-324,1078,554,9921,-534,590,2622,9617,1991,-891,815,9725,186,395,-289,9986,-608,118,725,9954,3104,-197,-201,9502,-1863,-34,-510,9812]]},{"points":[[0.0,0.96883,-0.06612],[0.0,1.1417,-0.01668],[0.0,1.55736,0.01479],[0.0,1.65485,0.04703],[0.19191,1.45003,0.0205],[0.36259,1.25564,0.0201],[0.49694,1.12796,0.2096],[0.11347,0.97137,-0.00393],[0.15655,0.53957,0.03114],[0.19883,0.09084,0.01699],[-0.19191,1.45003,0.0205],[-0.36259,1.25564,0.0201],[-0.49694,1.12796,0.2096],[-0.11347,0.97137,-0.00393],[-0.15655,0.53957,0.03114],[-0.19883,0.09084,0.01699],[0.0,1.756311,0.026738],[0.544304,1.035684,0.317728],[-0.544304,1.035684,0.317728],[0.196107,0.042613,0.187644],[-0.196107,0.042613,0.187644],[0.210941,0.042613,-0.008108],[-0.211098,0.042613,-0.00772]],"radii":[0.16234,0.15726,0.10653,0.11161,0.10349,0.07001,0.05682,0.12886,0.0974,0.07407,0.10349,0.07001,0.05682,0.12886,0.0974,0.07407,0.0974,0.05276,0.05276,0.04363,0.04363,0.0416,0.0416],"walk":[[-99,-655,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1121,989,-2421,9587,3010,1241,-1298,9366,188,-394,342,9985,-2749,-275,-6,9611,1702,174,-443,9843,175,1061,639,9921,-865,755,2422,9634,2107,-945,857,9692,188,394,-342,9985,-413,99,717,9965,3533,-329,-132,9348,-2056,87,-540,9771],[-18,-690,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1113,982,-2394,9595,3052,1231,-1335,9348,188,-394,349,9984,-2749,-275,-7,9611,1983,202,-489,9787,77,1035,688,9922,-885,773,2329,9654,2102,-918,872,9694,188,394,-349,9984,-353,92,701,9969,3985,-371,-131,9163,-2004,96,-474,9785],[64,-667,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1050,926,-2392,9608,3059,1188,-1369,9347,188,-394,333,9985,-2707,-273,-37,9623,2498,253,-555,9664,-205,977,742,9922,-836,729,2268,9676,2116,-880,907,9691,188,394,-333,9985,-351,89,670,9971,4429,-414,-92,8956,-1858,82,-421,9816],[141,-594,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,935,826,-2414,9624,3028,1116,-1395,9362,186,-395,295,9986,-2502,-260,-123,9678,2693,270,-528,9612,-401,889,782,9922,-719,626,2241,9699,2152,-836,963,9682,186,395,-295,9986,-500,101,634,9967,4741,-447,-3,8794,-1763,36,-392,9836],[209,-489,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,774,685,-2452,9639,2958,1024,-1408,9393,184,-396,236,9988,-2215,-240,-237,9746,2618,260,-438,9638,-564,772,815,9921,-539,469,2243,9719,2213,-794,1034,9664,184,396,-236,9988,-906,138,592,9940,4921,-468,137,8691,-1835,-61,-391,9822],[263,-381,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,573,509,-2495,9653,2852,926,-1398,9437,181,-397,163,9989,-1899,-218,-355,9809,2483,244,-333,9678,-769,634,837,9915,-307,265,2264,9732,2304,-767,1116,9636,181,397,-163,9989,-1462,188,522,9877,4975,-478,308,8656,-1954,-204,-414,9796],[299,-299,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,341,304,-2531,9664,2719,842,-1361,9489,178,-399,78,9990,-1588,-196,-463,9860,2344,228,-231,9716,-952,487,842,9907,-41,31,2293,9734,2422,-769,1199,9597,178,399,-78,9990,-1988,232,419,9789,4890,-476,478,8697,-1975,-369,-452,9786],[314,-264,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,89,83,-2549,9669,2574,788,-1294,9543,174,-400,-11,9990,-1293,-174,-554,9899,2231,215,-139,9745,-1138,341,830,9894,238,-214,2318,9722,2559,-807,1270,9549,174,400,11,9990,-2474,270,289,9681,4690,-462,628,8798,-1897,-545,-501,9790],[308,-287,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,-165,-140,-2545,9668,2435,772,-1206,9593,171,-402,-99,9990,-1059,-156,-625,9923,2258,215,-64,9739,-1394,203,802,9868,506,-449,2336,9700,2699,-881,1320,9497,171,402,99,9990,-2861,298,153,9576,4297,-428,724,8990,-1729,-714,-559,9808],[281,-360,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-404,-349,-2519,9663,2315,792,-1108,9633,167,-403,-180,9989,-919,-147,-676,9934,2526,238,-4,9673,-1683,93,756,9828,741,-655,2347,9670,2825,-978,1344,9448,167,403,180,9989,-3062,309,42,9515,3778,-380,749,9221,-1444,-855,-607,9839],[235,-465,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-609,-529,-2482,9653,2221,836,-1011,9662,165,-404,-248,9987,-773,-135,-709,9944,2893,271,53,9568,-1905,11,690,9793,926,-818,2360,9639,2923,-1082,1343,9407,165,404,248,9987,-3088,306,-22,9506,3120,-316,696,9470,-942,-967,-631,9888],[173,-573,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-766,-667,-2446,9643,2152,892,-925,9681,163,-405,-298,9986,-570,-115,-721,9957,3210,299,103,9465,-2018,-50,613,9775,1054,-930,2382,9610,2985,-1174,1325,9379,163,405,298,9986,-2939,291,-23,9554,2283,-233,559,9717,-277,-1041,-631,9922],[99,-655,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-865,-755,-2422,9634,2107,945,-857,9692,161,-405,-328,9985,-413,-99,-717,9965,3533,329,132,9348,-2056,-87,540,9771,1121,-989,2421,9587,3010,-1241,1298,9366,161,405,328,9985,-2749,275,6,9611,1702,-174,443,9843,175,-1061,-639,9921],[18,-690,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-899,-785,-2422,9629,2081,987,-811,9697,161,-406,-335,9985,-353,-92,-701,9969,3985,371,131,9163,-2004,-96,474,9785,1128,-995,2481,9570,3001,-1276,1268,9368,161,406,335,9985,-2749,275,7,9611,1983,-202,489,9787,77,-1035,-688,9922],[-64,-667,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-863,-752,-2448,9628,2075,1013,-789,9698,162,-405,-319,9985,-351,-89,-670,9971,4429,414,92,8956,-1858,-82,421,9816,1078,-951,2563,9559,2961,-1276,1240,9384,162,405,319,9985,-2707,273,37,9623,2498,-253,555,9664,-205,-977,-742,9922],[-141,-594,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-753,-656,-2498,9631,2090,1023,-793,9693,163,-405,-281,9987,-500,-101,-634,9967,4741,447,3,8794,-1763,-36,392,9836,972,-859,2658,9553,2893,-1245,1212,9413,163,405,281,9987,-2502,260,123,9678,2693,-270,528,9612,-401,-889,-782,9922],[-209,-489,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-574,-499,-2562,9636,2129,1021,-822,9682,166,-404,-222,9988,-906,-138,-592,9940,4921,468,-137,8691,-1835,61,391,9822,814,-721,2757,9551,2798,-1191,1181,9453,166,404,222,9988,-2215,240,237,9746,2618,-260,438,9638,-564,-772,-815,9921],[-263,-381,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-336,-290,-2623,9640,2197,1016,-873,9663,169,-403,-149,9989,-1462,-188,-522,9877,4975,478,-308,8656,-1954,204,414,9796,608,-540,2842,9553,2684,-1125,1144,9499,169,403,149,9989,-1899,218,355,9809,2483,-244,333,9678,-769,-634,-837,9915],[-299,-299,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,-56,-44,-2665,9638,2295,1018,-941,9634,172,-401,-64,9990,-1988,-232,-419,9789,4890,476,-478,8697,-1975,369,452,9786,364,-325,2896,9559,2558,-1062,1098,9546,172,401,64,9990,-1588,196,463,9860,2344,-228,231,9716,-952,-487,-842,9907],[-314,-264,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,238,215,-2676,9630,2420,1037,-1017,9593,176,-400,25,9990,-2474,-270,-289,9681,4690,462,-628,8798,-1897,545,501,9790,97,-91,2906,9568,2433,-1013,1043,9590,176,400,-25,9990,-1293,174,554,9899,2231,-215,139,9745,-1138,-341,-830,9894],[-308,-287,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,519,461,-2653,9617,2561,1075,-1092,9544,179,-398,113,9990,-2861,-298,-153,9576,4297,428,-724,8990,-1729,714,559,9808,-171,145,2866,9578,2323,-983,984,9626,179,398,-113,9990,-1059,156,625,9923,2258,-215,64,9739,-1394,-203,-802,9868],[-281,-360,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,761,674,-2602,9602,2703,1126,-1157,9491,182,-396,194,9989,-3062,-309,-42,9515,3778,380,-749,9221,-1444,855,607,9839,-419,362,2781,9590,2234,-970,930,9654,182,396,-194,9989,-919,147,676,9934,2526,-238,4,9673,-1683,-93,-756,9828],[-235,-465,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,946,836,-2536,9590,2831,1180,-1212,9441,185,-395,262,9987,-3088,-306,22,9506,3120,316,-696,9470,-942,967,631,9888,-626,544,2665,9603,2170,-965,888,9673,185,395,-262,9987,-773,135,709,9944,2893,-271,-53,9568,-1905,-11,-690,9793],[-173,-573,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1066,941,-2472,9585,2935,1222,-1258,9397,187,-394,312,9986,-2939,-291,23,9554,2283,233,-559,9717,-277,1041,631,9922,-777,677,2540,9617,2129,-959,863,9685,187,394,-312,9986,-570,115,721,9957,3210,-299,-103,9465,-2018,50,-613,9775]]},{"points":[[0.0,0.89513,-0.0646],[0.0,1.03813,0.0008],[0.0,1.44798,0.00755],[0.0,1.56223,0.05021],[0.16477,1.35881,0.02974],[0.33239,1.17882,0.03613],[0.45013,1.0525,0.18286],[0.10116,0.88126,0.01909],[0.14211,0.48789,0.05074],[0.1808,0.08603,0.03041],[-0.16477,1.35881,0.02974],[-0.33239,1.17882,0.03613],[-0.45013,1.0525,0.18286],[-0.10116,0.88126,0.01909],[-0.14211,0.48789,0.05074],[-0.1808,0.08603,0.03041],[0.0,1.658298,0.030997],[0.493172,0.964125,0.268829],[-0.493172,0.964125,0.268829],[0.180851,0.040348,0.18207],[-0.180851,0.040348,0.18207],[0.189705,0.040348,0.010786],[-0.190749,0.040348,0.011088]],"radii":[0.15371,0.1489,0.10087,0.10567,0.09799,0.06629,0.0538,0.12201,0.09222,0.07013,0.09799,0.06629,0.0538,0.12201,0.09222,0.07013,0.09222,0.04996,0.04996,0.04131,0.04131,0.03939,0.03939],"walk":[[-107,-620,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1303,1123,-2543,9517,2465,1089,-1040,9574,189,-393,368,9984,-2782,-287,36,9601,1495,164,-402,9878,427,1069,583,9916,-787,823,2535,9606,1503,-741,568,9842,189,393,-368,9984,-170,75,717,9973,3372,-317,-152,9408,-2125,108,-529,9757],[-20,-653,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1296,1118,-2515,9526,2507,1084,-1078,9559,189,-393,375,9983,-2806,-289,33,9594,1846,201,-464,9815,281,1040,644,9921,-809,840,2441,9627,1498,-717,585,9844,189,393,-375,9983,-64,62,687,9976,3794,-357,-154,9244,-2084,128,-453,9769],[68,-632,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1231,1057,-2515,9542,2511,1044,-1116,9558,189,-393,358,9984,-2783,-290,-2,9601,2451,264,-549,9676,-75,977,714,9926,-757,790,2382,9650,1509,-681,625,9842,189,393,-358,9984,-27,55,644,9979,4223,-401,-119,9055,-1950,130,-392,9799],[152,-562,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1113,947,-2541,9561,2474,972,-1148,9572,187,-394,317,9985,-2575,-276,-98,9658,2691,286,-532,9612,-323,887,768,9926,-635,675,2361,9673,1542,-639,687,9836,187,394,-317,9985,-179,67,598,9980,4557,-437,-33,8891,-1871,99,-356,9816],[225,-463,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,946,790,-2584,9581,2394,875,-1168,9599,185,-395,254,9987,-2277,-255,-225,9731,2635,276,-444,9632,-518,773,813,9923,-446,499,2370,9692,1601,-600,768,9823,185,395,-254,9987,-644,111,553,9963,4806,-468,106,8756,-1960,9,-348,9800],[283,-361,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,736,592,-2632,9601,2276,770,-1163,9637,182,-397,175,9989,-1945,-231,-356,9800,2509,259,-338,9671,-750,636,844,9916,-202,273,2399,9702,1693,-578,861,9801,182,397,-175,9989,-1288,173,481,9904,4939,-490,281,8677,-2081,-133,-364,9773],[321,-283,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,490,361,-2672,9617,2129,676,-1126,9682,178,-398,84,9990,-1614,-206,-474,9855,2370,240,-233,9709,-954,490,855,9905,80,12,2433,9699,1816,-585,954,9770,178,398,-84,9990,-1901,228,372,9808,4912,-496,457,8684,-2082,-304,-396,9768],[338,-250,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,222,111,-2691,9628,1972,612,-1055,9727,174,-400,-12,9990,-1294,-181,-574,9898,2248,223,-137,9741,-1155,344,847,9891,375,-261,2460,9682,1963,-631,1032,9731,174,400,12,9990,-2464,275,235,9685,4744,-488,613,8768,-1963,-489,-441,9783],[332,-271,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,-48,-140,-2683,9632,1825,588,-958,9768,170,-402,-107,9990,-1027,-159,-649,9925,2257,220,-58,9739,-1425,206,819,9862,657,-524,2477,9652,2116,-713,1084,9687,170,402,107,9990,-2910,310,91,9562,4352,-455,715,8963,-1733,-675,-496,9813],[303,-341,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-301,-375,-2652,9630,1702,602,-848,9799,167,-403,-194,9989,-847,-145,-701,9938,2499,240,6,9680,-1728,93,769,9819,904,-753,2484,9615,2256,-819,1105,9645,167,403,194,9989,-3139,325,-23,9489,3801,-403,740,9211,-1382,-832,-544,9854],[253,-440,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-518,-575,-2607,9623,1609,641,-739,9821,164,-404,-267,9987,-648,-126,-730,9951,2829,269,67,9587,-1962,7,698,9781,1098,-934,2491,9577,2364,-929,1098,9609,164,404,267,9987,-3169,323,-85,9479,3085,-331,682,9482,-813,-958,-569,9904],[186,-542,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-683,-727,-2564,9614,1544,692,-644,9835,162,-405,-322,9985,-383,-99,-733,9965,3095,292,120,9504,-2082,-62,612,9761,1232,-1058,2508,9543,2435,-1023,1073,9585,162,405,322,9985,-3000,306,-78,9534,2155,-234,532,9748,-74,-1044,-571,9929],[107,-620,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-787,-823,-2535,9606,1503,741,-568,9842,160,-406,-354,9984,-170,-75,-717,9973,3372,317,152,9408,-2125,-108,529,9757,1303,-1123,2543,9517,2465,-1089,1040,9574,160,406,354,9984,-2782,287,-36,9601,1495,-164,402,9878,427,-1069,-583,9916],[20,-653,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-822,-855,-2533,9601,1481,779,-518,9845,160,-406,-361,9984,-64,-62,-687,9976,3794,357,154,9244,-2084,-128,453,9769,1312,-1129,2602,9499,2458,-1121,1007,9575,160,406,361,9984,-2806,289,-33,9594,1846,-201,464,9815,281,-1040,-644,9921],[-68,-632,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-782,-820,-2560,9600,1477,801,-495,9845,161,-406,-344,9985,-27,-55,-644,9979,4223,401,119,9055,-1950,-130,392,9799,1261,-1079,2684,9489,2416,-1116,978,9590,161,406,344,9985,-2783,290,2,9601,2451,-264,549,9676,-75,-977,-714,9926],[-152,-562,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-667,-714,-2615,9602,1492,808,-501,9842,162,-405,-303,9986,-179,-67,-598,9980,4557,437,33,8891,-1871,-99,356,9816,1153,-975,2783,9486,2343,-1078,952,9615,162,405,303,9986,-2575,276,98,9658,2691,-286,532,9612,-323,-887,-768,9926],[-225,-463,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-479,-541,-2686,9605,1531,805,-535,9835,165,-404,-240,9988,-644,-111,-553,9963,4806,468,-106,8756,-1960,-9,348,9800,989,-819,2886,9488,2240,-1015,924,9649,165,404,240,9988,-2277,255,225,9731,2635,-276,444,9632,-518,-773,-813,9923],[-283,-361,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-227,-309,-2755,9605,1600,800,-595,9821,168,-403,-161,9989,-1288,-173,-481,9904,4939,490,-281,8677,-2081,133,364,9773,774,-615,2977,9495,2115,-940,888,9688,168,403,161,9989,-1945,231,356,9800,2509,-259,338,9671,-750,-636,-844,9916],[-321,-283,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,68,-36,-2803,9599,1702,806,-672,9798,172,-401,-70,9990,-1901,-228,-372,9808,4912,496,-457,8684,-2082,304,396,9768,516,-373,3035,9507,1977,-867,840,9728,172,401,70,9990,-1614,206,474,9855,2370,-240,233,9709,-954,-490,-855,9905],[-338,-250,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,378,252,-2817,9584,1835,832,-756,9766,176,-399,26,9990,-2464,-275,-235,9685,4744,488,-613,8768,-1963,489,441,9783,233,-109,3046,9521,1842,-810,781,9764,176,399,-26,9990,-1294,181,574,9898,2248,-223,137,9741,-1155,-344,-847,9891],[-332,-271,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,674,528,-2793,9564,1986,881,-835,9725,179,-398,121,9990,-2910,-310,-91,9562,4352,455,-715,8963,-1733,675,496,9813,-52,155,3002,9537,1724,-776,715,9794,179,398,-121,9990,-1027,159,649,9925,2257,-220,58,9739,-1425,-206,-819,9862],[-303,-341,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,927,766,-2738,9542,2139,945,-903,9681,183,-396,208,9988,-3139,-325,23,9489,3801,403,-740,9211,-1382,832,544,9854,-315,396,2911,9553,1632,-761,654,9815,183,396,-208,9988,-847,145,701,9938,2499,-240,-6,9680,-1728,-93,-769,9819],[-253,-440,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1120,949,-2666,9526,2276,1010,-957,9638,186,-395,281,9987,-3169,-323,85,9479,3085,331,-682,9482,-813,958,569,9904,-534,596,2789,9570,1567,-757,605,9829,186,395,-281,9987,-648,126,730,9951,2829,-269,-67,9587,-1962,-7,-698,9781],[-186,-542,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1245,1068,-2597,9517,2387,1062,-1001,9601,188,-394,336,9985,-3000,-306,78,9534,2155,234,-532,9748,-74,1044,571,9929,-694,741,2657,9587,1525,-753,576,9837,188,394,-336,9985,-383,99,733,9965,3095,-292,-120,9504,-2082,62,-612,9761]]},{"points":[[0.0,0.89207,-0.06019],[0.0,1.03696,0.00133],[0.0,1.42752,0.01979],[0.0,1.53209,0.06147],[0.16167,1.34254,0.04041],[0.32389,1.1685,0.05028],[0.4393,1.04734,0.19544],[0.10054,0.87817,0.02059],[0.13895,0.48827,0.05174],[0.18578,0.08768,0.0306],[-0.16167,1.34254,0.04041],[-0.32389,1.1685,0.05028],[-0.4393,1.04734,0.19544],[-0.10054,0.87817,0.02059],[-0.13895,0.48827,0.05174],[-0.18578,0.08768,0.0306],[0.0,1.626585,0.042571],[0.481438,0.962116,0.281138],[-0.481438,0.962116,0.281138],[0.182313,0.039688,0.180853],[-0.182313,0.039688,0.180853],[0.194472,0.039688,0.015142],[-0.194472,0.039688,0.015142]],"radii":[0.15119,0.14647,0.09922,0.10394,0.09638,0.0652,0.05292,0.12001,0.09071,0.06898,0.09638,0.0652,0.05292,0.12001,0.09071,0.06898,0.09071,0.04914,0.04914,0.04063,0.04063,0.03874,0.03874],"walk":[[-114,-610,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1448,1206,-2527,9490,2484,1094,-1062,9566,190,-393,393,9983,-2879,-277,87,9572,1952,261,-611,9785,42,1010,712,9923,-788,877,2512,9607,1485,-722,578,9846,190,393,-393,9983,-380,94,714,9967,3502,-407,-46,9358,-2062,160,-636,9763],[-21,-642,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1442,1202,-2498,9499,2526,1090,-1099,9551,191,-393,402,9982,-2857,-276,69,9579,2194,291,-646,9731,-41,980,772,9922,-811,893,2416,9629,1479,-698,593,9847,191,393,-402,9982,-312,85,682,9971,3954,-459,-54,9173,-2017,184,-555,9777],[73,-621,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1375,1140,-2500,9516,2530,1048,-1137,9550,190,-393,383,9983,-2778,-272,17,9603,2641,345,-691,9614,-294,912,834,9919,-756,839,2359,9652,1491,-661,633,9846,190,393,-383,9983,-304,81,633,9975,4400,-513,-24,8965,-1879,191,-489,9808],[163,-553,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1251,1023,-2529,9539,2491,970,-1171,9565,188,-394,339,9985,-2550,-258,-88,9665,2794,361,-654,9572,-471,824,885,9915,-625,716,2342,9675,1523,-615,697,9840,188,394,-339,9985,-453,91,578,9973,4718,-554,56,8800,-1788,169,-447,9827],[241,-455,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,1074,855,-2577,9564,2408,866,-1192,9593,185,-395,272,9987,-2251,-239,-218,9738,2692,344,-560,9608,-619,714,929,9912,-424,529,2358,9694,1582,-572,780,9827,185,395,-272,9987,-868,127,521,9948,4908,-584,188,8691,-1861,91,-431,9815],[303,-355,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,849,642,-2630,9589,2283,751,-1189,9634,182,-397,187,9989,-1925,-218,-350,9804,2532,320,-452,9658,-808,582,960,9904,-163,287,2393,9704,1675,-545,877,9805,182,397,-187,9989,-1438,177,442,9885,4974,-600,352,8647,-1979,-40,-439,9792],[344,-278,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,585,394,-2672,9610,2128,648,-1151,9681,178,-398,89,9990,-1605,-196,-469,9857,2371,296,-347,9704,-975,440,972,9895,139,8,2432,9699,1803,-550,974,9772,178,398,-89,9990,-1979,222,333,9794,4902,-601,520,8680,-1999,-203,-465,9785],[362,-246,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,296,124,-2692,9626,1963,579,-1077,9729,174,-400,-13,9990,-1304,-174,-569,9897,2240,275,-252,9739,-1147,297,964,9883,456,-285,2462,9677,1957,-599,1056,9731,174,400,13,9990,-2480,260,199,9682,4717,-587,672,8772,-1921,-383,-508,9793],[355,-267,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,4,-148,-2682,9633,1809,554,-976,9771,170,-402,-115,9990,-1061,-156,-643,9921,2253,273,-174,9738,-1394,159,935,9857,759,-567,2478,9642,2119,-688,1110,9685,170,402,115,9990,-2884,289,62,9571,4344,-549,780,8956,-1757,-568,-566,9812],[324,-335,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-268,-400,-2646,9632,1682,570,-861,9803,166,-404,-208,9988,-913,-146,-695,9933,2510,299,-109,9675,-1680,45,884,9818,1023,-812,2482,9599,2266,-803,1131,9641,166,404,208,9988,-3101,302,-49,9502,3850,-494,825,9179,-1484,-730,-623,9843],[271,-433,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-501,-614,-2595,9625,1588,615,-750,9825,163,-405,-287,9986,-758,-133,-725,9944,2871,338,-46,9573,-1902,-44,810,9784,1230,-1006,2484,9555,2380,-922,1123,9604,163,405,287,9986,-3148,301,-113,9486,3230,-420,800,9421,-1000,-867,-662,9890],[199,-534,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-678,-776,-2545,9616,1525,670,-653,9839,161,-406,-345,9985,-546,-112,-729,9958,3182,371,11,9473,-2018,-112,723,9767,1372,-1138,2496,9518,2452,-1023,1096,9578,161,406,345,9985,-3034,290,-117,9524,2462,-325,699,9662,-371,-970,-684,9922],[114,-610,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-788,-877,-2512,9607,1485,722,-578,9846,159,-406,-379,9983,-380,-94,-714,9967,3502,407,46,9358,-2062,-160,636,9763,1448,-1206,2527,9490,2484,-1094,1062,9566,159,406,379,9983,-2879,277,-87,9572,1952,-261,611,9785,42,-1010,-712,9923],[21,-642,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-824,-910,-2507,9602,1463,761,-528,9849,159,-406,-388,9983,-312,-85,-682,9971,3954,459,54,9173,-2017,-184,555,9777,1459,-1213,2585,9472,2476,-1126,1029,9568,159,406,388,9983,-2857,276,-69,9579,2194,-291,646,9731,-41,-980,-772,9922],[-73,-621,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-781,-872,-2536,9602,1459,783,-506,9849,160,-406,-369,9984,-304,-81,-633,9975,4400,513,24,8965,-1879,-191,489,9808,1406,-1160,2668,9464,2433,-1119,1001,9583,160,406,369,9984,-2778,272,-17,9603,2641,-345,691,9614,-294,-912,-834,9919],[-163,-553,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-658,-760,-2595,9605,1473,787,-514,9846,161,-405,-325,9985,-453,-91,-578,9973,4718,554,-56,8800,-1788,-169,447,9827,1293,-1048,2770,9464,2357,-1076,976,9609,161,405,325,9985,-2550,258,88,9665,2794,-361,654,9572,-471,-824,-885,9915],[-241,-455,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-456,-577,-2672,9608,1511,780,-551,9839,164,-404,-258,9987,-868,-127,-521,9948,4908,584,-188,8691,-1861,-91,431,9815,1120,-881,2878,9470,2251,-1005,950,9645,164,404,258,9987,-2251,239,218,9738,2692,-344,560,9608,-619,-714,-929,9912],[-303,-355,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-187,-330,-2748,9607,1581,771,-613,9825,168,-403,-173,9989,-1438,-177,-442,9885,4974,600,-352,8647,-1979,40,439,9792,890,-661,2973,9483,2119,-921,916,9686,168,403,173,9989,-1925,218,350,9804,2532,-320,452,9658,-808,-582,-960,9904],[-344,-278,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,129,-38,-2802,9598,1687,775,-694,9802,172,-401,-75,9990,-1979,-222,-333,9794,4902,601,-520,8680,-1999,203,465,9785,614,-400,3035,9500,1973,-840,867,9729,172,401,75,9990,-1605,196,469,9857,2371,-296,347,9704,-975,-440,-972,9895],[-362,-246,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,462,271,-2819,9579,1826,803,-782,9768,176,-399,27,9990,-2480,-260,-199,9682,4717,587,-672,8772,-1921,383,508,9793,310,-116,3047,9519,1830,-779,805,9767,176,399,-27,9990,-1304,174,569,9897,2240,-275,252,9739,-1147,-297,-964,9883],[-355,-267,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,778,567,-2794,9553,1986,857,-863,9725,180,-398,129,9990,-2884,-289,-62,9571,4344,549,-780,8956,-1757,568,566,9812,2,168,3001,9538,1706,-744,735,9798,180,398,-129,9990,-1061,156,643,9921,2253,-273,174,9738,-1394,-159,-935,9857],[-324,-335,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,1048,822,-2735,9526,2146,929,-931,9678,183,-396,222,9988,-3101,-302,49,9502,3850,494,-825,9179,-1484,730,623,9843,-281,427,2904,9555,1611,-733,670,9819,183,396,-222,9988,-913,146,695,9933,2510,-299,109,9675,-1680,-45,-884,9818],[-271,-433,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1254,1018,-2658,9504,2289,1003,-983,9633,187,-395,301,9986,-3148,-301,113,9486,3230,420,-800,9421,-1000,867,662,9890,-517,639,2775,9572,1546,-733,618,9833,187,395,-301,9986,-758,133,725,9944,2871,-338,46,9573,-1902,44,-810,9784],[-199,-534,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1387,1146,-2584,9491,2404,1062,-1024,9594,189,-393,359,9984,-3034,-290,117,9524,2462,325,-699,9662,-371,970,684,9922,-688,791,2637,9589,1506,-732,586,9841,189,393,-359,9984,-546,112,729,9958,3182,-371,-11,9473,-2018,112,-723,9767]]},{"points":[[0.0,0.90556,-0.06745],[0.0,1.05158,0.00049],[0.0,1.472991,0.0034],[0.0,1.58037,0.04568],[0.16928,1.38223,0.02659],[0.34049,1.19581,0.03156],[0.46083,1.06587,0.18124],[0.10377,0.89203,0.01985],[0.14645,0.48746,0.05229],[0.18315,0.07429,0.03168],[-0.16928,1.38223,0.02659],[-0.34049,1.19581,0.03156],[-0.46083,1.06587,0.18124],[-0.10377,0.89203,0.01985],[-0.14645,0.48746,0.05229],[-0.18315,0.07429,0.03168],[0.0,1.678235,0.026107],[0.504815,0.974823,0.268458],[-0.504815,0.974823,0.268458],[0.180636,0.041103,0.183],[-0.180636,0.041103,0.183],[0.194714,0.041103,0.013938],[-0.195309,0.041103,0.014465]],"radii":[0.15658,0.15169,0.10276,0.10765,0.09982,0.06753,0.0548,0.12429,0.09395,0.07144,0.09982,0.06753,0.0548,0.12429,0.09395,0.07144,0.09395,0.05089,0.05089,0.04208,0.04208,0.04012,0.04012],"walk":[[-91,-632,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1135,974,-2548,9553,2426,1019,-1066,9588,187,-394,316,9985,-2817,-295,30,9590,1717,173,-409,9841,237,1075,574,9923,-665,679,2545,9624,1549,-719,621,9833,187,394,-316,9985,-282,88,724,9969,3449,-297,-181,9380,-2095,75,-498,9765],[-17,-665,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1126,967,-2522,9562,2467,1011,-1106,9574,187,-394,323,9985,-2814,-295,29,9591,2008,201,-457,9784,126,1047,623,9925,-684,694,2453,9645,1544,-694,639,9835,187,394,-323,9985,-196,77,706,9973,3889,-337,-179,9205,-2054,85,-433,9777],[59,-643,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1067,913,-2519,9575,2472,974,-1142,9573,187,-394,308,9986,-2762,-292,-4,9607,2532,251,-524,9657,-177,985,678,9927,-640,651,2392,9667,1556,-661,677,9833,187,394,-308,9986,-174,72,674,9976,4329,-378,-137,9005,-1920,75,-381,9806],[130,-573,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,961,815,-2538,9590,2440,911,-1171,9584,185,-395,272,9987,-2546,-276,-95,9666,2732,267,-497,9603,-390,896,720,9926,-533,553,2362,9687,1590,-625,736,9825,185,395,-272,9987,-323,85,637,9974,4653,-411,-47,8842,-1836,32,-352,9824],[193,-472,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,815,680,-2571,9605,2369,829,-1185,9607,183,-396,219,9988,-2250,-255,-215,9738,2656,256,-404,9629,-563,780,755,9925,-369,402,2360,9702,1649,-593,811,9812,183,396,-219,9988,-758,128,596,9953,4868,-437,97,8724,-1917,-65,-351,9808],[243,-367,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,634,513,-2610,9619,2265,742,-1177,9640,181,-397,151,9989,-1924,-230,-338,9805,2518,238,-296,9670,-775,643,781,9918,-159,209,2377,9710,1736,-577,895,9790,181,397,-151,9989,-1359,186,526,9891,4961,-454,273,8666,-2037,-209,-374,9781],[276,-288,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,425,320,-2641,9630,2136,664,-1141,9680,177,-399,73,9990,-1602,-205,-452,9858,2373,220,-190,9710,-963,498,788,9910,83,-12,2402,9707,1849,-586,978,9761,177,399,-73,9990,-1932,237,419,9800,4906,-458,448,8690,-2046,-375,-411,9773],[290,-255,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,199,112,-2657,9638,1997,611,-1075,9720,174,-400,-9,9990,-1295,-181,-550,9899,2249,205,-95,9741,-1152,353,779,9897,336,-243,2427,9692,1981,-626,1049,9725,174,400,9,9990,-2460,282,281,9684,4726,-450,602,8781,-1948,-552,-457,9782],[284,-276,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,-29,-97,-2653,9641,1864,590,-987,9757,171,-402,-91,9990,-1043,-160,-625,9925,2261,202,-17,9739,-1411,217,754,9869,578,-465,2446,9668,2116,-696,1097,9687,171,402,91,9990,-2884,315,137,9569,4341,-421,700,8971,-1750,-725,-510,9806],[260,-347,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-244,-294,-2630,9640,1749,599,-886,9788,168,-403,-165,9989,-880,-147,-681,9937,2512,221,45,9677,-1705,108,710,9827,790,-660,2462,9637,2239,-785,1118,9650,168,403,165,9989,-3106,329,19,9500,3818,-375,724,9206,-1437,-868,-553,9843],[217,-448,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-429,-464,-2597,9636,1658,631,-785,9810,165,-404,-228,9988,-705,-132,-716,9948,2858,249,102,9579,-1933,26,646,9790,958,-814,2479,9606,2336,-878,1116,9619,165,404,228,9988,-3145,328,-51,9487,3150,-313,668,9462,-908,-982,-572,9894],[160,-553,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-573,-595,-2565,9630,1592,675,-694,9825,164,-405,-275,9987,-469,-108,-729,9962,3149,272,153,9486,-2051,-36,571,9771,1074,-920,2506,9577,2399,-960,1095,9598,164,405,275,9987,-3003,312,-57,9533,2301,-231,527,9715,-222,-1056,-568,9925],[91,-632,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-665,-679,-2545,9624,1549,719,-621,9833,162,-405,-303,9986,-282,-88,-724,9969,3449,297,181,9380,-2095,-75,498,9765,1135,-974,2548,9553,2426,-1019,1066,9588,162,405,302,9986,-2817,295,-30,9590,1717,-173,409,9841,237,-1075,-574,9923],[17,-665,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-697,-708,-2546,9619,1526,756,-570,9837,162,-405,-309,9986,-196,-77,-706,9973,3889,337,179,9205,-2054,-85,433,9777,1141,-979,2610,9536,2419,-1049,1034,9590,162,405,309,9986,-2814,295,-29,9591,2008,-201,457,9784,126,-1047,-623,9925],[-59,-643,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-664,-678,-2572,9617,1522,781,-545,9838,163,-405,-294,9986,-174,-72,-674,9976,4329,378,137,9005,-1920,-75,381,9806,1095,-934,2690,9523,2380,-1049,1003,9603,163,405,294,9986,-2762,292,4,9607,2532,-251,524,9657,-177,-985,-678,9927],[-130,-573,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-564,-588,-2619,9617,1537,793,-547,9834,164,-404,-259,9987,-323,-85,-637,9974,4653,411,47,8842,-1836,-32,352,9824,999,-844,2783,9516,2313,-1022,972,9626,164,404,259,9987,-2546,276,95,9666,2732,-267,497,9603,-390,-896,-720,9926],[-193,-472,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-401,-439,-2677,9617,1576,797,-575,9826,166,-403,-205,9988,-758,-128,-596,9953,4868,437,-97,8724,-1917,65,351,9808,856,-709,2876,9513,2220,-974,940,9656,166,403,205,9988,-2250,255,215,9738,2656,-256,404,9629,-563,-780,-755,9925],[-243,-367,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-183,-241,-2734,9614,1641,798,-627,9812,169,-402,-137,9990,-1359,-186,-526,9891,4961,454,-273,8666,-2037,209,374,9781,670,-537,2956,9515,2108,-914,901,9691,169,402,137,9990,-1924,230,338,9805,2518,-238,296,9670,-775,-643,-781,9918],[-276,-288,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,71,-9,-2773,9607,1736,806,-695,9791,172,-401,-59,9990,-1932,-237,-419,9800,4906,458,-448,8690,-2046,375,411,9773,450,-333,3006,9521,1987,-856,854,9726,172,401,59,9990,-1602,205,452,9858,2373,-220,190,9710,-963,-498,-788,9910],[-290,-255,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,338,236,-2784,9596,1855,828,-772,9761,176,-400,23,9990,-2460,-282,-281,9684,4726,450,-602,8781,-1948,552,457,9782,210,-112,3013,9532,1868,-809,800,9758,176,400,-23,9990,-1295,181,550,9899,2249,-205,95,9741,-1152,-353,-779,9897],[-284,-276,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,593,471,-2763,9581,1989,866,-848,9725,179,-398,105,9990,-2884,-315,-137,9569,4341,421,-700,8971,-1750,725,510,9806,-32,109,2973,9547,1762,-776,743,9785,179,398,-105,9990,-1043,160,625,9925,2261,-202,17,9739,-1411,-217,-754,9869],[-260,-347,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,812,673,-2717,9566,2126,914,-916,9685,182,-397,179,9989,-3106,-329,-19,9500,3818,375,-724,9206,-1437,868,553,9843,-256,312,2890,9565,1677,-758,690,9805,182,397,-179,9989,-880,147,681,9937,2512,-221,-45,9677,-1705,-108,-710,9827],[-217,-448,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,979,828,-2656,9555,2250,963,-973,9647,184,-396,242,9988,-3145,-328,51,9487,3150,313,-668,9462,-908,982,572,9894,-444,482,2780,9583,1614,-747,649,9819,184,396,-242,9988,-705,132,716,9948,2858,-249,-102,9579,-1933,-26,-646,9790],[-160,-553,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1087,929,-2596,9551,2353,1001,-1023,9613,186,-395,289,9986,-3003,-312,57,9533,2301,231,-527,9715,-222,1056,568,9925,-583,607,2659,9603,1572,-736,625,9828,186,395,-289,9986,-469,108,729,9962,3149,-272,-153,9486,-2051,36,-571,9771]]},{"points":[[0.0,0.95101,-0.07704],[0.0,1.12787,-0.03207],[0.0,1.54328,0.00218],[0.0,1.64073,0.04383],[0.19273,1.43195,0.0054],[0.36512,1.24004,0.0103],[0.4969,1.11553,0.19576],[0.11747,0.94691,-0.01682],[0.16014,0.52452,0.01864],[0.19169,0.07676,0.0],[-0.19273,1.43195,0.0054],[-0.36512,1.24004,0.0103],[-0.4969,1.11553,0.19576],[-0.11747,0.94691,-0.01682],[-0.16014,0.52452,0.01864],[-0.19169,0.07676,0.0],[0.0,1.742416,0.023493],[0.542998,1.025021,0.301456],[-0.543042,1.024974,0.301345],[0.184417,0.042708,0.163294],[-0.183257,0.042708,0.162955],[0.199525,0.042708,-0.026722],[-0.190157,0.042708,-0.033303]],"radii":[0.1627,0.15761,0.10677,0.11185,0.10372,0.07016,0.05694,0.12914,0.09762,0.07423,0.10372,0.07016,0.05694,0.12914,0.09762,0.07423,0.09762,0.05288,0.05288,0.04372,0.04372,0.04169,0.04169],"walk":[[-99,-657,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1213,1026,-2478,9557,2918,1212,-1260,9404,188,-394,342,9985,-2713,-278,-42,9621,1450,114,-289,9889,407,1090,540,9917,-755,742,2473,9631,2009,-910,817,9720,188,394,-342,9985,-263,89,740,9969,3376,-228,-233,9407,-2032,11,-453,9781],[-18,-691,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1205,1020,-2450,9566,2961,1201,-1297,9387,188,-394,349,9984,-2736,-279,-37,9614,1786,140,-351,9832,278,1071,592,9921,-776,758,2380,9652,2005,-883,832,9722,188,394,-349,9984,-183,79,723,9972,3814,-259,-226,9238,-1981,12,-387,9794],[64,-669,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1143,964,-2449,9580,2968,1159,-1331,9385,188,-394,333,9985,-2720,-280,-61,9619,2375,186,-440,9702,-52,1025,652,9926,-727,713,2319,9674,2019,-845,867,9719,188,394,-333,9985,-168,75,694,9974,4252,-292,-181,9044,-1837,-9,-334,9824],[141,-595,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1029,862,-2471,9597,2937,1087,-1357,9400,186,-395,295,9986,-2520,-267,-146,9673,2607,201,-423,9643,-281,943,695,9927,-611,608,2293,9695,2055,-801,923,9710,186,395,-295,9986,-322,88,661,9973,4578,-319,-87,8885,-1748,-60,-305,9841],[209,-490,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,871,718,-2509,9614,2867,994,-1369,9430,184,-396,236,9988,-2227,-247,-262,9742,2547,193,-333,9662,-467,826,729,9928,-433,447,2296,9713,2117,-760,995,9693,184,396,-236,9988,-763,129,622,9951,4797,-340,59,8767,-1828,-163,-308,9825],[263,-382,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,672,538,-2551,9631,2760,896,-1360,9473,181,-397,163,9989,-1901,-224,-381,9808,2420,180,-227,9698,-693,687,752,9924,-203,241,2318,9723,2209,-734,1077,9666,181,397,-163,9989,-1367,185,555,9889,4895,-355,238,8709,-1950,-310,-337,9797],[299,-299,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,442,331,-2587,9644,2626,811,-1322,9524,178,-399,78,9990,-1576,-200,-491,9861,2283,166,-123,9734,-892,540,757,9917,62,5,2347,9720,2328,-736,1160,9628,178,399,-78,9990,-1940,234,449,9797,4842,-358,413,8733,-1962,-476,-379,9787],[314,-265,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,192,106,-2604,9652,2480,756,-1255,9576,174,-400,-11,9990,-1265,-177,-583,9901,2164,154,-28,9762,-1090,393,744,9905,339,-244,2373,9705,2466,-775,1232,9581,174,400,11,9990,-2466,276,314,9682,4658,-352,565,8824,-1863,-649,-430,9794],[308,-287,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,-60,-120,-2598,9656,2340,739,-1167,9624,171,-402,-99,9990,-1011,-157,-653,9926,2181,152,48,9758,-1356,258,716,9878,604,-482,2392,9679,2607,-850,1282,9531,171,402,99,9990,-2883,306,173,9569,4264,-328,656,9016,-1662,-811,-487,9815],[281,-361,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-297,-332,-2572,9653,2219,758,-1068,9662,167,-403,-180,9989,-852,-145,-704,9938,2437,167,106,9696,-1653,154,670,9839,836,-690,2404,9646,2733,-948,1306,9483,167,403,180,9989,-3093,318,60,9504,3721,-290,668,9253,-1341,-940,-531,9851],[235,-466,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-500,-514,-2534,9647,2124,802,-971,9690,165,-404,-248,9987,-680,-130,-735,9949,2786,190,160,9601,-1879,79,604,9803,1020,-855,2416,9612,2831,-1052,1305,9443,165,404,248,9987,-3113,314,-2,9498,3020,-238,595,9512,-798,-1036,-547,9899],[173,-574,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-657,-654,-2497,9639,2055,857,-885,9709,163,-405,-298,9986,-447,-108,-746,9962,3076,208,207,9511,-1994,22,527,9785,1146,-968,2438,9581,2893,-1145,1287,9416,163,405,298,9986,-2936,297,4,9555,2107,-166,429,9765,-85,-1087,-538,9926],[99,-657,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-755,-742,-2473,9631,2009,910,-817,9720,161,-405,-328,9985,-263,-89,-740,9969,3376,228,233,9407,-2032,-11,453,9781,1213,-1026,2478,9557,2918,-1212,1260,9404,161,405,328,9985,-2713,278,42,9621,1450,-114,289,9889,407,-1090,-540,9917],[18,-691,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-789,-772,-2472,9626,1983,952,-770,9725,161,-406,-335,9985,-183,-79,-723,9972,3814,259,226,9238,-1981,-12,387,9794,1221,-1032,2538,9540,2909,-1246,1231,9406,161,406,335,9985,-2736,279,37,9614,1786,-140,351,9832,278,-1071,-592,9921],[-64,-669,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-752,-740,-2499,9625,1977,978,-749,9725,162,-405,-319,9985,-168,-75,-694,9974,4252,292,181,9044,-1837,9,334,9824,1172,-986,2619,9529,2869,-1246,1202,9422,162,405,319,9985,-2720,280,61,9619,2375,-186,440,9702,-52,-1025,-652,9926],[-141,-595,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-644,-643,-2549,9627,1992,988,-752,9721,163,-405,-281,9987,-322,-88,-661,9973,4578,319,87,8885,-1748,60,305,9841,1068,-890,2715,9524,2800,-1214,1174,9450,163,405,281,9987,-2520,267,146,9673,2607,-201,423,9643,-281,-943,-695,9927],[-209,-490,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-466,-485,-2613,9629,2031,986,-781,9710,166,-404,-222,9988,-763,-129,-622,9951,4797,340,-59,8767,-1828,163,308,9825,912,-748,2813,9523,2704,-1159,1143,9489,166,404,222,9988,-2227,247,262,9742,2547,-193,333,9662,-467,-826,-729,9928],[-263,-382,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-229,-274,-2675,9629,2100,981,-833,9692,169,-403,-149,9989,-1367,-185,-555,9889,4895,355,-238,8709,-1950,310,337,9797,709,-563,2898,9528,2589,-1093,1106,9533,169,403,149,9989,-1901,224,381,9808,2420,-180,227,9698,-693,-687,-752,9924],[-299,-299,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,49,-25,-2719,9623,2199,984,-902,9664,172,-401,-64,9990,-1940,-234,-449,9797,4842,358,-413,8733,-1962,476,379,9787,467,-344,2951,9537,2462,-1029,1059,9579,172,401,64,9990,-1576,200,491,9861,2283,-166,123,9734,-892,-540,-757,9917],[-314,-265,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,341,237,-2731,9611,2325,1003,-978,9625,176,-400,25,9990,-2466,-276,-314,9682,4658,352,-565,8824,-1863,649,430,9794,203,-107,2960,9549,2337,-979,1003,9622,176,400,-25,9990,-1265,177,583,9901,2164,-154,28,9762,-1090,-393,-744,9905],[-308,-287,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,619,487,-2709,9594,2466,1042,-1053,9577,179,-398,113,9990,-2883,-306,-173,9569,4264,328,-656,9016,-1662,811,487,9815,-64,132,2919,9563,2226,-949,944,9657,179,398,-113,9990,-1011,157,653,9926,2181,-152,-48,9758,-1356,-258,-716,9878],[-281,-361,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,859,703,-2658,9576,2609,1094,-1119,9526,182,-396,193,9989,-3093,-318,-60,9504,3721,290,-668,9253,-1341,940,531,9851,-310,351,2833,9579,2137,-936,890,9683,182,396,-193,9989,-852,145,704,9938,2437,-167,-106,9696,-1653,-154,-670,9839],[-235,-466,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1041,869,-2593,9562,2738,1149,-1174,9477,185,-395,262,9987,-3113,-314,2,9498,3020,238,-595,9512,-798,1036,547,9899,-516,533,2716,9595,2072,-931,848,9702,185,395,-262,9987,-680,130,735,9949,2786,-190,-160,9601,-1879,-79,-604,9803],[-173,-574,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1160,977,-2528,9556,2843,1192,-1220,9434,187,-394,312,9986,-2936,-297,-4,9555,2107,166,-429,9765,-85,1087,538,9926,-667,665,2590,9613,2031,-924,822,9713,187,394,-312,9986,-447,108,746,9962,3076,-208,-207,9511,-1994,-22,-527,9785]]},{"points":[[0.0,0.88776,-0.06184],[0.0,1.03064,0.00163],[0.0,1.4354,0.01623],[0.0,1.54479,0.0569],[0.16381,1.34611,0.03711],[0.33053,1.17051,0.04574],[0.44827,1.04666,0.19411],[0.10051,0.87417,0.01971],[0.13984,0.48434,0.05042],[0.18438,0.0867,0.02914],[-0.16381,1.34611,0.03711],[-0.33053,1.17051,0.04574],[-0.44827,1.04666,0.19411],[-0.10051,0.87417,0.01971],[-0.13984,0.48434,0.05042],[-0.18438,0.0867,0.02914],[0.0,1.640071,0.037844],[0.491256,0.959525,0.281327],[-0.491256,0.959525,0.281327],[0.182056,0.040018,0.179451],[-0.182056,0.040018,0.179451],[0.194485,0.040018,0.01392],[-0.194485,0.040018,0.01392]],"radii":[0.15245,0.14769,0.10004,0.10481,0.09719,0.06574,0.05336,0.12101,0.09147,0.06956,0.09719,0.06574,0.05336,0.12101,0.09147,0.06956,0.09147,0.04955,0.04955,0.04097,0.04097,0.03907,0.03907],"walk":[[-107,-615,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1342,1147,-2589,9496,2464,1108,-1031,9573,189,-393,368,9984,-2889,-285,78,9569,1939,248,-578,9790,70,1026,688,9923,-732,821,2578,9599,1499,-756,559,9842,189,393,-368,9984,-354,92,714,9968,3508,-389,-75,9356,-2092,148,-605,9759],[-20,-648,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1335,1142,-2561,9506,2507,1102,-1069,9558,189,-393,375,9983,-2868,-284,63,9575,2188,278,-615,9734,-19,996,744,9922,-753,837,2484,9621,1494,-731,575,9844,189,393,-375,9983,-280,82,686,9972,3959,-439,-81,9172,-2052,169,-528,9771],[68,-626,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1271,1081,-2561,9521,2511,1062,-1106,9557,189,-393,358,9984,-2790,-280,15,9599,2647,332,-662,9615,-283,927,804,9920,-702,786,2426,9644,1506,-695,615,9842,189,393,-358,9984,-266,77,641,9976,4405,-491,-49,8964,-1920,174,-466,9801],[152,-557,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1154,968,-2587,9541,2474,989,-1138,9571,187,-394,317,9985,-2563,-265,-87,9662,2807,348,-626,9571,-468,838,852,9917,-581,670,2405,9666,1540,-653,677,9836,187,394,-317,9985,-414,88,591,9974,4725,-531,33,8797,-1833,147,-428,9820],[225,-459,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,989,809,-2631,9563,2396,892,-1157,9598,185,-395,254,9987,-2262,-245,-215,9735,2709,332,-531,9606,-621,726,893,9914,-393,492,2415,9684,1600,-614,758,9823,185,395,-254,9987,-836,127,539,9950,4923,-560,169,8685,-1908,65,-417,9807],[283,-358,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,780,609,-2679,9584,2278,786,-1152,9637,182,-397,175,9989,-1934,-222,-344,9803,2551,308,-422,9655,-814,592,921,9906,-151,264,2444,9692,1693,-591,850,9801,182,397,-175,9989,-1417,179,462,9887,4997,-578,337,8636,-2024,-70,-429,9783],[321,-280,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,536,375,-2718,9601,2131,691,-1114,9682,178,-398,84,9990,-1612,-199,-463,9856,2391,285,-316,9701,-985,450,931,9897,128,0,2479,9687,1817,-598,943,9770,178,398,-84,9990,-1970,227,354,9795,4930,-579,508,8666,-2039,-234,-459,9776],[338,-248,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,271,123,-2736,9614,1974,626,-1044,9727,174,-400,-12,9990,-1308,-176,-562,9897,2260,265,-220,9735,-1160,306,922,9885,421,-277,2507,9668,1965,-645,1021,9730,174,400,12,9990,-2482,268,219,9681,4747,-567,662,8758,-1953,-415,-503,9786],[332,-269,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,2,-132,-2728,9620,1826,602,-947,9768,170,-402,-107,9990,-1062,-157,-637,9922,2271,262,-142,9734,-1410,168,894,9858,701,-542,2524,9636,2118,-728,1073,9687,170,402,107,9990,-2895,298,80,9567,4372,-531,769,8945,-1777,-599,-561,9807],[303,-338,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-249,-369,-2697,9619,1701,615,-837,9799,167,-403,-194,9989,-909,-146,-689,9934,2527,287,-77,9671,-1699,54,845,9818,946,-774,2531,9597,2257,-835,1094,9644,167,403,194,9989,-3116,312,-34,9497,3872,-477,811,9172,-1491,-757,-614,9840],[253,-437,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-464,-571,-2651,9614,1607,655,-729,9821,164,-404,-267,9987,-748,-132,-720,9945,2884,324,-14,9569,-1925,-33,773,9782,1139,-956,2538,9558,2365,-945,1088,9609,164,404,267,9987,-3165,311,-100,9480,3242,-405,780,9419,-995,-891,-649,9889],[186,-538,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-628,-725,-2607,9606,1541,706,-633,9835,162,-405,-322,9985,-527,-110,-727,9959,3192,355,41,9470,-2045,-101,688,9764,1271,-1082,2554,9523,2435,-1041,1063,9584,162,405,322,9985,-3048,299,-106,9519,2460,-311,671,9664,-352,-989,-665,9922],[107,-615,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-732,-821,-2578,9599,1499,756,-559,9842,160,-406,-354,9984,-354,-92,-714,9968,3508,389,75,9356,-2092,-148,605,9759,1342,-1147,2589,9496,2464,-1108,1031,9573,160,406,354,9984,-2889,285,-78,9569,1939,-248,578,9790,70,-1026,-688,9923],[20,-648,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-766,-854,-2576,9594,1477,794,-509,9845,160,-406,-361,9984,-280,-82,-686,9972,3959,439,81,9172,-2052,-169,528,9771,1351,-1153,2648,9478,2456,-1139,998,9575,160,406,361,9984,-2868,284,-63,9575,2188,-278,615,9734,-19,-996,-744,9922],[-68,-626,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-727,-818,-2603,9593,1472,817,-486,9845,161,-406,-344,9985,-266,-77,-641,9976,4405,491,49,8964,-1920,-174,466,9801,1301,-1101,2730,9468,2414,-1134,969,9589,161,406,344,9985,-2790,280,-15,9599,2647,-332,662,9615,-283,-927,-804,9920],[-152,-557,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-612,-712,-2659,9594,1487,824,-492,9842,162,-405,-303,9986,-414,-88,-591,9974,4725,531,-33,8797,-1833,-147,428,9820,1195,-995,2829,9465,2341,-1096,943,9614,162,405,303,9986,-2563,265,87,9662,2807,-348,626,9571,-468,-838,-852,9917],[-225,-459,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-425,-537,-2730,9596,1526,820,-526,9835,165,-404,-240,9988,-836,-127,-539,9950,4923,560,-169,8685,-1908,-65,417,9807,1033,-836,2932,9468,2239,-1032,915,9648,165,404,240,9988,-2262,245,215,9735,2709,-332,531,9606,-621,-726,-893,9914],[-283,-358,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-175,-304,-2799,9594,1596,815,-586,9821,168,-403,-161,9989,-1417,-179,-462,9887,4997,578,-337,8636,-2024,70,429,9783,819,-629,3023,9476,2113,-956,879,9688,168,403,161,9989,-1934,222,344,9803,2551,-308,422,9655,-814,-592,-921,9906],[-321,-280,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,118,-28,-2849,9585,1699,821,-663,9798,172,-401,-70,9990,-1970,-227,-354,9795,4930,579,-508,8666,-2039,234,459,9776,564,-384,3081,9489,1975,-882,831,9728,172,401,70,9990,-1612,199,463,9856,2391,-285,316,9701,-985,-450,-931,9897],[-338,-248,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,426,264,-2863,9568,1832,848,-747,9766,176,-399,26,9990,-2482,-268,-219,9681,4747,567,-662,8758,-1953,415,503,9786,283,-117,3091,9505,1839,-825,771,9764,176,399,-26,9990,-1308,176,562,9897,2260,-265,220,9735,-1160,-306,-922,9885],[-332,-269,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,719,543,-2839,9546,1984,897,-826,9725,179,-398,121,9990,-2895,-298,-80,9567,4372,531,-769,8945,-1777,599,561,9807,0,150,3047,9523,1721,-791,705,9794,179,398,-121,9990,-1062,157,637,9922,2271,-262,142,9734,-1410,-168,-894,9858],[-303,-338,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,970,784,-2784,9523,2137,961,-894,9680,183,-396,208,9988,-3116,-312,34,9497,3872,477,-811,9172,-1491,757,614,9840,-261,393,2955,9542,1628,-776,644,9815,183,396,-208,9988,-909,146,689,9934,2527,-287,77,9671,-1699,-54,-845,9818],[-253,-437,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1161,969,-2713,9505,2275,1028,-948,9637,186,-395,281,9987,-3165,-311,100,9480,3242,405,-780,9419,-995,891,649,9889,-479,594,2832,9560,1563,-772,595,9829,186,395,-281,9987,-748,132,720,9945,2884,-324,14,9569,-1925,33,-773,9782],[-186,-538,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1285,1090,-2643,9496,2386,1080,-992,9600,188,-394,336,9985,-3048,-299,106,9519,2460,311,-671,9664,-352,989,665,9922,-639,739,2700,9579,1521,-768,566,9837,188,394,-336,9985,-527,110,727,9959,3192,-355,-41,9470,-2045,101,-688,9764]]},{"points":[[0.0,1.0121,-0.06835],[0.0,1.18943,-0.01729],[0.0,1.61812,0.01519],[0.0,1.7204,0.04809],[0.19796,1.50737,0.02093],[0.37389,1.30703,0.02068],[0.52022,1.16553,0.23306],[0.1172,1.01435,-0.0041],[0.16109,0.59076,0.03203],[0.21633,0.10463,0.01595],[-0.19796,1.50737,0.02093],[-0.37389,1.30703,0.02068],[-0.52022,1.16553,0.23306],[-0.1172,1.01435,-0.0041],[-0.16109,0.59076,0.03203],[-0.21633,0.10463,0.01595],[0.0,1.825681,0.027034],[0.568565,1.07039,0.344654],[-0.568565,1.07039,0.344654],[0.213775,0.044218,0.193169],[-0.213775,0.044218,0.193169],[0.225628,0.044218,0.001375],[-0.226742,0.044218,0.001637]],"radii":[0.16845,0.16319,0.11054,0.11581,0.10739,0.07264,0.05896,0.13371,0.10107,0.07686,0.10739,0.07264,0.05896,0.13371,0.10107,0.07686,0.10107,0.05475,0.05475,0.04527,0.04527,0.04317,0.04317],"walk":[[-114,-680,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1267,1115,-2383,9564,3100,1333,-1248,9331,190,-393,393,9983,-2822,-292,8,9589,1744,216,-534,9830,197,1056,723,9916,-1022,894,2381,9617,2116,-1003,789,9690,190,393,-393,9983,-505,116,742,9959,3530,-399,-63,9348,-1968,121,-635,9783],[-21,-716,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1261,1111,-2353,9573,3143,1325,-1283,9312,191,-393,402,9982,-2826,-293,3,9588,2016,248,-578,9774,111,1029,776,9916,-1044,914,2286,9636,2111,-977,803,9692,191,393,-402,9982,-459,109,719,9963,3980,-450,-66,9163,-1900,134,-564,9801],[73,-692,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1192,1050,-2355,9588,3149,1279,-1318,9312,190,-393,383,9983,-2794,-292,-32,9597,2521,308,-641,9651,-152,966,834,9917,-987,864,2227,9660,2124,-937,839,9691,190,393,-383,9983,-473,107,681,9965,4422,-501,-30,8955,-1737,127,-505,9834],[163,-616,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1064,938,-2384,9608,3114,1197,-1348,9330,188,-394,339,9985,-2592,-279,-124,9653,2713,329,-613,9600,-342,876,880,9917,-854,747,2208,9687,2158,-885,897,9683,188,394,-339,9985,-633,120,635,9959,4734,-540,55,8792,-1630,88,-469,9855],[241,-507,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,882,778,-2431,9628,3036,1090,-1365,9366,185,-395,272,9987,-2301,-259,-247,9725,2638,317,-522,9627,-509,760,918,9916,-648,567,2221,9712,2220,-834,973,9666,185,395,-272,9987,-1048,158,583,9927,4917,-565,192,8687,-1696,-4,-461,9844],[303,-395,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,650,574,-2485,9647,2916,975,-1360,9418,182,-397,187,9989,-1979,-237,-372,9792,2502,298,-416,9668,-719,621,945,9910,-382,332,2253,9730,2314,-799,1062,9637,182,397,-187,9989,-1607,210,504,9855,4974,-577,362,8648,-1816,-144,-476,9821],[344,-310,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,379,336,-2529,9662,2766,876,-1322,9478,178,-398,89,9990,-1661,-214,-487,9847,2362,279,-313,9708,-907,474,953,9902,-74,62,2290,9734,2442,-796,1153,9596,178,398,-89,9990,-2132,254,393,9759,4893,-574,533,8686,-1843,-311,-509,9811],[362,-274,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,83,76,-2550,9669,2604,814,-1252,9539,174,-400,-13,9990,-1360,-191,-583,9888,2248,263,-219,9738,-1096,326,942,9890,250,-223,2318,9722,2594,-836,1230,9542,174,400,13,9990,-2612,293,257,9645,4697,-556,686,8784,-1774,-490,-556,9813],[355,-297,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,-216,-186,-2542,9667,2451,798,-1157,9593,170,-402,-115,9990,-1122,-172,-656,9914,2271,263,-143,9734,-1350,186,913,9864,560,-495,2333,9695,2753,-920,1283,9483,170,402,115,9990,-2988,320,119,9537,4310,-516,787,8974,-1621,-667,-615,9826],[324,-374,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-494,-431,-2509,9658,2323,825,-1051,9634,166,-404,-208,9988,-986,-163,-708,9925,2534,291,-80,9669,-1630,72,865,9828,831,-732,2336,9660,2895,-1034,1306,9426,166,404,208,9988,-3175,330,10,9477,3796,-458,820,9204,-1355,-817,-667,9851],[271,-482,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-731,-639,-2461,9644,2226,880,-948,9663,163,-405,-287,9986,-848,-151,-740,9935,2896,330,-21,9566,-1839,-14,795,9797,1044,-919,2339,9623,3004,-1154,1301,9378,163,405,287,9986,-3186,326,-50,9473,3143,-383,774,9454,-874,-941,-698,9893],[199,-594,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-910,-796,-2413,9629,2159,944,-859,9680,161,-406,-345,9985,-652,-132,-750,9950,3209,364,32,9464,-1940,-79,714,9784,1190,-1048,2351,9590,3072,-1259,1278,9346,161,406,345,9985,-3021,309,-44,9528,2316,-285,645,9702,-236,-1028,-707,9919],[114,-680,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-1022,-894,-2381,9617,2116,1003,-789,9690,159,-406,-379,9983,-505,-116,-742,9959,3530,399,63,9348,-1968,-121,635,9783,1267,-1115,2383,9564,3100,-1333,1248,9331,159,406,379,9983,-2822,292,-8,9589,1744,-216,534,9830,197,-1056,-723,9916],[21,-716,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-1059,-927,-2378,9611,2092,1046,-744,9694,159,-406,-388,9983,-459,-109,-719,9963,3980,450,66,9163,-1900,-134,564,9801,1277,-1124,2440,9547,3091,-1369,1218,9332,159,406,388,9983,-2826,293,-3,9588,2016,-248,578,9774,111,-1029,-776,9916],[-73,-692,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-1016,-889,-2406,9612,2086,1070,-724,9694,160,-406,-369,9984,-473,-107,-681,9965,4422,501,30,8955,-1737,-127,505,9834,1222,-1076,2523,9539,3049,-1365,1191,9350,160,406,369,9984,-2794,292,32,9597,2521,-308,641,9651,-152,-966,-834,9917],[-163,-616,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-891,-779,-2463,9619,2099,1074,-731,9690,161,-405,-325,9985,-633,-120,-635,9959,4734,540,-55,8792,-1630,-88,469,9855,1103,-972,2625,9537,2975,-1324,1168,9383,161,405,325,9985,-2592,279,124,9653,2713,-329,613,9600,-342,-876,-880,9917],[-241,-507,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-686,-599,-2538,9630,2138,1064,-765,9680,164,-404,-258,9987,-1048,-158,-583,9927,4917,565,-192,8687,-1696,4,461,9844,924,-815,2733,9540,2872,-1256,1142,9427,164,404,258,9987,-2301,259,247,9725,2638,-317,522,9627,-509,-760,-918,9916],[-303,-395,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-412,-359,-2611,9638,2209,1050,-822,9661,168,-403,-173,9989,-1607,-210,-504,9855,4974,577,-362,8648,-1816,144,476,9821,687,-607,2829,9548,2744,-1175,1108,9480,168,403,173,9989,-1979,237,372,9792,2502,-298,416,9668,-719,-621,-945,9910],[-344,-310,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,-90,-76,-2662,9638,2316,1048,-898,9630,172,-401,-75,9990,-2132,-254,-393,9759,4893,574,-533,8686,-1843,311,509,9811,403,-357,2893,9557,2602,-1098,1061,9534,172,401,75,9990,-1661,214,487,9847,2362,-279,313,9708,-907,-474,-953,9902],[-362,-274,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,250,223,-2677,9629,2454,1068,-979,9585,176,-399,27,9990,-2612,-293,-257,9645,4697,556,-686,8784,-1774,490,556,9813,91,-84,2907,9567,2462,-1042,1002,9584,176,399,-27,9990,-1360,191,583,9888,2248,-263,219,9738,-1096,-326,-942,9890],[-355,-297,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,574,508,-2650,9612,2612,1115,-1056,9530,180,-398,129,9990,-2988,-320,-119,9537,4310,516,-787,8974,-1621,667,615,9826,-223,192,2864,9577,2339,-1013,937,9624,180,398,-129,9990,-1122,172,656,9914,2271,-263,143,9734,-1350,-186,-913,9864],[-324,-374,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,853,752,-2590,9592,2769,1182,-1121,9470,183,-396,222,9988,-3175,-330,-10,9477,3796,458,-820,9204,-1355,817,667,9851,-511,445,2770,9585,2244,-1006,876,9653,183,396,-222,9988,-986,163,708,9925,2534,-291,80,9669,-1630,-72,-865,9828],[-271,-482,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1065,938,-2513,9574,2909,1251,-1171,9413,187,-395,301,9986,-3186,-326,50,9473,3143,383,-774,9454,-874,941,698,9893,-749,655,2643,9593,2178,-1010,828,9672,187,395,-301,9986,-848,151,740,9935,2896,-330,21,9566,-1839,14,-795,9797],[-199,-594,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1203,1059,-2439,9565,3021,1305,-1212,9365,189,-393,359,9984,-3021,-309,44,9528,2316,285,-645,9702,-236,1028,707,9919,-922,807,2506,9603,2137,-1012,798,9684,189,393,-359,9984,-652,132,750,9950,3209,-364,-32,9464,-1940,79,-714,9784]]},{"points":[[0.0,0.8585,-0.0633],[0.0,0.99799,-0.00064],[0.0,1.39514,0.00227],[0.0,1.50414,0.04885],[0.15928,1.3085,0.02534],[0.3225,1.131611,0.03078],[0.4361,1.00741,0.17012],[0.09771,0.8445,0.0186],[0.1378,0.46333,0.05055],[0.17038,0.06987,0.03239],[-0.15928,1.3085,0.02534],[-0.3225,1.131611,0.03078],[-0.4361,1.00741,0.17012],[-0.09771,0.8445,0.0186],[-0.1378,0.46333,0.05055],[-0.17038,0.06987,0.03239],[0.0,1.596781,0.030322],[0.477642,0.920953,0.25187],[-0.477642,0.920953,0.25187],[0.1657,0.038909,0.17552],[-0.1657,0.038909,0.17552],[0.181734,0.038909,0.015193],[-0.182077,0.038909,0.015678]],"radii":[0.14822,0.14359,0.09727,0.1019,0.09449,0.06392,0.05188,0.11765,0.08893,0.06763,0.09449,0.06392,0.05188,0.11765,0.08893,0.06763,0.08893,0.04817,0.04817,0.03984,0.03984,0.03798,0.03798],"walk":[[-91,-598,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1148,980,-2560,9548,2364,996,-1040,9609,187,-394,316,9985,-2742,-287,19,9613,1448,135,-324,9888,440,1082,520,9918,-649,677,2556,9622,1486,-693,593,9847,187,394,-316,9985,-205,82,717,9972,3393,-271,-205,9401,-2109,64,-468,9764],[-17,-630,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1139,973,-2533,9557,2405,988,-1080,9595,187,-394,323,9985,-2769,-289,23,9605,1806,167,-389,9826,292,1057,575,9923,-668,692,2464,9644,1480,-668,611,9848,187,394,-323,9985,-102,69,695,9975,3817,-307,-203,9236,-2066,76,-399,9776],[59,-609,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1080,919,-2530,9570,2410,951,-1117,9594,187,-394,308,9986,-2752,-290,-4,9609,2417,222,-478,9689,-62,999,638,9929,-624,649,2402,9665,1493,-636,650,9846,187,394,-308,9986,-70,63,659,9978,4247,-344,-161,9046,-1931,69,-345,9806],[130,-542,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,975,821,-2549,9585,2377,889,-1146,9605,185,-395,272,9987,-2550,-276,-94,9665,2661,242,-462,9625,-307,911,687,9930,-517,550,2373,9685,1526,-600,710,9839,185,395,-272,9987,-223,76,622,9978,4578,-376,-71,8882,-1848,27,-314,9823],[193,-446,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,829,685,-2583,9601,2306,807,-1161,9627,183,-396,219,9988,-2257,-255,-215,9736,2607,233,-374,9644,-501,796,726,9929,-354,399,2371,9700,1585,-569,785,9826,183,396,-219,9988,-682,120,580,9959,4818,-402,74,8753,-1933,-71,-312,9806],[243,-348,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,648,517,-2621,9615,2201,720,-1153,9660,181,-397,151,9989,-1931,-232,-340,9803,2484,218,-269,9680,-731,658,755,9923,-144,206,2388,9707,1672,-553,870,9805,181,397,-151,9989,-1316,181,511,9898,4939,-421,252,8681,-2051,-218,-334,9779],[276,-273,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,439,324,-2653,9626,2072,643,-1116,9698,177,-399,73,9990,-1607,-207,-455,9857,2351,202,-165,9716,-934,513,765,9914,98,-16,2413,9704,1785,-563,954,9777,177,399,-73,9990,-1919,236,402,9803,4901,-426,429,8696,-2050,-388,-370,9773],[290,-241,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,214,115,-2668,9634,1933,589,-1051,9737,174,-400,-9,9990,-1295,-183,-554,9899,2236,188,-70,9745,-1136,368,757,9900,350,-248,2438,9689,1917,-604,1024,9742,174,400,9,9990,-2470,282,264,9682,4723,-418,582,8785,-1931,-569,-415,9787],[284,-262,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,-14,-95,-2664,9638,1799,567,-962,9773,171,-402,-91,9990,-1036,-162,-629,9925,2253,186,8,9741,-1407,232,732,9871,592,-470,2458,9664,2052,-674,1072,9705,171,402,91,9990,-2905,315,119,9563,4323,-389,676,8984,-1703,-744,-466,9815],[260,-329,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-228,-292,-2641,9638,1684,575,-860,9803,168,-403,-165,9989,-863,-148,-684,9938,2502,204,69,9679,-1711,124,687,9828,804,-666,2473,9633,2176,-763,1094,9669,168,403,165,9989,-3123,329,3,9494,3767,-344,692,9231,-1357,-888,-507,9855],[217,-424,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-413,-462,-2608,9634,1594,607,-759,9824,165,-404,-228,9988,-672,-131,-717,9951,2839,229,126,9585,-1945,42,622,9789,972,-820,2491,9601,2273,-856,1090,9639,165,404,228,9988,-3145,326,-62,9487,3047,-281,622,9500,-793,-1000,-523,9904],[160,-523,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-557,-593,-2576,9628,1529,650,-667,9838,164,-405,-275,9987,-413,-104,-726,9965,3112,250,177,9499,-2066,-23,544,9769,1087,-926,2517,9572,2337,-937,1070,9619,164,405,275,9987,-2966,307,-57,9545,2113,-196,460,9761,-59,-1069,-516,9929],[91,-598,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-649,-677,-2556,9622,1486,693,-593,9847,162,-405,-303,9986,-205,-82,-717,9972,3393,271,205,9401,-2109,-64,468,9764,1148,-980,2560,9548,2364,-996,1040,9609,162,405,303,9986,-2742,287,-19,9613,1448,-135,324,9888,440,-1082,-520,9918],[17,-630,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-680,-706,-2557,9618,1463,730,-542,9851,162,-405,-309,9986,-102,-69,-695,9975,3817,307,203,9236,-2066,-76,399,9776,1154,-984,2621,9530,2357,-1026,1008,9611,162,405,309,9986,-2769,289,-23,9605,1806,-167,389,9826,292,-1057,-575,9923],[-59,-609,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-647,-677,-2582,9615,1459,754,-517,9851,163,-405,-294,9986,-70,-63,-659,9978,4247,344,161,9046,-1931,-69,345,9806,1108,-940,2702,9518,2319,-1025,976,9624,163,405,294,9986,-2752,290,4,9609,2417,-222,478,9689,-62,-999,-638,9929],[-130,-542,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-548,-586,-2629,9615,1474,767,-519,9847,164,-404,-259,9987,-223,-76,-622,9978,4578,376,71,8882,-1848,-27,314,9823,1013,-849,2794,9510,2251,-998,946,9646,164,404,259,9987,-2550,276,94,9665,2661,-242,462,9625,-307,-911,-687,9930],[-193,-446,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-385,-438,-2688,9614,1513,770,-547,9840,166,-403,-205,9988,-682,-120,-580,9959,4818,402,-74,8753,-1933,71,312,9806,870,-714,2888,9508,2158,-949,913,9675,166,403,205,9988,-2257,255,215,9736,2607,-233,374,9644,-501,-796,-726,9929],[-243,-348,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-168,-239,-2745,9611,1579,772,-599,9826,169,-402,-137,9990,-1316,-181,-511,9898,4939,421,-252,8681,-2051,218,334,9779,684,-540,2967,9510,2046,-890,875,9709,169,402,137,9990,-1931,232,340,9803,2484,-218,269,9680,-731,-658,-755,9923],[-276,-273,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,86,-6,-2784,9604,1673,781,-668,9805,172,-401,-59,9990,-1919,-236,-402,9803,4901,426,-429,8696,-2050,388,370,9773,465,-336,3017,9517,1924,-831,828,9743,172,401,59,9990,-1607,207,455,9857,2351,-202,165,9716,-934,-513,-765,9914],[-290,-241,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,353,240,-2795,9592,1792,803,-745,9777,176,-400,23,9990,-2470,-282,-264,9682,4723,418,-582,8785,-1931,569,415,9787,225,-115,3024,9529,1805,-784,773,9774,176,400,-23,9990,-1295,183,554,9899,2236,-188,70,9745,-1136,-368,-757,9900],[-284,-262,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,607,475,-2775,9576,1926,841,-821,9742,179,-398,105,9990,-2905,-315,-119,9563,4323,389,-676,8984,-1703,744,466,9815,-16,107,2984,9544,1699,-751,716,9800,179,398,-105,9990,-1036,162,629,9925,2253,-186,-8,9741,-1407,-232,-732,9871],[-260,-329,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,825,678,-2728,9561,2063,889,-889,9704,182,-397,179,9989,-3123,-329,-3,9494,3767,344,-692,9231,-1357,888,507,9855,-240,311,2901,9562,1613,-732,663,9819,182,397,-179,9989,-863,148,684,9938,2502,-204,-69,9679,-1711,-124,-687,9828],[-217,-424,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,992,834,-2667,9550,2188,939,-947,9666,184,-396,242,9988,-3145,-326,62,9487,3047,281,-622,9500,-793,1000,523,9904,-428,481,2790,9581,1551,-721,621,9833,184,396,-242,9988,-672,131,717,9951,2839,-229,-126,9585,-1945,-42,-622,9789],[-160,-523,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1100,935,-2607,9546,2291,977,-996,9634,186,-395,289,9986,-2966,-307,57,9545,2113,196,-460,9761,-59,1069,516,9929,-567,605,2669,9601,1509,-710,597,9842,186,395,-289,9986,-413,104,726,9965,3112,-250,-177,9499,-2066,23,-544,9769]]},{"points":[[0.0,0.95162,-0.06373],[0.0,1.11968,-0.01873],[0.0,1.51703,0.01098],[0.0,1.6049,0.03953],[0.18261,1.41256,0.01175],[0.34645,1.23351,0.02194],[0.46708,1.11944,0.19173],[0.11679,0.93915,-0.0039],[0.15472,0.5442,0.02835],[0.18096,0.08716,0.00289],[-0.18261,1.41256,0.01175],[-0.34645,1.23351,0.02194],[-0.46708,1.11944,0.19173],[-0.11679,0.93915,-0.0039],[-0.15472,0.5442,0.02835],[-0.18096,0.08716,0.00289],[0.0,1.703496,0.019811],[0.509131,1.036713,0.288658],[-0.509089,1.036757,0.288762],[0.180502,0.04141,0.173259],[-0.180662,0.04141,0.173145],[0.188541,0.04141,-0.026542],[-0.186444,0.04141,-0.027673]],"radii":[0.15775,0.15282,0.10353,0.10846,0.10057,0.06803,0.05521,0.12522,0.09465,0.07197,0.10057,0.06803,0.05521,0.12522,0.09465,0.07197,0.09465,0.05127,0.05127,0.0424,0.0424,0.04042,0.04042],"walk":[[-99,-637,47,137,-525,-40,9985,128,1012,53,9948,-129,-342,-4,9993,-90,-120,13,9999,1319,1064,-2524,9527,2817,1166,-1218,9446,188,-394,342,9985,-2874,-275,12,9574,1938,132,-369,9803,77,1093,526,9926,-634,723,2512,9632,1901,-861,772,9749,188,394,-342,9985,-464,105,744,9961,3377,-180,-254,9407,-1832,-46,-423,9822],[-18,-670,96,135,-508,-92,9986,148,1040,137,9944,-113,-341,-30,9993,-50,-116,-11,9999,1312,1058,-2496,9536,2860,1156,-1255,9429,188,-394,349,9984,-2848,-273,4,9582,2155,146,-402,9756,18,1074,571,9926,-656,738,2419,9653,1897,-835,787,9751,188,394,-349,9984,-431,101,730,9964,3845,-207,-241,9226,-1766,-56,-358,9836],[64,-648,119,133,-456,-139,9988,163,998,213,9946,-107,-317,-53,9994,-21,-104,-35,9999,1249,1001,-2495,9551,2867,1114,-1288,9428,188,-394,333,9985,-2771,-269,-36,9605,2567,172,-449,9653,-194,1029,619,9926,-608,690,2359,9674,1912,-797,823,9748,188,394,-333,9985,-456,101,700,9965,4303,-237,-188,9022,-1605,-85,-303,9865],[141,-577,111,133,-374,-176,9991,168,888,275,9955,-112,-271,-74,9995,-10,-85,-56,9999,1137,898,-2517,9569,2836,1042,-1314,9442,186,-395,295,9986,-2544,-255,-129,9667,2698,178,-410,9619,-346,949,656,9927,-493,584,2333,9694,1948,-753,879,9740,186,395,-295,9986,-619,113,662,9958,4621,-260,-89,8864,-1500,-140,-271,9882],[209,-475,72,135,-265,-201,9994,163,717,321,9968,-128,-206,-89,9997,-21,-60,-74,10000,980,752,-2554,9589,2765,949,-1327,9471,184,-396,236,9988,-2239,-235,-248,9740,2581,165,-308,9655,-484,835,687,9930,-315,422,2337,9709,2011,-712,951,9723,184,396,-236,9988,-1023,148,614,9927,4800,-279,55,8768,-1571,-239,-270,9869],[263,-370,15,137,-139,-213,9996,147,496,345,9981,-149,-127,-98,9998,-50,-31,-87,9999,784,569,-2597,9608,2657,851,-1316,9512,181,-397,163,9989,-1908,-213,-370,9807,2407,149,-194,9703,-667,698,707,9928,-87,214,2360,9715,2103,-686,1033,9697,181,397,-163,9989,-1566,194,538,9860,4851,-291,226,8737,-1699,-376,-295,9843],[299,-290,-47,140,-3,-210,9997,127,242,345,9990,-171,-40,-101,9998,-90,1,-94,9999,556,359,-2631,9625,2522,765,-1278,9561,178,-399,78,9990,-1583,-191,-481,9860,2233,133,-85,9746,-829,553,711,9925,176,-25,2390,9708,2223,-689,1117,9661,178,399,-78,9990,-2078,235,429,9770,4771,-296,392,8775,-1740,-531,-334,9828],[314,-257,-96,143,133,-192,9996,106,-30,320,9994,-187,51,-96,9998,-130,32,-94,9999,308,131,-2647,9637,2376,710,-1211,9612,174,-400,-11,9990,-1278,-170,-574,9900,2088,119,12,9779,-996,408,699,9917,452,-276,2418,9689,2362,-729,1189,9616,174,400,11,9990,-2550,269,294,9661,4586,-293,536,8865,-1692,-690,-383,9824],[308,-279,-119,144,260,-162,9994,91,-299,271,9991,-194,137,-84,9997,-159,61,-87,9998,58,-98,-2641,9644,2234,692,-1122,9658,171,-402,-99,9990,-1039,-152,-645,9924,2092,115,86,9778,-1234,277,672,9897,715,-516,2437,9658,2504,-804,1239,9568,171,402,99,9990,-2928,294,155,9556,4226,-277,625,9037,-1568,-838,-440,9831],[281,-350,-111,144,369,-120,9991,86,-546,203,9983,-188,214,-67,9996,-169,86,-75,9998,-177,-311,-2613,9646,2113,711,-1023,9695,167,-403,-180,9989,-910,-144,-697,9933,2351,127,141,9718,-1504,181,629,9865,946,-726,2449,9622,2631,-902,1263,9522,167,403,180,9989,-3126,304,41,9494,3754,-252,648,9243,-1336,-955,-488,9852],[235,-452,-72,143,454,-71,9988,92,-757,122,9970,-173,277,-45,9995,-159,105,-58,9998,-380,-494,-2574,9643,2017,754,-926,9721,165,-404,-248,9987,-782,-135,-732,9942,2720,146,191,9620,-1707,115,568,9836,1128,-892,2462,9585,2730,-1007,1263,9484,165,404,248,9987,-3160,301,-26,9483,3162,-215,597,9466,-895,-1042,-511,9892],[173,-557,-15,140,507,-16,9986,107,-915,35,9957,-151,320,-21,9994,-130,116,-37,9998,-536,-635,-2536,9637,1947,809,-840,9739,163,-405,-298,9986,-599,-118,-746,9953,3043,162,233,9522,-1805,69,495,9823,1253,-1005,2485,9552,2792,-1099,1245,9458,163,405,298,9986,-3034,289,-35,9524,2428,-166,471,9688,-311,-1089,-513,9922],[99,-637,47,137,525,40,9985,128,-1012,-53,9948,-129,342,4,9993,-90,120,-13,9999,-634,-723,-2512,9632,1901,861,-772,9749,161,-405,-328,9985,-464,-105,-744,9961,3377,180,254,9407,-1832,46,423,9822,1319,-1064,2524,9527,2817,-1166,1218,9446,161,405,328,9985,-2874,275,-12,9574,1938,-132,369,9803,77,-1093,-526,9926],[18,-670,96,135,508,92,9986,148,-1040,-137,9944,-113,341,30,9993,-50,116,11,9999,-668,-754,-2511,9627,1875,903,-726,9754,161,-406,-335,9985,-431,-101,-730,9964,3845,207,241,9226,-1766,56,358,9836,1328,-1068,2584,9509,2808,-1200,1189,9448,161,406,335,9985,-2848,273,-4,9582,2155,-146,402,9756,18,-1074,-571,9926],[-64,-648,119,133,456,139,9988,163,-998,-213,9946,-107,317,53,9994,-21,104,35,9999,-631,-722,-2537,9625,1869,929,-704,9754,162,-405,-319,9985,-456,-101,-700,9965,4303,237,188,9022,-1605,85,303,9865,1280,-1019,2665,9498,2767,-1200,1160,9464,162,405,319,9985,-2771,269,36,9605,2567,-172,449,9653,-194,-1029,-619,9926],[-141,-577,111,133,374,176,9991,168,-888,-275,9955,-112,271,74,9995,-10,85,56,9999,-523,-626,-2588,9625,1884,939,-708,9750,163,-405,-281,9987,-619,-113,-662,9958,4621,260,89,8864,-1500,140,271,9882,1178,-921,2761,9494,2697,-1168,1131,9491,163,405,281,9987,-2544,255,129,9667,2698,-178,410,9619,-346,-949,-656,9927],[-209,-475,72,135,265,201,9994,163,-717,-321,9968,-128,206,89,9997,-21,60,74,10000,-345,-467,-2653,9624,1924,937,-737,9741,166,-404,-222,9988,-1023,-148,-614,9927,4800,279,-55,8768,-1571,239,270,9869,1024,-775,2858,9496,2601,-1113,1100,9528,166,404,222,9988,-2239,235,248,9740,2581,-165,308,9655,-484,-835,-687,9930],[-263,-370,15,137,139,213,9996,147,-496,-345,9981,-149,127,98,9998,-50,31,87,9999,-109,-254,-2717,9620,1992,932,-789,9723,169,-403,-149,9989,-1566,-194,-538,9860,4851,291,-226,8737,-1699,376,295,9843,823,-586,2942,9504,2484,-1046,1062,9571,169,403,149,9989,-1908,213,370,9807,2407,-149,194,9703,-667,-698,-707,9928],[-299,-290,-47,140,3,210,9997,127,-242,-345,9990,-171,40,101,9998,-90,-1,94,9999,167,-4,-2761,9610,2092,935,-858,9696,172,-401,-64,9990,-2078,-235,-429,9770,4771,296,-392,8775,-1740,531,334,9828,584,-364,2995,9516,2356,-982,1015,9615,172,401,64,9990,-1583,191,481,9860,2233,-133,85,9746,-829,-553,-711,9925],[-314,-257,-96,143,-133,192,9996,106,30,-320,9994,-187,-51,96,9998,-130,-32,94,9999,457,260,-2775,9593,2219,955,-935,9659,176,-400,25,9990,-2550,-269,-294,9661,4586,293,-536,8865,-1692,690,383,9824,321,-123,3003,9532,2230,-932,958,9656,176,400,-25,9990,-1278,170,574,9900,2088,-119,-12,9779,-996,-408,-699,9917],[-308,-279,-119,144,-260,162,9994,91,299,-271,9991,-194,-137,84,9997,-159,-61,87,9998,733,514,-2754,9572,2362,994,-1010,9613,179,-398,113,9990,-2928,-294,-155,9556,4226,277,-625,9037,-1568,838,440,9831,57,117,2960,9551,2118,-901,899,9690,179,398,-113,9990,-1039,152,645,9924,2092,-115,-86,9778,-1234,-277,-672,9897],[-281,-350,-111,144,-369,120,9991,86,546,-203,9983,-188,-214,67,9996,-169,-86,75,9998,970,734,-2704,9550,2505,1047,-1076,9564,182,-396,194,9989,-3126,-304,-41,9494,3754,252,-648,9243,-1336,955,488,9852,-189,336,2873,9571,2029,-888,845,9715,182,396,-194,9989,-910,144,697,9933,2351,-127,-141,9718,-1504,-181,-629,9865],[-235,-452,-72,143,-454,71,9988,92,757,-122,9970,-173,-277,45,9995,-159,-105,58,9998,1150,902,-2639,9534,2635,1102,-1132,9516,185,-395,262,9987,-3160,-301,26,9483,3162,215,-597,9466,-895,1042,511,9892,-394,517,2756,9591,1964,-883,803,9732,185,395,-262,9987,-782,135,732,9942,2720,-146,-191,9620,-1707,-115,-568,9836],[-173,-557,-15,140,-507,16,9986,107,915,-35,9957,-151,-320,21,9994,-130,-116,37,9998,1267,1013,-2574,9526,2741,1146,-1178,9476,187,-394,312,9986,-3034,-289,35,9524,2428,166,-471,9688,-311,1089,513,9922,-546,649,2629,9611,1923,-876,777,9743,187,394,-312,9986,-599,118,746,9953,3043,-162,-233,9522,-1805,-69,-495,9823]]}])
const fallEnds=[3,6,12,9,15,9,15]
const fallInvMass=[.24,.22,.52,.56,.47,.86,1,.4,.55,.88,.47,.86,1,.4,.55,.88,.68,1,1,1,1,1,1]
const fallStep=1/90
function beginFall(a,angle,velocity,skew,impacts){
    const sample=extra('rag:bind',a.type),scale=a.scale
    const {o,b,j}=sample
    perform(sample,(((a.travel||0)+(a.gait||0))*4.67+a.id)/6.4,'idle',false,0,1)
    o.position.set(a.x,.105,a.z);o.scale.setScalar(scale);o.rotation.y=a.yaw
    o.updateMatrixWorld(true)
    const marker=bodyMotion[a.type],radii=marker.radii,rest=marker.points.map(q=>v3(...q))
    const p=rest.map((q,i)=>{
        const k=i<16?i:fallEnds[i-16]
        return q.clone().sub(j[k]).applyMatrix4(b[k].matrixWorld)
    })
    const links=[]
    function link(i,k,lo=1,hi=lo,stiff=1){
        const d=rest[i].distanceTo(rest[k])*scale
        links.push({i,k,lo:d*lo,hi:d*hi,stiff})
    }
    for(let i=1;i<16;i++)link(peoplePack.parents[i],i)
    fallEnds.forEach((v,i)=>link(v,i+16))
    link(19,21);link(20,22);link(8,21,.91,1.12);link(14,22,.91,1.12)
    // Rigid hip and rib cages, flexible lumbar region, limited neck extension.
    for(const [i,k] of [[7,13],[7,1],[13,1],[4,10],[4,2],[10,2]])link(i,k)
    for(const [i,k] of [[0,2],[7,4],[13,10],[7,10],[13,4]])link(i,k,.89,1.04,.68)
    link(1,3,.94,1.01);link(1,16,.91,1.01);link(2,16,.92,1.04)
    for(const [i,hand,toe] of [[4,17,19],[10,18,20]]){
        link(i,i+2,.36,1.12)
        link(i+1,hand,.74,1.08)
        link(i+3,i+5,.52,1.01)
        link(i+4,toe,.9,1.09)
        link(1,i+4,.56,1.03)
        link(0,i+5,.54,1.07)
        link(i,i+4,.45,1.14)
        link(i+1,1,.58,2.1)
        link(i+2,1,.26,2)
    }
    link(8,14,.7,2.88);link(9,15,.46,3.55)
    const dx=sin(angle),dz=-cos(angle),s=min(velocity,32)
    const side=abs(skew)>.13?sign(skew):(a.id%2?1:-1)
    const kick=min(11.45,s*.51+.38),lift=min(4.5,.46+.132*s)
    const v=p.map((q,i)=>{
        const h=clip((q.y-.28)/1.52,0,1),torso=1-abs(q.y-1)*.84
        const base=kick*(.56+.61*torso),sweep=side*kick*(.05+h*.27)+.06*kick*sin(i*7+a.id)
        return v3(dx*base-dz*sweep,lift*(.72+.56*h)-.28*side*cos(i),dz*base+dx*sweep)
    })
    return {p,v,rest,radii,links,impacts,scale,age:0,carry:0,quiet:0,bend:v3(),axis:v3(),temp:v3(),old:p.map(q=>q.clone()),ground:[],time:0}
}
function advanceFall(h){
    const {p,v,old,scale,radii,links,ground,bend,axis,temp}=h,dt=fallStep
    for(let i=0;i<p.length;i++){
        old[i].copy(p[i])
        v[i].y-=9.81*dt
        p[i].addScaledVector(v[i],dt)
        ground[i]=false
    }
    for(let pass=0;pass<6;pass++){
        for(const c of links){
            const {i,k,lo,hi}=c,a=p[i],b=p[k],x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
            const d=sqrt(x*x+y*y+z*z)
            if(d>=lo&&d<=hi||d<1e-8)continue
            const f=(1-clip(d,lo,hi)/d)*c.stiff/(fallInvMass[i]+fallInvMass[k])
            const l=f*fallInvMass[i],r=f*fallInvMass[k]
            a.x+=x*l;a.y+=y*l;a.z+=z*l;b.x-=x*r;b.y-=y*r;b.z-=z*r
        }
        // Elbows flex back, knees forward, in the moving reference frame of the body.
        bend.subVectors(p[7],p[13]).cross(temp.subVectors(p[1],p[0])).normalize()
        for(const i of [4,7,10,13]){
            const a=p[i],b=p[i+1],c=p[i+2],arm=i===4||i===10
            axis.subVectors(c,a).normalize()
            temp.copy(bend).addScaledVector(axis,-bend.dot(axis))
            const d=((b.x-a.x)*temp.x+(b.y-a.y)*temp.y+(b.z-a.z)*temp.z)*(arm?-1:1)
            if(d<-.013){
                const k=(arm?-1:1)*(-d-.013)*.34
                b.addScaledVector(temp,k);a.addScaledVector(temp,-.38*k);c.addScaledVector(temp,-.62*k)
            }
        }
        for(let i=0;i<p.length;i++){
            const floor=.094+radii[i]*scale
            if(p[i].y<floor){p[i].y=floor;ground[i]=true}
        }
    }
    let energy=0
    for(let i=0;i<p.length;i++){
        const a=p[i],b=old[i],r=radii[i]*scale
        if(h.impacts?.wall(a.x,a.z,r)||roadBarrier(a.x,a.z,r)){
            if(h.impacts?.wall(a.x,b.z,r)||roadBarrier(a.x,b.z,r))a.x=b.x
            if(h.impacts?.wall(a.x,a.z,r)||roadBarrier(a.x,a.z,r))a.z=b.z
        }
        const pre=v[i].y,u=v[i].subVectors(a,b).multiplyScalar(.996/dt)
        if(ground[i]){
            const damping=max(0,1-(.079+.41*max(0,u.y-pre))/max(.001,hypot(u.x,u.z)))
            u.x*=damping;u.z*=damping
            if(pre< -1.65)u.y=max(u.y,-pre*.145)
            else if(u.y<.14)u.y=0
        }
        u.clampLength(0,22)
        energy+=u.lengthSq()
    }
    h.age+=dt
    h.quiet=energy<1.6?h.quiet+dt:0
}
function fallTick(a,dt){
    const h=a.fall
    h.time+=dt
    if(h.recovery==null){
        h.carry+=dt
        while(h.carry>=fallStep-1e-9){
            advanceFall(h);h.carry-=fallStep
            if(h.age>1.18&&h.quiet>.24||h.age>2.65){h.recovery=0;break}
        }
    }else h.recovery+=dt
    const r=clip((h.recovery||0)/1.19,0,1),root=h.p[0]
    h.stand=r*r*(3-2*r)
    const tx=a.x,tz=a.z
    a.x=root.x;a.z=root.z;a.height=root.y
    if(r>=1){
        a.height=.105;a.fall=null
        a.rejoin={x:a.x-tx,z:a.z-tz}
    }
}
function fallFrame(j,l,r,u,d){
    const y=v3().subVectors(j[u],j[d]).normalize(),x=v3().subVectors(j[l],j[r])
    const z=v3().crossVectors(x,y).normalize()
    x.crossVectors(y,z)
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
function poseFall(rig,a){
    const h=a.fall,{p,rest}=h,{b,o}=rig
    const world=[],q=new T.Quaternion(),offset=v3(),dir=v3()
    for(let i=0;i<16;i++){
        const k=peoplePack.parents[i],parent=world[k]
        const f=world[i]=new T.Quaternion()
        if(i<2){
            const indices=i===0?[7,13,1,0]:[4,10,2,1]
            f.copy(fallFrame(p,...indices)).multiply(fallFrame(rest,...indices).invert())
        }else{
            const end=fallEnds.indexOf(i),next=end<0?i+1:end+16
            offset.subVectors(rest[next],rest[i]).normalize().applyQuaternion(parent)
            dir.subVectors(p[next],p[i]).normalize()
            f.setFromUnitVectors(offset,dir).multiply(parent)
        }
    }
    const t=h.stand||0,rise=clip((t-.18)/.82,0,1),kneel=sin(pi*t)
    const y=mix(p[0].y,.105+a.scale*rig.j[0].y,rise)
    o.position.set(a.x,y,a.z);o.rotation.set(0,0,0)
    b[0].position.set(0,0,0)
    for(let i=0;i<16;i++){
        const k=peoplePack.parents[i],bone=b[i]
        q.copy(world[i])
        if(k>=0)q.premultiply(world[k].clone().invert())
        else bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(v3(0,1,0),a.yaw))
        if(i===7||i===13)bone.rotateX(-1.22*kneel)
        if(i===8||i===14)bone.rotateX(1.86*kneel)
        if(i===1)bone.rotateX(.49*kneel)
        bone.quaternion.slerp(q,1-t)
    }
    // Lift the pelvis by the actual ankle clearance while changing from physics to the standing pose.
    if(t>0&&t<1){
        b[0].updateMatrixWorld(true)
        o.updateMatrixWorld(true)
        let lift=0
        for(const i of [9,15,19,20,21,22,6,12]){
            const k=i<16?i:fallEnds[i-16]
            const at=offset.subVectors(rest[i],rig.j[k]).applyMatrix4(b[k].matrixWorld)
            lift=max(lift,.094+h.radii[i]*a.scale-at.y)
        }
        o.position.y+=min(.42,lift)*min(1,t*5,(1-t)*5)
    }
    rig.resetFall=true
}

const sunVector=v3(.196,.207,-1).normalize()
function goldenHour(s){
    const sun=s.userData.sun
    sun.position.copy(sunVector).multiplyScalar(191)
    sun.position.y=50;sun.intensity=3.04;sun.color.setHex(0xffcd86)
    for(let o of s.children)if(o.isHemisphereLight){
        o.color.setHex(0xd0e3ff);o.groundColor.setHex(0x92909d);o.intensity=1.433
    }
    const a=sun.shadow.camera
    Object.assign(a,{left:-118,right:118,top:118,bottom:-118,near:1,far:420})
    a.updateProjectionMatrix();sun.shadow.normalBias=.068;sun.shadow.bias=-.00015
    s.fog=new T.FogExp2(0xe3c4ad,.00545)
    return new T.ShaderMaterial({
        uniforms:{midnight:{value:0},panorama:{value:districtMap('skydome')},solar:{value:sunVector}},
        side:T.BackSide,depthWrite:false,
        vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 dir;uniform float midnight;uniform sampler2D panorama;uniform vec3 solar;
        void main(){
            vec3 d=normalize(dir);
            vec2 uv=vec2(atan(d.x,-d.z)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
            vec3 c=texture2D(panorama,uv).rgb;
            float a=length(d-solar);
            c+=vec3(.39,.17,.08)*exp(-a*11.)+vec3(3.,2.46,1.39)*(1.-smoothstep(.017,.019,a));
            gl_FragColor=vec4(mix(c,c*vec3(.034,.083,.194)+vec3(.008,.015,.037),midnight),1.);
            #include <colorspace_fragment>
        }`
    })
}
// Matte asphalt and paving. The vehicle pose is also used by building windows and brake lights.
function asphalt(s){
    finishRoads(s)
    const cityPlan=streetAtlas(),material=new T.MeshLambertMaterial({color:0x555966})
    const vehicle=carImage.value
    s.userData.reflections=()=>{
        if(!auto.body||auto.id<0||!auto.body.o.visible||auto.body.o.parent!==s){
            stopLamp.value=0
            vehicle.x=vehicle.y=1e4;return
        }
        const car=auto.body.o,model=motorSpec()
        vehicle.set(car.position.x,car.position.z,cos(car.rotation.y),sin(car.rotation.y))
        stopLamp.value=driving&&(pressed('emergency')||pressed('down')&&auto.speed>=0||pressed('up')&&auto.speed<0||task?.waiting)?1:0
        carTint.value.setHex(model.color)
        carSize.value.set(model.w,model.d,auto.id===BUS_ID?3.04:model.h?model.h:auto.id===2?2.36:auto.id>=4?1.19:auto.id===1?1.82:1.492)
    }
    material.onBeforeCompile=shader=>{
        surfaceMaps(shader)
        shader.uniforms.vehicle={value:vehicle}
        shader.uniforms.vehicleSize=carSize
        shader.uniforms.survey={value:cityPlan}
        shader.uniforms.paver={value:districtMap('pavers')}
        shader.uniforms.streetNoise={value:districtMap('asphalt')}
        shader.vertexShader='varying vec3 place;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplace=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 place;uniform vec4 vehicle;uniform vec3 vehicleSize;uniform sampler2D survey,paver,streetNoise;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
            vec2 world=place.xz;
            vec3 mask=texture2D(survey,(world+vec2(626.,664.))/vec2(910.,-925.)+vec2(0.,1.)).rgb;
            float strip=mask.r;
            float road=smoothstep(.49,.65,strip);
            vec4 grit=texture2D(relief,world*.832);
            vec4 stones=texture2D(relief,world*.216);
            vec3 shade=pavementLight(world,stones.r-.5);
            float crossOffset=abs(.99-strip)*17.46;
            float tracks=1.-smoothstep(.0,.75,abs(abs(crossOffset-2.63)-.812));
            float gutter=smoothstep(4.21,6.,crossOffset);
            vec3 surface=texture2D(streetNoise,world*.129).rgb;
            vec3 fine=texture2D(streetNoise,world*.498+.37).rgb;
            vec3 pool=texture2D(streetNoise,world*.036).rgb;
            float course=surface.r-.5;
            float grain=fine.b-.5;
            float patches=smoothstep(.524,.641,pool.g*.565+surface.g*.435+gutter*.113+course*.089+.036*tracks+.132*(stones.b-.5));
            vec3 base=outgoingLight*vec3(1.043,1.083,1.092);
            base*=clamp(.992+course*1.67+grain*.99+.54*(pool.r-.5)-.28*tracks-.451*gutter,.25,1.7);
            float reliefLight=.64+.46*grit.g+.26*stones.r;
            base*=reliefLight*(1.-patches*.19)*shade;
            base*=mix(vec3(.91,.929,1.),vec3(1.134,1.054,.926),stones.b);
            base*=1.-.145*tracks;
            vec2 ctr=world-vehicle.xy;
            if(dot(ctr,ctr)<81.){
                vec2 car=vec2(dot(ctr,vec2(vehicle.z,-vehicle.w)),dot(ctr,vehicle.wz));
                vec2 extent=car/(vehicleSize.xy*vec2(1.19,1.025));
                base*=.26+.74*smoothstep(.55,1.87,dot(extent,extent));
            }
            vec2 pv=world*.298;
            float paving=texture2D(paver,pv).r;
            vec2 tiles=pv*vec2(4.,8.);
            tiles.x+=.5*mod(floor(tiles.y),2.);
            vec2 border=abs(fract(tiles)-.5);
            float joint=min(.5-border.y,(.5-border.x)*2.);
            float width=min(.2,fwidth(tiles.y));
            float bevel=(1.-smoothstep(.006,.034+width,joint))*(1.-smoothstep(.025,.16,width));
            vec3 sidewalk=outgoingLight*vec3(5.36,4.83,4.07)*max(.13,paving)*(.79+.39*pool.g);
            sidewalk*=mix(.63,1.35,smoothstep(.232,.538,strip))*(1.-bevel*.55)*reliefLight;
            vec3 green=outgoingLight*mix(vec3(.57,1.01,.209),vec3(2.28,2.68,.73),smoothstep(.18,.84,stones.b+.47*(pool.g-.5)));
            green*=max(.31,grit.a*1.48+stones.a*.68)*(.59+surface.r);
            green*=mix(vec3(.854,.825,.753),vec3(1.),smoothstep(.04,.18,abs(strip-.12)));
            sidewalk*=shade;green*=shade;
            vec3 edge=mix(green,sidewalk,smoothstep(.061,.239,strip));
            outgoingLight=mix(edge,base,road);
            #include <opaque_fragment>`)
    }
    material.customProgramCacheKey=()=>'city-asphalt-matte21'
    const ground=face(s,material,-178,.00048,-201.5,896,925,0,-pi/2)
    ground.castShadow=false;ground.receiveShadow=true
}
let sidewalkMaterial
function paving(){
    if(sidewalkMaterial)return sidewalkMaterial
    let m=sidewalkMaterial=new T.MeshLambertMaterial({map:districtMap('pavers'),color:0xd9d3ca})
    m.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 wp;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            vec2 place=wp.xz;
            vec2 q=abs(mod(place+32.,64.)-32.);
            vec2 v=texture2D(map,place*.24).rg;
            float weather=texture2D(map,place*.036+.19).g;
            float gap=min(q.x,q.y);
            float ao=1.-.33*smoothstep(11.,16.8,gap)-.45*(1.-smoothstep(6.,6.518,gap));
            float edge=mix(1.,1.147,smoothstep(7.45,7.53,gap)*step(gap,7.79));
            diffuseColor.rgb*=max(.02,v.r)*(.769+weather*.427)*ao*edge;`)
    }
    m.customProgramCacheKey=()=>'sandstone-v4'
    return m
}
const parquet=[]
function woodMaterial(tint,style){
    const i=style*16+tint%16
    if(parquet[i])return parquet[i]
    const m=parquet[i]=new T.MeshPhongMaterial({map:districtMap('grain'),color:new T.Color(tint).multiplyScalar(1.03),shininess:27,specular:0x514138})
    m.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 wp;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            float row=floor((wp.z+5.)*3.4);
            vec2 uv=wp.xz*vec2(.34,.88)+vec2(.277,.171)*row;
            float edge=min(5.5-abs(wp.x),5.-abs(wp.z));
            diffuseColor.rgb*=texture2D(map,uv).rgb*vec3(1.1,1.12,1.23)*(.34+.68*smoothstep(0.,1.2,edge));`)
    }
    m.customProgramCacheKey=()=>'floor-oak-v4'
    return m
}
let crossingIcon
function crossingSign(){
    return crossingIcon??=canvasMat(256,256,(c,w,h)=>{
        c.fillStyle='#efeeb7';c.fillRect(0,0,w,h)
        c.fillStyle='#1a4d91';c.fillRect(13,13,w-26,h-26)
        c.fillStyle='#faf9e7';c.beginPath();c.moveTo(128,26);c.lineTo(232,222);c.lineTo(24,222);c.fill()
        c.fillStyle=c.strokeStyle='#202e36';c.beginPath();c.arc(130,95,13,0,tau);c.fill()
        c.lineWidth=13;c.lineCap='round'
        for(let l of [[98,140,132,117,156,147],[135,116,124,153,95,188],[124,153,143,169,149,193]]){
            c.beginPath();c.moveTo(l[0],l[1]);c.lineTo(l[2],l[3]);c.lineTo(l[4],l[5]);c.stroke()
        }
        for(let i=0;i<5;i++)c.fillRect(63+i*28,204,21,6)
    })
}

const furnishings=new Map()
function softFurnishing(parent,name,tint=0xffffff){
    if(!furnishings.has(name))furnishings.set(name,propGeometry(name))
    const geo=furnishings.get(name)
    const o=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}))
    if(tint!==0xffffff){
        const color=new T.Color(tint)
        o.geometry=geo.clone()
        const attr=o.geometry.getAttribute('color')
        for(let i=0;i<attr.count;i++)if(attr.getZ(i)>attr.getX(i)){
            let p=attr.getY(i)*6.31
            attr.setXYZ(i,color.r*p,color.g*p,color.b*p)
        }
    }
    o.castShadow=true;o.receiveShadow=true
    parent.add(o)
    return o
}
function plantModel(g,x,y,z,size){
    const p=group(g,x,y,z,x*2.186)
    softFurnishing(p,'plant').scale.setScalar(size)
    if(y<.09)shadow(g,x,z,size*.934,size*.854,.036)
}
function cushionSet(g,c){
    softFurnishing(g,'sofa',c===0x12626d?0xffffff:c)
    shadow(g,0,0,4.27,1.98,.039)
    shadow(g,0,0,3.54,1.492,.042)
}
const windowSkies=[]
function apartmentView(i){
    if(windowSkies[i])return windowSkies[i]
    let m=canvasMat(1024,512,(c,W,H)=>{
        let seq=813+i*14
        const random=()=>((seq=(Math.imul(seq,1664525)+1013904223)>>>0)/4294967296)
        const r=(a,...v)=>{c.fillStyle=a;c.fillRect(...v)}
        const grad=c.createLinearGradient(0,0,0,403)
        grad.addColorStop(0,'#83a6bf');grad.addColorStop(.52,'#ffc986');grad.addColorStop(.94,'#faf1c7')
        r(grad,0,0,W,H)
        const sun=c.createRadialGradient(701,212,16,701,212,330)
        sun.addColorStop(0,'#ffffe4');sun.addColorStop(.17,'#ffffcdce');sun.addColorStop(1,'#ffb56600')
        r(sun,0,0,W,H)
        for(let j=0;j<4;j++)for(let x=-70;x<W;){
            const w=29+random()*54+j*8,top=231+j*47+random()*81
            const col=['#c29176','#987870','#64596a','#3e455d'][j]
            r(col,x,top,w,H-top);r('#2515374d',x+w*.74,top,w*.26,H-top)
            if(random()<.63)r(col,x+5,top-12,w*.48,14)
            if(random()<.48)r(col,x+w*.4,top-32,2,34)
            for(let u=x+6;u<x+w-6;u+=10)for(let y=top+6;y<H;y+=13)
                r(random()<.28?'#ffd793':'#f8eab254',u,y,5,7)
            r('#ffa859',x,top,w,2);x+=w+random()*14
        }
        r('#ffe3ab3c',0,0,W,H)
        c.transform(1,0,-.45,1,190,0)
        for(let i=0;i<7;i++)r('#fff8e719',114*i,0,random()*100,554)
    })
    m.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 surfaceP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfaceP=(modelMatrix*vec4(position,1.)).xyz;')
        s.fragmentShader='varying vec3 surfaceP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
            vec3 d=normalize(surfaceP-cameraPosition);
            vec2 uv=clamp(vMapUv*vec2(.55,.79)+vec2(.22,.105)+vec2((d.x+d.z)*.109,d.y*.10),.004,.996);
            diffuseColor*=texture2D(map,uv);`)
    }
    return windowSkies[i]=m
}
function lightRoom(s,root,theme){
    const main=s.userData.sun
    main.color.setHex(0xffdfae);main.intensity=2.16
    for(const l of s.children){
        if(l.isHemisphereLight){l.intensity=1.38;l.color.setHex(0xf5ebdf);l.groundColor.setHex(0xa6938c)}
        if(l.isPointLight)l.intensity*=.52
    }
    const emit=new T.PointLight(theme===1?0x5be4ff:0xffc480,theme===1?3.5:5.3,6.6,1.64)
    emit.position.set(theme===1?-1.57:1.75,theme===1?1.83:2.26,theme===1?-3.71:-2.34)
    s.add(emit)
    const surface=new T.MeshPhongMaterial({vertexColors:true,shininess:16,specular:0x221f1c})
    root.children.forEach(o=>{if(o.isMesh&&o.material.vertexColors&&!o.material.isMeshBasicMaterial)o.material=surface})
    surface.customProgramCacheKey=()=>'painted-room-'+theme
    surface.onBeforeCompile=shader=>{
        surfaceMaps(shader)
        shader.uniforms.fibres={value:districtMap('grain')}
        shader.vertexShader='varying vec3 solidP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsolidP=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 solidP;uniform sampler2D fibres;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
            vec3 p=solidP,base=diffuseColor.rgb;
            vec3 n=inverseTransformDirection(normal,viewMatrix);
            vec2 planar=vec2(p.x+p.z*.411,p.y+p.z*.713);
            float tooth=texture2D(fibres,planar*.91).r;
            vec2 uv=abs(n.y)>.7?p.xz:vec2(abs(n.z)>.65?p.x:p.z,p.y);
            float rings=texture2D(fibres,uv*vec2(.77,1.17)).r;
            float timber=step(base.g*1.52,base.r)*step(base.b*1.69,base.r);
            float fabric=step(base.r*1.5,base.g);
            float textureFactor=(.943+.105*tooth)*mix(1.,.593+rings*.692,timber);
            float cove=smoothstep(.01,.41,min(p.y,3.417-p.y));
            float corner=min(5.52-abs(p.x),5.03-abs(p.z));
            float ao=(.67+.33*cove)*(.731+.269*smoothstep(-.012,.63,corner));
            vec4 micro=texture2D(relief,uv*1.53);
            vec2 weave=uv*162.;
            float visibility=1.-smoothstep(.23,.72,max(fwidth(weave.x),fwidth(weave.y)));
            textureFactor*=1.+(.069+.111*fabric)*(micro.g-.5)+.113*(micro.b-.5);
            textureFactor+=visibility*fabric*.085*cos(weave.x*6.28)*sin(weave.y*6.28);
            vec3 light=outgoingLight*textureFactor*(.18+ao);
            float sunset=1.-smoothstep(.62,2.4,abs(p.x+3.46-.285*p.z));
            light+=vec3(.75,.37,.11)*base*sunset*(.46+.33*n.y);
            outgoingLight=light;
            #include <opaque_fragment>`)
    }
}

const glass=[0x3c6179,0x40516a,0x4d718a,0x394361,0x71879b,0x6a7289]
const gold=shine(0xffce73),bulb=shine(0xffefb4)
function pot(p,x,y,z,s=1,c=0xa44930,floral=false){
    tube(p,c,x,y+.17*s,z,.23*s,.34*s,.16*s,9)
    tube(p,c,x,y+.332*s,z,.245*s,.068*s,.245*s,9)
    tube(p,0x512d35,x,y+.372*s,z,.204*s,.012*s,.204*s,9)
    for(let i=0;i<7;i++){
        const a=i*2.39,b=.185*s*sin(a),d=.185*s*cos(a),h=s*(.55+(i%3)*.10)
        const leaf=ball(p,[0x417646,0x609341,0x92ad51][i%3],x+b,y+h,z+d,.095*s,.277*s,.096*s,0)
        leaf.rotation.set(d/s*3,a,-b/s*2)
        if(floral&&i%2===0)ball(p,i?0xf45554:0xffae33,x+b,y+h+s*.24,z+d,.088*s,.111*s,.089*s,0)
    }
}
function clock(p,x,y,z,r){
    tube(p,ink,x,y,z,r*1.12,.24,r*1.12,32,pi/2)
    tube(p,bulb,x,y,z+.13,r,.036,r,32,pi/2)
    for(let i=0;i<12;i++){
        const a=i*pi/6
        box(p,ink,x+.82*r*sin(a),y+.82*r*cos(a),z+.155,.05*r,(i%3?.12:.22)*r,.02,0,0,-a)
    }
    for(const [a,d] of [[pi,.49],[.02,.71]])rod(p,ink,[x,y,z+.18],[x+r*d*sin(a),y+r*d*cos(a),z+.18],.044*r)
    ball(p,0xce402f,x,y,z+.19,.088*r)
}
const pine=0xe6a66f,walnut=0x794333,brass=0xc28b47,ceramic=0xf5ebd7
function solid(g,x,z,w,d){
    const p=g.localToWorld(v3(x,0,z)),o=v3(0,0,1).transformDirection(g.matrixWorld)
    let root=g
    while(root.parent)root=root.parent
    ;(root.userData.walls??=[]).push([p.x,p.z,abs(o.z)*w/2+abs(o.x)*d/2,abs(o.z)*d/2+abs(o.x)*w/2])
}
function rug(g,x,z,w,d,c,b){
    box(g,c,x,.013,z,w,.017,d)
    for(let k of [-1,1]){
        for(let off of [.095,.175]){
            box(g,b,x,.026,z+k*(d/2-off),w-.12,.009,.038)
            box(g,b,x+k*(w/2-off),.026,z,.04,.009,d-.1)
        }
        for(let i=0;i<round(w*17);i++)box(g,b,x-w*.49+i/17,.018,z+k*(d*.5+.042),.021,.013,.094)
    }
    for(let i=-1;i<=1;i++)box(g,b,x+i*w*.283,.027,z,.36,.008,.36,pi/4)
}
function roomBase(s,h,flat){
    const g=group(s)
    const w=flat?11:10,d=flat?10:8,height=3.38
    s.userData.half=[w/2,d/2]
    box(g,flat?walnut:0x938777,0,-.116,0,w,.23,d)
    if(flat){
        const palette=h===0?[0xc57750,0xcc8853,0xcd7951,0xc17e5a]:h===1?[0xb1a293,0xc7b099,0xb7a58f]:[0xad6847,0xb67256,0xbe7c57]
        for(let i=0;i<34;i++)for(let j=0;j<5;j++){
            let l=max(-5.5,-5.5-i%3*.91+j*2.75),r=min(5.5,-5.5-i%3*.91+(j+1)*2.75)
            if(r-l>.05)box(g,woodMaterial(pick(palette,i*11+j*7),h),(l+r)/2,-.028,(i+.5)*10/34-5,r-l-.006,.057,10/34-.003)
        }
    }else{
        for(let i=0;i<10;i++)for(let j=0;j<8;j++){
            box(g,(i+j)%2?0xb7aea1:0xddccad,i-4.5,-.025,j-3.5,.987,.051,.985)
            if(!h)box(g,houses[h].accent,i-4,.004,j-3,.151,.012,.151,pi/4)
        }
    }
    const surfaces=[]
    for(let i=0;i<4;i++){
        const a=i*pi/2,L=i%2?d:w,D=i%2?w:d
        let wall=group(g,-sin(a)*D*.5,0,-cos(a)*D*.5,a)
        surfaces.push(wall)
        box(wall,flat&&(i===1||i===0)?houses[h].paint:0xffebcc,0,height*.5,-.111,L+.17,height,.22)
        box(wall,flat?0x784736:houses[h].accent,0,flat?.079:.68,.013,L,flat?.156:1.36,.06)
        if(!flat)box(wall,0x423e44,0,1.365,.04,L,.062,.059)
        box(wall,ceramic,0,height-.1,.036,L,.18,.13)
        box(wall,0x422239,0,height-.21,.011,L,.025,.02)
        for(let k of [-1,1])box(wall,0xffe6c6,k*L*.495,1.67,.019,.082,3.34,.066)
        if(i!==3){
            let plate=group(wall,L*.38,0,.056)
            box(plate,ceramic,0,1.035,.015,.15,.15,.039)
            box(plate,0xa9a69a,0,1.035,.037,.086,.094,.021)
        }
    }
    const ceiling=box(g,0xfff0d7,0,height+.09,0,w,.175,d)
    // Let light from the roof bounce through the room, never through exterior walls.
    g.remove(ceiling);s.add(ceiling);ceiling.castShadow=false
    const light=new T.PointLight(0xffbf78,6.1,7,1.65)
    light.position.set(-1.6,2.4,-1.34);s.add(light)
    return {g,walls:surfaces}
}
function skyline(g,x,y,w,h,style){
    const a=group(g,x,y,.048)
    box(a,ink,0,0,.002,w+.22,h+.26,.12)
    face(a,apartmentView(style),0,0,.151,w,h)
    for(let i=0;i<3;i++)box(a,0x645856,0,-h/2+.011,.154+i*.056,w,.038,.023)
    for(let k of [-1,0,1])box(a,ceramic,w*k*.48,0,.218,.088,h+.05,.115)
    box(a,ceramic,0,h*.311,.221,w,.078,.115)
    box(a,ceramic,0,-h*.5,.26,w+.32,.114,.433)
    rod(a,brass,[-w*.7,h*.5+.18,.36],[w*.7,h*.5+.18,.36],.035)
    for(let k of [-1,1])for(let i=0;i<7;i++){
        tube(a,i%2?houses[style].accent:houses[style].paint,k*(w*.418+i*.093),-.253,.362+.019*cos(i),.079,h+.81,.087,8)
    }
    for(let i=0;i<12;i++)box(a,ceramic,(i-5.5)*.117,-h*.5-.391,.183,.099,.508,.141)
    pot(a,-w*.266,-h*.5+.061,.362,.67,0x984130,true)
}
function downLight(g,x,z,y,c=iron){
    tube(g,ink,x,(y+3.38)*.5,z,.014,3.38-y)
    tube(g,c,x,y,z,.092,.219,.291,12)
    tube(g,bulb,x,y-.111,z,.27,.028)
    ball(g,bulb,x,y-.153,z,.082)
}
function picture(g,x,y,w,h,style=0){
    const a=group(g,x,y,.086)
    box(a,walnut,0,0,0,w+.162,h+.16,.092)
    box(a,ceramic,0,0,.046,w+.094,h+.092,.04)
    box(a,style?0xa9c8b7:0xffd189,0,0,.083,w,h,.023)
    tube(a,style?bulb:0xec6639,-w*.188,h*.17,.119,w*.151,.02,w*.151,24,pi/2)
    for(let k of [-1,1]){
        let d=w*.46
        box(a,k<0?0x325974:0x568b89,k*w*.149,-h*.149,.154+k*.025,d,d,.021,0,0,pi/4)
    }
    box(a,0x253750,0,-h*.383,.217,w,h*.228,.044)
}
function entryDoor(g,x,n,color,flat=false){
    const a=group(g,x,0,.081)
    box(a,0x422e35,0,1.159,.008,1.45,2.32,.161)
    box(a,color,0,1.1,.095,1.28,2.2,.116)
    for(let k of [-1,1]){
        box(a,0x523337,.267*k,1.315,.153,.478,1.327,.025)
        box(a,color,.267*k,1.313,.166,.437,1.296,.027)
    }
    box(a,0x422e35,0,.336,.16,1.069,.416,.025)
    box(a,color,0,.336,.173,1.023,.375,.026)
    ball(a,brass,0,1.558,.186,.035)
    box(a,brass,.459,1.017,.233,.056,.231,.052)
    rod(a,brass,[.46,1.045,.256],[.282,1.045,.267],.023)
    if(!flat){
        label(a,String(n),0,1.856,.218,.421,.235,'#2c2332','#ffd784')
        box(a,ceramic,.898,1.39,.093,.132,.227,.05)
        ball(a,iron,.898,1.39,.129,.054)
        box(a,0x8f604f,0,.016,.646,1.38,.029,.745)
        for(let i=-4;i<=4;i++)box(a,0xb78a5a,i*.145,.033,.646,.028,.012,.632)
    }
}
function chair(g,x,z,a,c){
    let h=group(g,x,0,z,a)
    shadow(h,0,0,1.02,1.02)
    for(let k of [-1,1])for(let j of [-1,1])box(h,walnut,k*.215,.246,j*.217,.051,.492,.053)
    box(h,c,0,.495,0,.583,.112,.581)
    box(h,c,0,.768,.246,.558,.5,.067,0,.08)
}
function counter(g,x,w,style){
    box(g,style,x,.482,0,w,.97,.792)
    box(g,ceramic,x,.989,0,w+.035,.082,.862)
    for(let k of [-1,1]){
        box(g,linen,x+k*w*.245,.493,.422,w*.462,.793,.048)
        box(g,brass,x+k*.108,.74,.481,.027,.206,.044)
    }
}
function kitchen(root,x,z,angle,h){
    const g=group(root,x,0,z,angle)
    const a=houses[h].accent
    solid(g,-.53,0,4.34,.91)
    for(let i=0;i<3;i++){
        counter(g,-1.05+i*1.07,1.049,a)
        box(g,a,-1.05+i*1.07,2.185,-.133,1.044,.863,.491)
        for(let k of [-1,1]){
            box(g,0x193b43,-1.05+i*1.07+k*.246,2.123,.12,.464,.641,.045)
            box(g,a,-1.05+i*1.07+k*.246,2.123,.149,.436,.616,.026)
            box(g,brass,-1.05+i*1.07+k*.066,1.963,.182,.029,.141,.029)
        }
        box(g,bulb,-1.05+i*1.07,1.72,.046,.908,.027,.036)
    }
    box(g,iron,-1.073,1.036,.01,.758,.033,.544)
    for(let i of [-1,1])for(let j of [-1,1])tube(g,0x8597a8,-1.075+i*.177,1.059,.01+j*.123,.103,.015)
    tube(g,0xb53127,-1.24,1.165,.154,.174,.215)
    tube(g,iron,-1.24,1.284,.154,.179,.023)
    ball(g,ink,-1.24,1.321,.154,.04)
    box(g,0x465b63,0,1.034,.046,.678,.025,.43)
    box(g,0x89b3ab,0,1.05,.046,.563,.021,.344)
    rod(g,iron,[0,1.05,-.228],[0,1.387,-.228],.027)
    rod(g,iron,[0,1.387,-.228],[0,1.387,.009],.027)
    pot(g,1.24,1.032,0,.62,0x96402b)
    box(g,0xe3aa70,.726,1.058,.114,.439,.052,.393)
    for(let j=0;j<3;j++)ball(g,j===1?0x8fbb38:0xc2432c,.627+j*.092,1.142,.1+.08*sin(j*4),.072)
    box(g,0xe1e1dc,-2.14,1.116,0,1.031,2.233,.916)
    box(g,0x546579,-2.14,.799,.472,1.022,.035,.063)
    box(g,iron,-1.751,1.44,.489,.048,.669,.064)
    for(let i=0;i<4;i++)box(g,pick([0x337f78,0xf5c345,0xffefd8],i),-2.388+i*.135,1.74+.141*sin(i*7),.491,.108,.13,.021,0,0,i)
}
function sofa(g,x,z,a,c,trim){
    let h=group(g,x,0,z,a)
    solid(h,0,0,2.96,1.08)
    cushionSet(h,c)
}
function table(g,x,z,w,d,y,c){
    solid(g,x,z,w,d);shadow(g,x,z,w*1.59,d*1.62)
    for(let k of [-1,1])for(let j of [-1,1])box(g,walnut,x+k*(w*.5-.092),y*.5,z+j*(d*.5-.089),.078,y,.078)
    box(g,c,x,y-.057,z,w,.113,d)
}
function books(g,x,y,z,n){
    for(let i=0;i<n;i++){
        const d=.226+.101*(1+sin(i+z))
        box(g,pick([0x3c7581,0x71404f,0xe39c4f,0x702f2f,0x829482],i),x+i*.082,y+d*.5,z,.076,d,.213)
        box(g,brass,x+i*.082,y+d*.68,z+.11,.068,.015,.022)
    }
}
function bookcase(g,x,z,r,c){
    const a=group(g,x,0,z,r)
    solid(a,0,0,1.858,.52)
    box(a,walnut,0,1.338,-.196,1.818,2.667,.099)
    for(let i of [-1,1])box(a,c,i*.879,1.33,0,.088,2.656,.461)
    for(let i=0;i<6;i++)box(a,c,0,.115+i*.499,0,1.78,.054,.46)
    for(let i=0;i<5;i++){
        books(a,-.761,.143+i*.5,0,i%2?7:13)
        if(i%2)box(a,0xd3986c,.326,.288+i*.5,0,.641,.282,.346)
    }
    pot(a,.55,2.646,-.076,.69,ceramic)
}
function cups(g,x,y,z,c){
    tube(g,c,x,y+.08,z,.074,.16,.069)
    tube(g,0x633424,x,y+.162,z,.066,.007)
    for(let i of [-1,1])rod(g,c,[x+.066,y+.08+i*.054,z],[x+.129,y+.08+i*.039,z],.011)
    rod(g,c,[x+.129,y+.118,z],[x+.129,y+.041,z],.011)
}
function foyer(g,x,z,r){
    let a=group(g,x,0,z,r)
    solid(a,0,0,2.1,.612)
    box(a,walnut,0,1.66,0,1.99,.201,.09)
    for(let i=-2;i<=2;i++){
        ball(a,brass,i*.375,1.663,.088,.05)
        if(i%2){
            const coat=i>0?0xc64c34:0x244764
            tube(a,coat,i*.375,1.193,.153,.12,.819,.19,7)
            for(let k of [-1,1])rod(a,coat,[i*.375+k*.074,1.539,.135],[i*.375+k*.21,1.021,.239],.074)
        }
    }
    box(a,oak,0,.428,.114,1.832,.095,.493)
    for(let k of [-1,1]){
        box(a,walnut,k*.826,.221,.111,.066,.442,.414)
        for(let i of [0,1])ball(a,i?iron:0xcf5737,i*.691-.409+k*.106,.091,.178,.099,.098,.189)
    }
}
function tree(p,x,z,size,autumn){streetTree(p,x,z,size,autumn)}
function streetLamp(g,x,z,r=0){
    let a=group(g,x,0,z,r)
    tube(a,iron,0,.613,0,.132,1.219,.216,8)
    tube(a,iron,0,2.817,0,.056,5.627,.093,8)
    tube(a,brass,0,1.203,0,.143,.126)
    rod(a,iron,[0,4.826,0],[0,5.643,1.22],.037)
    rod(a,iron,[0,5.57,0],[0,5.674,1.841],.053)
    rod(a,iron,[0,5.631,1.61],[0,5.305,1.61],.033)
    tube(a,ink,0,5.281,1.61,.083,.301,.411,8)
    tube(a,bulb,0,4.945,1.61,.304,.415,.175,8)
    tube(a,iron,0,4.724,1.61,.202,.084,.093,8)
    shadow(a,0,0,1.62,1.04,.138)
}
function bench(g,x,z,r=0){
    let b=group(g,x,0,z,r)
    for(let k of [-1,1]){
        box(b,iron,k*.751,.312,0,.087,.552,.446)
        rod(b,iron,[k*.751,.526,-.176],[k*.751,1.141,-.303],.043)
    }
    for(let i=0;i<4;i++)box(b,oak,0,.567,i*.138-.193,2.083,.091,.119)
    for(let i=0;i<3;i++)box(b,oak,0,.773+i*.137,-.231,2.081,.113,.091,0,-.106)
    shadow(b,0,0,3.1,1.433,.151)
}

// One shared texture for the whole street. Each pane selects a cell via UVs before batching.
const glazing=[],masonry=new Map()
function makeGlass(){
    const atlas=canvasMat(1536,1536,c=>{
        c.scale(1.5,1.5)
        const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args)}
        const ramp=(a,b)=>{let g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,a);g.addColorStop(1,b);return g}
        for(let i=0;i<16;i++){
            const light=i>6,shop=i>=11
            c.save();c.translate(i%4*256,Math.floor(i/4)*256)
            c.beginPath();c.rect(0,0,256,256);c.clip()
            rect(light?ramp('#995a3d','#ffe2ab'):ramp('#34445a','#819aaa'),0,0,256,256)
            rect(light?'#ffd293':'#435467',28,34,201,187)
            rect(light?'#e1a674':'#253849',0,196,256,60)
            const bulb=shop?125:i%2?184:75
            rect('#251c29',bulb,0,3,44)
            if(light){
                let g=c.createRadialGradient(bulb,65,6,bulb,85,157)
                g.addColorStop(0,'#ffffe1');g.addColorStop(1,'#ffb04e00')
                rect(g,0,0,256,256)
            }
            c.fillStyle=light?'#fff5ce':'#2d3844';c.beginPath();c.arc(bulb,62,20,pi,tau);c.fill()
            if(i>=14){
                rect('#28364f',0,0,256,256);rect('#243048',0,158,256,98)
                for(let n=0;n<6;n++)rect('#81c8ca',14+45*n,10,2,122)
                c.fillStyle='#192330';c.beginPath();c.ellipse(126,185,121,26,0,0,tau);c.fill()
                c.fillStyle=i===14?'#f05536':'#acdd45';c.beginPath()
                for(let [x,y] of [[10,171],[15,132],[56,125],[93,92],[153,89],[188,124],[232,133],[243,151],[241,175],[9,175]])c.lineTo(x,y)
                c.fill()
                c.fillStyle='#264355';c.beginPath()
                for(let [x,y] of [[66,125],[97,97],[149,96],[181,124]])c.lineTo(x,y)
                c.fill();rect('#142430',108,94,5,31)
                rect('#fff4bc',214,138,21,6);rect('#af3637',16,139,14,9)
                for(let x of [57,194])for(let [r,m] of [[26,'#1a2636'],[17,'#7c91a2'],[12,'#293646'],[5,'#ecebdd']]){
                    c.fillStyle=m;c.beginPath();c.arc(x,169,r,0,tau);c.fill()
                }
            }else if(i===13){
                rect('#ba6b42',16,177,223,56);rect('#714039',13,174,229,13)
                for(let x of [52,191]){
                    rect('#562c24',x-11,131,27,42);rect('#fff4df',x-9,131,23,23)
                    for(let n=0;n<4;n++){
                        c.fillStyle='#384f43';c.beginPath();c.ellipse(x-9+n*9,108,10,37,n*.36-.52,0,tau);c.fill()
                    }
                }
            }else if(i===12){
                for(let n=0;n<4;n++){
                    rect('#723f35',29+n*7,74+n*31,173,23)
                    rect('#f1c48b',34+n*7,80+n*31,163,10)
                }
            }else if(shop){
                rect('#5c3a32',14,84,86,109);rect('#52363a',164,84,81,109)
                for(let r=0;r<3;r++)for(let x of [19,167]){
                    for(let n=0;n<9;n++){
                        let h=12+((n+r+i)*13)%16
                        rect(['#e7c983','#6b9396','#ae5941','#ceb189'][(r+n+i)%4],x+n*8,116+r*35-h,7,h)
                    }
                    rect('#c38551',x-4,115+r*35,84,4)
                }
                rect('#533e42',47,176,160,40);rect('#ffdb95',41,173,170,6)
                rect('#2b3541',94,128,65,38);rect('#344451',122,154,9,20)
                rect('#b2ced0',100,134,53,24)
            }else{
                let x=light?i%2*92+46:91
                rect(light?'#a56249':'#233141',x,91,55,61)
                rect(light?'#fff1c8':'#53677c',x+5,96,45,51)
                rect(light?'#d67950':'#7b8490',x+12,115,31,20)
                for(let k of [-1,1])for(let n=0;n<6;n++){
                    let w=6+((i*3+n)%5)
                    rect(light?n%2?'#bc794f':'#e99e68':n%2?'#233247':'#344456',k<0?n*7:248-n*7,0,w,233)
                }
                if(i%3===0)for(let y=0;y<91;y+=11)rect('#20253470',0,y,256,7)
                const px=i%2?65:191
                rect('#30323a',px-14,208,29,30)
                for(let n=-2;n<=2;n++){
                    c.fillStyle=light?'#55684a':'#142f35';c.beginPath()
                    c.ellipse(px+9*n,192+4*abs(n),8,24,.51*n,0,tau);c.fill()
                }
            }
            const shade=c.createLinearGradient(0,0,256,0)
            for(const [x,col] of [[0,'#1c1824ab'],[.11,'#211d3022'],[.57,'#1c182400'],[.91,'#2d282526'],[1,'#231e35b8']])shade.addColorStop(x,col)
            rect(shade,0,0,256,256)
            if(!shop&&i%3===1){
                for(let j=0;j<20;j++){
                    const y=10+j*6.4
                    rect(light?'#61433080':'#08203568',9,y,238,3.8)
                    rect('#e7d5ad42',9,y,238,1)
                }
                for(let x of [36,220])rect('#111e2c99',x,6,1,137)
                rect('#182b39c4',9,135,238,4)
            }
            // Reflections of the opposite skyline and a narrow highlight along the glazing.
            rect(light?'#ffc68c2b':ramp('#87b4d35c','#ffbe9463'),0,0,256,256)
            for(let n=0;n<7;n++)rect(light?'#48212f27':'#14293d95',n*43,132+(n*33+i*7)%65,43,142)
            c.save();c.transform(1,0,-.43,1,93,0);rect('#ffe4d223',i%3*36,0,39,256);rect('#fff9ec29',i%3*36+48,0,5,256);c.restore()
            rect('#15192469',0,0,256,12);rect('#162635',0,237,256,19)
            if(shop&&i<14){rect('#25303a',0,65,256,6);rect('#274050',0,195,256,6)}
            c.strokeStyle='#2a3641';c.lineWidth=15;c.strokeRect(0,0,256,256)
            c.restore()
        }
    })
    reflectExterior(atlas,'window')
    for(let i=0;i<16;i++){
        const geo=panel.clone(),a=geo.attributes.uv
        for(let n=0;n<4;n++)a.setXY(n,(i%4+.009+.982*a.getX(n))/4,(3-Math.floor(i/4)+.009+.982*a.getY(n))/4)
        glazing.push([geo,atlas])
    }
}
function glassFront(p,x,y,z,w,h,lit=false,shop=false){
    if(!glazing.length)makeGlass()
    const n=abs(round(x*17+y*21+z*13))
    shape(p,...glazing[shop===2?14+n%2:shop?11+n%3:lit?7+n%4:n%7],x,y,z,w,h,1)
}
function cladding(p,color,w,h,z,brick=false,x=0,y=h/2){
    let key=[color,w,h,brick].join()
    if(!masonry.has(key)){
        let m=canvasMat(512,512,c=>{
            let hash=347
            const noise=()=>((hash=Math.imul(hash,48271)>>>0)/4294967296)
            c.fillStyle='#'+color.toString(16).padStart(6,'0');c.fillRect(0,0,512,512)
            const dx=brick?32:128,dy=brick?12.8:64
            for(let v=0;v<512;v+=dy)for(let u=brick&&Math.round(v/dy)%2?-16:0;u<512;u+=dx){
                c.fillStyle='rgba(55,23,13,'+noise()*(brick?.336:.136)+')';c.fillRect(u,v,dx,dy)
                c.fillStyle=brick?'#f4ddbc91':'#0f223577';c.fillRect(u,v,dx,1.64);c.fillRect(u,v,1.69,dy)
                if(brick)for(let j=0;j<7;j++){
                    c.fillStyle=j%2?'#36231b24':'#ecd9981f';c.fillRect(u+noise()*dx,v+2+noise()*(dy-3),1+noise()*4,1+noise())
                }
                c.fillStyle=brick?'#532e2646':'#fff9cf60';c.fillRect(u,v+2,dx,1)
                if(!brick)for(let k of [6,dx-6])for(let t of [6,dy-6]){
                    c.fillStyle='#18273a9c';c.fillRect(u+k,v+t,2.3,2.3)
                    c.fillStyle='#ffffe699';c.fillRect(u+k+.25,v+t+1.42,1.87,.94)
                }
            }
            for(let i=0;i<176;i++){
                c.fillStyle=i%2?'#e4d7b50b':'#261f1310'
                c.fillRect(noise()*512,noise()*512,2+noise()*4,8+noise()*44)
            }
            for(let i=0;i<10000;i++){c.fillStyle=i%2?'#fff4e417':'#32243516';c.fillRect(noise()*512,noise()*512,2,2)}
        },false)
        m.map.wrapS=m.map.wrapT=T.RepeatWrapping
        m.map.repeat.set(w/(brick?3.2:5.6),h/(brick?3.2:5.6));masonry.set(key,reflectExterior(m,brick?'brick':'composite'))
    }
    face(p,masonry.get(key),x,y,z,w,h)
}
function drains(p,offset,h,z=.237){
    for(let k of [-1,1]){
        const a=group(p,k*offset,0,z)
        tube(a,0x596068,0,h/2+.11,0,.079,h-.4,.079,8)
        for(let y=.74;y<h;y+=2.72)tube(a,0x313d44,0,y,0,.108,.086,.108,8)
        rod(a,0x555363,[0,.33,0],[0,.164,.25],.087)
        tube(a,0x424553,0,h-.176,0,.18,.253,.088,8)
    }
}
function rearWindows(g,w,h,rows,cols,z){
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        let x=(col-(cols-1)/2)*w/cols,y=h*(row+.57)/rows
        glassFront(g,x,y,z,1.67,1.83,(col+row*2)%6===1)
        box(g,0xffddb5,x,y-.941,z+.034,1.876,.107,.173)
        box(g,0xeed4b9,x,y,z+.046,.067,1.788,.076)
    }
}
function shopfront(f,z,width){
    for(let k of [-1,1]){
        glassFront(f,k*width/4,1.426,z,width/2-.063,2.52,true,true)
        box(f,0xffd397,k*.139,1.256,z+.08,.042,.497,.084)
        box(f,0x344550,k*(width*.5+.235),1.44,z,.18,2.82,.18)
        box(f,0x283749,k*(width*.5+.552),2.082,z-.171,.279,.719,.264)
        box(f,shine(0xffdf98),k*(width*.5+.552),2.082,z-.136,.186,.54,.339)
        for(let i=0;i<3;i++)box(f,0x25394b,k*(width*.5+.552),1.891+i*.193,z+.013,.199,.024,.062)
    }
    box(f,shine(0xffdd9b),0,2.781,z+.215,width,.05,.058)
    box(f,0x53616b,0,.128,z+.14,width+.19,.063,.732)
}

// The architectural modules share the street instancer and the same units as the block plans.
function fitting(g,name,x,y,z,w=1,h=1,d=1,tint=0xffffff){
    const piece=streetAnchor(g,name,x,y,z,0,1,tint)
    piece.scale.set(w,h,d)
    return piece
}
function roofLine(g,width,depth,top,mode){
    if(mode===0){
        const ridge=fitting(g,'gable',0,top-.025,0,width/13.89,1.314,depth/13.71)
        if(width<depth)ridge.rotation.y=pi/2
    }else{
        const h=mode===1?2.45:1.04
        box(g,0x6d7779,-width*.212,top+h*.49,0,width*.473,h,depth*.698)
        box(g,0x36434b,-width*.212,top+h,0,width*.487,.169,depth*.711)
        for(let x of [-.351,-.21,-.105]){
            box(g,0x4c565f,width*x,top+h+.233,-depth*.017,1.275,.443,1.295)
            box(g,0x849090,width*x,top+h+.538,-depth*.017,1.4,.213,1.4)
        }
        streetAnchor(g,'roof',width*.307,top,0)
    }
    const a=group(g,width*.33,top,depth*.173)
    for(let i=0;i<3;i++)tube(a,0x495657,0,1.565+1.04*i,0,.063-.014*i,3.151,.053-.01*i,8)
    for(let i=0;i<5;i++)box(a,0x636f73,.265,4.594-i*.157,0,1.749-i*.165,.03,.048)
}
function buildingFace(g,z,h,width,style,colPitch,floors,level,offset,variant=0){
    const coal=0x323d42,tan=0xc9bb9e,cream=0xddd2bb,urban=style===1
    const cap=urban?0x515e61:cream,frame=urban?coal:0x80776b
    // A projecting cornice, recessed shadow band and cap flashing.
    for(const [dy,dep,thick,c] of [[-.49,.26,.18,cap],[-.356,.295,.084,frame],[-.205,.43,.222,cap],[.042,.562,.109,coal]]){
        box(g,c,0,h+dy,z+.082,width+dep*1.67,thick,dep*1.88)
    }
    for(const k of [-1,1]){
        const x=(width/2-.514)*k
        box(g,frame,x,h*.5,z+.091,.32,h,.315)
        if(style===0)for(let f=0;f<floors*2;f++)
            box(g,cap,x,f*level*.5+.802,z+.153,f%2?.449:.733,level*.48,.474)
        else box(g,cap,x,h*.5,z+.211,.135,h,.203)
        const edge=k*(width/2-1.071)
        tube(g,0x555f61,edge,h*.5+.08,z+.369,.069,h-.641,.076,8)
        for(let i=0;i<floors;i++)tube(g,coal,edge,i*level+1.387,z+.369,.102,.069,.102,8)
        rod(g,frame,[edge,.411,z+.37],[edge,.188,z+.719],.084)
        const v=colPitch*2.497*k
        if(urban||style===2){
            box(g,urban?0x414d57:0x7f5746,v,h*.5+1.647,z+.184,.635,h-3.304,.65)
            for(let j of [-1,1])box(g,urban?0x879293:cream,v+j*.268,h*.5+1.647,z+.493,.068,h-3.304,.179)
        }
    }
    for(let f=1;f<floors;f++){
        let y=offset+level*f
        if(urban)box(g,0x293d49,0,y,z+.024,width-2.65,2.067,.099)
        for(let i=-4;i<=4;i++){
            const x=i*colPitch,balcony=style===2&&abs(i)===3||style===0&&abs(i)===2&&f%2===1
            if(!urban){
                fitting(g,'fluted',x,y,z+.134,colPitch/3.765,.989,.92,style===2?0xf9f0e2:0xffffff)
            }else{
                box(g,0x20303b,x,y+1.019,z+.233,3.373,.105,.383)
                box(g,0x576364,x,y-.972,z+.217,3.355,.109,.415)
                if((i===-1||i===1||abs(i)===4)&&f%3!==0)
                    fitting(g,'sunshade',x,y+1.016,z+.218,1.024,.67,.95)
            }
            if(balcony)fitting(g,'juliet',x,y-1.115,z+.228,1.054,.994,1.016)
            if(!balcony&&(f*11+i+variant+31)%9===0)
                fitting(g,'condenser',x+.621,y-1.346,z+.384,.859,.818,.841)
        }
    }
    for(let k of [-1,1]){
        box(g,0x404546,k*width*.297,.335,z+.31,width*.408,.524,.179)
        for(let i=0;i<4;i++){
            const x=(1.74+i*colPitch)*k
            box(g,frame,x,1.686,z+.292,.121,3.116,.165)
        }
        if(!urban)for(let j of [2,3,4]){
            const a=group(g,j*colPitch*k,2.836,z+.224)
            for(let i=-4;i<=4;i++){
                const tone=i%2===0?0xd4c4a4:style===2?0x2a5752:0x71322b
                const flap=box(a,tone,i*.318,0,.534,.319,.047,1.131)
                flap.rotation.x=.279
                box(a,tone,i*.318,-.213,1.069,.319,.143,.049)
            }
            for(const side of [-1,1])rod(a,coal,[1.34*side,-.143,1.011],[1.34*side,-.517,0],.024)
        }
    }
}
function homeFace(b,H){
    const stone=0xd6c4a5,slate=0x425159
    box(b,0x695951,0,.307,.041,19.656,.608,.151)
    box(b,0xa18b70,0,.684,.111,19.717,.132,.227)
    for(let k of [-1,1]){
        for(let j=0;j<20;j++)box(b,0xc3ac8a,k*9.409,.34+j*.61,.126,j%2?.432:.65,.58,.243)
        for(let j=0;j<4;j++){
            const y=j*3.12+1.98
            for(let i=1;i<=3;i++){
                const x=k*i*2.635
                fitting(b,'fluted',x,y,.11,.589,.992,.767)
            }
            if(j>0&&j!==2-(k+1)/2)fitting(b,'condenser',k*3.881,y-.216,.143,.931,.974,.956)
        }
        for(const y of [3.33,9.568,12.213])box(b,0xb3a38e,k*5.81,y,.172,7.648,.064,.412)
        box(b,slate,k*1.583,1.35,.174,.151,2.719,.316)
        for(let y of [.242,.363,2.48,2.66])box(b,stone,k*1.583,y,.211,.304,.121,.4)
        // Bent services run to the meter box beside each entrance.
        tube(b,0x4d5656,k*1.921,1.41,.2,.031,2.453)
        box(b,0x515e60,k*1.923,.951,.23,.365,.509,.175)
        for(let j=0;j<6;j++)box(b,0x354245,k*1.923,1.096-j*.026,.331,.248,.01,.021)
    }
    for(const [h,c,d] of [[-.66,stone,.27],[-.39,slate,.39],[-.209,stone,.45],[.105,slate,.627]])
        box(b,c,0,H+h,.019,19.92,.166,d*2)
    for(let i=-11;i<=11;i++)box(b,stone,i*.851,H-.48,.229,.226,.237,.416)
    const hood=group(b,0,H+.277,-5.9)
    roofLine(hood,19.97,12.426,0,0)
    fitting(b,'portico',0,.014,.352,.829,.912,.707)
    for(let j=1;j<=3;j++)fitting(b,'fluted',0,j*3.12+1.98,.11,.589,.992,.767)
}

const walker={x:0,z:3.26,yaw:0,pitch:-.116,bob:0,run:0,side:0}
let apartment,boulevard,worker,walkGoal
const pass={x:.79,z:-2.28},door={x:0,z:-4.65},depot={x:0,z:-25}
function wallPoster(w,x,y,d){
    const a=group(w,x,y,.078)
    box(a,walnut,0,0,0,d+.11,1.35*d+.11,.132)
    const print=canvasMat(384,520,(c,W,H)=>{
        c.fillStyle='#ffddab';c.fillRect(0,0,W,H)
        c.fillStyle='#da512e';c.beginPath();c.arc(241,147,97,0,tau);c.fill()
        for(let l=0;l<3;l++){
            c.fillStyle=['#e78a50','#227b7d','#183047'][l];c.beginPath();c.moveTo(0,H)
            for(let i=0;i<11;i++)c.lineTo(i*40,245+l*44+sin(i*1.63+l)*42)
            c.lineTo(W,H);c.fill()
        }
        c.fillStyle='#ffddab'
        for(let i=0;i<2;i++){
            c.beginPath();c.moveTo(24+i*222,423);c.lineTo(30+i*245,423);c.lineTo(175+i*3,256);c.fill()
        }
        c.font='900 48px DejaVu Sans';c.fillText('НА СЕВЕР',30,482,320)
    },false)
    face(a,print,0,0,.074,d,d*1.35)
}
function interior(){
    const s=scene(true),{g,walls:w}=roomBase(s,0,true)
    entryDoor(w[0],0,'',0x773b2d,true)
    rug(g,0,-3.68,1.924,1.423,0x153b49,0xebbc79)
    clock(w[0],0,2.762,.186,.305)
    foyer(g,2.28,-4.73,0)
    wallPoster(w[0],-1.72,1.86,1.02)
    skyline(w[0],-3.846,1.81,2.17,1.989,0)
    skyline(w[3],2.837,1.81,2.29,1.959,0)
    bookcase(g,4.413,-4.68,0,0xc28351)
    kitchen(g,1.67,4.433,pi,0)
    sofa(g,-4.652,-.038,pi/2,0x12626d,0x28828b)
    rug(g,-3,-.13,3.519,3.63,0x9e4735,0xf6c385)
    hangingPrint(w[1],0,1.998,1.924,1.233,0)
    shadow(g,-2.682,-.093,2.18,2.842,.042)
    for(let k of [-1,1])for(let f of [-1,1])shadow(g,-2.682+k*.5,-.093+f*.835,.549,.625,.046)
    table(g,-2.682,-.093,1.184,1.864,.556,walnut)
    box(g,linen,-2.4,.582,.27,.39,.042,.551,.35);box(g,0x224155,-2.4,.612,.27,.4,.018,.56,.35)
    cups(g,-2.738,.558,-.463,0xf7cb49)
    plantModel(g,-4.745,0,-3.766,2.03)
    solid(g,-4.745,-3.766,.809,.848)
    plantModel(g,-4.67,0,2.517,2.34)
    table(g,1.964,-2.478,2.699,.887,.876,oak)
    chair(g,2.681,-1.559,pi,0x266772)
    cups(g,2.196,.88,-2.461,0xe55d2e)
    for(let i=0;i<3;i++)box(g,[iron,linen,0x93382a][i],2.818,.914+i*.058,-2.492,.56,.048,.396,i*.12)
    box(g,0xf4deb3,1.414,.888,-2.496,.66,.016,.488,.07)
    for(let i=0;i<6;i++)box(g,0x887763,1.42,.899,-2.623+i*.057,.488,.002,.009,.07)
    downLight(g,1.764,-2.42,2.463,0xcd5533)
    downLight(g,-1.633,1.093,2.682,0x1a5260)
    const bed=group(g,4.166,0,1.674)
    solid(bed,0,0,1.968,3.014)
    box(bed,walnut,0,.306,0,1.983,.463,3.08)
    upholstery(bed,linen,0,.583,0,1.941,.271,3.036)
    upholstery(bed,0x236773,0,.716,-.401,2.061,.193,2.291)
    box(bed,walnut,0,.655,1.537,2.097,1.31,.102)
    upholstery(bed,0xe4a960,0,.806,-1.076,2.089,.115,.674)
    const lamp=group(g,3.87,0,-1.61)
    tube(lamp,iron,0,1.02,0,.026,2.015)
    tube(lamp,brass,0,.094,0,.237,.101)
    tube(lamp,shine(0xffcf83),0,1.986,0,.226,.504,.351,16)
    const sun=s.userData.sun;sun.position.set(-5.3,9,-4.65)
    const glow=new T.PointLight(0xffc97a,6,6,1.5)
    glow.position.set(-3.2,2.29,-3.986);s.add(glow)
    detailResidence(s,g,w,0)
    bake(g);lightRoom(s,g,0)
    const card=group(s,.946,.917,-2.207,.13)
    box(card,0xe2af49,0,.05,0,.437,.269,.017,0,-.89)
    const a=group(card,0,.05,.01);a.rotation.x=-.89
    label(a,'ПРОПУСК',.043,.061,.013,.273,.062,'#f6c756','#122639')
    box(a,iron,-.138,.013,.018,.086,.146,.021)
    for(let i=0;i<3;i++)box(a,0x372623,.047,.021-i*.032,.017,.19,.014,.006)
    s.userData.card=bake(card)
    return s
}
function cityBlock(g,x,z,a,style){
    const b=group(g,x,0,z,a),wall=[0xc77650,0x97aaa7,0xf6c286,0x8fb1b4][style%4]
    const floors=4+style%3,H=3.12*floors+.52
    box(b,wall,0,H*.5,-5.9,19.5,H,11.8)
    cladding(b,wall,19.5,H,.012,true)
    drains(b,8.981,H)
    homeFace(b,H)
    for(let i=1;i<=3;i++){
        const end=i%2,side=group(b,end?9.75*(2-i):0,0,end?-5.9:-11.8,i*pi/2)
        cladding(side,wall,end?11.8:19.5,H,.012,true)
        rearWindows(side,end?11.8:19.5,H,floors,end?4:7,.041)
    }
    box(b,0x4c5a62,0,H,-5.94,19.95,.584,12.137)
    for(let j=0;j<floors;j++){
        box(b,0xffe4bd,0,j*3.12+.365,0,19.74,.19,.364)
        for(let i=-3;i<=3;i++){
            let xx=i*2.635,yy=j*3.12+1.98
            if(!j&&!i){entryDoor(b,0,'',0x324a56,true);continue}
            box(b,ceramic,xx,yy,.02,1.64,1.996,.13)
            glassFront(b,xx,yy,.134,1.468,1.827,(i+2*j)%4===0)
            box(b,0xebe0cb,xx,yy-.961,.177,1.869,.101,.336)
            box(b,0xebe0cb,xx,yy+.532,.163,1.498,.061,.084)
            box(b,ceramic,xx,yy,.155,.069,1.836,.068)
            if(abs(i)==2&&j>0){
                box(b,ceramic,xx,yy-.981,.405,2.19,.15,.917)
                box(b,iron,xx,yy-.102,.838,2.14,.063,.117)
                box(b,0x3c5457,xx,yy-.746,.838,2.14,.34,.094)
                for(let k of [-1,1])box(b,iron,xx+k*1.038,yy-.102,.48,.056,.073,.723)
                if(i*j%3!==0){
                    box(b,0x994833,xx,yy-.245,.947,1.02,.216,.226)
                    for(let n=0;n<6;n++){
                        ball(b,0x4c732e,xx+n*.165-.427,yy-.135,.968,.147,.147,.154,0)
                        ball(b,n%2?0xf78e45:0xffe6c6,xx+n*.165-.427,yy-.069,1.041,.092,.098,.092,0)
                    }
                }
                for(let z=0;z<6;z++)box(b,0x829396,xx+(z-2.5)*.352,yy-.54,.919,.024,.923,.077)
            }
        }
    }
    for(let k of [-1,1])box(b,0xffebce,k*9.39,H/2,.016,.217,H,.285)
}
function outside(){
    let s=courier.city(),g=group(s,0,.117,0)
    cityBlock(g,-32,15.2,pi,0)
    solid(g,-32,21.1,19.5,11.8)
    const porch=group(g,-32,0,15.2,pi)
    box(porch,0x203541,0,3.129,.785,3.82,.122,1.783)
    box(porch,shine(0xffe6ba),0,3.047,1.373,2.923,.034,.094)
    for(let k of [-1,1]){
        rod(porch,0x314652,[k*1.694,3.909,0],[k*1.694,3.166,1.623],.033)
        box(porch,0x2b4146,k*1.242,1.89,.154,.172,.832,.246)
        box(porch,shine(0xffdd9b),k*1.242,1.89,.206,.131,.72,.205)
    }
    label(porch,'САДОВАЯ   •   8',0,2.767,.875,3.54,.51,'#244354','#fff0d7')
    for(let k of [-1,1]){
        tree(g,-32+12*k,14,1.33,k===1)
        avenueSeat(g,-32+6*k,12.9,pi)
        solid(g,-32+12*k,14,.62,.62)
    }
    const d=group(g,-34,0,-23)
    solid(d,0,-5,31.76,10);solid(d,0,-1.7,9.85,5.63)
    box(d,0xd18a52,0,4.211,-5,31.76,8.422,10)
    cladding(d,0xc97f4f,31.76,8.422,.018,true)
    cladding(d,0xeab675,9.849,9.134,1.116)
    drains(d,15.292,8.4)
    streetAnchor(d,'roof',-8,8.756,-3.6)
    box(d,0x1d414b,0,8.421,-4.685,32.14,.627,11.05)
    box(d,0xf5c584,0,4.567,-1.714,9.849,9.134,5.63)
    for(let k of [-1,1]){
        box(d,0xb6482e,k*4.429,4.541,1.19,.721,9.16,.863)
        box(d,0x18394a,k*.946,1.617,1.123,1.897,3.247,.254)
        for(let j=0;j<2;j++)box(d,0x558592,k*(.5+j*.889),1.85,1.292,.779,2.578,.069)
        box(d,brass,k*.168,1.64,1.381,.065,.758,.119)
        for(let j=0;j<4;j++){
            let x=k*(6.62+j*2.411)
            for(let r=0;r<2;r++){
                box(d,ceramic,x,2.369+r*3.336,.08,1.884,2.529,.219)
                glassFront(d,x,2.369+r*3.336,.248,1.667,2.32,j===1||!r)
                for(let u of [-1,1])box(d,ceramic,x+.355*u,2.369+r*3.336,.301,.061,2.321,.061)
            }
        }
    }
    box(d,0x193e46,0,9.113,-1.58,10.692,.448,7.503)
    box(d,0x244755,0,3.364,2.051,7.136,.249,2.58)
    label(d,'ДЕПО   •   СЕВЕРНОЕ',0,4.47,1.198,7.72,1.173,'#183648','#fff2c6')
    clock(d,0,6.916,1.277,1.266)
    for(let x of [-3.022,3.022]){tube(d,iron,x,1.661,2.901,.134,3.227,.181);solid(d,x,2.901,.38,.38)}
    
    for(let i=0;i<2;i++){
        cityBlock(g,-44+20*i,-49,0,i)
        for(let k of [-1,1])tree(g,-43+20*i+k*5,-43,1.3,!!i)
    }
    solid(g,-34,-54.4,39.6,11.8)
    for(let k of [-1,1]){
        tree(g,-34+12*k,-17,1.37,true)
        avenueSeat(g,-34+8*k,-17,0)
        solid(g,-34+12*k,-17,.64,.64)
    }
    bake(g)
    // The short straight section uses the track profile and spacing from the line.
    const short=group(s,-12,.365,-31,pi),base=group(short,0,0,1.75)
    box(base,0x665f57,0,-.26,0,3.56,.05,50.5)
    for(let k of [-1,1]){
        box(base,0xc7c8bf,k*.761,-.004,0,.112,.028,50.5)
        box(base,0x393e3d,k*.761,-.129,0,.173,.035,50.5)
        box(base,0x66574e,k*.761,-.072,0,.068,.134,50.5)
    }
    for(let i=0;i<67;i++)box(base,i%3?0x938776:0x736d61,0,-.181,(i-33)*.75,2.655,.102,.255)
    bake(base)
    const head=body(short,2,true)
    head.position.z=-9.75
    head.userData.mesh.castShadow=true
    const coach=body(short,2,false)
    coach.position.z=14.646;coach.userData.close.visible=false;coach.userData.mesh.castShadow=true
    solid(short,0,2.1,3.41,49.5)
    truck.park(s)
    installCommerce(s)
    depotStand(s)
    installDistricts(s)
    storyExteriors(s)
    populateAvenues(s)
    southLandscape(s)
    shiftSigns(s)
    dressBoulevard(s)
    return s
}

const db=cityAssets.rail
function binary(s,Type){
    if(Uint8Array.fromBase64)return new Type(Uint8Array.fromBase64(s).buffer)
    let raw=atob(s),a=new Uint8Array(raw.length)
    for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(i)
    return new Type(a.buffer)
}
const geometryCache={},surfaces=Object.values(db.materials).map(([c,...p])=>[new T.Color('#'+c),p])
function unpack(id){
    if(geometryCache[id])return geometryCache[id]
    const g=new T.BufferGeometry(),m=db[id],p=Float32Array.from(binary(m.p,Int16Array),q=>q*.0005)
    let n=binary(m.n,Int8Array),len=p.length/3,normal=new Int8Array(p.length),col=new Float32Array(p.length),info=new Float32Array(len*4)
    for(let i=0;i<len;i++){
        normal.set(n.subarray(i*4,i*4+3),i*3)
        let [c,params]=surfaces[n[i*4+3]]
        c.toArray(col,i*3);info.set(params,i*4)
    }
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    g.setAttribute('color',new T.BufferAttribute(col,3))
    g.setAttribute('finish',new T.BufferAttribute(info,4))
    g.setIndex(new T.BufferAttribute(binary(m.i,len<=65535?Uint16Array:Uint32Array),1))
    return geometryCache[id]=g
}
const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:47,specular:0x48709c})
enamel.userData.persistent=true
enamel.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 finish;varying vec4 vFinish;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=finish;')
    shader.fragmentShader='varying vec4 vFinish;\n'+shader.fragmentShader
    .replace('#include <lights_phong_fragment>',`#include <lights_phong_fragment>
        material.specularStrength*=.08+vFinish.x*.86+vFinish.z*.64;
        material.specularShininess=9.+81.*pow(1.-vFinish.y,2.);
        totalEmissiveRadiance=diffuseColor.rgb*vFinish.w*.82;
    `)
    .replace('#include <opaque_fragment>',`
        vec3 reflection=reflect(-normalize(vViewPosition),normal);
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 env=vec3(.11,.18,.27)*smoothstep(-.4,.48,reflection.y);
        env+=vec3(.63,.42,.19)*smoothstep(.162,.185,reflection.y)*(1.-smoothstep(.185,.241,reflection.y));
        outgoingLight+=env*(.2+.65*edge)*(vFinish.z*.7+vFinish.x*.25);
        #include <opaque_fragment>`)
}
const stock=[
 {key:'Express',title:'Грузовой',abbr:'ВЛ-042',tag:'Электровоз',task:'Контейнеры',color:'#ffbb50',length:9.72,first:17.965,gap:16.49,cars:9,max:90,mass:786,power:.49,delay:1.75,brake:.87,stop:'Лесной порт',middle:'Сортировочная',route:'Грузовая ветка',accent:0x146763,cash:3820},
 {key:'Diesel',title:'Тепловоз',abbr:'ТЭП70-116',tag:'Пассажирский',task:'Пригородный рейс',color:'#ff8166',length:10.91,first:22.972,gap:24.175,cars:5,max:140,mass:426,power:.699,delay:1.21,brake:1.05,stop:'Приозёрск',middle:'Медвежья Гора',route:'Озёрная ветка',accent:0x164941,cash:4520},
 {key:'Sapsan',title:'Сапсан',abbr:'ЭВС-027',tag:'Скоростной',task:'Скоростной рейс',color:'#81d5ff',length:12.62,first:24.396,gap:24.186,cars:7,max:250,mass:549,power:1.114,delay:.72,brake:1.304,stop:'Новая Ладога',middle:'Сосновый Бор',route:'Скоростная линия',accent:0xf7fbff,cash:5350}
]
const halos=canvasMat(96,96,g=>{
    let a=g.createRadialGradient(48,48,1,48,48,48)
    ;[[0,'#fffada'],[.11,'#ffeabdba'],[.21,'#ffd89944'],[.63,'#ffb45115'],[1,'#ffac3800']].forEach(([d,c])=>a.addColorStop(d,c))
    g.fillStyle=a;g.fillRect(0,0,96,96)
},true,true)
const haloMat=new T.SpriteMaterial({map:halos.map,blending:T.AdditiveBlending,transparent:true,opacity:.76,depthWrite:false})
function halo(p,x,y,z,d){
    const l=new T.Sprite(haloMat);l.position.set(x,y,z);l.scale.set(d,d,1);p.add(l);return l
}
const lowBodies={}
function inexpensive(type){
    if(lowBodies[type])return lowBodies[type]
    const g=new T.Group(),m=stock[type]
    const L=m.gap-.5
    for(let k of [-1,1]){
        box(g,0x151f26,0,.62,k*L*.329,2.573,1.05,3.8)
        box(g,0x425160,0,.963,0,2.467,.498,L+.566)
    }
    if(!type){
        box(g,0x1d483c,0,1.255,0,2.987,.29,15.542)
        box(g,m.accent,0,2.743,0,2.457,2.686,12.254)
        for(let k of [-1,1]){
            for(let i=0;i<20;i++)box(g,0x134655,k*1.231,2.768,(i-9.5)*.597,.015,2.55,.09)
            box(g,0xe3ab45,k*1.242,3.21,2.422,.038,.789,3.873)
        }
    }else{
        box(g,m.accent,0,2.702,0,3.141,2.982,L)
        box(g,0x8e9ba8,0,4.126,0,2.738,.33,L-.127)
        for(let k of [-1,1]){
            box(g,0x182737,0,2.667,k*L/2,1.718,2.797,.571)
            box(g,0x17304a,k*1.58,2.682,0,.083,1.337,21.127)
            box(g,type===2?0xc7322a:0xdfb57b,k*1.579,1.682,0,.054,.271,L-.206)
            for(let j=0;j<10;j++)box(g,j%3?shine(0xffcd83):0x355468,k*1.633,2.726,-8.431+j*1.875,.04,1.078,1.45)
        }
    }
    return lowBodies[type]=bake(g)
}
function body(p,id,head){
    let a=group(p),m=stock[id]
    let mesh=new T.Mesh(unpack(m.key+(head?'':'Coach')),enamel)
    a.add(mesh)
    const close=head?null:inexpensive(id).clone()
    if(close)a.add(close)
    if(head){
        const dots=[[[0,4.2,9.93],[1.235,1.84,9.72]],[[.175,4.143,10.97],[1.231,1.851,10.935]],[[.78,1.964,11.971]]][id]
        for(let [x,y,z] of dots)for(let k of x?[-1,1]:[1])halo(a,x*k,y,-z,1.56)
    }
    shadow(a,0,0,5.852,head?m.length*2.799:m.gap*1.488,.029)
    a.userData={mesh,close}
    return a
}
function train(parent,id,reversed=false){
    const root=group(parent),units=[],m=stock[id]
    for(let i=0;i<=m.cars;i++){
        const tail=id===2&&i===m.cars
        const part=body(root,id,!i||tail)
        units.push({part,shift:i?m.first+(i-1)*m.gap+(tail?.207:0):0,tail})
    }
    return {root,units,id,reversed}
}
function moveTrain(t,p,v=0,inside=false){
    const dir=t.reversed?-1:1, offset=dir<0?-5.75:0
    for(const [i,{part,shift,tail}] of t.units.entries()){
        const pos=p-dir*shift
        part.visible=!(inside&&dir===1)
        if(!part.visible)continue
        pin(part,pos,offset)
        if(tail!==t.reversed)part.rotation.y+=pi
        const {mesh,close}=part.userData
        const d=part.position.distanceTo(eye.position)
        if(close){mesh.visible=d<54;close.visible=!mesh.visible}
        if(d>470)part.visible=false
        part.rotation.z=v*.00021*sin(pos*.082)
        part.position.y+=v*.00019*(.5+.5*cos(pos*.53))
    }
}
function encounters(){
    if(!run)return
    for(let train of visitors)train.root.visible=false
    const n=round((run.p-653)/1230)
    if(n<0)return
    const ds=run.p-(653+n*1230)
    if(abs(ds)>340)return
    let train=visitors[(run.id+(n%2)+1)%3]
    train.root.visible=true
    moveTrain(train,run.p-2*ds-6,run.v)
}

let track,formation,visitors,routeId=0,run=null
let tiles=new Map(),assets=new Map()
const stepSize=120
function pathX(d){
    if(d<155)return 0
    let a=d-155,f=[1.11,.933,.693][routeId]
    return (38*(1-cos(a/171*f))-16*(1-cos(a/87*f)))/f
}
function heading(d){return -atan((pathX(d+2)-pathX(d-2))*.25)}
function at(d,dx=0,y=0){let a=heading(d);return v3(pathX(d)+dx*cos(a),y,-d-dx*sin(a))}
function pin(g,d,x=0,y=0){
    g.position.copy(at(d,x,y));g.rotation.y=heading(d);return g
}
// A small pool of reusable meshes for the landscape. Only nearby 120 m sections are resident.
function asset(id,f){
    if(!assets.has(id)){
        let a=new T.Group()
        f(a);assets.set(id,bake(a))
    }
    return assets.get(id)
}
function stationKit(name,freight){
    return asset('stop'+name+Number(freight),b=>{
        box(b,0x756f69,0,.369,0,6.42,1.48,24.023)
        box(b,0xd1bca6,0,1.104,0,6.442,.151,24.021)
        box(b,0xf5c345,-2.588,1.188,0,.219,.02,24.013)
        for(let j=-5;j<=6;j++)box(b,0xa59991,-.17,1.187,j*2-.5,5.912,.014,.026)
        if(freight){
            for(let i=0;i<3;i++){
                box(b,[0xd6832b,0x277780,0xa83c25][i],2.08,2.54,i*7.311-7.3,2.364,2.713,6.779)
                for(let j=-7;j<8;j++)box(b,0x354956,.89,2.54,i*7.311-7.3+.44*j,.025,2.554,.045)
            }
        }else{
            for(let z of [-8,0,8]){
                box(b,0x245067,.528,3.386,z,.166,4.521,.224)
                for(let k of [-1,1])rod(b,0x245067,[.528,4.466,z],[.528+k*2.385,5.526,z],.085)
                box(b,shine(0xffe6bc),-.617,5.361,z,.259,.074,5.08)
            }
            box(b,0x275360,.249,5.661,0,6.473,.241,24.187)
            box(b,0xefbf6a,-2.973,5.666,0,.128,.169,24.184)
            let seats=group(b,.066,1.182,3.6,-pi/2);bench(seats,0,0)
        }
        let signboard=group(b,-1.34,0,-6.76,-pi/2)
        box(signboard,0x19354a,0,3.96,0,5.316,1.076,.164)
        for(let k of [-1,1])box(signboard,0x354859,k*1.941,2.746,0,.084,3.163,.095)
        label(signboard,name.toUpperCase(),0,3.96,.118,5.155,.9,'#173648','#f6f7ee')
    })
}
function makeSignal(isStop){
    const s=new T.Group(),a=group(s)
    tube(a,0x657277,0,2.469,0,.091,4.936,.117)
    box(a,0x252f35,0,4.364,0,.762,2.274,.388)
    for(let i=0;i<3;i++){
        box(a,ink,0,5.201-i*.57,.262,.638,.071,.399)
        litDisc(a,0,4.989-i*.57,.193,.218,0x192331)
    }
    box(a,ceramic,0,1.511,0,.441,.994,.246)
    bake(a)
    for(let i=0;i<3;i++)litDisc(s,0,4.989-i*.57,.228,.181,[0xff412c,0xffbd3b,0x5bfc99][i])
    s.userData.station=isStop
    return s
}
function aspect(o,i){
    for(let k=0;k<3;k++)o.children[k+1].visible=(k===i)
}
function signKit(){
    return asset('whistleSign',g=>{
        box(g,0x495160,0,1.27,0,.097,3.737,.124)
        box(g,0x172b3b,0,2.715,0,.9,.962,.161)
        label(g,'С',0,2.715,.091,.791,.852,'#fff6dc','#212d35')
    })
}
function railPoles(){
    return asset('portal',g=>{
        for(let x of [-9.6,3.84]){
            box(g,0x78797b,x,3.64,0,.211,8.48,.249)
            box(g,0x55585a,x,.3,0,.493,1.271,.481)
            box(g,0xeff0dc,x,1.774,0,.237,.784,.282)
            rod(g,0x716965,[x,6.16,0],[x-sign(x)*1.48,7.44,0],.06)
        }
        for(let y of [7.409,7.92])box(g,0x565d60,-2.884,y,0,13.815,.088,.161)
        for(let j=0;j<14;j++)box(g,0x636566,-9.41+j,7.66,0,.073,.684,.063,0,0,j%2?.726:-.726)
        for(let x of [0,-5.75]){
            rod(g,0x484441,[x+1.273,7.45,0],[x,5.424,0],.032)
            rod(g,0x595456,[x,7.441,0],[x,5.392,0],.037)
            for(let j=0;j<5;j++)tube(g,0x37484d,x,7.302-j*.133,0,.122,.061)
        }
    })
}
function rowhouses(kind){
    return asset('house'+kind,g=>{
        let h=6.9+kind*3.09
        box(g,[0xf0cd91,0x9ca7a1,0xc58263][kind],0,h/2-.2,0,13.213,h+1.4,8.526)
        box(g,0x665862,0,h+.496,0,13.679,.527,8.929)
        for(let k=0;k<kind+2;k++){
            for(let j=-3;j<=3;j++)box(g,(j+2*k)%5===0?shine(0xffdaa3):0x455b67,j*1.754,2.135+k*3,4.271,1.156,1.646,.09)
            box(g,0xecd7b5,0,.792+k*3,4.281,13.22,.19,.108)
        }
        box(g,0x5f686a,3.85,h+1.18,0,2.316,1.494,2.035)
    })
}
const defaultTint=new T.Color()
function instances(parent,geometry,points){
    if(!points.length)return
    const obj=new T.InstancedMesh(geometry,instanceMat,points.length)
    const temp=new T.Object3D()
    for(let i=0;i<points.length;i++){
        const [p,w,h,d,c,a=0,b=0,z=0]=points[i]
        temp.position.copy(p);temp.rotation.set(b,a,z,'YXZ')
        temp.scale.set(w,h,d);temp.updateMatrix()
        obj.setMatrixAt(i,temp.matrix)
        obj.setColorAt(i,defaultTint.setHex(c))
    }
    obj.computeBoundingSphere();parent.add(obj)
}
const instanceMat=new T.MeshLambertMaterial(),trunk=new T.CylinderGeometry(.62,1,1,6),fir=new T.ConeGeometry(1,1,7)
// A hill spans more than one 120 m tile. Clear its entire footprint against
// the curved double track, including camera headroom on the outside of bends.
function hillside(d,x,w,h,l,color){
    const p=at(d,x,-9),k=sign(x)
    const begin=-p.z-l-4,end=-p.z+l+4
    const n=ceil((end-begin)/8)
    let limit=-Infinity
    for(let i=0;i<=n;i++)limit=max(limit,k*pathX(begin+(end-begin)*i/n))
    // |pathX'| <= 38/171 + 16/87 < 0.41. Between sample centres the
    // alignment can move at most 1.64 m. The second track is 5.75 m to the left.
    const clear=48+1.65+(k<0?5.75:0)
    p.x=k*max(k*p.x,limit+w+clear)
    return [p,w,h,l,color]
}
function sectionAt(n){
    let g=new T.Group(),boxes=[],leaves=[],trunks=[],pines=[],spheres=[]
    const start=n*stepSize,end=start+stepSize,mid=start+60
    let r=(1738+n*127+42*routeId)>>>0
    function roll(){r=(Math.imul(1664525,r)+1013904223)>>>0;return r/4294967296}
    const places=run?run.places:[{p:0,name:'Северное'}]
    const stop=places.find(st=>mid>=st.p-189&&mid<st.p+55)
    const bridge=!stop&&n>1&&((n+routeId*3)%14==6||(n+routeId*3)%14==7)
    const village=!!stop||n%11===5
    const wire=routeId!==1
    const stripes=[]
    function ribbon(off,w,y,c){
        const points=[]
        for(let d=start;d<=end;d+=4){
            for(let k of [-.5,.5])points.push(at(d,off+k*w,y))
        }
        stripes.push({c,points})
    }
    function line(x,y,d,w,h,l,c){
        let t=at(d,x,y)
        boxes.push([t,w,h,l,c,heading(d)])
    }
    if(bridge){
        boxes.push([v3(pathX(mid),-6.637,-mid),1120,.989,126,0x538da2])
        for(let i=0;i<107;i++){
            let d=start+roll()*120
            line((roll()-.5)*188,-6.135,d,roll()*7,.031,.167,0x92babf)
        }
        for(let k of [-1,1]){
            ribbon(-2.87+k*6.448,.23,1.02,0x983f2e)
            ribbon(-2.87+k*6.448,.32,.38,0xc16142)
            for(let i=0;i<60;i++)line(-2.87+k*6.448,.387,start+2*i,.103,1.422,.095,0x874737)
            for(let i=0;i<4;i++){
                let x=-2.87+k*7,d=start+15+i*30
                line(x,4.983,d,.475,10.262,.57,0xa14534)
                for(let l of [-1,1]){
                    const a=at(d,x,9.711),b=at(d+14.94*l,x,-.14)
                    let v=b.clone().sub(a)
                    boxes.push([a.addScaledVector(v,.5),.418,.511,v.length(),0xa14534,atan2(v.x,v.z),asin(-v.y/v.length())])
                }
                line(-2.87,9.939,d,14.61,.426,.391,0xbd5036)
            }
        }
        ribbon(-2.875,12.735,-.332,0x60585b)
    }else{
        boxes.push([v3(0,-1.453,-mid),1190,1.971,120.042,routeId===1?0x989d67:0x8c9e64])
        for(let k of [-1,1]){
            for(let j=0;j<7;j++){
                let x=k*(100+roll()*225)
                spheres.push(hillside(start+roll()*120,x,35+roll()*92,23+roll()*69,40+roll()*105,pick([0x5e8082,0x789187,0x738a83],j)))
            }
            let count=village?20:63
            for(let i=0;i<count;i++){
                let x=(k===1?(stop?36:8):16)+roll()**1.5*98,d=start+roll()*120
                if(village&&x<40)x+=28
                let h=4.2+roll()*9
                leaves.push([at(d+1.4,x*k+.9,-.51),h*.391,.119,h*.717,0x646e40,.72])
                trunks.push([at(d,x*k,h*.187),.178,h*.61,.18,0x684d3c])
                if((i+routeId)%3){
                    for(let j=0;j<3;j++)pines.push([at(d,x*k,h*(.41+.196*j)),h*(.234-.048*j),h*(.626-j*.097),h*(.234-.048*j),pick([0x244e42,0x305b43,0x3e7054,0x477758],i%2+j)])
                }else {
                    let c=pick([0xd38438,0x9ca93e,0x699248,0xefbb49,0x51814a],i)
                    for(let j=-1;j<2;j++)leaves.push([at(d+j*1.44,x*k,h*(j?.482:.711)),2.639,h*.356,2.373,c])
                }
            }
            if(village)for(let j=0;j<6;j++){
                let h=rowhouses(floor(roll()*3)).clone()
                pin(h,start+10+j*19,(25+roll()*4)*k,-.29);h.rotation.y-=k*pi/2;g.add(h)
            }
        }
    }
    ribbon(-2.89,11.513,-.378,0x8a8275)
    for(let x of [0,-5.75]){
        ribbon(x,3.561,-.234,0x665f57)
        for(let k of [-1,1]){
            ribbon(x+k*.761,.112,-.004,0xc7c8bf)
            ribbon(x+k*.761,.173,-.129,0x393e3d)
        }
        for(let i=0;i<160;i++){
            let d=start+i*.75
            line(x,-.181,d,2.655,.102,.255,(i%3===0?0x736d61:0x938776))
        }
        // Three-dimensional rail web and wire sections follow the local curve.
        for(let d=start;d<end;d+=6){
            for(let k of [-1,1])line(x+k*.761,-.072,d+3,.068,.134,6.4,0x66574e)
            if(wire)for(let y of [5.485,6.22])line(x,y,d+3,.025,.025,6.42,0x403e3e)
        }
    }
    const p=[],colors=[],idx=[]
    for(let {c,points} of stripes){
        let start=p.length/3,ink=defaultTint.setHex(c)
        for(let j=0;j<points.length;j++){
            points[j].toArray(p,p.length);ink.toArray(colors,colors.length)
            if(j%2===0&&j+2<points.length){
                let a=start+j;idx.push(a,a+1,a+2,a+1,a+3,a+2)
            }
        }
    }
    if(!bridge&&!stop){
        for(let i=0;i<94;i++){
            const k=i%2?1:-1,z=start+roll()*120,x=(k>0?3.5:9)+roll()*8
            const a=roll()
            if(i%4===0){
                const h=.433+a*1.03
                leaves.push([at(z,x*k,-.295),h*1.43,h,h,pick([0x66813b,0x628048,0x728a47],i)])
            }else{
                leaves.push([at(z,x*k,-.461),.23+a,.172,.39+a,pick([0x79854c,0x9eae61,0xafaf66,0x86974e],i)])
            }
        }
        for(let i=0;i<42;i++){
            const d=start+roll()*120,x=i%2?3.21:-8.81
            leaves.push([at(d,x,-.36),roll()*.34+.15,.129+roll()*.21,.19+roll()*.25,pick([0x847b65,0x6a7160,0x9c937d],i)])
        }
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(p,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(idx);geom.computeVertexNormals()
    let mesh=new T.Mesh(geom,paint);mesh.userData.unique=true;g.add(mesh)
    if(wire&&!stop)for(let d=start;d<end;d+=40){
        const c=pin(railPoles().clone(),d);c.userData.pole=d;g.add(c)
    }
    for(let st of places)if(st.p>0&&st.p-655>=start&&st.p-655<end)g.add(pin(signKit().clone(),st.p-655,3.014))
    for(let d=start;d<end;d+=24){
        let place=places.find(st=>d>=st.p-140&&d<=st.p+13)
        if(place){
            let freight=routeId===0&&place.p>0
            g.add(pin(stationKit(place.name,freight).clone(),d,5.886))
            if(!freight&&d%48===0){
                let man=passengerMesh().clone()
                g.add(pin(man,d-2,4.66,1.202));man.rotation.y-=1.17
            }
        }
    }
    let signalPoint=places.find(st=>st.p+21>=start&&st.p+21<end)
    if(signalPoint||n%3===1){
        let d=signalPoint?signalPoint.p+21:start+23
        const lamp=makeSignal(!!signalPoint);lamp.children[0].traverse(m=>{if(m.isMesh)m.userData.unique=true})
        pin(lamp,d,signalPoint?2.36:2.909,0);g.add(lamp)
        g.userData.signal={d,lamp,place:signalPoint}
    }
    for(let i=0;i<6;i++)for(let k of [-1,1]){
        if(bridge||stop)continue
        const x=k==1?4.8:-10.389,d=start+20*i
        line(x,.327,d,.171,1.327,.158,0xffeecb)
        line(x,.841,d,.184,.217,.177,0x2a3c48)
    }
    instances(g,cube,boxes);instances(g,icos[0],leaves);instances(g,icos[1],spheres)
    instances(g,trunk,trunks);instances(g,fir,pines)
    return g
}
function passengerMesh(){
    return asset('person',g=>{
        for(let k of [-1,1]){
            rod(g,ink,[.124*k,.078,0],[.103*k,.8,0],.083,.112)
            box(g,0x2c3546,k*.119,.071,.035,.178,.134,.291)
            rod(g,0x94332b,[k*.208,1.262,0],[k*.307,.856,.057],.08)
        }
        tube(g,0xa44024,0,1.027,0,.223,.638,.284)
        ball(g,0xe09b66,0,1.536,0,.171,.221,.162)
        ball(g,0x432916,0,1.665,-.017,.186,.126,.184)
        box(g,0x546977,.394,.596,.07,.29,.578,.389)
    })
}
function trimTiles(){
    for(let [k,obj] of tiles)drop(k,obj)
}
function drop(k,obj){
    track.remove(obj)
    obj.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.unique)o.geometry.dispose()})
    tiles.delete(k)
}
function stream(d){
    const base=floor(d/stepSize),back=base-4,front=base+5
    for(let [k,obj] of tiles)if(k<back||k>front)drop(k,obj)
    for(let k=back;k<=front;k++){
        if(!tiles.has(k)){let o=sectionAt(k);track.add(o);tiles.set(k,o)}
        const sec=tiles.get(k)
        for(let v of sec.children)if(v.userData.pole!==undefined){
            v.visible=!(viewId===2&&mode==='rail'&&abs(v.userData.pole-d)<23)
        }
        const sig=sec.userData.signal
        if(sig){
            const {place,lamp,d:pos}=sig
            const stop=run&&place&&place.p>0&&place.p>=run.goal.p
            aspect(lamp,stop?0:run&&!place&&run.goal.p-pos<680&&pos<run.goal.p?1:2)
        }
    }
}
function layout(){
    if(track){
        trimTiles();track.userData.dome?.geometry.dispose();track.userData.dome?.material.dispose();track.clear();allScenes.splice(allScenes.indexOf(track),1)
    }
    track=scene(false);track.userData.sun.castShadow=false
    track.userData.sun.position.set(58,78,62)
    track.fog=new T.FogExp2(routeId===2?0xf9dfc7:0xffe6ce,.00478)
    track.userData.sun.intensity=2.36
    dome(track,routeId)
    formation=train(track,routeId)
    visitors=stock.map((_,i)=>train(track,i,true))
    stream(0)
    encounters()
    for(let t of visitors)t.root.visible=false
}

const cabView=new T.PerspectiveCamera(64,1,.022,6)
const cabs=[]
function instrumentFace(maximum,unit,light=false,pressure=false){
    const c=light?'#283945':'#eaf6ff'
    return canvasMat(384,384,(g,W,H)=>{
        g.beginPath();g.arc(192,192,192,0,tau);g.clip();g.fillStyle=light?'#e4d7b5':'#13232d';g.fillRect(0,0,W,H)
        g.translate(192,192)
        g.textAlign='center';g.textBaseline='middle'
        const ticks=pressure?10:maximum/20
        for(let i=0;i<=ticks*4;i++){
            const a=(i/(ticks*4)-.5)*4.65
            g.save();g.rotate(a)
            g.strokeStyle=i>ticks*3.59?'#df5839':c;g.lineWidth=i%4?2:4
            g.beginPath();g.moveTo(0,-173);g.lineTo(0,-(i%4?162:142));g.stroke()
            g.restore()
            if(i%4===0){
                g.fillStyle=c;g.font='bold '+(ticks>10?23:29)+'px Arial';g.fillText(String(round(i*maximum/(ticks*4))),118*sin(a),-118*cos(a))
            }
        }
        g.fillStyle=c;g.font='bold 24px Arial';g.fillText(unit,0,79)
        g.fillRect(-21,-63,42,4)
        g.fillRect(-12,-54,24,3)
    })
}
function cockpit(id){
    const skin=products[account.finish],cacheKey=id+100*(1+account.finish)
    if(cabs[cacheKey])return cabs[cacheKey]
    const cab=new T.Scene(),g=group(cab),meter=[],arms=[],spec=stock[id]
    cab.add(new T.HemisphereLight(0xfff0d7,0xb69d8c,1.947))
    const sun=new T.DirectionalLight(0xffe6c6,1.68);sun.position.set(1.43,3.456,-4);cab.add(sun)
    const shell=skin?.color??[0x336468,0x62847e,0x98a6ac][id],side=skin?0x40525c:[0xc3bca7,0xb0a386,0xc0c9d0][id],metal=0x5b7076,black=0x11232a,sea=0x25363e
    const base=group(g,0,-.52,-1.052)
    base.rotation.x=-.342
    box(base,shell,0,0,0,2.822,.453,.232)
    box(base,black,0,.224,.017,2.776,.046,.277)
    box(base,skin?shine(skin.trim):metal,0,.218,.153,2.688,.018,.022)
    box(g,shell,0,-.789,-.734,2.975,.157,1.486)
    box(g,sea,0,-.709,-.577,2.779,.035,.416)
    box(g,side,0,.965,-.823,3.298,.335,2.987)
    // Moulded hood and windscreen seals
    for(let k of [-1,1]){
        let tilt=(id===2?.259:.107)*k
        box(g,black,k*1.214,.239,-1.324,.126,1.381,.172,0,0,tilt)
        box(g,side,k*1.29,.244,-1.312,.131,1.448,.188,0,0,tilt)
        box(g,metal,k*1.184,.237,-1.234,.019,1.384,.022,0,0,tilt)
        box(g,black,k*1.486,.36,-.14,.096,1.051,.105)
        box(g,side,k*1.438,-.6,-.47,.182,.521,1.852)
        box(g,black,k*1.418,-.316,-.47,.168,.075,1.81)
        box(g,metal,k*1.442,.863,-.436,.161,.143,1.867)
        for(let j=0;j<3;j++)litDisc(g,k*(1.231-.043*j),-.133+.28*j,-1.214,.0121,0x72817e)
        if(id!==2){
            const x=id===1?-.465:-.537
            if(k===-1)box(g,black,x,.222,-1.342,.094,1.462,.108)
            if(k===-1)box(g,side,x,.244,-1.276,.057,1.386,.052)
        }
        const wiper=group(cab,.643*k,-.295,-1.403)
        const w=group(wiper)
        rod(w,0x101c27,[0,0,.013],[.337*k,.186,.015],.013)
        rod(w,0x17252a,[.329*k,.156,0],[.433*k,.612,.018],.015)
        rod(w,0x4a5050,[.324*k,.19,.021],[.413*k,.486,.023],.007)
        bake(w);arms.push(wiper)
        for(let j=0;j<3;j++)box(g,0x222e34,k*.891,.681+j*.038,-1.173,.392,.014,.025)
    }
    const brow=id===2?.766:.683
    box(g,black,0,brow,-1.327,2.695,.121,.254)
    box(g,side,0,brow+.15,-1.275,2.716,.233,.286)
    box(g,shell,0,brow+.235,-1.13,2.819,.09,.148)
    for(let i=-1;i<=1;i++){
        box(g,0x293736,.628*i,brow-.018,-1.186,.525,.084,.085)
        for(let k of [-1,1])box(g,metal,.628*i+.216*k,brow-.016,-1.136,.032,.064,.04)
    }
    function dial(x,y,r,num,title,source){
        const p=group(base,x,y,.164)
        for(let [rad,z,c] of [[1.14,-.024,black],[1.062,.003,metal],[1,.013,black]]){
            tube(p,c,0,0,z,r*rad,.035,r*rad,32,pi/2)
        }
        const c=instrumentFace(num,title,id===1,source==='air')
        let t=face(p,c,0,0,.034,r*2,r*2)
        t.material.side=T.DoubleSide;t.material.alphaTest=.486
        const dialRoot=group(cab)
        const hand=group(dialRoot)
        box(hand,shine(0xff5523),0,r*.338,0,.009,r*1.091,.011)
        litDisc(hand,0,0,.009,.014,0xd7d3c7)
        bake(hand)
        p.updateWorldMatrix(true,false)
        p.getWorldPosition(dialRoot.position);p.getWorldQuaternion(dialRoot.quaternion)
        dialRoot.translateZ(.052)
        meter.push({hand,num,source})
    }
    let display,screenCtx
    function lcd(x,y,w,h){
        box(base,black,x,y,.158,w+.066,h+.059,.063)
        box(base,metal,x,y,.193,w+.028,h+.026,.02)
        display=canvasMat(640,336,(c)=>{screenCtx=c})
        face(base,display,x,y,.212,w,h)
        for(let i=-3;i<=3;i++)box(base,i===3?0xf78e41:0x758790,x+w*i/8,y-h*.5-.021,.203,.037,.013,.024)
    }
    function keys(x,y,n,k){
        for(let i=0;i<n;i++)for(let j=0;j<k;j++){
            const a=x+i*.071,b=y-j*.065
            box(base,black,a,b,.141,.064,.06,.022)
            box(base,pick([0x6a8b86,0x3c5960,0xcef1d3,0x40525c,0xcc583c,0x1ba994],i+3*j+id),a,b,.162,.048,.042,.026)
        }
    }
    if(id===1){
        box(base,0x2d514e,.024,.021,.129,1.38,.359,.04)
        dial(-.041,.033,.145,160,'км/ч','speed')
        dial(-.354,.043,.104,10,'кгс/см²','air')
        dial(.275,.048,.103,100,'ТЯГА','power')
        dial(.527,.046,.093,10,'МАСЛО','oil')
        lcd(-.901,.035,.304,.167)
        keys(.752,.142,5,4)
        for(let j=0;j<8;j++)box(base,j%3===0?shine(0xffc14b):0x162a25,-.462+.118*j,-.153,.163,.086,.029,.041)
    }else if(!id){
        dial(-.256,.031,.13,120,'км/ч','speed')
        dial(-.562,.036,.097,10,'БАР','air')
        lcd(.247,.034,.524,.27)
        keys(.669,.133,6,4);keys(-1.018,.123,4,4)
        for(let j=0;j<6;j++)litDisc(base,-.621+j*.13,-.154,.154,.027,j%2?0x83dd9a:0xdfa33f)
    }else{
        box(base,0x222e38,0,0,.121,2.394,.405,.045)
        lcd(.014,.017,.628,.326)
        dial(.541,.024,.122,280,'км/ч','speed')
        dial(-.513,.025,.113,10,'БАР','air')
        keys(.785,.136,5,5);keys(-1.054,.133,5,5)
    }
    if(skin){
        for(let k of [-1,1]){
            box(g,shine(skin.trim),k*1.223,.235,-1.227,.019,1.361,.038,0,0,(id===2?.259:.107)*k)
            box(base,shine(skin.trim),k*.785,-.182,.163,.848,.024,.021)
        }
        box(g,shine(skin.trim),0,brow-.036,-1.166,2.44,.022,.021)
    }
    const levers=[]
    for(let k of [-1,1]){
        const x=k*.531
        box(g,metal,x,-.679,-.711,.208,.087,.367)
        box(g,black,x,-.628,-.712,.082,.026,.316)
        for(let j=0;j<8;j++)box(g,ceramic,x+k*.063,-.632,-.849+j*.04,.036,.014,.009)
        const axis=group(cab,x,-.631,-.685)
        rod(axis,0x718386,[0,0,0],[0,.17,0],.022)
        box(axis,k>0?0xc84329:0x16292e,0,.177,0,.171,.071,.074)
        box(axis,k>0?0xfec082:0xbee9e6,0,.213,0,.13,.008,.021)
        bake(axis);levers.push(axis)
        for(let j=0;j<4;j++)tube(g,j===2?shine(0xff9a32):0x78a6a4,k*(.253+j*.058),-.682,-.734,.022,.038)
    }
    bake(g)
    let stamp=''
    function update(){
        const r=run, speed=round(r.v*3.6),power=round(r.effort*100),air=r.brake*5.7
        const values={speed,power,air,oil:3.47+power*.035}
        for(let m of meter)m.hand.rotation.z=(.5-values[m.source]/m.num)*4.65
        levers[0].rotation.x=-.72*r.effort+.34
        levers[1].rotation.x=-.91*r.brake+.427
        for(let j=0;j<2;j++)arms[j].rotation.z=(j?1:-1)*(.787+(r.wipers?1.18*(.5+.5*sin(r.time*4.32)):0))
        const dist=max(0,round(r.goal.p-r.p)),lim=limitAt(r.p)
        const key=[speed,power,dist,lim,r.total,r.idx,round(air*10)].join()
        if(stamp===key)return
        stamp=key
        const c=screenCtx
        c.fillStyle='#061d27';c.fillRect(0,0,640,336)
        c.fillStyle='#235166';c.fillRect(0,0,640,57)
        function text(t,x,y,size,color='#e7feff'){
            c.fillStyle=color;c.font='bold '+size+'px Arial';c.fillText(t,x,y)
        }
        text(spec.abbr,16,42,38)
        text('ПУТЬ  1',474,42,31,'#7cfbc3')
        text(String(speed),25,185,127,speed>lim?'#ff765a':'#ffe995')
        text('км/ч',35,226,32)
        text('ЛИМИТ   '+lim,309,114,40)
        text('ТЯГА     '+power+'%',309,171,36,'#74f3c1')
        text('ТОРМОЗ   '+air.toFixed(1),309,221,31,'#ffb791')
        c.fillStyle='#40677a';c.fillRect(28,253,578,12)
        c.fillStyle='#53edbc';c.fillRect(28,253,578*min(1,r.p/r.total),12)
        text(dist+' м',27,313,39);text('ДО ОСТАНОВКИ',290,311,34)
        display.map.needsUpdate=true
    }
    return cabs[cacheKey]={cab,update}
}
function displayCab(){
    const c=cockpit(run.id)
    c.update()
    cabView.aspect=eye.aspect;cabView.fov=eye.aspect<1.17?74:64;cabView.updateProjectionMatrix()
    cabView.rotation.set(-.073+look.pitch,look.yaw,0,'YXZ')
    renderer.autoClear=false;renderer.clearDepth();renderer.render(c.cab,cabView);renderer.autoClear=true
}

const distances=[0,5000,10000,50000]
const series=['Короткий','5 км','10 км','50 км']
function lengthFor(i,j){return distances[j]||[2400,3200,4800][i]}
const demoVersion=typeof location!=='undefined'&&(new URLSearchParams(location.search).get('mode')==='test'||location.hash==='#test')
const saveSlot=demoVersion?'gorodTestV7':'gorodSmenV1'
function checkProfile(){
    let a={cash:demoVersion?15000000:0,days:0,km:0,best:0,own:[false,false,false],mute:false,help:true,history:[]}
    try{return Object.assign(a,JSON.parse(localStorage[saveSlot]||'{}'))}catch{return a}
}
const account=checkProfile()
function save(){
    account.clock=minute
    try{localStorage[saveSlot]=JSON.stringify(account)}catch{if(!account.warned){notify('Браузер блокирует сохранение прогресса',true);account.warned=true}}
}
const improvements=[
    ['Точный дальномер',2400,'Показывает десятые доли метра у знака остановки.'],
    ['Сменный термос',3100,'Приносит 300 ₽ к каждой смене за готовность к рейсу.'],
    ['Клуб машинистов',6400,'Добавляет 10% к базовой оплате каждого рейса.']
]
function createRun(id,len){
    const train=stock[id],total=lengthFor(id,len)
    let places=[{name:'Северное',p:0}]
    if(len!==0){
        let stops=len===3?5:2
        for(let i=1;i<stops;i++){
            places.push({p:round(total*i/stops),name:[train.middle,'Ясные Ключи','Мостовая','Верховье'][i-1]})
        }
    }
    places.push({p:total,name:train.stop})
    let sections=[]
    for(let i=1;i<places.length;i++){
        const a=places[i-1].p,b=places[i].p,d=b-a
        sections.push([a,[50,70,95][id]],[a+min(510,round(d*.133)),train.max])
        if(d>4700&&(id!==2||a>0))sections.push([a+round(d*.46),[65,95,160][id]],[a+round(d*.62),train.max])
        sections.push([b-min(round(d*.236),[360,577,1160][id]),[55,85,130][id]])
    }
    return {id,len,total,train,places,sections,goal:places[1],idx:1,p:0,v:0,effort:0,brake:0,control:0,time:0,dwell:0,state:'ready',fine:0,service:0,precise:0,peak:0,over:0,amount:round(train.cash*sqrt(total/lengthFor(id,0))),wipers:false,horn:false,hornBonus:0,hornAsked:false,assist:account.help,bell:0,overrun:0,delta:0,emergency:false,prev:0,bonus:0,fast:false}
}
function limitAt(p){
    let lim=run.sections[0][1]
    for(const [d,n] of run.sections)if(p>=d)lim=n
    return lim
}
function requiredDecel(v,a,m=run.train){
    return max(0,(v*v-a*a)/(2*m.brake*.83)+(v-a)*m.delay*.84)
}
function targetSpeed(d,m){
    const B=m.brake*.72,t=m.delay*.661
    return sqrt(max(0,(B*t)**2+2*B*max(0,d-.35)))-B*t
}
function guidance(r){
    const lim=limitAt(r.p),d=r.goal.p-r.p
    let allowed=lim/3.6,marker='',future=null
    for(const pair of r.sections){
        const [p,l]=pair
        if(p<=r.p||p>r.goal.p)continue
        if(!future)future=pair
        if(l>=lim)continue
        let v=sqrt((l/3.6)**2+1.23*r.train.brake*max(0,p-r.p-r.v*r.train.delay))
        if(v<allowed){allowed=v;marker='limit'}
    }
    let need=targetSpeed(d,r.train)
    if(need<=allowed){allowed=max(.42,need);marker='station'}
    return {allowed,marker,lim,future}
}
function depart(){
    const r=run
    if(!r||r.state!=='ready')return
    r.state='drive';r.control=.68;r.emergency=false;r.brake=0
    notify('Зелёный сигнал. Рейс начался')
    whistle(.555)
}
function penalize(cost,why){
    run.fine+=cost;notify(why+'   −'+cost+' ₽',true)
}
function approach(r){
    r.delta=abs(r.goal.p-r.p);r.state='stop';r.hornAsked=false;r.safety=false;r.control=0;r.v=0;r.effort=0;r.brake=1;r.emergency=false
    if(r.delta<=2)notify('Точная остановка   +330 ₽')
}
function recoverTrain(){
    if(run?.state!=='missed')return
    run.p=run.goal.p-6;approach(run)
}
function service(){
    let r=run
    if(!r||r.state!=='stop')return
    r.state='service';r.dwell=r.id?5:6;r.service++
    if(r.delta<=2)r.precise++
    tone(665,.24)
}
function endService(){
    const r=run
    if(!r||r.state!=='service')return
    if(r.idx===r.places.length-1){
        r.state='done'
        const total=r.amount+(account.own[2]?round(r.amount*.1):0)
        r.tariff=total
        r.bonus=r.precise*330+r.hornBonus+(account.own[1]?300:0)
        r.wage=max(0,total+r.bonus-r.fine)
        account.cash+=r.wage;r.civic=payShift("rail",r.wage);account.km+=r.total/1000;account.best=max(account.best,r.wage)
        account.history.unshift({name:r.train.abbr,city:r.goal.name,pay:r.wage})
        account.history.length=min(account.history.length,5);save()
        report();return
    }
    r.idx++;r.goal=r.places[r.idx];r.state='ready';r.control=0;r.horn=false;r.hornAsked=false;r.announced=false;r.hornAsked=false;r.bell=0;r.over=0;r.safety=false;r.brake=0;r.delta=0
    tone(532,.26);notify('Работа на станции завершена. Можно отправляться')
}
function updateRun(dt){
    const r=run,m=r.train
    if(r.state==='service'){
        r.dwell-=dt
        if(r.dwell<=0)endService()
        return
    }
    if(r.state==='overrun'){
        const v=r.v
        r.time+=dt;r.brake=1;r.effort=0;r.control=-1
        r.v=max(0,r.v-dt*m.brake*1.38);r.p+=dt*(r.v+v)*.5
        if(!r.v)r.state='missed'
        return
    }
    if(r.state!=='drive')return
    r.time+=dt;r.bell=max(0,r.bell-dt)
    let d=r.goal.p-r.p
    if(r.v<.46&&abs(d)<=8){approach(r);return}
    if(d< -8){
        penalize(430,'Проезд отметки')
        r.overrun++;r.state='overrun';r.emergency=true
        return
    }
    let {allowed,lim,marker}=guidance(r)
    const input=+pressed('up')-pressed('down')
    if(input){
        if(r.emergency&&input>0&&!pressed('emergency')){r.emergency=false;r.control=0}
        r.control=clip(r.control+input*dt*.625,-1,1)
    }
    if(pressed('emergency')){r.emergency=true;r.control=-1}
    else if(pressed('idle')&&!r.emergency){r.emergency=false;r.control=0}
    let desire=r.control
    r.safety=false
    if(r.assist&&!r.emergency){
        let close=marker==='station'&&d<32
        let acceleration=close?.91:.62
        let demand=(allowed-r.v)*acceleration
        if(!marker){
            const friction=max(.009,.021+r.v*.00047+r.v*r.v*.000027+.018*sin(r.p/301)+.011*cos(r.p/127))
            demand+=friction*(1+.593*(r.v/(m.max/3.6))**1.36)/m.power
        }
        if(marker==='station'&&allowed-r.v<2)demand-=.52*(r.v>.98?1:.1)
        if(marker==='limit')demand-=.54
        if(d<.6)demand=-1
        if(demand<desire){desire=demand;r.safety=true}
    }
    const now=r.v,traction=clip(desire,0,1),braking=clip(-desire,0,1)
    r.effort+=((r.brake>.09?0:traction)-r.effort)*(1-exp(-dt*(braking?4.44:1.75)/m.delay))
    r.brake+=(braking-r.brake)*(1-exp(-dt*(r.emergency?7.2:3.34)/m.delay))
    const slope=.018*sin(r.p/301)+.011*cos(r.p/127)
    const tractionForce=m.power/(1+.593*(now/(m.max/3.6))**1.36)
    const drag=.021+now*.00047+now*now*.000027+slope
    const force=r.effort*tractionForce*(r.brake>.012?.1:1)-r.brake*m.brake*(r.emergency?1.39:1)-max(.009,drag)
    r.v=clip(now+force*dt,0,m.max/3.6*1.042)
    r.p+=(r.v+now)*.5*dt
    r.peak=max(r.peak,r.v*3.6)
    if(r.v*3.6>lim+3.5){
        r.over+=dt
        if(r.over>3.5){r.over=-6;penalize(240,'Превышение скорости')}
    }else r.over=0
    if(account.own[3]&&d<1050&&d>845&&!r.announced){
        tone(914,.27);r.announced=true;notify('Радио · скоро знак «С». Приготовься подать гудок')
    }
    if(d<=845&&d>=450&&!r.hornAsked){r.hornAsked=true;notify('Знак «С» · подай гудок до отметки 450 м')}
    if(d<450&&!r.horn)r.hornAsked=false
}
function useHorn(){
    if(!run||run.state!=='drive'||run.bell>0)return
    whistle(.91);run.bell=1.41
    const d=run.goal.p-run.p
    if(!run.horn&&d<=845&&d>=450){run.horn=true;run.hornBonus+=180;notify('Гудок у знака   +180 ₽')}
}

let audioBus=null,volume,engine1,engine2,rumble,rumbleTone,wind,beat=0
function wake(){
    if(account.mute)return
    if(!audioBus)try{
        const ac=audioBus=new (window.AudioContext||window.webkitAudioContext)()
        volume=ac.createGain();volume.gain.value=.42;volume.connect(ac.destination)
        rumble=ac.createGain();rumble.gain.value=0;rumble.connect(volume)
        engine1=ac.createOscillator();engine2=ac.createOscillator()
        engine1.type='triangle';engine2.type='sine'
        for(let a of [engine1,engine2]){a.connect(rumble);a.start()}
        let buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
        const arr=buf.getChannelData(0)
        for(let j=0;j<arr.length;j++)arr[j]=Math.random()*2-1
        let src=ac.createBufferSource();src.buffer=buf;src.loop=true
        wind=ac.createGain();wind.gain.value=0;rumbleTone=ac.createBiquadFilter();rumbleTone.type='lowpass'
        src.connect(rumbleTone);rumbleTone.connect(wind);wind.connect(volume);src.start()
    }catch{account.mute=true;audioBus=null}
    if(audioBus?.state==='suspended')audioBus.resume().catch(()=>{})
}
function tone(hz,len=.11,amp=.16,kind='sine',delay=0,end=.94){
    if(!audioBus||account.mute)return
    const a=audioBus,t=a.currentTime+delay,s=a.createOscillator(),e=a.createGain()
    s.type=kind;s.frequency.setValueAtTime(hz,t);s.frequency.exponentialRampToValueAtTime(hz*end,t+len)
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(amp,t+min(.045,len*.188))
    e.gain.setValueAtTime(amp*.82,t+len*.648);e.gain.exponentialRampToValueAtTime(.0001,t+len)
    s.connect(e);e.connect(volume);s.start(t);s.stop(t+len+.02)
}
function whistle(t){
    const hz=[239,183,321][run.id]
    for(let i of [1,1.27,1.518,2.01])tone(hz*i,t,.112/i,'sawtooth',i*.018,.988)
}
function acoustics(){
    if(!audioBus)return
    const time=audioBus.currentTime
    volume.gain.setTargetAtTime(account.mute||overlay==='pause'?0:.39,time,.048)
    if(duty){
        const power=overlay==='duty'?duty.power:0
        const base=duty.id==='drone'?96:duty.id==='crane'?43:30
        engine1.frequency.setTargetAtTime(base+power*43,time,.12)
        engine2.frequency.setTargetAtTime(2.027*(base+power*43),time,.12)
        rumble.gain.setTargetAtTime(overlay==='duty'?.013+.036*power:0,time,.12)
        wind.gain.setTargetAtTime(overlay==='duty'&&duty.id!=='lift'?.036:0,time,.22)
        rumbleTone.frequency.setTargetAtTime(760,time,.17)
        return
    }
    if(film){
        const wet=film.id===0,moving=film.id===3&&film.clock>12
        wind.gain.setTargetAtTime(wet?.081:.012,time,.31)
        rumbleTone.frequency.setTargetAtTime(wet?2400:550,time,.18)
        engine1.frequency.setTargetAtTime(moving?63:36,time,.34)
        engine2.frequency.setTargetAtTime(moving?126:72,time,.36)
        rumble.gain.setTargetAtTime(moving?.092:wet?.031:0,time,.23)
        return
    }
    if(driving&&!overlay){
        const speed=abs(auto.speed),throttle=abs(auto.acc)
        const rpm=auto.id<BUS_ID?38+(auto.rev||0)*79+throttle*2.5:39+(speed/(1+floor(speed/7)*.56))*5+throttle*4
        engine1.frequency.setTargetAtTime(rpm,time,.095)
        engine2.frequency.setTargetAtTime(rpm*2.016,time,.11)
        rumble.gain.setTargetAtTime(.034+throttle*.013,time,.12)
        wind.gain.setTargetAtTime(speed*.004+abs(auto.slip||0)*.32,time,.1)
        rumbleTone.frequency.setTargetAtTime(335+speed*27,time,.12)
        return
    }
    const active=!!run&&mode==='rail'&&!overlay, v=active?run.v:0
    const id=run?.id
    engine1.frequency.setTargetAtTime(id===1?41+run.effort*46:34+v*1.6,time,.103)
    engine2.frequency.setTargetAtTime(id===1?84+run.effort*98:76+v*4.44,time,.085)
    rumble.gain.setTargetAtTime(active?(id===1?.121:.037)+run.effort*.056:0,time,.088)
    wind.gain.setTargetAtTime(active?.024+v*.003+run.brake*.079:0,time,.115)
    rumbleTone.frequency.setTargetAtTime(447+v*16+(run?.brake||0)*1041,time,.125)
    if(active&&run.p>beat){
        beat=run.p+(id===2?24:12.42)
        tone(121,.091,.157,'triangle',0,.47);tone(83,.125,.116,'triangle',min(.268,2.2/(v+.1)),.568)
    }
}

const paths={
 shop:'<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',
 train:'<rect x="5" y="2" width="14" height="16" rx="4"/><path d="M5 10h14M12 5v5M9 14h.1M15 14h.1M9 18l-3 4m9-4 3 4M8 20h8"/>',
 cam:'<rect x="2" y="6" width="20" height="15" rx="4"/><path d="m8 6 1-3h6l1 3"/><circle cx="12" cy="13" r="4"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zm13 1 5 5m0-5-5 5"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 exit:'<path d="M9 4v5H4m11-5v5h5m-5 11v-5h5M9 20v-5H4"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 sun:'<circle cx="12" cy="12" r="5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
 horn:'<path d="M3 10h4l9-5v14l-9-5H3zM6 14l2 5h3l-2-4m10-7a6 6 0 0 1 0 8"/>',
 wipe:'<path d="M3 8q9-6 18 0l-3 10H6zm9 10 6-7M9 2v1m6-1v1"/>'
}
const icon=k=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>'
const rub=n=>Math.round(n).toLocaleString('ru-RU')+' ₽'
const km=n=>String(round(n/100)/10).replace('.',',')+' км'
const fmt=n=>String(n).padStart(2,'0')
const timeText=s=>fmt(floor(s/60)%24)+':'+fmt(floor(s)%60)
const text=(id,t)=>{const a=$(id);if(a.textContent!==String(t))a.textContent=t}
function show(id,on=true){$(id).hidden=!on}
let mode='home',passed=false,overlay='',choice=0,trip=0,viewId=0,now=0,minute=0,until=0,action='',lastAction='',elapsed=0
let departure={x:0,z:0},target=new T.Vector3(),menuReturn=''
function notify(t,bad=false){
    until=performance.now()+3200;text('toast',t);$('toast').className=bad?'bad':'';show('toast')
}
function uiMode(){
    const ride=mode==='rail',open=!!overlay
    document.body.className=ride?'rail':'foot'
    show('hud',!open)
    show('cityMap',!open&&(mode==='street'||mode==='home'))
    show('places',mode==='street')
    if(mode!=='street'||open)show('requestPins',false)
    show('freeBtn',!open&&!ride&&mode!=='mart')
    show('motor',driving)
    document.body.classList.toggle('driving',driving)
    $('freeBtn').innerHTML=icon('phone')+'Телефон <kbd>L</kbd>'
    storyBadge()
    $('cityMap').classList.toggle('indoors',mode==='home')
    $('radar').hidden=mode==='home'
    document.querySelector('.brand').innerHTML=icon(mode==='mart'?'trade':mode==='home'?'home':mode==='street'?'town':'train')
    show('toolbar',!jobMode&&!overlay.startsWith('req')&&!overlay.startsWith('duty')&&!['checkout','pack','cinema','talk','field','clue','story','chapter','ending','branch','press','retry','phone','passenger','cabMap','callNote','arcade','reels','studio','live','streamEnd','parts','breakLive','map','trade','career','dispatch','fareEnd','dealer','estate','leisure','side','repair'].includes(overlay))
    show('shade',open&&overlay!=='duty')
    show('duty',overlay==='duty')
    show('wallet',!open)
    show('inventoryBtn',!open&&['street','home','mart'].includes(mode));packHud()
    show('pause',!open);show('shop',!open&&!driving&&mode!=='mart')
    show('cam',!open)
    for(let id of ['dial','assist','nav','driver','extras'])show(id,ride)
    for(let id of ['pin','pad','pointer'])show(id,!ride&&!driving&&(mode!=='mart'||id==='pad'))
    show('wipe',ride&&viewId===0)
    text('rub',rub(account.cash))
    const list=driving?[['WASD','ехать'],['Пробел',auto.id<BUS_ID?'ручник':'стоп'],['E','действие'],['C','камера']]:ride?[['W / S','тяга и тормоз'],['X','выбег'],['H','гудок'],['C','камера']]:[['WASD','идти'],['Мышь','осмотр'],['E','действие'],['C','вид']]
    $('help').innerHTML=list.map(([k,a])=>'<span><kbd>'+k+'</kbd>'+a+'</span>').join('')
    $('sound').innerHTML=icon(account.mute?'mute':'sound')
    if(open){show('toast',false);clearControls()}
}
function footInfo(){
    if(mode==='mart')return martInfo()
    if(driving)return carInfo()
    if(mode==='street')return guideStreet()
    walkGoal=mode==='home'?(passed?door:pass):depot
    const d=dist(walker,walkGoal)
    let near=d< (walkGoal===pass?1.856:walkGoal===depot?3.11:2.331)
    text('where',mode==='home'?rankInfo()+'   /   Дом':'Северный   /   Депо')
    text('next',mode==='home'?(passed?'Выйди из дома':'Забери пропуск со стола'):'Дойди до депо')
    text('part',mode==='home'?(passed?spot('home').place:'Начало смены  •  День '+(account.days+1)):'Вход под часами')
    text('time',timeText(360+minute))
    action=near?(mode!=='home'?'Выбрать рейс':passed?'Выйти в город':'Взять пропуск'):''
    if(inStudio()){
        text('where',rankInfo()+'   /   Студия')
        text('next',near?'Выйди в город':byDesk()?'Компьютер стримера':'Подойди к компьютеру')
        text('part',near?'Стримы доступны у стола':'Мой канал  ·  '+channel.fans+' подписч.  ·  L')
        if(!near){
            walkGoal=deskPlace
            if(byDesk()){action='Открыть студию';show('pin',false);return}
        }
    }
    target.set(walkGoal.x,walkGoal===pass?1.096:walkGoal===depot?2.45:1.518,walkGoal.z)
    const forward=sin(walker.yaw)*(walkGoal.x-walker.x)-cos(walker.yaw)*(walkGoal.z-walker.z)
    target.project(eye)
    let side=cos(walker.yaw)*(walkGoal.x-walker.x)+sin(walker.yaw)*(walkGoal.z-walker.z)
    const behind=forward<0||abs(target.x)>.91
    text('distance',(behind?(side<0?'Слева  ':'Справа  '):'')+max(1,round(dist(walker,walkGoal)))+' м')
    $('pin').style.left=clip(behind?(side<0?58:innerWidth-58):(target.x+1)*innerWidth/2,55,innerWidth-55)+'px'
    $('pin').style.top=clip(behind?innerHeight*.58:(1-target.y)*innerHeight/2,innerHeight*.375,innerHeight*.77)+'px'
    show('pin',!near)
}
function driveInfo(){
    const r=run, v=r.v*3.6,d=r.goal.p-r.p, {lim,marker,allowed,future}=guidance(r)
    const digits=account.own[0]&&d<80?1:0
    const waiting=r.state==='ready',stopped=r.state==='stop',working=r.state==='service'
    text('meters',d>1200?km(d):max(0,d).toFixed(digits)+' м')
    text('name',stopped?'На месте':working?'Стоянка':'до станции')
    $('line').style.width=clip(r.p*100/r.total,0,100)+'%'
    text('where',r.train.abbr+'  /  '+r.idx+' из '+(r.places.length-1))
    text('next',r.goal.name)
    text('part',timeText(360+minute)+'   •   '+km(r.total)+'   •   '+rub(max(0,r.amount+(account.own[2]?round(r.amount*.1):0)+(account.own[1]?300:0)-r.fine+r.hornBonus+330*r.precise)))
    text('time',timeText(360+minute))
    text('km',round(v));$('km').classList.toggle('bad',v>lim+2)
    text('limit',lim)
    let braked=r.brake>.03
    text('force','Тяга '+round(r.effort*100)+'%')
    text('braking',braked?'Тормоз '+round(r.brake*100)+'%':r.effort<.018?'Выбег':'Ход')
    $('power').firstChild.style.width=round((braked?r.brake:r.effort)*100)+'%'
    $('power').firstChild.style.background=braked?'#ff8e63':'#74e0bd'
    $('assistBtn').classList.toggle('on',r.assist)
    $('wipe').classList.toggle('on',r.wipers)
    $('fast').classList.toggle('on',r.fast);text('fast',r.fast?'×4':'×1')
    let hint=r.state==='overrun'?'Проезд отметки · торможение':r.state==='missed'?'Остановка пропущена · −430 ₽':waiting?'Отправление разрешено':stopped?'Остановка  •  '+r.delta.toFixed(1)+' м от знака':working?((r.id?'Посадка':'Перегрузка')+'   ·   '+ceil(r.dwell)+' с'):r.emergency?'Экстренный тормоз · дай тягу для сброса':r.hornAsked&&!r.horn?'Знак «С»  •  Гудок  H':r.v<.07&&r.control<=0?'Добавь тягу  W':marker==='station'&&allowed<r.v+3?(r.assist?'Автоторможение':'Тормози  S')+'  •  '+round(requiredDecel(r.v,0))+' м':r.safety?'Помощник  •  '+round(allowed*3.6)+' км/ч':future?'Через '+((future[0]-r.p)<1000?round(future[0]-r.p)+' м':km(future[0]-r.p))+'  •  '+future[1]+' км/ч':r.assist?'Помощник включён':'Тормозной путь  '+round(requiredDecel(r.v,0))+' м'
    text('assist',hint)
    action=r.state==='missed'?'Вернуться к платформе':waiting?'Отправиться':stopped?r.id?'Открыть двери':r.idx===r.places.length-1?'Выгрузить контейнеры':'Принять груз':''
}
function refresh(){
    if(overlay)return
    if(mode==='rail')driveInfo()
    else footInfo()
    if(mode==='street')requestPins()
    if(action!==lastAction){
        lastAction=action
        $('action').innerHTML='<kbd>E</kbd>'+action
    }
    show('action',!!action)
}
function openMenu(name,html){
    if(overlay&&name!==overlay)dirty=true
    overlay=name;$('shade').className=name
    $('modal').innerHTML=html;uiMode();$('modal').scrollTop=0
}
function closeMenu(){guideNPC?.removeFromParent();dirty=true;overlay='';uiMode();refresh()}
const btn=(a,t,c='')=>'<button data-cmd="'+a+'" class="'+c+'">'+t+'</button>'
const row=(a,t,c='')=>'<div class="row"><span>'+a+'</span><b class="'+c+'">'+t+'</b></div>'
function chooseTrain(i=choice){
    if(!checkJob('rail'))return
    let update=mode!=='depot'||routeId!==i
    mode='depot';choice=routeId=i;run=null
    if(update||!track)layout()
    const m=stock[i],r=createRun(i,trip),options=series.map((q,j)=>btn('len'+j,q,j===trip?'chosen':'')).join('')
    openMenu('select','<small>Депо Северное   /   День '+(account.days+1)+'</small><h1>Выбери состав</h1><div class="choices">'+stock.map((t,j)=>btn('pick'+j,t.title+'<span>'+t.abbr+'</span>',j===i?'chosen':'')).join('')+'</div><div class="options">'+options+'</div>'+
    '<div class="tour">'+row(m.stop,km(r.total))+row(m.mass+' т  ·  '+m.cars+' ваг.','до '+m.max+' км/ч')+row('Оплата',rub(r.amount),'earned')+'</div>'+
    (account.railPark?btn('restoreTrain','Продолжить · '+stock[account.railPark.id].abbr+' · '+km(account.railPark.p),'yellow'):'')+btn('drive',account.railPark?'Новый рейс':'Занять кабину',account.railPark?'':'yellow')+'<div class="pair">'+btn('city','← В город')+btn('shop','Магазин')+'</div>')
}
function report(){
    let r=run
    openMenu('pay','<small>Смена завершена   /   '+r.train.abbr+'</small><h1>'+r.goal.name+'</h1><div class="tour">'+
        row('Пройдено',km(r.total))+row('Макс. скорость',round(r.peak)+' км/ч')+row('Точных остановок',r.precise+' из '+r.service)+row('Оплата',rub(r.tariff))+row('Премии','+'+rub(r.bonus),'earned')+row('Штрафы','−'+rub(r.fine),'bad')+
        '</div><h2 class="earned">Заработано '+rub(r.wage)+'</h2>'+(r.civic?row('Премия за три профессии','+3 000 ₽','earned'):'')+btn('city','В город','yellow')+btn('depot','Другой рейс')+btn('shop','Магазин  ·  '+rub(account.cash)))
}
function pause(){
    if(overlay.startsWith('req'))return closeMenu()
    if(duty)return pauseShift()
    if(overlay==='dutyBrief')return closeMenu()
    if(overlay==='pack')return closeMenu()
    if(mode==='mart'){
        if(overlay)return closeMenu()
        return openMenu('pause','<small>'+insideMart.s.name+'</small><h2>Пауза</h2><p>Дойди до кассы, чтобы купить ремкомплект. Выйти можно у двери.</p>'+btn('resume','Продолжить','yellow')+btn('outMart','Выйти из магазина'))
    }
    if(conversation||field||deskGame)return leaveStory()
    if(overlay==='cinema')return advanceFilm(true)
    if(overlay==='arcade')return endRaid(false,true)
    if(overlay==='passenger')return requestCar.onboard?finishRide():phoneCommand('cancelCall')
    if(overlay==='cabMap')return phoneHome()
    if(['story','chapter','ending','branch','press','retry','phone','callNote','reels'].includes(overlay))return closeMenu()
    if(overlay==='incident'||overlay==='career')return closeMenu()
    if(overlay==='trade')return tradeBack()
    if(overlay==='dispatch'||overlay==='fareEnd')return closeMenu()
    if(overlay==='live'||overlay==='breakLive'){pauseLive();return}
    if(['studio','parts','streamEnd'].includes(overlay)){if(overlay==='studio')closeMenu();else studioMenu();return}
    if(['dealer','estate','leisure','side','repair'].includes(overlay)){return closeLeisure()}
    if(overlay==='reward'){closeMenu();return}
    if(driving&&!overlay){leisureMenu();return}
    if(overlay==='restart'){closeMenu();return}
    if(overlay==='replaceTrain'){chooseTrain();return}
    if(overlay==='map'){closeMenu();return}
    if(overlay==='select'){backCity('rail');return}
    if(overlay==='shop'){commands('back');return}
    if(overlay==='help'){commands('pause');return}
    if(overlay==='pause'){closeMenu();return}
    if(overlay)return
    openMenu('pause','<small>Город смен   /   День '+(account.days+1)+'</small><h1>Пауза</h1>'+row('Пробег на поезде',km(account.km*1000))+row('Лучший рейс на поезде',rub(account.best))+
    btn('resume','Продолжить','yellow')+btn('controls','Управление')+btn('shop','Магазин  ·  '+rub(account.cash))+(mode==='rail'?btn('parkTrain','Сохранить рейс и выйти в город')+btn('restart','Прервать рейс'):btn('map','Карта профессий')+btn('day','Начать следующее утро')))
}
function commands(code){
    if((code.startsWith('req')||code==='cancelTask')&&requestCommand(code))return
    if(code.startsWith('duty-'))return shiftCommand(code.slice(5))
    if(martCommand(code))return
    if(storyCommand(code)||bankCommand(code)||phoneCommand(code))return
    if(code==='career'){careerMenu();return}
    if(code==='jobMap'){mapPick='courier';mapMenu();return}
    if(serviceCommand(code)||busCommand(code)||tradeCommand(code)||dispatchCommand(code))return
    if(studioCommand(code))return
    if(leisureCommands(code))return
    if(cityCommand(code))return
    if(code==='parkTrain'){parkTrain();return}
    if(code==='restoreTrain'){joinTrain(true);return}
    if(code==='resume'){closeMenu();levelNotice()}
    if(code==='controls')openMenu('help','<small>Город смен</small><h2>Как играть</h2><p>G открывает карту, J — сюжет, L — телефон, такси, автобус и экстренные службы, K — магазин и покупка бизнеса. Седан доступен сразу. I — инвентарь. В нём помещаются три ремкомплекта и пять аптечек. Ниже 40% прочности машина теряет мощность. Клавиша R применяет ремкомплект после остановки или ведёт к магазину 24/7, если набора нет. В автобусе остановись у метки и нажми E, чтобы открыть двери. За рулём остановись и нажми E, чтобы выйти. Подойди ко входу или выбери «Ко входу» на карте, затем нажми E. Доход и покупки сохраняются в этом браузере. Ходи с помощью WASD или джойстика. Веди мышью с зажатой кнопкой или пальцем по экрану, чтобы осмотреться.</p><p>E — действие, C — вид, F — полный экран. Внешнюю камеру можно вращать. Колесо мыши меняет расстояние.</p><p>В машине W — газ, S — тормоз и задний ход, пробел — ручник. Для заноса на скорости удерживай пробел и A или D. Отпусти ручник и выровняй руль. Q включает боковой вид с плавным возвратом при разгоне.</p><p>В поезде удерживай W для тяги, S для торможения. X — выбег, пробел — экстренная остановка. Подай гудок клавишей H у знака «С».</p><p>B — помощь с ограничениями и остановкой. На ручном управлении остановись в пределах 8 м от отметки. T — ускорение времени, V — дворники.</p>'+btn('pause','Назад'))
    if(code==='pause'){overlay='';pause()}
    if(code==='restart')openMenu('restart','<h2>Прервать рейс?</h2><p>За незавершённый рейс оплата не начисляется.</p>'+btn('resume','Продолжить рейс','yellow')+btn('depot','В депо')+btn('city','В город'))
    if(code==='shop')storeMenu()
    if(code==='back'){
        shoppingEnd()
        if(menuReturn==='select')chooseTrain()
        if(menuReturn==='pause'){overlay='';pause()}
        if(menuReturn==='pay')report()
        if(!menuReturn)closeMenu()
    }
    itemCommand(code)
    if(code==='day'){account.driverHP=100;account.days++;minute=0;save();beginDay()}
    if(code==='depot')chooseTrain()
    if(code.startsWith('pick'))chooseTrain(+code.slice(4))
    if(code.startsWith('len')){trip=+code.slice(3);chooseTrain()}
    if(code==='drive')joinTrain()
}

// Purchases use only in-game wages. A stored item can be fitted and removed for free.
const categories=['Для рейса','Садовая, 8','Коллекция','Кабина']
const products=[
    ...improvements.map(([name,price,info])=>({name,price,info,cat:0})),
    {name:'Радиоинформатор',price:4600,cat:0,info:'Заранее подаёт звуковой сигнал перед знаком «С» и напоминает о гудке.'},
    {name:'Ковёр «Алтай»',price:1800,cat:1,info:'Тканый ковёр цвета охры и индиго у кровати.'},
    {name:'Аквариум',price:7400,cat:1,info:'Подсвеченный аквариум с шестью рыбками рядом с дверью.'},
    {name:'Лампа «Полярная»',price:2900,cat:1,info:'Латунная лампа с тёплой подсветкой на рабочем столе.'},
    {name:'Домашняя кофейня',price:9600,cat:1,info:'Кофемашина и две чашки на тумбе у дивана.'},
    {name:'Миниатюра ВЛ-042',price:3500,cat:2,info:'Грузовой электровоз в масштабе 1:20 на нижней полке.'},
    {name:'Миниатюра ТЭП70',price:4200,cat:2,info:'Тепловоз на средней полке. Литой корпус и шесть осей.'},
    {name:'Миниатюра ЭВС',price:5900,cat:2,info:'«Сапсан» на верхней полке. Собери все три модели.'},
    {name:'Медная отделка',price:5200,cat:3,color:0x9c5030,trim:0xf0af5c,info:'Рыжая эмаль пульта, светлые накладки и медная окантовка.'},
    {name:'Северное сияние',price:8800,cat:3,color:0x1d5266,trim:0x65efde,info:'Тёмно-синий пульт с бирюзовой подсветкой.'},
    {name:'Графит и золото',price:14500,cat:3,color:0x222431,trim:0xffc457,info:'Графитовая консоль с золотыми вставками для трёх поездов.'}
]
account.placed??={}
account.finish??=-1
let shopping=0,preview=0,viewShop=false
const installed=i=>!!account.own[i]&&(products[i].cat===3?account.finish===i:account.placed[i]!==false)
const decorations={}
function living(i){
    if(decorations[i])return decorations[i]
    const g=group(starterHome)
    if(i===4){
        rug(g,1.886,1.035,2.104,3.682,0x263850,0xe9a957)
        for(let z of [-1,0,1])for(let x of [-1,1])box(g,0xb85231,1.88+x*.386,.036,1.03+z*.858,.438,.013,.438,pi/4)
    }
    if(i===5||i===7){
        const aquarium=i===5
        g.position.set(aquarium?-1.721:-4.663,0,aquarium?-4.495:-2.447)
        if(!aquarium)g.rotation.y=pi/2
        box(g,0x533729,0,.433,0,1.536,.807,.653)
        for(let j of [-1,1]){
            box(g,0xad6d46,j*.375,.461,.347,.708,.687,.047)
            box(g,brass,j*.097,.617,.385,.042,.163,.046)
        }
        box(g,walnut,0,.873,0,1.631,.087,.73)
        if(aquarium){
            for(let y of [.975,1.693])box(g,ink,0,y,0,1.592,.103,.681)
            box(g,shine(0x146579),0,1.334,-.296,1.541,.661,.058)
            box(g,shine(0x8befdf),0,1.627,.093,1.497,.034,.364)
            for(let x of [-1,1])for(let z of [-1,1])box(g,ink,x*.759,1.332,z*.301,.047,.779,.043)
            for(let k=0;k<51;k++){
                const x=.687*sin(k*2.39),z=.22*cos(k*.73)
                ball(g,pick([0xc3b67d,0xc3dfdb,0x8d7a67,0x70695e],k),x,1.057,z,.087,.034,.045,0)
                if(k%2===0)ball(g,0x2cab85,x,1.113,-.23,.053,.169+.105*sin(k),.034,0).rotation.z=sin(k)*.451
            }
        }else{
            box(g,0x2f393f,-.237,1.281,-.052,.699,.708,.469)
            box(g,0xc53d1c,-.237,1.486,.174,.724,.357,.171)
            for(let k of [-1,0,1])litDisc(g,-.233+k*.172,1.495,.278,.043,k?0xffdda5:0x6afbd8)
            box(g,0x828381,-.237,.964,.203,.721,.062,.243)
            tube(g,metallic(),-.236,1.273,.221,.042,.125)
            cups(g,-.233,.993,.217,linen);cups(g,.421,.928,0,0x306c68)
            function metallic(){return 0x9da2a4}
        }
    }
    if(i===6){
        g.position.set(3.017,.893,-2.76)
        tube(g,brass,0,.056,0,.128,.081,.168,24)
        tube(g,brass,0,.382,0,.02,.697)
        tube(g,0xef9040,0,.697,0,.148,.317,.231,24)
        tube(g,shine(0xffdeaa),0,.543,0,.23,.033)
    }
    if(i>=8){
        g.position.set(3.166,1.369+.471*(i-8),-2.484)
        box(g,walnut,0,0,0,1.608,.057,.434)
        box(g,brass,0,-.013,.219,1.603,.028,.021)
        for(let k of [-1,1]){
            box(g,iron,k*.678,-.233,-.146,.035,.463,.049)
            box(g,iron,k*.678,-.233,.137,.035,.463,.049)
        }
        for(let k of [-1,1])box(g,0x889597,0,.047,.039*k,1.458,.032,.011)
    }
    bake(g)
    if(i>=8){
        let t=new T.Mesh(unpack(stock[i-8].key),enamel)
        t.rotation.y=pi/2;t.scale.setScalar(.05);t.position.y=.066
        g.add(t)
    }
    if(i===5){
        g.userData.fish=[]
        for(let j=0;j<6;j++){
            let p=group(g),col=shine(pick([0xfbbc47,0xfc7048,0xc8f7f3],j))
            ball(p,col,0,0,0,.091,.045,.032)
            tube(p,col,-.09,0,0,.009,.075,.05,4,0,-pi/2)
            for(let k of [-1,1])ball(p,ink,.05,.009,.024*k,.012)
            g.userData.fish.push(bake(p))
        }
        let lamp=new T.PointLight(0x50cbd9,1.198,2);lamp.position.set(0,1.44,.364);g.add(lamp)
    }
    if(i===6){
        let bulb=new T.PointLight(0xffa45b,2.715,2.322)
        bulb.position.set(0,.419,.09);g.add(bulb)
    }
    return decorations[i]=g
}
function decorate(){
    for(let i=4;i<=10;i++)if(decorations[i]||installed(i)||viewShop&&i===preview){
        living(i).visible=installed(i)||viewShop&&i===preview
    }
    renderer.shadowMap.needsUpdate=true
}
function fish(){
    const a=decorations[5]
    if(!a?.visible)return
    for(let [j,f] of a.userData.fish.entries()){
        const phase=elapsed*(.563+.039*j)+j*2.14
        f.position.set(.563*sin(phase),1.186+.069*j+.046*cos(3*phase),.141*cos(phase+j))
        f.rotation.y=(cos(phase)<0?pi:0)+.153*sin(14*phase)
    }
}
function showroom(){
    if(!viewShop)return
    fish()
    const previewPos=[
        [[.51,2.39,3.22],[2.02,.08,1.04]],
        [[-1.026,1.561,-2.07],[-1.714,1.21,-4.41]],
        [[2.124,1.733,-1.022],[3.038,1.38,-2.685]],
        [[-2.658,1.73,-1.461],[-4.62,1.18,-2.421]]
    ]
    if(shopping===1||shopping===2){
        let h=1.544+.471*(preview-8)
        let [a,b]=shopping===2?[[2.606,h+.31,-.967],[3.13,h,-2.48]]:previewPos[preview-4]
        eye.position.set(...a);eye.lookAt(...b)
        eye.rotateY(.25*min(1.7,eye.aspect/1.49))
        if(starterHome.userData.player)starterHome.userData.player.visible=false
        useWorld(starterHome)
    }
}
function shoppingEnd(){
    viewShop=false;decorate();dirty=true
}
function storeMenu(category=shopping,focus=null){
    if(overlay!=='shop'){menuReturn=overlay;category=0;focus=0}
    shopping=category
    preview=focus??products.findIndex(m=>m.cat===category)
    if(viewShop)dirty=true
    viewShop=shopping===1||shopping===2
    decorate()
    let tab=categories.map((name,i)=>btn('cat'+i,name,i===shopping?'chosen':'')).join('')
    tab+=btn('market','Бизнес','businessTab')
    let list=products.map(({cat,name,price,color,trim},i)=>{
        if(cat!==shopping)return ''
        let swatch=color?'<i style="background:#'+color.toString(16).padStart(6,'0')+';border-color:#'+trim.toString(16)+'"></i>':''
        return btn('look'+i,swatch+name+'<span>'+(account.own[i]?installed(i)?'Активно':'Куплено':rub(price))+'</span>',preview===i?'chosen':'')
    }).join('')
    let current=products[preview]
    const change=account.own[preview]?(shopping===0?'<span class="earned">Уже работает</span>':btn('equip'+preview,installed(preview)?'Убрать':'Применить','yellow')):account.cash>=current.price?btn('buy'+preview,'Купить · '+rub(current.price),'yellow'):'<span class="detail">Не хватает '+rub(current.price-account.cash)+'</span>'
    openMenu('shop','<div class="row"><h2>Магазин</h2><b class="earned">'+rub(account.cash)+'</b></div><div class="options">'+tab+'</div><div class="choices">'+list+'</div><p class="detail">'+current.info+'</p><div class="pair">'+btn('back','Назад')+change+'</div>')
    $('shade').classList.toggle('showroom',viewShop)
    if(viewShop)showroom()
}
function itemCommand(code){
    if(code.startsWith('cat'))storeMenu(+code.slice(3))
    if(code.startsWith('look'))storeMenu(shopping,+code.slice(4))
    if(code.startsWith('buy')||code.startsWith('equip')){
        let i=preview,cost=products[i].price
        if(overlay!=='shop')return
        if(code==='buy'+i&&!account.own[i]&&account.cash>=cost){
            account.cash-=cost;account.own[i]=true;account.placed[i]=true
            if(shopping===3)account.finish=i
            tone(757,.12)
        }else if(code==='equip'+i&&account.own[i]){
            if(shopping===3)account.finish=account.finish===i?-1:i
            else account.placed[i]=!installed(i)
        }else return
        save();storeMenu(shopping,i)
        if(shopping===3&&run)dirty=true
    }
}

// One city profile. Each job only owns its equipment and records.
var jobMode='',truck,courier,nearby=null,destination=null,mapPick='courier',recentBonus=false
account.shifts??={courier:0,truck:0,rail:0}
account.income??={courier:0,truck:0,rail:0}
account.stamps??=[]
account.rounds??=0
function linkPurse(bank,key,defaults,invert=false){
    const data=bank[key]=Object.assign({},defaults,bank[key]||{})
    Object.defineProperty(data,'cash',{get:()=>bank.cash,set:n=>{bank.cash=n},enumerable:false})
    Object.defineProperty(data,invert?'sound':'mute',{get:()=>invert?!bank.mute:bank.mute,set:n=>{bank.mute=invert?!n:n},enumerable:false})
    return data
}
function payShift(id,pay){
    if(pay>0)earnXP(id)
    account.shifts[id]++
    account.income[id]+=pay
    minute+=85
    if(minute>890){minute=0;account.days++}
    if(pay>0&&!account.stamps.includes(id))account.stamps.push(id)
    if(account.stamps.length===3){
        account.cash+=3000;account.stamps=[];account.rounds++
        recentBonus=true
        return true
    }
    return false
}
Object.assign(paths,{
 home:'<path d="M3 10.5 12 3l9 7.5v10H3zM10 20v-7h4v7"/>',
 town:'<path d="M2 21V10h6V3h8v6h6v12H2zm6-11v11m8-12v12m-5-14h2m-2 4h2m-2 4h2"/>',
 map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
 truck:'<path d="M3 17H2V5h12v12H8m6-9h4l4 5v4h-1m-7 0h2"/><circle cx="5.6" cy="17.5" r="2.4"/><circle cx="18.5" cy="17.5" r="2.4"/>',
 courier:'<path d="m3 7 9-4 9 4v11l-9 4-9-4zM3 7l9 4 9-4m-9 4v11m-5-17 9 4"/>',
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>'
})
const spots=[
 {id:'courier',x:32,z:14,yaw:pi,icon:'courier',name:'Курьер',place:'Пункт выдачи',color:'#67e7c2',act:'Взять заказ',info:'Развози заказы на скутере, поднимайся в квартиры и выполняй просьбы клиентов.',pay:'340–530 ₽ + премия'},
 {id:'truck',x:32,z:-14,yaw:0,icon:'truck',name:'Дальнобойщик',place:'Автобаза',color:'#ffb155',act:'На автобазу',info:'Выбери тягач и груз. Чем длиннее рейс, тем выше оплата. На базе есть мастерская и задания.',pay:'2 400–158 000 ₽'},
 {id:'rail',x:-34,z:-20.9,yaw:0,icon:'train',name:'Машинист',place:'Депо Северное',color:'#8bcaff',act:'Выбрать поезд',info:'Веди грузовой состав, тепловоз или «Сапсан». Соблюдай ограничения и останавливайся у знака.',pay:'от 3 820 ₽ за рейс'},
 {id:'home',x:-32,z:14,yaw:pi,icon:'home',name:'Квартира',place:'Садовая, 8',color:'#f9a7a4',act:'Домой',info:'Заходи домой, обустраивай квартиру или начинай новое утро. Деньги и покупки останутся с тобой.',pay:'Мебель и коллекция'}
]
const spot=id=>spots.find(a=>a.id===id)
function setupCity(){
    addEventListener('pagehide',save)
    $('freeBtn').onclick=leisureMenu
    $('storyBtn').onclick=pageMenu
    $('callPin').onclick=()=>requestCar?.arrived&&dist(walker,requestCar)<7?serviceGreeting():phoneHome()
    setAddress()
    $('mapLabel').innerHTML=icon('map')+'Карта города <kbd>G</kbd>'
    $('cityMap').onclick=mapToggle
    for(const a of spots){
        const n=document.createElement('button')
        n.className='beacon'
        n.style.setProperty('--pin',a.color)
        n.innerHTML=icon(a.icon)+'<span>'+a.name+'</span><b></b>'
        n.onclick=()=>{mapPick=a.id;mapMenu()}
        $('places').append(n);a.pin=n
    }
}
function preload(){
    if(!courier)courier=courierModule($('courierApp').attachShadow({mode:'open'}),account,save)
    if(!truck)truck=truckModule($('truckApp').attachShadow({mode:'open'}),account,save)
    if(!boulevard){boulevard=outside();fillStreetOffers()}
}
function enterStreet(id='home',quick=false){
    clearResponder();unseat()
    preload()
    passed=true
    mode='street';run=null;viewId=0;beat=0
    clearControls();resetLook()
    courier.park()
    if(boulevard.userData.player)boulevard.userData.player.visible=false
    mapDue=-1
    const a=spot(id),yaw=quick?a.yaw:a.yaw+pi
    const away=quick?4.65:6.25
    Object.assign(walker,{x:a.x-sin(a.yaw)*away,z:a.z+cos(a.yaw)*away,yaw,pitch:quick?.173:-.019,bob:0,run:0,side:0})
    if(id==='home'&&!quick&&!account.residence)walker.yaw=.69
    if(!quick&&id!=='home')destination=null
    if(quick)destination=null
    if(footMission())destination=footMission()
    minute+=4;bobTimer=0;show('toast',false);renderer.shadowMap.needsUpdate=true
    resize();closeMenu();tone(203)
    courier.street(0,walker);draw()
    if(!recentBonus)levelNotice()
    if(recentBonus){recentBonus=false;notify('Три профессии  ·  Премия +3 000 ₽')}
}
function visit(a){
    if(!a)return
    if(a.v&&streetOffers.includes(a))return requestMeet(a)
    if(a.id==='respond')return serviceGreeting()
    clearResponder()
    if(meet(a))return
    if(a.bank)return branchOffice(a.id,false)
    if(a.id==='press')return pressMenu()
    if(!checkJob(a.id))return
    clearControls();destination=null
    if(a.id==='home'){
        save();beginDay();passed=true;starterHome.userData.card.visible=false
        notify('Ты дома. Новое утро можно начать через паузу.')
        return
    }
    if(a.estate!=null)return realtor(a.estate)
    if(a.duty)return shiftBrief(a.id)
    if(a.service)return callBoard(a.id)
    if(a.drive)return seat(true)
    if(a.id==='south')return southernStart()
    if(a.id==='bus')return busMenu()
    if(a.id==='taxi')return dispatchMenu()
    if(shops247.includes(a))return enterMart(a)
    if(a.index!==undefined)return business(a.index)
    if(a.id==='cars')return dealer()
    if(a.id==='agent')return realtor()
    if(a.id==='ride')return seat(false)
    if(a.id==='rail'){chooseTrain();return}
    jobMode=a.id
    if(boulevard.userData.player)boulevard.userData.player.visible=false
    for(const n of ['hud','toolbar','toast','shade'])show(n,false)
    show(a.id+'App')
    ;(a.id==='truck'?truck:courier).open()
}
function backCity(id){
    if(id!=='rail')show(id+'App',false)
    jobMode=''
    renderer.toneMapping=T.NoToneMapping;renderer.toneMappingExposure=1
    renderer.autoClear=true;renderer.setScissorTest(false)
    enterStreet(id);save()
}
function guideStreet(){
    nearby=spots.find(a=>!a.inactive&&(a.x-walker.x)**2+(a.z-walker.z)**2<5.05**2)
    if(!nearby)nearby=nearbyContact()
    if(!nearby&&parkedCar&&dist(walker,parkedCar)<3.8)nearby={id:'ride',name:'Личный автомобиль',act:'Сесть за руль',place:models[account.motor].title}
    if(requestCar?.arrived&&dist(walker,requestCar)<7)nearby={id:'respond',name:requestCar.name,act:'Поговорить',place:'Экипаж на месте'}
    if(nearby===destination)destination=null
    const a=nearby||destination
    action=nearby?nearby.act:''
    if(nearby&&nearby===footMission())action=currentLine()
    text('where',rankInfo()+'   /   День '+(account.days+1))
    text('time',timeText(360+minute))
    text('next',a?a.place:'Выбери работу на карте')
    text('part',a?(nearby?a.name:(a.v?'До встречи  ·  ':'До входа  ·  ')+round(dist(a,walker))+' м'):'15 профессий   /   G · Карта города')
    show('pin',false)
    callIndicator()
    // Only sort the few pins in range. The selected destination always comes first.
    const taken=[],pins=[]
    for(const p of spots){
        if(p.inactive)continue
        const range=p.index!==undefined?26:83
        const d2=(p.x-walker.x)**2+(p.z-walker.z)**2
        if(p===nearby||d2>range*range&&p!==destination){
            if(!p.pin.hidden)p.pin.hidden=true
            continue
        }
        p.pin.range2=p===destination?-1:d2
        pins.push(p)
    }
    pins.sort((a,b)=>a.pin.range2-b.pin.range2)
    for(const p of pins){
        const n=p.pin,d=dist(p,walker),dx=p.x-walker.x,dz=p.z-walker.z
        target.set(p.x,4.7,p.z).project(eye)
        let x=(1+target.x)*innerWidth/2,y=(1-target.y)*innerHeight/2
        let off=target.z>1||x<70||x>innerWidth-70
        const hide=off&&p!==destination
        if(n.hidden!==hide)n.hidden=hide
        if(hide)continue
        const left=cos(walker.yaw)*dx+sin(walker.yaw)*dz<0
        if(off){x=left?98:innerWidth-98;y=innerHeight*.51}
        x=clip(x,96,innerWidth-96);y=clip(y,min(128,innerHeight*.32),innerHeight*.64)
        if(taken.some(v=>abs(v.x-x)<171&&abs(v.y-y)<52))y+=53
        taken.push({x,y})
        n.classList.toggle('picked',p===destination)
        n.style.left=round(x)+'px';n.style.top=round(y)+'px'
        const desc=(off?(left?'← ':'→ '):'')+round(d)+' м'
        if(n.lastChild.textContent!==desc)n.lastChild.textContent=desc
    }
    if(elapsed>mapDue){radar($('radar'));mapDue=elapsed+.065}
}
let mapDue=0

const vehicleSources=[["Mazda 6 Sport","Mazda 6 Sport","David_Holiday","c551bd5dbfa84d2eb5bc8ddd60536d2f"],["Audi Q7","2015 Audi Q7","razor24","65917c52e0b24f1289126128600ed7aa"],["Mercedes-Benz Sprinter","Mercedes Sprinter Passenger","kuwalol93","d3029b62317c4956bd0a28140ffef83d"],["Dodge Challenger SRT","( FREE ) Dodge Challenger SRT","SDC PERFORMANCE™️","38a1fd572beb433fa2d26d8c1070c8fa"],["Lamborghini Aventador SVJ","Lamborghini Aventador SVJ SDC ( FREE )","SDC PERFORMANCE™️","784e4656aca649cca55d6b18740a19b2"],["Ferrari F40","Low-poly car \"Ferrari F40\"","Lol4ick","e5ab3158e8494104a0f01b4f5683ccf2"],["Toyota AE86 Trueno","Toyota AE86 Sprinter Trueno Zenki","Martin Trafas","a5737bf3cc9b4179a6e5ebe173ff70d9"],["Nissan Skyline R34","Nissan Skyline R34 GT-R","Lexyc16","ff8fb2251dfa4bb9979e7022c5a6666c"],["Nissan Skyline R32","Nissan skyline r32 gt-r (improved)","Dan_man5000","81b21ffb76854051923c5c6425c79d2d"],["Nissan GT-R R35","Nissan Gt-r","Red","29516e2e739c44b8a6edf2ca87d780d7"],["Toyota Mark II JZX100","Toyota Mark II Jzx100","own.guest","383483429d0e43378b7e049804b08fc4"],["Pagani Zonda Revolución","Pagani Zonda Revolucion","Yuniesque","86a9a131abc74ceea43608851c759cc6"]]

const models=[
 {kind:'Sedan',title:'Линия',sub:'Седан',color:0x238aab,price:0,cap:91,acc:4.7,turn:2.55,w:1.04,d:2.16,text:'Манёвренный городской автомобиль. Хорошо подходит для коротких поездок.'},
 {kind:'SUV',title:'Скала',sub:'Кроссовер',color:0xeb6f32,price:8500,cap:113,acc:6.25,turn:2.73,w:1.12,d:2.42,text:'Быстрый разгон и устойчивость. За экскурсии платят на 30% больше.'},
 {kind:'Van',title:'Вояж',sub:'Микроавтобус',color:0xc2dcdf,price:12900,cap:85,acc:4.06,turn:3.18,w:1.16,d:2.76,text:'Длинная база и просторный салон. На 40% больше за такси и техпомощь.'}, 
 {kind:'GT',title:'Гранит',sub:'Маслкар',color:0xe8931a,price:24500,cap:164,acc:7.55,turn:2.99,w:1.04,d:2.49,text:'Длинный капот, двойные фары и широкая колея. Мощный старт, на входе в поворот нужно сбрасывать скорость.'},
 {kind:'Vega',title:'Вега',sub:'Суперкар',color:0x8dd42f,price:62400,cap:242,acc:11.87,turn:2.54,w:1.1,d:2.4,text:'Клиновидный кузов, боковые воздухозаборники и резкий разгон.'},
 {kind:'Rally',title:'Комета',sub:'Ретро-купе',color:0xe32024,price:47800,cap:207,acc:9.75,turn:2.41,w:1.04,d:2.23,text:'Классическое купе с большим антикрылом и мотором под жалюзи. Короткая база для быстрых поворотов.'},
 {kind:'AE86',short:'AE86',title:'Toyota AE86',sub:'Trueno · RWD',color:0xf1eddc,price:54500,cap:199,acc:8.38,turn:2.4,w:.939,d:2.22,h:1.35,curve:.0058,brakes:9.66,text:'Панда с подъёмными фарами. Форсированный 4A-GE, короткая главная пара и регулируемая подвеска.'},
 {kind:'R34',short:'R34',title:'Nissan Skyline R34',sub:'GT-R · AWD',color:0x1759de,price:162000,cap:285,acc:13.6,turn:2.67,w:1.045,d:2.41,h:1.36,curve:.0047,brakes:11.2,text:'RB26 с двумя турбинами, увеличенный интеркулер, шестипоршневые тормоза и высокое антикрыло.'},
 {kind:'R32',short:'R32',title:'Nissan Skyline R32',sub:'GT-R · AWD',color:0x475368,price:112000,cap:256,acc:11.92,turn:2.616,w:1.023,d:2.377,h:1.345,curve:.005,brakes:10.4,text:'Две турбины, прямоточный выпуск, кованые диски и заниженная подвеска. Лёгкое купе для быстрых дуг.'},
 {kind:'R35',short:'GT-R',title:'Nissan GT-R R35',sub:'V6 Twin Turbo · AWD',color:0xc41c37,price:239000,cap:321,acc:16.05,turn:2.782,w:1.083,d:2.46,h:1.38,curve:.0044,brakes:11.9,text:'Усиленная трансмиссия, спортивная прошивка, карбоновый сплиттер и четыре выпускных патрубка.'},
 {kind:'MarkII',short:'Mark II',title:'Toyota Mark II',sub:'Tourer V · RWD',color:0xc7d7de,price:83900,cap:231,acc:10.39,turn:2.73,w:1.01,d:2.482,h:1.413,curve:.0055,brakes:10.18,text:'X100 с турбомотором 1JZ, блокировкой дифференциала, койловерами и низким спойлером.'},
 {kind:'Zonda',short:'Zonda',title:'Pagani Zonda',sub:'V12 · RWD',color:0xf39c0b,price:985000,cap:355,acc:17.1,turn:2.724,w:1.114,d:2.38,h:1.18,curve:.00405,brakes:12.45,text:'Карбоновый аэродинамический комплект, керамические тормоза, титановый выпуск и гоночная подвеска.'}
]
const realty=[
 {name:'Дом на Садовой',place:'Садовая, 8',x:-32,z:14,yaw:pi,price:0,desc:'Твоя первая квартира. Все покупки для дома и коллекция локомотивов остаются здесь.'},
 {name:'Студия у реки',place:'Речная, 16',x:182,z:-131,yaw:0,price:18000,desc:'Здесь можно стримить. Начни со старого компьютера, общайся с чатом и улучшай технику на деньги от эфиров.'},
 {name:'Зимний сад',place:'Зелёный бульвар, 3',x:-160,z:208,yaw:pi,price:28500,desc:'Светлая квартира рядом с парком. Большая кухня, домашняя оранжерея и стол для работы с цветами.'}
]
account.garage??=[true,false,false];while(account.garage.length<models.length)account.garage.push(false);account.motor??=0

const BUS_ID=models.length
const shades=[[0xefede6,'Жемчуг'],[0x202534,'Графит'],[0x195cd7,'Кобальт'],[0xb90e20,'Рубин'],[0xff981f,'Янтарь'],[0x008e77,'Нефрит'],[0x8048be,'Аметист']]
account.paintwork??={}
for(const m of models){
    m.baseColor=m.color
    const saved=account.paintwork[m.kind]
    if(Number.isInteger(saved)&&shades[saved-1])m.color=shades[saved-1][0]
}
if(!Number.isInteger(account.motor)||!models[account.motor]||!account.garage[account.motor])account.motor=0
function respray(i,n){
    const m=models[i]
    if(!m||n<0||n>shades.length)return
    m.color=n?shades[n-1][0]:m.baseColor
    account.paintwork[m.kind]=n
    for(const car of [vehicleCache[i],driveCars[i]])if(car)courier.recoat(car,m)
    save();dealer(i)
}
account.estate??=[true,false,false];account.residence??=0
account.weekend??={trips:0,income:0,meters:0}
const auto={speed:0,steer:0,acc:0,wheels:[],body:null,id:-1}
let driving=false,parkedCar=null,driveView=0,orbit=0,task=null,taskMarker,starterHome
let item=0,confirmed=false,showStage=null,showCar=null,openTime=0,guideNPC,review=0
const interiors=[],vehicleCache=[],driveCars=[]
function homeScene(i){
    if(i===0)return starterHome
    if(!courier)preload()
    return interiors[i]??=courier.flat(i)
}
function setAddress(){
    const a=realty[account.residence]
    Object.assign(spot('home'),{name:a.house?'Мой дом':'Моя квартира',place:a.place,x:a.x,z:a.z,yaw:a.yaw,info:a.desc,pay:'Здесь ты живёшь'})
    for(const v of spots)if(v.estate!=null){v.inactive=v.estate===account.residence;v.act=account.estate[v.estate]?'Переехать':'Осмотреть жильё';if(v.pin)v.pin.hidden=true}
}
function leisureMenu(){clearControls();phoneHome()}
function closeLeisure(){
    if(overlay==='repair'){closeMenu();return}
    if(overlay==='dealer'||overlay==='estate')renderer.shadowMap.needsUpdate=true
    closeMenu()
}
const exhibit={angle:.81,hold:0,id:null,from:0,lift:0,zoom:1}
function showroomAngle(){
    return exhibit.angle+.312*max(0,elapsed-exhibit.hold)
}
function mountShowcase(){
    if(showStage)return
    const shade=$('shade')
    shade.addEventListener('wheel',e=>{
        if(overlay!=='dealer'||e.target!==shade)return
        e.preventDefault()
        exhibit.zoom=clip(exhibit.zoom*exp(-e.deltaY*.0011),.84,1.98)
        exhibit.angle=showroomAngle();exhibit.hold=elapsed+4
    },{passive:false})
    shade.addEventListener('dblclick',e=>{
        if(overlay==='dealer'&&e.target===shade)Object.assign(exhibit,{zoom:1,lift:0,angle:.81,hold:elapsed+1.5})
    })
    shade.addEventListener('pointerdown',e=>{
        if(overlay!=='dealer'||e.target!==shade||exhibit.id!==null)return
        exhibit.angle=showroomAngle();exhibit.hold=Infinity;exhibit.from=e.clientX;exhibit.y=e.clientY
        exhibit.id=e.pointerId;shade.setPointerCapture(e.pointerId)
    })
    shade.addEventListener('pointermove',e=>{
        if(e.pointerId!==exhibit.id)return
        exhibit.lift=clip(exhibit.lift+(e.clientY-exhibit.y)*.019,-.92,5.9)
        exhibit.angle+=(e.clientX-exhibit.from)*.012;exhibit.from=e.clientX;exhibit.y=e.clientY
    })
    shade.addEventListener('lostpointercapture',e=>{
        if(e.pointerId===exhibit.id){exhibit.hold=elapsed+3;exhibit.id=null}
    })
    showStage=scene(false)
    const s=showStage
    s.background=new T.Color(0x92979c);s.fog=null
    const sun=s.userData.sun
    sun.position.set(4,8,-3.6);sun.color.setHex(0xfffaf0);sun.intensity=2.14
    sun.shadow.normalBias=.007;sun.shadow.bias=-.00015;sun.shadow.radius=4
    Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});sun.shadow.camera.updateProjectionMatrix()
    s.children.find(v=>v.isHemisphereLight).intensity=1.29
    const light=new T.DirectionalLight(0xdbecff,1.77);light.position.set(-5,5,4);s.add(light)
    const wall=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`
        varying vec3 vPoint;
        void main(){vPoint=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`
        varying vec3 vPoint;
        void main(){
            float h=vPoint.y;
            float spot=pow(.5+.5*dot(normalize(vPoint.xz),vec2(-.61,.79)),4.);
            vec3 c=mix(vec3(.092,.099,.108),vec3(.572,.607,.641)+.26*spot,smoothstep(-3.,.87,h));
            c*=1.-.65*smoothstep(.72,7.2,h);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
        }`})
    const curve=[new T.Vector2(14.,.0)]
    for(let i=0;i<=36;i++){
        const a=i/36*pi*.5
        curve.push(new T.Vector2(14+3.1*sin(a),3.1*(1.-cos(a))))
    }
    curve.push(new T.Vector2(17.1,14.4))
    const cycle=new T.Mesh(new T.LatheGeometry(curve,128),wall);cycle.position.y=.086
    s.add(cycle)
    const slab=new T.ShaderMaterial({vertexShader:`
        varying vec3 vPoint;
        void main(){vPoint=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`
        varying vec3 vPoint;
        void main(){
            vec2 p=vPoint.xz;
            float d=length(p);
            float light=1.-smoothstep(1.,8.7,d);
            float under=exp(-dot(p*vec2(.786,.412),p*vec2(.786,.412)));
            float penumbra=exp(-dot(p*vec2(.88,.396),p*vec2(.88,.396)));
            float occlusion=1.-.76*under-.21*penumbra;
            vec3 floorTint=mix(vec3(.123,.14,.163),vec3(.29,.326,.35),light);
            floorTint*=occlusion;
            float grit=fract(sin(dot(floor(p*567.),vec2(12.99,76.1)))*45365.71);
            gl_FragColor=vec4(floorTint+(grit-.5)*.009,1.);
            #include <colorspace_fragment>
        }`})
    const plane=new T.Mesh(new T.CircleGeometry(14.03,128),slab)
    plane.rotation.x=-pi/2;plane.position.y=.088;plane.renderOrder=-2;s.add(plane)
}
function modelCredit(i){
    const [name,title,artist,uid]=vehicleSources[i]
    return '<details class="vehicleCredit"><summary>'+name+' · 3D</summary><p><a href="https://sketchfab.com/models/'+uid+'" target="_blank" rel="noopener noreferrer">'+title+'</a> — '+artist+' · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a><br>Через Objaverse. Для игры изменены сетка, материалы, масштаб и колёса.</p></details>'
}
function dealer(i=account.motor>=6?account.motor:6,ask=false){
    preload();mountShowcase()
    if(item!==i||overlay!=='dealer')Object.assign(exhibit,{angle:.81,hold:elapsed+1.23,id:null,lift:0,zoom:1})
    item=i;confirmed=ask;const m=models[i]
    if(showCar)showStage.remove(showCar)
    showCar=(vehicleCache[i]??=courier.sedan(m.kind,m.color,true)).o
    showCar.position.set(0,.089,0);showStage.add(showCar);openTime=elapsed
    renderer.shadowMap.needsUpdate=true
    const price=account.garage[i]?'В гараже · '+carHP(i)+'%':rub(m.price)
    const tail=account.garage[i]?btn('takeCar','Сесть за руль','yellow'):account.cash>=m.price?btn(ask?'confirmCar':'buyCar',(ask?'Подтвердить · ':'Купить · ')+price,'yellow'):'<p class="bad">Не хватает '+rub(m.price-account.cash)+'</p>'
    const selected=account.paintwork[m.kind]||0, first=i>=6?6:0
    const tabs='<div class="fleetTabs">'+btn('auto6','Новинки',first?'chosen':'')+btn('auto0','Классика',first?'':'chosen')+'</div>'
    const choices=models.slice(first,first+6).map((a,j)=>btn('auto'+(first+j),a.short||a.title,i===first+j?'chosen':'')).join('')
    const palette=[[m.baseColor,'Исходный цвет'],...shades].map(([color,label],n)=>
        '<button class="paintChip" data-cmd="respray'+n+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(selected===n)+'" style="--swatch:#'+color.toString(16).padStart(6,'0')+'"></button>').join('')
    openMenu('dealer','<small>Автосалон　/　'+rub(account.cash)+'</small>'+
        (ask?'':tabs+'<div class="options">'+choices+'</div>')+
        '<h1>'+m.title+'</h1>'+modelCredit(i)+'<div class="tour">'+row(m.sub,price,'earned')+row('Макс. скорость',m.cap+' км/ч')+'</div>'+
        (ask?'':(first?'<div class="tuneNote">Тюнинг включён</div>':'')+'<p>'+m.text+'</p><div class="paints">'+palette+'</div>')+tail+
        (ask?btn('auto'+i,'Отмена'):'<div class="salonLinks">'+btn('ownDealer',deeds.motors?'Моя касса':'Бизнес автосалона','showTrade')+btn('leaveSalon','Назад')+'</div>'))
}
let roomView=0
function realtor(i=account.residence,ask=false){
    if(overlay!=='estate'||i!==item)roomView=0
    preload();item=i;confirmed=ask
    const a=realty[i],owned=account.estate[i],active=account.residence===i
    if(!guideNPC)guideNPC=extra('guide',6).o
    if(guideNPC.parent)guideNPC.removeFromParent()
    const s=homeScene(i)
    if(s.userData.player)s.userData.player.visible=false
    guideNPC.position.set(i===1?-1.26:-1.31,0,-1.69);guideNPC.rotation.y=.43
    s.add(guideNPC);renderer.shadowMap.needsUpdate=true;openTime=elapsed
    const pay=owned?btn('moveIn',active?'Вернуться домой':'Переехать сюда','yellow'):account.cash>=a.price?
        btn(ask?'confirmFlat':'buyFlat',ask?'Купить и переехать · '+rub(a.price):'Купить · '+rub(a.price),'yellow'):'<p class="bad">Не хватает '+rub(a.price-account.cash)+'</p>'
    openMenu('estate','<small>Анна · Риелтор　/　'+rub(account.cash)+'</small><h1>'+a.name+'</h1>'+
        '<div class="options">'+realty.map((q,j)=>btn('flat'+j,['Садовая','Студия','Зимний сад'][j]||q.name,i===j?'chosen':'')).join('')+'</div>'+
        btn('lookHome','Другой ракурс　 •　'+(roomView+1)+' / 3','showRoom')+'<div class="tour">'+row(a.place,active?'Твой дом':owned?'Куплено':rub(a.price),'earned')+'</div><p>'+a.desc+'</p>'+pay+(ask?'':btn('ownAgency',deeds.agency?'Моё агентство · Касса':'Агентство как бизнес','showTrade'))+(ask?btn('flat'+i,'Отмена'):btn('leaveSalon','Назад')))
}
function present(){
    const t=elapsed-openTime
    if(overlay==='dealer'){
        const a=showroomAngle(),offset=$('modal').getBoundingClientRect().right/innerWidth
        const original=eye.fov;eye.fov=33;eye.updateProjectionMatrix()
        const angularWidth=.249*eye.aspect*(1-offset)
        const r=max(item===2?8.3:7.01,(models[item].h?models[item].d+.346:[2.67,2.78,3.396,2.876,2.781,2.639][item])*hypot(1,1/angularWidth))
        const radius=r/exhibit.zoom
        eye.position.set(sin(a)*radius,(item===2?2.26:item>=4?1.563:1.886)+exhibit.lift,-cos(a)*radius)
        eye.lookAt(0,item===2?1.21:item>=4?.654:.84,0)
        // Shift the principal point, so a long hood doesn't stretch near the edge.
        eye.projectionMatrix.elements[8]=-offset
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
        useWorld(showStage);eye.fov=original
        eye.updateProjectionMatrix()
    }else{
        const s=homeScene(item)
        guideNPC.visible=roomView===0
        if(guideNPC.visible)perform(extra('guide',6),t,'explain',true,.16,0,0,.4)
        presentRoom(s,item,roomView,t)
    }
}
function fee(id){return round(sideJobs[id].fee*(account.motor===1&&id===1?1.3:account.motor===2&&id!==1?1.4:1))}
function driveTarget(){
    if(!task)return destination
    const [x,z,name,act]=task.steps[task.stage]
    return {x,z,name,act,color:'#ffca54'}
}
function markTask(){
    if(!task)auto.detour=null
    if(taskMarker){
        taskMarker.removeFromParent()
        if(!taskMarker.userData.green){taskMarker.children[0].geometry.dispose();taskMarker.children[0].material.dispose()}
        taskMarker.traverse(o=>{if(o.userData.baked)o.geometry.dispose()})
        taskMarker=null
    }
    if(!task)return
    const q=driveTarget()
    const g=taskMarker=group(boulevard,q.x,.055,q.z)
    if(task.plot==='gates'){g.userData.green=true;addGreenGate(g,q);return}
    const m=new T.MeshBasicMaterial({color:0xffcf48,transparent:true,opacity:.85,side:T.DoubleSide})
    const ring=new T.Mesh(new T.RingGeometry(3.92,4.21,44),m)
    ring.rotation.x=-pi/2;g.add(ring)
    if(task.plot==='tail')return
    for(let j of [-1,1]){
        const b=group(g,j*3.1,0,0)
        tube(b,0x273c48,0,.67,0,.046,1.36)
        box(b,shine(0xffd453),0,1.4,0,.55,.88,.09)
    }
    if(task.service)callMarker(g,q)
    if(task.id===4){
        const lane=metro.project(q),side=sign(lane.side)||1
        g.rotation.y=atan2(-lane.dz,lane.dx)
        const marker=group(g,0,0,side*3.23)
        tube(marker,iron,0,1.606,0,.052,3.15)
        for(let k of [-1,1])label(marker,'А   '+task.line.num,0,2.966,k*.091,1.36,.71,'#046484','#fff',k===1?0:pi)
        if(task.stage<task.steps.length-1)for(let k of [-1,1]){
            const person=queueMember(k),p=person.o
            p.position.set(k*1.35,.037,side*3.554);p.rotation.y=side>0?pi:0
            g.add(p)
            const queue=g.userData.queue??=[]
            queue.push({p,person,start:p.position.clone(),delay:k<0?.0:.56})
        }
    }
    if(task.id===3){
        const lane=metro.project(q),edge=sign(lane.side)||1
        g.rotation.y=atan2(-lane.dz,lane.dx)
        if(!task.stage){
            const rider=extra('ride',[8,7,6,9,4,5,8,9,6,7,5,8][cabNames.indexOf(task.name)]??7).o
            rider.position.set(0,.086,edge*3.06);rider.rotation.y=edge>0?pi:0
            g.add(rider)
        }
        const signpost=group(g,1.35,0,edge*3.29)
        tube(signpost,0x293d48,0,1.25,0,.053,2.52)
        for(let k of [-1,1])label(signpost,'ТАКСИ',0,2.4,.064*k,1.1,.4,'#ffb900','#101d28',k>0?0:pi)
    }
    if(task.id===0&&!task.stage||task.id===2){
        const v=metro.project(q),side=sign(v.side)||1
        g.rotation.y=atan2(-v.dz,v.dx)
        const person=extra('side',task.id===2?0:4).o
        person.position.set(0,.081,side*3.47);person.rotation.y=side>0?pi:0
        g.add(person)
        if(task.id===2){
            const marker=group(g,1.44,.021,side*2.08)
            for(let k=0;k<4;k++)tube(marker,k%2?linen:0xe76124,0,.092+.19*k,0,.241-k*.05,.19,.191-k*.05,8)
            box(marker,ink,0,.055,0,.6,.07,.6)
        }
    }
}
let wireOrder=[],wireStep=0
function repair(reset=false){
    if(reset){
        wireOrder=[1,2,3,4,5,6];wireStep=0
        for(let i=5;i>0;i--){let j=floor(Math.random()*(i+1));[wireOrder[i],wireOrder[j]]=[wireOrder[j],wireOrder[i]]}
    }
    openMenu('repair','<small>Техпомощь · '+wireStep+' / 6</small><h2>Проверка контактов</h2><p>Нажми на контакты по порядку от 1 до 6. Следующий контакт — '+(wireStep+1)+'.</p><div class="wire">'+wireOrder.map(n=>btn('wire'+n,n<=wireStep?'✓':n,n<=wireStep?'chosen':'')).join('')+'</div>'+btn('resume','К машине'))
}
function leisureCommands(code){
    if(!['home','street'].includes(mode))return false
    const n=Number(code.slice(-1))
    if(code==='leisure')leisureMenu()
    else if(code==='driveCar')seat(true)
    else if(code==='salon')dealer(account.motor>=6?account.motor:6)
    else if(code==='realty')realtor()
    else if(code==='lookHome'&&overlay==='estate'){
        roomView=(roomView+1)%3
        $('modal').querySelector('[data-cmd=lookHome]').textContent='Другой ракурс　 •　'+(roomView+1)+' / 3'
        openTime=elapsed;renderer.shadowMap.needsUpdate=true
    }
    else if(code==='leaveSalon')closeLeisure()
    else if(/^auto\d+$/.test(code)&&models[Number(code.slice(4))])dealer(Number(code.slice(4)))
    else if(/^respray[0-7]$/.test(code)&&overlay==='dealer'&&!confirmed)respray(item,n)
    else if(code==='buyCar')dealer(item,true)
    else if(code==='buyFlat')realtor(item,true)
    else if(/^flat[0-6]$/.test(code))realtor(n)
    else if(code==='confirmCar'&&overlay==='dealer'&&confirmed){
        if(!account.garage[item]&&account.cash>=models[item].price){
            account.cash-=models[item].price;account.garage[item]=true;account.motor=item;save();tone(620)
        }
        dealer(item)
    }else if(code==='takeCar'&&overlay==='dealer'&&account.garage[item]){
        account.motor=item;save();enterStreet('cars');seat(true)
    }else if((code==='confirmFlat'||code==='moveIn')&&overlay==='estate'){
        const a=realty[item]
        if(code==='confirmFlat'&&confirmed&&!account.estate[item]&&account.cash>=a.price){
            account.cash-=a.price;account.estate[item]=true
        }
        if(account.estate[item]){
            account.residence=item;setAddress();save();beginDay()
            notify('Твой дом · '+a.place)
        }
    }else if(code==='side')sideMenu()
    else if(code==='cancelTask'){setRoofLight(false);task=null;markTask();destination=null;closeMenu();notify('Задание отменено')}
    else if(code==='resetCar'){if(!task?.waiting)resetCar();closeMenu()}
    else if(code==='exitCar'){closeMenu();if(abs(auto.speed)<.65)leaveCar();else notify('Сначала останови машину')}
    else if(/^wire[1-6]$/.test(code)&&overlay==='repair'){
        if(n===wireStep+1){wireStep++;tone(451+wireStep*68)}
        else if(n>wireStep){wireStep=0;tone(138)}
        if(wireStep===6)taskStep();else repair(false)
    }else return false
    return true
}
function clearDynamics(){
    auto.yawRate=auto.gripAngle=auto.cameraLag=auto.cameraPull=auto.cameraHold=auto.orbitTravel=0
    auto.gear=1;auto.shiftTime=auto.rev=0
}
function unseat(){
    clearDynamics()
    auto.detour=null
    auto.slip=auto.bounce=auto.rise=auto.slide=auto.spin=0;auto.skid=null;auto.hand=false
    driving=false;walker.auto=false;walker.speed=0;auto.speed=0;auto.steer=0
}
function seat(summon){
    clearResponder()
    if(mode==='home')enterStreet('home')
    const id=summon?account.motor:auto.id
    if(!summon){account.motor=id;save()}
    if(id!==auto.id){
        auto.contactWindow=0;auto.detour=null
        auto.body?.o.removeFromParent()
        const m=models[id]
        auto.body=driveCars[id]??=courier.sedan(m.kind,m.color)
        auto.body.o.traverse(o=>{o.castShadow=false});auto.id=id;boulevard.add(auto.body.o)
    }
    clearControls()
    driving=walker.auto=true;driveView=0;orbit=0
    if(boulevard.userData.player)boulevard.userData.player.visible=false
    if(!summon&&parkedCar)Object.assign(walker,parkedCar)
    else resetCar()
    parkedCar=null;viewId=0
    closeMenu();positionCar(0);driveCamera()
    notify(matchMedia('(pointer:coarse)').matches?'Остановись, чтобы выйти из машины':'WASD · ехать   /   Пробел + поворот · дрифт   /   Q · вид сбоку   /   E · выход')
}
function resetCar(){
    const p=walker
    const at=closestLane(p,a=>[-2.65,0,2.65].every(k=>{
        const x=a.x+k*sin(a.yaw),z=a.z-k*cos(a.yaw)
        return !courier.driverNear(x,z)&&!blockedCity(x,z,motorSpec().w)
    }))
    if(at)Object.assign(walker,at)
    clearDynamics()
    walker.speed=auto.speed=auto.acc=auto.steer=orbit=0;auto.lock=0;auto.reversePause=0
    auto.slip=auto.bounce=auto.rise=auto.slide=auto.spin=0;auto.skid=null;auto.hand=false
    auto.pitch=auto.roll=auto.pitchRate=auto.rollRate=auto.lockAngle=0
    positionCar(0)
}
function leaveCar(){
    if(task){notify('Заверши задание или отмени его в меню поездки');return}
    const p=walker
    let exit
    outer: for(const k of [-1,1,-1.55,1.55])for(const f of [0,1.8,-1.8]){
        const x=p.x+cos(p.yaw)*k*2.14+sin(p.yaw)*f,z=p.z+sin(p.yaw)*k*2.14-cos(p.yaw)*f
        if(!blockedCity(x,z,.29)&&!boulevard.userData.impacts.onFoot(x,z,.29)&&!courier.driverNear(x,z)){exit={x,z};break outer}
    }
    if(!exit){notify('Подъедь к свободному месту');return}
    parkedCar={x:p.x,z:p.z,yaw:p.yaw}
    unseat();clearControls()
    Object.assign(walker,exit,{pitch:-.05,run:0,side:0})
    save();closeMenu()
}
function blockedCity(x,z,w){
    return roadBarrier(x,z,w)||boulevard.userData.impacts.wall(x,z,w)
}
function positionCar(ds){
    const c=auto.body,p=walker
    const lane=metro.project(p),onPavement=lane.d>lane.seg.rd.width
    auto.height=mix(auto.height||0,onPavement?.139:.016,.24)
    c.o.position.set(p.x,auto.height+(auto.bounce||0),p.z);c.o.rotation.y=-p.yaw
    c.shell.rotation.x=auto.pitch||0
    c.shell.rotation.z=auto.roll||0
    // Inner and outer wheels follow the same turning circle.
    const steer=auto.lockAngle||0,wheelbase=motorSpec().turn
    for(let w of c.wheels){
        w.hub.rotation.y=w.front?-atan(Math.tan(steer)/(1-w.hub.position.x*Math.tan(steer)/wheelbase)):0
        if(w.front||!auto.hand)w.rim.rotation.x-=ds/w.r*(w.hub.position.x<0?-1:1)
    }
}
function autoStep(dt){
    auto.contactWindow=max(0,(auto.contactWindow||0)-dt)
    if(task?.service)serviceTick(dt)
    if(task?.id===4&&task.waiting){busDwell(dt);return}
    const p=walker,m=motorSpec(),v=auto.speed,gas=pressed('up'),braking=pressed('down')
    const steer=Number(pressed('east')||pressed('right'))-Number(pressed('west')||pressed('left'))
    const passenger=auto.id>=0&&auto.id<BUS_ID
    const response=passenger?(auto.steer*steer<0?10.6:steer?6.6-2.7*min(1,abs(v)/29):8.8):(steer?5.8:9.55)
    auto.steer=mix(auto.steer,steer,1-exp(-dt*response))
    // Grip and low-gear torque are separate from the top speed of the car.
    const awd=m.kind==='R34'||m.kind==='R32'||m.kind==='R35'
    const traction=awd?11.8:m.kind==='Zonda'||m.kind==='Vega'?10.5:9.1
    if(passenger){
        const span=clip(m.cap/21,8.5,16.5)
        const gear=auto.gear||1
        if(v<1){auto.gear=1;auto.shiftTime=0}
        else if(v>span*gear&&gear<6){auto.gear=gear+1;auto.shiftTime=.16}
        else if(gear>1&&v<span*(gear-1)-2.4)auto.gear=gear-1
        auto.shiftTime=max(0,(auto.shiftTime||0)-dt)
        auto.rev=clip(abs(v)/(span*(1+((auto.gear||1)-1)*.92)),0,1.15)
    }
    if(!braking||!passenger||gas)auto.reversePause=0
    else auto.reversePause=max(0,(auto.reversePause||0)-dt)
    const hand=auto.hand=passenger&&pressed('emergency')
    const loose=hand&&!braking&&v>4.5&&(steer!==0||abs(auto.slip||0)>.045)
    const halt=pressed('emergency')||braking&&v>0||gas&&v<0||auto.reversePause>0
    let speed,brakingDistance
    if(loose){
        // Locked rear wheels lose grip. Throttle carries the car through a bend.
        auto.acc=mix(auto.acc,gas?min(7,m.acc*.7):0,1-exp(-dt*9))
        speed=max(0,v+dt*(auto.acc-4.9-.077*v))
    }else if(halt){
        const hard=pressed('emergency')
        const brakeForce=hard?max(13.5,(m.brakes||0)*1.28):(m.brakes||8.43)
        // Integrate forward braking over the exact stopping time, even on a short final frame.
        // Leave the old parking response below 1.5 m/s and the heavy vehicles alone.
        if(passenger&&v>0){
            const low=brakeForce*(hard?1.26:1.4),limit=1.5
            const high=hard?87:78.5
            const t1=min(dt,max(0,v-limit)/high),mid=v-t1*high
            const t2=min(dt-t1,mid/low)
            speed=mid<=low*t2+1e-8?0:mid-low*t2
            brakingDistance=.5*((v+mid)*t1+(mid+speed)*t2)
        }else speed=sign(v)*max(0,abs(v)-dt*brakeForce*(passenger?(hard?1.26:1.4):1))
        if(passenger&&v>0&&speed===0&&braking)auto.reversePause=.36
        auto.acc=0
    }else if(passenger&&gas){
        const shift=1-.42*sin(Math.PI*(auto.shiftTime/.16))
        const force=min(traction,m.acc*(1+.09*sin(Math.PI*auto.rev)))*shift
        const rise=auto.id===2?4.7:awd?8.8:6.7
        const old=max(0,auto.acc),s=exp(-dt*(force<old?17:rise))
        auto.acc=mix(force,old,s)
        speed=min(m.cap/3.6,v+dt*.5*(auto.acc+old)*max(0,1-(v*3.6/m.cap)**2))
    }else if(gas||braking){
        auto.acc=mix(auto.acc,gas?m.acc: -3.25,1-exp(-dt*5.2))
        speed=clip(v+dt*auto.acc*(1-(abs(v)/(gas?m.cap/3.6:6.25))**2),-6.25,m.cap/3.6)
    }else{
        const resistance=passenger?.83+.034*abs(v)+.00085*v*v:1.46+abs(v)*.043
        speed=sign(v)*max(0,abs(v)-dt*resistance);auto.acc=0
    }
    if(abs(speed)>6.45&&metro.project(p).d>7.15)speed=sign(speed)*max(6.45,abs(speed)-dt*10)
    if(passenger&&carHP()<40)speed=limpLimit(speed,carHP(),dt)
    const damp=auto.id===BUS_ID?.0068:m.curve??[.0074,.0074,.0074,.0079,.0049,.0057][auto.id]??.0074
    const a=auto.steer*.568/(1+damp*speed*speed)
    chassisStep(dt)
    // The front wheels turn first. The chassis then follows, with limited lateral grip.
    const wheelRate=Math.tan(a)*speed/m.turn
    const limit=(awd?16.8:auto.id<3?13.5:15.6)/max(1,abs(speed))
    const rate=clip(wheelRate,-limit,limit)
    auto.yawRate=!passenger?wheelRate:abs(speed)<.12?0:mix(auto.yawRate||0,rate,1-exp(-dt*(loose?14:10.2)))
    const targetSlip=loose?.71*auto.steer*clip((v-4.5)/7,0,1):0
    const prevSlip=auto.slip||0,counter=steer*prevSlip<0
    auto.slip=mix(prevSlip,targetSlip,1-exp(-dt*(counter?8.6:loose?6.2:4.7)))
    if(speed<1||abs(auto.slip)<.001)auto.slip=0
    // A sliding tail rotates around the current path instead of pushing the car
    // in the opposite direction at turn-in. Grip returns progressively on release.
    const pivot=loose?.91:counter?.73:.51
    const yaw=p.yaw+(auto.yawRate+auto.spin+auto.slip*.82)*dt+(auto.slip-prevSlip)*pivot
    const ds=brakingDistance??(passenger&&gas&&!halt?dt*.5*(v+speed):dt*speed),dx=sin(yaw),dz=-cos(yaw)
    const side=passenger&&!loose?clip(auto.yawRate*abs(speed)*.004,-.074,.074):0
    auto.gripAngle=mix(auto.gripAngle||0,side,1-exp(-dt*11))
    const heading=yaw-auto.slip-auto.gripAngle
    let x=p.x+sin(heading)*ds-dz*auto.slide*dt,z=p.z-cos(heading)*ds+dx*auto.slide*dt
    let blocked=false
    if(abs(ds)+abs(auto.slide)*dt>1e-6){
        for(let k of [-1,0,1]){
            let u=x+dx*k*(m.d-.76),b=z+dz*k*(m.d-.76)
            if(blockedCity(u,b,m.w)){
                blocked=true;break
            }
        }
    }
    if(blocked){
        if(abs(speed)>2.35){if(task)task.damage++;tone(81,.16);notify(task?.id===0||task?.id===3?'Удар · премия за бережную езду потеряна':'Препятствие · дай задний ход',true)}
        wearCar(abs(speed),1.12)
        auto.speed=auto.acc=auto.slide=auto.spin=auto.slip=auto.yawRate=auto.gripAngle=0
    }else{
        if(abs(speed)>.05){
            const contact=courier.collide(p,x,z,yaw,m.w,m.d,speed,dt,m.mass||(auto.id===BUS_ID?10.4:auto.id===2?2.45:auto.id===1?2.1:1.55))
            if(contact.hits){cityImpact(contact);wearCar(contact.peak,.76)}
            speed=contact.speed
            if((contact.shiftX||contact.shiftZ)&&[-1,0,1].every(k=>!blockedCity(x+contact.shiftX+dx*k*(m.d-.76),z+contact.shiftZ+dz*k*(m.d-.76),m.w))){
                x+=contact.shiftX;z+=contact.shiftZ
            }
            if(boulevard.userData.pedestrians.hit(x,z,yaw,m.w,m.d,speed)){
                wearCar(abs(speed),.14)
                speed*=.94
                if(task)task.damage++
            }
        }
        const strikes=boulevard.userData.impacts.hit(p,x,z,yaw,m.w,m.d,speed)
        if(strikes){
            wearCar(abs(speed),min(.68,.4*strikes))
            speed*=Math.pow(auto.id===BUS_ID?.95:.85,strikes)
            if(task)task.damage+=strikes
        }
        p.x=x;p.z=z;p.yaw=yaw;auto.speed=speed;account.weekend.meters+=abs(ds)
    }
    // Damped sprung body. Only the shell moves, tyres keep their contact patches.
    const spring=auto.id===BUS_ID?8.2:auto.id<3?10.4:14.6
    auto.lockAngle=a
    const longitudinal=clip((auto.speed-v)/max(.001,dt),-16,16)
    const lateral=clip((passenger?auto.yawRate:Math.tan(a)*auto.speed/m.turn)*auto.speed,-12,12)
    const pitch=longitudinal*(passenger?(auto.id<3?.00275:.00193):(auto.id===BUS_ID?.00057:.00084))
    const roll=lateral*(passenger?(auto.id<3?.00475:.00325):(auto.id===BUS_ID?.0039:.00185))
    if(blocked&&abs(v)>1.8)auto.pitchRate-=sign(v)*.115
    auto.pitchRate+=dt*((pitch-auto.pitch)*spring*spring-1.42*spring*auto.pitchRate)
    auto.rollRate+=dt*((roll-auto.roll)*spring*spring-1.48*spring*auto.rollRate)
    auto.pitch+=auto.pitchRate*dt;auto.roll+=auto.rollRate*dt
    walker.speed=auto.speed
    if(passenger){
        auto.cameraLag=mix(auto.cameraLag||0,auto.yawRate*.154,1-exp(-dt*5.9))
        auto.cameraPull=mix(auto.cameraPull||0,clip(abs(auto.speed)*.046+max(0,longitudinal)*.027,0,2.4),1-exp(-dt*3.9))
        if(drag){auto.cameraHold=.3;auto.orbitTravel=0}
        else if(auto.cameraHold>0)auto.cameraHold=max(0,auto.cameraHold-dt)
        else if(typeof driveView!=='undefined'&&driveView===1)orbit*=exp(-dt*3)
        else if(abs(orbit)>.001&&abs(auto.speed)>.15){
            auto.orbitTravel=(auto.orbitTravel||0)+abs(ds)
            const recenter=clip((auto.orbitTravel-3.5)/6,0,1)
            orbit*=exp(-dt*min(3.35,.105+.055*abs(auto.speed))*recenter)
        }
    }else if(!drag)orbit*=exp(-dt*2.8)
    positionCar(blocked?0:ds)
    if(task){
        task.seconds+=dt
        if(task.gates&&!auto.detour&&dist(p,driveTarget())<7.64)taskStep()
    }
}
function autoAction(){
    if(abs(auto.speed)>=.65||task?.waiting)return
    const store=activeMart()
    if(store)return enterMart(store)
    if(task?.request!=null&&auto.detour)return
    if(task){
        if(dist(walker,driveTarget())>8.3)return
        if(task.plot)plotAction()
        else if(task.service)serviceAction()
        else if(task.id===4)busStop()
        else if(task.id===3)cabStep()
        else if(task.id===2)repair(true)
        else if(task.id===0)taskStep()
        else if(task.id===8&&!task.gates)puzzleStart()
    }else leaveCar()
}
function driveCamera(){
    const car=auto.id>=0&&auto.id<BUS_ID
    const lag=car&&driveView===0?(auto.cameraLag||0):0
    const p=walker,a=p.yaw+orbit-(driveView===1?0:(auto.slip||0)*.62+lag),x=sin(a),z=-cos(a),y=(auto.height||0)+.58*(auto.bounce||0)
    const high=driveView===2
    if(driveView===1){
        eye.position.set(p.x+sin(p.yaw)*1.47,1.42+y+(auto.id===BUS_ID?1.98:motorSpec().h?motorSpec().h-1.534:auto.id===2?.62:auto.id===1?.26:auto.id>=4?-.291:0),p.z-cos(p.yaw)*1.47)
        eye.rotation.set(-.073+(car?auto.pitch*.46:0),-a,car?auto.roll*.35:0,'YXZ')
    }else{
        let d=high?10.3:(auto.id===BUS_ID?12.54:7.85)+abs(auto.speed)*.043,h=high?12.49:auto.id===BUS_ID?5.39:3.58
        if(car&&!high){
            const side=abs(sin(orbit))
            d=7.6+(auto.cameraPull||0)-side*1.29
            h=3.18-side*.76+(auto.cameraPull||0)*.17
        }
        for(let i=1.5;i<d;i+=.3)if(blockedCity(p.x-x*i,p.z-z*i,.09)){d=i-.27;h=max(3.2,h);break}
        if(auto.id===BUS_ID&&d<7.45)h=max(h,7.7+(7.45-d)*.27)
        eye.position.set(p.x-x*d,h+y,p.z-z*d)
        const lead=car&&!high?.67*abs(sin(orbit)):0
        eye.lookAt(p.x+x*2.25+lead*sin(p.yaw),1.08+y,p.z+z*2.25-lead*cos(p.yaw))
    }
    tireMarks()
    useWorld(boulevard)
}
function carInfo(){
    carMeter()
    const p=walker,goal=auto.detour||driveTarget(),stopped=abs(auto.speed)<.65,store=activeMart()
    text('where',task?.plot||task?.service?task.call+' · '+(task.stage+1)+' / '+task.steps.length:task?.id===4?'Автобус № '+task.line.num+' · '+(task.stage+1)+' / '+task.steps.length:task?.id===3?'Такси · '+task.name+' · '+(task.stage?'Высадка':'Подача'):task?sideJobs[task.request].title+'　·　'+(task.stage+1)+' / '+task.steps.length:'Свободная поездка')
    text('time',timeText(360+minute))
    const drift=abs(auto.slip||0)
    show('skidInfo',auto.hand||drift>.12)
    text('skidInfo',drift>.12?'ЗАНОС　'+round(drift*180/pi)+'°':'РУЧНИК')
    text('carSpeed',round(abs(auto.speed)*3.6));text('gear',stopped?'P':auto.speed<0?'R':'D')
    text('next',goal?goal.name+' · '+round(dist(p,goal))+' м':motorSpec().title+'　·　'+km(account.weekend.meters))
    const d=goal?dist(p,goal):Infinity
    let subtitle=task?task.id===1?'До премии · '+max(0,ceil(110-task.seconds))+' с':d<=8.3?'Остановись у метки':'Остановись в отмеченной зоне':goal?d<17?'Ты на месте · припаркуйся':'Следуй по линии на карте':'Задания в телефоне · L'
    if(task?.request!=null){
        const left=task.limit?' · Премия '+max(0,ceil(task.limit-task.seconds))+' с':''
        subtitle=(task.gates?'Проедь через метку':(d<8.3&&stopped?'E · ':'')+goal.act)+left
    }else if(!task&&goal?.v)subtitle=d<12?'Остановись и выйди из машины · E':'К прохожему · '+goal.person
    if(task?.id===3&&d>8.3)subtitle=task.stage?'До премии · '+max(0,ceil(task.limit-task.seconds))+' с  /  '+rub(task.fee):'Забери пассажира у тротуара'
    if(task?.id===4)subtitle=task.waiting?task.message+' · '+ceil(task.waiting)+' с':d<=8.3?'Остановись и открой двери':'В салоне · '+task.people+' чел.'
    if(task?.service)subtitle=d<8.3?(stopped?'Нажми E · '+goal.act:'Остановись у метки'):'Вызов · '+task.call+' · '+rub(task.fee)
    if(task?.plot&&!task.waiting)subtitle=d<8.3?(stopped?'Нажми E · '+goal.act:'Остановись у метки'):chase?'★★★ Патруль · '+round(dist(chase,p))+' м / Задержание '+round(chase.lock/6*100)+'%':task.lines[task.stage]||'Следуй по меткам'
    if(auto.detour)subtitle='Заезд в 24/7 · Задание сохранено'
    if(store)subtitle=stopped?'Нажми E для входа в магазин':'Остановись у магазина 24/7'
    text('part',subtitle)
    action=stopped&&store?'Войти в 24/7':stopped&&!auto.detour&&!task?.waiting?(task?d<8.3&&goal.act?goal.act:'':'Выйти из машины'):''
    show('pin',!!goal&&d>8.29)
    if(goal){
        const dx=goal.x-p.x,dz=goal.z-p.z,angle=Math.atan2(dx,-dz)-p.yaw
        target.set(goal.x,3.54,goal.z).project(eye)
        const off=target.z>1||abs(target.x)>.88
        text('distance',(off?(sin(angle)<0?'← ':'→ '):'')+round(d)+' м')
        $('pin').style.left=(off?(sin(angle)<0?66:innerWidth-66):clip(innerWidth*(1+target.x)/2,66,innerWidth-66))+'px'
        $('pin').style.top=clip(innerHeight*(off?.56:(1-target.y)/2),innerHeight*.38,innerHeight*.63)+'px'
    }
    if(task?.plot)streetStoryHUD()
    if(elapsed>mapDue){radar($('radar'));mapDue=elapsed+.058}
}

// A single fixed-size draw call for both tracks, reused on subsequent turns.
let skidBatch,skidCursor=0
function tireMarks(){
    if(abs(auto.slip||0)<.14||auto.speed<3){auto.skid=null;return}
    const p=walker,m=motorSpec(),sn=sin(p.yaw),cs=cos(p.yaw)
    const x=p.x-sn*m.turn*.49,z=p.z+cs*m.turn*.49
    const old=auto.skid
    if(old&&Math.hypot(x-old.x,z-old.z)<.22)return
    auto.skid={x,z,sn,cs}
    if(!old||Math.hypot(x-old.x,z-old.z)>5)return
    if(!skidBatch){
        const geo=new T.PlaneGeometry(1,1).rotateX(-pi/2)
        skidBatch=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:0x15151b,transparent:true,opacity:.46,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1}),320)
        skidBatch.frustumCulled=false;skidBatch.count=0;skidBatch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        boulevard.add(skidBatch)
    }
    const a=new T.Object3D()
    for(const k of [-m.w*.77,m.w*.77]){
        const u=x+k*cs,v=z+k*sn,du=u-old.x-k*old.cs,dv=v-old.z-k*old.sn
        a.position.set(u-du/2,.017,v-dv/2);a.scale.set(.196,1,Math.hypot(du,dv)+.024)
        a.rotation.y=atan2(du,dv);a.updateMatrix()
        skidBatch.setMatrixAt(skidCursor++%320,a.matrix);skidBatch.count=min(320,skidCursor)
    }
    skidBatch.instanceMatrix.needsUpdate=true
}

Object.assign(paths,{
 car:'<path d="M3 16v-5l3-6h12l3 6v5H3zm0-6h18M5 16v3h3v-3m8 0v3h3v-3M6 13h2m8 0h2"/>',
 key:'<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 2-2"/>',
 flag:'<path d="M5 21V4m0 1c6-6 8 4 15-1v10c-6 5-9-5-15 0"/>'
})
spots.push(
 {id:'cars',x:96,z:-14,yaw:0,icon:'car',name:'Автосалон',place:'Мотор • пр. Мира',color:'#9fe0bb',act:'В автосалон',info:'Выбери личную машину и отправляйся в город. Седан уже в гараже.',pay:'12 моделей'},
 {id:'agent',x:-96,z:14,yaw:pi,icon:'key',name:'Риелтор',place:'Бюро «Ключи»',color:'#d2b4ff',act:'Поговорить с риелтором',info:'Посмотри квартиры с Анной. Купленное жильё можно сделать своим домом или вернуться в прежнюю квартиру.',pay:'2 свободные квартиры'}
)
spots.push(
 {id:'north',drive:true,x:-27,z:-500,yaw:0,icon:'flag',name:'Северное кольцо',place:'Северный район',color:'#9fdcff',act:'За руль',info:'На запад за кольцом уходит проспект к обсерватории. По восточной дороге можно доехать до реки.',pay:'Свободная поездка'},
 {id:'west',drive:true,x:-322,z:82,yaw:0,icon:'flag',name:'Западный проспект',place:'Западный район',color:'#f8c582',act:'За руль',info:'Проспект ведёт к кольцу у старой пристани. За ним начинается западная объездная.',pay:'Свободная поездка'}
)
const mapGroups=['Работа','Услуги','Жильё','Бизнес','Поездки']
function category(a){
    return a.index!=null||a.id==='press'?3:a.estate!=null||a.id==='home'?2:a.drive||a.id==='south'?4:a.bank||a.id==='cars'||a.id==='agent'?1:0
}
// Keep only a small, overscanned patch of the static map. Icons and directions
// are still drawn live and the full interactive map keeps its original resolution.
let radarPatch
function paintRadarPatch(ctx,x,z,w,h,scale){
    const a=radarPatch??={canvas:document.createElement('canvas')}
    const margin=96
    if(a.scale!==scale||a.canvas.width!==w+2*margin||a.canvas.height!==h+2*margin||
       abs(x-a.x)*scale>=margin-1||abs(z-a.z)*scale>=margin-1){
        const tile=a.canvas
        if(tile.width!==w+margin*2)tile.width=w+margin*2
        if(tile.height!==h+margin*2)tile.height=h+margin*2
        const g=tile.getContext('2d',{alpha:false})
        a.x=x;a.z=z;a.scale=scale
        g.setTransform(1,0,0,1,0,0)
        g.fillStyle='#192f40';g.fillRect(0,0,tile.width,tile.height)
        g.setTransform(scale,0,0,scale,tile.width/2-x*scale,tile.height/2-z*scale)
        atlasStreets(g,false,false,x,z,max(tile.width,tile.height)/(2*scale)+14)
        if(z+tile.height/(2*scale)>=261)drawSouth(g,false)
    }
    ctx.setTransform(1,0,0,1,0,0)
    ctx.drawImage(a.canvas,margin+(x-a.x)*scale,margin+(z-a.z)*scale,w,h,0,0,w,h)
}
function radar(c,big=false,cab=false){
    const ctx=c.getContext('2d'),w=c.width,h=c.height
    const p=mode==='home'?spot('home'):walker,goal=cab||task?.plot==='escape'?null:big&&!task?spot(mapPick)||streetOffers.find(o=>o.id===mapPick):auto.detour||driveTarget()
    const size=big?1240:driving?242:195,scale=w/size
    const x=big?-174:clip(p.x,-633+size*.37,284-size*.37),z=big?-71:clip(p.z,-668+size*.37,527-size*.37)
    if(!big)paintRadarPatch(ctx,x,z,w,h,scale)
    ctx.setTransform(scale,0,0,scale,w/2-x*scale,h/2-z*scale)
    ctx.lineJoin=ctx.lineCap='round'
    if(big){
        ctx.fillStyle='#192f40';ctx.fillRect(-850,-760,1500,1500)
        atlasStreets(ctx,true,false,x,z,size*.5+12)
        drawSouth(ctx,true)
    }
    if(task?.id===4){
        let start=goal
        ctx.strokeStyle='#7edeca';ctx.lineWidth=big?2.54:1.75;ctx.setLineDash([3.2,2])
        for(let i=task.stage+1;i<task.steps.length;i++){
            const [x,z]=task.steps[i],end={x,z}
            south.trace(ctx,routeTo(start,end));circle(end,big?4:2.5,'#7edeca')
            start=end
        }
        ctx.setLineDash([])
    }
    if(goal&&goal!==p){
        ctx.strokeStyle=goal.color||'#ffc76a';ctx.lineWidth=big?4:2.55;ctx.lineJoin='round'
        ctx.beginPath();for(const a of routeTo(p,goal))ctx.lineTo(a.x,a.z);ctx.stroke()
    }
    function circle(a,r,col){
        ctx.fillStyle=col;ctx.lineWidth=1.5;ctx.strokeStyle='#0c2431'
        ctx.beginPath();ctx.arc(a.x,a.z,r,0,tau);ctx.fill();ctx.stroke()
    }
    const tab=category(spot(mapPick)||spots[0])
    const active=[]
    for(const a of spots)if(!a.inactive){
        if(!big){circle(a,4,a.color);continue}
        if(cab){circle(a,9,a.color);continue}
        if(category(a)===tab){active.push(a);continue}
        ctx.globalAlpha=.52;circle(a,7,a.color);ctx.globalAlpha=1
    }
    for(const [i,a] of active.entries()){
        if(a===goal)circle(a,22,'#fff')
        circle(a,17,a.color)
        ctx.fillStyle='#132838';ctx.font='bold 21px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.fillText(String(i+1),a.x,a.z+1)
    }
    if(!cab)requestsOnMap(ctx,big)
    if(chase)circle(chase,big?13:5,'#ff4968')
    if(requestCar)circle(requestCar,big?12:5,requestCar.kind==='fire'?'#ff785e':requestCar.kind==='cab'?'#ffd35b':'#60beff')
    if(!driving&&parkedCar)circle(parkedCar,big?6:3,'white')
    if(goal?.v&&!task){
        ctx.beginPath();ctx.arc(goal.x,goal.z,big?19:10,0,tau);ctx.strokeStyle='#fff';ctx.lineWidth=big?3:2;ctx.stroke()
    }else if(goal&&!active.includes(goal)){
        circle(goal,big?11:6,goal.color||'#ffc76a')
        circle(goal,big?4:2.4,'#102936')
    }
    ctx.save();ctx.translate(p.x,p.z);ctx.rotate(mode==='home'?0:walker.yaw)
    if(big)ctx.scale(2.42,2.42)
    ctx.strokeStyle='#0a2638';ctx.fillStyle='#fff';ctx.lineWidth=1.2
    ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5.5,6);ctx.lineTo(0,3.8);ctx.lineTo(-5.5,6);ctx.closePath()
    ctx.fill();ctx.stroke();ctx.restore()
}
function mapToggle(){
    if(overlay==='map')return closeMenu()
    mapPick=(destination||spots.find(x=>x===nearby)||spots.find(a=>!account.stamps.includes(a.id))||spots[0]).id
    mapMenu()
}
function mapMenu(){
    if(!task&&!requests.pending&&!boulevard)preload()
    const contact=!task&&!requests.pending&&streetOffers.find(o=>o.id===mapPick)
    if(!contact&&(!spot(mapPick)||spot(mapPick).inactive))mapPick='home'
    const a=contact||spot(mapPick),cat=category(a)
    const tabs=mapGroups.map((title,i)=>btn('category'+i,title,cat===i?'chosen':'')).join('')
    const marks=spots.filter(q=>!q.inactive&&category(q)===cat).map((q,i)=>btn('select-'+q.id,'<em>'+(i+1)+'</em>'+q.name+((q===footMission()||canWork(q.id))?'':'<span class="rankLock">Ур. '+rankNeeds[q.id]+'</span>'),q===a?'location selected':'location')
      .replace('<button ','<button style="--pin:'+q.color+'" ')).join('')
    const work=Object.hasOwn(account.shifts,a.id)
    const stat=a===footMission()?'Сюжет · '+currentLine():a.estate!=null&&account.estate[a.estate]?'В собственности':a.index!=null&&deeds[holdings[a.index].key]?'В собственности':(a!==footMission()&&!canWork(a.id))?'Откроется на уровне '+rankNeeds[a.id]:a.id==='taxi'?'Поездки · '+cabLog.trips+'　Рейтинг · '+taxiRank()+' ★':work?'Смены · '+account.shifts[a.id]+'　Доход · '+rub(account.income[a.id]):a.pay
    const stamps=spots.slice(0,3).map(q=>'<i style="--pin:'+q.color+'" class="'+(account.stamps.includes(q.id)?'complete':'')+'" title="'+q.name+'">'+icon(q.icon)+'</i>').join('')
    const buttons=contact?btn('reqPath'+a.v.id,'К прохожему','yellow')+btn('side','Все просьбы'):task?btn('side','Мой заказ','yellow')+btn('mapBack','Вернуться'):(a!==footMission()&&!canWork(a.id))?btn('career','Как открыть работу','yellow'):driving?btn('navigate-'+a.id,'Маршрут на машине','yellow')+btn('mapBack','Назад'):
        a.drive?btn('walk-'+a.id,'Идти пешком')+btn('drive-'+a.id,'За руль','yellow'):a.id==='south'?btn('walk-south','Идти пешком')+btn('ringDrive','За руль','yellow'):a.id==='home'&&mode==='home'?btn('mapBack','Вернуться')+btn('openStore','Магазин','yellow'):btn('walk-'+a.id,'Идти пешком')+btn('go-'+a.id,'Ко входу '+icon('arrow'),'yellow')
    openMenu('map','<div class="cityHead"><div>'+icon('map')+'Карта города</div>'+btn('career',rankInfo(),'rankBadge')+'<b>'+rub(account.cash)+'</b>'+btn('mapBack',icon('close'),'closeMap')+'</div>'+
    '<div class="overview"><div id="atlas"><canvas id="bigMap" width="790" height="790"></canvas><span class="north">↑ С</span><div class="atlasTitle" style="--pin:'+a.color+'">'+(task?icon('flag')+driveTarget().name:icon(a.icon)+a.place)+' · '+round(dist(mode==='home'?spot('home'):walker,task?driveTarget():a))+' м</div></div>'+
    '<div class="listing" style="--pin:'+a.color+'"><div id="mapTabs">'+tabs+'</div><div id="destList">'+marks+'</div><strong>'+a.name+(work?' · '+a.pay:'')+'</strong><p>'+a.info+'</p>'+
    '<div class="record">'+stat+'</div><div class="pair">'+buttons+'</div>'+
    '<div class="passport"><div><b>Три профессии · +3 000 ₽</b><span>Курьер, машинист и дальнобойщик</span></div><div class="stamps">'+stamps+'</div></div></div></div>')
    $('modal').querySelector('.closeMap').setAttribute('aria-label','Закрыть карту')
    const canvas=$('bigMap')
    radar(canvas,true)
    canvas.onclick=e=>{
        const b=canvas.getBoundingClientRect(),p={x:(e.clientX-b.left)/b.width*1240-794,z:(e.clientY-b.top)/b.height*1240-691}
        const hit=spots.filter(q=>!q.inactive&&dist(p,q)<30).sort((a,b)=>dist(p,a)-dist(p,b))[0]
        const contact=!task&&!requests.pending&&streetOffers.find(o=>dist(o,p)<21&&(!hit||dist(o,p)<dist(hit,p)))
        if(contact){mapPick=contact.id;mapMenu();return}
        if(hit){mapPick=hit.id;mapMenu()}
    }
    const selected=$('destList').querySelector('.selected')
    if(selected)$('destList').scrollTop=selected.offsetTop-$('destList').clientHeight/2

}
function cityCommand(code){
    if(/^category[0-4]$/.test(code)&&overlay==='map'){
        mapPick=spots.find(a=>!a.inactive&&category(a)===+code.slice(-1)).id;mapMenu();return true
    }
    if(code==='city'){backCity('rail');return true}
    if(code==='ringDrive'){southernStart();return true}
    if(code==='map'){mapToggle();return true}
    if(code==='mapBack'){closeMenu();return true}
    if(code==='openStore'){closeMenu();storeMenu();return true}
    const [type,id]=code.split('-'),a=spot(id)
    if(!a)return false
    mapPick=id
    if(type==='select'){mapMenu();return true}
    if(a!==footMission()&&!checkJob(id))return true
    if(type==='drive'&&a.drive&&!driving&&!task){enterStreet(id,true);seat(true);return true}
    if(type==='go'&&!driving){enterStreet(id,true);return true}
    if(type==='navigate'&&driving){
        if(task){closeMenu();notify('Сначала заверши задание или отмени его в меню поездки');return true}
        destination=a;closeMenu();return true
    }
    if(type==='walk'&&!driving){
        if(mode==='home')enterStreet('home')
        else closeMenu()
        destination=a;walker.yaw=Math.atan2(a.x-walker.x,walker.z-a.z);walker.pitch=-.013;tone(421,.085)
        return true
    }
    return false
}

// The deed key stays fixed even if the order of properties in the catalogue changes.
const holdings=[
 {key:'paper',kind:0,name:'Листок',at:'У библиотеки',x:-32,bz:-96,price:500000,hour:48000},
 {key:'coffee',kind:0,name:'Зёрна',at:'Старая пристань',x:-96,bz:96,price:680000,hour:69000},
 {key:'wrap',kind:1,name:'Угли',at:'Привокзальная',x:32,bz:32,price:900000,hour:99000},
 {key:'grill',kind:1,name:'Пита',at:'Липовая аллея',x:-425,bz:-460,price:1250000,hour:150000},
 {key:'open',kind:2,name:'Рядом',at:'Старый порт',x:-325,bz:172,price:3000000,hour:390000},
 {key:'sun',kind:2,name:'Сутки',at:'За кольцом',x:143,bz:-540,price:4500000,hour:630000},
 {key:'motors',kind:3,name:'Мотор',at:'Автосалон',placeId:'cars',x:-377,z:-277,price:8500000,hour:1290000},
 {key:'agency',kind:3,name:'Ключи',at:'Агентство недвижимости',placeId:'agent',x:215,z:20,price:6000000,hour:870000},
 {key:'bread',kind:4,name:'Булочная',at:'Северное шоссе',x:-133,bz:-520,price:770000,hour:81000},
 {key:'buds',kind:4,name:'Цветы',at:'Набережная',x:75,bz:-164,price:1180000,hour:139000},
 {key:'books',kind:5,name:'Книжный',at:'Проспект Науки',x:-313,bz:-516,price:1450000,hour:183000},
 {key:'sport',kind:5,name:'Спорт',at:'Западный причал',x:-489,bz:176,price:2600000,hour:337000},
 {key:'studio',kind:6,name:'Фотосалон',at:'Обсерватория',x:-493,bz:-536,price:1710000,hour:216000},
 {key:'gadgets',kind:6,name:'Электроника',at:'Горный парк',x:-149,bz:-252,price:3550000,hour:475000}
]
const shopTypes=['Ларёк','Шаурмичная','Магазин 24/7','Компании','У дома','Магазины','Техника']
const shopSigns=['ПРЕССА','КОФЕ','ШАУРМА','ШАУРМА','ПРОДУКТЫ','ПРОДУКТЫ','','','ВЫПЕЧКА','БУКЕТЫ','КНИГИ','ИНВЕНТАРЬ','ФОТО','ТЕХНИКА']
const shopInks=['#006967','#823823','#c93820','#994522','#00714d','#234da1','','','#94311b','#864275','#106268','#104594','#644a87','#163453']
const shopGold=['#ffdc84','#ffc983','#ffb54d','#ffd26e','#a6f36d','#72eeeb','','','#ffcd72','#ffcbde','#77ead6','#adf5ff','#b0e1ff','#5deced']
account.deeds??={}
const deeds=account.deeds
paths.trade='<path d="M4 13v8h16v-8M3 4h18l1 5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0zM10 21v-6h4v6"/>'
holdings.forEach((v,i)=>{
    if(v.placeId)return
    v.z=v.bz+24
    const store=v.kind===2
    spots.push({id:'shop'+i,index:i,x:v.x,z:v.z,yaw:0,icon:'trade',name:(store?'24/7 · ':'')+v.name,place:'«'+v.name+'» · '+v.at,color:'#81e9ae',act:store?'Войти в 24/7':'Управлять точкой',info:store?'Внутри у кассы продаются ремкомплекты. Чтобы купить сам магазин, открой «Бизнес» в телефоне.':'Бизнес можно купить и собирать выручку. Прибыль копится и в твоё отсутствие.',pay:rub(v.price)})
})
const tillCap=8*3600000
function till(i,now=Date.now()){
    const v=holdings[i],book=deeds[v.key]
    return book?floor(clip(now-book.since,0,tillCap)*v.hour/3600000):0
}
function allTills(now){return holdings.reduce((sum,v,i)=>sum+till(i,now),0)}
let offerIndex=0,tradeFrom='',buying=false,lastTill=-1
function business(i=offerIndex,confirm=false){
    if(overlay!=='trade'){
        tradeFrom=overlay
        if(overlay==='shop')shoppingEnd()
        preload()
    }
    const v=holdings[i],book=deeds[v.key],now=Date.now()
    offerIndex=i;buying=confirm&&!book&&v.price<=account.cash
    const types=shopTypes.map((name,k)=>btn('branch'+k,name,k===v.kind?'chosen':'')).join('')
    const rows=holdings.map((item,k)=>{
        if(item.kind!==v.kind)return ''
        return btn('address'+k,'<div><strong>«'+item.name+'»</strong><small>'+item.at+'</small></div><b>'+(deeds[item.key]?'В собственности':rub(item.price))+'</b>',k===i?'chosen':'')
    }).join('')
    const route=['home','street'].includes(mode)&&!task?btn('visitShop',driving?'Проложить маршрут':'Ко входу'):''
    const sale=buying?'<p>Купить «'+v.name+'»? Останется '+rub(account.cash-v.price)+'.</p><div class="pair">'+btn('address'+i,'Отмена')+btn('signDeed','Подтвердить','yellow')+'</div>':
        account.cash>=v.price?btn('askDeed','Купить за '+rub(v.price),'yellow'):'<div class="missing">Не хватает '+rub(v.price-account.cash)+'</div>'
    const collect=Object.keys(deeds).length&&!buying?btn('cashOut','Забрать со всех точек <span id="allTills">'+rub(allTills(now))+'</span>','collect'):''
    openMenu('trade','<div class="row"><h2>Бизнес</h2><b class="earned">'+rub(account.cash)+'</b></div>'+
        '<div class="options">'+types+'</div><div class="lots">'+rows+'</div>'+
        '<div class="tour">'+row('Чистая прибыль',rub(v.hour)+' / ч','earned')+
        (book?row('В кассе','<span id="liveTill">'+rub(till(i,now))+'</span>')+row('Уже получено',rub(book.received)):'')+'</div>'+
        '<p class="terms">Доход идёт и вне игры. В каждой кассе помещается выручка за 8 часов.</p>'+
        (book?'':sale)+collect+(!buying?'<div class="pair">'+btn('tradeBack','Назад')+route+'</div>':''))
    lastTill=-1
    renderMarket()
}
function liveBalance(){
    const now=Date.now()
    if(now-lastTill<500)return
    lastTill=now
    if($('liveTill'))text('liveTill',rub(till(offerIndex,now)))
    if($('allTills'))text('allTills',rub(allTills(now)))
}
function renderMarket(){
    const v=holdings[offerIndex],w=$('modal').getBoundingClientRect().left
    const width=6.9+min(2,v.kind)*1.9,range=max(5.74,width*innerHeight/(max(1,w)*1.135))
    eye.position.set(v.x-range*.31,2.52+v.kind*.27,v.bz+22+range)
    eye.lookAt(v.x,1.97,v.bz+21.1)
    if(v.placeId){
        const d=v.placeId==='cars'?1:-1
        eye.position.set(v.x-d*6.8,3.54,v.z+d*range*1.41)
        eye.lookAt(v.x,3.12,v.z-d*3.86)
    }
    eye.setViewOffset(innerWidth,innerHeight,(innerWidth-w)*.5,0,innerWidth,innerHeight)
    if(boulevard.userData.player)boulevard.userData.player.visible=false
    courier.street(0,v)
    courier.marketView(v)
    useWorld(boulevard)
    eye.clearViewOffset()
    dirty=false
}
function tradeBack(){
    if(buying){business();return}
    if(mode==="street")courier.street(0,walker)
    const from=tradeFrom
    dirty=true
    if(from==='dealer')dealer(item)
    else if(from==='estate')realtor(item)
    else if(from==='phone')leisureMenu()
    else if(from==='map')mapMenu()
    else if(from==='shop'){overlay='shop';storeMenu(0,0)}
    else closeMenu()
}
function tradeCommand(code){
    if(code==='ownDealer'||code==='ownAgency'){business(code==='ownDealer'?6:7);return true}
    if(code==='market'){business();return true}
    if(overlay!=='trade')return false
    const i=offerIndex,v=holdings[i]
    if(code==='tradeBack')tradeBack()
    else if(/^branch[0-6]$/.test(code))business(2*Number(code.slice(-1)))
    else if(/^address\d+$/.test(code)&&holdings[+code.slice(7)])business(+code.slice(7))
    else if(code==='askDeed')business(i,true)
    else if(code==='signDeed'&&buying&&!deeds[v.key]&&account.cash>=v.price){
        account.cash-=v.price
        deeds[v.key]={since:Date.now(),received:0}
        save();tone(734);business(i)
    }else if(code==='cashOut'){
        const now=Date.now()
        let total=0
        holdings.forEach((item,k)=>{
            const book=deeds[item.key],sum=till(k,now)
            if(sum){
                total+=sum;book.received+=sum
                // Carry less than one rouble across collections. Discard hours beyond capacity.
                book.since=max(now-tillCap,book.since)+sum*3600000/item.hour
            }
        })
        if(total){account.cash+=total;save();tone(700);business(i);notify('Получено '+rub(total))}
        else notify('Кассы пока пусты')
    }else if(code==='visitShop'&&!task&&['home','street'].includes(mode)){
        if(driving){destination=spot(v.placeId||'shop'+i);closeMenu()}
        else enterStreet(v.placeId||'shop'+i,true)
    }
    return true
}

// Condition is attached to the garage entry, independently of paint, the active task and the parking spot.
if(!account.condition||typeof account.condition!=='object'||Array.isArray(account.condition))account.condition={}
for(const m of models){
    const value=account.condition[m.kind]
    account.condition[m.kind]=Number.isFinite(value)?clip(round(value),0,100):100
}
const kitCost=750,kitLimit=3
account.repairKits=clip(Number.isInteger(account.repairKits)?account.repairKits:0,0,kitLimit)
function carHP(i=auto.id){return task?.loan&&i===auto.id?100:models[i]?account.condition[models[i].kind]:100}
function wearCar(impact,factor){
    if(task?.loan||!models[auto.id]||impact<2.35||!Number.isFinite(impact))return
    const before=carHP(),loss=max(1,round((impact*.49+impact*impact*.012)*factor))
    // Multiple props or consecutive contact substeps can be the same blow. Charge only its strongest part.
    const extra=max(0,loss-(auto.contactWindow>0?auto.contactLoss:0))
    if(!extra)return
    if(!(auto.contactWindow>0))auto.contactWindow=.38
    auto.contactLoss=loss
    const hp=account.condition[models[auto.id].kind]=max(0,before-extra)
    const injury=min(account.driverHP-1,max(0,round((loss-10)*.64)-max(0,round((loss-extra-10)*.64))))
    if(injury>0){
        account.driverHP-=injury
        packHud()
    }
    save()
    if(hp<40&&before>=40||hp===0)notify(hp+'% · Нужен ремонт · R — '+(account.repairKits?'ремкомплект':'маршрут до 24/7'),true)
    else notify('Удар  −'+(before-hp)+'%  ·  Прочность '+hp+'%'+(injury?'  ·  Здоровье −'+injury+' HP · I':task?.id===0||task?.id===3?'  ·  Без премии за аккуратность':''),true)
}
function limpLimit(speed,hp,dt){
    if(hp>=40)return speed
    const cap=(12+hp*.65)/3.6
    // Do not clamp a moving vehicle to the new top speed in the middle of a crash.
    if(speed>cap)return min(speed,max(cap,auto.speed-dt*4.8))
    if(speed< -cap)return max(speed,min(-cap,auto.speed+dt*4.8))
    return speed
}
const shops247=spots.filter(p=>holdings[p.index]?.kind===2)
function nearestMart(where=walker){
    return shops247.reduce((v,s)=>dist(v,where)<dist(s,where)?v:s)
}
function activeMart(){
    if(!models[auto.id]||!driving||task?.plot||task?.waiting)return null
    const shop=nearestMart()
    return dist(shop,walker)<11.5&&(!task||auto.detour===shop)?shop:null
}
function serviceRoute(){
    if(!driving||!models[auto.id]||mode!=='street'||task?.plot)return
    if(overlay==='phone')closeMenu()
    if(overlay)return
    if(task&&auto.detour){
        auto.detour=null;mapDue=-1;notify('Возвращаемся к заданию');return
    }
    const s=nearestMart()
    if(task)auto.detour=s
    else destination=s
    mapDue=-1
    notify(s.name+'  ·  '+round(dist(walker,s))+' м  ·  У входа остановись и нажми E')
}
function installKit(id){
    if(!models[id]||!account.garage[id]||!account.repairKits||carHP(id)>=100)return false
    account.repairKits--
    account.condition[models[id].kind]=100
    auto.detour=null;auto.contactWindow=0
    save();tone(396,.11);tone(666,.15,.06,'triangle',.11)
    return true
}
function repairShortcut(){
    if(task?.plot&&(task.loan||carHP()===100||!account.repairKits)){notify(task.loan?'Глеб дал подменную машину':'Заехать в магазин можно после задания');return}
    if(!driving||!models[auto.id]||mode!=='street')return
    if(overlay==='phone')closeMenu()
    if(overlay)return
    if(!account.repairKits||carHP()===100)return serviceRoute()
    if(abs(auto.speed)>=.65){notify('Остановись и нажми R, чтобы применить ремкомплект');return}
    if(installKit(auto.id))notify('Машина отремонтирована · Прочность 100%')
}
function carMeter(){
    const m=$('condition'),hp=carHP()
    m.hidden=!models[auto.id]
    if(m.hidden)return
    const key=[hp,account.repairKits,!!auto.detour,!!task?.plot,!!task?.loan].join('/')
    if(m.dataset.state===key)return
    m.dataset.state=key
    m.style.setProperty('--health',hp+'%')
    m.style.setProperty('--health-ink',hp<40?'#ff8b67':hp<70?'#ffcf68':'#80e2ba')
    text('hpAmount',hp+'%')
    text('hpNote',hp<40?'Нужен ремонт':'Прочность')
    text('kitKey',account.repairKits&&hp<100?'Ремонт × '+account.repairKits:task?.loan?'Подменная машина':task?.plot?'После задания':auto.detour?'К заданию':'Магазин 24/7')
}
let insideMart=null
function enterMart(s){
    if(!shops247.includes(s)||mode!=='street'||overlay||driving&&abs(auto.speed)>=.65)return
    const id=driving?auto.id:account.motor
    if(!models[id])return
    const room=marketInterior(s.index)
    insideMart={s,id,room,returnTo:{...walker},inCar:driving,viewId,driveView,destination,action:''}
    if(driving){auto.speed=auto.acc=0;driving=false}
    auto.detour=null
    viewId=0;mode='mart';nearby=null;destination=null
    clearControls()
    Object.assign(walker,{x:0,z:3.64,bob:0,run:0,side:0,yaw:0,pitch:-.064,speed:0,auto:false})
    bobTimer=0
    show('toast',false);show('callPin',false);show('crewBeacon',false)
    closeMenu()
    renderer.shadowMap.needsUpdate=true
    tone(625,.16);tone(880,.2,.04,'triangle',.12)
}
function exitMart(){
    const m=insideMart
    if(!m||mode!=='mart')return
    clearControls()
    Object.assign(walker,m.returnTo,{run:0,speed:0,side:0})
    mode='street';viewId=m.viewId;driving=m.inCar;driveView=m.driveView
    if(!driving)walker.yaw=m.s.yaw+pi
    destination=m.destination===m.s?null:m.destination
    insideMart=null;mapDue=-1;bobTimer=walker.bob;renderer.shadowMap.needsUpdate=true
    closeMenu()
    if(driving&&carHP()<100&&account.repairKits)notify('R · Применить ремкомплект')
}
function martInfo(){
    const m=insideMart,door=hypot(walker.x,walker.z-4.9),checkout=hypot(walker.x-.25,walker.z+2.28)
    const atTill=checkout<2.38,atDoor=door<1.09||door<1.66&&cos(walker.yaw)<-.3
    m.action=atTill?'till':atDoor?'exit':''
    action=atTill?'Купить на кассе':atDoor?'Выйти из магазина':''
    text('where',m.s.name+'   /   '+holdings[m.s.index].at)
    text('next',atDoor?'Выход':atTill?'Касса · Аптечки и ремкомплекты':'Пройди к кассе · '+max(1,round(checkout))+' м')
    text('part','Ремкомплекты '+account.repairKits+' / '+kitLimit+'   ·   Аптечки '+account.medKits+' / '+aidLimit)
    text('time',timeText(360+minute))
    show('pointer',false);show('pin',false)
}

paths.bag='<path d="M8 5a4 4 0 0 1 8 0M5 20V9a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM9 8h6M5 14H2v6h3m14-6h3v6h-3M8 20v-6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6M13 13v2"/>'
const aidLimit=5,aidCost=350,aidGain=35
account.medKits=clip(Number.isInteger(account.medKits)?account.medKits:0,0,aidLimit)
account.driverHP=clip(Number.isFinite(account.driverHP)?round(account.driverHP):100,1,100)
function packHud(){
    const node=$('inventoryBtn'),hp=account.driverHP
    if(node.dataset.hp!==String(hp)){
        node.dataset.hp=hp
        node.innerHTML=icon('bag')+'<span><b>♥</b> '+hp+'%</span><kbd>I</kbd>'
        node.classList.toggle('low',hp<35)
        node.title='Инвентарь (I) · Здоровье '+hp+'%'
    }
}
function drawSupply(aid){
    const c=aid?'#effaf4':'#ff964a',dark=aid?'#4b9488':'#bb441d'
    return '<svg class="caseArt" viewBox="0 0 104 86" fill="none" aria-hidden="true">'+
    '<ellipse cx="52" cy="73" rx="45" ry="7" fill="#06171d" opacity=".66"/><rect x="37" y="12" width="30" height="22" rx="5" stroke="'+dark+'" stroke-width="6"/>'+
    '<rect x="7" y="26" width="90" height="47" rx="9" fill="'+dark+'"/><rect x="7" y="22" width="90" height="44" rx="8" fill="'+c+'"/>'+
    (aid?'<path d="M7 39h90v10H7z" fill="#96d4ba"/><rect x="35" y="27" width="34" height="34" rx="8" fill="#14866d"/><path d="M52 33v22M41 44h22" stroke="white" stroke-width="7"/>':
    '<path d="M7 39h90v5H7zM17 22h7v50h-7zM80 22h7v50h-7z" fill="#243947"/><path d="M15 35h11v13H15zM78 35h11v13H78z" fill="#cad9dc"/><rect x="35" y="28" width="34" height="33" rx="6" fill="#132f3f"/><path fill="#fff1d2" d="M57 33a8 8 0 0 0-9 10l-8 8 5 5 8-8a8 8 0 0 0 9-10l-5 5-5-5z"/>')+
    '<path d="M13 24h78" stroke="white" stroke-width="2" opacity=".52"/></svg>'
}
function supplyCar(){return insideMart?insideMart.id:driving?auto.id:account.motor}
function supplyReady(){
    if(driving)return abs(auto.speed)<.65
    return !!insideMart||!!(mode==='street'&&parkedCar&&dist(walker,parkedCar)<5&&auto.id===account.motor)
}
function itemCard(aid,atStore){
    const id=supplyCar(),vehicle=models[id]
    const hp=aid?account.driverHP:carHP(id)
    const title=aid?'Аптечка':'Ремкомплект',count=aid?account.medKits:account.repairKits
    const cap=aid?aidLimit:kitLimit,cost=aid?aidCost:kitCost
    const use=aid?'fitMed':'fitKit',buy=aid?'buyMed':'buyKit'
    let hint=aid?'Здоровье  +'+aidGain+' HP':'Прочность до 100%'
    const ready=hp<100&&count&&(aid||supplyReady())
    const useText=!aid&&!vehicle?'Служебное авто':hp>=100?'Полный запас':!count?'Нет в запасе':!ready?(driving?'Остановись':'Подойди к авто'):'Применить'
    const purchase=atStore?(count===cap?'<button disabled>Нет места</button>':account.cash>=cost?btn(buy,'Купить · '+rub(cost),'yellow'):'<button disabled>Не хватает '+rub(cost-account.cash)+'</button>'):''
    const slots=Array.from({length:cap},(_,n)=>'<i'+(n<count?' class="filled"':'')+'></i>').join('')
    const apply=ready?btn(use,'Применить','fitKit'):atStore?'':'<button disabled>'+useText+'</button>'
    return '<section class="supplyCard '+(aid?'aid':'tool')+'"><div class="supplyArt">'+drawSupply(aid)+'</div><div class="supplyName"><div class="row"><strong>'+title+'</strong><b>'+count+' / '+cap+'</b></div><div class="packSlots">'+slots+'</div><span>'+hint+'</span></div><div class="supplyButtons">'+apply+purchase+'</div></section>'
}
function packScreen(atStore,note=''){
    if(atStore&&(!insideMart||mode!=='mart'))return
    const id=supplyCar(),hp=carHP(id),m=models[id],drive=driving&&m&&!task?.plot
    const label=atStore?insideMart.s.name:'Мои вещи',heading=atStore?'Касса':'Инвентарь'
    const caption=note||(atStore?'Покупки сразу попадают в инвентарь.':'Пополнить запасы можно в любом магазине 24/7.')
    const footer=atStore?btn('resume','В зал')+btn('outMart','На выход'):btn('resume','Закрыть')+(drive?btn('route247',auto.detour?'К заданию':'Маршрут в 24/7','fitKit'):'')
    openMenu(atStore?'checkout':'pack','<header class="supplyHeading"><div><small>'+label+'</small><h2>'+heading+'</h2></div><b>'+rub(account.cash)+'</b></header>'+
        '<div class="vitals"><span><em>♥</em> Здоровье <b>'+account.driverHP+'%</b></span>'+(m?'<span>'+icon('car')+m.title+' <b>'+hp+'%</b></span>':'')+'</div>'+
        itemCard(false,atStore)+itemCard(true,atStore)+'<p class="supplyMessage" role="status">'+caption+'</p><div class="pair">'+footer+'</div>')
}
function inventoryToggle(){
    if(overlay==='pack')return closeMenu()
    if(overlay&&overlay!=='phone'||!['home','street','mart'].includes(mode))return
    packScreen(false)
}
function tillScreen(note=''){packScreen(true,note)}
function martCommand(code){
    if(code==='inventory'){inventoryToggle();return true}
    if(code==='route247'){if(overlay==='pack')closeMenu();serviceRoute();return true}
    if(code==='useKit'){repairShortcut();return true}
    const atStore=overlay==='checkout'&&mode==='mart'&&!!insideMart
    if(code==='outMart'&&mode==='mart'){exitMart();return true}
    if(!atStore&&overlay!=='pack')return false
    if(code==='resume'){closeMenu();return true}
    let note
    if(atStore&&(code==='buyKit'||code==='buyMed')){
        const aid=code==='buyMed',key=aid?'medKits':'repairKits',price=aid?aidCost:kitCost
        if(account[key]>=(aid?aidLimit:kitLimit)||account.cash<price)return true
        account.cash-=price;account[key]++;tone(744)
        note=(aid?'Аптечка':'Ремкомплект')+' в инвентаре · −'+rub(price)
    }else if(code==='fitKit'&&supplyReady()&&installKit(supplyCar())){
        note='Машина отремонтирована · Прочность 100%'
    }else if(code==='fitMed'&&account.driverHP<100&&account.medKits>0){
        const gain=min(aidGain,100-account.driverHP)
        account.medKits--;account.driverHP+=gain;tone(580,.11);tone(774,.14,.05,'triangle',.11)
        note='Здоровье +'+gain+' HP'
    }
    if(note){save();packScreen(atStore,note)}
    return true
}

// The same two storefronts on the city map have separate interiors, signage and staff.
const marketRooms=new Map()
function marketInterior(i){
    if(marketRooms.has(i))return marketRooms.get(i)
    const s=scene(true),g=group(s),v=holdings[i],walls=s.userData.walls=[]
    s.userData.half=[4.85,5.1]
    const ink=shopInks[i],bright=shopGold[i],brand=parseInt(ink.slice(1),16)
    const cream=0xf5ebd9,trim=0x20323a,timber=0xbc8253,lamp=shine(0xfff6dc)
    const sun=s.userData.sun
    sun.position.set(-2.2,3.8,4.2);sun.intensity=1.49
    s.children.find(x=>x.isHemisphereLight).intensity=2.12
    s.add(new T.PointLight(0xffedcd,1.14,6,1.8))
    s.children.at(-1).position.set(.25,2.88,-1.69)
    function obstacle(x,z,w,d){
        walls.push([x,z,w*.5,d*.5])
        shadow(g,x,z,w+1.55,d+1.21,.018)
    }
    function post(parent,c,x,y,z,w,h,d){
        return shape(parent,cube,c,x,y,z,w,h,d)
    }
    const floorTexture=canvasMat(1024,1024,(ctx,w,h)=>{
        let state=174
        const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
        ctx.fillStyle='#9f978b';ctx.fillRect(0,0,w,h)
        for(let y=0;y<16;y++)for(let x=0;x<16;x++){
            ctx.fillStyle='hsl(35 19% '+(74+random()*5)+'%)';ctx.fillRect(x*64,y*64,63,63)
        }
        for(let k=0;k<44000;k++){
            ctx.fillStyle=random()>.36?'#36211119':'#ffffff53';ctx.fillRect(random()*w,random()*h,.5+random()*2,random()*2)
        }
    },false)
    face(g,floorTexture,0,0,0,10.22,10.22,0,-pi/2)
    for(const k of [-1,1]){
        post(g,cream,4.9*k,1.77,0,.2,3.54,10.33)
        post(g,brand,4.77*k,2.74,0,.08,.51,10.2)
        post(g,trim,4.73*k,.131,0,.12,.26,10.2)
    }
    post(g,cream,0,1.77,-5.15,10,3.54,.18)
    face(g,mat(0xc9cdca),0,3.59,0,10,10.46,0,pi/2)
    for(let j=-4;j<=4;j++){
        post(g,0xa2a8a6,j,3.55,0,.015,.02,10.2)
        post(g,0xa2a8a6,0,3.55,j,9.75,.02,.015)
    }
    for(let x of [-3.1,-.97,.97,3.1])for(let z of [-3,0,3]){
        box(g,trim,x,3.465,z,.19,.09,2.54)
        box(g,lamp,x,3.412,z,.158,.037,2.51)
    }
    // Backlit identity wall and oak battens.
    post(g,0x513727,0,1.67,-4.99,4.62,3.35,.17)
    for(let j=-19;j<=19;j++)post(g,j%3?timber:0xc38d61,j*.119,1.678,-4.866,.084,3.355,.135)
    const sign=canvasMat(1024,256,(c,w,h)=>{
        c.fillStyle=ink;c.fillRect(0,0,w,h)
        c.fillStyle=bright;c.beginPath();c.arc(144,128,100,0,tau);c.fill()
        c.textAlign='center';c.textBaseline='middle'
        c.font='900 72px Arial';c.fillStyle=ink;c.fillText('24/7',144,135)
        c.font='900 137px Arial';c.fillStyle='#fff9eb';c.fillText(v.name.toUpperCase(),614,111,600)
        c.font='700 27px Arial';c.fillStyle=bright;c.fillText('П Р О Д У К Т Ы     •     А В Т О Т О В А Р Ы',614,208)
    })
    box(g,trim,0,2.544,-4.69,4.1,1.06,.153)
    face(g,sign,0,2.544,-4.605,4,1)
    box(g,lamp,0,1.978,-4.74,4.15,.048,.118)
    // Colour-block product labels, bottle caps, price strips and edge lighting.
    const cols=[0xf1b52e,0x308579,0xc8482d,0xffdb94,0x4f8ac3,0xf5edcd,0x973b59,0x73a744]
    function shelf(x,z,rot,w,rows,seed,cold=false){
        const t=group(g,x,0,z,rot),h=.21+rows*.388
        post(t,cold?trim:0x594638,0,h*.5,-.226,w,h,.064)
        post(t,trim,0,.098,0,w,.196,.53)
        for(const k of [-1,1])post(t,trim,k*(w*.5-.035),h*.5,0,.059,h,.508)
        for(let j=0;j<rows;j++){
            const y=.198+j*.388
            post(t,0xccc6b8,0,y,0,w,.045,.541)
            post(t,trim,0,y,.27,w,.067,.018)
            const n=floor((w-.12)/.161)
            for(let k=0;k<n;k++){
                const u=(k-(n-1)*.5)*.161,r=seed+j*3+floor(k/3)
                const colour=cols[r%8],label=cols[(r+5)%8],ht=.216+.024*(r%4)
                if(k%3===0)post(t,k%2?0xffd457:cream,u,y,.283,.129,.041,.009)
                if((k+4*j+seed)%29===0)continue
                if(cold||r%3===0){
                    tube(t,colour,u,y+.132,.085,.062,.214,.066,8)
                    tube(t,label,u,y+.146,.085,.066,.071,.067,8)
                    tube(t,colour,u,y+.254,.085,.034,.036,.063,8)
                    tube(t,cream,u,y+.289,.085,.032,.04,.031,8)
                }else{
                    post(t,colour,u,y+.024+ht*.5,.078,.147,ht,.216)
                    post(t,label,u,y+.094,.189,.137,.04,.009)
                    post(t,cream,u,y+.137,.19,.08,.013,.008)
                }
            }
        }
        post(t,trim,0,h,.02,w,.055,.56)
        if(cold)for(const k of [-1,1])post(t,shine(0xd8f7ff),k*(w*.5-.071),h*.5,.263,.027,h,.028)
        if(cold)face(t,warmGlass,0,h*.5,.293,w-.104,h-.18)
        return t
    }
    for(let side of [-1,1]){
        const x=side*3.514
        obstacle(x,-4.63,2.29,.94)
        for(let k of [-1,1])shelf(x+.57*k,-4.54,0,1.15,5,side+4,true)
        label(g,side<0?'СОКИ  /  ВОДА':'МОЛОКО',x,2.405,-4.255,2.29,.41,ink,bright)
        for(let k=0;k<3;k++){
            shelf(side*4.415,-2.7+k*2.514,-side*pi/2,2.492,5,k*3+(side+1)*2)
            label(g,(side>0?['БАКАЛЕЯ','ХЛЕБ','СНЕКИ']:['ДЛЯ АВТО','ДЛЯ ДОМА','ЧАЙ И КОФЕ'])[k],side*4.71,2.72,-2.7+k*2.514,2.11,.34,ink,bright,-side*pi/2)
        }
        obstacle(side*4.408,-.18,.71,7.61)
        const u=side*2.12
        for(let l of [-1,1])shelf(u+.226*l,.852,l*pi/2,2.77,3,side+3+(l+1)*3)
        obstacle(u,.852,1.05,2.86)
        post(g,timber,u,1.385,.85,1.066,.062,2.842)
        post(g,timber,u,.721,2.257,1.047,1.36,.091)
        for(let a=0;a<3;a++)for(let b=0;b<4;b++){
            const x=u+(b-1.5)*.213
            post(g,cols[a+3],x,.279+a*.383,2.409,.187,.277,.203)
            post(g,cream,x,.291+a*.383,2.515,.126,.069,.009)
        }
        for(let a=0;a<3;a++)post(g,trim,u,.103+a*.383,2.412,1.03,.076,.326)
        label(g,side>0?'НОВИНКИ':'ВЫГОДНО',u,1.318,2.454,1.032,.217,ink,bright)
        for(let j=0;j<3;j++){
            const p=group(g,u,1.427,-.048+j*.872)
            post(p,0x835338,0,.061,0,.898,.126,.766)
            for(let t of [-1,1])post(p,timber,.425*t,.153,0,.048,.17,.776)
            for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)
                ball(p,[0xfe9b19,0x90ba43,0xcf3a28][(j+side+1)%3],a*.149,.196+.018*sin(a*12+b),b*.132,.079,.081,.072,0)
        }
    }
    // Counter, contactless terminal, scanner, actual portable cases.
    obstacle(0,-3.22,4.89,3.56)
    box(g,trim,0,.47,-2.052,4.71,.95,1.1)
    box(g,brand,0,.518,-1.486,4.56,.77,.056)
    box(g,0xc78d60,0,1.015,-2.063,4.807,.122,1.216)
    box(g,lamp,0,.937,-1.445,4.604,.035,.038)
    label(g,'КАССА',0,.524,-1.451,1.51,.403,ink,'#fff6df')
    box(g,trim,-.662,1.095,-1.886,.52,.039,.452)
    tube(g,trim,-.662,1.286,-1.919,.045,.41)
    box(g,trim,-.662,1.445,-1.919,.735,.462,.066,0,-.116)
    label(g,'24/7    •    ОТКРЫТО',-.662,1.446,-1.85,.644,.183,'#163238',bright)
    box(g,trim,-.137,1.128,-1.628,.17,.063,.232,0,.21)
    box(g,shine(0x7adfbd),-.137,1.159,-1.616,.124,.019,.115,0,.21)
    for(let j=0;j<3;j++){
        const a=group(g,-1.63,1.079+j*.232,-1.94)
        box(a,0xf5f2e7,0,.112,0,.734,.212,.405)
        box(a,0x269077,0,.107,.005,.746,.062,.409)
        box(a,0xe5f2ec,0,.115,.218,.173,.169,.02)
        post(a,0x11705d,0,.117,.239,.116,.039,.017)
        post(a,0x11705d,0,.117,.239,.039,.116,.017)
        for(const k of [-1,1])box(a,trim,k*.242,.127,.218,.062,.076,.027)
    }
    label(g,'АПТЕЧКА',-1.602,1.055,-1.396,1.186,.202,'#ffe26a','#142931')
    label(g,rub(aidCost),-1.602,.785,-1.424,.756,.261,'#ffe26a','#142931')
    for(let n=0;n<3;n++){
        const a=group(g,1.223,1.083+n*.31,-1.949+n*.006)
        box(a,0xd95619,0,.15,0,.896,.279,.485)
        for(const k of [-1,1]){
            box(a,trim,k*.371,.15,0,.062,.296,.495)
            box(a,0xd9d7bb,k*.256,.216,.247,.086,.096,.022)
        }
        box(a,trim,0,.143,.264,.337,.06,.062)
        label(a,'+',0,.145,.299,.12,.117,'#f05922','white')
    }
    label(g,'РЕМКОМПЛЕКТ',1.22,1.055,-1.396,1.285,.202,'#ffe26a','#142931')
    label(g,rub(kitCost),1.22,.785,-1.424,.756,.261,'#ffe26a','#142931')
    for(let k of [-1,1])post(g,trim,k*.696,3.223,-1.321,.022,.651,.026)
    box(g,trim,0,2.846,-1.327,1.96,.471,.117)
    label(g,'↓   КАССА   01',0,2.841,-1.26,1.873,.419,ink,bright)
    // Glazed street doors, illuminated exit strip and entrance mat.
    post(g,trim,0,1.8,5.12,9.8,3.6,.176)
    const street=canvasMat(1024,512,(c,w,h)=>{
        const grad=c.createLinearGradient(0,0,0,h)
        grad.addColorStop(0,'#6d9fc6');grad.addColorStop(.51,'#fddca3');grad.addColorStop(.52,'#635e64');grad.addColorStop(1,'#b3a19b')
        c.fillStyle=grad;c.fillRect(0,0,w,h)
        for(let j=0;j<13;j++){
            const x=j*76,y=22+(j%4)*19
            c.fillStyle=j%2?'#7b7172':'#737f88';c.fillRect(x,y,74,269-y)
            for(let k=0;k<4;k++)for(let l=0;l<7;l++){
                c.fillStyle=(k*7+l+j)%5?'#464f5c':'#f8bc6d'
                c.fillRect(x+5+k*17,y+l*21+8,9,13)
            }
        }
        c.fillStyle='#f9eed1';for(let j=0;j<13;j++)c.fillRect(j*97,302,63,4)
        c.fillStyle='#abcddd63';c.fillRect(0,0,w,h)
    })
    face(g,street,0,1.376,5.019,9.41,2.711,pi)
    for(let n of [-3,-1.27,0,1.27,3])post(g,trim,n,1.404,4.973,.081,2.81,.083)
    for(let k of [-1,1]){
        post(g,trim,.134*k,1.149,4.879,.052,.728,.065)
        label(g,'24 / 7',2.2*k,1.461,4.902,1.622,.313,ink,bright,pi)
    }
    label(g,'ВЫХОД',0,2.864,4.948,1.53,.278,'#008468','#ffffff',pi)
    post(g,trim,0,.013,4.21,2.83,.022,1.324)
    for(let j=0;j<16;j++)post(g,0x43505a,0,.026,3.64+j*.074,2.78,.008,.024)
    bake(g)
    const clerk=s.userData.clerk=extra('store247',i===4?5:6)
    s.add(clerk.o)
    clerk.o.position.set(.085,.01,-2.968)
    marketRooms.set(i,s)
    return s
}
function martStaff(s){
    const c=s.userData.clerk,t=elapsed+1.83*c.id
    c.o.rotation.y=clip(atan2(walker.x-c.o.position.x,walker.z-c.o.position.z),-.82,.82)
    perform(c,t,dist(walker,c.o.position)<3.54?'explain':'idle',false,.087*sin(t),0,0,.24)
}

paths.taxi='<path d="M3 16v-6l3-5h12l3 5v6zm0-6h18M10 5V2h4v3M5 16v3h3v-3m8 0v3h3v-3M5 13h3m8 0h3"/>'
spots.push({id:'taxi',x:96,z:-72,yaw:0,icon:'taxi',name:'Таксист',place:'Таксопарк «Маяк»',color:'#ffdc53',act:'Заказы такси',info:'Выбери пассажира. Остановись у тротуара для посадки и высадки. За бережную и быструю поездку будут чаевые.',pay:'7 ₽/м · до 7 000 ₽ + надбавки'})
account.taxi??={trips:0,income:0,stars:0}
const cabLog=account.taxi
const taxiRank=()=>cabLog.trips?(cabLog.stars/cabLog.trips).toFixed(2):'—'
const cabStops=[
 [-32,3.8,'Садовая'],[32,-3.8,'Автобаза'],[-96,3.8,'Бюро «Ключи»'],[96,-3.8,'Автосалон'],
 [32,60.2,'Вокзал'],[96,124.2,'Площадь Плаза'],[-96,-67.8,'Кинотеатр'],[-32,-67.8,'Библиотека'],
 [181,-119,'Речная'],[-160,198,'Зимний сад'],[243,131,'Набережная'],[-229,-64,'Западный парк'],
 [-32,67.8,'Почта'],[32,124.2,'Пекарный переулок'],[-96,124.2,'Пристань'],[96,-67.8,'Таксопарк'],
 [162,198,'Гостиница'],[-129,-211,'Северная площадь'],[237,-195,'Восточный парк'],[-209,128,'Бульвар'],[72,368.8,'Озеро'],[-65,361.2,'Сосновая роща'],[57,481.8,'Гостевой дом'],[-108,-307,'Северная застава'],[45,-309,'Деловой центр'],[-272,-188,'Горный парк'],[195,227,'Южный мост'],[-164,-126,'Депо автобусов'],[122,6,'Порт'],
 [-324,95,'Западный проспект'],[-459,156,'Старая пристань'],[-567,5,'Верфи'],[-497,-151,'Литейная'],
 [-343,-324,'Берёзовая'],[-336,-465,'Проспект Науки'],[-496,-613,'Обсерватория'],[-195,-557,'Еловая'],
 [-30,-495,'Северное кольцо'],[77,-615,'Сосновый бор'],[226,-545,'Яхт-клуб'],[176,-387,'Речной спуск']
]
const cabNames=['Лена','Миша','Нина','Олег','Алиса','Женя','Глеб','Анна','Саша','Лев','Вика','Лиза']
let dispatchOrders=[],cabPage=0,cabLamp
function cabDistance(a,b){
    const road=routeTo(a,b)
    return round(road.slice(1).reduce((sum,v,i)=>sum+dist(v,road[i]),0))
}
function dispatchMenu(){
    if(!checkJob('taxi'))return
    if(task&&task.id!==3){sideMenu();return}
    const record='<div class="dispatchHead"><h2>Такси «Маяк»</h2><b>★ '+taxiRank()+'</b></div>'
    if(task){
        openMenu('dispatch',record+'<h2>'+task.name+' · '+rub(task.fee)+'</h2>'+
            row(task.stage?'Везём пассажира':'Подача машины',driveTarget().name)+
            (task.stage?'':row('Высадка',task.steps[1][2]))+row('До премии',max(0,ceil(task.limit-task.seconds))+' с')+
            '<p>Остановись в жёлтом круге и нажми кнопку действия или E. Таймер премии идёт с момента посадки.</p>'+
            btn('resume','Продолжить поездку','yellow')+btn('cancelTask','Отменить без оплаты'))
        return
    }
    dispatchOrders=newOrders()
    const rows=dispatchOrders.map((v,i)=>btn('cabRun'+i,'<span class="personIcon">'+v.name[0]+'</span><span class="cabTrip"><strong>'+v.steps[0][2]+' → '+v.steps[1][2]+'</strong><span>'+v.name+' · подача '+v.toStart+' м · путь '+v.len+' м</span></span><b>'+rub(v.fee)+'</b>','fare')).join('')
    openMenu('dispatch',record+'<div class="row"><span>'+models[account.motor].title+(account.motor===2?' · +40%':'')+'　/　Поездки · '+cabLog.trips+'</span><b class="earned">'+rub(cabLog.income)+'</b></div>'+
        '<div class="orderList">'+rows+'</div><p>Маршрут стоит 7 ₽ за метр, до 7 000 ₽. Сверх этого за поездку без ударов +15%, за высадку в срок +10%.</p>'+
        '<div class="pair">'+btn('leisure','Назад')+btn('cabPage','Другие заказы','yellow')+'</div>')
}
function setRoofLight(on){
    if(cabLamp)cabLamp.removeFromParent()
    if(!on)return
    if(!cabLamp){
        const g=cabLamp=new T.Group()
        g.add(new T.Mesh(propGeometry('cabLight'),paint))
        for(let side of [-1,1]){
            label(g,'ТАКСИ',0,.142,side*.164,.531,.164,'#ffb61a','#231a11',side<0?pi:0)
            for(let k of [-1,1])for(let u=0;u<3;u++)for(let j of [0,1])box(g,shine((u+j)%2?0x241d19:0xffcb37),k*(.297+u*.061),.101+.069*j,side*.164,.061,.069,.009)
        }
        bake(g);g.traverse(m=>m.castShadow=false)
    }
    const a=auto.body.shell.children[0].geometry.attributes.position
    let h=0
    for(let i=0;i<a.count;i++)if(abs(a.getX(i))<.55&&abs(a.getZ(i))<.49)h=max(h,a.getY(i))
    cabLamp.position.set(0,h-.015,.04);auto.body.shell.add(cabLamp)
}
function dispatchCommand(code){
    if(!['home','street'].includes(mode))return false
    if(code==='taxi')dispatchMenu()
    else if(code==='cabPage'&&overlay==='dispatch'&&!task){cabPage++;dispatchMenu()}
    else if(/^cabRun[012]$/.test(code)&&overlay==='dispatch'&&!task&&checkJob('taxi')){
        const v=dispatchOrders[Number(code.slice(-1))]
        recordChoice(v)
        if(!driving)seat(true)
        task={...v,id:3,stage:0,seconds:0,damage:0}
        setRoofLight(true);destination=null;markTask();closeMenu()
        notify(v.name+' ждёт · '+driveTarget().name)
    }else return false
    return true
}
function cabStep(){
    if(!task.stage){
        task.stage=1;task.seconds=0;markTask();tone(645)
        notify(task.name+' в машине  ·  '+driveTarget().name)
        return
    }
    const {name,damage,base,upgrade,fee,len,seconds,limit}=task
    const stars=max(1,5-min(3,damage)-Number(seconds>limit))
    const smooth=damage?0:round(base*.15),fast=seconds<=limit?round(base*.10):0
    const total=fee+smooth+fast
    const gained=earnXP('taxi')
    cabLog.stars+=stars;cabLog.income+=total;cabLog.trips++;account.cash+=total
    task=null;markTask();setRoofLight(false);save();tone(864)
    openMenu('fareEnd','<small>Такси «Маяк»　/　Поездка '+cabLog.trips+(gained?' · +'+gained+' опыта':'')+'</small><h2>'+name+'　<span class="goldStars">'+'★'.repeat(stars)+'☆'.repeat(5-stars)+'</span></h2>'+
        '<p>'+(damage?'«В следующий раз, пожалуйста, поаккуратнее».':fast?'«Вот это сервис! Как раз успели».':'«Спасибо, что довезли. Немного опоздали».')+'</p>'+
        '<div class="tour">'+row('Маршрут · '+len+' м',rub(base))+(upgrade?row('Микроавтобус +40%',rub(upgrade)):'')+row('Без столкновений',rub(smooth))+row('Вовремя',rub(fast))+row('Итого','+'+rub(total),'earned')+'</div>'+
        row('На счету',rub(account.cash))+btn('taxi','Следующий заказ','yellow')+btn('resume','Закончить смену'))
}

// Storefronts share Blender geometry. Interiors and the sign painter are independent per address.
const streetMeshes={},displayGlass=[],signLamps=[]
function districtPiece(g,id,x=0,y=0,z=0){
    const o=new T.Mesh(streetMeshes[id]??=propGeometry(id),paint)
    g.add(o);o.position.set(x,y,z);return o
}
function shopPanel(i,w){
    const taxi=i===6,v=holdings[i],color=taxi?'#ffbf2e':shopInks[i],ink=taxi?'#132932':'#fff6d8',accent=taxi?'#172932':shopGold[i]
    return canvasMat(1536,round(1536*.82/w),(c,W,H)=>{
        const grad=c.createLinearGradient(0,0,0,H);grad.addColorStop(0,color);grad.addColorStop(1,color+'b5')
        c.fillStyle='#192e35';c.fillRect(0,0,W,H);c.fillStyle=grad;c.fillRect(0,0,W,H)
        c.fillStyle=accent;c.fillRect(0,3,W,4);c.fillRect(0,H-8,W,5)
        c.textBaseline='middle';c.textAlign='center'
        if(taxi){
            for(let x=0;x<3;x++)for(let y=0;y<2;y++)if((x+y)%2===0)c.fillRect(.3*H+x*H*.34,H*(.16+.34*y),H*.34,H*.34)
        }else{
            c.fillStyle=accent;c.beginPath();c.arc(.79*H,H*.5,.37*H,0,tau);c.fill()
            c.fillStyle=color;c.font='900 '+H*(v.kind===2?.29:.56)+'px Arial'
            c.fillText(v.kind===2?'24/7':v.name[0],.79*H,.532*H,H*.65)
        }
        c.fillStyle=ink;c.shadowBlur=taxi?0:10;c.shadowColor=accent+'8d'
        c.font='900 '+H*.553+'px DejaVu Sans,Arial'
        c.fillText(taxi?'ТАКСИ':shopSigns[i],W*.425,H*.535,W*.443)
        c.font='700 '+H*.413+'px DejaVu Sans,Arial'
        c.fillStyle=accent;c.fillText(taxi?'МАЯК':v.name.toUpperCase(),W*.834,H*.526,W*.274)
        c.fillRect(W*.682,H*.254,4,H*.496)
    })
}
function windowGoods(k){
    if(displayGlass[k])return displayGlass[k]
    return displayGlass[k]=canvasMat(768,512,(c,W,H)=>{
        const colors=['#cd442e','#d7bb5c','#b2cf68','#fc9446','#117f98','#936468','#efe1bc']
        const bg=c.createLinearGradient(0,0,0,H)
        bg.addColorStop(0,'#908071');bg.addColorStop(.45,'#4e392d');bg.addColorStop(1,'#291d21')
        c.fillStyle=bg;c.fillRect(0,0,W,H)
        for(let l=0;l<4;l++){
            let y=H-l*117-31
            for(let m=0;m<24;m++){
                const index=floor(m/3)+l*3+k
                const w=29,x=2+m*32,h=53+24*sin(index*18),color=pick(colors,index)
                if(index%2){
                    c.fillStyle=color;c.fillRect(x+6,y-h-15,16,19);c.fillStyle='#fff7e2';c.fillRect(x+5,y-h-19,18,8)
                }
                c.fillStyle=color;c.fillRect(x,y-h,w,h)
                c.fillStyle='#ffffff61';c.fillRect(x,y-h,3,h);c.fillRect(x,y-h,w,4)
                c.fillStyle='#240f234d';c.fillRect(x+w-4,y-h,4,h)
                c.fillStyle='#ffe4a8';c.fillRect(x+3,y-h*.7,w-7,16)
                c.fillStyle='#58432e';c.fillRect(x+7,y-h*.7+6,15,3)
            }
            c.fillStyle='#c48c59';c.fillRect(0,y,W,14)
            c.fillStyle='#ffe7a7';c.fillRect(0,y,W,4)
            for(let p=0;p<8;p++){
                c.fillStyle='#f3c94f';c.fillRect(16+p*96,y+3,36,13)
                c.fillStyle='#603329';c.fillRect(19+p*96,y+6,17,5)
            }
        }
        const shine=c.createLinearGradient(0,H,W,0)
        for(let [p,v] of [[0,'#12162c8a'],[.41,'#ffeac12b'],[.42,'#e1faff4a'],[.51,'#e1faff4a'],[.52,'#ffeac12b'],[.8,'#31556d55'],[1,'#1c374a8c']])shine.addColorStop(p,v)
        c.fillStyle=shine;c.fillRect(0,0,W,H)
    })
}
function counterCard(kind){
    return canvasMat(384,512,(c,W,H)=>{
        c.fillStyle='#192f30';c.fillRect(0,0,W,H)
        c.strokeStyle='#f1c270';c.lineWidth=7;c.strokeRect(10,10,W-20,H-20)
        const list=[['СЕГОДНЯ','Пресса','Журналы','Карты','Открытки'],['КОФЕ','Эспрессо','Латте','Какао','Чай'],['МЕНЮ','Классика','Сырная','В пите','Морс'],['МАРКЕТ','Фрукты','Выпечка','Молоко','Соки'],['ТАКСИ','Эконом','Комфорт','Минивэн','Экспресс'],[],[],[],
        ['ХЛЕБ','Булочки','Круассан','Чиабатта','Багет'],['ЦВЕТЫ','Розы','Пионы','Ирисы','Астры'],
        ['КНИГИ','Романы','Детские','Комиксы','Словари'],['СПОРТ','Мячи','Форма','Коньки','Кроссовки'],
        ['ФОТО','Портрет','Печать','Рамки','Альбомы'],['ТЕХНИКА','Планшеты','Ноутбуки','Экраны','Наушники']][kind]
        c.fillStyle='#ffcb59';c.font='900 57px Arial';c.fillText(list[0],36,93,305)
        for(let j=1;j<=4;j++){
            c.fillStyle='#fff3cf';c.font='bold 37px Arial';c.fillText(list[j],32,104+j*84,301)
            c.fillStyle='#6b745c';c.fillRect(32,112+j*84,307,3)
        }
    })
}
let spill,warmGlass
function installCommerce(s){
    spill=canvasMat(128,128,c=>{
        const a=c.createRadialGradient(64,64,0,64,64,64)
        a.addColorStop(0,'#ffb03f60');a.addColorStop(.48,'#ffb44c29');a.addColorStop(1,'#ffd77d00')
        c.fillStyle=a;c.fillRect(0,0,128,128)
    },true,true);spill.blending=T.AdditiveBlending
    warmGlass=canvasMat(128,128,c=>{
        const a=c.createLinearGradient(10,0,91,128)
        for(let [p,r] of [[0,.23],[.35,.04],[.351,.16],[.456,.16],[.46,.04],[.95,.16]])a.addColorStop(p,'rgba(153,196,219,'+r+')')
        c.fillStyle=a;c.fillRect(0,0,128,128)
    },true,true)
    for(const [i,v] of holdings.map((v,i)=>i===6?{kind:0,name:'Маяк',x:163,bz:-304}:v).entries()){
        if(i===7)continue
        const {x,bz}=v,kind=i>=8?0:v.kind,shop=kind===2,food=kind===1,cab=i===6
        const w=[5.2,6.8,9.6][kind],half=w*.5,accent=cab?0xffbe1d:parseInt(shopGold[i].slice(1),16)
        const g=group(s,x,.111,bz+22)
        g.userData.store=g.userData.commerce=true
        districtPiece(g,['newsroom','kitchen','grocer'][kind])
        solid(g,0,-1.92,w+.32,4.87)
        face(g,shopPanel(i,w),0,3.376,.482,w+.29,.856)
        box(g,shine(accent),0,2.733,1.193,w+.47,.061,.035)
        box(g,shine(0xffdfaa),0,2.594,.552,w,.038,.16)
        box(g,shine(0xffdda7),0,2.801,-1.782,w-.9,.078,.304)
        for(let u of [-1,0,1]){
            signLamps.push([v3(x+u*w*.36,2.768,bz+23.17),accent,1.75])
            tube(g,0x29302a,u*w*.28,2.353,-.87,.018,.961)
            tube(g,0x32403e,u*w*.28,2.111,-.87,.204,.174,.071,12)
            tube(g,shine(0xffd696),u*w*.28,2.015,-.87,.182,.047)
        }
        for(let k of [-1,1]){
            box(g,shine(accent),k*(half-.187),1.473,.177,.052,2.303,.071)
            box(g,0x342824,k*(half-.212),1.48,-1.792,.14,2.831,3.39)
        }
        if(!shop){
            const n=food?21:15
            for(let l=0;l<n;l++){
                const color=cab?(l%2?0x222522:0xffb211):l%2?0xffe6bc:parseInt(shopInks[i].slice(1),16)
                box(g,color,(l+.5-n/2)*(w+.471)/n,2.558,1.132,(w+.471)/n,.234,.071)
            }
            box(g,shine(0xffdb98),0,.973,.461,w-.31,.036,.063)
            face(g,counterCard(cab?4:food?2:i),-w*.389,1.785,.101,food?.998:.768,1.212)
            face(g,windowGoods(i%3),0,1.493,-3.69,w-.319,2.461)
            if(food){
                districtPiece(g,'rotisserie',.992,1.127,-.067)
                for(let l=0;l<8;l++)for(let k of [-1,1])box(g,shine(0xff5418),.992+k*.235,1.346+.124*l,-.109,.147,.06,.041)
                for(let j=0;j<3;j++)for(let k of [-1,0,1])
                    tube(g,0xe29d4f,2.474+.123*k,1.167+.084*j,.219,.05,.35,.052,8,pi/2)
                for(let k=0;k<4;k++)box(g,0xe1e0cf,2.47,1.14+k*.039,.043,.762,.043,.647)
            }else if(!cab){
                if(i>=8)shopDisplay(g,i)
                else if(i===1)districtPiece(g,'coffeeBar',.862,1.126,-.07)
                else for(let j=0;j<4;j++)for(let b=0;b<3;b++){
                    const u=.737+j*.409
                    box(g,[0xf7de97,0xe84e30,0x41879b][(j+b)%3],u,1.291+.305*b,.162-.154*b,.372,.427,.051,0,-.466)
                    box(g,linen,u,1.39+.305*b,.142-.154*b,.307,.037,.036,0,-.466)
                    box(g,0x5e3d29,u,1.122+.305*b,.243-.154*b,.413,.052,.065)
                }
            }else{
                label(g,'ДИСПЕТЧЕР',1.658,1.963,.046,1.224,.3,'#212e38','#feca48')
                box(g,iron,.649,1.363,-.234,.593,.368,.094)
                tube(g,iron,.649,1.195,-.237,.043,.199)
            }

            face(g,warmGlass,w*.393,1.777,.204,w*.166,1.277)
        }else{
            for(let k of [-1,1]){
                face(g,windowGoods(i%3),k*2.995,1.395,-.267,3.571,2.331)
                face(g,windowGoods(2),k*.599,1.459,.189,1.031,2.29)
                face(g,warmGlass,k*.599,1.459,.201,1.031,2.29)
                label(g,'24 / 7',k*.603,1.84,.215,.888,.334,shopInks[i],'#fff4d1')
                districtPiece(g,'produce',k*3.27,0,.446)
                solid(g,k*3.27,.53,1.92,.563)
                box(g,shine(accent),k*3.011,2.526,-.201,3.438,.033,.076)
                for(let u of [-1,1])label(g,u<0?'ЯБЛОКИ':'АПЕЛЬСИНЫ',k*3.27+.474*u,.442,.778,.821,.166,'#161c21','#ffdb95')
            }
            box(g,0x403c37,0,.027,.69,2.332,.042,.844)
        }
        const menu=group(g,-half-.701,0,.687,.313)
        for(let k of [-1,1])for(let a of [-1,1])box(menu,oak,k*.346,.577,a*.199,.064,1.22,.079,0,-a*.275)
        face(menu,counterCard(cab?4:shop?3:food?2:i),0,.649,.23,.736,.931,0,-.273)
        solid(menu,0,.13,.751,.651)
        shadow(g,0,-.344,w*1.83,6.23,.013)
        face(g,spill,0,.024,.715,w*1.49,6.721,0,-pi/2)
        bake(g)
        const clerk=extra('counter'+i,cab?5:food?7:[6,9,8,4,5][i%5])
        clerk.o.position.set(shop?.77:-.456,.13,shop?-.785:-.467)
        g.add(clerk.o)
        ;(s.userData.staff??=[]).push({g,clerk})
    }
}

// The far silhouettes use the same MakeHuman meshes, proportions and dyes as the close rigs.
function crowdGeometry(id){
    const donor=peoplePack.crowd[id],g=new T.BufferGeometry()
    const pos=Float32Array.from(binary(donor.p,Int16Array),n=>n*.0001)
    const rgba=binary(donor.c,Uint8Array),rgb=new Float32Array(pos.length),cloth=new Uint8Array(pos.length/3)
    const colour=new T.Color()
    for(let i=0;i<cloth.length;i++){
        colour.setRGB(rgba[4*i]/255,rgba[4*i+1]/255,rgba[4*i+2]/255,T.SRGBColorSpace).toArray(rgb,3*i)
        cloth[i]=rgba[4*i+3]
    }
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.setAttribute('cloth',new T.BufferAttribute(cloth,1))
    g.setIndex(new T.BufferAttribute(binary(donor.i,Uint16Array),1))
    g.computeVertexNormals()
    return g
}
function cityWalkers(s){
    const walkers=[],matrix=new T.Matrix4(),local=v3(),rot=new T.Quaternion(),scale=v3(),up=v3(0,1,0)
    const groups=[],dyes=[0x287a87,0xeca633,0xb5352e,0x2d4566,0xe4a891,0x28534a,0x943751,0xa0b0c1]
    for(let road of metro.roads){
        if(road.ring||road.zone||road.length<43)continue
        const n=road.line.length,street=[]
        for(let i=3;i<n-3;i++)street.push(linePosition(road,i,road.id%2?1:-1,2.96))
        if(street.length<6)continue
        for(let k=0;k<3;k++){
            const id=road.id*3+k
            walkers.push({street,id,x:street[0].x,z:street[0].z,type:(id*7+floor(id/6))%peoplePack.crowd.length,scale:.935+.017*(id%8),
                tint:new T.Color(dyes[(id*3+floor(id/6))%8]).lerp(new T.Color(0xffffff),.43),speed:1.17+.083*(id%6)})
        }
    }
    const shadows=new T.InstancedMesh(panel,ao,72);shadows.frustumCulled=false
    s.add(shadows)
    for(let j=0;j<peoplePack.crowd.length;j++){
        const geo=crowdGeometry(j),material=new T.MeshLambertMaterial({vertexColors:true})
        const pace=new T.InstancedBufferAttribute(new Float32Array(144),4)
        geo.setAttribute('pace',pace)
        material.onBeforeCompile=shader=>{
            shader.vertexShader='attribute vec4 pace;attribute float cloth;\n'+shader.vertexShader
            .replace('#include <color_vertex>','#include <color_vertex>\nif(cloth>.5) vColor.rgb*=pace.yzw;')
            .replace('#include <begin_vertex>',`
                #include <begin_vertex>
                float a=pace.x,side=sign(position.x),y=position.y;
                float limb=abs(position.x);
                if(y<.91 && limb<.234){
                    float thigh=.37*sin(a)*side;
                    float knee=-.54*max(0.,-side*cos(a));
                    vec2 foot=transformed.yz-vec2(.50,0.);
                    if(y<.50)transformed.yz=vec2(.50,0.)+mat2(cos(knee),sin(knee),-sin(knee),cos(knee))*foot;
                    vec2 joint=vec2(.938,0.);
                    transformed.yz=joint+mat2(cos(thigh),sin(thigh),-sin(thigh),cos(thigh))*(transformed.yz-joint);
                }else if(limb>.234 && y<1.385){
                    float arm=-.32*sin(a)*side;
                    vec2 joint=vec2(1.398,0.);
                    transformed.yz=joint+mat2(cos(arm),sin(arm),-sin(arm),cos(arm))*(transformed.yz-joint);
                }
                transformed.y+=.016*cos(a*2.)+.006;
            `)
        }
        material.customProgramCacheKey=()=>'walking-city-v17'
        const mesh=new T.InstancedMesh(geo,material,36)
        mesh.frustumCulled=false;mesh.receiveShadow=true;s.add(mesh)
        groups.push({mesh,pace})
    }
    const tilt=new T.Quaternion(),right=v3(1,0,0),sphere=new T.Sphere(v3(),2.03)
    s.userData.pedestrians=footTraffic(s,walkers)
    s.userData.pedestrians.tick(0,{x:0,z:0})
    return (p,view)=>{
        for(let b of groups)b.mesh.count=0
        for(const [role,a] of townActors)if(role.startsWith('street:'))a.shown=a.o.visible=false
        for(const {g,clerk} of s.userData.staff||[]){
            const d=dist(g.position,p)
            clerk.o.visible=d<43
            if(d<43){
                const t=performance.now()*.001+clerk.id
                clerk.o.rotation.y=clip(atan2(p.x-g.position.x,p.z-g.position.z),-.73,.73)
                perform(clerk,t,d<5?'explain':'idle',d<4,.06*cos(t),0,0,.24)
                clerk.o.updateMatrixWorld(true)
            }
        }
        shadows.count=0
        for(const v of walkers){
            const x1=v.x,z1=v.z,travel=(v.travel||0)+(v.gait||0)
            if((x1-p.x)**2+(z1-p.z)**2>64*64||roadBarrier(x1,z1,.18))continue
            const yaw=v.yaw||0
            sphere.center.set(x1,(v.height||0)+1,z1)
            if(!view.intersectsSphere(sphere))continue
            if(!v.fall&&(driving||parkedCar)&&auto.body&&(auto.body.o.position.x-x1)**2+(auto.body.o.position.z-z1)**2<6.9)continue
            if((v.fall||(x1-p.x)**2+(z1-p.z)**2<19**2)&&nearbyWalker(s,v)){
                matrix.makeRotationX(-pi/2).scale(scale.set(v.fall?2.45:1.74,v.fall?2.07:1.26,1)).setPosition(x1,.131,z1)
                if(shadows.count<72)shadows.setMatrixAt(shadows.count++,matrix)
                continue
            }
            const b=groups[v.type]
            if(b.mesh.count>=36)continue
            const index=b.mesh.count++
            local.set(x1,v.height||.105,z1);rot.setFromAxisAngle(up,yaw);if(v.lean)rot.multiply(tilt.setFromAxisAngle(right,v.lean))
            b.mesh.setMatrixAt(index,matrix.compose(local,rot,scale.setScalar(v.scale)))
            b.pace.setXYZW(index,v.fall?.86:abs(travel)*4.67+v.id,v.tint.r,v.tint.g,v.tint.b)
            matrix.makeRotationX(-pi/2).scale(scale.set(1.74,1.26,1)).setPosition(x1,.131,z1)
            if(shadows.count<72)shadows.setMatrixAt(shadows.count++,matrix)
        }
        shadows.visible=shadows.count>0
        if(shadows.visible)shadows.instanceMatrix.needsUpdate=true
        for(const b of groups){
            b.mesh.visible=b.mesh.count>0
            if(b.mesh.visible){b.mesh.instanceMatrix.needsUpdate=true;b.pace.needsUpdate=true}
        }
    }
}
// A skyline beyond the drivable streets, kept separate from near-field street fog.
function cityTowers(s){
    const material=canvasMat(384,1024,(ctx,w,h)=>{
        const gr=ctx.createLinearGradient(0,0,0,h)
        gr.addColorStop(0,'#556477');gr.addColorStop(.41,'#716671');gr.addColorStop(1,'#daaf8c')
        ctx.fillStyle=gr;ctx.fillRect(0,0,w,h)
        for(let i=0;i<12;i++)for(let j=0;j<31;j++){
            ctx.fillStyle=sin(i*18.927+j*43.281)>.804?'#ffcd87':sin((i+7)*12+j*4)>.12?'#445564':'#687582'
            ctx.fillRect(i*32+2,12+j*33,28,21)
            ctx.fillStyle='#ffdeae65';ctx.fillRect(i*32+2,12+j*33,28,2)
        }
        ctx.fillStyle='#443d49';ctx.fillRect(0,0,w,8)
    })
    material.fog=false
    material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 horiz;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhoriz=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 horiz;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 ray=horiz-cameraPosition;
            vec3 dir=normalize(ray);
            float light=max(0.,dot(dir,normalize(vec3(.196,.207,-1.))));
            float haze=smoothstep(94.,724.,length(ray));
            vec3 tint=mix(vec3(.73,.505,.368),vec3(.474,.426,.433),smoothstep(.0,.44,dir.y));
            outgoingLight=mix(outgoingLight,tint,.32+.632*haze);
            outgoingLight+=vec3(.57,.306,.113)*pow(light,60.);
            #include <opaque_fragment>`)
    }
    const g=group(s)
    for(let i=0;i<161;i++){
        const a=tau*i/161,far=110+cos(a*13)*23+82*(i%2),k=cos(a*9+1)
        const h=32+49*(.5+k*.5)+32*(.5+sin(i*3.82)*.5)+(i%9===1?36:0)
        const t=1/max(abs(sin(a)),abs(cos(a))),x=-174+sin(a)*(435*t+far),z=-194+cos(a)*(455*t+far)
        const tower=group(g,x,0,z+(z>0?374*clip((374-abs(x))/71,0,1):0),a+.28*sin(i))
        const size=18+.046*h+3*cos(i*8)
        box(tower,material,0,h*.5,0,size,h,size*.92)
        box(tower,material,0,h+1.65,0,size*.68,3.3,size*.82)
        if(i%3===0)box(tower,material,1,h+5,0,.7,12,.7)
    }
    bake(g)
}

// Южное кольцо. One centreline model feeds the surface, route planner, AI and GPS.
const south=(()=>{
    const points=[],links=[],routes=[],index=new Map()
    const node=(x,z)=>{
        const id=round(x*100)+':'+round(z*100)
        if(!index.has(id)){
            const i=points.length
            index.set(id,i);points.push({x,z,i});links.push([])
        }
        return points[index.get(id)]
    }
    function road(nodes,oneway=false){
        routes.push(nodes)
        for(let i=1;i<nodes.length;i++){
            const a=nodes[i-1],b=nodes[i],cost=dist(a,b)
            links[a.i].push([b.i,cost])
            if(!oneway)links[b.i].push([a.i,cost])
        }
    }
    function street(...coords){
        const curve=new T.CatmullRomCurve3(coords.map(([x,z])=>v3(x,0,z)))
        road(curve.getSpacedPoints(ceil(curve.getLength()/3.6)).map(v=>node(v.x,v.z)))
    }
    street([-192,256],[-192,313])
    street([-192,313],[-184,327],[-157,354],[-134,364],[-110,365])
    street([-192,313],[-204,334],[-231,364],[-233,399],[-212,427],[-156,439],[-110,469])
    street([-110,365],[-110,404],[-95,433],[-102,457],[-110,469])
    street([-110,365],[-23,365])
    street([-110,469],[-57,478],[0,478])
    street([0,256],[0,342])
    const ring=[]
    for(let i=0;i<=64;i++)ring.push(node(-sin(i*pi/32)*23,365-cos(i*pi/32)*23))
    road(ring,true)
    street([0,388],[0,478])
    street([0,478],[84,478],[141,465],[184,466],[227,447],[233,407],[207,376],[155,365],[122,365])
    street([23,365],[122,365])
    street([192,256],[192,294],[180,316],[137,338],[122,365])
    const nearest=p=>metro.snap(p)
    function trace(ctx,segment){
        ctx.beginPath()
        for(const v of segment)ctx.lineTo(v.x,v.z)
        ctx.stroke()
    }
    return {points,routes,nearest,trace}
})()
function routeTo(p,q){
    if(dist(p,q)<7)return [p,q]
    return [p,...metro.itinerary(metro.snap(p),metro.snap(q)),q]
}
const roundPlaza={x:0,z:365}
function southernBlock(x,z,w=0){
    return z>260&&(hypot(x,z-365)<16.35+w||hypot((x-103)*.721,(z-418)*1.417)<44+w||z>507-w)
}
function southernStart(){
    if(!['home','street'].includes(mode)||driving)return
    enterStreet('south',true);seat(true)
    Object.assign(walker,{x:-2.81,z:279,yaw:pi});positionCar(0);driveCamera()
    notify('Южное кольцо · на развязке держись правее')
}
spots.push({id:'south',x:-8,z:322,yaw:pi,icon:'flag',name:'Южное кольцо',place:'Южный парк',color:'#87d7ff',act:'Поездка по кольцу',info:'Из города ведут три выезда на юг. У кольца сверни к озеру или к сосновой роще.',pay:'Свободная поездка'})
function ringTraffic(){
    // Follow the outside lane, with gentle transitions from a spoke onto the ring.
    const circuit=[...south.routes[1],...south.routes[4].slice(1),...south.routes[7].slice(17,33),...south.routes[8].slice(1),...south.routes[5].slice().reverse().slice(1),...south.routes[2].slice().reverse().slice(1,-1)]
    const pts=circuit.filter((p,i)=>!i||dist(p,circuit[i-1])>.35)
    const line=pts.map((v,i)=>{
        const a=pick(pts,i-2),b=pick(pts,i+2)
        const f=2.57/max(.05,dist(a,b))
        return v3(v.x+(a.z-b.z)*f,0,v.z+(b.x-a.x)*f)
    })
    const spline=new T.CatmullRomCurve3(line,true)
    spline.arcLengthDivisions=1200
    return {getLength:()=>spline.getLength(),getPoint:(u,out)=>spline.getPointAt(u,out)}
}
function drawSouth(ctx,big){
    ctx.fillStyle='#324c45';ctx.fillRect(-261,261,522,251)
    ctx.fillStyle='#316b88';ctx.beginPath();ctx.ellipse(103,418,63,32,0,0,tau);ctx.fill()
    ctx.lineJoin=ctx.lineCap='round'
    for(let [col,width] of [['#192f40',12],['#72929c',big?1.52:.8]]){
        ctx.lineWidth=width;ctx.strokeStyle=col
        for(let path of south.routes)south.trace(ctx,path)
    }
}
function southSurface(s){
    const mask=canvasMat(3072,1536,c=>{
        c.scale(6,6);c.translate(256,-256);c.lineJoin='round';c.lineCap='round'
        c.fillStyle='#000';c.fillRect(-256,256,512,256)
        function stroke(w,color){c.strokeStyle=color;c.lineWidth=w;for(let r of south.routes)south.trace(c,r)}
        stroke(15.6,'#660000');stroke(12.6,'#ff00ff');stroke(12.1,'#ff0000')
        c.lineCap='butt';c.setLineDash([3.6,4.1]);stroke(.216,'#ffff00');c.setLineDash([])
        c.fillStyle='#ff0000'
        for(let [x,z,r] of [[-192,313,10],[-110,365,7],[-110,469,7],[0,478,7],[122,365,10],[23,365,7],[-23,365,7],[0,342,7],[0,388,7]]){
            c.beginPath();c.arc(x,z,r,0,tau);c.fill()
        }
        for(let j=0;j<4;j++){
            c.save();c.translate(0,365);c.rotate(j*pi/2)
            c.fillStyle='#ffff00';c.fillRect(-5.6,-31,5.25,.354)
            for(let k=0;k<8;k++)c.fillRect(-5.53+k*1.435,-36,.694,2.77)
            c.restore()
        }
    }).map
    mask.colorSpace=T.NoColorSpace
    const m=new T.MeshLambertMaterial({color:0xffffff})
    m.onBeforeCompile=shader=>{
        surfaceMaps(shader)
        shader.uniforms.painting={value:mask}
        shader.uniforms.stone={value:districtMap('asphalt')}
        shader.vertexShader='varying vec3 venue;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvenue=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='varying vec3 venue;uniform sampler2D painting,stone;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
            vec2 pos=venue.xz;
            vec3 info=texture2D(painting,vec2(pos.x/512.+.5,2.-pos.y/256.)).rgb;
            vec3 grain=texture2D(stone,pos*.134).rgb;
            vec3 wide=texture2D(stone,pos*.042).rgb;
            vec3 fine=texture2D(stone,pos*.65).rgb;
            vec3 soil=mix(vec3(.078,.113,.029),vec3(.274,.316,.078),smoothstep(.21,.76,wide.r));
            vec3 stoneColor=mix(soil,vec3(.244,.199,.116),smoothstep(.03,.32,info.r));
            float road=smoothstep(.51,.89,info.r);
            vec3 albedo=mix(stoneColor,vec3(.075,.085,.107),road);
            albedo=mix(albedo,mix(vec3(.76,.67,.55),vec3(.84,.512,.094),info.b),max(info.b,info.g)*.86);
            float light=max(.31,grain.r*1.53+fine.r*.63+wide.g*.38-.21);
            vec4 grit=texture2D(relief,pos*.83);
            albedo*=mix(.49+grit.a*1.17,.73+grit.g*.54,road);
            outgoingLight*=albedo*light*pavementLight(pos,grain.r-.5);
            outgoingLight*=1.+.14*road;
            #include <opaque_fragment>`)
    }
    m.customProgramCacheKey=()=>'southern-park-matte21'
    const ground=face(s,m,0,.001,386.5,512,251,0,-pi/2)
    s.userData.south=[ground];ground.castShadow=false;ground.receiveShadow=true
}
function southLandscape(s){
    southSurface(s)
    const land=group(s,0,0,365)
    s.userData.south.push(land)
    const island=group(land)
    tube(island,0xcbc8b7,0,.151,0,16.57,.31,16.61,88)
    tube(island,0x899048,0,.236,0,16.22,.212,16.22,88)
    for(let i=0;i<64;i++){
        const a=i*tau/64,g=group(island,0,0,0,a)
        box(g,i%2?0x374649:0xf5ebd2,0,.148,16.553,1.614,.273,.204)
        if(i%4===0){
            tube(g,iron,0,.765,15.1,.053,.99)
            box(g,shine(0xffdf8f),0,1.306,15.1,.25,.183,.239)
        }
        for(let l=0;l<2;l++)ball(g,pick([0x446338,0x61843d,0x6a8138],i+l),0,.62,9.45+l*2,.97,.635+.18*sin(i),1.253,0)
    }
    for(let i=0;i<4;i++){
        const g=group(island,0,0,0,i*pi/2)
        for(let k of [-1,1]){
            tube(g,iron,k*1.531,1.358,14.646,.059,2.25)
            avenueLamp(g,k*7.37,36.211,-k*pi/2)
        }
        box(g,0xeeeeee,0,2.273,14.686,4.062,1.05,.125)
        label(g,'›  ›  ›',0,2.263,14.762,3.98,.956,'#d42d16','#fffcee')
        const post=group(g,7.19,0,32.214)
        tube(post,iron,0,1.402,0,.062,2.81)
        const disc=canvasMat(160,160,c=>{
            c.fillStyle='#fff';c.beginPath();c.arc(80,80,80,0,tau);c.fill()
            c.fillStyle='#2163ba';c.beginPath();c.arc(80,80,74,0,tau);c.fill()
            c.translate(80,80)
            for(let a=0;a<3;a++){
                c.rotate(tau/3);c.lineWidth=10;c.strokeStyle='#fff';c.beginPath();c.arc(0,0,42,0,-1.47,true);c.stroke()
                c.fillStyle='#fff';c.beginPath();c.moveTo(-16,-42);c.lineTo(13,-59);c.lineTo(13,-25);c.fill()
            }
        },true,true)
        face(post,disc,0,2.588,.071,1.284,1.284)
        solid(post,0,0,.16,.16)
    }
    // Clock tower on a terraced stone plinth.
    for(let i=0;i<5;i++)tube(island,i%2?0xa69282:0xe9c69d,0,.469+i*.246,0,7-i*.59,.28,7-i*.59,48)
    tube(island,0x485867,0,6.54,0,2.929,10.19,1.946,16)
    for(let i=0;i<16;i++){
        const a=tau*i/16,g=group(island,0,0,0,a)
        box(g,i%2?shine(0xffbc59):0xebb977,0,6.597,2.438,.133,10.26,.162,0,-.099)
    }
    box(island,0x233d49,0,13.41,0,4.96,4.97,4.96)
    for(let i=0;i<4;i++){
        const g=group(island,0,0,0,i*pi/2)
        clock(g,0,13.452,2.546,2.03)
        for(let k of [-1,1])box(g,0xecc78d,k*2.39,13.363,2.528,.214,5.07,.227)
    }
    for(let y of [10.941,15.96])box(island,0xd3984b,0,y,0,5.571,.343,5.571)
    tube(island,0x247274,0,18.103,0,4.02,4.06,.132,4).rotation.y=pi/4
    tube(island,0xec991c,0,20.801,0,.11,1.71)
    ball(island,shine(0xffed96),0,21.921,0,.43)
    // Sign boards are placed outside the lane envelope.
    function signAt(x,z,a,line,second){
        const g=group(land,x,0,z-365,a)
        for(let k of [-1,1])tube(g,iron,k*1.81,1.735,0,.057,3.47)
        box(g,0xe5e5ce,0,3.186,0,5.094,1.927,.228)
        label(g,line,0,3.626,.127,4.99,.876,'#085879','#faffee')
        label(g,second,0,2.743,.128,4.99,.876,'#065341','#faffee')
        box(g,shine(0xffe6c1),0,4.228,.091,5.179,.073,.416)
        solid(g,0,0,4.63,.238)
    }
    signAt(-10,301,pi,'←  ОЗЕРО','РОЩА  →')
    signAt(-202,296,pi,'↖  КОЛЬЦО','РОЩА  ↗')
    signAt(182,282,pi,'ЮЖНЫЙ ПАРК','ОЗЕРО  ↑')
    signAt(10,434,pi,'←  ОЗЕРО','РОЩА  →')
    signAt(10,279,0,'ЦЕНТР  ↑','←  ВОКЗАЛ')
    for(let k of [-1,1]){
        for(let z of [274,314,418,452])avenueLamp(land,7.844*k,z-365,-k*pi/2)
        for(let x of [-87,-53,48,92])avenueLamp(land,x,7.8*k,k===1?pi:0)
    }
    function cottage(x,z,a,n){
        const g=group(land,x,0,z-365,a)
        const paint=pick([0x8c5841,0x325764,0xae6335,0x745456],n)
        box(g,paint,0,2.196,0,9.66,4.392,7.51)
        box(g,0x75635c,0,.33,0,9.86,.646,7.714)
        for(let j=0;j<20;j++)box(g,0x663e31,0,.738+j*.182,3.764,9.682,.024,.044)
        for(let k of [-1,1]){
            if(k>0)for(let u=0;u<19;u++)box(g,paint,0,4.48+.165*u,0,9.67-.51*u,.17,7.533)
            box(g,n%2?0x83402c:0x274551,2.728*k,5.734,0,6.569,.283,8.94,0,0,-.565*k)
            box(g,0xf5d9ba,2.714*k,5.732,4.48,6.591,.238,.16,0,0,-.565*k)
            box(g,0xffe4bc,4.719*k,2.431,3.797,.218,3.878,.139)
            glassFront(g,2.963*k,2.355,3.826,1.94,2.032,true)
            box(g,linen,2.963*k,1.273,3.9,2.207,.169,.362)
        }
        glassFront(g,0,5.501,3.812,1.476,1.325,true)
        box(g,0x604238,0,1.705,3.875,1.693,2.958,.221)
        box(g,shine(0xffd791),0,3.545,3.912,.422,.217,.22)
        box(g,0x9b6047,3.23,6.04,-.73,.887,3.414,1.086)
        box(g,0x423e3e,3.23,7.756,-.73,1.053,.218,1.211)
        solid(g,0,0,10,8)
    }
    for(let x of [-71,-53,-36,38,57,79,99])cottage(x,341,0,abs(x))
    for(let x of [-195,-171,-147])cottage(x,389,pi,-x)
    for(let x of [51,72,93,116])cottage(x,498,pi,x)
    bake(land)
    const shore=group(land,103,0,53)
    tube(shore,0xc6aa71,0,.016,0,1,.038,1,64).scale.set(64,.038,34)
    const time={value:0}
    const lake=new T.MeshPhongMaterial({color:0x337488,specular:0xebe0c3,shininess:67})
    lake.onBeforeCompile=shader=>{
        shader.uniforms.waveTime=time
        shader.uniforms.flow={value:districtMap('asphalt')}
        shader.fragmentShader='uniform float waveTime;uniform sampler2D flow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 q=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
            vec3 p=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
            float ripple=texture2D(flow,p.xz*vec2(.073,.728)+vec2(.022,.044)*waveTime).r;
            float wave=texture2D(flow,p.zx*vec2(.36,.017)-waveTime*.014).g;
            float height=(ripple-.5)*.51+(wave-.5)*.14;
            vec3 sky=mix(vec3(.164,.304,.383),vec3(.71,.473,.322),pow(max(0.,q.z),3.));
            float sun=pow(max(0.,dot(normalize(vec3(q.x,q.y+height,-q.z)),normalize(vec3(-.196,.207,-1.)))),153.);
            vec2 u=(p.xz-vec2(103.,418.))/vec2(61.,31.);
            float dropoff=smoothstep(.71,1.,length(u));
            vec3 shallow=mix(vec3(.037,.135,.174),vec3(.091,.223,.201),dropoff);
            outgoingLight=mix(shallow,sky*(.56+.75*ripple),pow(1.-abs(q.y),1.29))*(.84+height+.39*wave);
            outgoingLight+=vec3(.95,.518,.203)*sun*max(.15,height*6.+.23);
            #include <opaque_fragment>`)
    }
    const water=new T.Mesh(new T.CircleGeometry(1,72),lake)
    water.onBeforeRender=()=>time.value=performance.now()*.001
    const details=group(shore)
    for(let i=0;i<195;i++){
        const a=tau*i/195
        if(abs(cos(a*5))>.931)continue
        const x=cos(a)*(61+.67*sin(i*10.34)),z=sin(a)*(31+.45*cos(i*83))
        ball(details,i%2?0x878472:0x949390,x,.12,z,.332+.36*abs(sin(i)),.327,.527,0)
        if(i%5!==0)continue
        for(let j=0;j<12;j++){
            const t=j*2.399,dx=sin(t),dz=cos(t),h=.67+.36*cos(j*i)
            rod(details,j%3===0?0xc38647:0x738144,[x+dx*.44,0,z+dz*.73],[x+dx*.68,h,z+dz*.91],.062,.019,4)
        }
    }
    for(let j=0;j<8;j++){
        const g=group(details,39-9*j,0,18-2*(j%3),j*2.43)
        ball(g,0xf5ebd6,0,.244,0,.206,.191,.398)
        rod(g,linen,[0,.236,-.247],[0,.538,-.308],.106,.094,8)
        ball(g,0xfffcf1,0,.604,-.296,.115,.112,.156)
        ball(g,0xe6882b,0,.593,-.44,.079,.049,.12)
    }
    bake(details)
    const hill=group(land)
    for(let i=-12;i<=12;i++)ball(hill,pick([0x6a745d,0x697766,0x6e745c],i),i*32,-8,242+sin(i)*33,78,38+sin(i*1.76)*12,66,1)
    bake(hill)
    water.rotation.x=-pi/2;water.position.y=.054;water.scale.set(61,31,1);shore.add(water)
    // Dense roadside groves reuse the boulevard's instanced near and far meshes.
    const forest=group(land)
    for(let j=0;j<21;j++)for(let i=0;i<39;i++){
        const x=i*13-246+sin(i*4.53+j*1.781)*4.7,z=280+j*13+cos(j*18+i*.917)*5.82
        if(abs(x)<37&&abs(z-365)<36||southernBlock(x,z,3)&&z<508)continue
        if(z<510&&dist({x,z},south.nearest({x,z}))<12.66)continue
        if(s.userData.walls.some(([u,v,a,b])=>abs(u-x)<a+3&&abs(v-z)<b+3))continue
        if(z<481&&(i+j*7)%3===0)continue
        const local=z-365
        const sc=1.003+.58*sin(x*8.15+z)+.26
        streetAnchor(forest,'tree',x,0,local,x*.31,sc,pick([0xf18326,0xa8a337,0xc14a1e,0x4c8d45,0x657635],i*3+j))
        shadow(forest,x,local,5.94*sc,3.77*sc,.028)
        if(z<510)solid(forest,x,local,.539,.539)
    }
    bake(forest)
}

// Named roads define the city. Distances, directions, graphics, checkpoints,
// lanes, the courier GPS and the atlas all use the same centre lines.
const metro=(()=>{
    const points=[],links=[],nodes=new Map(),roads=[],roundabouts=[],junctions=[],spawn=[],lanes=[],roadTiles=new Map()
    const tile=(x,z)=>floor(x/24)*128+floor(z/24)
    function vertex(x,z){
        const id=round(x*100)+':'+round(z*100)
        if(nodes.has(id))return nodes.get(id)
        const v={x,z,i:points.length,touch:[]}
        points.push(v);nodes.set(id,v);links.push([])
        return v
    }
    function join(line,width,ring=false,zone=false){
        const rd={line,width,ring,zone,id:roads.length,length:0}
        rd.x0=rd.x1=line[0].x;rd.z0=rd.z1=line[0].z
        roads.push(rd)
        line.forEach((v,i)=>{
            rd.x0=min(rd.x0,v.x);rd.x1=max(rd.x1,v.x)
            rd.z0=min(rd.z0,v.z);rd.z1=max(rd.z1,v.z)
            v.touch.push([rd,i])
            if(!i)return
            const a=line[i-1],len=dist(a,v)
            links[a.i].push([v.i,len]);if(!ring)links[v.i].push([a.i,len])
            rd.length+=len
            const dx=(v.x-a.x)/len,dz=(v.z-a.z)/len
            const piece={a,b:v,dx,dz,len,rd}
            lanes.push(piece)
            for(let u=-1;u<=1;u++)for(let w=-1;w<=1;w++){
                const k=tile(a.x+u*24,a.z+w*24)
                if(!roadTiles.has(k))roadTiles.set(k,[])
                roadTiles.get(k).push(piece)
            }
        })
    }
    function path(width,...keys){
        const c=new T.CatmullRomCurve3(keys.map(([x,z])=>v3(x,0,z)))
        c.arcLengthDivisions=360
        join(c.getSpacedPoints(ceil(c.getLength()/3.32)).map(p=>vertex(p.x,p.z)),width)
    }
    function circle(x,z,r,width){
        const pts=[]
        for(let i=0;i<=64;i++)pts.push(vertex(x+r*cos(i*pi/32),z-r*sin(i*pi/32)))
        join(pts,width,true)
        roundabouts.push({x,z,r,width,inner:r-width})
        return [[x,z-r],[x+r,z],[x,z+r],[x-r,z]]
    }
    const avenue=(...p)=>path(6.11,...p),local=(...p)=>path(5.35,...p),lane=(...p)=>path(4.95,...p)
    const [cn,ce,cs,cw]=circle(1,1,9.7,5.1)
    const [wn,we,ws,ww]=circle(-163,-74,18,5.8)
    const [en,ee,es,ew]=circle(163,99,16,5.6)
    const [nn,ne,ns,nw]=circle(30,-214,22,6.1)
    // The railway square, market row, the depot and the curved avenues of the old town.
    const W=[-64,-2],E=[62,2],N=[5,-64],S=[-4,63],NW=[-65,-65],NE=[66,-66],SE=[65,67],SW=[-65,65]
    avenue(W,[-46,-1],[-28,1],[-16,1.3],cw)
    avenue(ce,[24,-.3],[39,-1.2],E)
    local(cn,[1,-25],[2.5,-47],N)
    local(cs,[1,24],[-2,42],S)
    local(NW,[-50,-64.6],[-29,-65.7],[-13,-66.8],N)
    local(N,[20,-64],[40,-62.8],NE)
    local(NE,[63,-46],[65,-26],E)
    local(E,[62,16],[63.2,36],SE)
    avenue(SE,[48,64.5],[21,64.2],S)
    local(S,[-23,63],[-42,65.6],SW)
    local(SW,[-65.8,46],[-62.5,26],W)
    local(W,[-64, -24],[-65.9,-43],NW)
    // Western tram park and the cliff road. Two branches share a tangent at the fork.
    const Park=[-173,18],Cliff=[-275,-20],West=[-238,94],Market=[-123,1],Field=[-153,140]
    avenue(ww,[-213,-74])
    avenue([-213,-74],[-235,-68],[-262,-48],Cliff)
    avenue(we,[-133,-69],[-115,-65.5],[-95,-65],NW)
    local(ws,[-158,-34],Park)
    avenue(W,[-86,-1],Market)
    avenue(Market,[-148,9],Park)
    lane(Market,[-155,44],[-157,70],[-139,95],[-135,124],Field)
    local(Park,[-193,44],[-225,67],West)
    avenue(Cliff,[-278,13],[-265,48],West)
    local(West,[-211,124],[-184,139],Field)
    local(SW,[-79,67],[-96,65.5],[-119,59],[-126,39],Market)
    // North bypass, freight district and wooded switchback.
    const Bend=[-278,-164],Note=[-213,-259],Valley=[-113,-207],Mill=[-120,-139],Hill=[-53,-300],High=[116,-285],Pier=[226,-224]
    avenue(Cliff,[-291,-59],[-296,-119],Bend)
    local(Bend,[-263,-189],[-266,-218],[-243,-240],Note)
    local(Bend,[-253,-162],[-227,-141],[-235,-104],[-213,-74])
    local([-213,-74],[-204,-41],Park)
    avenue(Note,[-196,-267],[-162,-294],[-117,-311],Hill)
    local(Note,[-188,-233],[-157,-224],Valley)
    avenue(wn,[-163,-122],[-145,-139],Mill)
    local(Mill,[-101,-134],[-80,-131],[-66,-118],[-63,-94],NW)
    lane(Mill,[-110,-159],[-117,-186],Valley)
    local(Valley,[-104,-234],[-83,-267],Hill)
    avenue(Valley,[-77,-198],[-40,-211],nw)
    avenue(Hill,[-14,-298])
    avenue([-14,-298],[34,-307],[77,-305],High)
    local(nn,[32,-259],[17,-276],[-14,-298])
    const Clock=[-4,-136],Haven=[107,-130],Port=[191,-115]
    avenue(ns,[24,-174],[4,-156],Clock)
    local(Clock,[-3,-112],[-1,-85],N)
    local(Clock,[23,-131],[64,-136],Haven)
    local(Haven,[81,-131],[68,-124],[64,-108],[63,-85],NE)
    // East embankment, district collector and riverside hairpin.
    avenue(ne,[78,-218],[120,-208])
    avenue([120,-208],[164,-224],[201,-234],Pier)
    avenue(High,[158,-275],[194,-265],[216,-247],Pier)
    local(High,[93,-261],[107,-233],[120,-208])
    local([120,-208],[122,-172],[132,-143],[157,-125],Port)
    avenue(Pier,[244,-197],[245,-152],[229,-121],Port)
    local(Port,[168,-118],[143,-127],Haven)
    const East=[145,-9],River=[247,0],Jetty=[228,80]
    avenue(Port,[160,-87],[144,-56],East)
    local(Port,[208,-86],[239,-55],River)
    local(NE,[87,-65],[109,-64],[130,-51],East)
    avenue(E,[83,1],[110,-2],East)
    local(East,[172,-5],[209,7],River)
    avenue(River,[251,36],Jetty)
    local(East,[156,26],[167,56],en)
    local(Jetty,[207,96],ee)
    local(SE,[91,64],[112,67],[128,87],ew)
    // Residential south bank and the three connections to the park.
    const Rook=[-56,160],South=[9,146],Lido=[99,147],End=[-214,195],Garden=[-137,190],Canal=[211,195]
    local(Field,[-149,167],Garden)
    local(Field,[-181,152],End)
    avenue(West,[-251,130],[-257,165],[-239,187],End)
    local(End,[-194,199],[-166,194],Garden)
    local(Garden,[-96,181],Rook)
    avenue(SW,[-67,91],[-66,118],Rook)
    local(Rook,[-30,149],South)
    local(S,[-3,88],[3,116],South)
    avenue(South,[30,135],[67,134],Lido)
    local(SE,[60,94],[70,121],Lido)
    avenue(Lido,[128,144],[154,134],es)
    local(Jetty,[242,122],[237,163],Canal)
    local(es,[169,143],[184,171],Canal)
    const A=[-192,256],B=[0,256],C=[192,256]
    avenue(End,[-197,214],[-192,236],A)
    local(Rook,[-58,187],[-92,215],[-128,240],[-168,246],A)
    local(Rook,[-18,181],[3,218],B)
    avenue(South,[25,169],[45,196],[33,227],B)
    local(Lido,[114,184],[97,218],[58,235],B)
    local(Lido,[143,182],[148,215],[162,238],C)
    avenue(Canal,[195,218],[192,241],C)
    // West bank. The old cliff road now leads to the foundry and the new port.
    const wharf=[-563,178],dock=[-449,203],works=[-350,197],grove=[-582,59],fair=[-367,91]
    const [fn,fe,fs,fw]=circle(-462,82,20,5.9)
    const cut=[-564,-55],loom=[-455,-34],gate=[-358,-25]
    const rock=[-571,-170],forge=[-443,-161],pass=[-362,-151]
    const fall=[-541,-261],kiln=[-460,-272],ridge=[-345,-274]
    avenue(End,[-257,218],[-303,208],works)
    avenue(works,[-410,204],dock)
    local(dock,[-513,211]);local([-513,211],wharf)
    local(wharf,[-581,144],[-587,106],grove)
    local(grove,[-576,11],cut)
    avenue(cut,[-576,-94],[-581,-137],rock)
    avenue(rock,[-546,-217],fall)
    local(dock,[-466,151],fs)
    avenue(fn,[-462,17],loom)
    avenue(loom,[-442,-96],forge)
    avenue(forge,[-456,-221],kiln)
    lane(works,[-374,150],fair)
    local(fair,[-357,35],gate)
    avenue(gate,[-367,-80],pass)
    avenue(pass,[-345,-210],ridge)
    avenue(grove,[-547,78],[-520,82]);avenue([-520,82],fw)
    avenue(fe,fair)
    avenue(fair,[-299,91],West)
    lane(cut,[-518,-58]);lane([-518,-58],loom)
    local(loom,[-418,-21],gate)
    avenue(gate,Cliff)
    avenue(rock,[-526,-152]);avenue([-526,-152],forge)
    local(forge,pass)
    local(pass,[-316,-155],Bend)
    local(fall,kiln)
    avenue(kiln,[-405,-261],ridge)
    avenue(ridge,[-279,-283]);avenue([-279,-283],[-245,-276],Note)
    // North ridge, observatory and river road.
    const spur=[-561,-385],birch=[-455,-370],summit=[-338,-388],mine=[-212,-387]
    const museum=[-93,-390],arts=[12,-372],glass=[117,-378],quay=[227,-365]
    const westEnd=[-570,-497],lime=[-446,-493],highway=[-338,-482],opera=[-210,-501]
    const [an,ae,as,aw]=circle(-80,-491,24,6.1)
    const school=[23,-493],parkway=[121,-505],yacht=[216,-490]
    const watch=[-539,-600],lab=[-445,-613],solar=[-319,-604],fir=[-202,-612]
    const lake=[-83,-595],pines=[19,-613],nova=[125,-614],cape=[222,-587]
    local(fall,[-548,-307],[-572,-345],spur)
    local(spur,[-558,-444]);local([-558,-444],westEnd)
    avenue(westEnd,[-578,-548],watch)
    local(kiln,[-447,-324],birch)
    lane(birch,[-469,-422]);lane([-469,-422],lime)
    local(lime,lab)
    avenue(ridge,[-333,-327],summit)
    avenue(summit,[-338,-433]);avenue([-338,-433],highway)
    avenue(highway,[-349,-549],solar)
    local(Note,[-212,-315],mine)
    local(mine,[-224,-443]);local([-224,-443],opera)
    lane(opera,[-186,-551],fir)
    local(Hill,[-77,-338],museum)
    avenue(museum,[-79,-436]);avenue([-79,-436],as)
    avenue(an,lake)
    local([-14,-298],[7,-336],arts)
    local(arts,[4,-436],school)
    local(school,[28,-551],pines)
    avenue(High,[111,-330],glass)
    avenue(glass,[134,-437],parkway)
    local(parkway,[112,-561],nova)
    local(Pier,[244,-268],[243,-327],quay)
    local(quay,[211,-427],yacht)
    avenue(yacht,[234,-541],cape)
    local(spur,[-498,-363],birch)
    local(birch,[-406,-385],summit)
    local(summit,[-285,-375]);local([-285,-375],mine)
    avenue(mine,[-147,-400],museum)
    avenue(museum,[-48,-387],arts)
    local(arts,[67,-361],glass)
    local(glass,[173,-388],quay)
    avenue(westEnd,[-504,-508],lime)
    avenue(lime,highway)
    avenue(highway,[-277,-495]);avenue([-277,-495],opera)
    avenue(opera,[-141,-491],aw)
    avenue(ae,school)
    avenue(school,[72,-501],parkway)
    avenue(parkway,[172,-501],yacht)
    avenue(watch,[-492,-618],lab)
    local(lab,[-382,-592],solar)
    avenue(solar,[-276,-623]);avenue([-276,-623],fir)
    avenue(fir,[-133,-600],lake)
    local(lake,[-32,-605],pines)
    local(pines,[73,-620],nova)
    avenue(nova,[174,-606],cape)
    // Short residential links, with explicit junctions where they cross the avenues.
    lane([-513,211],[-524,137],[-520,82])
    lane([-520,82],[-511,20],[-518,-58])
    lane([-518,-58],[-526,-152])
    local([-279,-283],[-285,-375])
    local([-285,-375],[-275,-435])
    local([-275,-435],[-277,-495])
    lane([-277,-495],[-250,-550],[-276,-623])
    lane([-558,-444],[-469,-422])
    lane([-469,-422],[-388,-436],[-338,-433])
    lane([-338,-433],[-275,-435])
    lane([-275,-435],[-224,-443])
    local([-224,-443],[-142,-440],[-79,-436])
    for(const v of points){
        if(v.touch.length>=2&&!v.touch.some(([r])=>r.ring))junctions.push(v)
    }
    for(const [i,r] of south.routes.entries())join(r.map(p=>vertex(p.x,p.z)),6.1,i===7,true)
    function project(p){
        let near=Infinity,at,bestX,bestZ,bestT
        const options=roadTiles.get(tile(p.x,p.z))||lanes
        for(const seg of options){
            const {a,dx,dz,len}=seg
            const t=clip((p.x-a.x)*dx+(p.z-a.z)*dz,0,len)
            const x=a.x+t*dx,z=a.z+t*dz,d=(x-p.x)**2+(z-p.z)**2
            if(d<near){near=d;at=seg;bestX=x;bestZ=z;bestT=t}
        }
        const {dx,dz}=at
        return {x:bestX,z:bestZ,t:bestT,seg:at,dx,dz,side:dx*(p.z-bestZ)-dz*(p.x-bestX),d:sqrt(near)}
    }
    const reverse=points.map(()=>[]),cache=new Map()
    links.forEach((arr,i)=>arr.forEach(([j,c])=>reverse[j].push([i,c])))
    function itinerary(a,b){
        if(!cache.has(b.i)){
            // Dijkstra on the reversed graph. One cached destination serves every starting point.
            const heap=[[0,b.i]],next=new Int32Array(points.length).fill(-1),price=new Float64Array(points.length).fill(Infinity)
            price[b.i]=0
            while(heap.length){
                const [cost,i]=heap[0],last=heap.pop()
                if(heap.length){
                    let k=0
                    while(k*2+1<heap.length){
                        let child=k*2+1
                        if(child+1<heap.length&&heap[child+1][0]<heap[child][0])child++
                        if(last[0]<=heap[child][0])break
                        heap[k]=heap[child];k=child
                    }
                    heap[k]=last
                }
                if(cost>price[i])continue
                for(const [j,w] of reverse[i]){
                    const v=cost+w
                    if(v>=price[j])continue
                    price[j]=v;next[j]=i
                    let k=heap.length
                    while(k>0&&heap[(k-1)>>1][0]>v){heap[k]=heap[(k-1)>>1];k=(k-1)>>1}
                    heap[k]=[v,j]
                }
            }
            if(cache.size>=64)cache.delete(cache.keys().next().value)
            cache.set(b.i,next)
        }
        const path=[a],next=cache.get(b.i)
        while(a.i!==b.i){
            a=points[next[a.i]]
            if(!a)throw Error('Разрыв маршрута')
            path.push(a)
        }
        return path
    }
    const snap=p=>{const v=project(p);return v.t<v.seg.len*.5?v.seg.a:v.seg.b}
    for(const r of roads){
        for(let i=1;i<r.line.length-1;i++){
            const p=r.line[i],a=r.line[i-1],b=r.line[i+1]
            const dx=(b.x-a.x)/dist(a,b),dz=(b.z-a.z)/dist(a,b)
            if(!r.ring&&(i<3||i>r.line.length-4))continue
            for(let k of (r.ring?[1]:[-1,1])){
                const offset=r.ring?0:r.width*.446*k
                spawn.push({x:p.x-dz*offset,z:p.z+dx*offset,yaw:atan2(k*dx,-k*dz)})
            }
        }
    }
    // Nearby segments are already indexed with a 24 m margin around each cell.
    function nearPlot(x,z,rim){
        return roadTiles.get(tile(x,z))?.some(({a:p})=>{
            const dx=max(0,abs(p.x-x)-16.9),dz=max(0,abs(p.z-z)-16.9)
            return p.z<261&&dx*dx+dz*dz<rim*rim
        })
    }
    return {roads,points,nearPlot,project,spawn,junctions,roundabouts,itinerary,snap,links}
})()
const centralLots=[
 [-32,21,0,20,12,12],[-34,-28,3,32,11,10],[-34,-54,0,39,12,14],
 [32,-85,0,44,21,17],[86,32,2,21,44,26],[-86,-32,1,21,44,14],
 [182,-142,2,44,21,26],[-160,220,1,44,21,13],
 ...[[32,32,2],[32,-32,0],[-96,32,6],[96,-32,7],[-32,-96,4],[-32,96,3],[32,96,8],[-96,-96,0],[96,96,5],[96,-96,6],[-96,96,9]].map(([x,z,n])=>[x,z,n%3,33,33,(3+n%4+(abs(x)>64||abs(z)>64?2:0))*3.2])
]
const cityLots=(()=>{
    const lots=[],options=[]
    // Fill each irregular parcel from the street edge inward, keeping full road clearances.
    for(let x=-585;x<=241;x+=4)for(let z=-628;z<=232;z+=4){
        if(abs(x)<137&&abs(z)<138||abs(x+160)<44&&abs(z-215)<34||abs(x-182)<45&&abs(z+142)<34)continue
        const v=metro.project({x,z})
        if(v.d<26||v.d>51)continue
        const rim=v.seg.rd.width+1.6
        if(metro.nearPlot(x,z,rim))continue
        const style=z< -220&&z> -343&&x< -102||x< -246&&z>137||x< -478&&z> -200&&z< -60?3:floor(abs(2.93*cos(x*2+z*13)))
        const score=abs(v.d-29)+3.6*sin(x*17+z*11)
        options.push({score,x,z,style})
    }
    options.sort((a,b)=>a.score-b.score)
    for(const {x,z,style} of options){
        if(lots.some(([u,v])=>abs(u-x)<40&&abs(v-z)<40))continue
        lots.push([x,z,style,32,32,[12.7,22.26,15.9,6.2][style]])
    }
    return lots
})()
const cityBuildings=[...centralLots,...cityLots]
function plotClear(x,z,d){
    return !cityBuildings.some(([u,v,k,w,h])=>abs(x-u)<w*.5+d&&abs(z-v)<h*.5+d)
}
function roadBarrier(x,z,r){
    if(z>260)return southernBlock(x,z,r)||abs(x)>253-r||abs(z-264)<3.1&&min(abs(x),abs(x+192),abs(x-192))>6.36
    return x< -609+r||x>260-r||z< -649+r||metro.roundabouts.some(c=>hypot(x-c.x,z-c.z)<c.inner+r)
}
function closestLane(p,ok){
    let best=null,near=Infinity
    for(const a of metro.spawn){
        const d=(a.x-p.x)**2+(a.z-p.z)**2
        if(d<near&&ok(a)){near=d;best=a}
    }
    return best
}
function laneStop(x,z){
    const v=metro.project({x,z}),w=(v.seg.rd.width-1.92)*(v.side<0?-1:1)
    return [v.x-v.dz*w,v.z+v.dx*w]
}
function atlasStreets(ctx,big=false,courier=false,cx=0,cz=0,radius=Infinity){
    ctx.lineJoin=ctx.lineCap='round'
    ctx.fillStyle='#284a44'
    ctx.fillRect(-613,-654,876,915)
    ctx.fillStyle='#306477';ctx.fillRect(264,-654,40,920)
    for(const [x,z,i,w,d] of cityBuildings){
        if(abs(x-cx)>radius+w/2||abs(z-cz)>radius+d/2)continue
        ctx.fillStyle=['#506575','#416580','#516c75','#756458'][i];ctx.fillRect(x-w/2,z-d/2,w,d)
    }
    const show=courier?metro.roads.filter(r=>r.line.some(v=>abs(v.x)<102&&abs(v.z)<102)):metro.roads.filter(r=>!r.zone&&r.x1>=cx-radius&&r.x0<=cx+radius&&r.z1>=cz-radius&&r.z0<=cz+radius)
    for(let i=0;i<3;i++){
        ctx.strokeStyle=courier?['#6d8796','#263b54','#5b7083'][i]:['#54747e','#162d3e','#7495a1'][i]
        for(const r of show){
            ctx.lineWidth=i===2?(big?1.67:.8):r.width*2+(i?0:3.32)
            south.trace(ctx,r.line)
        }
    }
    for(let c of metro.roundabouts){
        ctx.fillStyle='#72a586';ctx.beginPath();ctx.arc(c.x,c.z,c.inner-.9,0,tau);ctx.fill()
    }
}
function trafficLoops(){
    const node=([x,z])=>metro.snap({x,z})
    function route(...via){
        const circuit=[]
        for(let i=0;i<via.length;i++)circuit.push(...metro.itinerary(node(via[i]),node(via[(i+1)%via.length])).slice(0,-1))
        const rail=circuit.map((p,i)=>{
            const a=pick(circuit,i-2),b=pick(circuit,i+2),r=p.touch[0][0]
            const k=(r.ring?.47:r.width*.418)/max(.1,dist(a,b))
            return v3(p.x-(b.z-a.z)*k,0,p.z+(b.x-a.x)*k)
        })
        const smooth=rail.map((v,i)=>v.clone().multiplyScalar(.25).addScaledVector(pick(rail,i-1),.233).addScaledVector(pick(rail,i+1),.233).addScaledVector(pick(rail,i-2),.142).addScaledVector(pick(rail,i+2),.142))
        const curve=new T.CatmullRomCurve3(smooth,true)
        curve.arcLengthDivisions=smooth.length*6
        return {getLength:()=>curve.getLength(),getPoint:(t,out)=>curve.getPointAt(t,out)}
    }
    const a=[-64,-2],b=[62,2],c=[5,-64],d=[-4,63],l=[-163,-92],h=[-120,-139],m=[-123,1],w=[-275,-20],u=[30,-236],f=[-113,-207],n=[116,-285],e=[145,-9],j=[228,80],o=[191,-115],y=[163,115],k=[99,147],s=[9,146],i=[-56,160],z=[-238,94],p=[-173,18],q=[65,67],r=[-65,65]
    return [
        route(a,b,[66,-66],c,[-65,-65]),route(a,[-65,-65],c,[66,-66],b),
        route(a,r,d,q,b),route(a,b,q,d,r),
        route(c,[-4,-136],[107,-130],o,[247,0],e,b,[10.7,1]),
        route(a,m,p,z,[-153,140],i,r),
        route(p,[-163,-56],l,h,f,[-213,-259],[-278,-164],w,z),
        route(f,[-53,-300],n,[226,-224],o,[120,-208],[52,-214],[8,-214]),
        route(o,[226,-224],n,[120,-208]),
        route(b,e,[247,0],j,[211,195],y,[147,99],q),
        route(i,[-137,190],[-214,195],[-192,256]),
        route(p,[-213,-74],[-278,-164],w,z),
        route(a,m,r,d,q,b,[66,-66],c,[-65,-65]),
        route(z,[-367,91],[-582,59],[-563,178],[-350,197],[-214,195]),
        route(w,[-358,-25],[-362,-151],[-571,-170],[-564,-55],[-582,59],[-367,91],z),
        route([-541,-261],[-561,-385],[-570,-497],[-446,-493],[-338,-482],[-338,-388],[-345,-274]),
        route([-539,-600],[-319,-604],[-202,-612],[-210,-501],[-446,-493],[-570,-497]),
        route([-213,-259],[-212,-387],[-93,-390],[-80,-515],[-202,-612],[-319,-604],[-338,-388],[-345,-274]),
        route([117,-378],[121,-505],[125,-614],[222,-587],[227,-365]),
        route([12,-372],[23,-493],[121,-505],[117,-378]),
        route([-53,-300],[-93,-390],[-80,-515],[19,-613],[23,-493],[12,-372],[-14,-298]),
        route([-278,-164],[-362,-151],[-443,-161],[-460,-272],[-345,-274],[-213,-259])
    ]
}
for(const stop of cabStops){
    if(stop[1]<=260)[stop[0],stop[1]]=laneStop(stop[0],stop[1])
}

// Material and kerb distances. Paint is batched separately in finishRoads.
function streetAtlas(){
    const tex=canvasMat(4004,4070,g=>{
        g.scale(4.4,4.4);g.translate(626,664)
        g.fillStyle='black';g.fillRect(-626,-664,910,925)
        g.fillStyle='#530000';g.fillRect(-120,-120,240,240)
        for(const [x,z,id,w,d] of cityBuildings){
            g.beginPath()
            g.roundRect(x-w*.5-6,z-d*.5-6,w+12,d+12,3.8);g.fill()
        }
        const list=metro.roads.filter(r=>!r.zone)
        g.lineJoin=g.lineCap='round'
        function stroke(extra,c){
            g.strokeStyle=c
            for(const r of list){
                if(r.width+extra<.02)continue
                g.lineWidth=(r.width+extra)*2
                south.trace(g,r.line)
            }
        }
        stroke(5.31,'#410000');stroke(5.08,'#530000')
        stroke(1.13,'#420000');stroke(.86,'#580000');stroke(.36,'#370000')
        stroke(.255,'#890000');stroke(0,'#540000')
        for(let i=0;i<13;i++)stroke(-.12-.45*i,'rgb('+(177+i*6)+',0,0)')
    }).map
    tex.colorSpace=T.NoColorSpace;tex.anisotropy=4
    return tex
}
function linePosition(r,i,k,extra=0){
    const a=r.line[i-1],b=r.line[i+1],p=r.line[i]
    const normal=atan2(a.z-b.z,b.x-a.x)
    const dx=sin(normal)*k,dz=cos(normal)*k
    return {x:p.x+dx*(r.width+extra),z:p.z+dz*(r.width+extra),yaw:atan2(-dx,-dz)}
}
function populateAvenues(s){
    const g=group(s)
    function solidAt(x,z,d){return s.userData.walls.some(([u,v,w,h])=>abs(u-x)<w+d&&abs(v-z)<h+d)}
    function suitable(p,d){
        return p.z<254&&p.x> -602&&p.z> -642&&p.x<258&&metro.project(p).d>6.36+d&&!solidAt(p.x,p.z,d+.5)&&spots.every(a=>dist(a,p)>4.47)
    }
    for(const [j,c] of metro.roundabouts.entries()){
        const a=group(g,c.x,0,c.z),r=c.inner
        tube(a,0xd7bfa1,0,.172,0,r,.362,r+.16,64)
        tube(a,0x59793b,0,.31,0,r-.36,.19,r-.36,64)
        for(let i=0;i<48;i++){
            const t=group(a,0,0,0,i*tau/48)
            box(t,i%2?0x434d52:0xffe6bc,0,.187,r,.132*r,.278,.148)
            if(i%3===0){
                ball(t,i%2?0x668233:0x84a745,0,.617,r*.76,r*.153,.455,r*.173,0)
                for(let l of [-1,0,1])ball(t,l?0xe54931:0xffda73,l*r*.065,1.017,r*.76,.134,.115,.134,0)
            }
            if(i%12===0){
                const mark=group(t,0,0,r*.869)
                tube(mark,iron,0,1.074,0,.054,1.735)
                box(mark,linen,0,1.793,0,2.075,.716,.109)
                label(mark,'›  ›  ›',0,1.794,.064,1.986,.654,'#c53723','#fff9ec')
            }
        }
        if(j===0){
            // A stainless steel armillary sphere in Station Square.
            for(let i=0;i<3;i++)tube(a,i===1?0x20384c:0xedc28c,0,.622+.278*i,0,1.65-i*.183,.28,1.65-i*.183,32)
            tube(a,0x42566c,0,1.864,0,.863,1.354,.512,16)
            const rings=new T.TorusGeometry(1.59,.086,8,56)
            for(let i=0;i<3;i++){
                const m=new T.Mesh(rings,i===1?shine(0xffcd6a):mat(0xe4af62))
                m.rotation.set(i*.83,pi*.24+i*.79,i*.73);m.position.y=3.884;a.add(m)
            }
            ball(a,shine(0xffdb87),0,3.884,0,.523,.523,.523,2)
        }else{
            for(let i=0;i<8;i++){
                const t=i*tau/8
                streetAnchor(a,'tree',cos(t)*r*.49,.3,sin(t)*r*.49,t,.76+i*.049,j===1?0xd47123:0x799242)
            }
            tube(a,0x324a59,0,2.31,0,r*.231,4.6,r*.16,16)
            tube(a,shine(0xffcb71),0,4.66,0,r*.171,.233,r*.176,16)
            if(j===3)for(let k of [-1,0,1])box(a,0xb6cee1,k*1.52,6.52,0,.959,18-5*abs(k),1.26,.78,0,-.139*k)
            else streetAnchor(a,'tree',0,4.76,0,0,1.1,0xf09a32)
        }
    }
    for(const r of metro.roads){
        if(r.zone||r.ring)continue
        const n=r.line.length
        for(let i=4;i<n-3;i+=8){
            for(let k of [-1,1]){
                const lamp=linePosition(r,i,k,1.53)
                if(suitable(lamp,.19)){
                    avenueLamp(g,lamp.x,lamp.z,lamp.yaw)
                }
                const pit=linePosition(r,i,k,-.263)
                streetAnchor(g,'drain',pit.x,.012,pit.z,pit.yaw)
                if(i+3<n-3){
                    const t=linePosition(r,i+3,k,4.041)
                    if(suitable(t,.679)){
                        streetTree(g,t.x,t.z,1.06+.28*sin(r.id+i*2+k),(i+r.id)%4===0)
                        solid(g,t.x,t.z,.524,.524)
                    }
                }
            }
        }
        // Open benches face the road between lamp bays, away from crossings.
        for(let i=8;i<n-5;i+=24){
            const bench=linePosition(r,i,(r.id+i/8)%2?1:-1,1.98)
            if(suitable(bench,.61))avenueSeat(g,bench.x,bench.z,bench.yaw,false)
        }
        const p=r.line[floor(n/2)]
        if(n>11)streetAnchor(g,'cover',p.x,.013,p.z)
    }
    for(const v of metro.junctions){
        if(v.touch.length<3)continue
        for(const [r,i] of v.touch){
            if(r.line.length<9)continue
            const k=i===0?1:-1
            const h=linePosition(r,i+k*3,-k,1.036)
            if(!suitable(h,.21))continue
            const a=group(g,h.x,.093,h.z,h.yaw+pi/2)
            if(v.touch.length>=4&&abs(v.x)+abs(v.z)<165){
                streetAnchor(a,abs(cos(a.rotation.y))>.707?'green':'red',0,0,0)
            }else{
                streetAnchor(a,'crossing',0,0,0)
            }
        }
    }
    for(const [x,z,a,l1,l2] of [
        [-184,-53,2.46,'←  ОБЪЕЗДНАЯ','ЦЕНТР  →'],[47,-184,-.28,'↑  СЕВЕРНЫЙ','РЕЧНАЯ  →'],
        [9,-98,0,'↑  СЕВЕРНОЕ Ш.','ДЕПО  ↓'],[-16,145,pi,'←  К ОЗЕРУ','ЗИМНИЙ САД  →'],
        [179,77,-.411,'НАБЕРЕЖНАЯ  ↑','←  ЦЕНТР'],[227,103,-2.631,'ПАРК  ↑','ПЛОЩАДЬ  →']
    ]){
        if(metro.project({x,z}).d<9||solidAt(x,z,2.6))continue
        const a1=group(g,x,0,z,a)
        box(a1,linen,0,3.1,0,5.606,2.056,.13)
        for(let k of [-1,1])tube(a1,iron,k*1.989,1.718,0,.063,3.462)
        label(a1,l1,0,3.59,.076,5.49,.95,'#0e5c7c','#fff')
        label(a1,l2,0,2.61,.075,5.49,.95,'#10664c','#fff')
        solid(a1,0,0,4.3,.15)
    }
    // Wooded banks in parcels too thin for an apartment block.
    for(let i=-22;i<42;i++)for(let j=-24;j<42;j++){
        const x=-304+i*13.53+sin(j*179+i*12.23)*6,z=-313+j*13.4+cos(j*18.72+i)*6
        if(abs(x)<121&&abs(z)<126||!plotClear(x,z,4.73)||metro.project({x,z}).d<13||!suitable({x,z},.672))continue
        streetAnchor(g,'tree',x,0,z,i*.45,1.04+.48*sin(x*3.23+j),pick([0xe68c23,0xbc4f21,0x659743,0x8eab38],j*3+i))
        shadow(g,x,z,5.33,4.69,.035)
        solid(g,x,z,.504,.504)
    }
    bake(g)
}

// Plan-view height and colour atlas of the actual blocks. One texel = one metre.
// Sampling this instead of rendering six cube faces per building keeps the city mobile-friendly.
let reflectiveBlocks
const stopLamp={value:0}
const carImage={value:new T.Vector4(10000,10000,0,1)},carTint={value:new T.Color()},carSize={value:new T.Vector3()}
function blockTexture(){
    if(reflectiveBlocks)return reflectiveBlocks
    const atlas=new Uint8Array(1024*1280*4)
    function block(x,z,style,w,d,h){
        const color=[0xc37850,0x748fa8,0xe4ac67,0x497584][style]
        for(let i=floor(x-w/2);i<ceil(x+w/2);i++)for(let j=floor(z-d/2);j<ceil(z+d/2);j++){
            const off=4*(i+683+(j+714)*1024)
            atlas[off]=color>>16;atlas[off+1]=(color>>8)&255;atlas[off+2]=color&255;atlas[off+3]=min(255,round(h*6))
        }
    }
    for(const args of cityBuildings)block(...args)
    for(const v of holdings.filter(v=>!v.placeId))block(v.x,v.bz+20,v.kind%3,7+2*min(2,v.kind),4,4.15)
    for(const x of [-71,-53,-36,38,57,79,99])block(x,341,1,10,8,7)
    for(const x of [-195,-171,-147])block(x,389,0,10,8,7)
    for(const x of [51,72,93,116])block(x,498,2,10,8,7)
    const t=reflectiveBlocks=new T.DataTexture(atlas,1024,1280,T.RGBAFormat)
    t.minFilter=t.magFilter=T.NearestFilter
    t.needsUpdate=true
    return t
}
function reflectExterior(m,kind='glass'){
    const transit=kind==='transit',glass=kind==='glass'||transit||kind==='window',brick=kind==='brick'
    m.customProgramCacheKey=()=>'city-glazing-v14-'+kind
    m.onBeforeCompile=shader=>{
        surfaceMaps(shader)
        shader.uniforms.neighbours={value:blockTexture()}
        shader.uniforms.glassSky={value:districtMap('skydome')}
        shader.uniforms.sunVec={value:sunVector}
        shader.uniforms.carImage=carImage;shader.uniforms.carTint=carTint;shader.uniforms.carSize=carSize
        shader.vertexShader='varying vec3 paneWorld, paneNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            paneWorld=(modelMatrix*vec4(position,1.)).xyz;
            paneNormal=normalize(mat3(modelMatrix)*normal);`)
        shader.fragmentShader=`varying vec3 paneWorld,paneNormal;
        uniform sampler2D neighbours,glassSky;
        uniform vec3 sunVec,carTint,carSize;
        uniform vec4 carImage;
        `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 P=paneWorld;
        vec3 N=normalize(paneNormal);
        vec3 viewDir=normalize(P-cameraPosition);
        vec2 facePos=vec2(dot(P,vec3(N.z,0.,-N.x)),P.y);
        vec4 grit=texture2D(relief,facePos*.61);
        vec4 streak=texture2D(relief,facePos*vec2(.45,.051));
        vec3 R=reflect(viewDir,N);
        float nearby=1.-smoothstep(25.,83.,length(P-cameraPosition));
        float edge=pow(1.-clamp(abs(dot(viewDir,N)),0.,1.),3.);
        vec2 st=vec2(atan(R.x,-R.z)*.15915494+.5,asin(clamp(R.y,-1.,1.))*.31830989+.5);
        vec3 env=texture2D(glassSky,st).rgb;
        float sun=max(dot(R,sunVec),0.);
        float cloud=smoothstep(-.068,.022,R.y);
        vec3 street=mix(vec3(.087,.077,.064),vec3(.183,.223,.261),pow(1.-abs(R.y),3.));
        env=mix(street,env,cloud);
        ${glass?`
        // Test actual neighbouring masses in the reflected direction, then refine the first hit.
        vec3 rayOrigin=P+N*1.22;
        float hit=0.;
        vec4 mass=vec4(0.);
        for(int i=1;i<=8;i++){
            float stepD=float(i)*9.;
            vec3 q=rayOrigin+stepD*R;
            vec4 value=texture2D(neighbours,(q.xz+vec2(683.,714.))/vec2(1024.,1280.));
            if(q.y>0. && q.y<value.a*42.5){hit=stepD;mass=value;break;}
        }
        if(hit>0.){
            float delta=4.5;
            for(int i=0;i<3;i++){
                vec3 candidate=rayOrigin+R*(hit-delta);
                float y=texture2D(neighbours,(candidate.xz+vec2(683.,714.))/vec2(1024.,1280.)).a*42.5;
                if(candidate.y>0. && candidate.y<y) hit-=delta;
                delta*=.5;
            }
            vec3 q=rayOrigin+R*hit;
            float u=(abs(N.x)>.6?q.z:q.x);
            vec2 tile=vec2(u/3.39,q.y/3.24);
            vec2 cell=abs(fract(tile)-.5);
            vec2 pane=1.-smoothstep(vec2(.284,.24),vec2(.34,.308),cell);
            float lamp=step(.73,fract(sin(dot(floor(tile),vec2(8.325,7.353)))*897.291));
            vec3 masonry=mass.rgb*mass.rgb*vec3(.656,.691,.702);
            vec3 windowColor=mix(vec3(.076,.124,.163),vec3(1.,.616,.213),lamp);
            vec3 mirror=mix(masonry,windowColor,pane.x*pane.y);
            mirror+=.132*smoothstep(.452,.49,cell.y);
            env=mix(mirror,env,.143+hit*.002);
            sun*=.24;
        }
        env=env*vec3(.874,1.012,1.099)+vec3(1.,.58,.266)*(2.18*pow(sun,71.)+4.4*pow(sun,836.));
        vec2 rel=carImage.xy-P.xz;
        if(dot(rel,rel)<900.){
            mat2 rot=mat2(carImage.z,carImage.w,-carImage.w,carImage.z);
            vec2 ray=rot*R.xz;
            vec2 aim=rot*rel;
            vec2 invRay=sign(ray)/max(abs(ray),vec2(.001));
            vec2 sideA=(aim-carSize.xy)*invRay,sideB=(aim+carSize.xy)*invRay;
            vec2 nearT=min(sideA,sideB),farT=max(sideA,sideB);
            float t=max(nearT.x,nearT.y);
            float height=P.y+t*R.y;
            if(t>.02&&t<min(farT.x,farT.y)&&height>.11&&height<carSize.z){
                float band=height/carSize.z;
                env=band>.64?vec3(.041,.094,.141):carTint*(.217+.845*band);
                env+=vec3(.73,.581,.348)*smoothstep(.0,.046,.046-abs(band-.633));
            }
        }
        float trim=0.;
        ${kind==='window'?`
        // The frame stays still while the room behind it shifts as the viewer moves.
        vec2 paneUV=fract(vMapUv*4.);
        vec2 inset=min(paneUV,1.-paneUV);
        float margin=min(inset.x,inset.y);
        vec2 slope=vec2(dot(viewDir,vec3(N.z,0.,-N.x)),viewDir.y);
        vec2 interior=clamp(paneUV+.17*slope*nearby,vec2(.049),vec2(.951));
        vec2 at=(floor(vMapUv*4.)+interior)*.25;
        float rim=smoothstep(.036,.103,margin);
        vec3 back=texture2D(map,at).rgb;
        outgoingLight=mix(outgoingLight,back,rim*.92*nearby);
        outgoingLight*=.6+.4*smoothstep(.04,.21,margin);
        trim=1.-smoothstep(.027,.059,margin);
        float lip=(1.-smoothstep(.001,.009,abs(margin-.053)))*nearby;
        outgoingLight+=lip*vec3(.11,.119,.122);
        `:''}
        float room=smoothstep(.29,.83,outgoingLight.r)*smoothstep(.047,.354,outgoingLight.r-outgoingLight.b);
        float film=(.93+.122*grit.b+.07*(streak.b-.5));
        float factor=(.579+.337*edge)*(1.-room*.56)*film*(1.-.77*trim);
        ${transit?'factor*=.56;':''}
        env=env/(1.+max(vec3(0.),env-.63)*.71);
        outgoingLight=mix(outgoingLight*vec3(.862,.914,.99),env,factor);
        outgoingLight*=mix(vec3(.94,1.,1.031),vec3(1.),room);
        outgoingLight*=1.-.141*nearby*smoothstep(.55,.93,streak.b);
        `:`
        // A world-scale baked patina layer combines with the UV seams in the masonry.
        vec2 pattern=vMapUv*${brick?'vec2(16.,40.)':'vec2(4.,8.)'};
        ${brick?'pattern.x+=mod(floor(pattern.y),2.)*.5;':''}
        vec2 gap=min(fract(pattern),1.-fract(pattern));
        vec2 size=fwidth(pattern);
        float seam=min(gap.x*${brick?'2.5':'2.'},gap.y);
        float visibility=1.-smoothstep(.068,.27,size.y);
        float recess=1.-smoothstep(.002,${brick?'.113':'.036'}+.45*size.y,seam);
        vec2 bevel=(vec2(1.)-smoothstep(vec2(.005),vec2(${brick?'.088':'.041'})+size*.45,gap))*sign(.5-fract(pattern));
        float facing=max(.0,dot(N,sunVec));
        float low=1.-smoothstep(.12,2.52,P.y);
        float runoff=streak.b*.61+.39*grit.b;
        float damp=(.08+.39*runoff)*low+.153*smoothstep(.51,.89,runoff);
        float course=fract((P.y-.26)/3.18);
        float ledge=1.-smoothstep(.0,.147,1.-course);
        vec3 patina=mix(vec3(.933,.894,.817),vec3(1.063,1.04,1.018),grit.b);
        float tooth=1.+nearby*(grit.g-.5)*${brick?'.395':'.236'};
        float reliefEdge=visibility*(.22*(-bevel.y+bevel.x*.39)-recess*.24);
        outgoingLight*=patina*(1.-damp)*(1.-.147*ledge)*max(.25,tooth+reliefEdge);
        float gloss=${brick?'.043':'.118'}*(.46+.76*streak.b);
        vec3 glossLight=env*(.53+edge*1.25)+vec3(1.,.586,.24)*facing*(1.9*pow(sun,19.)+1.55*pow(sun,95.));
        outgoingLight=outgoingLight*(1.-gloss*.43)+glossLight*gloss*(1.-damp);
        `}
        #include <opaque_fragment>`)
    }
    return m
}

const rankNeeds={courier:1,pizza:1,taxi:2,mechanic:2,bus:3,computer:3,fire:4,power:4,rail:5,signal:5,police:6,crane:7,lift:8,drone:9,truck:10}
const xpValues={courier:100,pizza:100,computer:110,signal:125,mechanic:105,power:115,taxi:55,bus:95,fire:115,police:125,crane:130,lift:135,drone:110,rail:140,truck:160,side:65,stream:45}
account.xp=demoVersion?900:clip(floor(Number(account.xp)||0),0,900)
const rank=()=>1+floor(account.xp/100)
const rankInfo=()=>demoVersion?'ТЕСТ · УР. 10':rank()===10?'Ур. 10 · Макс.':'Ур. '+rank()+' · '+account.xp%100+'/100'
const canWork=id=>!(rankNeeds[id]>rank())
function earnXP(type){
    const was=rank(),prevXP=account.xp
    account.xp=min(900,account.xp+xpValues[type])
    const gain=account.xp-prevXP
    if(rank()>was){
        const jobs=Object.keys(rankNeeds).filter(k=>rankNeeds[k]===rank()).map(k=>spot(k).name)
        account.levelNote='Уровень '+rank()+(jobs.length?' · '+jobs.join(' и '):'')
    }
    return gain
}
function levelNotice(){
    if(!account.levelNote)return
    const note=account.levelNote;delete account.levelNote;save()
    notify(note)
}
function careerMenu(id=''){
    const rows=Object.entries(rankNeeds).map(([job,n])=>{
        const a=spot(job)
        return '<div class="milestone '+(canWork(job)?'ready':'')+'">'+icon(a.icon)+'<b>'+a.name+'</b><span>'+(canWork(job)?'Открыто':'Уровень '+n)+'</span></div>'
    }).join('')
    const title=id?spot(id).name+' · с '+rankNeeds[id]+' уровня':'Карьера'
    openMenu('career','<div class="row"><small>Город смен</small><b class="earned">'+rankInfo()+'</b></div><h2>'+title+'</h2>'+
        '<div class="rankTrack"><i style="width:'+100*account.xp/900+'%"></i></div><div class="milestones">'+rows+'</div>'+
        (rank()<10?'<p>Каждые 100 очков опыта дают уровень. За доставку или смену в пиццерии +100, за сборку ПК +110, за диспетчерскую смену +125, за побочное задание +65, за такси +55, за ремонт +105, за электросеть +115, за эфир +45, за автобус +95, за пожар +115, за патруль +125, за рейс на поезде +140, за кран +130, за погрузчик +135, за фотосъёмку +110.</p>':'<p>Все профессии открыты.'+(demoVersion?' Прогресс тестовой версии хранится отдельно.':'')+'</p>')+
        '<div class="pair">'+btn('resume','Закрыть')+btn('jobMap','Карта работ','yellow')+'</div>')
}
function checkJob(id){
    if(canWork(id))return true
    careerMenu(id)
    return false
}

// A small online logistic model learns which offers the player accepts.
// Randomised utility and recent-route exclusions retain variety even after many shifts.
cabLog.weights??=[0,0,0,0,0]
cabLog.recent??=[]
account.sideRecent??=[]
const stops=()=>cabStops.map(([x,z,name],id)=>({x,z,name,id}))
function weightedChoice(candidates,score){
    let best=-Infinity,choice
    for(const o of candidates){
        const n=score(o)-Math.log(-Math.log(clip(Math.random(),1e-8,.99999999)))
        if(n>best){best=n;choice=o}
    }
    return choice
}
function modelScore(x){
    return x.reduce((s,n,i)=>s+n*cabLog.weights[i],0)
}
function recordChoice(chosen){
    for(const offer of dispatchOrders){
        const probability=1/(1+exp(-modelScore(offer.features)))
        const delta=(offer===chosen?1:0)-probability
        offer.features.forEach((v,i)=>cabLog.weights[i]=clip(cabLog.weights[i]*.995+.14*v*delta,-1.45,1.45))
    }
    cabLog.recent=[chosen.pair,...cabLog.recent].slice(0,12)
    save()
}
function meter(len,van){
    const base=clip(round(len*7),0,7000)
    const upgrade=van?round(base*.4):0
    return {base,upgrade,fee:base+upgrade}
}
function newOrders(){
    const me=mode==='home'?spot('home'):walker,used=new Set(),riders=new Set()
    const previous=dispatchOrders.map(o=>o.pair)
    const list=stops().map(a=>({...a,toStart:cabDistance(me,a)}))
    const result=[]
    for(let i=0;i<3;i++){
        const available=list.filter(a=>!used.has(a.id)&&a.toStart>23)
        // The third offer can be a rare north–south express. Keep the two local offers.
        const express=i===2&&Math.random()<.24
        const start=weightedChoice(available,v=>-v.toStart/[52,92,155][i]+(v.id<6?.2:0)+(express&&abs(v.z-75)>368?4.7:0))
        used.add(start.id)
        const options=[]
        for(const v of list){
            if(used.has(v.id)||dist(v,start)<112)continue
            const pair=start.id+'>'+v.id
            if(previous.includes(pair)||cabLog.recent.includes(pair))continue
            const len=cabDistance(start,v),r=len/980
            const features=[1,r*2-1,-start.toStart/460,Number(v.z>255),Number(abs(v.x)+abs(v.z)<122)]
            const score=modelScore(features)-abs(len-(express?1010:[204,405,680][i]))/(express?57:131)
            options.push({pair,len,features,score,v})
        }
        const {pair,len,features,v:end}=weightedChoice(options,o=>o.score)
        used.add(end.id)
        const rider=weightedChoice(cabNames.map((_,j)=>j).filter(j=>!riders.has(j)),()=>0)
        riders.add(rider)
        result.push({name:cabNames[rider],skin:rider%3,...meter(len,account.motor===2),pair,len,features,
          toStart:start.toStart,limit:ceil(22+len/6.7),steps:[[start.x,start.z,start.name,'Посадить пассажира'],[end.x,end.z,end.name,'Высадить пассажира']]})
    }
    return result
}
function sideRoute(id,actions){
    const choices=stops(),picked=[]
    let origin=walker
    const n=actions?actions.length:[2,3,1][id]
    for(let i=0;i<n;i++){
        let eligible=choices.filter(v=>!account.sideRecent.includes(v.id)&&!picked.includes(v)&&dist(v,origin)>(id===2?157:108))
        if(!eligible.length)eligible=choices.filter(v=>!picked.includes(v)&&dist(v,origin)>105)
        const next=weightedChoice(eligible,v=>-abs(dist(v,origin)-(id===1?258:290))/117)
        picked.push(next);origin=next
    }
    account.sideRecent=[...picked.map(v=>v.id),...account.sideRecent].slice(0,7)
    save()
    return picked.map((v,k)=>[v.x,v.z,v.name,actions?actions[k]:id===2?'Помочь водителю':id===1?'':k?'Высадить пассажира':'Посадить пассажира'])
}

const busSpec={title:'Городской автобус',d:4.65,w:1.248,cap:69,turn:4.23,acc:3.36,color:0x00a4a1}
const motorSpec=()=>auto.id===BUS_ID?busSpec:auto.id>BUS_ID?serviceSpecs[auto.id-BUS_ID-1]:models[auto.id]
const busLines=[
 {num:'12',name:'Через центр',fare:3900,stops:[7,0,1,3,28],tint:0x009b94},
 {num:'24',name:'Вдоль реки',fare:5900,stops:[17,24,18,8,3,10,26],tint:0xd54d28},
 {num:'51',name:'К озеру',fare:7800,stops:[6,2,12,13,21,22,20],tint:0x3271c1},
 {num:'68',name:'Запад — Север',fare:9600,stops:[11,29,30,31,32,33,34,37,40],tint:0x6854bb}
]
const busDepot={x:-179,z:-114}
account.bus??={runs:0,income:0,people:0}
paths.bus='<rect x="4" y="2" width="16" height="17" rx="3"/><path d="M4 12h16M4 6h16M7 15h1m8 0h1M7 19v3m10-3v3"/>'
spots.push({id:'bus',...busDepot,yaw:pi/2,icon:'bus',name:'Автобус',place:'Северный автопарк',color:'#69ded0',act:'Выбрать линию',info:'Веди городской автобус. Останавливайся у каждой метки и открывай двери. Оплата после конечной.',pay:'3 900–9 600 ₽ + премия'})
const busFleet=[]
function depotStand(s){
    const g=group(s,busDepot.x,.108,busDepot.z,-pi/2)
    for(let k of [-1,1]){
        tube(g,iron,k*2.7,1.66,0,.097,3.32)
        box(g,shine(0xffe6be),k*2.7,2.52,0,.238,.076,.24)
    }
    box(g,0x263344,0,3.29,-.8,6.42,.264,3.055)
    label(g,'АВТОПАРК   ·   СЕВЕРНЫЙ',0,3.382,.743,6.41,.84,'#00585b','#e2fcef')
    box(g,0x293f4c,0,1.495,-1.23,5.977,3,.32)
    for(let [i,line] of busLines.entries())label(g,line.num+'   '+line.name.toUpperCase(),0,2.219-i*.58,-1.035,4.729,.544,'#081e2f','#ffce60')
    solid(g,0,-1.24,6.06,.53)
    bake(g)
}
const transitGlass=new Map()
function busPane(style){
    if(transitGlass.has(style))return transitGlass.get(style)
    const pane=reflectExterior(canvasMat(512,320,(g,w,h)=>{
        const grad=g.createLinearGradient(0,0,0,h)
        grad.addColorStop(0,'#274458');grad.addColorStop(.38,'#445765');grad.addColorStop(.97,'#0c1820')
        g.fillStyle=grad;g.fillRect(0,0,w,h)
        g.fillStyle='#192532';g.fillRect(0,0,w,14)
        g.fillStyle='#c7d7c9';g.fillRect(35,21,441,4)
        g.fillStyle='#a98843'
        for(const x of [49,446]){
            g.fillRect(x,27,5,h)
            if(style==='salon'){
                g.fillRect(x+48,24,5,39)
                g.strokeStyle='#e2b464';g.lineWidth=4;g.beginPath();g.arc(x+51,72,13,0,tau);g.stroke()
            }
        }
        g.fillStyle='#101e29'
        for(const x of style==='front'?[323]:[41,279]){
            g.beginPath();g.roundRect(x,175,166,190,28);g.fill()
            g.fillStyle='#293949';g.fillRect(x+24,181,119,8);g.fillStyle='#101e29'
        }
        if(style==='front'){
            g.fillStyle='#192733';g.beginPath();g.arc(399,135,31,0,tau);g.fill()
            g.beginPath();g.roundRect(335,162,136,135,44);g.fill()
            g.fillStyle='#101820';g.fillRect(0,264,w,56)
            g.strokeStyle='#080e10';g.lineWidth=12;g.beginPath();g.ellipse(391,250,57,38,0,0,tau);g.stroke()
        }
        g.fillStyle='#091824';g.fillRect(0,h-11,w,11)
    }),'transit')
    transitGlass.set(style,pane);return pane
}
function makeBus(line){
    const o=new T.Group(),shell=group(o),skin=group(shell),wheels=[],doors=[]
    const c=line.tint,black=0x142331,light=0xf0f0d7,band=0x30414d
    box(skin,c,0,1.59,0,2.405,2.536,9.12)
    box(skin,black,0,2.078,0,2.431,1.534,9.169)
    box(skin,light,0,2.922,0,2.392,.188,9.093)
    box(skin,0xbec5bf,0,3.135,.011,1.827,.264,3.49)
    for(let i=0;i<13;i++)box(skin,0x687278,0,3.271,(i-6)*.23,1.586,.016,.078)
    for(let k of [-1,1]){
        box(skin,0x2d3b46,0,.41,k*4.583,2.424,.246,.136)
        box(skin,0xf1ad37,0,.593,k*4.602,.513,.126,.041)
        box(skin,light,k*1.217,1.181,0,.017,.155,9.08)
        box(skin,0xf6b325,k*1.229,1.052,0,.02,.079,9.071)
        box(skin,black,k*1.221,.394,0,.032,.118,9.078)
        for(let i=0;i<7;i++){
            const z=-3.912+i*1.304
            if(k===1&&(i===0||i===4))continue
            const f=group(skin,k*1.221,2.084,z,k*pi/2)
            face(f,busPane('salon'),0,0,.01,1.223,1.353)
            box(f,band,0,.395,.035,1.25,.04,.034)
            box(f,band,.598,0,.044,.036,1.354,.044)
            if(i%2===1)box(f,0x172b33,0,-1.232,.013,1.081,.044,.018)
        }
        for(const z of [-2.8,2.832]){
            const hub=group(o,k*1.177,.456,z),rim=group(hub)
            tube(rim,0x1c2429,0,0,0,.459,.208,.459,32,0,pi/2)
            tube(rim,0x8c9395,k*.12,0,0,.287,.056,.287,24,0,pi/2)
            tube(rim,0x394550,k*.153,0,0,.164,.063,.164,20,0,pi/2)
            for(let i=0;i<8;i++)ball(rim,0xc0c4bd,k*.155,.217*sin(i*pi/4),.217*cos(i*pi/4),.026,.041,.041,0)
            bake(rim);wheels.push({hub,rim,r:.459,front:z<0})
        }
        box(skin,0x132331,k*1.005,.91,4.587,.238,.664,.066)
        for(let i=0;i<3;i++)box(skin,shine(i===2?0xffab2b:0xfe2814),k*1.007,.708+.193*i,4.628,.177,.138,.022)
        box(skin,shine(0xfffee7),k*.938,.769,-4.592,.472,.18,.057)
        rod(skin,black,[k*1.16,2.679,-4.37],[k*1.464,2.602,-4.707],.035)
        box(skin,0x212f35,k*1.461,2.4,-4.71,.167,.46,.133)
        box(skin,shine(0xf3371e),k*.969,2.925,4.561,.266,.086,.036)
        for(let i=0;i<6;i++)box(skin,shine(0xffaf39),k*1.244,.598,-4+i*1.568,.037,.067,.14)
    }
    for(const k of [-1,1]){
        for(const z of [-2.8,2.832])for(let n=0;n<11;n++){
            const arc=(n+.5)*pi/11
            box(skin,0x243241,k*1.249,.452+.488*sin(arc),z+.488*cos(arc),.057,.069,.151,0,arc)
        }
        for(let i=0;i<6;i++)box(skin,band,k*1.239,.681+.043*i,3.911,.028,.018,.89)
        for(let i=0;i<4;i++)box(skin,0xecc563,k*1.174,2.954,-4.333+i*2.9,.062,.047,.097)
        label(skin,line.num+'   '+line.name.toUpperCase(),k*1.263,2.586,-2.62,1.223,.281,'#11212a','#ffc153',k*pi/2)
    }
    for(let k of [-1,1]){
        const end=group(skin,0,0,k*4.609,k<0?pi:0)
        face(end,busPane(k<0?'front':'rear'),0,k<0?1.77:1.891,.014,2.27,k<0?1.303:.947)
        label(end,'А 0'+line.num+' МС 77',0,.572,.063,.514,.118,'#edf0da','#1a2636')
        if(k<0)for(const x of [-.54,.54]){
            rod(end,black,[x-.41,1.107,.046],[x+.11,1.36,.052],.017)
            rod(end,black,[x-.274,1.234,.065],[x+.43,1.46,.065],.021)
            box(end,black,x,.906,.02,.992,.048,.036)
        }
        label(end,line.num+'   '+line.name.toUpperCase(),0,2.621,.037,2.237,.383,'#11212a','#ffc153')
        box(end,black,0,1.87,.041,.06,1.083,.062)
    }
    label(skin,'ГОРОД СМЕН',0,1.259,4.614,1.19,.166,'#123b49','#ffffff')
    for(let i=0;i<7;i++)box(skin,black,0,.714+.062*i,4.619,1.57,.026,.046)
    for(const z of [-3.91,1.304])for(const k of [-1,1]){
        const start=z+k*.306,d=group(shell,1.263,1.46,start,pi/2)
        box(d,black,0,0,0,.613,2.149,.066)
        face(d,busPane('door'),0,.334,.041,.551,1.278)
        box(d,0xffcb43,-k*.246,-.231,.045,.036,1.359,.03)
        doors.push({d:bake(d),start,k})
    }
    shadow(skin,0,0,4.336,12.76,.032)
    shadow(skin,0,0,3.671,10.168,.041)
    bake(skin);o.traverse(o=>{o.castShadow=false})
    return {o,shell,wheels,doors}
}
function busMenu(){
    if(!checkJob('bus'))return
    if(task?.id===4){
        openMenu('dispatch','<h2>Маршрут № '+task.line.num+'</h2><p>'+task.steps.map((v,i)=>i===task.stage?'<b class="earned">'+v[2]+'</b>':v[2]).join(' → ')+'</p>'+
        row('В салоне',task.people+' чел.')+btn('resume','Продолжить','yellow')+btn('cancelTask','Завершить без оплаты'))
        return
    }
    if(driving||task)return
    openMenu('dispatch','<div class="dispatchHead"><h2>Автопарк</h2><b>Ур. '+rank()+'</b></div>'+
        row('Рейсы · '+account.bus.runs,'Перевезено · '+account.bus.people)+
        '<div class="orderList">'+busLines.map((l,i)=>btn('lineBus'+i,'<span class="personIcon">'+l.num+'</span><span class="cabTrip"><strong>'+l.name+'</strong><span>'+l.stops.length+' остановок · до '+cabStops[l.stops.at(-1)][2]+'</span></span><b>'+rub(l.fare)+'</b>','fare')).join('')+'</div>'+
        '<p>Остановись у каждой метки и нажми E или «Открыть двери». Подожди посадку. За рейс без столкновений +15%.</p>'+btn('resume','Закрыть'))
}
function runBus(id){
    if(overlay!=='dispatch'||driving||task||!checkJob('bus'))return
    const line=busLines[id]
    enterStreet('bus',true)
    const body=busFleet[id]??=makeBus(line)
    auto.body?.o.removeFromParent()
    parkedCar=null;auto.id=BUS_ID;auto.body=body;boulevard.add(body.o)
    driving=walker.auto=true;driveView=0;orbit=0
    busSpec.color=line.tint
    const steps=line.stops.map(i=>[...cabStops[i],'Открыть двери'])
    task={id:4,line,steps,stage:0,damage:0,seconds:0,waiting:0,people:0,boarded:0}
    destination=null;resetCar();markTask();closeMenu();driveCamera()
    notify('Маршрут № '+line.num+' · '+steps[0][2])
}
function animateDoors(amount){
    for(const {d,start,k} of auto.body.doors){d.position.z=start+amount*.568*k;d.position.x=1.264+amount*.075}
}
function busStop(){
    if(task.waiting)return
    auto.speed=auto.acc=walker.speed=0
    task.waiting=2.4;tone(595,.14)
    // Only animate boarding when the kerb and the passenger doors actually line up.
    auto.body.o.updateWorldMatrix(true,false)
    taskMarker.updateWorldMatrix(true,false)
    const door=taskMarker.worldToLocal(auto.body.o.localToWorld(v3(1.13,.37,1.304)))
    const frontDoor=taskMarker.worldToLocal(auto.body.o.localToWorld(v3(1.13,.37,-3.91)))
    for(const guest of taskMarker.userData.queue||[]){
        guest.end=guest.start.distanceTo(door)<guest.start.distanceTo(frontDoor)?door:frontDoor
        guest.near=guest.start.distanceTo(guest.end)<5.2&&guest.start.z*guest.end.z>0
    }
    const terminal=task.stage===task.steps.length-1
    const off=terminal?task.people:floor(task.people*(.21+Math.random()*.49))
    const on=terminal?0:min(36-task.people+off,3+floor(Math.random()*7))
    task.people+=on-off;task.boarded+=on
    task.message=terminal?'Конечная · вышли '+off:'Вошли '+on+' · вышли '+off
    notify(task.message)
}
function busDwell(dt){
    task.waiting=max(0,task.waiting-dt)
    animateDoors(clip(min(2.4-task.waiting,task.waiting)*2.65,0,1))
    for(const passenger of taskMarker.userData.queue||[]){
        const t=clip((1.96-task.waiting-passenger.delay)*1.24,0,1)
        if(passenger.person)perform(passenger.person,2.4-task.waiting,'idle',false,0,passenger.near?1:0)
        if(!passenger.near){passenger.p.visible=t<.97;continue}
        passenger.p.position.lerpVectors(passenger.start,passenger.end,t*t*(3-2*t))
        passenger.p.position.y=.045+.036*abs(sin(t*pi*4))+.345*t*t
        passenger.p.visible=t<.97
    }
    if(task.waiting)return
    if(task.plot)return finishLeg()
    if(task.stage===task.steps.length-1){endBus(true);return}
    task.stage++;markTask();tone(733)
    notify('Следующая · '+driveTarget().name)
}
function endBus(done){
    const trip=task
    animateDoors(0);auto.body.o.removeFromParent()
    auto.id=-1;auto.body=null
    task=null;markTask();unseat();clearControls()
    for(let d of [2.4,-2.4,1.4,-1.4]){
        const x=walker.x+cos(walker.yaw)*d,z=walker.z+sin(walker.yaw)*d
        if(!blockedCity(x,z,.29)&&!boulevard.userData.impacts.onFoot(x,z,.29)&&!courier.driverNear(x,z)){walker.x=x;walker.z=z;break}
    }
    closeMenu()
    if(!done){notify('Рейс отменён');return}
    const bonus=trip.damage?0:round(trip.line.fare*.15),total=trip.line.fare+bonus
    account.bus.runs++;account.bus.people+=trip.boarded;account.bus.income+=total;account.cash+=total
    const xp=earnXP('bus')
    save();tone(830)
    openMenu('reward','<small>Рейс № '+trip.line.num+' завершён</small><h2>'+trip.line.name+'</h2>'+
        row('Пассажиров',trip.boarded)+row('За маршрут',rub(trip.line.fare))+row('Премия',rub(bonus))+
        (xp?row('Опыт','+'+xp):'')+row('Итого','+'+rub(total),'earned')+
        btn('busWork','Ещё один рейс','yellow')+btn('resume','В город'))
}
function busCommand(code){
    if(!['home','street'].includes(mode))return false
    if(code==='busWork')busMenu()
    else if(/^lineBus[0123]$/.test(code))runBus(+code.slice(-1))
    else if(task?.id===4&&code==='cancelTask')endBus(false)
    else return false
    return true
}

// Addresses are shared by the entrance, GPS, agency catalogue and the building model.
const detached=[
 ['Причал','Портовая, 7',-437,232,pi,95000,0xad7550,0x354854,'Дом у старого порта с камином, деревянными балками и крытой верандой.'],
 ['Белый кедр','Берёзовая, 12',-493,-392,0,240000,0xe1caaa,0x406462,'Загородный дом с библиотекой, высокой крышей и террасой.'],
 ['Линия света','Парковая, 21',-169,112,0,490000,0xaf745c,0x344351,'Кирпичный дом с музыкальной гостиной, навесом и садом.'],
 ['Панорама','Яхтенная, 4',183,-528,0,1050000,0xf5ebd6,0x303743,'Вилла с панорамными окнами, бассейном и домашним кинотеатром.']
]
for(const [n,[name,place,x,bz,yaw,price,wall,roof,desc]] of detached.entries()){
    realty.push({name,place,x,bz,z:bz+9*cos(yaw),yaw,price,wall,roof,desc,house:n+1})
}
while(account.estate.length<realty.length)account.estate.push(false)
if(!realty[account.residence]||!account.estate[account.residence])account.residence=0
for(const [i,a] of realty.entries())spots.push({id:'lot'+i,estate:i,x:a.x,z:a.z,yaw:a.yaw,icon:'home',name:a.name,place:a.place,color:'#ffafd2',act:'Осмотреть жильё',info:a.desc,pay:a.price?rub(a.price):'В собственности'})
Object.assign(spot('cars'),{x:-377,z:-277,yaw:0,place:'Мотор · Западное шоссе'})
Object.assign(spot('agent'),{x:215,z:20,yaw:pi,place:'Ключи · Набережная',info:'Осмотри три квартиры и четыре отдельных дома. Здесь можно купить жильё и выбрать, где просыпаться.',pay:'7 вариантов жилья'})
Object.assign(spot('truck'),{x:-509,z:-169,yaw:0,place:'Автобаза · Литейная'})
Object.assign(spot('taxi'),{x:163,z:-280,yaw:0,place:'Таксопарк · Восточный район'})
// Lines 12, 24 and 51 still serve the old central stops after the businesses moved.
for(const [id,title] of [[1,'Городской сквер'],[2,'Улица Мира'],[3,'Галерея']]){
    const central=cabStops.push([cabStops[id][0],cabStops[id][1],title])-1
    for(const route of busLines)route.stops=route.stops.map(n=>n===id?central:n)
}
Object.assign(cabStops[1],{0:-509,1:-156})
Object.assign(cabStops[2],{0:216,1:9})
Object.assign(cabStops[3],{0:-377,1:-266})
Object.assign(cabStops[15],{0:163,1:-273})
for(const i of [1,2,3,15])[cabStops[i][0],cabStops[i][1]]=laneStop(...cabStops[i])
for(const a of realty.slice(3))cabStops.push([...laneStop(a.x,a.z),a.place])
// The old residential lots remain in the street plan, except the ones actually replaced.
for(const [x,z,height,width,depth] of [[-377,-296,22,33,33],[215,36,6,23,19],[-509,-184,7,27,17],[-329,-52,9,24,17],[51,-392,8,26,17],...detached.map(a=>[a[2],a[3],6,16,13])]){
    const n=cityLots.findIndex(a=>a[0]===x&&a[1]===z)
    if(n===-1)throw Error('Missing plot '+x+' '+z)
    const lot=cityLots.splice(n,1)[0]
    lot.splice(3,3,width,depth,height)
}
function shopDisplay(g,i){
    for(let n=0;n<3;n++){
        const x=.44+n*.61
        if(i===8){
            for(let k=0;k<4;k++)ball(g,k%2?0xc47733:0xffba57,x,1.197+k*.074,-.043,.292,.077,.19,1)
        }else if(i===9)pot(g,x,1.123,-.124,.73,0x783635,true)
        else if(i===10){
            for(let j=0;j<5;j++)box(g,pick([0x588798,0xe5a34f,0xaf4b36,0x7d7e5a],j+n),x+j*.087,1.34,.04,.081,.43,.251)
        }else if(i===11){
            ball(g,[0xd66524,0xfdeac2,0xa2c553][n],x,1.341,-.016,.218,.218,.218,2)
            tube(g,ink,x,1.136,-.016,.171,.033)
        }else if(i===12){
            box(g,ink,x,1.298,0,.427,.32,.2)
            tube(g,iron,x,1.291,.145,.124,.166,.144,16,pi/2)
            tube(g,0x213a59,x,1.291,.232,.085,.011,.085,18,pi/2)
        }else{
            box(g,ink,x,1.321,.01,.383,.442,.053)
            box(g,shine([0x4681aa,0x4ab7b4,0xe68347][n]),x,1.33,.039,.334,.376,.01)
        }
    }
}
function homeExterior(s,h){
    const g=group(s,h.x,0,h.bz,h.yaw),n=h.house-1
    g.userData.store=true
    const modern=n>=2,w=[12.6,14.4,13.4,16.4][n],H=modern?4.7:4.08,ink2=h.roof
    box(g,h.wall,0,H/2,0,w,H,12.4)
    solid(g,0,0,w,12.44)
    box(g,0x928879,0,.249,0,w+.34,.51,12.71)
    for(let k=0;k<4;k++){
        const a=group(g,0,0,0,k*pi/2),z=(k%2?w:12.4)/2,L=(k%2?12.4:w)
        cladding(a,h.wall,L,H,z+.014,n===2)
        for(let side of [-1,1]){
            const x=side*L*.277
            const width=modern?L*.323:2.807
            glassFront(a,x,2.1,z+.056,width,modern?2.99:2.23,true,true)
            for(let j of [-1,0,1])box(a,ink2,x+j*width*.5,2.124,z+.126,.091,modern?3.11:2.35,.116)
            box(a,linen,x,modern?.63:.94,z+.159,width+.293,.14,.319)
            box(a,ink2,side*(L/2-.155),H/2,z+.036,.272,H,.183)
        }
    }
    if(!modern){
        for(let k of [-1,1]){
            box(g,ink2,k*w*.261,H+1.39,0,w*.595,.32,13.87,0,0,k*-.412)
            for(let j=-10;j<=10;j++)box(g,iron,k*w*.261,H+1.56,j*.659,w*.596,.056,.055,0,0,k*-.412)
            for(let j=0;j<13;j++)box(g,h.wall,0,H+.123+j*.219,k*6.166,max(.13,w-j*1.04),.232,.177)
        }
        for(let j=0;j<12;j++){
            const len=max(.14,w-(j+1)*1.028)
            box(g,n===0?0x935b39:0xb19675,0,H+.124+j*.219,6.273,len,.202,.045)
        }
        box(g,ink2,0,H+1.23,6.348,1.56,1.626,.158)
        glassFront(g,0,H+1.23,6.441,1.355,1.426,true)
        box(g,linen,0,H+1.23,6.469,.068,1.446,.07)
        box(g,linen,0,H+1.23,6.471,1.46,.06,.073)
        box(g,0x856659,-3.93,H+.63,-1.232,1.1,5,1.04)
        box(g,ink2,-3.93,H+3,-1.232,1.292,.31,1.353)
    }else{
        box(g,ink2,0,H+.132,0,w+1,.336,13.46)
        box(g,linen,0,H+.415,0,w+1.15,.312,13.65)
        for(let i=0;i<8;i++)box(g,oak,-w/2+.24+i*.163,2.39,6.412,.095,4.4,.134)
    }
    box(g,ink2,0,1.73,6.364,2.06,3.094,.129)
    box(g,oak,0,1.676,6.448,1.677,2.83,.106)
    for(let i=0;i<8;i++)box(g,i%2?0x744128:0x64371f,-.723+.206*i,1.676,6.518,.198,2.78,.036)
    glassFront(g,-.405,1.86,6.547,.421,1.943,false)
    box(g,ink2,.601,1.6,6.551,.14,1.084,.049)
    box(g,brass,.602,1.639,6.563,.063,.76,.084)
    box(g,ink2,0,3.48,7.045,5.1,.204,2.169)
    for(let k of [-1,1]){
        box(g,ink2,k*2.21,1.811,7.904,.112,3.528,.121)
        solid(g,k*2.21,7.904,.132,.132)
        box(g,shine(0xffdfac),k*1.36,2.347,6.475,.153,.658,.102)
        pot(g,k*1.73,.207,7.165,1.51,0x855140,true)
        for(let j=0;j<8;j++){
            const z=j*3.1-11,v=sin(j*3.796+k*.671)
            ball(g,0x344c25,k*12.23,.70,z,.99,.738,1.639,1)
            const b=streetAnchor(g,'hedge',k*12.23,-.675,z,.13*v,1,j%2?0x779939:0x66823f)
            b.scale.set(.392,.316+.021*v,.606)
            shadow(g,k*12.23,z,3.8,5.9,.021)
        }
        for(let i=0;i<3;i++){
            const z=8.91+i*2.52
            box(g,ink2,1.881*k,.319,z,.138,.604,.139)
            box(g,shine(0xffcd86),1.881*k,.589,z,.161,.161,.161)
            box(g,ink2,1.881*k,.702,z,.197,.064,.198)
        }
        streetAnchor(g,'tree',k*11.54,.047,-8.51,.7*k,1.34,0x779841)
        solid(g,k*11.54,-8.51,.73,.73)
    }
    label(g,h.place.toUpperCase(),0,3.509,8.15,4.74,.47,'#213a42','#fff5dc')
    box(g,0x433e39,0,.071,10.57,3.2,.127,8.72)
    for(let i=0;i<13;i++)for(let j=0;j<3;j++)
        box(g,pick([0x958a79,0xb4a58c,0xa69985,0xb9ac94],i*3+j),1.052*(j-1),.142,6.61+i*.661,1.032,.073,.639)
    if(n===3){
        box(g,linen,6.831,.126,10.965,7.169,.259,5.704)
        box(g,0x2698b3,6.831,.264,10.965,6.66,.033,5.187)
        solid(g,6.831,10.965,6.66,5.187)
    }else for(let j=0;j<5;j++)box(g,oak,0,.142+j*.001,7.84-j*.306,4.78,.113,.291)
    bake(g)
}
function civicBuilding(s,x,z,id,title,color,fire=false){
    const g=group(s,x,.083,z,id==='agent'?pi:0)
    g.userData.store=true
    const garage=id!=='agent',W=garage?24:21
    box(g,0xd3cabb,0,3.73,0,W,7.42,16.4)
    solid(g,0,0,W,16.45)
    box(g,iron,0,7.468,0,W+.66,.49,17.1)
    for(let i=-5;i<=5;i++)glassFront(g,i*1.924,5.925,8.259,1.569,1.617,i%3===0,true)
    for(const k of [-1,1]){
        if(garage){
            for(let i=0;i<15;i++)box(g,i===10?0x39536a:fire?0xad3328:0x48677f,k*6.8,.21+i*.236,8.365,6.55,.222,.241)
            box(g,shine(0xffe6b1),k*6.8,3.69,8.46,6.53,.129,.19)
        }else glassFront(g,k*5.79,1.934,8.325,7.45,3.39,true,true)
        box(g,iron,k*1.334,1.82,8.322,.213,3.54,.235)
        glassFront(g,k*.616,1.823,8.322,1.16,3.194,false,true)
        box(g,color,k*(W/2-.373),3.7,8.348,.724,7.36,.355)
    }
    box(g,color,0,4.217,8.573,W+.352,1.19,.96)
    label(g,title,0,4.231,9.069,16.26,1.062,'#162d3f','#fcf5dd')
    box(g,0xb8b4a9,0,-.026,13.6,W,.092,10.46)
    for(let j=-5;j<=5;j++)box(g,0xfff1cd,j*2.11,.031,14.58,.116,.017,7.61)
    bake(g)
}
function installDistricts(s){
    for(const h of realty.slice(3))homeExterior(s,h)
    civicBuilding(s,215,36,'agent','КЛЮЧИ     /     НЕДВИЖИМОСТЬ',0x654473)
    civicBuilding(s,-509,-184,'truck','ЛИТЕЙНАЯ     /     АВТОБАЗА',0x96602a)
    civicBuilding(s,-329,-52,'police','02     /     ПОЛИЦИЯ',0x1e5489)
    civicBuilding(s,51,-392,'fire','01     /     ПОЖАРНАЯ ЧАСТЬ',0xb33027,true)
}

paths.police='<path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6"/>'
paths.fire='<path d="M13 2c1 6-7 6-4 12 3-1 5-3 6-6 4 4 6 7 3 11-2 3-10 4-13-1-3-5 1-10 3-11 0 2 1 3 1 3z"/>'
const cityServices={
 police:{name:'Полицейский',place:'Западный отдел',x:-329,z:-37,color:'#7abcff',info:'Выезжай на патрулирование. На двух стоянках сверь номера машин и передай данные диспетчеру.',call:'Проверка номеров',fee:10800,act:'Сверить номер'},
 fire:{name:'Пожарный',place:'Северная часть',x:51,z:-377,color:'#ff9275',info:'Отправляйся на вызовы в двух районах. Остановись у метки и направь струю воды на каждый очаг.',call:'Тушение пожара',fee:9200,act:'Развернуть рукав'}
}
const serviceSpecs=[{...models[1],title:'Патрульная машина',h:1.88,color:0xe9f3f5,mass:2.17,cap:154,acc:7.31},{...models[2],title:'Пожарный фургон',h:2.56,color:0xe02923,mass:3.47,cap:113,acc:5.52}]
const serviceFleet=[]
account.responseLast??={}
for(const [id,a] of Object.entries(cityServices)){
    spots.push({...a,id,service:true,icon:id,yaw:0,act:'Начать смену',pay:rub(a.fee)+' + 20%'})
    account.shifts[id]??=0;account.income[id]??=0
}
function responseVehicle(index){
    const fire=index===1,m=serviceSpecs[index],car=courier.sedan(m.kind,m.color)
    const g=group(car.shell),top=fire?2.585:1.822,len=fire?2.82:1.97
    const stripe=fire?0xfff4e3:0x104a9f
    for(const k of [-1,1]){
        const side=group(g,k*(fire?1.091:.977),fire?1.026:.91,0,k*pi/2)
        box(side,stripe,0,0,0,len*1.76,.198,.034)
        label(side,fire?'01    ПОЖАРНАЯ    ЧАСТЬ':'ПОЛИЦИЯ   •   02',0,.003,.022,fire?3.02:1.826,.184,fire?'#f5f3ee':'#16499c',fire?'#b1161b':'#ffffff')
        if(fire){
            for(let i=0;i<2;i++)box(g,iron,k*.632,top+.033,i*2.7-1.6,.089,.256,.124)
            box(g,0xe4ddba,k*.632,top+.183,-.422,.089,.081,3.98)
            if(k>0)for(let j=0;j<12;j++)box(g,0x9caab5,0,top+.179,-2.28+j*.307,1.22,.058,.067)
            tube(g,iron,k*.88,1.41,3.152,.036,2.369)
        }
    }
    const z=fire?-1.486:-.126
    box(g,ink,0,top+.108,z,1.379,.134,.348)
    bake(g)
    car.flash=[]
    for(let k of [-1,1]){
        const c=new T.MeshBasicMaterial({color:k>0?0xff2016:0x158fff})
        const beacon=box(car.shell,c,.354*k,top+.232,z,.659,.162,.31)
        car.flash.push(beacon)
    }
    car.o.traverse(o=>o.castShadow=false)
    return car
}
function callBoard(id){
    if(!checkJob(id))return
    const a=cityServices[id]
    if(task?.service){
        const q=driveTarget()
        openMenu('dispatch','<small>'+task.call+' · '+(task.stage+1)+' / 2</small><h2>'+q.name+'</h2><p>'+a.info+'</p>'+
        row('Без столкновений',task.damage?'Премия потеряна':'Премия 20%')+btn('resume','Продолжить','yellow')+btn('cancelTask','Завершить без оплаты'))
        return
    }
    if(task||driving)return
    openMenu('dispatch','<small>'+a.place+' · Ур. '+rank()+'</small><h1>'+a.name+'</h1><p>'+a.info+'</p>'+
    '<div class="tour">'+row('За два вызова',rub(a.fee),'earned')+row('За аккуратную езду','+ '+rub(a.fee*.2))+row('Смены',account.shifts[id])+row('Всего заработано',rub(account.income[id]))+'</div>'+
    btn(id==='fire'?'startFire':'startPolice','Принять вызов','yellow')+btn('resume','Назад'))
}
function dispatchService(id){
    if(driving||task||overlay!=='dispatch'||!checkJob(id))return
    const index=id==='fire'?1:0,spec=cityServices[id]
    enterStreet(id,true)
    auto.body?.o.removeFromParent()
    parkedCar=null;auto.id=BUS_ID+1+index;auto.body=serviceFleet[index]??=responseVehicle(index)
    boulevard.add(auto.body.o);driving=walker.auto=true;driveView=orbit=0
    const calls=[],recent=account.responseLast[id]||[]
    let start=spec
    // Pick two streets with open kerbs, well separated from the last pair.
    for(let stage=0;stage<2;stage++){
        const pool=stops().filter(v=>!recent.includes(v.id)&&!calls.includes(v.id)&&dist(start,v)>205&&dist(start,v)<861&&v.z<254)
        const ok=pool.filter(v=>{
            const lane=metro.project(v),side=sign(lane.side)||1
            return !blockedCity(v.x-lane.dz*side*3.86,v.z+lane.dx*side*3.86,1.74)
        })
        const list=ok.length?ok:pool
        start=list[floor(Math.random()*list.length)]
        calls.push(start.id)
    }
    account.responseLast[id]=calls
    task={id:5+index,service:id,call:spec.call,fee:spec.fee,damage:0,seconds:0,stage:0,steps:calls.map(i=>[...cabStops[i],spec.act])}
    destination=null;resetCar();markTask();closeMenu();driveCamera()
    notify(spec.call+' · '+driveTarget().name)
}
// Soft billboards share two maps across every dispatch. The cutout changes as the
// three streams rise, so smoke fades into the sky instead of forming a solid column.
let plumeMaps
function plume(g,smoke){
    if(!plumeMaps)plumeMaps=[false,true].map(dark=>{
        const mat=canvasMat(128,192,(c,w,h)=>{
            c.save();c.scale(1,1.5)
            if(dark){
                for(let j=0;j<21;j++){
                    const x=64+25*sin(2.4*j),y=64+22*cos(1.7*j)
                    const g=c.createRadialGradient(x,y,0,x,y,36)
                    g.addColorStop(0,'#3833396a');g.addColorStop(.71,'#635e6316');g.addColorStop(1,'#807b7a00')
                    c.fillStyle=g;c.fillRect(0,0,128,128)
                }
            }else{
                for(let j=0;j<7;j++){
                    c.save();c.translate(64+20*sin(j*3),86-j*3);c.rotate(.27*cos(j*2.7));c.scale(.54,1)
                    const g=c.createRadialGradient(0,0,0,0,0,52+j*2)
                    g.addColorStop(0,'#fff6afed');g.addColorStop(.26,'#ffb50ded');g.addColorStop(.52,'#ff5507a1');g.addColorStop(.73,'#ff280622');g.addColorStop(1,'#fb180000')
                    c.fillStyle=g;c.fillRect(-65,-65,130,130);c.restore()
                }
            }
            c.restore()
        },true,true)
        return new T.SpriteMaterial({map:mat.map,transparent:true,depthWrite:false,opacity:dark?.71:.95})
    })
    const s=new T.Sprite(plumeMaps[+smoke]);g.add(s);return s
}
const numberSigns=['К 932 ТЕ','А 168 ХС','Н 351 МА','Е 497 РУ','Х 832 РК','М 296 НТ','В 163 СТ','У 562 МН','С 875 ЕР']
function callMarker(g,q){
    const lane=metro.project(q),side=sign(lane.side)||1
    // Local +Z points towards the road, so the incident camera always faces the kerb.
    const site=task.site=group(g,-lane.dz*side*3.76,.024,lane.dx*side*3.76,atan2(lane.dz*side,-lane.dx*side))
    task.parts=[];task.active=-1;task.misses=0;task.clock=0
    const base=group(site)
    for(const k of [-1,1]){
        const cone=group(base,k*2.95,0,.736)
        box(cone,ink,0,.042,0,.571,.086,.571)
        for(let j=0;j<4;j++)tube(cone,j%2?0xfef5ce:0xf7591f,0,.17+j*.181,0,.218-.045*j,.183,.263-.045*j)
    }
    if(task.service==='fire'){
        for(let i=0;i<3;i++){
            const stack=group(base,(i-1)*1.48,0,0)
            for(let k=0;k<2;k++){
                box(stack,0x76513a,0,.34+.64*k,0,1.39,.62,1.09)
                for(let j of [-1,1])box(stack,0x472e29,j*.429,.34+.64*k,.556,.087,.58,.041)
                for(let j of [-1,1])box(stack,0x95623c,0,.34+.64*k+j*.247,.584,1.33,.069,.061)
            }
            const flames=group(site,(i-1)*1.48,1.24,0)
            for(let j=0;j<9;j++){
                const t=j*2.39
                const flame=plume(flames,false)
                flame.position.set(.41*cos(t),.27,.35*sin(t));flame.scale.x=1.32
            }
            for(let j=0;j<4;j++)plume(flames,true)
            task.parts.push(flames)
        }
        task.water=group(site);task.water.visible=false
        const shaft=task.stream=group(task.water)
        const point=f=>[-1.6+1.6*f,.68+f*.79+3.46*f*(1-f),5.91*(1-f)]
        for(let j=0;j<24;j++)rod(shaft,shine(j%2?0x9ed9fa:0xb8e6ff),point(j/24),point((j+1)/24),.036+.023*j/24)
        bake(shaft)
        task.spray=group(task.water)
        for(let j=0;j<28;j++)ball(task.spray,shine(j%3?0xe0f6ff:0x82c4fa),0,0,0,.025,.023,.058,1)
    }else{
        const arr=numberSigns.slice()
        task.options=[]
        for(let j=0;j<3;j++)task.options.push(arr.splice(floor(Math.random()*arr.length),1)[0])
        task.correct=floor(Math.random()*3)
        const car=courier.sedan('Sedan',pick([0x124b73,0xc35325,0x4e7278],task.stage+task.correct))
        car.o.rotation.y=.196;car.o.position.y=.068;site.add(car.o)
        // The large dispatch tag repeats the actual registration at a readable size.
        label(car.o,task.options[task.correct],0,.469,2.403,.478,.116,'#fff','#18222b')
        label(base,task.options[task.correct],0,1.943,.173,2.497,.518,'#f8f6df','#0b1e2b')
    }
    bake(base)
}
function serviceTick(dt){
    task.clock+=dt
    const time=task.clock
    for(const [i,b] of auto.body.flash.entries())b.material.color.setHex(floor(time*7)%2===i?(i?0xff312c:0x48cbff):(i?0x770809:0x0a3288))
    if(task.service!=='fire')return
    for(const [k,part] of task.parts.entries()){
        if(!part.visible)continue
        for(const [j,obj] of part.children.entries()){
            const t=time*5.61+j*9.772+k*3.12
            if(j<9){
                obj.scale.y=1.86+.586*sin(t)+.263*cos(t*2.4)
                obj.position.y=obj.scale.y*.314
                obj.position.x=.434*cos(j*2.39)+.121*cos(t*.76)
            }else{
                const f=(time*.46+(j-9)*.25)%1
                obj.position.set(f*.78+.11*sin(t*.211),1.46+f*3.36,.091*cos(t*.282))
                obj.scale.setScalar((1.37+1.42*sin(pi*f))*min(1,(1-f)*3.3,f*9))
            }
        }
    }
    const n=task.active
    if(n===-1||overlay!=='incident')return
    task.runTime+=dt
    const fraction=clip(task.runTime/1.26,0,1)
    task.parts[n].scale.set(1-fraction*.48,1-fraction,1-fraction*.48)
    const end=(n-1)*1.48
    task.stream.matrixAutoUpdate=false
    task.stream.matrix.set(1,0,-end/5.91,end, 0,1,0,0, 0,0,1,0, 0,0,0,1)
    task.stream.matrixWorldNeedsUpdate=true
    for(const [j,b] of task.spray.children.entries()){
        const f=(j/28+time*2.3)%1
        b.position.set(mix(-1.6,end,f)+.15*sin(23*j+time*8)*f,.68+f*.79+3.46*f*(1-f)+.14*f*sin(j*91+time*4),5.91*(1-f))
    }
    if(fraction===1){
        task.water.visible=false;task.parts[n].visible=false;task.active=-1
        if(task.parts.every(o=>!o.visible))finishCall()
        else incidentMenu()
    }
}
function serviceAction(){
    if(!task?.service||overlay||dist(walker,driveTarget())>8.3||abs(auto.speed)>=.65)return
    clearControls();auto.speed=auto.acc=walker.speed=0
    incidentMenu()
}
function incidentMenu(){
    const fire=task.service==='fire'
    const choices=fire?['Слева','По центру','Справа']:task.options
    const buttons=choices.map((title,i)=>{
        const done=fire&&!task.parts[i].visible
        return btn('actionSite'+i,done?'✓ Потушено':title,fire&&task.active===i?'yellow':'').replace('<button ',done||fire&&task.active!==-1?'<button disabled ':'<button ')
    }).join('')
    openMenu('incident','<small>'+driveTarget().name+' · '+(task.stage+1)+' / 2</small><h2>'+
        (fire?'Направь воду на очаги':task.misses?'Номер не совпал. Проверь ещё раз':'Передай диспетчеру номер машины')+
        '</h2><div class="pair">'+buttons+'</div>'+btn('siteBack','К машине') )
    show('toolbar',false);show('places',false)
}
function incidentFrame(dt){
    serviceTick(dt)
    if(overlay!=='incident')return
    const s=task.site
    s.updateWorldMatrix(true,false)
    const fire=task.service==='fire'
    eye.position.copy(s.localToWorld(v3(0,fire?3.26:2.81,fire?6.7:5.69)))
    eye.lookAt(s.localToWorld(v3(0,.29,0)))
    // Keep the kerb and the registration readable even if traffic stopped on the marker.
    courier.marketView(driveTarget())
    auto.body.o.visible=false
    for(const o of taskMarker.children)o.visible=o===s
    useWorld(boulevard)
    for(const o of taskMarker.children)o.visible=true
    auto.body.o.visible=true
}
function finishCall(){
    if(!task?.service)return
    if(!task.stage){
        task.stage++;markTask();closeMenu();notify('Следующий вызов · '+driveTarget().name);tone(720)
    }else endResponse(true)
}
function endResponse(done){
    const trip=task
    if(!trip?.service)return
    auto.body.o.removeFromParent();auto.body=null;auto.id=-1
    task=null;markTask();unseat();clearControls()
    for(const k of [2.4,-2.4,1.7,-1.7]){
        const x=walker.x+cos(walker.yaw)*k,z=walker.z+sin(walker.yaw)*k
        if(!blockedCity(x,z,.3)&&!courier.driverNear(x,z)&&!boulevard.userData.impacts.onFoot(x,z,.33)){walker.x=x;walker.z=z;break}
    }
    closeMenu()
    if(!done){notify('Смена завершена без оплаты');return}
    const bonus=trip.damage?0:round(trip.fee*.2),sum=trip.fee+bonus
    account.cash+=sum;account.shifts[trip.service]++;account.income[trip.service]+=sum
    const xp=earnXP(trip.service)
    save();tone(748)
    openMenu('reward','<small>'+cityServices[trip.service].name+' · 2 вызова</small><h2>Смена завершена</h2>'+row('За вызовы',rub(trip.fee))+row('За аккуратную езду',rub(bonus))+row('Опыт','+'+xp)+row('Итого',rub(sum),'earned')+btn('resume','В город','yellow'))
}
function serviceCommand(code){
    if(!['home','street'].includes(mode))return false
    if(code==='stationPolice'||code==='stationFire')callBoard(code==='stationFire'?'fire':'police')
    else if(code==='startPolice'||code==='startFire')dispatchService(code==='startFire'?'fire':'police')
    else if(code==='cancelTask'&&task?.service)endResponse(false)
    else if(code==='siteBack'&&overlay==='incident')closeMenu()
    else if(overlay==='incident'&&/^actionSite[0-2]$/.test(code)){
        const n=+code.at(-1)
        if(task.service==='fire'){
            if(task.active!==-1||!task.parts[n].visible)return true
            task.active=n;task.runTime=0;task.water.visible=true;incidentMenu()
        }else if(n===task.correct)finishCall()
        else{task.misses++;tone(126);incidentMenu()}
    }else return false
    return true
}

// CC0 MakeHuman Community. Shared meshes, independent skeletons and facial expressions.
const peoplePack=cityAssets.cast
const faceCache=[],wardrobe=new Map(),players=[]
function dress(id){
    if(faceCache[id])return faceCache[id]
    const unpack=binary
    return faceCache[id]=peoplePack.actors[id].parts.map(p=>{
        const g=new T.BufferGeometry(),pos=Float32Array.from(unpack(p.p,Int16Array),v=>v*.0001)
        g.setAttribute('position',new T.BufferAttribute(pos,3))
        g.setIndex(new T.BufferAttribute(unpack(p.i,Uint16Array),1))
        g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(unpack(p.u,Int16Array),v=>v*.0001),2))
        g.setAttribute('skinIndex',new T.BufferAttribute(unpack(p.b,Uint8Array),4))
        g.setAttribute('skinWeight',new T.BufferAttribute(unpack(p.w,Uint8Array),4,true))
        if(p.a){
            const ids=unpack(p.a,Uint16Array),d=unpack(p.d,Int8Array)
            g.morphTargetsRelative=true
            g.morphAttributes.position=Array.from({length:4},(_,j)=>{
                const a=new Float32Array(pos.length)
                ids.forEach((v,i)=>{for(let k=0;k<3;k++)a[3*v+k]=d[12*i+3*j+k]*.0002})
                return new T.BufferAttribute(a,3)
            })
        }
        g.computeVertexNormals()
        if(!wardrobe.has(p.key)){
            const map=new T.TextureLoader().load(peoplePack.maps[p.key]);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
            wardrobe.set(p.key,new T.MeshStandardMaterial({map,roughness:.82,alphaTest:.32,side:T.DoubleSide}))
        }
        return [g,wardrobe.get(p.key)]
    })
}
function performer(id){
    const model=peoplePack.actors[id],o=new T.Group(),j=model.j.map(a=>v3(...a)),b=j.map(()=>new T.Bone()),faces=[]
    b.forEach((bone,i)=>{
        const parent=peoplePack.parents[i]
        bone.name=peoplePack.names[i];bone.position.copy(j[i])
        if(parent>=0)bone.position.sub(j[parent])
        ;(b[parent]||o).add(bone)
    })
    o.updateMatrixWorld(true)
    const skeleton=new T.Skeleton(b)
    for(const [g,m] of dress(id)){
        const mesh=new T.SkinnedMesh(g,m)
        mesh.frustumCulled=false;mesh.bind(skeleton)
        if(mesh.morphTargetInfluences)faces.push(mesh.morphTargetInfluences)
        o.add(mesh)
    }
    const a={o,b,j,faces,id,h:model.h,rest:b.map(x=>x.position.clone().normalize()),skeleton}
    perform(a,0)
    return a
}
function actor(id){return players[id]??=performer(id)}
// Local bone quaternions sampled from the Blender walk actions.
function walkCycle(a,t,amount,look,tilt){
    const cycle=bodyMotion[a.id].walk
    const u=((t*6.4/tau)%1+1)%1*cycle.length,k=floor(u),f=u-k
    const left=cycle[k],right=cycle[(k+1)%cycle.length],q=new T.Quaternion(),r=new T.Quaternion()
    const offset=i=>mix(left[i],right[i],f)*.0001
    a.b[0].position.lerp(v3(offset(0),offset(1),offset(2)).add(a.j[0]),amount)
    for(let i=0;i<16;i++){
        q.fromArray(left,3+4*i).normalize();r.fromArray(right,3+4*i).normalize()
        q.slerp(r,f)
        if(i===2||i===3){
            const w=i===2?.32:.68
            q.multiply(r.setFromEuler(new T.Euler(tilt*w,look*w,0)))
        }
        a.b[i].quaternion.slerp(q,amount)
    }
}
function perform(a,t,pose='idle',talk=false,gaze=0,stride=0,tilt=0,mood=0){
    if(!a.dressed){
        // A shared character can have several asynchronously decoded textures.
        a.dressed=dress(a.id).every(([,m])=>!!m.map.image)
        for(const mesh of a.o.children)if(mesh.isSkinnedMesh)mesh.visible=a.dressed
    }
    const {b,faces,id,rest}=a,beat=t*2.7+id*1.1,w=sin(beat),s=sin(t*6.4),l=abs(s)*stride
    const interval=3.12+.6*sin(5*id),blink=max(0,1-abs(((t+.85*id+1.6)%interval)-1.5)*12),mouth=talk?.23+.49*abs(sin(t*13.4)*cos(beat))+.18*sin(t*24):0
    const scooter=pose==='scooter',sit=pose==='sit'||pose==='radio'||scooter,phone=pose==='phone',lean=pose==='read'||pose==='radio'
    for(const f of faces){f[0]=blink;f[1]=mouth*.51;f[2]=mood;f[3]=(talk?.18:.06)*(.5+.5*w)}
    b[0].position.copy(a.j[0])
    b[0].position.y=a.j[0].y+.031*l-(sit?.465:0)
    b[0].rotation.set(.014+.055*stride,-.081*s*stride,.014*w)
    b[1].rotation.set((lean?.22:0)+.012*w,.072*sin(beat*.41)+.17*stride*s,.014*cos(beat))
    b[2].rotation.set(tilt*.3+.022*w,gaze*.32,phone?.109:0)
    b[3].rotation.set(tilt*.7+(lean?.22:0)+.038*sin(beat*(talk?2:1)),gaze*.68+.041*cos(beat*.66),.041*sin(beat*.58))
    for(const i of [4,10]){
        const side=i===4?1:-1,k=side*s*stride
        let up=[side*.19,-1,-.005-.28*k],low=[side*.017,-1,.21-.35*k]
        if(sit){up=[side*.29,-.89,.32];low=[-side*.37,-.24,.92]}
        if(scooter){up=[side*.37,-.91,.56];low=[side*.06,-.31,.98]}
        if(side===-1){
            if(phone){up=[-.23,-.76,.49];low=[.34,.9,-.35]}
            if(pose==='wave'){up=[-.93,.22,.21];low=[.35*sin(t*6),.96,.14]}
            if(pose==='point'){up=[-.19,.06,.98];low=[-.21,.14,.95]}
            if(pose==='read'){up=[-.26,-.98,.14];low=[.46,.38,.9]}
            if(pose==='explain'||pose==='radio'){up=[-.38,-.95,.36];low=[.24,.25+w*.34,.86]}
        }else if(pose==='read'||pose==='explain'){up=[.26,-.94,.15];low=[-.32,-.16,.85]}
        const orient=(n,vec,parent)=>{
            const q=new T.Quaternion().setFromUnitVectors(rest[n+1],v3(...vec).normalize())
            if(parent)b[n].quaternion.copy(parent).invert().multiply(q)
            else b[n].quaternion.copy(q)
            return q
        }
        // Keep the receiver against the ear as the actor talks and turns.
        if(phone&&side<0){
            const target=b[1].worldToLocal(b[3].localToWorld(v3(-.129,-.097,.064))).sub(b[i].position)
            const a=b[i+1].position.length(),l=b[i+2].position.length(),d=target.length()
            const axis=target.clone().normalize(),bend=v3(-.29,-1,.57)
            bend.addScaledVector(axis,-bend.dot(axis)).normalize()
            const run=clip((a*a+d*d-l*l)/(2*d),0,a)
            const elbow=axis.multiplyScalar(run).addScaledVector(bend,sqrt(max(0,a*a-run*run)))
            up=elbow.toArray();low=target.sub(elbow).toArray()
        }
        const forearm=orient(i+1,low,orient(i,up))
        b[i+2].rotation.set(0,0,0)
        if(phone&&side<0){
            const grip=new T.Quaternion().setFromUnitVectors(v3(-.41,-.49,.77).normalize(),v3(.04,.98,-.1).normalize())
            b[i+2].quaternion.copy(forearm).invert().multiply(grip)
        }
        const knee=scooter?1.86:sit?1.36:max(0,-side*cos(t*6.4))*.74*stride
        b[i+3].rotation.set(scooter?-1.314:sit?-1.42:-k*.46-knee*.45,0,side*(scooter?.26:.025))
        b[i+4].rotation.set(knee,0,0)
        b[i+5].rotation.set(scooter?-.51:sit?.06:-knee*.32+.12*k,0,0)
    }
    if(stride>0&&!sit&&pose==='idle')walkCycle(a,t,clip(stride,0,1),gaze,tilt)
    if(!stride&&!sit&&pose==='idle'){
        // Keep feet planted as weight transfers from one hip to the other.
        const lean=.019*sin(t*.88+id*1.79),breath=.003*cos(t*2.7+id)
        b[0].position.x+=lean;b[0].position.y+=breath
        b[1].rotation.z-=lean*.53;b[3].rotation.y+=.077*Math.tanh(3.2*sin(t*.83+id))
        for(const n of [7,13]){
            b[n].rotation.z-=lean/.82;b[n+2].rotation.z+=lean/.82
        }
    }
}
// Conversational acting layered after the base pose. Each track starts from the fresh skeleton.
function handTalk(a,t,speaking){
    const {b,id}=a
    const slow=t*1.41+id*.91,breath=sin(t*2.15+id),syllable=sin(t*6.4+id)*.5+.5
    const weight=.52+.48*cos(slow),emphasis=speaking?weight*syllable:0
    b[0].position.x+=.021*cos(slow)
    b[0].position.y+=.004*breath
    b[1].rotation.z-=.022*cos(slow)
    b[1].rotation.x+=.018*breath+.041*emphasis
    b[1].rotation.y+=.076*sin(slow)
    b[2].rotation.y-=.04*sin(slow)
    b[3].rotation.x+=.082*emphasis+.043*sin(slow+.9)
    b[3].rotation.y+=.088*sin(slow*.68)+.047*Math.tanh(5*sin(slow*1.82))
    for(const n of [4,10]){
        const side=n===4?1:-1,life=sin(slow+side*1.65)
        b[n].rotation.x+=.052*life-.127*emphasis
        b[n].rotation.z+=side*(.04*breath+.073*emphasis)
        b[n+1].rotation.x+=.109*life-.21*emphasis
        b[n+2].rotation.y+=side*(.22*life+.15*emphasis)
        b[n+2].rotation.x+=.089*breath+.154*emphasis
    }
}
// Ease abrupt changes of hand pose without accumulating joint offsets or delaying the feet.
const gestures=new WeakMap()
function softenGesture(actor,t){
    let m=gestures.get(actor)
    const chain=actor.b
    if(!m){
        m={prev:chain.map(b=>b.quaternion.clone()),t}
        gestures.set(actor,m)
    }
    const dt=t-m.t
    for(const i of [1,2,3,4,5,6,10,11,12]){
        const bone=chain[i]
        if(dt>0&&dt<.32){
            const rate=i===3?19:i===4||i===10?13:10
            bone.quaternion.slerp(m.prev[i],exp(-rate*dt))
        }
        m.prev[i].copy(bone.quaternion)
    }
    m.t=t
}
let responderAvatar
const patrolOfficer=()=>responderAvatar??=uniformed('patrol')
function uniformed(kind){
    const fire=kind==='fire'
    const a=performer(fire?0:5),shirt=a.o.children.filter(o=>o.isSkinnedMesh)[1]
    shirt.material=shirt.material.clone()
    shirt.material.color.set(fire?0xffbe64:0x7293ce)
    const cap=group(a.b[3],0,.098,.002)
    ball(cap,fire?0xd33724:0x152642,0,0,0,.131,.098,.133,2)
    ball(cap,fire?0x9c3220:0x132339,0,-.018,.098,.124,.013,.105)
    box(cap,0xecc765,0,.015,.133,.05,.04,.008)
    const badge=group(a.b[1],.094,.235,.141)
    box(badge,fire?0xffdd52:0xffe6aa,0,0,0,.065,.045,.009)
    return a
}
let rescueAvatar
const fireOfficer=()=>rescueAvatar??=uniformed('fire')
const waitingVisitors=[]
function queueMember(k){
    const i=k===1?1:0
    const role=(max(0,task.stage)*2+i)%7
    const a=waitingVisitors[role]??=performer([6,7,9,8,5,4,0][role])
    perform(a,0)
    return a
}
// Film extras use cached outfits. Keep the much cheaper instanced crowd in the distance.
const townActors=new Map()
function extra(role,id){
    const key=role+':'+id
    if(!townActors.has(key))townActors.set(key,performer(id))
    return townActors.get(key)
}
function streetCast(sceneRoot){
    const at=footMission(),id=guestFor(novel.phase)
    const s=sceneRoot.userData,night=storyActive&&novel.phase<=25
    if(s.night68!==night){
        s.night68=night
        const hemi=sceneRoot.children.find(o=>o.isHemisphereLight)
        if(hemi){
            hemi.color.set(night?0x9ebfee:0xd0e3ff)
            hemi.groundColor.set(night?0x675878:0x92909d)
            hemi.intensity=night?1.26:1.433
        }
        s.sun.color.set(night?0xa9d6ff:0xffcd86);s.sun.intensity=night?1.21:3.04
        sceneRoot.fog.color.set(night?0x32405e:0xe3c4ad)
        s.dome.material.uniforms.midnight.value=night?1:0
    }
    if(s.guest68)s.guest68.o.visible=false
    if(!at||id==null||dist(at,walker)>48)return
    const a=s.guest68=extra('meet',id)
    if(a.o.parent!==sceneRoot)sceneRoot.add(a.o)
    a.o.visible=true
    const x=at.x-.75*sin(at.yaw),z=at.z+.75*cos(at.yaw)
    a.o.position.set(x,.104,z)
    a.o.rotation.y=atan2(walker.x-x,walker.z-z)
    perform(a,elapsed,dist(at,walker)>6?'wave':'idle',false,.02,0,0,.24)
}
function nearbyWalker(parent,v){
    let a=extra('street',v.type)
    if(a.shown)a=extra('street:second',v.type)
    if(v.fall&&a.shown){
        for(let i=2;a.shown;i++)a=extra('street:impact'+i,v.type)
    }
    if(a.shown)return false
    a.shown=a.o.visible=true
    if(a.o.parent!==parent)parent.add(a.o)
    a.o.position.set(v.x,v.height||.105,v.z)
    a.o.rotation.set(v.lean||0,v.yaw||0,0,'YXZ')
    a.o.scale.setScalar(v.scale)
    if(a.dye!==v.id){
        const shirt=a.o.children.filter(o=>o.isSkinnedMesh)[1]
        if(a.dye==null)shirt.material=shirt.material.clone()
        shirt.material.color.copy(v.tint)
        a.dye=v.id
    }
    if(a.resetFall){
        for(const bone of a.b)bone.quaternion.identity()
        a.b[0].position.copy(a.j[0])
        a.resetFall=false
    }
    if(v.offer&&!v.fall&&!v.rejoin&&!v.offer.moving)perform(a,elapsed+(v.id%8),!task&&!requests.pending&&dist(walker,v)<12?'wave':'idle',false,.02,0,0,.2)
    else perform(a,(((v.travel||0)+(v.gait||0))*4.67+v.id)/6.4,'idle',false,0,v.fall?0:1)
    if(v.fall)poseFall(a,v)
    a.o.updateMatrixWorld(true)
    return true
}

// Line-specific emphasis, pauses and listening reactions on the rig and face morphs.
function dialogueAct(a,t,local,duration,speaks,line,index,pose){
    const b=a.b,id=a.id,phase=clip(local/max(.2,duration-.23),0,1)
    const ramp=sin(pi*phase),p=phase*max(1,line.length-1)
    const accent=i=>/[АЕЁИОУЫЭЮЯаеёиоуыэюя]/.test(line[i])?.92:/[мпбМПБ .,!?—…]/.test(line[i])?.02:.37
    const mouth=mix(accent(floor(p)),accent(ceil(p)),p%1)
    const beat=sin(t*3.48+id*.53),nod=exp(-(((phase-.35)*7)**2))-.43*exp(-(((phase-.51)*8)**2))
    const turn=(index+id)%2?1:-1
    for(const f of a.faces){
        f[1]=speaks?(.056+mouth*.68)*min(1,ramp*4):0
        f[3]=clip(f[3]+(speaks?.22*ramp:.09)+.15*max(0,nod),0,.87)
    }
    const animate=pose!=='phone'&&pose!=='read'&&pose!=='radio'
    b[3].rotation.x+=nod*(speaks?.094:.126)+.022*beat
    b[3].rotation.z+=turn*(speaks?.05:.089)*ramp
    b[2].rotation.y+=turn*.052*ramp
    b[1].rotation.x+=.052*nod
    if(!animate||!speaks)return
    const side=turn>0?4:10
    const weight=ramp*(.76+.24*beat)
    b[1].rotation.y+=turn*weight*.119
    b[side].rotation.x-=.16*weight
    b[side].rotation.z+=turn*weight*.13
    b[side+1].rotation.x-=weight*(.32+.155*nod)
    b[side+2].rotation.y+=turn*.45*weight
    b[side+2].rotation.z+=turn*.28*nod
}

// Surfaces and silhouettes for the campaign. One shared set, no allocations in its animation loop.
function districtBackdrop(s,pin){
    const harbour=group(s),lights=group(s),roof=group(s),town=group(s),glass=group(s),railcar=group(s),loft=group(s)
    const amber=shine(0xffbf79),frost=shine(0xa6e6ff),red=shine(0xff6441),blue=0x203144
    const skyline=(dawn)=>canvasMat(1024,512,(c,w,h)=>{
        const grad=c.createLinearGradient(0,0,0,h)
        const colors=dawn?['#40326c','#8d68a1','#ea8e82','#ffdeb1','#e6a685']:['#020917','#162642','#344779','#996279','#56395a']
        ;[0,.4,.72,.92,1].forEach((a,i)=>grad.addColorStop(a,colors[i]))
        c.fillStyle=grad;c.fillRect(0,0,w,h)
        for(let i=0;i<320;i++){
            const x=abs(sin(i*42)*w),y=abs(cos(i*37)*h)
            c.fillStyle=dawn?'#fffad910':'#adbde715'
            c.beginPath();c.ellipse(x,y,47+sin(i)*43,2.1+cos(i)*1.6,-.04,0,tau);c.fill()
            if(!dawn){c.fillStyle='#ffe2c371';c.fillRect(x,y,1.3,1.3)}
        }
        c.fillStyle=dawn?'#fff7dd':'#e4f6ff'
        c.beginPath();c.arc(582,dawn?389:335,dawn?36:20,0,tau);c.fill()
    })
    const skies=[skyline(false),skyline(true)]
    skies.forEach(m=>{m.fog=false;m.side=T.DoubleSide})
    const frames=[]
    for(let i=0;i<4;i++){
        const yaw=pi*i/2,ring=group(s,0,0,0,yaw)
        frames.push(face(ring,skies[0],0,18,-52,105,53))
        const wall=group(town,0,0,0,yaw)
        for(let j=-5;j<=5;j++){
            const h=4+abs(sin(j*2.9+i)*8),x=6*j
            const block=group(wall,x,0,-29+sin(j)*2)
            box(block,j%2?0x182940:0x1d2541,0,h/2,0,5.84,h,5)
            box(block,0x263645,0,h+.33,.1,3.54,.66,3.4)
            if(!(j%3)){tube(block,blue,0,h+1.6,0,.056,3.2);ball(block,red,0,h+3.2,0,.104)}
            for(let y=.8;y<h-.24;y+=1.46)for(let k=-2;k<=2;k++)
                if(cos(x*35+y*21+k*65)>.19)box(block,k%2?frost:amber,k*1.04,y,2.52,.62,.54,.05)
        }
    }
    const masonry=canvasMat(768,768,(c,w,h)=>{
        c.fillStyle='#3d3442';c.fillRect(0,0,w,h)
        for(let i=0;i<64;i++)for(let j=-1;j<26;j++){
            c.fillStyle=['#7b5252','#714548','#67444b','#64404a'][(j*31+i*81+floor(abs(sin(i*j))*10))&3]
            c.fillRect(j*30+i%2*15,i*12,29,11)
        }
        for(let y=44;y<700;y+=152)for(let x=45;x<760;x+=141){
            c.fillStyle='#272638';c.fillRect(x-9,y-9,90,120)
            c.fillStyle=sin(x+y)>.24?'#edb974':'#315270';c.fillRect(x,y,71,102)
            c.fillStyle='#172835';c.fillRect(x+34,y,5,104);c.fillRect(x,y+21,72,5)
            c.fillStyle='#e2d9b346';c.fillRect(x+4,y,13,102);c.fillRect(x+51,y,18,102)
            c.fillStyle='#afa8aa';c.fillRect(x-8,y+104,89,6)
        }
    })
    for(const side of [-1,1]){
        for(let k=-1;k<=1;k++){
            const b=group(glass,side*12,0,k*10,-side*pi/2)
            face(b,masonry,0,5,0,10,10)
            for(let i=1;i<=5;i++)box(b,0x505369,0,2*i,.08,10,.12,.24)
            for(let j=-1;j<=1;j++){
                box(b,0x333848,j*3,3.92,.47,2,.14,.95)
                for(let k=0;k<8;k++)box(b,0x272e36,j*3-1+.28*k,4.32,.9,.03,.77,.03)
                box(b,0x222836,j*3,4.72,.9,2.14,.055,.06)
            }
        }
        for(let i=0;i<6;i++){
            const x=side*(2.62+2*i)
            const a=group(harbour,x,0,-10.7)
            tube(a,blue,0,2.2,0,.088,4.4)
            box(a,amber,0,4.4,0,.4,.21,.51)
            pin(s,x,4.35,-10.7,0xffa663,1.64)
        }
        for(let i=0;i<2;i++){
            const x=side*(5.3+6.6*i)
            box(harbour,0x653f33,x,3,-14,.31,6,.47)
            box(harbour,0xf2955c,x,6.21,-14,5.15,.22,.46)
            box(harbour,0x273546,x,5.78,-14,1.04,1.01,.71)
            box(harbour,amber,x,5.83,-13.6,.8,.41,.13)
            tube(harbour,0x252635,x+side*2.2,4.62,-14,.036,3.16)
            ball(harbour,red,x,6.58,-14,.118)
        }
        for(let j=0;j<5;j++){
            const z=-3+j*1.78
            box(roof,0x263445,side*5.7,.52,z,.23,1.07,1.79)
            box(roof,0x9ca5ab,side*5.7,1.12,z,.36,.15,1.78)
            box(roof,amber,side*5.51,.19,z,.03,.029,1.72)
        }
        const console=group(loft,side*2.6,0,-.44,-side*.56)
        box(console,0x44333b,0,1.36,0,1.26,2.72,.53)
        for(let y of [.75,1.8]){
            tube(console,0x141d2a,0,y,.31,.43,.115,.43,30,pi/2)
            tube(console,0x45495a,0,y,.39,.33,.06,.33,28,pi/2)
            tube(console,0x191d29,0,y,.45,.17,.08,.17,24,pi/2)
        }
        for(let j=0;j<6;j++)box(console,j%2?red:amber,-.41+j*.15,2.4,.33,.095,.044,.026)
        box(loft,0x2d2330,side*3.48,1.8,1,.1,3.6,5.66)
        for(let j=0;j<12;j++)box(loft,0x443445,side*3.36,1.9,-1.92+j*.48,.18,2.58,.42)
        box(loft,red,side*3.16,3.12,.93,.055,.043,5.75)
    }
    const water=canvasMat(1024,512,(c,w,h)=>{
        c.fillStyle='#13233a';c.fillRect(0,0,w,h)
        for(let j=0;j<24000;j++){
            const x=abs(sin(j*23.853)*w),y=abs(sin(j*13.142)*h)
            c.fillStyle=cos(x*.08+y*.003)>.85?(j%2?'#e7824f78':'#fff3b35c'):'#5b92c34b'
            c.fillRect(x,y,2+abs(sin(j))*12,1.5)
        }
    })
    water.map.wrapT=T.RepeatWrapping
    face(harbour,water,0,.008,-6,39,10.05,0,-pi/2)
    for(let i=-5;i<=5;i++){
        box(roof,0x223447,1.08*i,.52,-3,.061,1.07,.08)
        box(roof,0x9e9fa8,1.08*i,1.07,-3,1.09,.088,.12)
        box(roof,0x9e9fa8,1.08*i,.39,-3,1.09,.039,.08)
    }
    label(roof,'К  О  Р  О  Н  А',-2.7,2.46,-5.24,2.86,.52,'#1c1c2b','#ffca75')
    for(let j=-16;j<=16;j++){
        const x=j*.63,y=2.82+.61*(j%12)**2/144
        ball(lights,j%3?amber:frost,x,y,-1.24,.037,.063,.037)
        tube(lights,0x242931,x,(3.58+y)/2,-1.24,.007,3.58-y)
        if(j%3===0)pin(lights,x,y,-1.24,0xffae6d,.55)
    }
    box(lights,blue,0,3.58,-1.24,22,.031,.031)
    for(let i=0;i<3;i++){
        const x=i*7.52
        box(railcar,0x384651,x,1.31,0,7.44,2.35,1.9)
        box(railcar,0xad3f38,x,.98,.963,7.41,.2,.04)
        for(let j=-3;j<=3;j++)box(railcar,j%3?amber:0x20435a,x+j*.98,1.69,.963,.78,.74,.052)
        for(let k of [-1,1])tube(railcar,0x21232a,x+k*2.59,.32,.71,.3,.34,.3,18,pi/2)
    }
    const vu=[]
    for(let i=0;i<18;i++)vu.push(box(s,i%5?amber:red,-1.16+i*.136,1.75,-2.337,.076,.24,.025))
    for(const a of [railcar,glass,roof,lights,harbour,town,loft])bake(a)
    return (set,t)=>{
        const dawn=set==='dawn'
        for(const a of frames)a.material=skies[+dawn]
        harbour.visible=set==='pier';roof.visible=set==='terrace'
        glass.visible=!roof.visible&&!harbour.visible
        lights.visible=set==='road'||roof.visible
        loft.visible=set==='studio';railcar.visible=set==='road'||dawn
        railcar.position.set(13-3.24*t,.06,-10.9)
        water.map.offset.y=t*.035
        for(let i=0;i<vu.length;i++){
            vu[i].visible=loft.visible
            vu[i].scale.y=.18+.407*abs(sin(t*4+i*.52)*sin(t*3+i*1.4))
            vu[i].position.y=1.621+vu[i].scale.y/2
        }
    }
}

// Чужая стая • reusable sound stage. A shot is timed independently of the animation tracks.
let film=null,backlot=null
function makeStage(){
    const s=new T.Scene(),city=group(s),radio=group(s),shed=group(s),stop=group(s),bridge=group(s)
    const key=new T.DirectionalLight(0xffdfc4,1.77),fill=new T.HemisphereLight(0xccddff,0xa77981,1.56)
    key.position.set(3.1,3.8,4.4);s.add(key,fill)
    const rim=new T.DirectionalLight(0x7adfff,3.4);rim.position.set(-4,3,-4);s.add(rim)
    const lamp=new T.PointLight(0xff9a53,5,5);lamp.position.set(-1.32,2.1,1.03);s.add(lamp)
    const metal=0x304355,gold=0xf7a537,dark=0x131e30,ice=shine(0xa6efff),cream=shine(0xffd398)
    const pin=(p,x,y,z,c,size)=>{
        const glow=new T.Sprite(new T.SpriteMaterial({map:haloTexture(),color:c,transparent:true,opacity:.43,blending:T.AdditiveBlending,depthWrite:false}))
        glow.position.set(x,y,z);glow.scale.setScalar(size);p.add(glow)
    }
    const scenery=districtBackdrop(s,pin)
    const asphalt=new T.MeshLambertMaterial({map:districtMap('asphalt').clone(),color:0x9ca5c3})
    asphalt.map.repeat.set(16,16);asphalt.map.wrapS=asphalt.map.wrapT=T.RepeatWrapping;asphalt.map.needsUpdate=true
    face(s,asphalt,0,-.015,0,96,96,0,-pi/2)
    for(let i=-9;i<=9;i++){
        const x=i*4.4,h=7+5*cos(31*i)+6*abs(sin(i*20))
        box(city,0x1e324b,x,h/2,-21+sin(i)*3,4.34,h,6)
        for(let a=1;a<h-.3;a+=1.46)for(let k=-1;k<=1;k++){
            const l=sin(i*33+a*6+k*2.7)
            box(city,l>.59?cream:l>.29?ice:0x364055,x+k*1.36,a,-17.94+sin(i)*3,.72,.69,.07)
        }
        box(city,0xeee7c1,x,.001,-4.73,2.76,.006,.094)
        box(city,0xebb862,x,.001,-.81,4.37,.004,.094)
        for(let k=0;k<8;k++)box(city,0x444e63,x+k*.55,0,-.98,.535,.02,.23)
    }
    for(let x=-16;x<=16;x+=4){
        tube(city,metal,x,2.25,-7,.073,4.5)
        box(city,cream,x,4.54,-7,1.3,.13,.47)
        box(city,metal,x,4.7,-7,1.4,.15,.57)
        pin(s,x,4.42,-6.8,0xffb255,3.4)
    }
    bake(city)
    for(let k of [-1,1]){
        box(stop,metal,k*2+1.6,1.44,-.69,.13,2.88,.14)
        box(stop,metal,k*.74+1.62,.21,-.35,.15,.42,.49)
    }
    for(let i=0;i<5;i++)box(stop,0xa5683f,1.62,.416,-.55+i*.104,2.27,.063,.099)
    box(stop,dark,1.6,2.82,-.18,4.6,.24,1.2)
    box(stop,ice,1.6,2.687,.23,3.97,.033,.08)
    label(stop,'Р Е Ч Н А Я',1.6,2.83,.43,3.72,.24,'#17324b','#eefaff')
    label(stop,'А',-.39,2.18,-.59,.48,.52,'#296bab')
    for(let i=0;i<3;i++){
        const x=-1.85+i*1.77
        box(bridge,0xcf603c,x,.376,-.62,.095,.85,.1)
        for(let k=0;k<2;k++)box(bridge,k?0x405372:0xf5ab46,x,.36+k*.44,-.62,1.77,.061,.095)
    }
    for(let i=0;i<18;i++)box(bridge,0x715242,i*1.06-9,.005,.14,1.04,.04,2.34)
    for(let i=-2;i<=2;i++){
        const x=i*6.6
        box(shed,metal,x,3.4,-5.24,6.6,6.8,.26)
        for(let k=0;k<27;k++)box(shed,k%9?0x506178:0x2a3749,x,.086+k*.169,-5,6.33,.16,.29)
        box(shed,gold,x-3.23,2.3,-4.96,.21,4.59,.4)
        label(shed,'ПАРК   0'+(i+4),x,4.96,-5.09,3.51,.59)
        box(shed,ice,x,4.34,-4.62,3.12,.096,.27)
        tube(shed,metal,x-3.22,2.9,.05,.083,5.8)
        box(shed,metal,x,5.53,-2,6.6,.52,6)
    }
    bake(shed)
    // Local radio studio. Paper map, mixing console, desk mic, programme meters.
    box(radio,0x382d31,0,0,0,14,.031,10)
    box(radio,dark,0,1.98,-2.84,14,4,.32)
    for(let i=-31;i<=31;i++)box(radio,i%2?0x67463f:0x442f30,i*.139,1.926,-2.63,.105,3.89,.089)
    box(radio,dark,0,2.12,-2.53,3.1,1.82,.15)
    for(let x=-6;x<=6;x++)box(radio,x%3===0?0x18465c:0x21334c,x*.218,2.19,-2.44,.205,1.52,.045)
    label(radio,'В ЭФИРЕ',-.11,2.51,-2.38,1.55,.391,'#bf2921','#fff7d2')
    for(let i=-10;i<10;i++)box(radio,i%3?cream:ice,i*.133,1.73,-2.38,.094,.12+abs(sin(i*14))*.38,.027)
    box(radio,0x744536,0,.733,.77,3.4,.102,.976)
    for(let x of [-1.47,1.47]){
        box(radio,metal,x,.347,.77,.1,.69,.69)
        for(let j=0;j<4;j++)box(radio,0xe6d7ad,x*.87,.787+j*.014,.96,.441,.012,.262,.12*j)
    }
    box(radio,0x202c38,-.068,.829,.783,1.275,.094,.697)
    for(let i=-7;i<=6;i++){
        const x=i*.079
        box(radio,dark,x,.885,.724,.025,.02,.42)
        box(radio,i%4?0xb7b9b7:0xf88230,x,.907,.74+.091*sin(i),.053,.052,.082)
        for(let k=0;k<4;k++)box(radio,k>2?cream:ice,x,.886,.992+k*.029,.061,.015,.022)
    }
    box(radio,0x121825,0,.47,0,.467,.15,.473)
    box(radio,0x283642,0,.829,-.226,.468,.62,.082)
    tube(radio,dark,.433,1.042,.493,.018,.528)
    tube(radio,0x383435,.433,1.304,.493,.069,.242,.067,20)
    for(let k=0;k<7;k++)tube(radio,0x958682,.433,1.264+k*.021,.07+.423,.071,.01,.071,20)
    for(let x of [-1.85,1.85]){
        tube(radio,gold,x,1.17,-1.55,.024,2.34)
        tube(radio,cream,x,2.27,-1.55,.178,.36,.33,24)
    }
    bake(radio)
    const bus=makeBus(busLines[3]);s.add(bus.o);bus.o.rotation.y=-pi/2
    for(let side of [-1,1])pin(bus.o,side*.88,.732,-4.72,0xacebff,1.35)
    const slip=group(s,-.11,.042,.42,.31)
    box(slip,0xffefb7,0,0,0,.283,.006,.138)
    const ticket=label(slip,'С М Е Н А',0,.004,0,.258,.084,'#fff0c4','#711b14');ticket.rotation.x=-pi/2
    const paper=group(actor(1).b[6],.038,-.089,.1,.31)
    box(paper,0xfff0cb,0,0,0,.243,.168,.005)
    for(let i=0;i<5;i++)box(paper,0x354352,.012,.05-i*.022,.003,.164-.017*(i%3),.005,.002)
    box(paper,0x952f24,-.093,0,.003,.012,.141,.003)
    const drops=[]
    for(let i=0;i<1800;i++){
        const x=sin(i*39.13)*11,y=abs(sin(i*53.86))*15,z=cos(i*13.47)*7-3
        drops.push(x,y,z,x+.018,y+.123,z)
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(drops,3))
    const rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xbfe5ff,transparent:true,opacity:.24,depthWrite:false}));s.add(rain)
    const shadows=[],props=[]
    const shade=canvasMat(96,96,(ctx)=>{
        let g=ctx.createRadialGradient(48,48,3,48,48,48)
        g.addColorStop(0,'#000c');g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
    },true,true)
    for(let i=0;i<8;i++){
        const a=actor(i),tel=group(a.b[3],-.103,-.012,.045,1.47)
        box(tel,dark,0,0,0,.084,.162,.019)
        box(tel,0x325571,0,0,.01,.075,.148,.002)
        ball(tel,0x2d3e4c,.024,.062,-.01,.009)
        shadows.push(face(s,shade,0,.03,0,1.03,.633,0,-pi/2));props.push(tel)
    }
    return {s,scenery,city,key,fill,rim,lamp,radio,shed,stop,bridge,bus,rain,slip,shadows,props,paper}
}
// Stage directions use metres. Each cut can track a performer or a moving object.
function direct(set,cast,camera,busX=null,doors=0){
    const f=film,r=backlot,{s}=r,t=f.clock,dawn=set==='dawn',inside=set==='studio',garage=set==='depot'
    r.shed.visible=garage;r.radio.visible=inside;r.stop.visible=set==='road'||dawn;r.bridge.visible=set==='pier'
    r.scenery(set,t)
    r.city.visible=set==='road'||dawn||garage
    r.rain.visible=!inside&&!garage&&!dawn&&set!=='terrace';r.rain.position.y=-3-(t*5.2)%7
    r.slip.visible=garage;r.paper.visible=f.id===0&&t<9
    r.fill.intensity=inside?2.06:dawn?2.16:1.54
    r.key.color.set(dawn?0xffbe83:inside?0xffd49f:set==='terrace'?0xffdfbe:garage?0x9fe0ff:0xffe6d9)
    r.key.intensity=inside?1.68:dawn?2.57:1.39;r.rim.color.set(dawn?0xffde9f:garage?0xff6339:inside?0xff475f:0x7adfff)
    r.lamp.position.set(inside?.34:1.27,2.18,inside?1.17:1.48)
    r.lamp.intensity=inside?9.8:dawn?1.3:set==='pier'?6.1:3.3
    const sky=dawn?0xf9cb90:inside?0x372039:0x10213e
    if(!s.background){s.background=new T.Color();s.fog=new T.FogExp2(sky,.031)}
    s.background.set(sky);s.fog.color.set(sky);s.fog.density=dawn?.047:inside?.012:.036
    r.bus.o.visible=busX!=null
    if(busX!=null){
        r.bus.o.position.set(busX,0,-2.8)
        for(const {rim} of r.bus.wheels)rim.rotation.x=-busX/.459
        for(const {d,start,k} of r.bus.doors){d.position.z=start+doors*.568*k;d.position.x=1.264+doors*.075}
    }
    players.forEach(({o},i)=>{o.visible=false;if(r.shadows[i])r.shadows[i].visible=false})
    for(const [id,x,z,yaw,pose='idle',look=0,walk=0,tilt=0,mood=0] of cast){
        const a=actor(id),speaks=f.speaker===id&&f.time<f.duration-.24
        a.o.visible=r.shadows[id].visible=true;a.o.parent!==s&&s.add(a.o)
        a.o.position.set(x,.023,z);a.o.rotation.y=yaw
        r.shadows[id].position.set(x,.035,z)
        r.props[id].visible=pose==='phone'
        perform(a,t,pose,speaks,look,walk,tilt,mood)
        if((pose==='idle'&&!walk)||pose==='explain')handTalk(a,t,speaks)
        dialogueAct(a,t,f.time,f.duration,speaks,f.lines[f.index][2],f.index,pose)
        softenGesture(a,t)
    }
    const [x,y,z,tx,ty,tz,lens=34,roll=0]=camera
    eye.position.set(x,y+.005*sin(t*1.35),z)
    eye.lookAt(tx,ty,tz);eye.rotateZ(roll)
    eye.fov=lens*max(1,min(1.43,1.42/eye.aspect));eye.updateProjectionMatrix();useWorld(s)
}
const blendCut=v=>{v=clip(v,0,1);return v*v*(3-2*v)}
function portrait(id,angle=.32,d=1.39,pan=0){
    return (u,t,cast)=>{
        const [,x,z,r,pose]=cast.find(a=>a[0]===id),h=actor(id).h-(['sit','radio'].includes(pose)?.611:.146)
        const y=r+angle+pan*(u-.5),dist=d-.146*u
        return [x+sin(y)*dist,h+.018+.074*angle,z+cos(y)*dist,x,h-.056,z+.03,28]
    }
}
const drift=(a,b)=>u=>a.map((v,i)=>mix(v,b[i]??v,u))
// Stage blocking. Angles are measured from +Z. Actors keep moving across cuts.
function crewStage(t,u,cam){
    const i=film.id
    let list,set,bus=null
    if(i===0){
        set='road';bus=-4-15*blendCut((t-1.6)/4.3)
        const p=clip((t-1.3)/3.35,0,1),turn=blendCut((t-4.1)/.8)
        list=[[1,-4.24+3.46*p,.92-.39*p,1.66-.51*turn,t<5?'idle':t<9?'read':'explain',.14,p>0?clip((1-p)*9,0,1):0,.07],
              [2,.86,.12,-.17-1.05*blendCut((t-2)/2.5),t<2.8?'phone':t>6.4?'explain':'idle',-.18]]
    }else if(i===1){
        set='pier'
        const p=clip(t/3.95,0,1),turn=blendCut((t-3.1)/1.6)
        list=[[7,.76,-.07,2.77+2.12*turn,t<2.4?'phone':t<7?'point':'explain',-.14,0,.03],
              [1,-4.74+3.86*p,.52,1.67-.46*turn,'idle',.15,clip((1-p)*10,0,1),.064]]
    }else if(i===2){
        set='depot'
        const p=clip(t/3.3,0,1)
        list=[[3,3.8-3.07*p,.39-.42*p,-1.69+.45*blendCut((t-2.6)/1.1),t<3.4?'idle':'explain',-.13,clip((1-p)*9,0,1)],
              [1,-.95,.42,1.22,t>8?'explain':'idle',.19,0,.035]]
    }else if(i===3){
        set='studio'
        list=[[4,0,0,.25,'radio',.17+.54*blendCut((t-2)/1.3),0,.05,.22],
              [1,1.33,-.25,-1.39,t>7?'explain':'idle',-.18,0,.28]]
    }else if(i===4){
        set='terrace'
        const k=blendCut((t-2)/2.3)
        list=[[5,.92,.1,3.24+1.79*k,t<4?'idle':t<7?'point':'explain',-.12,0,-.04,.18],
              [1,-.83,.5,1.16,t>6?'explain':'idle',.13,0,.02]]
    }else if(i===5){
        set='dawn';bus=-14+9.4*blendCut(t/5)
        const p=clip((t-10.6)/4.3,0,1)
        list=[[1,-.67,.61,1.11+.54*blendCut((t-9)/1.4),t<5?'explain':'idle',.16],
              [2,1.01+4.4*p,.13,-1.05+2.62*blendCut((t-9)/1.6),t<6?'idle':'explain',-.2,p>0&&p<1?1:0,0,.18]]
    }else{
        set='terrace'
        const k=clip((t-6.7)/3.4,0,1)
        list=[[1,-.38,.26,1.19-1.39*blendCut((t-6.4)/2.1),t<6?'explain':'idle',.16,0,.07],
              [5,1.32+3.62*k,-.22,-1.31+2.91*blendCut((t-5)/1.5),'idle',-.25,k>0&&k<1?1:0,.12]]
    }
    direct(set,list,cam(u,t,list),bus,i===5?blendCut((t-5)/1.42):0)
}
const twoShot=drift([-1.26,1.61,3.86,-.14,1.33,.16,32],[.55,1.51,3.36,.1,1.39,.22,31])
const reels=[
 ['Четыре сыра','01　/　Искры　·　Речная',crewStage,[
    [3.4,2,'Ты где? Смена кончилась полчаса назад.',drift([5.4,2.42,6.31,-.27,1.25,0,36],[2.25,1.54,4.87,-.39,1.26,.08,34])],
    [3.3,1,'Я ещё курьер, Ник. Последний заказ. А ты чего под дождём?',drift([-3.2,1.56,3.3,-1.46,1.44,.42,35],[-2.15,1.53,3.21,.1,1.37,.19,32])],
    [3.6,2,'Глеб опять влип. Помнишь, он учил тебя ездить?',portrait(2,.53,1.63,-.31)],
    [3.7,1,'Я помню, как он забирал машину со штрафстоянки.',portrait(1,-.62,1.64,.24)],
    [4.1,2,'Теперь он за «Искры» гоняет. Они ему до утра дали. Пройдёмся до цеха?',twoShot]
 ]],
 ['Большая вода','02　/　Бакены　·　Грузовой порт',crewStage,[
    [3.9,7,'Да какой ещё катер? Я с крыши свой дом вижу, а брата нет!',drift([5.88,2.2,5,-.4,1.17,0,36],[2.9,1.94,4.43,-.23,1.42,0,31])],
    [3.7,1,'Марат? Я за деньгами. Ты обещал заплатить за гонку.',portrait(1,-.67,1.82,.38)],
    [3.6,7,'Сними ты эту майку. Тут «Бакены». Здесь гонок нет.',portrait(7,.47,1.58,-.3)],
    [3.4,1,'Да я уже понял. Плыть куда?',twoShot]
 ]],
 ['На чужом месте','03　/　Стрелочники　·　Депо',crewStage,[
    [3.5,3,'Говорят, из курьеров лучшие сборщики выходят.',drift([4.22,1.22,5.78,1.1,1.14,.11,34],[1.84,1.67,4.43,-.2,1.32,0,32])],
    [3.8,1,'Знаем все подъезды. И когда люди действительно дома.',portrait(1,-.41,1.76,.41)],
    [4.1,3,'Вот видишь. А Марат говорил, ты слишком добрый для «Стрелочников».',portrait(3,.51,1.81,-.32)],
    [3.3,1,'Давай адрес, Воронова. У меня до ужина час.',twoShot]
 ]],
 ['После полуночи','04　/　Помеха　·　Студия',crewStage,[
    [4.2,4,'В городе час ночи. Кто не спит, тому с нами по пути.',drift([2.94,1.81,3.23,.31,1.21,.28,37],[.86,1.37,3,.17,1.19,.25,32])],
    [3.7,1,'Выключи микрофон, Соня. Я с перрона. Принёс кое-что.',portrait(1,.79,1.81,.32)],
    [3.9,4,'Раньше ты пиццу приносил. От тебя в лифте ещё час пахло сыром.',drift([1.66,1.36,1.93,0,1.12,.1,28],[1.25,1.29,1.66,0,1.14,.08,30])],
    [3.9,1,'А теперь со мной в лифт не заходят. Давай послушаем.',drift([-.61,1.63,3.68,.64,1.27,0,31],[.59,1.43,3.72,.5,1.33,0,31])]
 ]],
 ['Место за столом','05　/　Корона　·　Верхний город',crewStage,[
    [4.1,5,'Знаешь, какой здесь был вид, когда меня выбрали? Поле и две трубы.',drift([-5.22,2.56,4.31,.1,1.35,-.3,37],[-2.64,1.89,3.54,.34,1.47,.05,33])],
    [3.6,1,'А теперь у тебя полгорода. Зачем я тебе, Лев?',portrait(1,-.64,1.79,.27)],
    [3.9,5,'Кажется, ты до сих пор думаешь, что я здесь хозяин.',portrait(5,.56,1.79,-.26)],
    [4.2,5,'Вот уже год я прошу отпустить меня на пенсию. Никто не хочет садиться на моё место.',twoShot]
 ]],
 ['По воскресеньям','Финал　/　Речная',crewStage,[
    [3.7,1,'Вернул Льву его жетон. Район за мной. Дальше не полезу.',twoShot],
    [3.4,2,'А что завтра? Опять к людям за деньгами?',portrait(2,.43,1.69,-.21)],
    [3.8,1,'Завтра воскресенье. Я думал, может, к тебе на завтрак.',portrait(1,-.52,1.75,.41)],
    [4.6,2,'К девяти. И, Лёш… Один. Пожалуйста.',drift([-2.36,1.67,3.6,.47,1.37,.41,34],[-3.73,2.27,5.31,1.29,1.19,.41,36])]
 ]],
 ['Тишина наверху','Финал　/　Корона',crewStage,[
    [3.4,5,'Подошёл к лицу жетон. Можешь оставить его себе.',twoShot],
    [3.4,1,'Отныне «Корона» работает на меня. И ты тоже.',portrait(1,-.46,1.75,.18)],
    [3.4,5,'Твоя сестра три раза звонила. Перезвони, пока берёт трубку.',drift([-1,1.42,3.93,1.1,1.4,0,32],[.87,1.59,3.98,.63,1.32,0,33])],
    [3.8,1,'Ник? Это я. Ты дома?..',portrait(1,.23,1.89,-.29)],
    [3.9,-1,'Через неделю у типографии появилась табличка «Сдаётся».',drift([.28,1.55,2.65,-.33,1.44,.26,31],[4.4,2.77,7.27,-.32,1.21,.23,36])]
 ]]
]
function rollFilm(opts){
    clearResponder();clearControls()
    backlot??=makeStage()
    film={...opts,loaded:performance.now(),index:0,time:0,clock:0,fov:eye.fov}
    show('toast',false)
}
function cinema(id,next){
    const [title,place,director,lines]=reels[id]
    rollFilm({id,next,director,lines})
    openMenu('cinema','<div class="movieTop"><div><small>'+place+'</small><b>'+title+'</b></div>'+btn('cinSkip','Пропустить  »')+'</div><div class="movieFoot"><div class="strip"></div><div class="movieLine"><section><small id="speaker"></small><b id="speech"></b></section>'+btn('cinNext','Далее  ›','cinNext')+'</div></div>')
    filmLine();movieFrame(0);prev=performance.now()
}
function filmLine(){
    const f=film,[duration,speaker,speech,cam]=f.lines[f.index]
    f.clock=f.lines.slice(0,f.index).reduce((a,r)=>a+r[0],0)
    Object.assign(f,{duration,speaker,time:0,cam,bar:document.querySelector('.movieFoot .strip')})
    text('speaker',speaker<0?'':peoplePack.actors[speaker].name+(speaker===1?'　/　'+(novel.flags[3]?'Волк':reputations[min(f.id,4)]):''));text('speech',speech)
    if(f.index===0||f.id===3&&f.index===1)tone(f.id===3?153:241,.16,.048,'sine')
}
function finishFilm(arg){
    const f=film
    players.forEach(({o})=>o.removeFromParent())
    eye.fov=f.fov;eye.updateProjectionMatrix();film=null
    closeMenu();f.next(arg);prev=performance.now()
}
function advanceFilm(skip=false){
    const f=film
    if(!f)return
    if(!skip&&++f.index<f.lines.length){filmLine();return}
    finishFilm()
}
function movieFrame(dt){
    const f=film
    if(!f||document.hidden)return
    if(f.clock===0&&[...wardrobe.values()].some(m=>!m.map.image)&&performance.now()-f.loaded<5000){
        $('shade').classList.add('developing');return
    }
    $('shade').classList.remove('developing')
    f.time+=dt;f.clock+=dt
    if(f.time>=f.duration){advanceFilm();return}
    const u=f.time/f.duration
    f.bar.style.width=(100*(f.index+u)/f.lines.length)+'%'
    f.director(f.clock,u,f.cam)
}

// A separate run keeps older saves and their chapter rewards, but has its own choices and films.
const oldPrint=account.fifthPrint||account.lastBus||account.edition||{}
const novel=account.pack24??={phase:account.fifthPrint?.phase??0,flags:[],seen:[],paid:account.fifthPrint?.paid||0,since:oldPrint.since||0,received:oldPrint.received||0,tracking:false,legacy:!!account.fifthPrint?.phase,best:account.fifthPrint?.phase||0}
const titles=['Последний заказ','Чужие долги','Свой на перроне','Голос района','Место во главе']
const crews=['Искры','Бакены','Стрелочники','Помеха','Корона']
const reputations=['Курьер','Водитель банды','Сборщик долгов','Правая рука','Главарь стаи']
const chapterPay=[6800,10900,16800,22500,86000]
const lessons=[
 ['Пицца остынет','Заказ в типографию. Ника просит задержаться на пять минут.','press'],
 ['Фотофиниш','В окне фотосалона поймай в кадр машины двух участников ночной гонки.','shop12'],
 ['Два победителя','Совмести оттиски на двух одинаковых пропусках в типографии.','press'],
 ['Свободное место','На автобусной остановке Глеб предложит тебе первую поездку за «Искры».','bus'],
 ['Чёрная майка','Пройди шесть арок на Южном кольце. Победитель получает место в банде.','south'],
 ['Плата за берег','Марат из «Бакенов» ждёт у грузовой станции. Вода уже дошла до ангаров.','rail'],
 ['Два ящика','Достань из воды жёлтые ящики с надписью «Касса».','truck'],
 ['Обратное течение','Верни питание насосам на пожарной станции.','fire'],
 ['Никого не бросаем','Разыщи Нику у порта. На крышах остались люди обеих банд.','shop4'],
 ['Три огонька','Подсвети прожектором три сигнала на крышах.','shop4'],
 ['Новая должность','У депо тебя ищет Воронова из банды «Стрелочники».','rail'],
 ['За медным фургоном','Держи фургон в кадре до конца записи. Внутри человек, которому ты должен был помочь.','cars'],
 ['Расписание лжи','Сверь время четырёх событий в журнале таксопарка.','taxi'],
 ['По старой дружбе','У автостанции Глеб ждёт ответа по своему долгу.','bus'],
 ['Пассажир в один конец','Найди на перроне кассира банды по приметам Глеба.','rail'],
 ['Частная волна','У типографии тебя ждёт Соня. Её банда «Помеха» торгует чужими тайнами.','press'],
 ['Второй голос','Совмести две дорожки на микшере в магазине электроники.','shop13'],
 ['Склейка','Собери из обрывков записи разговор о долге Глеба.','shop12'],
 ['Чьё имя?','Реши, кого выставить виноватым в прямом эфире.','press'],
 ['Перед всем городом','Переключай камеры по репликам. Не дай банде сорвать эфир.','press'],
 ['Пустой стул','Лев, глава «Короны», вызвал тебя к выставке в «Орбите».','bank1'],
 ['Пять зубцов','Освети афишу под лампой и найди три спрятанные буквы.','bank1'],
 ['Знак старшего','Собери круглый знак банд из фрагментов в типографии.','press'],
 ['Кто останется?','Встреться с Никой у бюро «Ключи». Выбери, кому достанется жетон.','agent'],
 ['Ограбление «Меридиана»','Зайди в банк и забери медный жетон главаря.','bank0'],
 ['Хвост','Выдержи погоню. При неудаче можно переиграть с выезда из банка.'],
 ['За одним столом','Узнай, кто пришёл встречать тебя после ограбления.'],
 ['Эпилог','История завершена. В журнале доступны открытые сцены и повтор.']
]
const chapterNo=()=>min(4,floor(novel.phase/5))
const currentLine=()=>lessons[novel.phase][0]
const footMission=()=>storyActive&&!task&&lessons[novel.phase][2]?spot(lessons[novel.phase][2]):null
let storyActive=!!novel.tracking
const cityTalks={
 0:[2,['Четыре сыра? На коробке моё имя, а заказал Глеб. Старик решил меня задобрить.','Вчера на гонке победили сразу двое. Одна и та же машина на двух фото. «Искры» теперь требуют с него две премии.','Ты же развозишь еду по всему городу. Узнаешь машины в лицо? В фотосалоне у окна стоит камера. За помощь заплачу.']],
 3:[0,['Подделал пропуск мой второй водитель. Мы выгнали его час назад.','Лёш, ты заработал свои деньги. Можешь идти домой. Или сядь за руль вместо него. Ты ведь уже понял, что «Искры» — банда?'],
  [['Выйду под своим именем','Так и запишу. Стартуешь с первой группой. У тебя 94 секунды.'],['Запиши меня как Волка','Волк? Ну ладно. В последнем заезде осталось одно место. Уложись в 78 секунд.']]],
 5:[7,['Сколько теперь берёте за проезд, гонщики? Вчера ваши парни перекрыли нам весь берег.','У меня в воде касса «Бакенов». А там, на крыше, мой младший брат. Сначала достанем ящики. Иначе меня свои же в реку кинут.','Один ящик отдам тебе. Потом запусти насосы. Катер сам по этому течению не пройдёт.']],
 8:[2,['В кассе деньги на ремонт наших домов. Марат их с жильцов собрал. Ты ведь знаешь, что теперь и сам живёшь на эти деньги?','Ладно. Вот рация. На одной крыше сидит брат Марата, на другой двое наших. К кому первым?'],
  [['К брату Марата','Ищи сигнал справа у воды. Скажу Марату, кто за него поручился.'],['К своим','Начни слева. Марат запомнит, сколько его брат ждал.']]],
 10:[3,['Ты вытащил людей, взял долю и купил Нике половину типографии. А теперь пришёл ко мне за работой.','У «Стрелочников» один должник. Твой Глеб. Утром он продал кассу «Искр», вечером объявил, что пустой. Вон он в медном фургоне.','Сними поездку, если мне не веришь. А потом сам решай, что с него взять.']],
 13:[0,['Ну как, нравится ходить за долгами? Помнишь, ты просил у меня взаймы на первый велосипед? Я потом месяц ел одну гречку.','Я сел в машину, когда деньги уже увезли. Кассир сейчас на второй платформе. Тёмный костюм, синий чемодан, билет в руке.'],
  [['Забрать ключи от гаража','Держи. Только дай мне вытащить велосипед. Он до сих пор там.'],['Записать долг на себя','Спрячь эту бумажку. Если кассир не заговорит, они придут к тебе.']]],
 15:[4,['Наши ребята называют себя «Помехой». Мы продаём то, о чём другие шепчутся. А ты, я слышала, теперь у Вороновой за правую руку.','Кассир оставил на перроне диктофон. Два разговора наложились друг на друга. Кто-то очень хотел, чтобы ты услышал только один.','В магазине за площадью есть микшер. Сведёшь запись — отдам тебе эфир. У меня к «Короне» тоже счёт.']],
 18:[4,['«Корона» забрала кассу и повесила долг на твоего друга. Воронова знала. Ты тоже теперь знаешь.','В эфире будет Глеб. Дашь ему договорить или свалишь всё на кассира?'],
  [['Назвать Воронову','Я придержу камеру на Глебе. У тебя восемь с половиной секунд на смену кадра.'],['Прикрыть Воронову','Тогда я ухожу сразу после эфира. Успевай за шесть с половиной секунд.']]],
 20:[5,['Моё кресло в «Короне» освободится к утру. Водителя пиццы на моё место никто бы не предложил. Сборщика долгов — запросто.','За этим столом сидит тот, у кого медный жетон. Сейчас он на выставке. Угадаешь в каком банке — считай, прошло первое испытание.','На афише был наш знак. Под лампой ещё можно разобрать буквы.']],
 23:[2,['В детстве ты вешал ключ от квартиры на шею. Боялся потерять. А теперь хочешь повесить на неё знак «Короны».','Я закрываю типографию на ночь. Если отдашь жетон Льву, он оставит тебе район. Если оставишь себе, все пять банд будут ждать твоего слова.','Что сказать Глебу? Ждать тебя утром?'],
  [['Отдать жетон Льву','Скажу, что придёшь к первой смене. Только не ври мне про последний раз.'],['Сам возглавлю «Корону»','Тогда не приходи. Я не хочу каждый раз думать, ты зашёл к сестре или за деньгами.']]]
}
const guestFor=n=>cityTalks[n]?.[0]
const conclusions={
 1:'У фургона и купе разные номера. На лобовых стёклах пропуск с одной и той же пятёркой.',
 2:'Два пропуска сошлись до последней царапины. Глеб просит встретиться без Ники.',
 6:'В конвертах адреса соседей и суммы. Марат молча отдаёт тебе один из конвертов.',
 7:'Катер пошёл к складам. У Ники есть прожектор и всего одна рация.',
 11:'У таксопарка Глеб вышел из машины с пустыми руками. Водитель кивает на журнал.',
 12:'Когда Глеб сел в фургон, касса уже была за рекой. Воронова требует его гараж в счёт долга.',
 16:'За голосом кассира слышно, как Лев называет твоё имя. На столе четыре обрезка ленты.',
 17:'«Пусть мальчишка заберёт гараж у Глеба. После этого ему некуда будет возвращаться».',
 21:'Под краской три буквы. МЕР. Ника узнала логотип «Меридиана». Осталось собрать знак.',
 22:'Пять зубцов, и у каждого своё имя. Лев вписал твоё вместо своего.'
}
const novelPlaces=[
 ['press','Типография «Смена»','Парковая • Типография',143,-248,0x117671,'#6be7c9','ТИПОГРАФИЯ   /   СМЕНА'],
 ['bank0','Банк «Меридиан»','Западный район • Банк',-261,-124,0x174e76,'#68bdff','МЕРИДИАН   /   БАНК'],
 ['bank1','Банк «Орбита»','Научный квартал • Банк',-421,-292,0x604479,'#cd9aff','ОРБИТА   /   БАНК']
]
paths.novel='<path d="M5 3h14v18l-7-4-7 4zM9 8h6M9 12h4"/>'
paths.bank='<path d="M2 9l10-6 10 6H2zM5 12v6M12 12v6M19 12v6M2 21h20"/>'
for(const [id,name,place,x,bz,c,color] of novelPlaces){
    const i=cityLots.findIndex(p=>p[0]===x&&p[1]===bz)
    if(i===-1)throw Error('Missing story plot '+id)
    const lot=cityLots.splice(i,1)[0];lot.splice(3,3,22,17,8)
    const bank=id!=='press'
    spots.push({id,x,z:bz+15,yaw:0,name,place,color,icon:bank?'bank':'novel',bank,act:bank?'Войти в банк':'Войти в типографию',info:bank?'Зайди в операционный зал. Ограбление доступно только в финале пятой главы в «Меридиане».':'Семейный цех Ники и Лёши. Во второй главе можно получить долю в деле.',pay:bank?'Операционный зал':'Доход от тиражей'})
}
function storyExteriors(s){
    for(const [id,name,place,x,z,c,color,sign] of novelPlaces){
        civicBuilding(s,x,z,'agent',sign,c)
        // The pedestrian entrance faces the south pavement.
        const b=s.children[s.children.length-1];b.rotation.y=0
        const g=group(s,x,.09,z)
        for(let k of [-1,1]){
            for(let j=0;j<3;j++){
                const u=k*(3.46+j*3.13)
                box(g,0xb7b9b8,u,2.1,8.52,.32,4,.46)
                box(g,0xe2d9be,u,3.8,8.58,.59,.22,.59)
                box(g,c,u,.38,8.58,.55,.64,.54)
            }
            box(g,c,k*2.7,1.08,9.12,.91,2.07,.6)
            box(g,shine(0x84f2cc),k*2.7,1.402,9.452,.681,.438,.073)
            box(g,ink,k*2.7,.865,9.453,.631,.099,.085)
        }
        label(g,id==='press'?'17    /    ПЕЧАТЬ':id==='bank0'?'М   •   01':'О   •   02',0,6.12,8.527,5.6,1.38,'#0b2637',color)
        bake(g)
    }
}
function shopRoyalties(){
    return novel.since?floor(clip(Date.now()-novel.since,0,8*3600000)*6800/3600000):0
}
function storyBadge(){
    const b=$('storyBtn')
    if(!b)return
    b.hidden=!['home','street'].includes(mode)||!!jobMode||!!task&&!task.plot
    b.innerHTML=icon('novel')+'<span>'+(footMission()?'Сюжет · '+currentLine():novel.phase===0?'Начать сюжет':novel.phase===27?'История · Финал':'Сюжет · Глава '+(chapterNo()+1))+'</span><kbd>J</kbd>'
}
function pressMenu(){
    if(novel.since){
        openMenu('press','<small>Семейное дело</small><h1>Типография «Смена»</h1>'+row('Твоя доля','6 800 ₽ / ч')+row('Уже получено',rub(novel.received))+row('В кассе',rub(shopRoyalties()),'earned')+btn('pressCollect','Собрать доход','yellow')+btn('resume','Закрыть'))
    }else pageMenu()
}
let conversation=null
function checkpoint(n){
    novel.best=max(novel.best||0,n);novel.phase=n;novel.tracking=storyActive=n<27
    save();storyBadge()
}
function pageMenu(){
    if(task&&!task.plot){notify('Сначала заверши текущее задание');return}
    const n=novel.phase,i=chapterNo(),tip=lessons[n],end=n===27
    const chapter=titles.map((title,j)=>'<div class="episode '+(j<i||end?'done':j===i?'current':'')+'"><i>0'+(j+1)+'</i><b>'+title+'</b><span>'+(j<i||end?'✓':j===i?min(n-j*5+1,j===4?7:5)+' / '+(j===4?7:5):'Позже')+'</span></div>').join('')
    const play=task?'Продолжить поездку':end?'Смотреть сцены':!n&&!novel.seen.length?'Начать историю':n>=25?'Продолжить':tip[2]===nearby?.id?'Начать задание':'К месту задания'
    const status=novel.legacy?'Новая история':n===27?(novel.flags[23]?'Глава «Короны»':'Хозяин района'):reputations[i]+'　/　«'+crews[i]+'»'
    const note=novel.legacy?'Старый прогресс сохранён. Начни «Чужую стаю» с первой главы или продолжи с прежнего этапа.':end?finalStory():n===0?'Лёша развозит пиццу на старом седане. Последний заказ приводит его к банде ночных гонщиков.':tip[1]
    openMenu('story','<small>'+status+'</small><h1>Чужая стая</h1>'+completionBars()+'<div class="episodes">'+chapter+'</div><div class="storyActions"><div class="message"><b>'+tip[0]+'</b><p>'+note+'</p></div>'+
        (novel.legacy?btn('newPack','Новый сюжет с начала','yellow')+btn('keepPack',end?'Оставить финал':'Продолжить с этого этапа'):end?btn('reelList',play,'yellow')+btn('againPrint','Пройти заново'):btn('plotGo',play,'yellow'))+
        '<div class="pair">'+(!novel.legacy&&!task&&tip[2]?btn('plotTrack','Поставить метку'):'')+btn('resume','Закрыть')+'</div>'+
        (storyActive||task?btn('plotLeave','Поставить сюжет на паузу','plotPause'):'')+'</div>')
}
function finalStory(){
    return (novel.flags[23]?'Ты возглавил «Корону». Ника сменила замок.':'Ты отдал жетон Льву и остался во главе своей банды.')+' '+(novel.flags[13]?'Глеб оставил свет в гараже.':'В гараже Глеба теперь пусто.')+' '+(novel.flags[18]?'Соня уехала из города.':'Соня выложила запись целиком.')
}
function storyWrap(){
    const chapter=chapterNo(),fresh=novel.paid<=chapter
    if(fresh){
        novel.paid=chapter+1
        account.cash+=chapterPay[chapter]
        earnXP('side')
        if(chapter===1&&!novel.since)novel.since=Date.now()
        if(chapter===4)takings.wins++
    }
    const note=[
        'Глеб бросает тебе чёрную майку «Искр». Утром ты удаляешь приложение курьера. В порту уже знают номер твоей машины.',
        '«Бакены» отдают тебе долю. Ника на эти деньги выкупает цех. Теперь ты ходишь за долгами и получаешь доход от типографии.',
        'Кассир оставил диктофон. Воронова вручила тебе ключи от своего офиса. Вчерашние друзья переходят на другую сторону улицы.',
        'В прямом эфире тебя назвали главарём «Стаи». Впервые звонит сам Лев из «Короны».',finalStory()][chapter]
    novel.phase=chapter===4?27:(chapter+1)*5
    novel.best=max(novel.best||0,novel.phase);novel.tracking=storyActive=false
    destination=null;save();tone(634);storyBadge()
    openMenu('chapter','<small>Глава 0'+(chapter+1)+'　 /　 Завершено</small><h1>'+titles[chapter]+'</h1>'+completionBars()+'<p>'+note+'</p><div class="tour">'+row('Награда',fresh?'+'+rub(chapterPay[chapter]):'Уже получена','earned')+row('Баланс',rub(account.cash))+'</div>'+btn(chapter===4?'reelList':'plotGo',chapter===4?'Смотреть сцены':'Начать главу '+(chapter+2),'yellow')+btn('resume','В город'))
}
function nextBeat(){
    const n=novel.phase
    if([4,9,14,19,26].includes(n)){storyWrap();return}
    checkpoint(n+1);destination=footMission()
    if(n===24){launchPursuit();return}
    if(n===25){continuePlot();return}
    const a=lessons[n+1]
    openMenu('chapter','<small>Глава 0'+(chapterNo()+1)+'　 /　 '+titles[chapterNo()]+'</small><h2>'+lessons[n][0]+'　✓</h2>'+
        (conclusions[n]?'<p>'+conclusions[n]+'</p>':'')+'<div class="message"><b>'+a[0]+'</b><p>'+a[1]+'</p></div>'+btn('plotGo',a[2]===lessons[n][2]?'Продолжить':'К месту задания','yellow')+btn('plotTrack','Добраться самостоятельно'))
}
function rememberFilm(id,next){
    cinema(id,()=>{
        if(!novel.seen.includes(id))novel.seen.push(id)
        if(id<5){novel.played??=[];novel.played[id]=true}
        save();next()
    })
}
function continuePlot(fast=true){
    if(task){if(task.plot)closeMenu();return}
    const n=novel.phase
    if(n===27)return pageMenu()
    if(!storyActive)checkpoint(n)
    const sceneId=n<=20&&n%5===0?n/5:-1
    if(sceneId>=0&&!novel.played?.[sceneId])return rememberFilm(sceneId,()=>continuePlot(fast))
    if(n===25)return launchPursuit()
    if(n===26)return rememberFilm(novel.flags[23]?6:5,storyWrap)
    const a=footMission()
    if(!a)return
    if(!fast){
        destination=a;mapPick=a.id
        if(mode==='home')enterStreet('home')
        if(!driving)walker.yaw=atan2(a.x-walker.x,walker.z-a.z)
        closeMenu();notify(a.place+' · '+currentLine());return
    }
    if(mode!=='street'||driving||dist(a,walker)>5.05)enterStreet(a.id,true)
    else closeMenu()
    meet(a)
}
function meet(a){
    if(!a||a!==footMission()||driving||task)return false
    const n=novel.phase
    if(n<=20&&n%5===0&&!novel.played?.[n/5]){continuePlot();return true}
    clearResponder();clearControls();destination=null
    if(cityTalks[n])startExchange(a)
    else if(n===24)branchOffice(a.id,true)
    else if(n===4||n===11)streetTrial(n)
    else if([1,6,9,14,19].includes(n))openSet(n)
    else openDesk(n)
    return true
}
function startExchange(at){
    const [id,lines,options]=cityTalks[novel.phase]
    const g=extra('meet',id)
    const to=atan2(at.x-walker.x,walker.z-at.z)
    walker.yaw=to;walker.pitch=-.024
    conversation={at,id,lines,options,actor:g,i:0,t:0,clock:0,reply:false}
    exchangeCard()
    animateExchange(0)
}
function exchangeCard(){
    const d=conversation,choose=d.options&&d.i===d.lines.length-1&&!d.reply
    const line=d.reply?d.reply:d.lines[d.i]
    d.t=0;d.choose=!!choose
    openMenu('talk','<section class="talkCard"><small>'+peoplePack.actors[d.id].name+'　 /　 «'+crews[chapterNo()]+'»'+'</small><p id="quote">'+line+'</p><div id="options">'+
        (choose?d.options.map(([txt],i)=>btn('say'+i,'<i>'+(i+1)+'</i>'+txt)).join(''):btn('talkNext',d.i===d.lines.length-1?'Договорились　E':'Дальше　E','yellow'))+'</div></section>')
}
function advanceExchange(answer){
    const d=conversation
    if(!d)return
    if(d.choose){
        if(!d.options[answer])return
        novel.flags[novel.phase]=answer;d.reply=d.options[answer][1];save();exchangeCard()
    }else if(++d.i<d.lines.length)exchangeCard()
    else{conversation=null;closeMenu();nextBeat()}
}
function animateExchange(dt){
    const d=conversation
    if(!d)return
    d.t+=dt;d.clock+=dt
    courier.street(dt,walker)
    streetCast(boulevard)
    const g=d.actor,w=g.o.position
    if(boulevard.userData.player)boulevard.userData.player.visible=false
    const angle=atan2(walker.x-w.x,walker.z-w.z)
    const t=d.clock,say=d.t<min(5,$('quote').textContent.length*.055)
    g.o.rotation.y=angle+.045*sin(t*2.7)
    const pose=d.choose||!say?'idle':(d.i+g.id)%3===1&&d.t<1.38?'point':'explain'
    perform(g,t,pose,say,.078*cos(t),0,.077*sin(t*2),d.reply?.52:.16)
    handTalk(g,t,say)
    dialogueAct(g,t,d.t,min(5,$('quote').textContent.length*.055),say,$('quote').textContent,d.i,pose)
    softenGesture(g,t)
    g.o.updateMatrixWorld(true)
    const distance=1.69
    eye.position.set(w.x+distance*sin(angle+.125*sin(t*.4)),1.57+.026*sin(t*.66),w.z+distance*cos(angle+.125*sin(t*.4)))
    eye.lookAt(w.x,1.21,w.z);useWorld(boulevard)
}
function leaveStory(){
    if(conversation)conversation=null
    if(field)closeSet()
    deskGame=null
    if(task?.plot)stopPlot()
    novel.tracking=storyActive=false;destination=null;save();closeMenu()
    notify('Сюжет на паузе · продолжить на J')
}
function storyCommand(code){
    if(overlay==='clue')return deskAction(code)
    if(overlay==='field')return setAction(code)
    if(code==='story')pageMenu()
    else if(code==='newPack'&&novel.legacy&&overlay==='story'){novel.legacy=false;novel.flags=[];novel.played=[];checkpoint(0);continuePlot()}
    else if(code==='keepPack'&&novel.legacy&&overlay==='story'){novel.legacy=false;save();pageMenu()}
    else if(code==='cinNext'&&film)advanceFilm()
    else if(code==='cinSkip'&&film)advanceFilm(true)
    else if(code==='talkNext'&&conversation)advanceExchange()
    else if(/^say[0-1]$/.test(code)&&conversation)advanceExchange(+code.at(-1))
    else if((code==='plotGo'||code==='plotTrack')&&['story','chapter','retry'].includes(overlay))continuePlot(code==='plotGo')
    else if(code==='plotLeave'||code==='cancelTask'&&task?.plot)leaveStory()
    else if(code==='pressCollect'&&novel.since&&overlay==='press'){
        const sum=shopRoyalties()
        if(sum>0){novel.received+=sum;novel.since=Date.now();account.cash+=sum;save();tone(652)}
        pressMenu()
    }else if(code==='againPrint'&&novel.phase===27){
        openMenu('ending','<small>Повтор истории</small><h2>Пройти другой путь?</h2><p>Деньги, цех и открытые ролики сохранятся. Выплаты за главы выдаются один раз.</p>'+btn('resetPrint','Начать с первой главы','yellow')+btn('story','Назад'))
    }else if(code==='resetPrint'&&novel.phase===27&&overlay==='ending'){
        novel.flags=[];novel.played=[];novel.legacy=false;checkpoint(0);rememberFilm(0,()=>continuePlot())
    }else if(code==='reelList'&&novel.phase===27){
        const list=reels.map((r,i)=>novel.seen.includes(i)?btn('replay'+i,r[0]):'').join('')
        openMenu('reels','<small>Чужая стая　 /　 '+novel.seen.length+' из '+reels.length+'</small><h2>Сцены</h2><div class="pair movieList">'+list+'</div>'+btn('story','В журнал','yellow'))
    }else if(/^replay[0-6]$/.test(code)&&overlay==='reels'&&novel.seen.includes(+code.at(-1)))cinema(+code.at(-1),()=>storyCommand('reelList'))
    else return false
    return true
}

// Three driving sequences in the live street simulation. The crew lends a car if the player's is in limp mode.
let shadowVan=null
function plotCar(kind,steps,call){
    clearResponder();closeMenu()
    if(kind==='gates')southernStart()
    else seat(true)
    const loan=carHP()<40
    task={plot:kind,id:7,stage:0,steps,call,lines:[],damage:0,seconds:0,loan}
    destination=null;auto.detour=null
    if(loan)notify('Глеб дал подменную машину до конца задания')
}
function streetTrial(n){
    if(n===4){
        const pts=[[-2,324],[-22,364],[-66,365],[-110,375],[-98,431],[-105,463]]
        plotCar('gates',pts.map(([x,z],i)=>[x,z,'Арка '+(i+1),'']),'Зелёный коридор')
        task.limit=novel.flags[3]?78:94
        markTask()
        if(!task.loan)notify('Проезжай через зелёные арки со скоростью от 15 км/ч')
    }else{
        plotCar('tail',[[0,0,'Медный фургон','']],'Наблюдение')
        const start={x:walker.x,z:walker.z},target=spot('taxi'),line=routeTo(start,target)
        const car=courier.sedan('Van',0xe47526)
        shadowVan={car,path:line,step:1,x:start.x,z:start.z,record:0,lost:0}
        boulevard.add(car.o)
        steerRide(shadowVan,22)
        walker.yaw=atan2(shadowVan.x-walker.x,walker.z-shadowVan.z)
        task.steps[0][0]=shadowVan.x;task.steps[0][1]=shadowVan.z
        markTask()
        if(!task.loan)notify('Держи фургон в кадре · дистанция 10–42 м')
    }
    closeMenu();positionCar(0);driveCamera()
}
function launchPursuit(){
    if(novel.phase!==25||!storyActive||task)return
    if(mode!=='street'||driving||dist(walker,spot('bank0'))>7)enterStreet('bank0',true)
    plotCar('escape',[[walker.x,walker.z,'Оторвись от патруля','']],'Розыск')
    startChase();closeMenu();driveCamera()
    if(!task.loan)notify('Держись в движении, пока не закончится розыск')
}
function stopPlot(){
    if(!task?.plot)return
    clearChase()
    if(shadowVan)shadowVan.car.o.removeFromParent()
    shadowVan=null;task=null;markTask()
    auto.body?.o.removeFromParent();auto.body=null;auto.id=-1;parkedCar=null;unseat();destination=null
    closeMenu()
}
function plotAction(){}
function finishLeg(){if(task?.plot){stopPlot();nextBeat()}}
function failTrial(title,why){
    stopPlot()
    openMenu('retry','<small>Контрольная точка · '+currentLine()+'</small><h2>'+title+'</h2><p>'+why+'</p>'+btn('plotGo','Повторить этап','yellow')+btn('plotLeave','В город'))
}
function streetStoryTick(dt){
    if(carHP()<6)return failTrial('Машина повреждена','Глеб даст подменную машину для повторной попытки.')
    if(task.plot==='gates'){
        if(task.seconds>task.limit)return failTrial('Закончилась смена','У кольца держись правее. Проезжай сквозь арки без остановки.')
        if(dist(walker,driveTarget())<8.5&&auto.speed>=15/3.6){
            tone(490+task.stage*74)
            if(++task.stage===task.steps.length)return finishLeg()
            markTask()
        }
    }else if(task.plot==='tail'){
        const v=shadowVan
        const d=dist(v,walker)
        if(task.seconds>2)steerRide(v,dt*clip(11-(d-22)*.16,4,13))
        const inFrame=d>0&&((v.x-walker.x)*sin(walker.yaw)-(v.z-walker.z)*cos(walker.yaw))/d>.38
        const good=d>=10&&d<=42&&inFrame
        if(good&&auto.speed>2.2)v.record+=dt
        v.lost=clip(v.lost+(d>61||d<5?dt:-dt*1.72),0,8)
        v.hint=!inFrame?'Развернись к фургону':d<10?'Увеличь дистанцию':d>42?'Фургон уходит':auto.speed<2.2?'Начни движение':'Идёт запись'
        task.steps[0][0]=v.x;task.steps[0][1]=v.z
        if(taskMarker)taskMarker.position.set(v.x,.055,v.z)
        if(v.record>=12)return finishLeg()
        if(v.lost>=8||v.step>=v.path.length)return failTrial('Сигнал потерян','Езжай за фургоном. Запись идёт, пока он перед тобой на расстоянии от 10 до 42 м.')
    }else if(chase)pursuit(dt)
}
function streetStoryHUD(){
    if(task.plot==='gates'){
        const d=round(dist(walker,driveTarget()))
        text('next','Арка '+(task.stage+1)+' из 6　·　'+d+' м')
        text('part',ceil(task.limit-task.seconds)+' с　/　от 15 км/ч　·　'+(task.stage===1?'Правее на кольце':'Без остановки'))
    }else if(shadowVan){
        text('next',shadowVan.hint||'Езжай за фургоном')
        text('part','10–42 м　/　Запись '+floor(shadowVan.record)+' из 12 с'+(shadowVan.lost>1?'　·　Потеря через '+ceil(8-shadowVan.lost)+' с':''))
    }else if(chase){
        text('where','Меридиан　/　Погоня')
        text('next','Розыск　'+ceil(chase.remaining)+' с　·　Патруль '+round(dist(chase,walker))+' м')
        text('part',chase.lock>.1?'Задержание　'+round(chase.lock/7*100)+'%':abs(auto.speed)<4?'Разгонись выше 15 км/ч':'Продолжай движение по городу')
        show('pin',false)
    }
}
function addGreenGate(g,q){
    const road=metro.project(q)
    g.rotation.y=atan2(road.dx,road.dz)
    const neon=shine(0x5cf8b5)
    for(const k of [-1,1]){
        box(g,neon,k*5.2,2.38,0,.17,4.76,.17)
        box(g,0x114541,k*5.2,.46,0,.55,.92,.46)
    }
    box(g,neon,0,4.69,0,10.48,.21,.21)
    for(let k of [-1,1])label(g,'СТВОР  0'+(task.stage+1),0,4.25,.126*k,2.76,.665,'#073a36','#86ffe2',k===1?0:pi)
}
function startChase(){
    const car=serviceFleet[0]??=responseVehicle(0)
    boulevard.add(car.o)
    const start=closestLane({x:walker.x-23*sin(walker.yaw),z:walker.z+23*cos(walker.yaw)},p=>dist(p,walker)>13)
    chase={car,x:start.x,z:start.z,trail:routeTo(start,walker).slice(1).map(q=>({x:q.x,z:q.z})),time:0,lock:0,remaining:novel.flags[23]?21:18}
    car.o.position.set(start.x,.023,start.z);car.o.rotation.y=-start.yaw
}
function clearChase(){
    if(chase)chase.car.o.removeFromParent()
    chase=null
}
function siren(car,t){
    car.flash.forEach((light,i)=>light.material.color.setHex(floor(t*7)%2===i?(i?0xff312c:0x48cbff):(i?0x761416:0x092e69)))
}
function pursuit(dt){
    const h=chase
    h.time+=dt
    const p=h.trail.at(-1)
    if(!p||dist(p,walker)>1.77)h.trail.push({x:walker.x,z:walker.z})
    const d=dist(h,walker)
    const speed=min(28,9.3+h.time*.061+d*.137)
    let budget=h.time<2.8?0:dt*speed
    while(h.trail.length&&budget>.001&&d>3.97){
        const q=h.trail[0],l=dist(h,q),f=min(1,budget/max(.001,l))
        const yaw=atan2(h.x-q.x,h.z-q.z)
        if(l>.03)h.car.o.rotation.y=yaw
        h.x=mix(h.x,q.x,f);h.z=mix(h.z,q.z,f);budget-=max(.001,l)
        if(f===1)h.trail.shift()
    }
    h.car.o.position.set(h.x,.023,h.z);siren(h.car,h.time)
    h.lock=clip(h.lock+dt*(d<8?1:-1.6),0,7)
    if(h.lock>=7)return failTrial('Догнали','Погоня начнётся снова от банка. Повторять ограбление не нужно.')
    if(abs(auto.speed)>=15/3.6&&d>8)h.remaining-=dt
    if(h.remaining<=0)finishLeg()
}

let deskGame=null
const printPanels={
 2:['Стол печатника','Перетащи бирюзовый оттиск на красный или двигай его стрелками.'],
 7:['Машинный зал','Нужны уровни 3, 5 и 1. Выбери бак, затем второй бак. Вода течёт до упора.'],
 12:['Журнал таксопарка','Восстанови порядок событий. Выбирай карточки от самого раннего к последнему.'],
 16:['Две дорожки','Настрой частоту и сдвиг так, чтобы обе записи совпали.'],
 17:['Звонок Льва','Собери разговор по смыслу. Выбери реплики в исходном порядке.'],
 21:['Ультрафиолет','Води светом по афише. Найди три знака и нажми на каждый под лучом.'],
 22:['Эмблема «Короны»','Поверни четыре секции нажатием. В центре должно получиться одно кольцо.']
}
const transcripts={
 12:['22:40 · Кассир выехал с деньгами','Через 8 минут · такси пересекло мост','22:51 · Глеб вышел из гаража','Без пяти одиннадцать · Глеб сел в фургон'],
 17:['Вера, ты уже забрала деньги?','Да, Лев. А как же Глеб?','Запиши долг на него. Пришли Лёшу.','Пусть мальчишка заберёт гараж у Глеба.']
}
function openDesk(n){
    const offsets=[[.19,.67],[.52,.27],[.81,.61]]
    deskGame={n,x:-3,y:2,water:[9,0,0],from:-1,picked:[],freq:5,phase:1,turn:[1,3,2,1],spots:offsets,found:[],lamp:[.5,.5]}
    const [title,tip]=printPanels[n]
    openMenu('clue','<header class="deskHead"><div><small>0'+(chapterNo()+1)+'　/　'+currentLine()+'</small><h2>'+title+'</h2></div>'+btn('deskExit','В город '+icon('close'),'miniExit')+'</header><p class="deskHint">'+tip+'</p><div id="evidence"></div><div id="deskResult" aria-live="polite"></div>')
    $('modal').dataset.desk=n
    paintDesk()
}
// Keep the canvas mounted for the entire drag, including pointer capture on touch screens.
const registerStep=23
function registerBoard(d){
    const arrows=[['regYM','Вверх',0],['regXM','Влево',-90],['regXP','Вправо',90],['regYP','Вниз',180]]
    const padMarkup=arrows.map(([cmd,label,deg])=>'<button data-cmd="'+cmd+'" aria-label="'+label+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate('+deg+'deg)"><path d="M12 20V4m-7 7 7-7 7 7"/></svg></button>').join('')
    $('evidence').innerHTML='<canvas id="evidenceBoard" width="760" height="346" aria-label="Перемещай бирюзовый оттиск пальцем или мышью"></canvas><div class="registerPad">'+padMarkup+'<button data-cmd="deskReset" title="Сначала" aria-label="Сначала"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg></button></div>'
    $('deskResult').innerHTML='<span id="registerNote"></span>'+btn('deskWin','Дальше　→','yellow')
    // Swipes can suppress the synthetic click that follows the next touch.
    const pad=$('evidence').querySelector('.registerPad')
    let directTouch=false
    pad.onpointerdown=e=>{
        directTouch=e.pointerType==='touch'
        const cmd=e.target.closest('button')?.dataset.cmd
        if(cmd&&directTouch&&e.isPrimary){e.preventDefault();deskAction(cmd)}
    }
    pad.onclick=e=>{if(directTouch&&e.detail)e.stopPropagation()}
    const board=$('evidenceBoard')
    let grab=null
    board.onpointerdown=e=>{
        if(e.button!==0||grab||d!==deskGame)return
        board.setPointerCapture(e.pointerId)
        const b=board.getBoundingClientRect()
        grab={id:e.pointerId,x:e.clientX,y:e.clientY,startX:d.x,startY:d.y,
              stepX:b.width*registerStep/board.width,stepY:b.height*registerStep/board.height}
    }
    board.onpointermove=e=>{
        if(e.pointerId!==grab?.id||d!==deskGame)return
        const x=clip(grab.startX+round((e.clientX-grab.x)/grab.stepX),-4,4)
        const y=clip(grab.startY+round((e.clientY-grab.y)/grab.stepY),-4,4)
        if(x!==d.x||y!==d.y){d.x=x;d.y=y;paintDesk()}
    }
    board.onpointerup=e=>{
        board.onpointermove(e)
        if(e.pointerId===grab?.id)grab=null
    }
    board.onlostpointercapture=board.onpointercancel=e=>{if(e.pointerId===grab?.id)grab=null}
}
function registerUpdate(d){
    if(!$('evidenceBoard'))registerBoard(d)
    const matched=!d.x&&!d.y
    if(matched&&!d.solved)tone(593,.09)
    d.solved=matched
    const board=$('evidenceBoard')
    board.classList.toggle('aligned',matched)
    evidenceArt(board,d)
    text('registerNote',matched?'✓ Оттиски совпали':'Осталось шагов　'+(abs(d.x)+abs(d.y)))
    $('deskResult').querySelector('button').disabled=!matched
}
function counterBtns(name,value,label){
    return '<div class="adjust">'+btn(name+'M','−')+'<span>'+label+'　<b>'+value+'</b></span>'+btn(name+'P','+')+'</div>'
}
function paintDesk(hint=''){
    const d=deskGame,n=d.n,holder=$('evidence')
    if(n===2)return registerUpdate(d)
    let isDone=false,body=''
    if(n===7){
        body='<div class="pumps">'+d.water.map((v,i)=>btn('pour'+i,'<span style="height:'+(v/[9,5,4][i]*100)+'%"></span><b>'+v+' / '+[9,5,4][i]+'</b><small>Нужно '+[3,5,1][i]+'</small>',i===d.from?'selected':'')).join('')+'</div>'
        isDone=d.water.join()==='3,5,1'
    }else if(transcripts[n]){
        body='<div class="fragments">'+(n===12?[2,0,3,1]:[3,1,0,2]).map(i=>btn('clip'+i,'<b>'+(d.picked.includes(i)?d.picked.indexOf(i)+1:'·')+'</b>'+transcripts[n][i],d.picked.includes(i)?'picked':'')).join('')+'</div>'
        isDone=d.picked.length===4
    }else if(n===22){
        body='<div class="rotary">'+d.turn.map((r,i)=>btn('turn'+i,'<svg viewBox="0 0 100 100" style="transform:rotate('+90*([0,1,3,2][i]+r)+'deg)"><path d="M24 100A76 76 0 0 1 100 24M35 100A65 65 0 0 1 100 35M63 100A37 37 0 0 1 100 63M8 45V8H45M14 54V14H54"/><circle cx="65" cy="65" r="7"/></svg>')).join('')+'</div>'
        isDone=d.turn.every(v=>v===0)
    }else{
        body='<canvas id="evidenceBoard" width="760" height="346"></canvas>'
        if(n===16){
            body+=counterBtns('freq',d.freq,'Частота')+counterBtns('phase',d.phase,'Сдвиг')
            isDone=d.freq===3&&d.phase===4
        }else{hint='Проявлено '+d.found.length+' / 3';isDone=d.found.length===3}
    }
    holder.innerHTML=body
    d.solved=isDone
    $('deskResult').innerHTML=isDone?btn('deskWin','Готово　·　Дальше','yellow'):'<span>'+hint+'</span>'+btn('deskReset','Сначала')
    if($('evidenceBoard')){
        const canvas=$('evidenceBoard')
        if(n===21){
            const move=e=>{
                const b=canvas.getBoundingClientRect()
                d.lamp=[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]
                evidenceArt(canvas,d)
            }
            canvas.onpointermove=move
            canvas.onpointerdown=e=>{
                move(e)
                const id=d.spots.findIndex(([x,y])=>hypot((d.lamp[0]-x)*2.19,d.lamp[1]-y)<.117)
                if(id>=0&&!d.found.includes(id)){d.found.push(id);tone(623);paintDesk()}
            }
        }
        evidenceArt(canvas,d)
    }
}
function evidenceArt(canvas,d){
    const g=canvas.getContext('2d')
    g.fillStyle='#061d2c';g.fillRect(0,0,760,346)
    g.lineWidth=1;g.strokeStyle='#39586974'
    for(let i=0;i<760;i+=24){g.beginPath();g.moveTo(i,0);g.lineTo(i,346);g.moveTo(0,i);g.lineTo(760,i);g.stroke()}
    if(d.n===21){
        g.fillStyle='#33566b';g.fillRect(0,275,760,72)
        for(let i=0;i<14;i++){
            const h=93+floor(53*sin(i*1.72)+64*cos(i*3)+63)
            g.fillStyle=i%2?'#224152':'#3e6170';g.fillRect(i*56,278-h,54,h)
            for(let k=0;k<4;k++)for(let j=0;j<h-25;j+=22){
                g.fillStyle=sin(k*12+i*4+j)>.6?'#ebaf68':'#0a1e2b'
                g.fillRect(i*56+6+k*12,290-h+j,6,12)
            }
        }
        const u=d.lamp[0]*760,v=d.lamp[1]*346
        const glow=g.createRadialGradient(u,v,0,u,v,92)
        glow.addColorStop(0,'#bf95ffcb');glow.addColorStop(1,'#8855ff00')
        g.fillStyle=glow;g.fillRect(0,0,760,346)
        d.spots.forEach(([x,y],i)=>{
            const a=x*760,b=y*346,found=d.found.includes(i)
            g.fillStyle=found?'#69ffb2':hypot(a-u,b-v)<90?'#fffbd9':'#90dfff4d'
            g.font='900 43px Arial';g.fillText(['М','Е','Р'][i],a-16,b+15)
        })
        return
    }
    for(let k=0;k<2;k++){
        g.save();g.globalCompositeOperation='lighter'
        g.lineWidth=4;g.strokeStyle=g.fillStyle=k?'#37c4ab':'#e2535b'
        if(d.n===16){
            g.beginPath()
            for(let i=0;i<760;i++){
                const v=i/760*tau*(k?d.freq:3)+(k?d.phase:4)*pi/5
                g.lineTo(i,173+sin(v)*83+cos(v*2)*36)
            }
            g.stroke()
        }else{
            g.translate(380+d.x*k*registerStep,173+d.y*k*registerStep)
            for(let r of [109,94,52]){g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}
            for(let j=0;j<20;j++){g.fillRect(-2,98,4,8);g.rotate(pi/10)}
            g.font='900 50px Arial';g.textAlign='center';g.fillText('V',0,17)
            g.strokeRect(-266,-13,114,26);g.strokeRect(152,-13,114,26)
        }
        g.restore()
    }
}
function deskAction(code){
    const d=deskGame
    if(!d)return false
    if(code==='deskExit'){leaveStory();return true}
    if(code==='deskWin'&&d.solved){deskGame=null;tone(762);nextBeat();return true}
    if(code==='deskReset'){
        if(d.n===2){d.x=-3;d.y=2;paintDesk()}
        else openDesk(d.n)
        return true
    }
    const k=+code.at(-1),by=code.endsWith('P')?1:-1
    let hint=''
    if(/^reg[XY][MP]$/.test(code)){
        const key=code[3].toLowerCase();d[key]=clip(d[key]+by,-4,4)
    }else if(/^turn[0-3]$/.test(code))d.turn[k]=(d.turn[k]+1)%4
    else if(/^clip[0-3]$/.test(code)){
        if(k===d.picked.length)d.picked.push(k)
        else if(!d.picked.includes(k)){hint='Этот фрагмент идёт позже.';tone(122)}
    }else if(/^pour[0-2]$/.test(code)){
        if(d.from===-1)d.from=k
        else{
            const m=min(d.water[d.from],[9,5,4][k]-d.water[k])
            d.water[d.from]-=m;d.water[k]+=m;d.from=-1
        }
    }else if(code.startsWith('freq'))d.freq=clip(d.freq+by,1,7)
    else if(code.startsWith('phase'))d.phase=clip(d.phase+by,0,9)
    else return true
    if(d.n===16)tone(120+20*d.freq+11*d.phase)
    paintDesk(hint);return true
}

// Scenes playable from the campaign. Load only the set being visited.
let field=null
const playSets=new Map()
const jobNotes={
 1:'Поймай в рамке оранжевый фургон, затем синее купе. Пробел — снять.',
 6:'Веди магнит над жёлтыми ящиками. Когда качание стихнет, нажми пробел.',
 9:'Наведи луч на мигающий сигнал и задержись на нём. Ищи людей на трёх крышах.',
 14:'Найди пассажира по описанию и подтверди выбор.',
 19:'Следи за репликами. Выбирай камеру с говорящим клавишами 1, 2 и 3.'
}
function playSet(n){
    if(playSets.has(n))return playSets.get(n)
    const s=scene(true),g=group(s),a={s,items:[]}
    s.background=new T.Color(0x243b53)
    s.fog=new T.Fog(0x426279,22,56)
    s.userData.sun.castShadow=false;s.userData.sun.position.set(-5,8,7)
    const steel=0x203341,amber=shine(0xffc15e),mint=shine(0x80e9c2)
    if(n===6||n===9){
        box(g,0x195478,0,-.55,0,66,.68,63)
        for(let i=0;i<81;i++)box(g,i%2?0x286181:0x387899,sin(i*47)*14,-.192,-13+i*.36,.51+1.23*sin(i*31)**2,.022,.035)
        if(n===6){
            box(g,steel,0,-.106,0,14,.372,8)
            for(let k of [-1,1]){
                box(g,0xebb446,6.34*k,.19,0,.195,.16,8)
                for(let z of [-3.48,3.48])box(g,0xffac2a,k*6.6,2.01,z,.154,4,.21)
            }
            for(let i=0;i<12;i++){
                const x=(i%4-1.5)*2.83,z=(floor(i/4)-1)*2.42,o=group(s,x,.136,z)
                const gold=i===2||i===8
                box(o,gold?0xe7a735:[0x743c36,0x316680,0x3e564b][i%3],0,.56,0,2.43,1.14,1.81)
                for(let q=0;q<7;q++)box(o,steel,-1+q*.339,.55,.909,.046,1.1,.02)
                for(let q of [-1,1])box(o,steel,1.13*q,1.13,0,.081,.066,1.855)
                const tag=label(o,gold?'КАССА':'ПОРТ  /  '+(31+i),0,1.142,0,1.57,.58,gold?'#ffcd56':'#213748',gold?'#422519':'#91b0c1')
                tag.rotation.x=-pi/2;bake(o);a.items.push({o,x,z,gold})
            }
            a.magnet=group(s)
            tube(a.magnet,steel,0,2,0,.032,4)
            tube(a.magnet,0xff831e,0,0,0,.33,.32,.54,20)
            tube(a.magnet,amber,0,-.134,0,.526,.075,.541,20)
            a.mark=new T.Mesh(new T.RingGeometry(.56,.63,38),mint);s.add(a.mark);a.mark.rotation.x=-pi/2
        }else{
            for(let i=0;i<12;i++){
                const x=(i%4-1.5)*3.76,z=(floor(i/4)-1)*3.55,h=.82+(i*7%5)*.24
                box(g,0x384861,x,h*.5-.16,z,3.13,h,2.85)
                box(g,i%3?0x50687a:0x3a6e93,x,h-.1,z,3.24,.146,2.94)
                for(let j=0;j<4;j++)box(g,j%2?amber:steel,x+(j-1.5)*.611,h*.46,z+1.43,.34,.47,.031)
                box(g,steel,x+.84,h+.3,z-.74,.72,.765,.751)
                if([1,4,11].includes(i)){
                    const beacon=ball(s,amber,x,h+.19,z,.175,.22,.175,2)
                    if(i===11){
                        for(let y=0;y<5;y++)tube(g,y%2?0xff653b:0xf9eed6,x+1,h+.65+.3*y,z-.8,.29,.3,.28)
                        tube(g,amber,x+1,h+2.18,z-.8,.246,.41,.243)
                    }
                    const person=extra('rooftop'+i,i===1?8:i===4?7:9)
                    person.o.position.set(x-.56,h-.04,z+.1);s.add(person.o)
                    a.items.push({x,z,beacon,person})
                }
            }
            a.search=new T.SpotLight(0xfff9cd,21,16,.174,.32,.41);s.add(a.search,a.search.target)
            a.search.position.set(0,9,0)
        }
    }else{
        const road=n===1,studio=n===19
        box(g,road?0x2a3645:0x5c6366,0,-.14,0,66,.273,28)
        for(let j=-12;j<=12;j++){
            const x=j*2.7
            box(g,road?0x4a4741:steel,x,2.8,-5,2.69,5.6,.33)
            for(let l=0;l<3;l++)box(g,studio?0x135575:l===1||j%3===0?0xffbc7b:0x476988,x,1.06+l*1.73,-4.76,2.25,1.44,.034)
            if(road){
                box(g,0xf2dda3,x,.008,1.7,1.54,.013,.087)
                box(g,0x778893,x,.116,-3.3,2.68,.22,2.65)
            }
        }
        if(road){
            for(let i=0;i<4;i++){
                const car=courier.sedan(['Van','SUV','R34','GT'][i],[0xe77016,0xd4cdc1,0x134bd0,0x9f2451][i])
                car.o.rotation.y=-pi/2;s.add(car.o)
                if(i===0)for(let k of [-1,1])box(car.shell,0xcb2627,k*1.044,1.22,.11,.04,.183,3.84)
                a.items.push(car)
            }
            label(g,'СМЕНА　•　ТИПОГРАФИЯ',0,3,-4.64,7.83,.83,'#163535','#ffeaab')
        }else{
            const ids=studio?[4,0,2]:[7,0,5,9]
            if(studio){
                box(g,steel,0,1.97,-3.892,14,4.46,.49)
                label(g,'ГОРОД　/　ПРЯМОЙ ЭФИР',0,2.34,-3.61,6.34,.66,'#102233','#7cf2df')
                for(let k of [-1,1])for(let i=0;i<8;i++)box(g,i%3?mint:amber,k*(3.52+i*.23),1.83,-3.6,.059,3.2-.84*sin(i),.08)
            }else{
                label(g,'ВОКЗАЛ　 /　 ПЛАТФОРМА 2',0,3.18,-4.655,7.14,.984)
                box(g,0xfcd049,0,.009,1.2,25,.016,.148)
            }
            ids.forEach((id,j)=>{
                const x=(j-(ids.length-1)*.5)*2.16
                const man=extra('set'+n,id)
                s.add(man.o);man.o.position.set(x,0,0);shadow(g,x,0,1.41,.84,.019)
                if(!studio){
                    const c=[0x235dd1,0xd44524,0xfaab28,0x204ad8][j]
                    box(g,c,x+.52,.342,.13,.378,.66,.324)
                    for(let k of [-1,1]){
                        box(g,steel,x+.52+.1*k,.795,.13,.029,.28,.036)
                        ball(g,ink,x+.52+.124*k,.051,.23,.055)
                    }
                    box(g,steel,x+.52,.929,.13,.246,.04,.047)
                    if(j===3)box(man.b[6],0xffedb5,.024,-.077,.097,.153,.092,.012)
                }else{
                    box(g,steel,x,.56,.513,1.531,1.111,.516)
                    box(g,mint,x,.985,.79,1.51,.031,.03)
                    label(g,peoplePack.actors[id].name,x,.724,.792,1.115,.32,'#0e293e','#ffe9b8')
                }
                a.items.push({man,x,id})
            })
        }
    }
    bake(g);playSets.set(n,a);return a
}
const cues20=[[0,'Глеб, сколько с тебя потребовали?'],[1,'Весь гараж. Вместе с машинами.'],[2,'У меня здесь запись их звонка.'],[1,'Я узнал голос Льва. А кто с ним?'],[0,'Ника, назови имя.'],[2,'Воронова. Она работает на «Корону».']]

function openSet(n){
    preload()
    const f=field={n,set:playSet(n),fov:eye.fov,t:0,x:0,z:0,vx:0,vz:0,dx:0,dz:0,keys:new Set(),count:0,j:0,lock:0,pick:-1,until:0}
    const dir=(id,icon)=>btn('dir'+id,icon)
    const controls=n===19?['Соня','Глеб','Ника'].map((name,k)=>btn('cam'+k,(k+1)+'　'+name)).join(''):n===1?btn('useSet','Снять　 /　 Пробел','yellow'):dir('L','←')+(n===14?'':dir('U','↑')+dir('D','↓'))+dir('R','→')+(n===9?'':btn('useSet',n===6?'Магнит':'Выбрать','yellow'))
    openMenu('field','<div class="fieldTop"><div><small>0'+(chapterNo()+1)+'　/　'+currentLine()+'</small><b id="fieldAim"></b></div>'+btn('setExit','Пауза')+'</div><div class="cameraMark" id="frameMark"></div><div class="fieldLow"><span id="fieldTip"></span><div>'+controls+'</div></div>')
    if(n===6)f.set.items.forEach(q=>{q.o.visible=true;q.o.position.y=.136})
    if(n===9)f.set.items.forEach(q=>{q.done=false;q.beacon.material=shine(0xffba39)})
    if(n===9){f.x=novel.flags[8]?-2.5:2.5;f.z=novel.flags[8]?-1.9:1.9}
    $('frameMark').hidden=n!==1&&n!==9
    fieldFrame(0)
}
function closeSet(){
    if(!field)return
    eye.fov=field.fov;eye.updateProjectionMatrix();field=null
}
function fieldFail(txt){field.until=field.t+1.3;field.note=txt;tone(151,.11)}
function setAction(code){
    const f=field
    if(!f)return false
    if(code==='setExit'){leaveStory();return true}
    if(code.startsWith('dir')){
        const k=code.at(-1),d=(k==='L'||k==='U')?-1:1
        if(f.n===14)f.j=(f.j+d+4)%4
        else if(k==='L'||k==='R')f.x=clip(f.x+d*.56,-6.2,6.2)
        else f.z=clip(f.z+d*.56,-4,4)
        return true
    }
    if(f.n===19&&/^cam[012]$/.test(code)){
        const j=f.pick=+code.at(-1)
        if(j===cues20[f.count][0]){f.count++;f.lock=0;tone(521)}
        else{f.lock=0;fieldFail('В кадре другой гость. Нужна другая камера.')}
    }else if(code==='useSet'){
        if(f.n===1){
            if(abs(f.set.items[f.count*2].o.position.x)<2.13){tone(662);f.count++;f.flash=.12}
            else fieldFail('Промах. Подожди следующий круг.')
        }else if(f.n===6&&!f.lift){
            const q=f.set.items.find(a=>a.gold&&a.o.visible&&hypot(a.x-f.mx,a.z-f.mz)<.83)
            if(q){f.lift=q;f.liftTime=0;tone(284)}
            else fieldFail('Совмести кольцо с центром жёлтого ящика')
        }else if(f.n===14){
            if(f.j===3)f.count=1
            else fieldFail('Проверь одежду, цвет багажа и билет в руке.')
        }
    }
    if(f.count>=({1:2,6:2,9:3,14:1,19:6})[f.n]){closeSet();nextBeat()}
    return true
}
function fieldFrame(dt){
    if(!field||document.hidden)return
    const f=field,{n,set}=f,t=f.t+=dt,{s,items}=set
    const key=(a,b)=>+(f.keys.has(a)||f.keys.has(b))
    const dx=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),dz=key('KeyS','ArrowDown')-key('KeyW','ArrowUp')
    let aim='',tip=jobNotes[n],lens=48
    if(n===1){
        items.forEach((q,i)=>{
            q.o.position.set((t*4.86+22+i*12)%48-24,.038,0)
            for(const w of q.wheels)w.rim.rotation.x+=dt*4.86/w.r
        })
        eye.position.set(0,2.36,9.3);eye.lookAt(0,.94,0);lens=31
        aim=(f.count?'02 / 02　Синее купе':'01 / 02　Оранжевый фургон')
        $('frameMark').classList.toggle('caught',abs(items[f.count*2].o.position.x)<2.13)
        f.flash=max(0,(f.flash||0)-dt)
        $('frameMark').style.background=f.flash?'#fff9':''
    }else if(n===6||n===9){
        const mag=n===6
        if(!f.lift){
            const g=1-exp(-dt*7)
            f.vx=mix(f.vx,dx*4,g);f.vz=mix(f.vz,dz*4,g)
            f.x=clip(f.x+f.vx*dt,-6.3,6.3);f.z=clip(f.z+f.vz*dt,-4.4,4.4)
        }
        if(mag){
            const sub=max(1,ceil(dt*60)),step=dt/sub
            for(let i=0;i<sub;i++)for(const c of ['x','z']){
                const name='d'+c,u='m'+c;f[u]??=0
                f[name]+=(42*(f[c]-f[u])-6.7*f[name])*step
                f[u]+=f[name]*step
            }
            if(f.lift){
                const q=f.lift
                f.liftTime+=dt
                q.o.position.y=.136+f.liftTime*1.96
                f.mx=q.x;f.mz=q.z
                if(f.liftTime>1.05){
                    q.o.visible=false;f.lift=null;f.count++;tone(716)
                    if(f.count===2){closeSet();nextBeat();return}
                }
            }
            set.magnet.position.set(f.mx,f.lift?f.lift.o.position.y+1.37:2.33,f.mz)
            set.mark.position.set(f.mx,1.312,f.mz)
            eye.position.set(0,14,7.41);eye.lookAt(0,.97,0);lens=51
            aim='Ящики　'+f.count+' / 2　·　'+(f.lift?'Подъём':'WASD')
        }else{
            eye.position.set(f.x,10,f.z+2.7);eye.lookAt(f.x,1.3,f.z);lens=55
            set.search.position.set(f.x,9,f.z);set.search.target.position.set(f.x,1,f.z)
            let active=false
            for(const q of items){
                q.beacon.scale.setScalar(q.done?.78:1.04+.39*sin(t*8))
                perform(q.person,t,q.done?'idle':'wave')
                if(!q.done&&hypot(q.x-f.x,q.z-f.z)<.92){
                    active=true;f.lock+=dt
                    if(f.lock>=1.12){q.done=true;q.beacon.material=shine(0x67fac7);f.count++;tone(711);f.lock=0}
                }
            }
            if(!active)f.lock=0
            if(f.count===3){closeSet();nextBeat();return}
            const a=items.filter(q=>!q.done).sort((a,b)=>dist(f,a)-dist(f,b))[0]
            aim='Спасено '+f.count+' / 3　·　'+(active?'Сигнал '+floor(f.lock/1.12*100)+'%':'WASD　'+(abs(a.x-f.x)>.8?a.x>f.x?'→':'←':'')+(a.z>f.z?'↓':'↑'))
            $('frameMark').classList.toggle('caught',active)
        }
    }else{
        const tv=n===19
        let cx=0
        if(tv){
            const [speaker,phrase]=cues20[f.count],line=f.count===5&&novel.flags[18]?'Кассир. Остальную запись мы не покажем.':phrase
            f.lock+=dt
            const span=novel.flags[18]?6.5:8.5
            if(f.lock>span){f.count=max(0,f.count-1);f.lock=0;fieldFail('Эфир прервался. Вернулись на одну реплику.')}
            aim='В эфире　'+f.count+' / 6　·　'+ceil(span-f.lock)+' с'
            tip=peoplePack.actors[items[speaker].id].name+'　«'+line+'»'
            const focus=f.pick<0?0:items[f.pick].x
            cx=f.cx=mix(f.cx||0,focus,1-exp(-dt*10))
            eye.position.set(cx*.77,1.59,f.pick<0?7:3.74);eye.lookAt(cx,1.21,0);lens=35
        }else{
            cx=f.cx=mix(f.cx??items[f.j].x,items[f.j].x,1-exp(-dt*9))
            aim='Платформа 2　/　Пассажир '+(f.j+1)+' из 4'
            tip='Тёмный костюм, синий чемодан'+(novel.flags[13]?' и билет в руке.':'. Билет в руке.')+'　← → выбрать'
            eye.position.set(cx,1.4,4.37);eye.lookAt(cx,.954,0);lens=36
        }
        for(const [j,{man}] of items.entries()){
            const on=tv&&j===cues20[f.count][0]
            const pose=on?'explain':!tv&&j===3?'read':'idle'
            man.o.rotation.y=.076*sin(t+j)+(tv&&!on?.28*Math.sign(items[cues20[f.count][0]].x-man.o.position.x):0)
            perform(man,t+j,pose,on,.055*sin(t*2+j),0,0,on?.36:.08)
            handTalk(man,t+j,on);softenGesture(man,t+j)
        }
    }
    eye.fov=lens;eye.updateProjectionMatrix();useWorld(s)
    text('fieldAim',aim);text('fieldTip',t<f.until?f.note:tip)
}

// Both branches are public interiors. The final mission is the only armed visit.
const takings=account.vaults??={bank0:0,bank1:0,wins:0}
const lobbies={}
let arena,raid=null,chase=null
function finaleAvailable(id){
    return id==='bank0'&&novel.phase===24&&storyActive&&footMission()===spot(id)&&!task&&!driving
}
function branchOffice(id,story=false){
    if(mode!=='street'||driving||task||raid||!spot(id)?.bank||dist(spot(id),walker)>6)return
    if(story&&!finaleAvailable(id))return
    clearResponder();clearControls()
    arena=lobbies[id]??=buildVault(id)
    raid={id,story,keys:new Set(),old:eye.fov,x:0,z:6.8,yaw:0,pitch:.014,aimX:0,aimY:0,t:0,step:0,bob:0,
          recoil:0,door:0,left:82,grab:false,hits:new Set(),cool:0,info:0,zoom:false,ready:false,ammo:6}
    openMenu('arcade','<header class="bankHead"><small>'+(story?'05　/　Ограбление · Меридиан':spot(id).name)+'</small><strong id="bankObjective"></strong></header>'+
        '<div class="bankBtns"><b id="bankTime"></b>'+btn('raidExit',story?'Отложить　Esc':'На улицу　Esc')+'</div>'+
        '<div id="sight"></div><div class="bankTips"><strong id="bankTip"></strong><p>WASD　идти　·　Shift　бег　·　← →　поворот　·　E　действие'+(story?'　·　ПКМ　прицел　·　ЛКМ　выстрел':'')+'</p></div>')
    const panel=$('modal')
    panel.oncontextmenu=e=>e.preventDefault()
    panel.onpointermove=aimBank
    panel.onpointerdown=e=>{
        if(!raid||e.target.closest('button'))return
        aimBank(e)
        if(e.button===2){raid.zoom=true;panel.setPointerCapture(e.pointerId)}
        if(e.button===0)blast()
    }
    panel.onlostpointercapture=panel.onpointerup=()=>{if(raid)raid.zoom=false}
    vaultFrame(0)
}
function aimBank(e){
    const r=raid
    if(!r)return
    r.aimX=e.clientX/innerWidth*2-1;r.aimY=1-e.clientY/innerHeight*2
    if(e.buttons===2||!r.ready&&e.buttons===1){
        r.yaw+=e.movementX*.004;r.pitch=clip(r.pitch-e.movementY*.003,-.57,.66)
    }
}
function buildVault(id){
    const s=scene(true),g=group(s),orb=id==='bank1'
    const ink=orb?0x372443:0x102936,brass=0xc39a5d,steel=0x516374,wood=0x70412e
    const light=shine(0xffedb5),lit=shine(0x71ffe4),red=shine(0xff673a),tile=0xd4cbbc
    s.userData.sun.castShadow=false
    s.userData.sun.position.set(1,8,7)
    s.add(new T.HemisphereLight(0xbde9ff,0x59679c,.63))
    box(g,ink,0,-.074,-1.5,16,.14,21)
    for(let i=-6;i<6;i++)for(let j=-9;j<7;j++){
        const x=(i+.5)*1.333,z=(j+.5)*1.333
        box(g,abs(x)<1.9?ink:(i+j)%2?tile:0xbcb8b2,x,0,z,1.321,.022,1.321)
    }
    box(g,ink,0,6.26,-1.5,16,.32,21)
    for(const k of [-1,1]){
        box(g,ink,k*8,3,-1.5,.18,6,21)
        box(g,wood,k*4.74,2.95,-7,6.4,6.1,.38)
        box(g,brass,k*1.52,2.07,-6.8,.12,4.14,.36)
        box(g,brass,k*1.19,.018,-1.5,.04,.012,21)
        for(let i=0;i<8;i++){
            const z=8-i*2.08
            box(g,wood,k*7.9,1.18,z,.12,2.3,1.96)
            box(g,0x25445c,k*7.88,3.8,z,.18,2.76,1.76)
            box(g,light,k*7.77,3.8,z,.12,2.53,.1)
            box(g,brass,k*7.74,2.38,z,.15,.1,2.1)
            box(g,0x344656,k*4.7,6.07,z,6.25,.25,1.78)
            box(g,light,k*4.7,5.92,z,5.8,.058,.081)
        }
        for(const z of [-4,1.7,6.8]){
            tube(g,ink,k*6.86,3,z,.435,6,.45,24)
            for(const y of [.15,.37,5.56,5.84])tube(g,brass,k*6.86,y,z,.506,.139,.506,24)
            for(let j=0;j<14;j++)tube(g,brass,k*6.86+.44*cos(j*tau/14),2.95,z+.44*sin(j*tau/14),.019,5.09)
        }
        const desk=group(g,k*4.86,0,1.04,-k*pi/2)
        box(desk,wood,0,.54,0,5.42,1.08,1.18)
        for(let i=-17;i<=17;i++)box(desk,brass,i*.148,.55,.6,.018,.88,.038)
        box(desk,ink,0,1.1,0,5.59,.104,1.34)
        for(let j of [-1.52,0,1.52]){
            box(desk,steel,j,1.198,.15,.32,.153,.12)
            box(desk,ink,j,1.374,.15,.55,.3,.071)
            box(desk,lit,j,1.323,.193,.072,.022,.021)
        }
        const seat=group(g,k*4.53,0,5.65,pi)
        box(seat,wood,0,.21,0,3.28,.36,.78)
        for(let j of [-1,0,1]){
            box(seat,ink,j*1.08,.46,0,1.04,.165,.8)
            box(seat,ink,j*1.08,.79,-.36,1.04,.76,.14)
        }
        for(let j=0;j<8;j++)box(g,brass,k*(1.9+j*.77),2.94,-6.77,.035,5.89,.1)
        for(let j=0;j<6;j++)for(let i=0;i<5;i++){
            const x=k*(2.34+j*.969),y=.46+i*1.073
            box(g,steel,x,y,-11.8,.935,1.04,.43)
            box(g,brass,x,y,-11.552,.27,.11,.08)
        }
    }
    box(g,ink,0,5.04,-7,4.4,2.24,.42)
    box(g,ink,0,3,-12,16,6.08,.3)
    box(g,ink,0,3,9,16,6.08,.18)
    for(let k of [-1,1]){
        box(g,0x59748b,k*.83,1.68,8.85,1.61,3.36,.1)
        box(g,brass,k*.22,1.19,8.72,.068,.8,.108)
    }
    label(g,'В Ы Х О Д',0,3.78,8.72,2.32,.56,'#0c5042','#baffdf',pi)
    label(g,orb?'О Р Б И Т А':'М Е Р И Д И А Н',0,5.19,-6.71,5.84,.83,'#132431','#ffe6ab')
    for(let z of [4,-2]){
        for(let j=0;j<3;j++){
            const r=1.48-.42*j
            tube(g,j===1?light:brass,0,5.82-j*.17,z,r,.16,r,48)
        }
    }
    box(g,ink,0,.52,-10,1.76,1.04,1.16)
    box(g,brass,0,1.055,-10,1.84,.052,1.21)
    box(g,lit,0,1.12,-10,.99,.081,.51)
    label(g,'V    /    КОРОНА',0,2.7,-11.78,3.3,.52,'#172a39','#ffe2ad')
    bake(g)
    const plate=group(s,0,1.53,-10)
    box(plate,0xfb9759,0,0,0,.77,.53,.04)
    label(plate,'V',0,0,.024,.52,.39,'#9b4626','#ffdeb1')
    const gate=group(s,0,0,-6.47),wheel=group(gate,0,2,0)
    box(gate,0x14222a,0,2,-.25,3,4,.34)
    for(const [r,c,z] of [[2.03,brass,.01],[1.92,ink,.12],[1.77,steel,.23],[1.5,ink,.32],[.58,brass,.39],[.45,ink,.45]])tube(wheel,c,0,0,z,r,.12,r,64,pi/2)
    for(let i=0;i<16;i++){
        const a=i*tau/16
        tube(wheel,brass,1.633*sin(a),1.633*cos(a),.313,.061,.17,.061,12,pi/2)
        if(i%2===0)box(wheel,steel,.94*cos(a),.94*sin(a),.43,1.09,.135,.12,0,0,a)
    }
    bake(wheel)
    const locks=[]
    for(const x of [-5.62,-3.16,3.16,5.62]){
        const pivot=group(s,x,abs(x)>4?3.44:2.08,-6.5)
        for(const [r,c,z] of [[.83,brass,0],[.75,ink,.09],[.616,steel,.187],[.54,ink,.246]])tube(pivot,c,0,0,z,r,.118,r,40,pi/2)
        const core=group(pivot,0,0,.363)
        tube(core,red,0,0,0,.433,.12,.433,32,pi/2)
        tube(core,light,0,0,.07,.224,.082,.224,24,pi/2)
        for(let i=0;i<4;i++)box(core,red,.621*sin(i*pi/2),.621*cos(i*pi/2),.03,.099,.098,.056)
        const done=tube(pivot,lit,0,0,.356,.448,.138,.448,32,pi/2)
        locks.push({pivot,core,done})
    }
    const gun=group(s),c=0x0fa1bb
    box(gun,c,0,-.06,.02,.205,.211,.71)
    box(gun,0xfa7637,0,-.19,.24,.14,.354,.17)
    for(let k of [-1,1]){
        tube(gun,0x83e5ed,.102*k,.016,-.051,.066,.519,.066,14,pi/2)
        tube(gun,brass,.102*k,.016,.205,.049,.041,.049,14,pi/2)
    }
    tube(gun,0xff6823,0,.068,-.312,.133,.28,.126,20,pi/2)
    tube(gun,ink,0,.068,.066,.095,.479,.095,20,pi/2)
    for(let j=0;j<4;j++)box(gun,lit,0,.159,.18-j*.051,.082,.011,.024)
    bake(gun)
    const ray=tube(s,light,0,0,0,.013,1,.013)
    const teller=extra('lobby',orb?5:6)
    s.add(teller.o);teller.o.position.set(-5.83,.022,1.16);teller.o.rotation.y=1.43
    const alarm=new T.PointLight(0xff3720,0,11)
    alarm.position.set(0,4.2,-4);s.add(alarm)
    return {s,plate,teller,gate,wheel,gun,ray,locks,alarm}
}
function bankUse(){
    const r=raid
    if(!r)return
    if(!r.story){
        if(r.z>6&&abs(r.x)<2.1)return endRaid(false,true)
        r.info=6;return
    }
    if(!finaleAvailable(r.id))return endRaid(false,true)
    if(!r.ready&&r.z<3.8){r.ready=true;tone(177);return}
    if(r.door>=1&&r.z< -8&&abs(r.x)<1.86&&!r.grab){
        r.grab=true;r.yaw=pi;r.pitch=0;r.aimX=r.aimY=0;tone(825)
    }else if(r.grab&&r.z>6&&abs(r.x)<2.1)endRaid(true)
}
function blast(){
    const r=raid
    if(!r?.ready||r.cool>0||r.hits.size===4||!finaleAvailable(r.id))return
    r.recoil=1;r.ammo--;r.cool=r.ammo?.235:1.28
    tone(112,.08,.105,'triangle');tone(62,.12,.064,'sawtooth')
    const hit=v3(r.aimX,r.aimY,.5).unproject(eye).sub(eye.position).normalize()
    const ray=new T.Ray(eye.position.clone(),hit)
    let target=ray.at(12,v3())
    for(const [j,l] of arena.locks.entries()){
        const center=l.core.getWorldPosition(v3())
        const d=(center.z-r.z)/hit.z
        if(!r.hits.has(j)&&hit.z<-.01&&r.z> -5.69&&d>0&&ray.at(d,v3()).distanceTo(center)<.57){
            r.hits.add(j);target=center;tone(585+66*r.hits.size,.15,.077,'sine',.056)
            break
        }
    }
    const from=arena.gun.localToWorld(v3(0,.068,-.43))
    arena.ray.position.copy(from).lerp(target,.5)
    arena.ray.scale.y=target.distanceTo(from)
    arena.ray.quaternion.setFromUnitVectors(v3(0,1,0),target.sub(from).normalize())
}
function endRaid(won=false,exit=false){
    const r=raid
    if(!r)return
    const panel=$('modal')
    panel.onpointermove=panel.onpointerdown=panel.onlostpointercapture=panel.onpointerup=panel.oncontextmenu=null
    raid=null;eye.fov=r.old;eye.updateProjectionMatrix();clearControls()
    if(won&&r.grab&&finaleAvailable(r.id)){closeMenu();return nextBeat()}
    if(!r.story)return closeMenu()
    if(exit)return leaveStory()
    failTrial('Зал закрыт','Сигнализация сработала раньше, чем ты вышел на улицу. Возвращайся к началу ограбления.')
}
function vaultFrame(dt){
    const r=raid
    if(!r||document.hidden)return
    const {s,plate,teller,gate,wheel,gun,ray,locks,alarm}=arena
    const key=k=>+r.keys.has(k)
    const active=r.ready&&!r.grab,free=!r.story
    r.t+=dt;r.cool=max(0,r.cool-dt);r.info-=dt;r.recoil=max(0,r.recoil-6.8*dt)
    if(r.cool===0&&!r.ammo){r.ammo=6;tone(374)}
    if(r.ready&&(r.left-=dt)<=0)return endRaid()
    r.yaw+=(key('ArrowRight')-key('ArrowLeft'))*dt*1.86
    r.pitch=clip(r.pitch+dt*(key('ArrowUp')-key('ArrowDown')),-.62,.66)
    const z=key('KeyW')-key('KeyS'),x=key('KeyD')-key('KeyA')
    const speed=(key('ShiftLeft')?6.6:4.08)*dt/max(1,hypot(x,z))
    const valid=(x,z)=>abs(x)<6.31&&z<8.19&&z> -8.97&&
        !(abs(x)>3.76&&z> -2.13&&z<4.2)&&!(abs(x)>2.48&&abs(z-5.65)<.81)&&
        (z> -5.51||r.door>=1&&abs(x)<1.14)
    const dx=(z*sin(r.yaw)+x*cos(r.yaw))*speed,dz=(-z*cos(r.yaw)+x*sin(r.yaw))*speed
    if(valid(r.x+dx,r.z))r.x+=dx
    if(valid(r.x,r.z+dz))r.z+=dz
    r.bob+=hypot(dx,dz)*2.12
    eye.position.set(r.x,1.63+.024*sin(r.bob*2),r.z)
    eye.rotation.set(r.pitch+r.recoil*.015,-r.yaw,.006*cos(r.bob),'YXZ')
    eye.fov=mix(eye.fov,r.zoom?43:67,1-exp(-dt*13));eye.updateProjectionMatrix();eye.updateMatrixWorld(true)
    if(r.hits.size===4)r.door=min(1,r.door+dt*.49)
    gate.position.x=4.1*blendCut((r.door-.23)/.77)
    wheel.rotation.z=-pi*blendCut(r.door*1.78)
    plate.visible=!r.grab&&!free;plate.rotation.y=r.t*1.54
    for(const [i,l] of locks.entries()){
        l.core.visible=active&&!r.hits.has(i);l.done.visible=r.hits.has(i)
        l.core.rotation.z=(i%2?-1:1)*r.t*2
        l.pivot.position.y=(i===1||i===2?2.08:3.46)+(l.core.visible?.49*sin(1.76*r.t+i*2):0)
    }
    alarm.intensity=r.ready?14+12*sin(r.t*9):0
    perform(teller,r.t,r.ready?'read':'idle',r.info>0,0,0,r.ready?.37:0,r.info>0?.57:0)
    teller.o.position.y=.022-(r.ready?.44:0)
    gun.visible=active&&r.hits.size<4
    ray.visible=r.recoil>.33
    if(gun.visible){
        gun.scale.setScalar(.29)
        gun.position.set(.128+.005*sin(r.bob),-.125+.006*sin(2*r.bob)-(!r.ammo?.088:0),-.31+r.recoil*.049).applyQuaternion(eye.quaternion).add(eye.position)
        gun.quaternion.copy(eye.quaternion);gun.rotateY(.174-r.aimX*.51);gun.rotateX(.084+r.aimY*.39+r.recoil*.18)
    }
    show('sight',gun.visible)
    $('sight').style.left=((1+r.aimX)*50)+'%';$('sight').style.top=((1-r.aimY)*50)+'%'
    text('bankTime',r.ready?ceil(r.left)+' с':'')
    const exit=r.z>6&&abs(r.x)<2.1
    text('bankObjective',free?'Операционный зал':!r.ready?'Пройди в центр зала':r.grab?'Вернись к выходу':r.hits.size<4?'Светящиеся диски　'+r.hits.size+' / 4':r.door<1?'Дверь открывается…':'Забери жетон «Короны»')
    text('bankTip',free?r.info>0?r.x< -2.2&&abs(r.z-1)<3?'Сотрудник　·　Выставка жетонов закрыта. Зайдите утром.':'Подойди к стойке слева от входа':exit?'E　Выйти на улицу':'E　Спросить о выставке':
        !r.ready?r.z<3.8?'E　Начать ограбление':'Двигайся вперёд　W':r.grab?exit?'E　Выбежать к машине':'Беги к зелёной табличке «Выход»':
        r.hits.size<4?!r.ammo?'Перезарядка…':'Аква-5　·　Свинцовые шарики　'+r.ammo+' / 6　·　Целься в оранжевые огни':r.z< -8?'E　Забрать жетон':'Пройди через круглую дверь')
    useWorld(s)
}
function bankCommand(code){
    if(overlay!=='arcade')return false
    if(code==='raidExit')endRaid(false,true)
    return true
}

paths.phone='<rect x="5.5" y="2" width="13" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>'
paths.dial='<path d="M3 4l4-1 3 6-2 2c1 3 3 5 6 6l2-3 6 3-2 4C10 22 1 11 3 4z"/>'
paths.user='<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
let rideQuote=null,requestCar=null,passengerCar=null
account.cityTrips??=0
function phoneHome(){
    if(!['home','street'].includes(mode))return
    const app=(code,key,name,bg)=>'<button data-cmd="'+code+'"><i style="--bg:'+bg+'">'+icon(key)+'</i><span>'+name+'</span></button>'
    const top='<div class="phoneBar"><b>'+timeText(360+minute)+'</b><i></i><b>▮▮▮　5G</b></div><div class="phTop"><div><small>День '+(account.days+1)+' · Ур. '+rank()+'</small><h2>'+rub(account.cash)+'</h2></div>'+btn('resume',icon('close'))+'</div>'
    const call=app('callCab','taxi','Вызвать такси','#ffbe38')+app('callPatrol','police','Полиция','#6db6ff')+app('callRescue','fire','Пожарные','#ff876d')
    let all=app('inventory','bag','Инвентарь','#83dbbd')+app('story','novel','Сюжет','#ffbf58')+app('map','map','Карта','#82d9af')+app('side','flag',task||requests.pending?'Задание':'Просьбы','#dcaff5')+app('market','trade','Бизнес','#72e9d8')
    if(!driving){
        all+=app('driveCar','car','За руль','#a3c4ff')+app('salon','key','Автосалон','#ffd4a2')+app('realty','home','Риелтор','#ffc2d6')+app('ringDrive','flag','Юг · кольцо','#9ed8bb')+
        app('taxi','taxi','Таксист','#efdc82')+app('busWork','bus','Автобус','#83e1df')+app('stationPolice','police','Патруль','#a6bafa')+app('stationFire','fire','Пожарный','#ffb18e')
        all+=app('duty-pizza','pizza','Пиццайоло','#ffac76')+app('duty-computer','computer','Сборка ПК','#87dfff')+app('duty-signal','signal','Диспетчер','#93e8c5')
        all+=app('duty-mechanic','mechanic','Механик','#ff967d')+app('duty-power','power','Энергетик','#f6d05a')
        all+=app('duty-crane','crane','Крановщик','#ffba50')+app('duty-lift','lift','Погрузчик','#86dbc1')+app('duty-drone','drone','Аэрофото','#8dcffb')
        if(inStudio())all+=app('studio','cam','Студия','#e5adff')
        if(novel.since)all+=app('myPress','novel','Мой цех','#b3dc89')
    }else{
        if(models[auto.id]&&!task?.plot)all+=app('route247','trade',auto.detour?'К заданию':'24/7 · Ремонт','#84daba')
        if(models[auto.id]&&account.repairKits&&carHP()<100)all+=app('useKit','key','Починить × '+account.repairKits,'#ffb875')
        all+=app('resetCar','car','На дорогу','#a2d0ff')+(task?app('cancelTask','close','Отменить','#ffb89b'):app('exitCar','key','Выйти','#efdc82'))
        if(!task||task.id===3)all+=app('taxi','taxi','Таксист','#efdc82')
    }
    const message=requestCar?'<button class="phNote" data-cmd="cancelCall">'+icon('dial')+'<span><b>'+requestCar.name+' · '+(requestCar.arrived?'на месте':'в пути')+'</b>Отменить вызов</span></button>':
    '<button class="phNote" data-cmd="story">'+icon('user')+'<span><b>'+lessons[novel.phase][0]+'  ·  Сюжет</b>'+lessons[novel.phase][1]+'</span></button>'
    openMenu('phone',top+'<button class="phoneProgress" data-cmd="reqBook"><b>Игра '+percentGame(progressStats().total)+'</b><span>Сюжет '+percentGame(progressStats().story)+'　·　Просьбы '+requests.done.length+'/30</span><strong>›</strong></button>'+message+'<small>Вызвать к себе</small><div class="apps calls">'+call+'</div><small>Приложения</small><div class="apps">'+all+'</div><div class="phBottom"><span>'+km(account.weekend.meters)+' за рулём</span><span>'+account.weekend.trips+' заданий</span></div>'+btn('resume',driving?'Продолжить поездку':'Закрыть телефон','phExit'))
}
function availableCall(){
    if(!driving&&!task)return true
    openMenu('callNote','<small>Городские вызовы</small><h2>'+(task?'Сначала заверши задание':'Припаркуйся и выйди из машины')+'</h2><p>Вызов оформляется пешком или из дома.</p>'+btn('leisure','В телефон')+btn('resume','Продолжить','yellow'))
    return false
}
function nearestStop(p){
    return closestLane(p,a=>!blockedCity(a.x,a.z,1.22)&&!boulevard.userData.impacts.onFoot(a.x,a.z,.37))
}
function taxiPlanner(q=null){
    if(!availableCall())return
    preload()
    const pos=mode==='home'?spot('home'):walker,base=nearestStop(pos)
    rideQuote=null
    if(q){
        const lane=nearestStop(q)
        const site=spots.filter(a=>!a.inactive&&dist(q,a)<14).sort((a,b)=>dist(q,a)-dist(q,b))[0]
        const route=routeTo(base,lane)
        const length=round(route.slice(1).reduce((s,a,i)=>s+dist(a,route[i]),0))
        const cost=account.cityTrips<3?0:max(50,round(length*.72))
        const to=site?{x:site.x-sin(site.yaw)*4.65,z:site.z+cos(site.yaw)*4.65,yaw:site.yaw}:!blockedCity(q.x,q.z,.34)&&!boulevard.userData.impacts.onFoot(q.x,q.z,.38)&&dist(q,lane)<18?{x:q.x,z:q.z,yaw:lane.yaw}:lane
        rideQuote={base,lane,route,length,to,site,name:site?.name||'Точка на карте',cost}
    }
    const t=rideQuote
    const opts=spots.filter(a=>!a.inactive).map(a=>'<option value="'+a.id+'" '+(a===t?.site?'selected':'')+'>'+a.name+'</option>').join('')
    openMenu('cabMap','<canvas id="rideAtlas" width="800" height="800"></canvas><div class="ridePanel"><small>Маяк　/　Пассажир</small><h2>Куда едем?</h2><p>Нажми на карту или выбери адрес. Жёлтая точка покажет место высадки.</p><select id="rideAddress"><option value="">Выбрать адрес</option>'+opts+'</select>'+
    (t?row(t.name,t.length+' м')+row('Стоимость',t.cost?rub(t.cost):'Бесплатно','earned'):'')+
    (account.cityTrips<3?'<p>Бесплатных поездок осталось '+(3-account.cityTrips)+'</p>':'')+
    (!t?'':t.length<10?'<p>Ты уже рядом.</p>':t.cost>account.cash?'<p>Не хватает '+rub(t.cost-account.cash)+'</p>':btn('orderCab','Вызвать такси','yellow'))+btn('leisure','Назад')+'</div>')
    const c=$('rideAtlas'),ctx=c.getContext('2d')
    radar(c,true,true)
    if(t){
        ctx.setTransform(800/1240,0,0,800/1240,794*800/1240,691*800/1240)
        ctx.lineWidth=5;ctx.strokeStyle='#ffcc4b';ctx.beginPath()
        for(const a of t.route)ctx.lineTo(a.x,a.z)
        ctx.lineTo(t.to.x,t.to.z);ctx.stroke()
        ctx.beginPath();ctx.arc(t.to.x,t.to.z,16,0,tau);ctx.fillStyle='#ffcf54';ctx.fill()
        ctx.lineWidth=4;ctx.strokeStyle='#092435';ctx.stroke()
    }
    $('rideAddress').onchange=e=>taxiPlanner(spot(e.target.value))
    c.onclick=e=>{const b=c.getBoundingClientRect();taxiPlanner({x:(e.clientX-b.left)/b.width*1240-794,z:(e.clientY-b.top)/b.height*1240-691})}
}
function taxiModel(){
    if(passengerCar)return passengerCar
    const m=passengerCar=courier.sedan('Sedan',0xffb108)
    box(m.shell,ink,0,1.581,.061,.633,.185,.238)
    label(m.shell,'ТАКСИ',0,1.582,.185,.59,.159,'#ffb800','#071827')
    for(let k of [-1,1]){
        const side=group(m.shell,k*.937,.831,.05,k*pi/2)
        box(side,ink,0,0,0,2.52,.156,.036)
        for(let i=0;i<14;i++)box(side,0xffc42c,(i-6.5)*.167,i%2?.037:-.037,.021,.124,.071,.017)
    }
    return m
}
function clearResponder(){
    if(!requestCar)return
    requestCar.car.o.removeFromParent()
    if(requestCar.crew)requestCar.crew.removeFromParent()
    requestCar=null;show('callPin',false);show('crewBeacon',false)
}
function callVehicle(kind){
    if(!availableCall())return
    const cab=kind==='cab',q=cab?rideQuote:null
    if(cab&&(!q||overlay!=='cabMap'||account.cash<q.cost||q.length<10))return
    clearResponder()
    if(mode==='home')enterStreet('home')
    const idx=kind==='fire'?1:0,car=cab?taxiModel():(serviceFleet[idx]??=responseVehicle(idx))
    const pt=cab?q.base:nearestStop(walker),mid=metro.project(pt)
    const lane=mid.seg.rd.line,point=lane.indexOf(mid.seg.a)
    const dir=cos(pt.yaw)*(-mid.dz)+sin(pt.yaw)*mid.dx>=0?1:-1
    const ahead=point-6*dir
    const a=lane[clip(ahead<0||ahead>=lane.length?point+6*dir:ahead,0,lane.length-1)]
    const start=closestLane(a,v=>dist(v,pt)>13&&dist(v,pt)<42&&!blockedCity(v.x,v.z,1.28))||nearestStop(a)
    const name=cab?'Такси':idx?'Пожарные':'Полиция'
    const path=routeTo(start,pt)
    requestCar={kind,car,name,pt,q,path,step:1,time:0,arrived:false,x:start.x,z:start.z}
    boulevard.add(car.o);car.o.position.set(start.x,.023,start.z);car.o.rotation.y=-start.yaw
    walker.yaw=atan2(pt.x-walker.x,walker.z-pt.z);walker.pitch=-.068
    closeMenu()
    notify(name+' · вызов принят')
    if(cab)rideBanner()
}
function steerRide(r,meters){
    const o=r.car.o
    while(meters>1e-5&&r.step<r.path.length){
        const a=r.path[r.step],d=dist(a,r),f=min(1,meters/max(.001,d))
        if(d>.04)o.rotation.y=atan2(r.x-a.x,r.z-a.z)
        r.x=mix(r.x,a.x,f);r.z=mix(r.z,a.z,f);meters-=max(.001,d)
        if(f===1)r.step++
    }
    o.position.set(r.x,.028,r.z)
    return r.step>=r.path.length
}
function responderStep(dt){
    const r=requestCar
    if(!r||r.kind==='cab')return
    r.time+=dt;siren(r.car,r.time)
    if(!r.arrived&&(steerRide(r,dt*7)||r.time>9)){
        r.arrived=true;r.x=r.pt.x;r.z=r.pt.z;r.car.o.position.set(r.x,.023,r.z)
        r.crew=(r.kind==='fire'?fireOfficer():patrolOfficer()).o;boulevard.add(r.crew)
        const angle=-r.car.o.rotation.y
        r.crew.position.set(r.x+cos(angle)*1.94,.09,r.z+sin(angle)*1.94)
        r.crew.rotation.y=atan2(walker.x-r.x,walker.z-r.z)
        notify(r.name+' на месте • подойди и нажми E')
    }
    if(r.arrived&&r.crew){
        r.crew.rotation.y=atan2(walker.x-r.crew.position.x,walker.z-r.crew.position.z)
        perform(r.kind==='fire'?fireOfficer():patrolOfficer(),r.time,dist(r,walker)<7?'explain':'idle')
    }
    if(r.time>120||dist(r,walker)>240)clearResponder()
}
function callIndicator(){
    const r=requestCar,b=$('crewBeacon')
    if(!r||r.kind==='cab'){b.hidden=true;return}
    const d=dist(r,walker),dx=r.x-walker.x,dz=r.z-walker.z
    if(d<6.4){b.hidden=true;return}
    target.set(r.x,r.kind==='fire'?3.74:2.99,r.z).project(eye)
    let side=cos(walker.yaw)*dx+sin(walker.yaw)*dz<0
    const outside=target.z>1||abs(target.x)>.875
    const x=outside?(side?96:innerWidth-96):clip((1+target.x)*innerWidth/2,93,innerWidth-93)
    const y=outside?innerHeight*.49:clip((1-target.y)*innerHeight/2,innerHeight*.28,innerHeight*.63)
    b.hidden=false;b.style.left=round(x)+'px';b.style.top=round(y)+'px'
    b.style.setProperty('--pin',r.kind==='fire'?'#ff9b70':'#82c9ff')
    text('crewBeacon',(outside?(side?'← ':'→ '):'')+r.name+' · '+round(d)+' м')
}
function serviceGreeting(){
    const r=requestCar
    if(!r)return
    openMenu('callNote','<small>Вызов принят • '+r.name+'</small><h2>'+(r.kind==='fire'?'Начальник караула':'Инспектор Воронова')+'</h2><p>'+(r.kind==='fire'?'Можем отвезти тебя в часть. Там выдают машину и принимают на смену с 4-го уровня.':'Могу отвезти тебя в отдел. Патрульная машина и смены доступны с 6-го уровня.')+'</p>'+btn('crewRide','Поехать с бригадой','yellow')+btn('cancelCall','Отпустить экипаж'))
}
function rideBanner(){
    const r=requestCar
    openMenu('passenger','<div><small>'+(r.kind==='cab'?'Маяк  /  Такси':r.name)+'</small><h2 id="rideState">'+(r.onboard?r.q.name:'Машина подъезжает')+'</h2><p id="rideDistance"></p></div><div class="pair">'+(!r.onboard?btn('cancelCall','Отмена'):'')+btn('rideSkip',r.onboard?'Пропустить путь':'Сесть сразу','yellow')+'</div>')
}
function boardRide(){
    const r=requestCar
    if(!r||r.onboard)return
    const t=r.q
    if(r.kind==='cab'){account.cash-=t.cost;account.cityTrips++;save()}
    r.onboard=true;r.time=0;r.angle=null;r.path=t.route;r.step=1;r.x=t.base.x;r.z=t.base.z
    rideBanner()
}
function finishRide(){
    const r=requestCar,t=r.q
    clearResponder()
    if(t.site)enterStreet(t.site.id,true)
    else{
        Object.assign(walker,{x:t.to.x,z:t.to.z,yaw:t.to.yaw,pitch:-.04,run:0,side:0})
        destination=footMission();courier.street(0,walker);closeMenu()
    }
    minute+=max(1,round(t.length/190))
    save();notify('Приехали • '+t.name)
}
function passengerFrame(dt){
    const r=requestCar
    if(!r||document.hidden)return
    r.time+=dt
    if(r.kind!=='cab')siren(r.car,r.time)
    const done=steerRide(r,dt*(r.onboard?min(32,14+r.time*3):7.5))
    if(done||!r.onboard&&r.time>8){
        if(r.onboard){finishRide();return}
        if(r.time>1.3)boardRide()
    }
    const yaw=-r.car.o.rotation.y
    if(r.angle==null)r.angle=yaw
    r.angle+=atan2(sin(yaw-r.angle),cos(yaw-r.angle))*(1-Math.exp(-7*dt))
    const dx=sin(r.angle),dz=-cos(r.angle)
    courier.street(dt,{x:r.x,z:r.z,speed:14,auto:true})
    courier.marketView(r)
    let reach=r.kind==='fire'?10:7.7
    for(let k=1.6;k<reach;k+=.37)if(blockedCity(r.x-k*dx,r.z-k*dz,.17)){reach=k-.27;break}
    eye.position.set(r.x-reach*dx,r.kind==='fire'?5.72:4.36,r.z-reach*dz)
    eye.lookAt(r.x+1.47*dx,1.116,r.z+1.47*dz)
    useWorld(boulevard)
    text('rideDistance',r.onboard?'До места · '+round(dist(r,r.q.lane))+' м':'Подача · '+round(dist(r,r.pt))+' м')
}
function phoneCommand(code){
    if(code==='callCab')taxiPlanner()
    else if(code==='callPatrol')callVehicle('police')
    else if(code==='callRescue')callVehicle('fire')
    else if(code==='orderCab')callVehicle('cab')
    else if(code==='cancelCall'){clearResponder();closeMenu();notify('Вызов завершён')}
    else if(code==='crewRide'&&requestCar?.arrived){
        const r=requestCar,a=spot(r.kind),lane=nearestStop(a)
        r.crew.removeFromParent()
        r.q={site:a,route:routeTo(r.pt,lane),base:r.pt,lane,name:a.place,length:round(dist(a,r.pt))}
        boardRide()
    }else if(code==='rideSkip'&&overlay==='passenger'){
        if(requestCar.onboard)finishRide();else boardRide()
    }else if(code==='myPress')pressMenu()
    else return false
    return true
}

// Home activity. The channel and its viewers exist exclusively in this game.
const channel=account.channel=Object.assign({pc:0,mic:0,cam:0,fans:0,record:0,shows:0,earned:0,topic:0},account.channel)
const rigs=[
    ['Старый офисный ПК','360p',0,4],['Домашний ПК','720p',1450,8],
    ['Игровой ПК','1080p',5200,16],['Студийный ПК','1440p',13500,32]
]
const stationParts=[
    ['pc','Компьютер',rigs.map(([name,q,cost,ram])=>[name+' · '+ram+' ГБ · '+q,cost]),'Больше зрителей и выше чёткость'],
    ['mic','Звук',[['Гарнитура',0],['Настольный микрофон',850],['Студийный микрофон',3100]],'Зрители дольше остаются в чате'],
    ['cam','Съёмка',[['Без камеры',0],['Веб-камера',1250],['Камера и мягкий свет',3900]],'Больше новых подписчиков']
]
const deskPlace={x:-1.51,z:-3.67}
const inStudio=()=>mode==='home'&&!jobMode&&account.residence===1&&account.estate[1]
const byDesk=()=>inStudio()&&dist(walker,deskPlace)<2.364
let onAir=null,soundReady=false
function studioHardware(s){
    const stale=s.userData.studioKit
    if(stale){
        stale.removeFromParent()
        stale.traverse(o=>{if(o.userData.baked)o.geometry.dispose()
            if(o.material?.userData.studioMap){o.material.map.dispose();o.material.dispose()}})
    }
    const {pc,mic,cam}=channel,g=group(s,-1.51,.865,-4.08)
    const rgb=shine([0xd7b366,0x93ddef,0x5df7ce,0xbd87fa][pc]),body=pc?0x141d2b:0xc2b7a3
    function monitor(x,y,w,h,ang,secondary=false){
        const a=group(g,x,0,-.116,ang)
        box(a,iron,0,.026,0,w*.45,.047,.316)
        box(a,iron,0,y/2,0,.09,y,.092)
        box(a,body,0,y,.057,w+.075,h+.094,.09)
        if(!pc)box(a,0x988b78,0,y,-.133,w*.85,h*.91,.337)
        const m=canvasMat(512,288,(c,W,H)=>drawProgram(c,W,H,secondary?2:channel.topic,2.1,secondary?'ЧАТ':'МОЙ КАНАЛ',false))
        m.userData.studioMap=true
        face(a,m,0,y,.105,w,h)
        box(a,rgb,w*.433,y-h*.5-.021,.109,.045,.009,.005)
        if(cam&&!secondary){
            const r=cam===1?.037:.062
            box(a,ink,0,y+h*.5+.088,0,.248,.096,.112)
            tube(a,0x0f1926,0,y+h*.5+.088,.081,r,.091,r,16,pi/2)
            tube(a,0x78a9c5,0,y+h*.5+.088,.132,.54*r,.013,.54*r,16,pi/2)
        }
    }
    const w=[1.11,1.58,1.83,1.96][pc]
    monitor(0,.728,w,pc?w*.55:.825,0)
    if(pc>1)monitor(-1.59,.738,1.118,.77,.395,true)
    else pot(g,-1.765,0,-.077,.753,0xb96c47,true)
    const tower=group(g,1.848,0,0,-.319),height=.808+pc*.11
    box(tower,body,0,height/2,0,.598,height,.846)
    box(tower,pc?0x243849:0xb8ac93,0,height/2,.424,.548,height-.052,.021)
    if(!pc){
        for(let i=0;i<2;i++)box(tower,0x544e4a,0,.722-i*.109,.438,.453,.062,.015)
        for(let i=0;i<7;i++)box(tower,0x827668,0,.091+i*.036,.441,.437,.012,.014)
    }else{
        box(tower,rgb,-.306,height/2,.398,.018,height*.914,.034)
        box(tower,0x273440,-.302,height*.499,0,.022,height*.841,.683)
        for(let i=0;i<pc;i++){
            const h=height*(i+.5)/pc,r=min(.208,height*.42/pc)
            for(let [b,col] of [[1,rgb],[.894,0x0e1d29],[.245,rgb]])tube(tower,col,0,h,.457+(1-b)*.019,b*r,.015,b*r,24,pi/2)
            for(let a=0;a<tau;a+=tau/8)box(tower,0x87a5ac,sin(a)*r*.549,h+cos(a)*r*.549,.476,.038,.56*r,.009,0,0,-a+.4)
        }
        for(let i=0;i<3;i++)box(tower,rgb,-.323,height*.4+i*.055,0,.012,.018,.536)
    }
    tube(tower,shine(0x9be592),.224,height-.071,.444,.022,.02,.022,10,pi/2)
    box(g,0x1c2b3d,.093,.003,.319,1.968,.014,.401)
    box(g,pc?rgb:iron,-.101,.027,.311,1.299,.022,.338)
    for(let i=0;i<5;i++)for(let n=0;n<17;n++){
        const space=i===4&&n===5
        if(i===4&&n>5&&n<11)continue
        box(g,n===0||n===16?0x496583:body,(n-8+(space?2.5:0))*.075-.102,.053,.177+i*.065,space?.44:.068,.031,.058)
    }
    ball(g,body,.843,.059,.325,.098,.052,.15,2)
    box(g,rgb,.843,.109,.284,.011,.01,.101)
    if(mic){
        const a=group(g,-1.163,0,.344)
        if(mic===2){
            rod(a,ink,[-.653,0,0],[-.772,.881,0],.024)
            for(let k of [-1,1])rod(a,iron,[-.772,.881,.035*k],[.206,.499,.035*k],.023)
            ball(a,iron,-.772,.881,0,.065)
        }else{
            tube(a,ink,.206,.026,0,.139,.051)
            tube(a,iron,.206,.237,0,.018,.421)
        }
        tube(a,0x1c2231,.206,.456,0,.102,.232)
        tube(a,rgb,.206,.565,0,.104,.018)
        ball(a,0x536171,.206,.641,0,.097,.097,.097,2)
        if(mic===2)tube(a,ink,.206,.593,.163,.149,.018,.149,24,pi/2)
    }else{
        for(let k of [-1,1])tube(g,iron,-1.136+k*.154,.076,.24,.121,.072,.118,20,0,pi/2)
        rod(g,ink,[-1.28,.071,.207],[-1.14,.073,.043],.022)
        rod(g,ink,[-1.14,.073,.043],[-.97,.071,.207],.022)
        rod(g,ink,[-1.28,.067,.265],[-1.06,.042,.503],.014)
    }
    if(cam===2)for(let k of [-1,1]){
        const a=group(g,k*1.911,0,-.42,-k*.436)
        tube(a,iron,0,.846,0,.025,1.739)
        box(a,ink,0,1.629,0,.589,.492,.113)
        box(a,shine(0xffefd0),0,1.629,.061,.551,.454,.037)
    }
    cups(g,1.26,.004,.291,0xd55943)
    label(g,'СТУДИЯ   /   '+rigs[pc][1],0,1.834,-.604,1.917,.313,'#153443','#80f4cb')
    s.userData.studioKit=bake(g);renderer.shadowMap.needsUpdate=true
}
const formats=['Гонки','Поезда','Болталка']
const topics=['Ночной заезд','Экспресс у реки','Истории со смены']
const channelTop=()=>'<div class="channelTop"><strong>Мой канал</strong><span>'+channel.fans+' подписч.</span><b>'+rub(account.cash)+'</b></div>'
function previewBox(){
    return '<div class="program"><canvas id="signal"></canvas><div class="corner"><b id="rec">'+(onAir?'● ЭФИР':'ПРОСМОТР')+'</b><span>'+rigs[channel.pc][1]+'</span></div></div>'
}
function meterLine(){
    return '<div class="meterLine'+(soundReady?'':' idle')+'"><span>Звук</span><div><i id="peak"></i></div><b id="audioState">'+(soundReady?'В норме':'Нет сигнала')+'</b></div>'
}
function studioMenu(){
    if(!inStudio()||onAir)return
    openMenu('studio',channelTop()+
        '<div class="streamGrid"><section>'+previewBox()+meterLine()+
        '<div class="kitName"><b>'+rigs[channel.pc][0]+'</b> · '+rigs[channel.pc][3]+' ГБ</div></section>'+
        '<section class="setup"><small>Тема эфира</small><div class="choicesLive">'+formats.map((t,i)=>btn('theme'+i,t,i===channel.topic?'channelBtn':'')).join('')+'</div>'+
        '<h2>'+topics[channel.topic]+'</h2><p>45 секунд. Отвечай зрителям и следи за качеством. Комментарии пишет ИИ. Деньги и зрители игровые.</p>'+
        btn(soundReady?'goLive':'testSound',soundReady?'Начать эфир':'Проверить звук','yellow')+btn('kit','Улучшить технику')+'</section></div>'+
        '<div class="channelFoot">'+btn('closeStudio','Встать из-за стола')+'<span>Эфиров · '+channel.shows+'　 Рекорд · '+channel.record+'</span></div>')
    setupPreview()
}
function partsMenu(){
    openMenu('parts',channelTop()+'<h2>Оборудование</h2>'+stationParts.map(([id,name,steps,benefit])=>{
        let i=channel[id],next=steps[i+1]
        return '<div class="component"><div><small>'+name+'</small><p>'+steps[i][0]+'</p>'+
        (next?'<strong>→ '+next[0]+'</strong><div>'+benefit+'</div>':'<b>Максимальный уровень</b>')+'</div>'+
        (next?account.cash>=next[1]?btn('part'+id,'Купить · '+rub(next[1]),'channelBtn'):'<span>Нужно '+rub(next[1])+'</span>':'')+'</div>'
    }).join('')+btn('studio','В студию'))
}
function studioCommand(code){
    if(!inStudio())return false
    if(code==='studio'&&!onAir)studioMenu()
    else if(code==='closeStudio'&&!onAir)closeMenu()
    else if(code==='kit'&&!onAir)partsMenu()
    else if(overlay==='parts'&&code.startsWith('part')){
        const [id,,steps]=stationParts.find(([key])=>key===code.slice(4))||[]
        if(!steps)return true
        const part=steps[channel[id]+1]
        if(!part||account.cash<part[1])return true
        account.cash-=part[1];channel[id]++
        save();tone(560);soundReady=false;studioHardware(apartment);dirty=true;partsMenu()
    }else if(overlay==='studio'&&/^theme[012]$/.test(code)){
        channel.topic=+code.at(-1);studioMenu()
    }else if(code==='testSound'&&overlay==='studio'){
        soundReady=true;tone(493);studioMenu()
    }else if(code==='goLive'&&overlay==='studio'&&soundReady&&!onAir)startBroadcast()
    else if(/^react[01]$/.test(code)&&overlay==='live')respond(+code.at(-1))
    else if(code==='holdStream'||code==='continueLive')pauseLive()
    else if(code==='quitLive'&&overlay==='breakLive'){onAir=null;soundReady=false;studioMenu()}
    else return false
    return true
}

const chatModel=cityAssets.dialogue;

// The model is trained by visual/voices/train.py and never contacts a server.
// Use a grammar mask before sampling each next token, including end of sentence.
function makeAudience(model,random=Math.random){
    const unpack=([scale,bytes])=>Float32Array.from(atob(bytes),c=>((c.charCodeAt(0)<<24)>>24)*scale)
    const inputs=unpack(model.inputs),outputs=unpack(model.outputs)
    const kinds=Object.keys(model.rules),h=model.hidden,n=model.words.length
    const hidden=new Float32Array(h),recent=[]
    function generate(event,style){
        const intent=kinds.indexOf(event),rules=model.rules[event]
        let active=[0],last=[0,0,0],words=[]
        for(let t=0;t<27;t++){
            const valid=new Map()
            for(let s of active)for(const [token,to] of rules[s]){
                if(!valid.has(token))valid.set(token,[])
                valid.get(token).push(to)
            }
            const candidates=Array.from(valid.keys())
            let choice=candidates[0]
            if(candidates.length>1){
                const features=[intent,kinds.length+style,...last.map((v,j)=>kinds.length+4+n*j+v)]
                hidden.fill(0)
                for(let f of features)for(let i=0;i<h;i++)hidden[i]+=inputs[f*h+i]
                for(let i=0;i<h;i++)hidden[i]=Math.tanh(hidden[i])
                let maxLogit=-Infinity
                const scores=candidates.map(id=>{
                    let logit=0
                    for(let i=0;i<h;i++)logit+=hidden[i]*outputs[id*h+i]
                    maxLogit=Math.max(maxLogit,logit)
                    return logit
                })
                const probs=scores.map(v=>Math.exp((v-maxLogit)/1.20))
                let target=random()*probs.reduce((s,p)=>s+p,0)
                for(let i=0;i<probs.length;i++)if((target-=probs[i])<=0){choice=candidates[i];break}
            }
            if(!choice)break
            words.push(model.words[choice])
            last.shift();last.push(choice);active=valid.get(choice)
        }
        let line=words.join(' ').replace(/ ([?!,)])/g,'$1').replace('@car',models[account.motor].title).replace('@quality',rigs[channel.pc][1])
        return line[0].toUpperCase()+line.slice(1)
    }
    return function(event,author){
        let line,key
        for(let i=0;i<9;i++){
            line=generate(event,author%4)
            key=line.replace(/[🔥👏💚)!? ]+$/u,'')
            if(!recent.includes(key))break
        }
        recent.push(key);if(recent.length>49)recent.shift()
        return line
    }
}
const writeComment=makeAudience(chatModel)
function crowdMessage(beat){
    const a=onAir,theme=['race','rail','talk'][channel.topic]
    const reactions=['hello',theme,channel.pc?'high':'low',channel.cam?'cam':theme,a.votes?'voting':theme,
        a.votes?'teal':theme,theme,channel.mic?'sound':theme,theme,'farewell']
    let event=reactions[beat-1-Math.floor(beat/3)]
    if(event==='sound'&&!a.good)event=theme
    let speaker=(beat+channel.shows*3+4)%streamUsers.length
    if(speaker===a.speaker)speaker=(speaker+1)%streamUsers.length
    sendLine(streamUsers[speaker],writeComment(event,speaker))
}

// The preview is drawn locally at the resolution and frame rate of the in-game PC.
function drawProgram(c,w,h,format,t,title,avatar,variant=0){
    c.save();c.scale(w/640,h/360)
    const r=(color,...rect)=>{c.fillStyle=color;c.fillRect(...rect)}
    const path=(color,...coords)=>{
        c.beginPath();c.moveTo(coords[0],coords[1])
        for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1])
        c.closePath();c.fillStyle=color;c.fill()
    }
    const disc=(color,x,y,a)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,a,0,tau);c.fill()}
    const bg=c.createLinearGradient(0,0,0,260)
    bg.addColorStop(0,variant?'#103a58':'#281b60')
    bg.addColorStop(.55,variant?'#3aa8b2':'#ee6d84')
    bg.addColorStop(1,'#ffb566');r(bg,0,0,640,360)
    for(let i=0;i<65;i++)r('#fff8d5aa',i*83%640,(i*39)%110,1.8,1.8)
    disc(variant?'#cdf9e9':'#ffe99a',406,137,64)
    for(let i=0;i<8;i++)r(variant?'#429ca5':'#e87580',339,147+i*7,136,2+i*.69)
    for(let j=0;j<3;j++){
        for(let i=0;i<24;i++){
            const x=i*33-((t*(j+1)*6)%792+792)%792
            const a=x< -78?x+792:x
            const y=115+j*27+sin(i*54+j*32)*34
            r(['#765075','#4c3a64','#202344'][j],a,y,32,260-y)
            if(i%3===0)r('#483559',a+8,y-18,3,18)
            for(let u=0;u<3;u++)for(let v=0;v<4;v++)
                if((u*7+v*5+i)%3!==0)r((i+v)%2?'#ffbf6a9c':'#80caddab',a+5+u*9,y+8+v*11,4,4)
        }
    }
    r('#312e56',244,227,396,133);r('#232140',0,225,640,135)
    if(format===0){
        path('#383452',231,222,409,222,674,360,-34,360)
        for(let k of [-1,1]){
            path('#54fde8',320+84*k,222,320+90*k,222,320+336*k,360,320+313*k,360)
            for(let j=0;j<9;j++){
                const v=(j+t*3)%9/9, y=221+141*v*v
                r('#ffcc8d',320+k*(44+87*v*v),y,3+6*v,4+12*v)
                r('#ff7564',320+k*(128+222*v*v),y-23,5+7*v,6+7*v)
            }
        }
        c.save();c.translate(320+57*sin(t*.812),round(1.6*sin(t*7)))
        const color=variant?'#5ad4e9':'#ff5844'
        r('#151328',-95,324,190,13)
        for(let k of [-1,1])r('#101933',k*73-18,299,36,32)
        path(color,-96,310,-94,276,-63,238,63,238,94,276,96,310)
        path('#283252',-74,269,-58,243,58,243,74,269)
        for(let j=0;j<4;j++)r('#141c2b',-60,245+j*7,120,3)
        r('#ce3348',-102,265,204,8);r('#111529',-95,280,190,24)
        for(let x of [-76,-55,55,76]){disc('#ed3452',x,292,10);disc('#ffb183',x,292,6)}
        r('#ffe7c0',-26,295,52,15);r('#151c30',-80,313,160,9)
        c.restore()
    }else{
        r('#276684',0,225,640,135)
        for(let i=0;i<73;i++)r(i%2?'#dca38f85':'#589cb1',i*17%640+sin(i+t)*10,227+i*23%133,20+i%32,2)
        if(format===1){
            r('#17223a',0,260,640,13)
            for(let i=0;i<6;i++)r('#1c2a43',i*140,269,17,91)
            c.save();c.translate(-355+(t*56)%1101,0)
            for(let j=-5;j<=0;j++){
                let x=j*220
                path('#f1eddd',x,252,x,184,x+178,184,x+(j===0?241:217),j===0?235:184,x+(j===0?248:217),252)
                r('#1a2c46',x+6,194,188,28)
                for(let l=0;l<6;l++)r('#fdca7c',x+11+30*l,197,23,21)
                r(variant?'#12ac96':'#d94045',x,230,217,10)
                r('#14243e',x+12,252,174,8)
            }
            c.restore()
        }else{
            for(let i=0;i<32;i++){
                const a=abs(sin(i*.617+t*3.27)*sin(i*.1))*73+7
                r('#8dfff0',68+i*16,261-a/2,10,a)
            }
        }
    }
    if(title){
        c.fillStyle='#fff9eb';c.font='900 41px Arial'
        c.shadowBlur=6;c.shadowColor='#18203f';c.fillText(title,25,121,580);c.shadowBlur=0
    }
    if(avatar){
        r('#71ddc7',482,235,142,111);r('#1e3658',485,238,136,105)
        r('#ab6041',536,289,34,41);disc('#f4b280',553,283,31)
        disc('#171931',553,268,32);r('#f4b280',530,277,46,21)
        for(let k of [-1,1]){
            r('#61d8cc',549+k*32,271,9,24)
            r('#242136',551+k*12,285,5,6)
        }
        r('#793342',546,299,14,3+abs(sin(t*8))*6)
        path('#ef7740',500,343,528,314,576,314,607,343)
    }
    c.restore()
}
function setupPreview(){
    const canvas=$('signal')
    canvas.width=[320,480,640,960][channel.pc];canvas.height=canvas.width*9/16
    drawProgram(canvas.getContext('2d'),canvas.width,canvas.height,channel.topic,0,topics[channel.topic],channel.cam)
}
const streamUsers=['Лис','Кира','Восток','Макс','Сова','Ника','Спутник','Аня']
const streamChoices=[
    ['Представить тему','Показать финал'],
    ['Показать экран','Оставить заставку'],
    ['Запустить опрос','Решить самому'],
    ['Включить фильтр','Поднять громкость'],
    ['Снизить нагрузку','Добавить эффекты'],
    ['Замедлить чат','Скрыть чат'],
    ['Обсудить с чатом','Закрыть без слов'],
    ['Показать характеристики','Скрыть приборы'],
    ['Показать карту','Переключить камеру'],
    ['Рассказать историю','Уйти на перерыв']
]
function startBroadcast(){
    const turn=channel.shows
    onAir={sec:0,frame:-1,stage:-1,correct:0,chat:[],peak:0,viewers:0,answered:false,
        events:[0,turn%2?7+channel.topic:1,2,channel.pc===0?4:turn%2?3:5,6],hue:0,votes:0,teaser:true}
    showBroadcast();tickStream(0)
}
function showBroadcast(){
    openMenu('live','<div class="channelTop"><strong>'+topics[channel.topic]+'</strong><span id="timerLive"></span><b id="watch"></b>'+btn('holdStream','Пауза')+'</div>'+
    '<div class="streamGrid"><section>'+previewBox()+meterLine()+'</section>'+
    '<section class="talk"><small>Чат эфира　·　ИИ</small><div id="chatLog"></div><div id="poll"></div></section></div>'+
    '<div class="stageBox"><div class="timeoutBar"><i id="deadline"></i></div><div id="prompt"></div><div id="response"></div></div>')
    setupPreview();renderMessages();paintPrompt()
}
function pauseLive(){
    if(!onAir)return
    if(overlay==='live')openMenu('breakLive','<small>Пауза</small><h2>Эфир приостановлен</h2><p>Если прервать трансляцию, оплата и подписчики за этот эфир не начислятся.</p>'+btn('continueLive','Продолжить эфир','yellow')+btn('quitLive','Прервать эфир'))
    else if(overlay==='breakLive'){showBroadcast();onAir.frame=-1;tickStream(0)}
}
function sendLine(who,what){
    const chat=onAir.chat
    chat.push([who,what]);if(chat.length>7)chat.shift()
    renderMessages()
}
function renderMessages(){
    const log=$('chatLog')
    const visible=onAir.chat.map(([user,msg])=>{
        const row=document.createElement('div'),author=document.createElement('b')
        author.textContent=user;row.append(author,' '+msg)
        return row
    })
    log.replaceChildren(...visible)
    const gap=parseFloat(getComputedStyle(log).rowGap)
    let available=log.clientHeight
    const heights=visible.map(o=>o.getBoundingClientRect().height)
    for(let i=visible.length-1;i>=0;i--){
        available-=heights[i]
        if(available<-.25&&i!==visible.length-1)visible[i].remove()
        available-=gap
    }
}
function paintPrompt(){
    const a=onAir
    if(a.stage<0)return
    text('prompt',(a.stage+1)+' / 5　'+(a.answered?a.feedback:a.question[0]))
    $('response').innerHTML=a.answered?'<span class="outcome">'+(a.good?'Зрителям понравилось':'Часть зрителей ушла')+'</span>':
      [0,1].map(i=>btn('react'+i,a.question[i===a.best?1:2])).join('')
}
function respond(n){
    const a=onAir
    if(!a||a.stage<0||a.answered)return
    a.answered=true;a.good=n===a.best
    const id=a.events[a.stage]
    a.feedback=writeComment((a.good?'yes':'no')+id,a.speaker)
    if(a.good){
        a.correct++;tone(575,.076,.065)
        if(id===2){a.votes=a.sec;a.hue=1}
    }
    if(id===1)a.teaser=!a.good
    sendLine('Ты',a.question[a.good?1:2]);sendLine(streamUsers[a.speaker],a.feedback)
    paintPrompt()
}
function tickStream(dt){
    const a=onAir
    if(!a)return
    const old=a.sec
    a.sec+=dt
    if(a.sec>=45){finishStream();return}
    const stage=floor(a.sec/9),phase=a.sec%9
    if(stage!==a.stage){
        if(a.stage>=0&&!a.answered)sendLine(streamUsers[a.speaker],writeComment('missed',a.speaker))
        a.stage=stage;a.answered=false
        const id=a.events[stage]
        a.speaker=(stage+channel.shows)%streamUsers.length
        a.question=[writeComment('ask'+id,a.speaker),...streamChoices[id]]
        a.best=(stage+channel.topic+channel.shows+(stage===2?1:0))%2
        if(stage>=2||id>=7)a.teaser=false
        sendLine(streamUsers[a.speaker],a.question[0]);paintPrompt()
    }
    const beat=floor(a.sec/3)
    if(beat!==floor(old/3)&&beat%3)crowdMessage(beat)
    const frame=floor(a.sec*[9,16,24,30][channel.pc])
    if(frame===a.frame)return
    a.frame=frame
    const hardware=channel.pc*8+channel.mic*4+channel.cam*2
    const base=3+floor(sqrt(channel.fans)*1.46)+hardware
    a.viewers=max(1,round(base+a.correct*(5+hardware*.38)-max(0,a.stage-a.correct)*2+sin(a.sec*1.223)*1.77))
    a.peak=max(a.viewers,a.peak)
    text('timerLive','0:'+String(45-floor(a.sec)).padStart(2,'0'))
    text('watch','Смотрят · '+a.viewers)
    $('peak').style.width=(46+20*sin(a.sec*14)+12*cos(a.sec*6))+'%'
    $('deadline').style.width=((9-phase)*100/9)+'%'
    if(a.votes){
        const f=.81+.19*min(1,(a.sec-a.votes)/6)
        const first=!$('poll').textContent
        text('poll','Бирюзовый '+round(62*f)+'%  ·  Коралл '+(100-round(62*f))+'%')
        if(first)renderMessages()
    }
    const canvas=$('signal')
    drawProgram(canvas.getContext('2d'),canvas.width,canvas.height,channel.topic,a.sec,a.teaser?topics[channel.topic]:'',channel.cam,a.hue)
}
function finishStream(){
    const a=onAir
    if(!a||a.sec<45)return
    onAir=null;soundReady=false
    const gain=a.correct?round((a.correct*1.6+a.peak*.084)*(1+channel.cam*.33)):0
    const money=round(124+a.correct*113+min(1280,a.peak*8)+channel.pc*147+channel.mic*87)
    channel.fans+=gain;channel.shows++;channel.earned+=money;channel.record=max(channel.record,a.peak)
    account.cash+=money;earnXP("stream");save();tone(663)
    openMenu('streamEnd','<small>Эфир завершён　 /　 № '+channel.shows+'</small><h1>+'+rub(money)+'</h1><div class="tour">'+
        row('Удачные ответы',a.correct+' из 5')+row('Пик зрителей',a.peak)+row('Подписчики','+'+gain+' · всего '+channel.fans,'earned')+
        row('Доход от всех эфиров',rub(channel.earned))+row('На счету',rub(account.cash))+'</div>'+btn('kit','Улучшить технику','yellow')+
        '<div class="pair">'+btn('studio','Мой канал')+btn('closeStudio','Встать из-за стола')+'</div>')
}

addEventListener('resize',()=>{if(onAir&&overlay==='live')renderMessages()})

// Blender exports are decoded on the first shift using a given machine.
const dockPack=cityAssets.port
const dockParts=new Map(),depots=new Map()
function machine(parent,id,x=0,y=0,z=0){
    let g=dockParts.get(id)
    if(!g){
        const [p,n,c,i]=dockPack[id]
        g=new T.BufferGeometry()
        const rgb=binary(c,Uint8Array)
        for(let j=0;j<rgb.length;j++)rgb[j]=round(255*(rgb[j]/255)**2.2)
        g.setAttribute('position',new T.BufferAttribute(Float32Array.from(binary(p,Int16Array),q=>q*.001),3))
        g.setAttribute('normal',new T.BufferAttribute(binary(n,Int8Array),3,true))
        g.setAttribute('color',new T.BufferAttribute(rgb,3,true))
        g.setIndex(new T.BufferAttribute(binary(i,Uint16Array),1))
        dockParts.set(id,g)
    }
    const a=shape(parent,g,paint,x,y,z,1,1,1)
    a.castShadow=false
    return a
}
function shiftSigns(s){
    for(const a of spots)if(a.duty){
        const o=group(s,a.x,.15,a.z-2.6*cos(a.yaw),a.yaw)
        for(const k of [-1,1])box(o,iron,k*1.6,1.98,0,.094,3.96,.102)
        box(o,0x263e53,0,3.23,0,3.98,1.16,.19)
        box(o,shine(a.color),0,3.84,0,4,.074,.2)
        label(o,a.place.toUpperCase(),0,3.25,.102,3.85,.64,'#24394a',a.color)
        for(let k of [-1,1])box(o,0xffb13b,k*1.6,.66,0,.115,.47,.12)
        bake(o)
    }
}
const portColors=[0xd95937,0x128285,0x3b6694,0xb9975a]
function freightBox(g,i,x,y,z,detail=true){
    const c=portColors[i%4],p=group(g,x,y,z)
    box(p,c,0,.9,0,3.86,1.8,1.91)
    for(let k of [-1,1]){
        for(let h of [.059,1.74])box(p,iron,0,h,.962*k,3.98,.081,.05)
        for(let j=-1;j<2;j+=2)box(p,iron,1.93*j,.9,k*.961,.08,1.79,.084)
        if(detail){
            for(let j=-8;j<=8;j++)box(p,c,j*.21,.9,.962*k,.09,1.6,.048)
            for(let j of [-.65,-.19,.19,.65])box(p,0xbfc6bf,1.941*k,.91,j,.038,1.682,.047)
        }
    }
    if(detail){
        for(let j=-8;j<=8;j++)box(p,c,j*.211,1.803,0,.069,.027,1.8)
        label(p,'NORD   /   '+fmt(i+1),-.24,1.19,1.003,2.4,.53,'#152c41','#ffefcc')
        shadow(p,0,0,6.1,3.54,.026)
    }
    return p
}
function floorBorder(g,x,y,z,w,d,c){
    for(const k of [-1,1]){
        box(g,c,x+w*k*.5,y,z,.097,.019,d)
        box(g,c,x,y,z+d*k*.5,w,.019,.097)
    }
}
function pallet(g,i){
    const p=group(g)
    for(let k=-1;k<=1;k++)box(p,0x9b694a,k*.68,.096,0,.143,.18,1.34)
    for(let k=-2;k<=2;k++)box(p,0xd3a470,0,.213,.27*k,1.68,.083,.237)
    for(let k of [-1,1])for(let q of [-1,1])for(let j of [0,1]){
        box(p,j?0xd4a26b:0xc3915e,k*.386,.52+j*.54,.32*q,.751,.526,.624)
        box(p,0x966343,k*.386,.52+j*.54,.64*q,.078,.515,.018)
        box(p,0xefe3c4,k*.386+.16,.59+j*.54,.643*q,.195,.112,.022)
    }
    for(let k of [-1,1]){
        box(p,portColors[i],k*.537,.797,0,.062,1.095,1.33)
        box(p,0x2a474a,0,.886,k*.658,1.53,.087,.013)
    }
    shadow(p,0,0,2.52,2.14,.016)
    return p
}
function makeTerminal(id){
    if(depots.has(id))return depots.get(id)
    const s=scene(false),base=group(s),cargo=[],wheel=[],ropes=[]
    const sun=s.userData.sun
    sun.position.set(30,53,-29)
    sun.color.setHex(0xffdfbe);sun.intensity=2.37
    Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37})
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.setScalar(1024)
    s.fog=new T.FogExp2(0xe4c7b1,.009)
    dome(s,0)
    const ground=new T.MeshLambertMaterial({map:districtMap('asphalt').clone(),color:id==='lift'?0xaab3b8:0xa39f97})
    // The city's asphalt map packs three unrelated noise channels. Read them as data.
    ground.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 wear=texture2D(map,vMapUv).rgb;
            float slab=1.-step(.004,min(fract(vMapUv.x*2.),fract(vMapUv.y*2.)));
            float albedo=.59+.53*wear.r+.1*wear.g+.11*wear.b;
            diffuseColor.rgb*=albedo*(1.-slab*.21);
        `)
    }
    ground.customProgramCacheKey=()=>'port-concrete-v22'
    ground.map.wrapS=ground.map.wrapT=T.RepeatWrapping
    ground.map.repeat.set(7,8);ground.map.needsUpdate=true
    const light=shine(0xffcc66)
    let fork,jib,winch,head,vehicle,contact
    if(id==='crane'){
        // Barge, concrete apron, storage rows and a distant port skyline.
        box(base,0x327985,0,-.96,-16,285,.095,197)
        for(let i=0;i<158;i++)box(base,0x549898,-26+sin(i*79)*54,-.891,-43+32*sin(i*8),1.2+2*cos(i)**2,.012,.087)
        box(base,0x5c6366,25,-.68,0,62,1.35,76)
        const apron=face(s,ground,25,0,0,62,76,0,-pi/2);apron.receiveShadow=true
        for(let j=0;j<30;j++){
            box(base,j%2?0xe4b05e:0x26323b,-5.73,.044,16-j*1.5,.51,.074,1.493)
            if(!(j%3))tube(base,iron,-5.66,.25,16-j*1.5,.195,.5)
        }
        for(let i=0;i<46;i++){
            const h=7+(i*19)%28
            box(base,pick([0x52667c,0x637886,0x5c7279],i),i*4.8-110,h/2-1,-73-i%5*7,4.6,h,8)
        }
        for(let k of [-1,1])for(let j=0;j<6;j++){
            const x=k<0?-42:34,z=-6*j
            tube(base,0xc0c6c2,x,6.5,z,2.91,13,2.84,16);tube(base,iron,x,11,z,2.95,.58,2.95,16)
        }
        for(let x of [19,23.2,27.4])for(let j=0;j<10;j++)for(let level=0;level<1+(j%3);level++)
            freightBox(base,j+level+round(x),x,.04+level*1.82,-j*2.15,false)
        box(base,0xa34337,-11.8,-.52,-10,9.3,1.3,29)
        box(base,0x203949,-11.8,.38,-10,9.3,1.14,29)
        box(base,0x526879,-11.8,.96,-10,9.31,.08,29)
        for(let x of [-16.38,-7.22]){
            box(base,0xecc270,x,1.23,-10,.146,.55,29)
            for(let z=2;z>-25;z-=2)tube(base,0x151d23,x,.076,z,.413,.48,.413,12,0,pi/2)
        }
        box(base,0xe7dcca,-11.8,2.33,-21.59,6.1,2.73,3.8)
        box(base,0x30516b,-11.8,4.2,-21.59,6.8,1.23,3.87)
        box(base,0xf2eee1,-11.8,4.93,-21.59,7.23,.27,4.12)
        for(let j=-3;j<=3;j++)box(base,linen,-11.8+j*.91,4.23,-19.646,.093,1.26,.086)
        label(base,'СЕВЕР   04',-11.8,2.29,-19.666,4.22,.91)
        rod(base,iron,[-11.8,4.99,-21],[-11.8,9,-21],.081)
        for(let j=0;j<3;j++){
            const z=-5-j*5.45
            floorBorder(base,-11.8,1.025,z,4.55,2.68,0xd8d1b3)
            floorBorder(base,11.8,.024,z,4.55,2.68,0xffce68)
            label(base,'B'+(j+1),15.26,.035,z,1.48,.93,'#284056','#ffdc91').rotation.x=-pi/2
            cargo.push(bake(freightBox(s,j,0,0,0)))
        }
        machine(s,'tower')
        // Landing strip and safety line between the pier and the storage lanes.
        for(let i=0;i<18;i++)box(base,0xffcf6d,7.8,.031,7-i*1.65,.115,.016,1.08)
        for(let i=0;i<24;i++)box(base,0xebd2a7,-4.88,.03,10-i*1.82,.094,.015,1.12)
        jib=group(s,0,17.5,0);machine(jib,'jib')
        winch=group(jib);box(winch,iron,0,-.241,0,1.83,.42,.87)
        head=group(s);machine(head,'spreader')
        for(let j of [-1,1])ropes.push(tube(s,iron,0,0,0,.037,1))
        contact=shadow(s,0,0,5.08,2.65,.032)
        shadow(base,0,0,9,10,.031)
    }else{
        box(base,0x647180,0,-.23,0,47,.44,44)
        const pad=face(s,ground,0,0,0,47,44,0,-pi/2);pad.receiveShadow=true
        for(let k of [-1,1]){
            // Low rails leave a clear line of sight from either end of the aisle.
            box(base,iron,k*12,.29,0,.17,.58,22)
            box(base,0xffbb39,k*12,.62,0,.21,.103,22)
            for(let i=-2;i<=2;i++){
                for(let z of [4*i-1.94,4*i+1.94])for(let x of [13,15])box(base,0x3e608d,x*k,3.13,z,.128,6.26,.134)
                for(let j=0;j<4;j++){
                    box(base,0xfb802c,k*14,.135+1.64*j,i*4,2.36,.138,3.91)
                    for(let n of [-1,1])box(base,pick([0xc3a17d,0xc2b7a3,0x8097ae],i+j+n+9),k*14,.81+1.64*j,i*4+n*.92,1.73,1.19,1.716)
                }
            }
            box(base,0x41607a,0,3.4,k*18,38,7.3,.24)
            box(base,0x98b9ce,0,5.47,k*17.84,37,1.59,.1)
            for(let i=-5;i<=5;i++)box(base,iron,i*3.51,3.4,k*17.7,.215,8,.352)
            for(let i=-1;i<=1;i++){
                box(base,0x284252,i*6,2,k*17.71,4.62,4.29,.49)
                for(let j=0;j<10;j++)box(base,0x617b8a,i*6,j*.38+.21,k*17.42,4.12,.34,.11)
                label(base,(k<0?'ПРИЁМ   A':'ОТГРУЗКА   B')+(i+2),i*6,4.41,k*17.36,4.37,.68,'#183448','#ffcb5d',k<0?0:pi)
                floorBorder(base,i*6,.024,k*7.9,2.68,2.58,k<0?0xc6f6eb:0xfccb5f)
            }
            for(let j=-6;j<=6;j++)box(base,0xc2c3ad,k*10.99,.018,j*1.63,.148,.025,.91)
        }
        for(const z of [-5.9,5.9])for(let i=-9;i<=9;i++)box(base,0xf5c84f,i,.032,z,.6,.015,.098)
        for(let j=0;j<3;j++){
            const x=(j-1)*6,h=liftDeck(j)
            box(base,0x50687a,x,h/2,7.9,2.21,h,2.09)
            box(base,0xffba39,x,h-.056,7.9,2.28,.116,2.2)
            for(let k of [-1,1])label(base,'B'+(j+1),x,h*.5,7.9+k*1.059,1.33,min(.514,h*.55),'#223b49','white',k>0?0:pi)
            cargo.push(bake(pallet(s,j)))
        }
        vehicle=group(s);machine(vehicle,'lift');fork=machine(vehicle,'fork',0,.1,-1.47)
        for(let j of [-1,1])for(let k of [-1,1])wheel.push(machine(vehicle,'tire',.72*j,.365,k*.8))
        shadow(vehicle,0,0,3.04,4.49,.031)
        box(vehicle,light,.5,2.82,.79,.153,.136,.153)
    }
    bake(base);base.updateMatrixWorld(true)
    base.matrixWorldAutoUpdate=false;s.matrixAutoUpdate=false
    const mark=group(s)
    floorBorder(mark,0,0,0,id==='lift'?2.54:4.48,id==='lift'?2.52:2.55,shine(0x5affd9))
    bake(mark)
    for(const obj of cargo)for(const m of obj.children)m.castShadow=false
    const depot={s,head,fork,wheel,jib,winch,ropes,cargo,vehicle,contact,mark}
    depots.set(id,depot);return depot
}
function liftDeck(slot){return .48+slot*.49}


// Three independent orders per shift. The shift ledger and pause menu are shared with the port.
const garageWork=[
 ['После шиномонтажа на ровной дороге руль стоит криво.','Сход-развал','Схождение','°',-6,6,.1],
 ['Даже с новой батареей фары тускнеют на холостых оборотах.','Генератор','Напряжение',' В',125,150,.1],
 ['При включении света правая фара бьёт в верх стены.','Оптика','Наклон пучка',' %',3,20,.1],
 ['Колесо спускает за ночь. Обнаружен прокол.','Шиномонтаж','Давление',' бар',15,32,.1],
 ['После замены пружин нос машины цепляет порог.','Подвеска','Клиренс',' мм',100,165,1],
 ['Двигатель глохнет на светофорах. На ходу всё в порядке.','Дроссель','Холостой ход',' об/мин',65,105,10]
]
const crewGridPaths=[
 [0,1,5,6,10,11,15],[0,4,8,9,5,6,7,11,15],[0,1,2,6,5,9,13,14,10,11,15],
 [0,4,5,1,2,3,7,11,10,14,15],[0,1,2,3,7,6,5,9,10,14,15],[0,4,8,12,13,9,5,6,10,11,15]
]
const powerNames=['Площадь у вокзала','Южное кольцо','Речной вокзал','Студия на Парковой','Западный район','Депо Северное']
const gridDir=[-4,1,4,-1]
function rotateCell(mask){return ((mask<<1)&15)|(mask>>3)}
function powerFlow(d){
    const reached=new Set(),walk=[0]
    if(!(d.grid[0]&8))return reached
    for(const n of walk){
        reached.add(n)
        for(let i=0;i<4;i++){
            const to=n+gridDir[i]
            if(i===1&&n%4===3||i===3&&n%4===0||!(d.grid[n]&(1<<i))||
                !(d.grid[to]&(1<<((i+2)%4)))||reached.has(to))continue
            reached.add(to);walk.push(to)
        }
    }
    return reached
}
function workOrder(d){
    d.miss=0;d.notice='';d.view=false;d.redraw=true;d.sel=0;d.fixed=false
    if(d.a.station)return craftOrder(d)
    const ix=(d.turn*3+d.n)%6
    if(d.id==='mechanic'){
        const id=(6+d.n*5+d.turn)%models.length
        mountShowcase()
        if(showCar)showStage.remove(showCar)
        const m=models[id]
        showCar=(vehicleCache[id]??=courier.sedan(m.kind,m.color,true)).o
        showCar.position.set(0,.089,0);showStage.add(showCar)
        d.car=id;d.problem=ix
        const [,,label,unit,low,high,scale]=garageWork[ix]
        d.target=low+2+floor(Math.random()*(high-low-3))
        d.value=d.target>(low+high)/2?low:high
        d.choices=reqShuffle([ix,(ix+1)%6,(ix+4)%6])
        d.valueText=v=>(v*scale).toFixed(scale<1?1:0).replace('.',',')+unit
    }else{
        const path=crewGridPaths[ix]
        d.district=powerNames[ix]
        d.grid=Array(16).fill(0)
        for(let k=0;k<path.length;k++){
            const n=path[k],incoming=k===0?8:1<<gridDir.indexOf(path[k-1]-n)
            const outgoing=k===path.length-1?2:1<<gridDir.indexOf(path[k+1]-n)
            d.grid[n]=incoming|outgoing
        }
        d.solution=d.grid.slice();d.moves=0;d.par=0
        for(let i=0;i<16;i++){
            if(!d.grid[i])continue
            const options=[5,10].includes(d.grid[i])?2:4
            const count=i===0?1:floor(Math.random()*options)
            for(let j=0;j<count;j++)d.grid[i]=rotateCell(d.grid[i])
            d.par+=(options-count)%options
        }
    }
    panelDraw(d)
}
function gridCells(d){
    const live=powerFlow(d)
    d.ready=live.has(15)&&!!(d.grid[15]&2)
    return '<div class="gridCase"><div class="network">'+d.grid.map((mask,n)=>{
        const bits=gridDir.map((_,i)=>mask&(1<<i)?'<path d="M22 22V0" transform="rotate('+90*i+' 22 22)"/>':'').join('')
        return '<button data-pad="'+n+'" aria-label="Секция '+(n+1)+'" class="'+(live.has(n)?'hasPower ':'')+(n===d.sel?'picked':'')+'" '+(mask?'':'disabled')+'><svg viewBox="0 0 44 44">'+bits+(mask?'<circle cx="22" cy="22" r="4"/>':'')+'</svg></button>'
    }).join('')+'</div></div>'
}
function panelDraw(d){
    const garage=d.id==='mechanic'
    let content='',hint='',title='',action=''
    if(garage){
        const q=garageWork[d.problem]
        title=models[d.car].title
        if(!d.fixed){
            content='<p>«'+q[0]+'»</p><div class="problemRow">'+d.choices.map((key,i)=>'<button data-pad="'+i+'" class="'+(i===d.sel?'picked':'')+'">'+(i+1)+'　'+garageWork[key][1]+'</button>').join('')+'</div>'
            hint='Выбери участок для ремонта';action='Проверить'
        }else{
            hint=q[2]+'　•　Нужно '+d.valueText(d.target)
            content='<div class="benchDial"><button data-pad="minus">−</button><strong>'+d.valueText(d.value)+'</strong><button data-pad="plus">+</button></div><div class="tuneRail"><i style="left:'+100*(d.target-q[4])/(q[5]-q[4])+'%"></i><b style="left:'+100*(d.value-q[4])/(q[5]-q[4])+'%"></b></div>'
            action='Сдать машину'
        }
    }else{
        title=d.district;content=gridCells(d)
        hint=d.ready?'Район подключён!':'Соедини вход слева с выходом справа'
        action=d.ready?'Подать питание':'Повернуть'
    }
    drawJobPanel(d,'<h2>'+title+'</h2><strong>'+hint+'</strong>'+content+
        '<div class="workNote">'+(d.notice||(garage?(d.fixed?'← →　Регулировка':'↑ ↓　Выбор участка'):'Ходы '+d.moves+'　/　Премия до '+(d.par+2)+' ходов'))+'</div>'+
        '<button class="yellow" data-pad="ok">E　'+action+'</button>',garage?'autoFix':'currentFix')
}
function drawJobPanel(d,html,style){
    const hud=$('duty')
    hud.classList.add('atWork')
    hud.innerHTML='<div class="workNav"><button data-pad="camera">C　'+icon('cam')+'</button><button data-pad="full">'+icon('full')+'</button><button data-pad="pause">'+icon('pause')+'</button></div>'+
        '<section class="workBox '+style+'"><small>'+d.a.name+'　/　0'+(d.n+1)+' из 03</small>'+html+'</section>'
    hud.onclick=e=>{
        const cmd=e.target.closest('button')?.dataset.pad
        if(cmd===undefined||overlay!=='duty'||d!==duty)return
        if(['camera','full','pause'].includes(cmd))shiftCommand(cmd)
        else panelInput(d,cmd)
    }
}
function panelInput(d,key){
    if(d!==duty||overlay!=='duty')return
    if(d.a.station)return craftInput(d,key)
    const ok=key==='ok',num=/^\d+$/.test(key),garage=d.id==='mechanic'
    let win=false,perfect=false
    d.notice=''
    if(garage){
        if(!d.fixed){
            if(num&&+key<3)d.sel=+key
            if(key==='minus'||key==='up')d.sel=(d.sel+2)%3
            if(key==='plus'||key==='down')d.sel=(d.sel+1)%3
            if(ok||num){
                if(d.choices[d.sel]===d.problem){d.fixed=true;tone(580)}
                else{d.miss++;d.notice='Здесь всё исправно. Выбери другой участок.';tone(137)}
            }
        }else{
            const q=garageWork[d.problem]
            if(ok){
                win=d.value===d.target;perfect=!d.miss
                if(!win){d.miss++;d.notice='Показание вне допуска';tone(134)}
            }else d.value=clip(d.value+(['up','plus'].includes(key)?1:-1),q[4],q[5])
        }
    }else{
        if(num&&d.grid[+key])d.sel=+key
        else if(!ok){
            const inc={minus:-1,plus:1,up:-4,down:4}[key]||1
            for(let j=0;j<16;j++){d.sel=(d.sel+16+inc)%16;if(d.grid[d.sel])break}
        }
        if(ok&&d.ready){win=true;perfect=d.moves<=d.par+2}
        else if(num||ok){d.grid[d.sel]=rotateCell(d.grid[d.sel]);d.moves++;tone(308,.04)}
    }
    if(win){
        if(perfect)d.points++
        tone(676,.16)
        if(++d.n===3)return endShift(true)
        workOrder(d)
    }else panelDraw(d)
}
function workCamera(d){
    if(!d.redraw&&!dirty)return
    if(d.id==='mechanic'){
        const angle=d.view?-2.27:.86,r=max(6.7,12.7/eye.aspect)
        eye.fov=37;eye.updateProjectionMatrix()
        eye.position.set(sin(angle)*r,d.view?2.67:1.55,-cos(angle)*r)
        eye.lookAt(0,.79,0)
        eye.projectionMatrix.elements[8]=.244
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
        useWorld(showStage)
    }else{
        const a=[[-26,-24],[20,315],[-317,64],[143,-248],[-377,-296],[-163,-134]][(d.turn*3+d.n)%6]
        eye.position.set(a[0]+(d.view?-24:24),d.view?80:60,a[1]+35)
        eye.lookAt(a[0]-26,2,a[1]);eye.fov=48;eye.updateProjectionMatrix()
        useWorld(boulevard)
    }
    d.redraw=dirty=false
}

// Workbenches are built once. Each order changes only the visible parts.
const craftRooms=new Map()
const menuPizza=['Томаты','Маслины','Грибы','Базилик']
const pizzaTickets=[['Капри',9],['Лесная',12],['Тоскана',7],['Ривьера',11],['Сицилия',3],['Квартет',15],['Лигурия',14],['Флоренция',5]]
const pcInventory=[
 [['R4',4,250,65],['R6',6,420,95],['R8',8,640,125]],
 [['S2',2,170,75],['S4',4,370,125],['S8',8,620,190]],
 [['8 ГБ',8,90,10],['16 ГБ',16,150,20],['32 ГБ',32,280,35]]
]
const pcOrders=[['Учёба',4,2,16],['Архитектура',8,4,32],['Киберспорт',6,8,16],['Домашний офис',6,2,8],['Монтаж',8,8,32],['Иллюстрация',4,4,16],['Трансляции',8,4,16],['Фотостудия',6,2,32]]
const techLabels=['Процессор','Видеокарта','Память']
function pcCost(parts){
    return parts.reduce((v,n,i)=>{
        const [,spec,price,watts]=pcInventory[i][n]
        v.price+=price*100;v.watts+=watts;v.stats.push(spec)
        return v
    },{price:0,watts:35,stats:[]})
}
function stationScene(id){
    if(craftRooms.has(id))return craftRooms.get(id)
    const s=scene(true),g=group(s),u=s.userData
    s.background=new T.Color(0x132331)
    u.sun.position.set(-2.2,6,3.8);u.sun.intensity=2.15
    const light=new T.PointLight(id==='pizza'?0xffbb60:0x39e6fd,8,7,1.67)
    light.position.set(-1.9,2.7,-1.7);s.add(light)
    if(id==='pizza')pizzaCounter(s,g)
    if(id==='computer')techBench(s,g)
    if(id==='signal')switchTable(s,g)
    bake(g);craftRooms.set(id,s)
    return s
}
function pizzaCounter(s,g){
    const u=s.userData
    for(let i=0;i<21;i++)box(g,[0xb17347,0xbd8052,0xa46b47][i%3],0,-.106,i*.441-4.4,14,.2,.434)
    box(g,0x243b42,0,1.32,-2.62,13,3.5,.1)
    for(let i=0;i<6;i++)for(let j=-6;j<=6;j++)box(g,(i+j)%3?0x2d635c:0x416e63,j*.63+i%2*.315,.16+i*.3,-2.54,.616,.29,.054)
    box(g,iron,0,1.94,-2.49,14,.16,.28)
    label(g,'И С К Р А   /   П И Ц Ц А',0,.81,-2.455,2.47,.31,'#143c3c','#ffc579')
    for(let k of [-1,1]){
        for(let i=0;i<4;i++){
            const x=k*(1.68+.327*i)
            tube(g,[0x913e2a,0xacbb73,0xeccd8d,0xc35733][i],x,.246,-2.21,.137,.482,.149,18)
            tube(g,brass,x,.506,-2.21,.146,.069,.14,18)
            box(g,ceramic,x,.237,-2.065,.16,.13,.012)
        }
    }
    tube(g,walnut,0,.051,0,1.62,.125,1.59,64)
    tube(g,0xe6b37a,0,.119,0,1.59,.046,1.6,64)
    for(let j=0;j<4;j++)tube(g,j===2?0xb73516:j===3?0xffd379:0xd08a43,0,.166+j*.04,0,[1.34,1.385,1.28,1.212][j],.05,undefined,64)
    const crust=new T.TorusGeometry(1.314,.102,10,64)
    shape(g,crust,0xf1a953,0,.26,0,1,1,.8,0,pi/2)
    for(let i=0;i<83;i++){
        const a=i*2.39,r=i<44?1.32:1.215*Math.sqrt((i-44)/39)
        ball(g,i<44?0xb4622a:0xffe6a3,r*sin(a),i<44?.331:.322,r*cos(a),.045,.011,.029,0)
    }
    const ring=new T.TorusGeometry(.09,.034,6,18)
    function topping(p,n,x,z,a){
        const q=group(p,x,0,z,a)
        if(n===0){
            tube(q,0xc32c1c,0,.014,0,.188,.041,.19,24)
            for(let j=0;j<5;j++)ball(q,0xff8163,.107*sin(j*1.257),.035,.107*cos(j*1.257),.049,.011,.043,0)
            ball(q,0xffb762,0,.04,0,.042,.008,.042)
        }else if(n===1)shape(q,ring,0x282337,0,.043,0,1,1,1,0,pi/2)
        else if(n===2){
            box(q,linen,0,.022,.03,.098,.046,.2)
            ball(q,0x975e42,0,.025,-.054,.143,.025,.089)
            ball(q,0xf3dcb1,0,.035,-.088,.143,.03,.077)
        }else{
            ball(q,0x368040,0,.043,0,.079,.023,.163,1)
            box(q,0x9aca59,0,.067,0,.011,.009,.232)
        }
    }
    u.tops=[]
    for(let n=0;n<4;n++){
        const plate=group(g,(n%2?1:-1)*1.99,0,n<2?-.72:.68)
        tube(plate,ceramic,0,.124,0,.428,.21,.244,28)
        tube(plate,0xc4ad8d,0,.229,0,.384,.016,.372,28)
        for(let j=0;j<6;j++)topping(group(plate,0,.239+j*.022,0),n,.186*sin(j*2.4),.186*cos(j*2.4),j*.9)
        const layer=group(s,0,.327+n*.025,0)
        for(let j=0;j<9;j++){
            const a=j*2.399+n*1.431,r=.23+.832*Math.sqrt(j/8)
            topping(layer,n,r*sin(a),r*cos(a),a)
        }
        u.tops.push(bake(layer))
    }
    u.heat=new T.PointLight(0xff6d22,0,5,1.5)
    u.heat.position.set(.13,1.71,.56);s.add(u.heat)
}
function techBench(s,g){
    const u=s.userData
    box(g,0x172b3b,0,-.091,0,20,.17,12)
    box(g,0x1d3144,0,2.7,-2.43,18,6,.15)
    for(let i=-12;i<=12;i++)box(g,i%4?0x2d4154:0x508796,i*.38,2.4,-2.31,.11,4.76,.08)
    box(g,shine(0x57f9ec),0,1.224,-2.19,16,.036,.034)
    for(let k of [-1,1]){
        box(g,0x09101b,0,1.723+k*1.56,0,3.09,.176,1.54)
        box(g,0x203144,k*1.472,1.725,0,.139,3.17,1.48)
        box(g,0x122338,k*1.447,.066,.36,.158,.126,.52)
        box(g,shine(0x62e1e1),k*1.471,1.61,.746,.028,2.731,.03)
    }
    box(g,0x131d29,0,1.742,-.641,2.967,3,.154)
    box(g,0x304355,-.22,1.89,-.486,2.036,2.255,.115)
    for(let j=0;j<11;j++)box(g,0x698398,-.182,1.035+j*.164,-.41,1.865,.014,.024)
    box(g,0x2b4052,0,.571,0,2.835,.63,1.374)
    label(g,'И М П У Л Ь С',-.678,.537,.699,1.09,.178,'#1a3043','#97edff')
    for(let j=0;j<15;j++)box(g,ink,.246+j*.066,.574,.689,.022,.274,.021)
    function fan(p,x,y,z,r,color){
        const f=group(p,x,y,z)
        tube(f,0x0b141f,0,0,0,r,.067,r,32,pi/2)
        for(let i=0;i<9;i++){
            const a=i*tau/9
            box(f,0x47617e,.51*r*sin(a),.51*r*cos(a),.05,.32*r,.62*r,.053,0,0,-a+.53)
        }
        tube(f,shine(color),0,0,.088,r*.18,.026,r*.18,20,pi/2)
        shape(f,shapes.ledHoop??=new T.TorusGeometry(1,.044,6,32),shine(color),0,0,.086,r*.94,r*.94,r*.94)
    }
    for(let i=0;i<4;i++)fan(g,1.054,1.206+i*.556,.017,.26,0x54fcee)
    u.blocks=[[],[],[]]
    for(let i=0;i<3;i++){
        const color=[0x92e4ff,0xd398ff,0xff9465][i]
        const cpu=group(s,-.583,2.442,-.111)
        box(cpu,iron,0,0,0,.793,.806,.559)
        fan(cpu,0,0,.302,.362,color)
        label(cpu,pcInventory[0][i][0],0,-.468,.288,.295,.12,'#05141e','#ade4ff')
        u.blocks[0].push(bake(cpu))
        const gpu=group(s,-.34,1.389,.27)
        box(gpu,0x17212b,0,0,0,1.892,.653,.421)
        for(let j=0;j<=i;j++)fan(gpu,(j-i*.5)*.605,0,.224,.28,color)
        box(gpu,shine(color),0,.323,.227,1.792,.025,.03)
        u.blocks[1].push(bake(gpu))
        const ram=group(s,.064,2.422,-.252)
        for(let j=0;j<[1,2,4][i];j++){
            box(ram,0x071726,j*.147,0,0,.111,1.021,.23)
            box(ram,shine(color),j*.147,0,.126,.078,.933,.045)
        }
        u.blocks[2].push(bake(ram))
    }
}
function nextTrack(lane,section,on){
    if(!on)return lane
    if(section===1)return lane===1?2:lane===2?1:lane
    return lane^1
}
function railPlan(start,state){
    const plan=[start]
    for(let j=0;j<3;j++)plan.push(nextTrack(plan[j],j,state[j]))
    return plan
}
function switchTable(s,g){
    const u=s.userData
    box(g,0x0f2230,0,-.315,0,18,.5,14)
    box(g,0x233d4d,0,-.108,0,10.02,.16,6.17)
    const lane=i=>(i-1.5)*1.21
    u.routes=[]
    for(let i=0;i<4;i++){
        for(let j=0;j<3;j++)for(let turn=0;turn<2;turn++){
            const dest=nextTrack(i,j,turn)
            if(turn&&dest===i)continue
            const ax=-3+j*2
            for(const sign of [-1,1]){
                const z=lane(i)+sign*.112
                rod(g,turn?0x59748b:0x7592a6,[ax,.028,z],[ax+.42,.028,z],.023)
                rod(g,turn?0x59748b:0x7592a6,[ax+.42,.028,z],[ax+1.58,.028,lane(dest)+sign*.112],.023)
                rod(g,turn?0x59748b:0x7592a6,[ax+1.58,.028,lane(dest)+sign*.112],[ax+2,.028,lane(dest)+sign*.112],.023)
            }
            const line=group(s)
            for(let k=0;k<3;k++){
                const v=[0,.42,1.58,2],z=[i,i,dest,dest]
                rod(line,shine(0x65ffbd),[ax+v[k],.088,lane(z[k])],[ax+v[k+1],.088,lane(z[k+1])],.052)
            }
            u.routes.push({from:i,to:dest,section:j,o:bake(line)})
        }
        for(const k of [-1,1]){
            for(const m of [-1,1])box(g,0xafbcc7,3.612*k,.021,lane(i)+.111*m,1.246,.048,.045)
            box(g,0x405e72,4.537*k,.054,lane(i),.589,.126,.599)
            const a=label(g,String(i+1),4.537*k,.127,lane(i),.512,.512,'#132d41','white')
            a.rotation.x=-pi/2
        }
        for(let j=-20;j<=20;j++)box(g,0x132738,j*.197,.001,lane(i),.062,.018,.438)
    }
    for(let j=0;j<3;j++){
        const m=label(g,'0'+(j+1),-2+2*j,.049,-2.613,.696,.308,'#122c42','#ffd983')
        m.rotation.x=-pi/2
    }
    u.locomotive=group(s)
    const t=u.locomotive
    box(t,0xe05b2f,0,.27,0,1.149,.446,.575)
    box(t,ceramic,0,.349,0,1.157,.081,.604)
    box(t,0x193044,.419,.43,0,.312,.207,.582)
    box(t,0xff9b54,0,.582,0,1.123,.097,.578)
    for(let k of [-1,1])for(let n of [-1,1])tube(t,0x122737,k*.329,.108,n*.263,.108,.073,.108,14,pi/2)
    for(let k=0;k<4;k++)box(t,iron,-.444+k*.154,.649,0,.074,.044,.361)
    bake(t)
    u.target=group(s)
    for(const k of [-1,1])box(u.target,shine(0xffc555),3.7,.105,k*.454,2.21,.045,.086)
}

function craftOrder(d){
    const food=d.id==='pizza',tech=d.id==='computer'
    d.room=stationScene(d.id)
    if(!d.orders)d.orders=reqShuffle([0,1,2,3,4,5,6,7])
    const ix=d.orders[d.n]
    d.phase='choose';d.clock=0
    if(food){
        d.recipe=pizzaTickets[ix];d.mask=0;d.sweet=.53+.07*(ix%4)
    }else if(tech){
        d.brief=pcOrders[ix];d.parts=[0,0,0]
        const best=pcCost(d.brief.slice(1).map((v,i)=>pcInventory[i].findIndex(x=>x[1]>=v)))
        d.best=best.price;d.budget=d.best+14000+(ix%4)*12000
        d.maxPower=best.watts+[25,50,80][d.n]
    }else{
        d.start=ix%4;d.route=[false,false,false];d.journey=0
        d.goal=(d.start+1+(ix+d.n)%3)%4
        d.service=['Пригородный','Грузовой','Скоростной'][d.n]+' № '+(124+ix*7+d.n)
    }
    craftDraw(d)
}
function craftDraw(d){
    d.redraw=true
    const u=d.room.userData,food=d.id==='pizza',tech=d.id==='computer'
    let rows=[],head,caption,panel='',note='',action='',busy=d.phase==='travel'
    if(food){
        const baking=d.phase==='oven'
        u.tops.forEach((v,i)=>v.visible=!!(d.mask&(1<<i)))
        u.heat.intensity=baking?11:0
        head='«'+d.recipe[0]+'»';caption=menuPizza.filter((v,i)=>d.recipe[1]&(1<<i)).join(' • ')
        action=baking?'Достать':'В печь'
        if(baking){
            panel='<div class="ovenDial"><i style="left:'+100*d.sweet+'%"></i><b id="heatNeedle"></b></div>'
            note='Достань пиццу в зелёной зоне'
        }else{
            rows=menuPizza.map((name,i)=>[name,d.mask&(1<<i)?'✓':'＋',d.mask&(1<<i)])
            note='Корж, сыр и соус уже готовы'
        }
    }else if(tech){
        const cost=pcCost(d.parts)
        u.blocks.forEach((list,k)=>list.forEach((v,i)=>v.visible=d.parts[k]===i))
        const stats=v=>v[0]+' ядер · видео '+v[1]+' ГБ · ОЗУ '+v[2]+' ГБ'
        head=d.brief[0];caption='Нужно от '+stats(d.brief.slice(1))
        rows=techLabels.map((s,i)=>[s,pcInventory[i][d.parts[i]][0]+(i<2?' · '+cost.stats[i]+(i?' ГБ':' ядер'):''),cost.stats[i]>=d.brief[i+1]])
        const line=(a,b,c)=>'<span class="'+(a>b?'overLimit':'')+'">'+c(a)+' / '+c(b)+'</span>'
        panel='<div class="pcLimits">'+line(cost.price,d.budget,rub)+line(cost.watts,d.maxPower,n=>n+' Вт')+'</div>'
        note='Нажми на деталь для замены';action='Проверить сборку'
    }else{
        d.plan=railPlan(d.start,d.route)
        for(const v of u.routes)v.o.visible=d.plan[v.section]===v.from&&d.plan[v.section+1]===v.to
        u.target.position.z=(d.goal-1.5)*1.21
        head=d.service;caption='Вход '+(d.start+1)+'　→　Платформа '+(d.goal+1)
        rows=d.route.map((x,i)=>['Секция 0'+(i+1),x?'Перевод':'Прямо',x])
        note=busy?'Поезд на маршруте':'Выход на путь '+(d.plan[3]+1)
        action=busy?'В движении':'Отправить поезд'
    }
    const keys=rows.map(([name,value,selected],j)=>'<button data-pad="'+j+'" class="'+(selected?'chosenPart ':'')+(d.sel===j?'focusPart':'')+'" '+(busy?'disabled':'')+'><span>'+ (j+1)+'　'+name+'</span><b>'+value+'</b></button>').join('')
    drawJobPanel(d,'<h2>'+head+'</h2><strong>'+caption+'</strong>'+(keys?'<div class="craftKeys">'+keys+'</div>':'')+panel+
        '<div class="workNote '+(d.notice?'overLimit':'')+'">'+(d.notice||note)+'</div><button data-pad="ok" class="yellow" '+(busy?'disabled':'')+'>E　'+action+'</button>','craftBox '+d.id)
}
function finishCraft(d,bonus){
    if(d!==duty||overlay!=='duty'||d.n>=3)return
    if(bonus)d.points++
    tone(688,.17)
    if(++d.n===3)return endShift(true)
    workOrder(d)
}
function rejectCraft(d,msg){
    d.miss++;d.notice=msg;d.phase='choose';d.clock=0;tone(156,.1);craftDraw(d)
}
function craftInput(d,key){
    if(d.phase==='travel')return
    const food=d.id==='pizza',tech=d.id==='computer',n=food?4:3,ok=key==='ok',num=/^[0-3]$/.test(key)
    if(d.phase==='oven'){
        if(!ok)return
        const delta=d.clock-d.sweet
        if(abs(delta)<.112)return finishCraft(d,!d.miss)
        return rejectCraft(d,delta<0?'Ещё сырая. Нажми E для новой попытки.':'Передержал. Попробуй ещё раз.')
    }
    if(!ok){
        if(num&&+key>=n)return
        d.notice=''
        if(key==='down'||key==='up')d.sel=(d.sel+n+(key==='up'?-1:1))%n
        else{
            if(num)d.sel=+key
            if(food)d.mask^=1<<d.sel
            else if(tech)d.parts[d.sel]=(d.parts[d.sel]+(key==='minus'?2:1))%3
            else d.route[d.sel]=!d.route[d.sel]
        }
        craftDraw(d);tone(409,.04);return
    }
    if(food){
        if(d.mask!==d.recipe[1])return rejectCraft(d,(d.mask&~d.recipe[1])?'Убери лишнюю начинку':'Добавь недостающую начинку')
        d.phase='oven';d.clock=0
    }else if(tech){
        const cost=pcCost(d.parts)
        const fail=cost.stats.findIndex((v,i)=>v<d.brief[i+1])
        if(fail!==-1)return rejectCraft(d,'Слабая деталь • '+techLabels[fail])
        if(cost.watts>d.maxPower)return rejectCraft(d,'Не хватает мощности блока питания')
        if(cost.price>d.budget)return rejectCraft(d,'Слишком дорого для клиента')
        return finishCraft(d,cost.price===d.best)
    }else{
        if(d.plan[3]!==d.goal)return rejectCraft(d,'Сигнал закрыт. Проверь секции.')
        d.phase='travel';d.clock=0
    }
    d.notice='';tone(554,.12);craftDraw(d)
}
function craftFrame(d,dt){
    const u=d.room.userData,food=d.id==='pizza',rail=d.id==='signal'
    if(d.phase==='oven'){
        d.clock+=dt*(.34+.055*d.n)
        if(d.clock>=1)return rejectCraft(d,'Края подгорели. Поставь в печь ещё раз.')
        $('heatNeedle').style.left=100*d.clock+'%'
    }
    if(d.phase==='travel'){
        d.clock+=dt
        if(d.clock>=2.45)return finishCraft(d,!d.miss)
        d.redraw=true
    }
    if(!d.redraw&&!dirty)return
    if(rail){
        const x=-3.74+7.48*clip(d.clock/2.24,0,1)
        const laneAt=x=>{
            const i=clip(Math.floor((x+3)/2),0,2),start=i*2-3
            return mix(d.plan[i],d.plan[i+1],clip((x-start-.42)/1.16,0,1))
        }
        u.locomotive.position.set(x,.055,(laneAt(x)-1.5)*1.21)
        u.locomotive.rotation.y=-atan2((laneAt(x+.17)-laneAt(x-.17))*1.21,.34)
    }
    const split=clip(($('duty').querySelector('.workBox').offsetWidth+26)/innerWidth,.25,.58)
    const span=eye.aspect*(1-split),elev=d.view
    const focus=food?[0,.2,0]:rail?[0,0,0]:[0,1.66,0]
    const range=food?max(4.85,6.12/span):rail?max(7.7,12.7/span):max(5.47,4.65/span)
    const angle=food?(elev?1.52:1.04):rail?(elev?.96:1.44):elev?.38:.079
    const az=food||rail?0:elev?-.48:.22
    eye.position.set(focus[0]+range*cos(angle)*sin(az),focus[1]+range*sin(angle),range*cos(angle)*cos(az))
    eye.lookAt(...focus);eye.fov=47;eye.updateProjectionMatrix()
    eye.projectionMatrix.elements[8]=split;eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    useWorld(d.room)
    d.redraw=dirty=false
}

Object.assign(paths,{
 pizza:'<path d="M2 5Q12-2 22 5L12 22ZM4 8Q12 2 20 8"/><circle cx="10" cy="10" r="1.3"/><circle cx="14" cy="13" r="1"/>',
 computer:'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><path d="M8 6h4m4 0h.1"/>',
 signal:'<rect x="5" y="2" width="14" height="16" rx="3"/><circle cx="12" cy="7" r="2"/><circle cx="12" cy="13" r="2"/><path d="M12 18v4m-4 0h8"/>',
 mechanic:'<path d="M21 5a6 6 0 0 1-7.5 7.5L6 20a2.8 2.8 0 0 1-4-4l7.5-7.5A6 6 0 0 1 17 1l-4 4 4 4z"/>',
 power:'<path d="M14 2 4 14h7l-1 8 10-13h-7z"/>',
 crane:'<path d="M3 21h9M6 21V6l3-4 3 4H2v3h20V6H12M10 10v11m-4-7 4 4m-4-8 4 4m8-5v5c3 2-1 5-2 2"/>',
 lift:'<path d="M2 17v-6h8v6m-5-6V5h6l3 7v5m3-14v15h5"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="18" r="2"/>',
 drone:'<path d="m6 6 12 12M6 18 18 6"/><circle cx="6" cy="6" r="3.3"/><circle cx="18" cy="6" r="3.3"/><circle cx="6" cy="18" r="3.3"/><circle cx="18" cy="18" r="3.3"/>'
})
const shiftBook={
 pizza:{panel:true,station:true,name:'Пиццайоло',place:'Пицца «Искра»',x:-17,z:-202,yaw:pi,color:'#ffae72',fee:3900,bonus:400,
    info:'Приготовь три пиццы. Выложи начинку по чеку и отправь пиццу в печь. Достань её, когда стрелка окажется в зелёной зоне. За точность с первой попытки полагается премия.',
    keys:'Клавиши 1–4 добавляют или убирают начинку. E отправляет в печь и достаёт пиццу.'},
 computer:{panel:true,station:true,name:'Сборщик ПК',place:'Мастерская «Импульс»',x:-381,z:-498,yaw:0,color:'#85dfff',fee:8100,bonus:700,
    info:'Собери три компьютера. Выполни требования клиента, уложись в бюджет и проверь запас мощности блока питания. За самый экономичный подходящий вариант получишь премию.',
    keys:'Клавиши 1–3 переключают процессор, видеокарту и память. E сдаёт сборку.'},
 signal:{panel:true,station:true,name:'Диспетчер поездов',place:'Пост «Северный»',x:71,z:-490,yaw:pi,color:'#91ecc8',fee:12000,bonus:900,
    info:'Прими три поезда. Настрой путь слева направо по заявке. Каждая секция может пропускать поезд прямо или переводить на соседний путь. Зелёная линия показывает маршрут. За каждое прибытие с первой попытки получишь премию.',
    keys:'Клавиши 1–3 переводят секции стрелок. E отправляет поезд. Номера путей идут сверху вниз.'},
 mechanic:{panel:true,name:'Автомеханик',place:'Сервис «Поршень»',x:-285,z:-270,yaw:pi,color:'#ff967d',fee:7400,bonus:600,
    info:'Прими три машины. По жалобе владельца выбери участок для ремонта. Затем выставь показание на стенде. За каждую машину без ошибки получишь премию.',
    keys:'Выбери участок кнопками 1–3. Регулируй стрелками ← → и подтверди клавишей E.'},
 power:{panel:true,name:'Энергетик',place:'Городские сети',x:-417,z:74,yaw:0,color:'#f6d05a',fee:10500,bonus:850,
    info:'Верни свет в три района. Нажимай секции, чтобы поворачивать их по часовой стрелке. Соедини вход вверху слева с выходом внизу справа. Жёлтым подсвечены активные участки.',
    keys:'Выбирай секцию стрелками. E поворачивает её и подтверждает готовую схему.'},
 crane:{name:'Крановщик',place:'Порт «Север»',x:-549,z:204,yaw:pi,color:'#ffbc52',fee:16500,bonus:1200,
    info:'Выгрузи три контейнера с баржи. Совмести захват с меткой, опусти его и закрепи груз. Подними груз до безопасной высоты, перенеси на причал и опусти в нужный сектор.',
    keys:'A / D поворачивают стрелу, W / S двигают тележку от башни и обратно. R поднимает захват, Q опускает. E закрепляет или отпускает груз.'},
 lift:{name:'Водитель погрузчика',place:'Склад «Вектор»',x:-153,z:-312,yaw:0,color:'#6ce3be',fee:14400,bonus:1000,
    info:'Развези три палеты по местам отгрузки. Подъезжай вилами вперёд. Подними палету, сдай назад и развернись к нужному подиуму. У каждого своя высота.',
    keys:'W / S — ход и задний ход, A / D — поворот. R поднимает вилы, Q опускает. Остановись у метки и нажми E, чтобы взять или поставить палету.'},
 drone:{name:'Аэрофотограф',place:'Студия «Высота»',x:-81,z:-144,yaw:0,color:'#8ecbff',fee:9600,bonus:900,
    info:'Сними три городских объекта с дрона. Веди камеру по указателю, набери заданную высоту и погаси скорость. В конце смены получишь серию из трёх фотографий.',
    keys:'W / S — север и юг, A / D — запад и восток. R поднимает дрон, Q опускает. Когда рамка станет зелёной, нажми E для снимка.'}
}
for(const [id,a] of Object.entries(shiftBook)){
    spots.push({...a,id,icon:id,duty:true,act:'На смену',pay:rub(a.fee)+' + премия'})
    account.income[id]??=0;account.shifts[id]??=0
}
const airTours=[
 [['Депо Северное',-26,-32,45],['Дом с часами',-32,-76,62],['Бульвар у дома',76,32,55]],
 [['Печатный цех',143,-248,57],['Таксопарк',163,-299,43],['Пожарное депо',51,-392,68]],
 [['Автопарк',-178,-133,42],['Западный проспект',-286,-109,60],['Автосалон',-377,-296,49]]
]
let duty=null
function shiftBrief(id){
    if(duty||driving||task||!shiftBook[id]||!checkJob(id))return
    const a=shiftBook[id]
    openMenu('dutyBrief','<small>'+a.place+'　/　Ур. '+rankNeeds[id]+'</small><h2>'+a.name+'</h2><p>'+a.info+'</p><p>'+a.keys+' C меняет ракурс, Esc ставит смену на паузу.</p>'+
    row('Полная смена',rub(a.fee))+row(a.panel?'За качество':id==='drone'?'За точное кадрирование':'За точную установку','до '+rub(3*a.bonus),'earned')+
    '<div class="pair">'+btn('resume','Назад')+btn('duty-start-'+id,'Начать смену','yellow')+'</div>')
}
function shiftCommand(cmd){
    if(Object.hasOwn(shiftBook,cmd)&&!task&&!driving)return shiftBrief(cmd)
    if(cmd.startsWith('start-')&&overlay==='dutyBrief')return startShift(cmd.slice(6))
    if(!duty)return
    if(cmd==='pause')pauseShift()
    else if(cmd==='leave'&&overlay==='dutyPause')endShift(false)
    else if(cmd==='camera'&&overlay==='duty'){duty.view=!duty.view;duty.redraw=true;tone(522,.06)}
    else if(cmd==='action'&&overlay==='duty')shiftAction()
    else if(cmd==='full')full()
}
function pauseShift(){
    if(!duty)return
    if(overlay==='dutyPause'){
        openMenu('duty','');prev=performance.now();duty.redraw=true;return
    }
    openMenu('dutyPause','<small>'+duty.a.place+'　·　'+duty.n+' из 3</small><h2>Смена на паузе</h2><p>'+duty.a.keys+'</p>'+
        '<p>Если прервать смену, оплата и опыт за неё не начислятся.</p>'+btn('duty-pause','Продолжить','yellow')+btn('duty-leave','Прервать смену'))
}
function shiftKey(e){
    const k=e.code
    if(k==='KeyF')return full()
    if(k==='KeyP'||k==='Escape'){e.preventDefault();pauseShift();return}
    if(overlay!=='duty')return
    if(duty.a.panel){
        if(duty.a.station&&/^Digit[1-4]$/.test(k)){panelInput(duty,String(+k.at(-1)-1));return}
        const cmd={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'minus',ArrowLeft:'minus',KeyD:'plus',ArrowRight:'plus',KeyE:'ok',Enter:'ok',Space:'ok'}[k]
        if(cmd){e.preventDefault();panelInput(duty,cmd)}
        else if(k==='KeyC')shiftCommand('camera')
        else if(duty.id==='mechanic'&&!duty.fixed&&/^Digit[1-3]$/.test(k))panelInput(duty,String(+k.at(-1)-1))
        return
    }
    if(['Space','Enter','KeyE'].includes(k)){e.preventDefault();shiftAction();return}
    if(k==='KeyC')shiftCommand('camera')
    else duty.keys.add(k)
}
function shiftHud(id){
    const hud=$('duty')
    const steer=id==='crane'?['Дальше','Влево','Вправо','Ближе']:id==='lift'?['Вперёд','Влево','Вправо','Назад']:['Север','Запад','Восток','Юг']
    const key=(k,t,caption)=>'<button data-hold="Key'+k+'" aria-label="'+caption+'"><b>'+t+'</b><span>'+k+'</span></button>'
    hud.innerHTML='<header><i>'+icon(id)+'</i><div><small>'+shiftBook[id].place+'　·　<span id="workCount"></span></small><strong id="workTitle"></strong><span id="workInfo"></span></div></header>'+
        '<nav><button data-d="camera" aria-label="Ракурс">'+icon('cam')+'<span>C</span></button><button data-d="full" aria-label="Полный экран">'+icon('full')+'</button><button data-d="pause" aria-label="Пауза">'+icon('pause')+'</button></nav>'+
        '<div id="workAim" aria-hidden="true"></div><div id="workTag"></div><div id="workPhotos"></div>'+
        '<div class="workPad">'+key('W','↑',steer[0])+key('A','←',steer[1])+key('D','→',steer[2])+key('S','↓',steer[3])+'</div>'+
        '<div class="workLift">'+key('R','▲ Поднять','Поднять')+key('Q','▼ Опустить','Опустить')+'</div>'+
        '<div class="workCenter"><div id="workHint"></div><button data-d="action" id="workAct"></button></div>'
    for(const b of hud.querySelectorAll('[data-hold]')){
        b.onpointerdown=e=>{
            if(overlay!=='duty')return
            b.setPointerCapture(e.pointerId);touchKeys.set(e.pointerId,b.dataset.hold);b.classList.add('pressed')
        }
        b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{touchKeys.delete(e.pointerId);b.classList.remove('pressed')}
    }
    hud.onclick=e=>{const code=e.target.closest('button')?.dataset.d;if(code)shiftCommand(code)}
}
function startShift(id){
    if(!Object.hasOwn(shiftBook,id)||duty||driving||task||!checkJob(id))return
    clearResponder()
    if(mode!=='street'||dist(walker,spot(id))>5.1)enterStreet(id,true)
    destination=null;clearControls()
    const turn=account.shifts[id],a=shiftBook[id],air=id==='drone',crane=id==='crane'
    const dock=air||a.panel?null:makeTerminal(id)
    const d=duty={id,a,air,crane,dock,n:0,turn,points:0,photos:[],keys:new Set(),view:false,redraw:true,
        cx:0,cz:3.6,yaw:crane?-.34:0,r:10,x:air?a.x:0,z:air?a.z:3.6,y:air?50:crane?6:.08,
        vx:0,vz:0,vy:0,power:0,roll:0,loaded:false,clock:0,flash:0,shot:false,wind:0,focus:v3(),look:v3(),
        fov:eye.fov,player:boulevard.userData.player?.visible}
    if(a.panel){
        if(boulevard.userData.player)boulevard.userData.player.visible=false
        workOrder(d)
    }else if(air){
        if(boulevard.userData.player)boulevard.userData.player.visible=false
        d.tour=airTours[turn%airTours.length]
    }else{
        d.orders=[0,1,2].map((j)=>{
            const i=(j+turn)%3,b=(i+(turn%2?2:1))%3
            return {i,b,from:crane?{x:-11.8,z:-5-i*5.45,y:2.8}:{x:(i-1)*6,z:-7.9,y:.06},
                to:crane?{x:11.8,z:-5-b*5.45,y:1.8}:{x:(b-1)*6,z:7.9,y:liftDeck(b)+.03}}
        })
        for(const q of d.orders)dock.cargo[q.i].position.set(q.from.x,crane?1:.018,q.from.z)
        for(const o of dock.cargo)o.rotation.y=0
    }
    if(!a.panel)shiftHud(id)
    openMenu('duty','');renderer.shadowMap.needsUpdate=true
    shiftFrame(0);prev=performance.now();tone(489)
}
function shiftTarget(d){
    if(d.air){
        const [name,x,z,y]=d.tour[d.n]
        return {x,z,y,name}
    }
    return d.loaded?d.orders[d.n].to:d.orders[d.n].from
}
function shiftState(d){
    const q=shiftTarget(d),dx=q.x-d.x,dz=q.z-d.z,dy=q.y-d.y
    const h=hypot(dx,dz),v=hypot(d.vx,d.vz,d.vy)
    let ready=false,precise=false,hint='',tag='',action='',title='',info=''
    const distStr=n=>abs(n).toFixed(1).replace('.',',')+' м'
    const vertical=Math.abs(dy)>(d.air?3:.27)
    const adjust=dy>0?'R · Подними на ':'Q · Опусти на '
    if(d.air){
        ready=h<8&&!vertical&&v<2.1
        precise=h<3&&abs(dy)<1.6
        title=q.name;action='Снять кадр'
        tag=distStr(h)
        info='Высота '+distStr(d.y)+'　/　Нужно '+distStr(q.y)
        hint=h>=8?[(abs(dx)>3?(dx>0?'D →':'A ←')+' '+round(abs(dx))+' м':''),(abs(dz)>3?(dz>0?'S ↓':'W ↑')+' '+round(abs(dz))+' м':'')].join('　'):
           vertical?adjust+distStr(dy):v>=2.1?'Отпусти кнопки и стабилизируй дрон':'Всё в кадре'
    }else{
        const {i,b}=d.orders[d.n],item=d.crane?'Контейнер':'Палета'
        title=item+' A'+(i+1)+'　→　B'+(b+1)
        action=d.loaded?'Установить':d.crane?'Закрепить':'Взять палету'
        tag=(d.loaded?'B'+(b+1):'A'+(i+1))+' · '+distStr(h)
        info=(d.crane?'Захват ':'Вилы ')+distStr(d.y)+'　/　Цель '+distStr(q.y)
        const tolerance=d.crane?1.12:.98
        const safe=d.crane?4.25:.38
        ready=h<tolerance&&!vertical&&(!d.loaded||d.raised)&&v<(d.crane?1.38:.95)
        precise=h<tolerance*.58&&abs(dy)<.155
        if(ready)hint='Метка совмещена'
        else if(d.loaded&&(!d.raised||d.y<safe-.02&&h>tolerance))hint='R · Подними груз до '+distStr(safe)
        else if(h<tolerance)hint=vertical?adjust+distStr(dy):'Остановись на метке'
        else if(d.crane){
            const da=atan2(q.x,-q.z)-d.yaw,dr=hypot(q.x,q.z)-d.r
            hint=(abs(da)*d.r>.57?(da>0?'D · Вправо':'A · Влево'):'')+
                (abs(dr)>.57?'　'+(dr>0?'W · Дальше':'S · Ближе')+' '+distStr(dr):'')
        }else{
            const dir=atan2(dx,-dz)-d.yaw
            hint=cos(dir)>.96?'W · Вперёд '+distStr(h):sin(dir)>0?'D · Поверни направо':'A · Поверни налево'
        }
    }
    return {q,ready,precise,hint,tag,action,title,info,h}
}
function moveShift(d,dt){
    const down=k=>d.keys.has(k)||pressed(k)
    const x=+(down('KeyD')||down('ArrowRight'))-+(down('KeyA')||down('ArrowLeft'))
    const z=+(down('KeyW')||down('ArrowUp'))-+(down('KeyS')||down('ArrowDown'))
    const up=+down('KeyR')-down('KeyQ')
    const speed=d.air?30:d.crane?5.8:5.25
    const aim=shiftTarget(d)
    const idle=!x&&!z&&!up
    const prevX=d.x,prevZ=d.z,prevY=d.y
    const power=1-exp(-dt*(idle?12:7))
    d.vx=mix(d.vx,x*(d.air?speed:d.crane?.59:1.86),power)
    d.vz=mix(d.vz,z*speed,power)
    d.vy=mix(d.vy,up*(d.air?12:d.crane?3.09:1.35),power)
    if(idle)for(const k of ['vx','vy','vz'])if(abs(d[k])<.009)d[k]=0
    d.power=mix(d.power,idle?0:1,power)
    const delta=aim.y-d.y,close=abs(delta)<(d.air?4:d.crane?.85:.44)
    let y=d.y+d.vy*dt*(close&&delta*d.vy>0?.66:1)
    if(d.air){
        d.x=clip(d.x+d.vx*dt,-485,240);d.z=clip(d.z-d.vz*dt,-480,152);d.y=clip(y,35,82)
    }else if(d.crane){
        const near=dist(d,aim)<1.12
        if(!d.loaded||d.y>=4.249||near){
            d.yaw=clip(d.yaw+d.vx*dt,-1.37,1.37)
            d.r=clip(d.r+d.vz*dt,6.1,20.05)
        }
        d.x=sin(d.yaw)*d.r;d.z=-cos(d.yaw)*d.r
        d.y=clip(y,d.loaded?(near?1.8:min(4.25,d.y)):2.8,12.5)
    }else{
        const moving=!d.loaded||d.y>=.379||dist(d,aim)<.98
        if(moving){
            d.yaw+=d.vx*dt
            const ds=d.vz*dt*(d.loaded?.83:1)
            const a=sin(d.yaw),b=-cos(d.yaw)
            let tx=clip(d.cx+a*ds,-10.31,10.31),tz=clip(d.cz+b*ds,-10.01,10.01)
            const clear=(x,z)=>d.orders.every((o,j)=>{
                const far=q=>abs(x-q.x)>1.95||abs(z-q.z)>1.86
                return far(o.to)&&(j<d.n||j===d.n&&d.loaded||far(o.from))
            })
            if(clear(tx,tz)){d.cx=tx;d.cz=tz;d.roll-=ds/.366}
            else d.vz=0
        }
        d.x=d.cx+sin(d.yaw)*2.12;d.z=d.cz-cos(d.yaw)*2.12
        d.y=clip(y,d.loaded?min(.38,d.y):.06,2.38)
    }
    if(!d.air&&d.loaded&&d.y>=(d.crane?4.249:.379))d.raised=true
    // Wait for the player to lift the cargo, then keep it clear until the drop marker.
    if(!d.air&&d.loaded&&d.raised){
        const floorY=dist(d,aim)<(d.crane?1.12:.98)?aim.y:d.crane?4.25:.38
        d.y=max(d.y,floorY)
    }
    if(!d.air&&d.loaded&&d.y< (d.crane?4.249:.379)&&!d.raised)d.y=max(d.y,d.orders[d.n].from.y)
    if(prevX!==d.x||prevZ!==d.z||prevY!==d.y||!idle||d.vx||d.vz||d.vy)d.redraw=true
}

function shiftAction(){
    const d=duty
    if(!d||overlay!=='duty'||d.shot)return
    if(d.a.panel)return panelInput(d,'ok')
    const a=shiftState(d)
    if(!a.ready){tone(156,.09);$('workHint').animate([{color:'#ffc15e'},{color:'white'}],350);return}
    if(d.air){
        d.shot=true;d.redraw=true;return
    }
    const p=d.dock.cargo[d.orders[d.n].i]
    if(!d.loaded){
        d.loaded=true;d.raised=false
        d.y=a.q.y;d.redraw=true;tone(225,.19,.15,'triangle');return
    }
    p.rotation.y=0;p.position.set(a.q.x,d.crane?0:a.q.y-.03,a.q.z)
    d.loaded=false;d.raised=false
    advanceShift(d,a.precise)
}
function advanceShift(d,precise){
    if(precise)d.points++
    d.redraw=true;d.n++
    tone(523,.12);tone(781,.12,.08,'sine',.075)
    if(d.n===3)return endShift(true)
    if(!d.air){
        d.vy=0
        if(d.crane)d.y=max(d.y,2.8)
    }
}
function endShift(done){
    const d=duty
    if(!d||done&&d.n!==3)return
    clearControls();duty=null;show('duty',false);$('duty').replaceChildren()
    $('duty').classList.remove('atWork','ready');$('duty').onclick=null
    eye.fov=d.fov;eye.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true
    if(boulevard.userData.player)boulevard.userData.player.visible=!!d.player
    courier.street(0,walker);closeMenu();draw()
    if(!done){notify('Смена прервана');return}
    const bonus=d.a.bonus*d.points,total=d.a.fee+bonus
    account.shifts[d.id]++;account.income[d.id]+=total;account.cash+=total
    minute+=55;if(minute>890){account.days++;minute=0}
    const xp=earnXP(d.id)
    save()
    openMenu('reward','<small>'+d.a.name+'　·　3 из 3</small><h2>Смена завершена</h2>'+
        (d.air?'<div class="workGallery"></div>':'')+row('Оплата',rub(d.a.fee))+row('За точность　'+d.points+' / 3',rub(bonus))+row('Опыт','+'+xp)+row('Итого',rub(total),'earned')+
        '<div class="pair">'+btn('resume','В город','yellow')+btn('duty-'+d.id,'Новая смена')+'</div>')
    if(d.air)document.querySelector('.workGallery').append(...d.photos)
}
function renderTerminal(d,st){
    const {head,fork,wheel,jib,winch,ropes,cargo,vehicle,contact,mark}=d.dock
    const c=d.crane,cam=d.view
    const q=st.q,obj=cargo[d.orders[d.n].i]
    mark.position.set(q.x,c?d.loaded?.046:1.04:.047,q.z)
    if(d.loaded){
        obj.position.set(d.x,c?d.y-1.8:d.y+.024,d.z)
        obj.rotation.y=c?0:-d.yaw
    }
    if(c){
        head.position.set(d.x,d.y,d.z)
        jib.rotation.y=-d.yaw;winch.position.z=-d.r
        for(let j=0;j<2;j++){
            const l=16.31-d.y
            ropes[j].scale.y=l;ropes[j].position.set(d.x+(j-.5)*.62,d.y+.867+l*.5,d.z)
            ropes[j].visible=!cam
        }
        // The crew's second camera looks underneath the boom.
        jib.visible=!cam;contact.position.set(d.x,d.x<-6?.98:.036,d.z)
        if(cam){
            eye.position.set(d.x,19.5,d.z+1.9);eye.lookAt(d.x,0,d.z)
        }else{
            eye.position.set(0,23,21+max(0,1.58-eye.aspect)*19)
            eye.lookAt(0,3.8,-8)
        }
    }else{
        vehicle.position.set(d.cx,.02,d.cz);vehicle.rotation.y=-d.yaw
        fork.position.y=d.y
        for(const m of wheel)m.rotation.x=d.roll
        if(cam){
            eye.position.set(d.cx,18,d.cz+.16);eye.lookAt(d.cx,0,d.cz)
        }else{
            const sx=sin(d.yaw),sz=-cos(d.yaw)
            eye.position.set(d.cx-sx*6.3,4.35,d.cz-sz*6.3)
            eye.lookAt(d.cx+sx*3.1,1,d.cz+sz*3.1)
        }
    }
    d.focus.set(d.x,d.y+(c?.82:.13),d.z)
    d.look.set(q.x,q.y+(c?.76:.53),q.z)
    useWorld(d.dock.s)
}
function shiftMarker(point,tag){
    const p=target.copy(point).project(eye)
    const w=innerWidth,h=innerHeight,behind=p.z>1
    let x=p.x,y=-p.y
    if(behind){x=-x;y=1.6}
    const scale=max(abs(x)/.79,abs(y)/.56,1)
    tag.style.transform='translate3d('+round(w*(1+x/scale)/2)+'px,'+round(h*(1+y/scale)/2)+'px,0) translate(-50%,-50%)'
    return scale>1?(abs(x)>abs(y)?x<0?'← ':'→ ':y<0?'↑ ':'↓ '):''
}
function shiftFrame(dt){
    const d=duty
    if(!d||overlay!=='duty')return
    if(d.a.station)return craftFrame(d,dt)
    if(d.a.panel)return workCamera(d)
    if(!d.air&&!dirty&&!d.redraw&&!d.keys.size&&!touchKeys.size&&!d.vx&&!d.vy&&!d.vz){
        d.power=0
        return
    }
    d.clock+=dt
    let left=dt
    do{
        const t=min(left,.025);moveShift(d,t);left-=t
    }while(left>1e-7)
    if(!d.redraw&&!dirty&&!d.air)return
    const st=shiftState(d),q=st.q
    const fov=d.air?54:d.crane?48:57
    if(eye.fov!==fov){eye.fov=fov;eye.updateProjectionMatrix()}
    if(d.air){
        // Keep the lens aimed at the same centre point when changing perspective.
        courier.street(dt,d)
        d.focus.set(d.x,1,d.z)
        d.look.set(q.x,1,q.z)
        eye.position.set(d.x,d.y,d.z+(d.view?.12:d.y*.59))
        eye.lookAt(d.focus)
        useWorld(boulevard)
        if(d.shot){
            const pic=document.createElement('canvas')
            pic.width=384;pic.height=round(384/eye.aspect);pic.title=q.name
            pic.getContext('2d').drawImage(renderer.domElement,0,0,pic.width,pic.height)
            d.photos.push(pic);$('workPhotos').append(pic)
            $('duty').animate([{backgroundColor:'#ffffff9c'},{backgroundColor:'transparent'}],285)
            d.shot=false;advanceShift(d,st.precise);return
        }
    }else renderTerminal(d,st)
    const hud=$('duty'),tag=$('workTag')
    hud.classList.toggle('ready',st.ready)
    text('workCount',(d.n+1)+' / 3')
    text('workTitle',st.title);text('workInfo',st.info)
    text('workHint',st.hint);text('workAct','E　 '+st.action)
    shiftMarker(d.focus,$('workAim'))
    const arrow=shiftMarker(d.look,tag)
    text('workTag',arrow+st.tag)
    tag.hidden=st.ready
    d.redraw=dirty=false
}

// Stable keys, independent of the order in which the requests appear.
const sideJobs=[
 ['friend','Встреча в городе',1550,'Мой друг впервые в городе. Забери его у первой метки и довези до второй. За поездку без столкновений добавлю 350 ₽.','Посадить пассажира|Высадить пассажира'],
 ['tour','Обзорный маршрут',2450,'Проверишь маршрут экскурсии? Проедь через три метки по порядку. За 110 секунд дам сверху 650 ₽.','Проехать|Проехать|Проехать'],
 ['help','Техпомощь',2100,'У знакомого встал автомобиль. Доберись до него и проверь шесть контактов по порядку.','Помочь водителю'],
 ['print','Рассыпанные литеры',2200,'Из типографии пропали буквы. Забери коробку и собери из литер название нашего города.','Взять литеры|Собрать вывеску','word','ГОРОД'],
 ['lens','Кадр на обложку',2400,'Для обложки альбома нужен снимок улицы. Выставь резкость и поймай момент в зелёной зоне.','Настроить объектив','timing','Затвор'],
 ['vase','Тонкий фарфор',2600,'Везём фарфор на выставку. Собери груз из двух мастерских и сдай куратору. За целую посуду доплачу 800 ₽.','Забрать вазы|Забрать блюдца|Сдать коллекцию','care'],
 ['chimes','Часы на площади',2150,'Часы показывают неправильное время. Найди циферблат и верни стрелки на отметку из журнала.','Установить время','dial','мин','60','5'],
 ['orchard','Дары сада',2550,'Ящики с яблоками нужно развезти на ярмарку. Загрузи партию, а потом набери заказанный вес без перевеса.','Взять яблоки|Взвесить ящики','weight','кг'],
 ['puppy','Чужой ошейник',2100,'Помоги вернуть пса хозяину. Забери бирку в клинике и найди ту же надпись среди объявлений.','Посмотреть бирку|Найти объявление','memory','ЛУЧ|ЛУНА|ЛЕС|ЛЕТО|ЛАЙМ'],
 ['neon','Погасшая афиша',2350,'На афише погасли лампочки. Включи их все. Каждая кнопка меняет также соседние лампы.','Включить вывеску','lights','АФИША'],
 ['parcel','Вчерашняя почта',2850,'Три отделения перепутали почтовые мешки. Собери их и расставь по возрастанию индексов.','Забрать первый мешок|Забрать второй мешок|Разобрать почту','sort','Индекс','10000'],
 ['lantern','Фонарики у реки',2550,'Для праздника нужны бумажные фонарики. Доставь каркасы и поймай порыв ветра, чтобы поднять связку.','Взять каркасы|Запустить фонарики','timing','Ветер'],
 ['troupe','До третьего звонка',2950,'Труппа опаздывает на спектакль. Подбери двух артистов и доставь к сцене. За 95 секунд добавлю 850 ₽.','Забрать актёра|Забрать актрису|Высадить у сцены','rush','95'],
 ['flowers','Редкие орхидеи',2700,'Орхидеям нужен особый микроклимат. Забери их в теплице и настрой влажность перед передачей.','Взять цветы|Настроить увлажнитель','dial','%','100','5'],
 ['mural','Цвета квартала',2050,'После дождя краска со стены сошла. Запомни эскиз и восстанови цветные полосы в нужном порядке.','Восстановить рисунок','memory','Алый|Синий|Лайм|Снег|Охра'],
 ['shelter','Тепло для приюта',2950,'Отвези пледы и корм в приют. Там раздели корм по весу для маленьких питомцев.','Взять пледы|Взять корм|Разложить корм','weight','г'],
 ['guide','Путь марафона',3400,'Разметь длинную трассу для бегунов. Пересеки пять контрольных точек. За 155 секунд доплачу 900 ₽.','Старт|Пункт воды|Поворот|Площадь|Финиш','gates','155'],
 ['signal','Эфир со двора',2300,'С небольшого двора идёт прямая трансляция. Найди нужную частоту для переносного приёмника.','Поймать сигнал','dial','МГц','120','2'],
 ['library','Читальный зал',2650,'В библиотеку привезли несколько томов старой энциклопедии. Забери их и расставь по номерам томов.','Получить книги|Заполнить полку','sort','Том','17'],
 ['cakes','Вишенка на торте',2500,'Нужен водитель для свадебного торта. Доставь оба яруса. За дорогу без столкновений добавлю 800 ₽.','Забрать торт|Передать торт','care'],
 ['nursery','Табличка для оранжереи',2600,'Забери рассаду и восстанови табличку с названием цветка. Садовник оставил тебе буквы.','Взять рассаду|Собрать название','word','ФИАЛКА'],
 ['clock','Дорога к поезду',2750,'Забери чемодан и довези пассажира до перрона. Если успеешь за 85 секунд, получишь ещё 850 ₽.','Загрузить багаж|Забрать пассажира|Высадить пассажира','rush','85'],
 ['wheel','Колесо обозрения',2600,'На колесе не горят огни кабин. Включи все секции, учитывая, что переключатели связаны с соседними.','Запустить подсветку','lights','КАБИНЫ'],
 ['kites','Выше крыш',2700,'Нужно доставить воздушного змея на фестиваль. Отпусти катушку, когда натяжение будет в зелёной зоне.','Взять змея|Выпустить леску','timing','Натяжение'],
 ['theatre','Реквизит со склада',2450,'На складе перепутали маски для спектакля. Запомни условные знаки и повтори их при выдаче.','Проверить реквизит','memory','◆|✦|●|▲|■'],
 ['route','Контрольный заезд',3250,'Проверим объезд перед ремонтом. Проедь через четыре метки за 120 секунд для премии в 900 ₽.','Въезд|Первый пост|Второй пост|Выезд','gates','120'],
 ['bridge','Свет на мосту',3100,'Привези проектор и прояви весь световой узор на мосту. Каждый включатель влияет на соседние секции.','Получить проектор|Зажечь огни','lights','ПРОЛЁТЫ'],
 ['sculpture','Гипсовый бюст',2650,'У скульптора кончился гипс. Забери мешки и отмерь материал для одной отливки точно по весу.','Забрать гипс|Отмерить смесь','weight','г'],
 ['film','Старые негативы',3050,'Собери у двух семей плёнки для выставки. Расставь найденные кадры от раннего к позднему.','Взять плёнку|Взять негативы|Собрать хронику','sort','Год','1985'],
 ['postcard','Письмо из детства',3200,'Найди обе половинки старой открытки. Из сохранившихся букв составь последнее слово письма.','Найти первый фрагмент|Найти второй фрагмент|Восстановить слово','word','МАЯК']
].map(([key,title,fee,desc,steps,kind,arg,maxValue,step])=>({key,title,fee,desc,actions:steps.split('|'),kind,arg,maxValue:+maxValue,step:+step}))
account.requests??={done:[],recent:[],pending:null}
const requests=account.requests
requests.done=[...new Set(requests.done.filter(k=>sideJobs.some(j=>j.key===k)))]
function progressStats(){
    // Five equal chapters, including the seven steps in the finale. Replay cannot erase a clear.
    const n=max(novel.phase,novel.best||0),story=max(20*novel.paid,n<=20?4*n:80+(n-20)*20/7)
    const side=100*requests.done.length/sideJobs.length
    const pct=x=>round(x*10)/10
    return {story:pct(story),side:pct(side),total:pct((story+side)/2),chapters:max(novel.paid,min(4,floor(n/5)))}
}
const percentGame=v=>String(v).replace('.',',')+'%'
function completionBars(){
    const a=progressStats()
    const bar=(label,value,number,color)=>'<div class="reqMeter" style="--mc:'+color+'"><div><b>'+label+'</b><span>'+number+'</span><strong>'+percentGame(value)+'</strong></div><i><em style="width:'+value+'%"></em></i></div>'
    return '<div class="reqMeters">'+bar('Вся игра',a.total,'','#ffbf48')+bar('Сюжет',a.story,a.chapters+' / 5 глав','#83ccff')+bar('Просьбы',a.side,requests.done.length+' / '+sideJobs.length,'#73e8bb')+'</div>'
}
function progressBook(){
    const rows=sideJobs.map((a,i)=>{
        const done=requests.done.includes(a.key)
        return '<div class="reqItem '+(done?'reqDone':'')+'"><i>'+(done?'✓':fmt(i+1))+'</i><span>'+a.title+'</span></div>'
    }).join('')
    openMenu('reqBook','<div class="reqHead"><small>Дневник игрока</small>'+btn('resume',icon('close'))+'</div><h2>Прохождение</h2>'+completionBars()+
      '<p>Пять глав дают половину общего прогресса. Вторая половина — 30 разных просьб прохожих. Повторы не добавляют проценты.</p><div class="pair">'+(!task||task.plot?btn('story','Сюжет'):'')+btn('side',task?'Моё задание':'Просьбы','yellow')+'</div><div class="reqList">'+rows+'</div>')
}
const streetOffers=[]
const streetNames=[
 ['Кирилл','Ренат','Лев','Сева','Денис','Антон','Влад','Тимур','Марк','Игорь','Ваня','Дима','Ян','Гриша','Стас'],
 ['Саша','Женя','Валя','Вера','Вика','Ира','Алёна','Лера','Рита','Анна','Мира','Катя','Оля','Юля','Таня']
]
const reqShuffle=xs=>{
    for(let i=xs.length-1;i>0;i--){const j=floor(Math.random()*(i+1));[xs[i],xs[j]]=[xs[j],xs[i]]}
    return xs
}
function fillStreetOffers(){
    const walkers=boulevard.userData.pedestrians.walkers
    const completed=requests.done.length===sideJobs.length
    const pool=reqShuffle(sideJobs.map((a,i)=>i).filter(i=>(completed||!requests.done.includes(sideJobs[i].key))&&
        !streetOffers.some(o=>o.job===i)&&requests.pending?.request!==i))
    if(completed)pool.sort((a,b)=>+requests.recent.includes(b)-requests.recent.includes(a))
    const player=mode==='home'?spot('home'):walker
    const options=[]
    if(!pool.length||streetOffers.length>=8)return
    for(const v of walkers){
        if(v.offer||v.fall||v.rejoin||v.id===requests.lastWalker)continue
        const k=1+floor(Math.random()*(v.street.length-2)),pt=v.street[k]
        if(blockedCity(pt.x,pt.z,.7)||boulevard.userData.impacts.onFoot(pt.x,pt.z,.66)||
           spots.some(a=>dist(a,pt)<12)||roadBarrier(pt.x,pt.z,.35))continue
        const lane=metro.project(pt)
        if(lane.d<lane.seg.rd.width+.44||lane.d>lane.seg.rd.width+6)continue
        const distance=dist(player,pt)
        if(streetOffers.length&&mode==='street'&&(distance<64||dist(v,player)<65))continue
        options.push({v,k,pt,distance})
    }
    options.sort((a,b)=>a.distance-b.distance)
    const near=options.splice(0,5)
    for(const {v,k,pt} of [...reqShuffle(near).slice(0,1),...reqShuffle(options),...near]){
        if(!pool.length||streetOffers.length>=8)break
        if(v.offer||streetOffers.some(o=>dist(o,pt)<65))continue
        const job=pool.pop(),a=sideJobs[job]
        const names=streetNames[+[2,3,4,6,8].includes(v.type)]
        const person=reqShuffle(names.slice()).find(name=>streetOffers.every(o=>o.person!==name))
        const b=v.street[k+1],safe=dist(pt,b)<4.4&&[.25,.5,.75,1].every(t=>{
            const x=mix(pt.x,b.x,t),z=mix(pt.z,b.z,t)
            return !blockedCity(x,z,.49)&&!boulevard.userData.impacts.onFoot(x,z,.4)
        })
        const pin=document.createElement('button')
        pin.className='reqPin';pin.hidden=true
        pin.innerHTML='<i>!</i><span></span>'
        pin.setAttribute('aria-label',person+' · '+a.title)
        const o={id:'ask'+v.id,v,k,job,pin,x:pt.x,z:pt.z,person,place:a.title,name:person,act:'Поговорить · '+person,color:'#73efbb',
            icon:'flag',info:a.desc,pay:'Просьба · '+rub(fee(job)),stride:safe?1:0,walk:0}
        pin.onclick=()=>{if(!overlay&&!task)requestMeet(o)}
        $('requestPins').append(pin)
        v.offer=o;v.x=o.x;v.z=o.z
        streetOffers.push(o)
    }
}
function releaseOffer(o){
    const v=o.v,last=v.street.length-1
    // Rejoin the same footpath where the conversation ended.
    const arc=((o.k+o.stride*(.5-.5*cos(o.walk))-v.id*.64*last)%(last*2)+2*last)%(last*2)
    v.travel=arc/.31
    v.offer=null;requests.lastWalker=v.id
    o.pin.remove();streetOffers.splice(streetOffers.indexOf(o),1)
    if(destination===o)destination=null
}
function contactNear(o){
    return mode==='street'&&!driving&&!task&&!requests.pending&&!o.v.fall&&!o.v.rejoin&&streetOffers.includes(o)&&dist(walker,o)<3.75
}
function nearbyContact(){
    if(task||driving||requests.pending)return null
    return streetOffers.find(contactNear)
}
function requestPins(){
    const display=mode==='street'&&!task&&!requests.pending
    show('requestPins',display)
    if(!display)return
    for(const o of streetOffers){
        const marked=o===destination,n=o.pin
        const d=dist(o,walker)
        if(o.v.fall||o.v.rejoin||d>60&&!marked){n.hidden=true;continue}
        target.set(o.x,2.44,o.z).project(eye)
        const off=target.z>1||abs(target.x)>.92||abs(target.y)>.84
        if(off&&!marked&&d>3.75){n.hidden=true;continue}
        const x=off?(cos(walker.yaw)*(o.x-walker.x)+sin(walker.yaw)*(o.z-walker.z)<0?85:innerWidth-85):clip((1+target.x)*innerWidth/2,80,innerWidth-80)
        const y=off?innerHeight*.47:clip((1-target.y)*innerHeight/2,innerHeight*.27,innerHeight*.67)
        n.hidden=false
        n.style.transform='translate3d('+round(x)+'px,'+round(y)+'px,0) translate(-50%,-100%)'
        const caption=(off?(x<innerWidth*.5?'← ':'→ '):'')+(d<13||marked?o.person+' · ':'')+round(d)+' м'
        if(n.lastChild.textContent!==caption)n.lastChild.textContent=caption
    }
}
function requestsOnMap(ctx,big){
    if(task||requests.pending)return
    for(const o of streetOffers){
        if(o.v.fall||o.v.rejoin)continue
        const r=big?14:7
        ctx.fillStyle='#78efc2';ctx.strokeStyle='#073441';ctx.lineWidth=big?3:1.55
        ctx.beginPath();ctx.arc(o.x,o.z,r,0,tau);ctx.fill();ctx.stroke()
        ctx.fillStyle='#062d3e';ctx.font='900 '+(big?22:12)+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.fillText('!',o.x,o.z+.7)
    }
}
function sideMenu(){
    if(task?.plot)return pageMenu()
    if(task?.service)return callBoard(task.service)
    if(task?.id===4)return busMenu()
    if(task?.id===3)return dispatchMenu()
    const active=task||requests.pending
    if(active){
        const a=sideJobs[active.request]
        openMenu('side','<small>Просьба · '+active.contact+'　/　'+(active.stage+1)+' из '+active.steps.length+'</small><h2>'+a.title+'</h2><p>'+a.desc+'</p>'+
        row('Адрес',active.steps[active.stage][2])+row('Награда',rub(active.pay),'earned')+
        btn(task?'resume':'reqContinue',task?'Продолжить':'Продолжить на машине','yellow')+btn('reqCancel','Отменить без оплаты')+btn('resume','Закрыть'))
        return
    }
    preload()
    if(!streetOffers.length)fillStreetOffers()
    const p=mode==='home'?spot('home'):walker
    const list=streetOffers.slice().sort((a,b)=>dist(p,a)-dist(p,b)).map(o=>{
        const a=sideJobs[o.job]
        return btn('reqPath'+o.v.id,'<i>!</i><span>'+o.person+' · '+round(dist(p,o))+' м<b>'+a.title+'</b></span><strong>'+rub(fee(o.job))+'　›</strong>','reqRoute')
    }).join('')
    openMenu('side','<div class="reqHead"><small>Просьбы прохожих</small>'+btn('resume',icon('close'))+'</div>'+
        '<h2>Кому помочь?</h2><p>Выбери маршрут. Подойди пешком к человеку со знаком «!» и нажми E, чтобы поговорить.</p>'+
        '<div class="reqRows">'+list+'</div>'+btn('reqBook','Прогресс　·　'+requests.done.length+' из 30','reqProgress'))
}
function requestPath(o){
    if(!o||task||requests.pending||!streetOffers.includes(o))return
    if(o.v.fall||o.v.rejoin){notify('Человек ещё не готов к разговору');return}
    if(mode==='home')enterStreet('home')
    destination=o
    if(!driving)walker.yaw=atan2(o.x-walker.x,walker.z-o.z)
    closeMenu();mapDue=-1;tone(445)
    notify('Метка «!» · '+o.person+(driving?' · Выйди из машины для разговора':' · Подойди и нажми E'))
    until=performance.now()+1650
}
function requestMeet(o){
    if(!contactNear(o))return requestPath(o)
    show('toast',false)
    const a=sideJobs[o.job]
    openMenu('reqTalk','<div class="reqHead"><small>Разговор　/　'+o.person+'</small>'+btn('resume',icon('close'))+'</div><h2>'+a.title+'</h2>'+
        '<blockquote>«'+a.desc+'»</blockquote>'+row('Этапы',a.actions.length)+row('Оплата',rub(fee(o.job)),'earned')+
        '<p>Поедешь на своей машине. '+(requests.done.includes(a.key)?'Повторная просьба не меняет процент прохождения.':'За выполнение получишь опыт и прогресс.')+'</p>'+
        '<div class="pair">'+btn('resume','Не сейчас')+btn('reqTake'+o.v.id,'Помочь','yellow')+'</div>')
}
function startTask(o){
    if(overlay!=='reqTalk'||!o||!contactNear(o))return
    const i=o.job,a=sideJobs[i]
    releaseOffer(o)
    seat(true);destination=null
    const steps=sideRoute(i,a.actions)
    const limit=i===1?110:a.kind==='gates'||a.kind==='rush'?+a.arg:0
    task=requests.pending={id:i<3?i:8,request:i,contact:o.person,pay:fee(i),stage:0,damage:0,seconds:0,steps,limit,gates:i===1||a.kind==='gates'}
    markTask();save();closeMenu();notify(a.title+' · '+driveTarget().name)
}
function requestBonus(t){
    const a=sideJobs[t.request]
    return t.request===0&&!t.damage?350:t.request===1&&t.seconds<=110?650:
        a.kind==='care'&&!t.damage?800:a.kind==='rush'&&t.seconds<=t.limit?850:a.kind==='gates'&&t.seconds<=t.limit?900:0
}
function requestCancel(){
    if(!requests.pending||task&&task!==requests.pending)return
    if(task){task=null;markTask()}
    requests.pending=null;destination=null;requestPuzzle=null
    if(boulevard)fillStreetOffers()
    save();closeMenu();notify('Просьба отменена без оплаты')
}
function taskStep(){
    const t=task
    if(!t||t!==requests.pending||!driving||auto.detour||dist(walker,driveTarget())>8.3)return
    const a=sideJobs[t.request]
    if(t.stage<t.steps.length-1){
        t.stage++;markTask();save()
        notify(a.actions[t.stage]+' · '+driveTarget().name);tone(663);return
    }
    const extra=requestBonus(t),total=t.pay+extra,fresh=!requests.done.includes(a.key)
    if(fresh)requests.done.push(a.key)
    requests.recent=[t.request,...requests.recent.filter(x=>x!==t.request)].slice(0,8)
    const gained=earnXP('side')
    account.cash+=total;account.weekend.trips++;account.weekend.income+=total
    task=requests.pending=requestPuzzle=null
    markTask();fillStreetOffers();save();tone(790)
    openMenu('reward','<small>'+t.contact+'　·　'+(fresh?'Просьба выполнена':'Повтор')+(gained?' · +'+gained+' опыта':'')+'</small><h2>'+a.title+'</h2>'+
        row('За работу',rub(t.pay))+(extra?row('Премия',rub(extra),'earned'):'')+row('Итого',rub(total),'earned')+completionBars()+
        btn('resume','Продолжить поездку','yellow')+btn('side','Найти прохожего'))
}
function requestCommand(code){
    if(code==='reqBook')progressBook()
    else if(code==='reqContinue'&&overlay==='side'&&!task&&requests.pending){
        if(!driving)seat(true)
        task=requests.pending;destination=null;markTask();closeMenu()
    }else if(code==='reqCancel'&&overlay==='side'||code==='cancelTask'&&task?.request!=null)requestCancel()
    else if(/^reqPath\d+$/.test(code)&&['side','map'].includes(overlay))requestPath(streetOffers.find(o=>o.v.id===+code.slice(7)))
    else if(/^reqTake\d+$/.test(code)&&overlay==='reqTalk')startTask(streetOffers.find(o=>o.v.id===+code.slice(7)))
    else if(code.startsWith('reqP')&&overlay==='reqPuzzle')puzzleInput(code.slice(4))
    else return false
    return true
}
let requestPuzzle=null
function puzzleStart(){
    if(!task||task!==requests.pending||task.stage<task.steps.length-1)return taskStep()
    const a=sideJobs[task.request],kind=a.kind
    if(!['word','timing','dial','weight','memory','lights','sort'].includes(kind))return taskStep()
    const p=requestPuzzle={kind,a,chosen:[],error:'',ready:false}
    const random=n=>floor(Math.random()*n)
    if(kind==='timing'){p.center=.32+Math.random()*.42}
    if(kind==='word'||kind==='memory'||kind==='sort'){
        const seq=kind==='word'?[...a.arg]:kind==='memory'?reqShuffle(a.arg.split('|')).slice(0,4):Array.from({length:5},(_,i)=>a.maxValue+i*3+random(3))
        p.answer=seq;p.options=reqShuffle(seq.slice());p.reveal=kind==='memory'
        if(seq.join()===p.options.join())p.options.push(p.options.shift())
    }
    if(kind==='weight'){
        const units=a.arg==='г'?50:1
        p.options=reqShuffle([2,3,4,6,7,9].map(v=>v*units))
        p.total=reqShuffle(p.options.slice()).slice(0,3).reduce((a,b)=>a+b,0)
    }
    if(kind==='lights'){
        p.lamps=Array.from(a.arg,()=>true)
        const buttons=reqShuffle(p.lamps.map((_,i)=>i)).slice(0,3)
        for(const i of buttons)flipLamps(p,i)
        if(p.lamps.every(Boolean))flipLamps(p,1)
    }
    if(kind==='dial'){
        p.total=(1+random(a.maxValue/a.step-1))*a.step
        p.dial=p.total>a.maxValue*.5?0:a.maxValue
    }
    puzzleDraw()
}
function flipLamps(p,i){
    for(let n=i-1;n<=i+1;n++)if(n>=0&&n<p.lamps.length)p.lamps[n]=!p.lamps[n]
}
function puzzleDraw(){
    const p=requestPuzzle,a=p.a,k=p.kind
    const tiles=()=>'<div class="reqTiles">'+p.options.map((v,i)=>btn('reqP'+i,v+(k==='weight'?' '+a.arg:''),p.chosen.includes(i)?'reqChosen':'')).join('')+'</div>'
    let block=''
    if(k==='word'||k==='sort'||k==='memory'){
        const prompt=k==='word'?'Собери слово «'+a.arg+'»':k==='sort'?a.arg+' · от меньшего к большему':p.reveal?'Запомни порядок':'Повтори по памяти'
        const seq=p.reveal?p.answer:p.answer.map((_,i)=>p.chosen[i]!=null?p.options[p.chosen[i]]:'_')
        block='<h3>'+prompt+'</h3><div class="reqDigits">'+seq.join('　')+'</div>'+(p.reveal?btn('reqPhide','Запомнил','yellow'):tiles())
    }else if(k==='timing'){
        block='<p>Нажми «Поймать», когда белая стрелка окажется в зелёной зоне.</p><div class="reqGauge"><i style="left:'+(100*p.center-12)+'%"></i><b id="reqNeedle"></b></div>'+btn('reqPnow','Поймать','yellow')
    }else if(k==='weight'){
        const sum=p.chosen.reduce((s,i)=>s+p.options[i],0)
        block='<p>Выбери три груза общим весом '+p.total+' '+a.arg+'.</p>'+row('На весах',sum+' '+a.arg)+tiles()
    }else if(k==='lights'){
        block='<p>Зажги все буквы. Нажатие переключает выбранную лампу и соседние.</p><div class="reqLights">'+p.lamps.map((on,i)=>btn('reqP'+i,a.arg[i],on?'lit':'')).join('')+'</div>'
    }else if(k==='dial'){
        block=row('Цель',p.total+' '+a.arg)+'<div class="reqDigits">'+p.dial+' '+a.arg+'</div><div class="pair">'+btn('reqPminus','− '+a.step)+btn('reqPplus','+ '+a.step)+'</div>'
    }
    openMenu('reqPuzzle','<small>'+task.contact+' · '+driveTarget().name+'</small><h2>'+a.title+'</h2>'+block+(p.error?'<p class="bad">'+p.error+'</p>':'')+btn('resume','К машине'))
    if(k==='timing'){
        p.animation=$('reqNeedle').animate([{left:'0%'},{left:'100%'}],{duration:1480,iterations:Infinity,direction:'alternate'})
    }
}
function puzzleInput(code){
    const p=requestPuzzle
    if(!p||!task||task!==requests.pending||overlay!=='reqPuzzle')return
    p.error=''
    const a=p.a,k=p.kind,i=Number(code)
    let solved=false
    if(k==='timing'){
        if(code!=='now')return
        const n=$('reqNeedle'),pos=n.getBoundingClientRect(),r=n.parentElement.getBoundingClientRect()
        solved=abs((pos.left+pos.width*.5-r.left)/r.width-p.center)<=.12
        if(!solved){tone(143);return}
    }else if(k==='dial'){
        p.dial=clip(p.dial+(code==='plus'?1:-1)*a.step,0,a.maxValue);solved=p.dial===p.total
    }else if(k==='lights'){
        if(!Number.isInteger(i)||i<0||i>=p.lamps.length)return
        flipLamps(p,i);solved=p.lamps.every(Boolean)
    }else if(p.reveal&&code==='hide')p.reveal=false
    else if(!p.reveal&&p.options[i]!=null&&!p.chosen.includes(i)){
        if(k==='weight'){
            p.chosen.push(i)
            if(p.chosen.length===3){
                solved=p.chosen.reduce((s,j)=>s+p.options[j],0)===p.total
                if(!solved){p.chosen=[];p.error='Вес не совпал. Попробуй другую тройку.'}
            }
        }else if(p.options[i]===p.answer[p.chosen.length]){
            p.chosen.push(i);solved=p.chosen.length===p.answer.length
        }else{
            p.chosen=[];p.reveal=k==='memory';p.error='Порядок не совпал. Попробуй ещё раз.'
        }
    }else return
    if(solved)return taskStep()
    tone(p.error?138:508,.08);puzzleDraw()
}

// Decorative objects share the same room bake as the walls. Only lighting changes at runtime.
const decorTones=[0x287878,0x34659a,0x588465,0xaa5435,0x29675c,0x285578,0x754764]
const decorWoods=[0x8c4c33,0x4a5062,0xa16038,0x733e29,0x935934,0x594036,0x493935]
const warmGold=0xd6ac66
function upholstery(g,c,x,y,z,w,h,d,r=0,rx=0){
    // Rounded panels with a pinched seam and a slight fold at each end.
    if(!shapes.upholstery){
        const geo=new T.SphereGeometry(1,32,18)
        const pos=geo.attributes.position
        const roundEdge=(n,p)=>sign(n)*Math.pow(abs(n),p)
        for(let i=0;i<pos.count;i++){
            const a=roundEdge(pos.getX(i),.39),b=roundEdge(pos.getY(i),.69),q=roundEdge(pos.getZ(i),.41)
            const pin=1-.048*exp(-abs(b)*10)
            const crease=.042*sin(a*22+q*7)*Math.pow(abs(q),6)+.036*sin(q*24)*Math.pow(abs(a),7)
            pos.setXYZ(i,a*pin*.5,(b*(1+crease)-.085*a*a*q)*.5,q*pin*.5)
        }
        geo.computeVertexNormals();shapes.upholstery=geo
    }
    return shape(g,shapes.upholstery,c,x,y,z,w,h,d,r,rx)
}
function readingLamp(g,x,y,z,h=.69,c=0xffdba0){
    const a=group(g,x,y,z)
    a.scale.setScalar(h)
    tube(a,iron,0,.037,0,.224,.069,.236,24)
    tube(a,warmGold,0,.344,0,.031,.629,.039,12)
    ball(a,warmGold,0,.604,0,.093)
    tube(a,c,0,.821,0,.236,.361,.316,32)
    tube(a,shine(0xffde9c),0,.638,0,.315,.026,.316,32)
    for(let i=0;i<24;i++){
        const t=i*pi/12
        rod(a,0xc8995d,[.235*cos(t),1,.235*sin(t)],[.314*cos(t),.653,.314*sin(t)],.007)
    }
}
function spreadBook(g,x,y,z,r){
    const a=group(g,x,y,z,r)
    for(let k of [-1,1]){
        const v=group(a);v.rotation.z=k*.095
        box(v,0x385150,k*.142,.014,0,.283,.025,.365)
        box(v,0xffefd2,k*.141,.041,0,.265,.034,.351)
        for(let j=0;j<12;j++)box(v,0x755b49,k*.143,.06,j*.024-.14,j%4?.198:.134,.002,.004)
    }
    box(a,0xb63b20,0,.065,.109,.016,.006,.246)
}
function hangingPrint(g,x,y,w,h,style,lit=false){
    const a=group(g,x,y,.113)
    box(a,0x34251f,0,0,0,w+.124,h+.124,.122)
    box(a,warmGold,0,0,.063,w+.04,h+.04,.016)
    const paper=canvasMat(640,Math.round(640*h/w),(c,W,H)=>{
        const palette=[
            ['#c5d8d1','#faad70','#bd7249','#34646b','#102f3e'],
            ['#23385c','#ff775c','#996085','#484878','#151b43'],
            ['#d4dfca','#ffe0a2','#81a686','#32695d','#173c42'],
            ['#e5bf86','#f9d49a','#b7683e','#723c35','#382839']
        ][style%4]
        const sky=c.createLinearGradient(0,0,0,H*.77)
        sky.addColorStop(0,palette[0]);sky.addColorStop(1,palette[1]);c.fillStyle=sky;c.fillRect(0,0,W,H)
        c.fillStyle='#ffefbc';c.beginPath();c.arc(W*.648,.356*H,.184*H,0,tau);c.fill()
        for(let l=0;l<3;l++){
            c.fillStyle=palette[l+2];c.beginPath();c.moveTo(0,H)
            for(let j=0;j<=165;j++){
                const v=j/165
                c.lineTo(W*v,H*(.448+l*.132+.102*sin(v*7+l*3+style)+.061*sin(v*15.3+l*2)+.012*sin(v*139)))
            }
            c.lineTo(W,H);c.fill()
        }
        c.fillStyle=palette[4]
        for(let j=0;j<24;j++){
            const q=j*31-50,x=q+7*sin(j),y=H*(.74+.13*sin(j*.313+1)),r=H*(.105+.052*cos(j*2.7))
            c.fillRect(x-1,y,2,H-y)
            for(let k=0;k<6;k++){
                const t=y-r*.94+k*r*.24,a=(k+2)*.032*r
                c.beginPath();c.moveTo(x,t);c.lineTo(x+a,t+.54*r);c.lineTo(x-a,t+.54*r);c.fill()
            }
        }
        c.fillStyle=palette[0];c.fillRect(0,H*.868,W,H*.133)
        for(let j=0;j<69;j++){
            c.fillStyle=j%3?palette[3]:'#fff9b2'
            c.fillRect(W*.62+sin(j*3.1)*W*.112,H*(.87+.124*j/69),8+20*sin(j),1.6)
        }
        c.lineWidth=3;c.strokeStyle=palette[4]
        for(let i=0;i<5;i++){
            const x=134+i*27,y=H*(.213+sin(i)*.047)
            c.beginPath();c.moveTo(x-9,y);c.lineTo(x,y+5);c.lineTo(x+10,y-2);c.stroke()
        }
    },lit)
    face(a,paper,0,0,.079,w,h)
    return a
}
function wovenMat(g,x,z,w,d,id){
    const fill=['#984f3c','#364569','#a05049','#933f2b','#306358','#1f4962','#55324c'][id]
    const weave=canvasMat(512,512,(c,W,H)=>{
        c.fillStyle=fill;c.fillRect(0,0,W,H)
        c.strokeStyle='#e6c19a'
        for(let n of [6,12,35,41]){
            c.lineWidth=n===35?5:2;c.strokeRect(n,n,W-2*n,H-2*n)
        }
        for(let j=-5;j<=5;j++)for(let k=-5;k<=5;k++){
            const x=256+j*39,y=256+k*39
            c.globalAlpha=(j+k)%2?.14:.57
            c.beginPath();c.moveTo(x,y-15);c.lineTo(x+13,y);c.lineTo(x,y+15);c.lineTo(x-13,y);c.closePath();c.stroke()
        }
        c.globalAlpha=.16;c.fillStyle='#fff4c4'
        for(let i=0;i<512;i+=3){c.fillRect(0,i,512,1);c.fillRect(i,0,1,512)}
        c.globalAlpha=.8
        for(let i=25;i<491;i+=21)for(let k of [24,488]){
            c.fillRect(i-3,k-3,6,6);c.fillRect(k-3,i-3,6,6)
        }
    },false)
    face(g,weave,x,.036,z,w,d,0,-pi/2)
}
function kitchenFinish(root,x,z,a,id){
    const g=group(root,x,0,z,a),accent=decorTones[id]
    // Glazed backsplash, extractor, tiled toe kick, working surface and utensils.
    box(g,0xe9dfca,.015,1.389,-.451,3.211,.734,.034)
    for(let i=0;i<12;i++)for(let j=0;j<4;j++){
        box(g,[0xf4ecd9,0xc0d3ca,0xd1dfd1,0xefe9d2][(i*7+j*j+id)%4],-1.433+i*.263,1.128+j*.17,-.423,.254,.161,.022)
    }
    box(g,0x354248,-1.052,1.721,.024,1.014,.102,.724)
    box(g,shine(0xffde98),-1.052,1.665,.294,.737,.017,.041)
    for(let i=0;i<3;i++)ball(g,i===2?gold:brass,-.771+.058*i,1.717,.391,.015)
    box(g,0x242b31,-1.046,.532,.467,.898,.703,.039)
    box(g,0x415761,-1.046,.486,.495,.753,.396,.018)
    box(g,brass,-1.046,.719,.533,.694,.036,.048)
    for(let i=0;i<4;i++)tube(g,i?0x858985:gold,-1.297+.16*i,.823,.507,.035,.057,.035,16,pi/2)
    tube(g,accent,-.582,1.165,-.131,.089,.256,.078,16)
    for(let j=-1;j<2;j++){
        const p=[-.582+j*.077,1.459+.041*cos(j*5),-.11+j*.044]
        rod(g,oak,[-.582,1.16,-.131],p,.014);ball(g,0xd7a36d,...p,.043,.073,.028)
    }
    for(let j=0;j<3;j++){
        const q=group(g,.616+.16*j,1.034,-.258)
        tube(q,[accent,0xdfb472,ceramic][j],0,.102,0,.066,.204,.069,14)
        tube(q,walnut,0,.214,0,.067,.028,.067,14)
    }
    for(let k of [-1,1])box(g,decorWoods[id],.551+k*.514,2.656,-.109,1.028,.051,.591)
    for(let i=0;i<5;i++)tube(g,i%2?ceramic:accent,1.214,2.717+i*.053,-.147,.161,.048,.118,20)
    box(g,0x462e2b,.288,1.373,-.329,.289,.106,.085)
    for(let j=0;j<5;j++)box(g,0x7d7e76,.189+.051*j,1.407,-.328,.031,.217,.022)
    for(let j=0;j<3;j++){
        box(g,[accent,0xd5905b,0xf5c939][j],.212+.078*j,1.548,-.327,.037,.111,.035)
    }
    box(g,0x334047,-2.235,1.31,.473,.342,.17,.028)
    label(g,'04°   −18°',-2.235,1.31,.49,.28,.085,'#172a36','#98fff2')
    box(g,0xd6a169,.708,.577,.536,.334,.347,.032)
    for(let j=0;j<4;j++)box(g,linen,.708,.463+j*.021,.555,.33,.007,.006)
}
function suiteBed(g,id){
    const k=id%2?1:-1,c=decorTones[id]
    const a=group(g,k*3.41,0,2.998)
    solid(a,0,0,2.84,2.618)
    shadow(a,0,0,3.8,3.57)
    for(let x of [-1,1])for(let z of [-1,1])tube(a,brass,x*1.188,.121,z*1.063,.052,.218)
    box(a,decorWoods[id],0,.3,0,2.808,.314,2.618)
    box(a,0x302a2b,0,.793,1.395,2.99,1.467,.187)
    for(let i=-3;i<=3;i++)upholstery(a,c,i*.414,.972,1.3,.412,1.024,.175,0,-.04)
    upholstery(a,ceramic,0,.591,0,2.756,.334,2.551)
    upholstery(a,0xf4eadc,0,.756,-.387,2.853,.295,1.953)
    upholstery(a,c,0,.857,-.874,2.946,.223,.879)
    for(let j=0;j<5;j++)box(a,0xfac687,0,.964,-.877-j*.056,2.675,.008,.015)
    for(let m of [-1,1]){
        upholstery(a,0xf2e5ce,.659*m,.99,.824,1.167,.356,.644,.079*m,.55)
        upholstery(a,m===1?0xe3aa68:c,.586*m,1.041,.442,.608,.238,.579,.033*m,.864)
    }
    const b=group(a,-1.893*k,0,.87)
    solid(b,0,0,.68,.694)
    box(b,decorWoods[id],0,.319,0,.653,.573,.632)
    box(b,0xcca477,0,.374,-.318,.571,.312,.032)
    ball(b,brass,0,.386,-.364,.029)
    readingLamp(b,0,.617,0,.722)
    const picture=hangingPrint(a,0,2.276,1.84,.85,id)
    picture.position.z=1.894;picture.rotation.y=pi
    for(let j of [-1,1]){
        const b=group(a,1.274*j,0,1.857)
        for(let n=-2;n<=2;n++)box(b,decorWoods[id],.105*n,1.634,0,.064,3.15,.079)
    }
    for(let i=0;i<11;i++)box(g,id===6?iron:decorWoods[id],k*(2.87+.229*i),1.683,1.342,.091,3.313,.12,.19)
    solid(g,k*3.984,1.342,2.43,.2)
}
function detailResidence(s,g,w,id){
    const c=decorTones[id],wood=decorWoods[id]
    // Built-in perimeter lighting, a shadow gap and wood trim.
    for(let i=0;i<4;i++){
        const span=i%2?9.94:10.94
        box(w[i],wood,0,3.187,.11,span,.073,.214)
        box(w[i],shine(id===1?0x7dc7ff:0xffe6bc),0,3.227,.163,span,.036,.023)
    }
    const kitchens=[[1.67,4.433,pi],[-2.473,4.487,pi],[2.501,-4.421,0]]
    kitchenFinish(g,...(kitchens[id]||[id%2?2.52:-2.52,-4.433,0]),id)
    const carpet=[[-3,-.13,3.5,3.59],[-1.418,-2.727,4.631,3.322],[.424,-.857,3.426,4.395]]
    wovenMat(g,...(carpet[id]||[id%2?-2.36:2.36,-.63,4.72,4.45]),id)
    if(id===0){
        // Personal desk and a reading alcove. Leave the pass and the store slots clear.
        const h=group(g,4.166,0,1.674)
        for(let i=-2;i<=2;i++)upholstery(h,c,.397*i,1.164,1.455,.392,.947,.179)
        for(let k of [-1,1])upholstery(h,linen,k*.437,.989,.998,.854,.326,.577,.05*k,.37)
        upholstery(h,0xdb863c,-.016,1.057,.634,.618,.186,.549,-.112,.87)
        hangingPrint(w[3],1.317,1.946,1.558,1.048,0)
        box(g,0x293d44,1.647,.968,-2.718,.466,.172,.177)
        label(g,'06  00',1.646,.967,-2.625,.394,.122,'#0c1824','#f39a44')
        tube(g,0x2d6c6d,2.38,.998,-2.74,.092,.216,.082,16)
        for(let j=0;j<7;j++)rod(g,j%2?0xd55432:0xf9cb6d,[2.38,.916,-2.74],[2.38+.086*sin(j),1.196+.046*cos(j*2.35),-2.74+.08*cos(j)],.012)
        tube(g,wood,-2.738,.562,-.463,.142,.014,.142,24)
        spreadBook(g,-2.916,.557,.473,-.16)
        for(let i=0;i<7;i++)box(w[3],wood,.117*i-1.153,1.695,.103,.071,3.013,.129)
        plantModel(g,-4.782,0,4.157,1.93);solid(g,-4.782,4.157,.686,.68)
    }
    if(id===1){
        // Keep the entire desk surface free for the player's upgradable equipment.
        const neon=group(w[0],-1.49,2.662,.327)
        box(neon,0x172633,0,0,0,2.37,.464,.089)
        label(neon,'СТУДИЯ   /   01',0,0,.053,2.194,.367,'#162638','#84e7ef')
        for(let i=0;i<20;i++)for(let k of [-1,1]){
            const length=.074+.256*(1+sin(i*.663)*cos(i*.86))
            box(neon,shine(i%3?0x54f1f8:0xff86d8),k*(1.281+i*.079),0,.052,.044,length,.024)
        }
        // Studio side table with a portable recorder, pads and a coiled cable.
        table(g,2.942,.92,1.114,1.724,.53,iron)
        box(g,0x161b2c,2.932,.578,.817,.756,.092,.836)
        for(let i=0;i<4;i++)for(let j=0;j<4;j++)box(g,shine([0xd388ff,0xff755f,0x5bddf4][(i+j)%3]),2.737+i*.132,.645,.582+j*.132,.113,.035,.115)
        for(let j=0;j<5;j++)tube(g,iron,2.712+j*.103,.655,1.141,.037,.086)
        cups(g,2.876,.533,1.521,c)
        shape(g,shapes.coil??=new T.TorusGeometry(.144,.023,7,28),ink,2.954,.556,.262,1,1,1,0,pi/2)
        box(w[3],wood,-.213,1.76,.11,2.605,.102,.693)
        for(let j=-1;j<2;j++)box(w[3],shine([0xa370ff,0xff677d,0x6ddeed][j+1]),-.196+j*.578,2.295,.113,.419,.415,.053,0,0,pi*.25)
        plantModel(g,4.917,0,2.813,1.69);solid(g,4.917,2.813,.72,.72)
    }
    if(id===2){
        // Greenhouse rails, lattice and seed trays.
        for(let k of [-1,1])rod(g,wood,[-5.34,2.04,k*1.93],[-5.34,3.106,k*1.93],.044)
        for(let i=-5;i<6;i++)box(g,wood,-5.339,1.68,i*.352,.075,2.986,.04)
        for(let j=0;j<4;j++)box(g,wood,-5.288,1.636+j*.32,0,.063,.058,3.733)
        for(let j=-1;j<=1;j++){
            const a=group(g,-4.724,0,j*1.283)
            for(let k of [-1,1])rod(a,brass,[0,3.257,0],[k*.186,2.452,0],.011)
            tube(a,0xc58263,0,2.424,0,.235,.259,.175,18)
            for(let k=0;k<8;k++)for(let n=0;n<3;n++){
                const v=k*pi/4
                ball(a,k%3?0x437049:0x97b565,.24*cos(v),2.574-.149*n+.086*sin(k*9),.244*sin(v),.072,.152,.064,0).rotation.x=.39*cos(v)
            }
        }
        const q=group(g,-2.831,.951,-2.36)
        box(q,walnut,0,.054,0,.693,.091,.28)
        for(let n=-2;n<=2;n++){
            tube(q,0x94543c,n*.126,.138,0,.059,.095,.044)
            rod(q,0x416536,[n*.126,.167,0],[n*.126,.284,0],.008)
            for(let k of [-1,1])ball(q,0x7da648,n*.126+k*.03,.249,0,.041,.018,.022)
        }
        hangingPrint(w[1],-3.096,1.923,1.456,1.559,2)
    }
    if(id>=3){
        const k=id%2?1:-1
        suiteBed(g,id)
        const lounge=group(g,-2.554*k,0,-.883)
        spreadBook(lounge,-.37*k,.49,.158,.17*k)
        const tray=group(lounge,.589*k,.505,-.014)
        tube(tray,wood,0,.026,0,.241,.036,.238,24)
        for(let j=0;j<3;j++){
            const h=.126+j*.062,x=.119*sin(j*2.09),z=.119*cos(j*2.09)
            tube(tray,linen,x,.047+h/2,z,.05,h)
            ball(tray,shine(0xffbf57),x,.069+h,z,.022,.054,.022)
        }
        // A built-in display ledge and staggered brass pendant over the lounge.
        const lamp=group(g,-2.615*k,0,-.822)
        for(let j=0;j<3;j++){
            const x=.644*sin(j*2.094),z=.552*cos(j*2.094),y=2.285+.17*j
            tube(lamp,brass,x,(y+3.376)/2,z,.014,3.376-y)
            tube(lamp,wood,x,y+.091,z,.094,.171,.118)
            ball(lamp,shine(0xffe9b9),x,y-.134,z,.195,.213,.195,2)
            tube(lamp,brass,x,y-.02,z,.165,.03,.165,24)
        }
        const side=w[k>0?3:1]
        box(side,wood,.058,1.054,.185,1.767,.089,.323)
        hangingPrint(side,.074,1.991,1.382,1.295,id-2)
        for(let j=0;j<4;j++)box(side,j%2?0xffdc9a:c,-.351,1.133+j*.06,.155,.51,.054,.228,.027*j)
        pot(side,.51,1.1,.197,.438,ceramic,true)
        const foot=group(g,k*3.393,0,.674)
        solid(foot,0,0,2.06,.54);shadow(foot,0,0,2.55,1.05)
        for(let j of [-1,1])for(let t of [-1,1])tube(foot,brass,j*.91,.178,t*.183,.031,.339)
        upholstery(foot,0xb5744c,0,.393,0,2.042,.206,.554)
        for(let j=-2;j<=2;j++)ball(foot,0x93593d,j*.35,.493,0,.024,.007,.024)
        const nook=group(g,-3.281*k,0,4.141)
        if(id===3){
            // Fireplace with staggered brickwork, wood basket and ceramic mantle.
            for(let j=0;j<17;j++)for(let i=0;i<7;i++){
                const x=-1.263+i*.403+(j%2)*.118
                if(j<8&&abs(x)<1.17)continue
                box(nook,[0x9a5743,0x774738,0xaf6751,0x965036][(j*5+i*7)%4],x,.122+j*.182,-.573,.392,.171,.095)
            }
            box(nook,iron,0,.099,-.772,3.02,.16,.52)
            for(let j=-2;j<=2;j++)rod(nook,0x533625,[j*.297-.23,.245,-.829],[j*.297+.317,.318,-.684],.098,.089,12)
            for(let j=-4;j<=4;j++)box(nook,0x292022,j*.226,.411,-.962,.022,.39,.021)
            box(nook,iron,0,.496,-.977,2.124,.043,.039)
            for(let j=-1;j<=1;j++)tube(nook,j?ceramic:brass,-.991+j*.155,1.806,-.642,.065,.331+.08*j)
            const decor=group(nook,.23,0,-.759,pi)
            hangingPrint(decor,0,2.35,1.48,.834,3)
            hearth(s)
        }
        if(id===4){
            spreadBook(g,3.326,.872,2.68,.105)
            readingLamp(g,4.303,.881,3.173,.694)
            box(g,0x224e45,3.814,.893,3.2,.413,.041,.412,-.08)
            cups(g,2.71,.878,2.658,0x456750)
            for(let j=0;j<7;j++)box(g,j%2?warmGold:c,2.124,.957+.044*j,3.303,.518,.039,.316,.044*j)
            for(let j=0;j<4;j++)box(g,shine(0xffdb9a),3.238,.551+j*.492,4.456,3.574,.017,.023)
        }
        if(id===5){
            const hi=group(g,-3.314,0,4.662,pi)
            box(hi,0x263e50,0,1.754,0,3.916,2.654,.123)
            for(let j=-11;j<=11;j++)box(hi,wood,j*.158,1.723,.091,.081,2.597,.098)
            for(let j=-1;j<=1;j++){
                tube(hi,ink,j*.996,2.238,.234,.441,.08,.441,40,pi/2)
                for(let l=0;l<4;l++)shape(hi,shapes.albumGroove??=new T.TorusGeometry(1,.01,4,36),0x445470,j*.996,2.238,.284,.233+l*.055,.233+l*.055,.299)
                tube(hi,shine([0xffae59,0x7bebe5,0xf2835d][j+1]),j*.996,2.238,.294,.136,.043,.136,24,pi/2)
            }
            box(g,c,-3.367,1.242,4.227,1.343,.454,.102)
            for(let j=0;j<8;j++)box(g,shine(0x9de8e9),-3.77+j*.119,1.241,4.165,.074,.051+.191*abs(sin(j)),.036)
            for(let k of [-1,1])for(let l of [-1,1])tube(g,iron,-3.3+k*.522,.216,2.893+l*.195,.046,.404)
            upholstery(g,0x19384a,-3.3,.46,2.893,1.408,.171,.612)
            solid(g,-3.3,2.893,1.434,.612)
        }
        if(id===6){
            const panel=group(g,3.056,0,4.613,pi)
            hangingPrint(panel,0,1.689,4.234,2.307,1,true)
            for(let j of [-1,1])box(panel,shine(0x74c9ff),j*2.219,1.744,.166,.024,2.513,.037)
            box(panel,iron,0,.281,.281,2.023,.151,.239)
            for(let j=-1;j<=1;j++)tube(panel,0x212932,j*.67,.281,.405,.055,.027,.055,24,pi/2)
            const p=group(g,3.023,0,2.164)
            solid(p,0,0,2.851,.967);shadow(p,0,0,3.474,1.544)
            box(p,wood,0,.318,0,2.842,.414,.952)
            for(let j=-1;j<=1;j++){
                upholstery(p,c,j*.917,.576,0,.901,.263,.911)
                upholstery(p,0x56384f,j*.917,.956,-.419,.929,.265,1.193,0,1.37)
            }
            for(let k of [-1,1])box(g,0x37678f,3.056+k*1.792,.411,4.167,.481,.777,.197)
            for(let k of [-1,1])for(let r of [.22,.546])tube(g,ink,3.056+k*1.792,r,4.048,.139,.093,.149,24,pi/2)
        }
    }
    const light=new T.PointLight(id===1||id===6?0x8acfff:0xffcc89,4.38,5.47,1.63)
    light.position.set(id===0?3.133:id===1?-1.641:id===2?-3.425:id%2===1?3.3:-3.3,2.37,id===1||id===2?-2.966:2.801)
    s.add(light)
}
// The second and third views show the actual furnishings before a purchase.
const propertyViews=[
    [[-.42,1.61,1.83,-3.69,1.08,-.08],[.48,1.55,-.56,3.84,1.04,2.38]],
    [[-.14,1.64,-.718,-1.62,1.38,-4.18],[-.65,1.47,.1,4.35,1.08,.51]],
    [[-.07,1.74,.22,-3.412,1.41,-2.62],[.03,1.73,1.46,2.71,1.38,-3.977]],
    [[-1.144,1.47,1.02,-3.183,1.22,3.679]],
    [[.06,1.683,.602,3.28,1.238,3.847]],
    [[-1.04,1.731,.518,-3.37,1.277,3.964]],
    [[.05,1.67,.24,3.27,1.244,3.83]]
]
function propertyAngle(i,angle){
    if(!angle)return [.031,1.625,i?3.73:3.18,-.411,1.24,-1.65]
    const k=i%2?1:-1
    return propertyViews[i][angle-1]||[1.188*k,1.671,.763,3.526*k,1.127,3.638]
}
function presentRoom(s,i,angle,t){
    const [x,y,z,tx,ty,tz]=propertyAngle(i,angle)
    eye.position.set(x,y,z);eye.lookAt(tx+.09*sin(t*.4),ty,tz)
    const f=eye.fov
    eye.fov=angle?64:68;eye.updateProjectionMatrix()
    eye.projectionMatrix.elements[8]=-min(.48,$('modal').getBoundingClientRect().right/innerWidth)
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    useWorld(s);eye.fov=f;eye.updateProjectionMatrix()
}
// Two translucent layers between the logs and the back of the firebox.
function hearth(s){
    const time={value:0}
    const burning=new T.ShaderMaterial({
        uniforms:{t:time},transparent:true,depthWrite:false,side:T.DoubleSide,
        vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 v;uniform float t;
        float randomSeed(vec2 p){return fract(sin(dot(p,vec2(71.18,49.29)))*1903.99);}
        float field(vec2 p){
            vec2 i=floor(p),r=fract(p);r=r*r*(3.-2.*r);
            return mix(mix(randomSeed(i),randomSeed(i+vec2(1.,0.)),r.x),
                       mix(randomSeed(i+vec2(0.,1.)),randomSeed(i+1.),r.x),r.y);
        }
        void main(){
            float y=v.y,x=v.x;
            vec2 p=vec2(13.*x,3.*y-t*1.77);
            p.x+=1.46*y*sin(7.*y+t*3.1)+.52*sin(x*12.+t*3.+4.*y);
            float turbulence=.53*field(p)+.31*field(p*2.35)+.16*field(p*5.2);
            float heat=1.46*turbulence-y*.87-.15-.19*abs(2.*x-1.);
            float alpha=smoothstep(.02,.31,heat)*smoothstep(0.,.065,y)*(1.-smoothstep(.76,1.,y));
            alpha*=smoothstep(0.,.09,min(x,1.-x));
            vec3 c=mix(vec3(1.,.04,.002),vec3(1.,.53,.022),smoothstep(.1,.45,heat));
            c=mix(c,vec3(1.,.95,.53),smoothstep(.4,.68,heat));
            gl_FragColor=vec4(c,alpha);
            #include <colorspace_fragment>
        }`
    })
    for(let i=0;i<2;i++){
        const a=face(s,burning,-3.281,i?.567:.778,i?3.29:3.481,i?1.831:2.183,i?.729:1.248,i?pi:0)
        a.onBeforeRender=()=>{time.value=elapsed}
    }
    const fire=new T.PointLight(0xff7624,2.7,3.98,1.5)
    fire.position.set(-3.23,.664,2.948);s.add(fire);s.userData.firelight=fire
}

function courierModule(ui,bank,persist){
ui.innerHTML="<style>:host{color-scheme:dark;--y:#ffcb30;--mint:#70e1c4;--red:#ff8c73;--nav:#121728;--line:#ffffff22;--glass:#10172bea;--pad:clamp(16px,3vw,52px);font:16px Arial,\"Liberation Sans\",sans-serif}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none;touch-action:manipulation}\n:host{margin:0;overscroll-behavior:none;color:#fff;background:#10152b;overflow:hidden}\n[hidden]{display:none!important}\n#game,#hud,#menu,#load,#shade{position:fixed;inset:0;width:100%;height:100%}\n#game,#hud{touch-action:none}\nbutton{color:white;border:1px solid var(--line);font:inherit;font-weight:700;cursor:pointer;background:#192035df;min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:12px;padding:12px 19px;border-radius:14px;transition:background .15s,transform .15s;white-space:nowrap;box-shadow:0 3px 4px #0709211f}\nbutton:active,.held{transform:translateY(2px);background:#414d6c}\nbutton:focus-visible{outline:3px solid white;outline-offset:3px}\nsvg{width:1.28em;height:1.28em;flex-shrink:0;display:block}\ni{font-style:normal;display:inline-flex}\n.square{font-size:18px;padding:0;width:46px;height:46px;background:#131a2bd9;border-radius:50%}\n.yellow{color:#141b2d;background:var(--y);border:0;box-shadow:0 4px 0 #de8416,0 6px 21px #100a2238;font-weight:900}\n@media (hover:hover){button:hover{background:#364061;transform:translateY(-2px)}button.yellow:hover,.floor:hover{background:#ffdf5d;color:#181d31}}\n#menu{background:url(data:,) 52% 50%/cover}\n#menu:before{content:\"\";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(6,11,30,.61),rgba(8,13,31,.32) 30%,transparent 62%),linear-gradient(0deg,#070e23a3,transparent 23%)}\n.brand,.welcome,#stats{position:absolute;left:6.8vw}\n.brand{top:6.5%;display:flex;align-items:center;gap:13px;font-weight:900;text-transform:uppercase;letter-spacing:.161em;font-size:clamp(13px,1.19vw,22px);text-shadow:0 2px 6px #0006}\n.brand i,#load i{background:var(--y);border-radius:11px;width:2.012em;height:2.012em;align-items:center;justify-content:center;transform:skewX(-9deg);color:#171a2f}\n.brand i svg{width:1.5em;height:1.5em}\n.welcome{top:50.8%;transform:translateY(-50%);width:min(42vw,85vh,810px)}\nh1{margin:0 0 min(4.5vh,47px) -1.7%;filter:drop-shadow(3px 6px 0 #10122677)}\nh1 svg{width:100%;height:auto}\n.menuButtons{display:flex;flex-direction:column;gap:clamp(10px,1.8vh,19px);width:min(67%,370px)}\n.menuButtons button{justify-content:flex-start;padding:0 11%;height:clamp(46px,7.03vh,74px);font-size:clamp(17px,1.53vw,26px);gap:.9em;background-color:#13192fd9;backdrop-filter:blur(8px);border:1px solid #ffffff45;border-radius:16px;box-shadow:0 5px 18px #0910282a}\n.menuButtons .yellow{height:clamp(52px,8.52vh,88px);font-size:clamp(18px,1.91vw,31px);border:none;background:var(--y);box-shadow:0 5px #d9831f,0 11px 22px #0f122652;margin-bottom:.6vh}\n.menuButtons button:hover{background-color:#303954}\n.menuButtons .yellow:hover{background:#ffdc60}\n.menuButtons i{color:#ffcf41}\n.menuButtons .yellow i{color:inherit}\n#stats{bottom:4.7%;background:none;border:none;padding:0;box-shadow:none;color:#eff0fa;font-size:1rem}\n#stats i{color:var(--y)}\n#tools,#corner{position:fixed;right:4.2vw;top:5.1%;display:flex;gap:10px;align-items:center}\n#cash{background:#12192bdf;min-height:46px;font-size:18px;padding:10px 19px;border-radius:30px}\n#cash i{color:var(--y)}\n#corner{right:var(--pad);top:var(--pad)}\n#load{z-index:7;display:flex;align-items:center;justify-content:center;background:#11182cf5;font-size:22px;font-weight:800;gap:15px}\n#load i{animation:pulse 1s infinite alternate}\n@keyframes pulse{to{transform:translateX(-10px) skewX(-15deg)}}\n#shade{z-index:6;background:linear-gradient(60deg,#0b0e22c2,#15193375);display:flex;justify-content:center;align-items:center;padding:clamp(10px,4vh,48px) 16px;backdrop-filter:blur(8px)}\n#panel{width:min(100%,505px);max-height:100%;overflow:auto;overscroll-behavior:contain;border-radius:26px;padding:clamp(19px,2.4vw,36px);background:#131a2d;border:1px solid #ffffff30;box-shadow:0 15px 80px #03061c66;scrollbar-color:#58627e transparent}\nheader{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}\nh2{font-size:clamp(26px,2.39vw,40px);margin:0;letter-spacing:-.043em;font-weight:900;line-height:1.05}\n#dismiss{width:39px;height:39px;min-height:39px;background:#ffffff0b}\n#content>button{width:100%;margin-top:11px;font-size:17px;white-space:normal;min-height:51px}\n#content>button:not(.yellow){background:#28334a}\n#content>button:not(.yellow):hover{background:#374360}\np{line-height:1.46;margin:10px 0}\n.muted,.tiny,small{color:#c1cada}\n.tiny,small{font-size:14px}\n.lost,.bad,.red{color:var(--red)}\n#shade.orders #panel{width:min(1055px,97vw)}\n.options{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:20px 0 7px}\n.order{border:1px solid #ffffff26;display:flex;flex-direction:column;background:#202a40;border-radius:18px;overflow:hidden;min-width:0}\n.order .thumb{width:100%;aspect-ratio:2.22;object-fit:cover;display:block}\n.details{padding:18px;display:flex;flex-direction:column;flex:1}\nh3{font-size:22px;letter-spacing:-.026em;margin:0 0 6px}\n.details>button{margin-top:auto;font-size:17px}\n.details p{color:#ced6e7;font-size:15px;flex:1}\n.details aside{border-top:1px solid #ffffff29;padding-top:12px;margin:5px 0 19px;display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap}\n.details aside b{color:var(--mint);font-size:14px}\n.tag{color:var(--y);display:flex;align-items:center;gap:6px;font-size:14px;font-weight:800;margin-bottom:10px}\n.tag svg{width:16px;height:16px}\n.floors{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:22px 0}\n.floor{font-size:24px;min-height:60px;background:#2c3954}\n.here{box-shadow:inset 0 0 0 2px var(--y);color:var(--y)}\n.quote{font-size:18px;line-height:1.46}\n#shade.client{justify-content:flex-end;backdrop-filter:none;padding-right:4vw;background:linear-gradient(90deg,transparent 27%,#08152f91)}\n#shade.client #panel{width:min(46%,486px);background:#121a2cf5}\n.mood{font-weight:700;color:var(--mint)}.mood.red{color:var(--red)}\n.bill{margin:15px 0}\n.line{display:flex;gap:16px;padding:10px 0;justify-content:space-between;border-top:1px solid var(--line);align-items:center}\n.line b{white-space:nowrap}\n.total{font-size:22px;color:var(--y);font-weight:800}\n.entry{display:flex;gap:14px;align-items:center;border-top:1px solid var(--line);padding:16px 0}\n.entry>i{color:var(--y);font-size:19px}\n.entry div{flex:1}.entry small{display:block;line-height:1.39;margin-top:3px}\n.entry button{padding:10px;font-size:15px}\n.ok{font-weight:800;color:var(--mint)}\n#hud{pointer-events:none}\n#hud button{pointer-events:auto}\n.glass,#toast,#guide{background:var(--glass);border-radius:18px;border:1px solid #ffffff29;box-shadow:0 4px 14px #1319382b}\n#mission{position:absolute;left:var(--pad);top:var(--pad);padding:15px 19px;font-size:16px}\n.row{display:flex;align-items:center;gap:8px;font-size:19px}\n.row i,#numbers i{color:var(--y)}\n#goal{margin:6px 0 12px;color:#d7e2eb}\n#numbers{display:flex;align-items:center;gap:6px;font-size:15px;font-variant-numeric:tabular-nums}\n#numbers svg{width:17px;height:17px}\n#numbers b{margin-right:8px}\n#numbers b:last-child{margin:0}\n#bonus{color:var(--mint)}\n#bonus.bad{color:var(--red)}\n#mapBox{width:clamp(135px,min(16vw,24vh),203px);position:absolute;bottom:var(--pad);right:var(--pad);padding:6px}\n#map{display:block;width:100%;border-radius:13px}\n#speed{font-size:16px;text-align:center;padding:5px 0;font-weight:800}\n#marker,#act,#guide,#toast{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap}\n#marker{transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 3px 3px #16213981);font-size:15px;gap:3px}\n#marker i{color:var(--y);font-size:31px}\n#marker svg{fill:#151932}\n#marker b{background:var(--y);color:#121933;padding:6px 10px;border-radius:10px}\n#toast{top:24%;background:#151c32f5;padding:11px 19px;max-width:90%;text-align:center;white-space:normal;font-weight:700}\n#toast:empty{display:none}\n#act{bottom:15%;font-size:18px;min-height:53px;z-index:4}\n#act:hover{transform:translate(-50%,-2px)}\n#act:disabled{background:#282f44;color:white;box-shadow:none}\n#guide{bottom:var(--pad);padding:12px 19px;font-size:14px;word-spacing:3px}\n#touch{display:none}#touch div{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));display:flex;gap:10px}\n.steer{left:4%}.gas{right:4%}\n#touch button{width:clamp(62px,9vw,100px);height:clamp(62px,12vh,96px);border:2px solid #ffffff6b;background:#141d36d9;padding:5px;border-radius:22px;touch-action:none;font-size:15px}\n#touch .steer button{font-size:46px;line-height:.51;padding-bottom:11px}\n#touch #forward{background:#ffcc2bf5;color:#11152b}\n#touch button.held{background:#527490}\n#touch #forward.held{background:#ffec96}\n@media(pointer:coarse),(max-width:860px){\n #guide{display:none}#touch{display:block}\n #mapBox{bottom:auto;top:calc(var(--pad) + 56px);width:clamp(115px,20vh,170px)}\n #speed{font-size:14px;padding:2px}\n #touch button{border-radius:17px}\n #mission{padding:12px 13px;font-size:14px}\n .row{font-size:16px}#numbers{font-size:14px}\n #goal{margin:5px 0 8px}\n #act{bottom:calc(18px + clamp(62px,12vh,96px) + 12px);max-width:94%;font-size:16px}\n #toast{top:auto;bottom:41%;max-width:76%;font-size:14px}\n .square{height:41px;width:41px;min-height:41px}\n}\n@media(max-width:980px){\n .details{padding:14px}.details h3{font-size:19px}\n .options{gap:9px}\n .menuButtons{width:82%}\n #panel{padding:18px}\n}\n@media(max-width:730px),(max-aspect-ratio:4/5){\n #menu{background-position:76% 50%}\n #menu:before{background-image:linear-gradient(0deg,#0b1027 0%,#0b1027df 24%,#0c142957 49%,transparent 68%),linear-gradient(180deg,#07112d99,transparent 30%)}\n .brand{top:3.1%;left:5vw;gap:6px;max-width:41%;font-size:11px;letter-spacing:.093em}\n .brand i{flex-shrink:0;width:27px;height:29px;font-size:15px}\n #tools{top:2.6%;gap:6px;right:4%}\n #cash{font-size:14px;min-height:39px;padding:8px 12px;gap:6px}\n .welcome{top:auto;bottom:10.1%;width:min(86vw,440px);left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center}\n h1{width:min(93%,48vh);margin-left:0;margin-bottom:2vh;filter:drop-shadow(3px 4px 0 #111b33) drop-shadow(0 0 16px #11204b85)}\n .menuButtons{width:100%;display:grid;grid-template-columns:1.15fr 1fr;gap:14px 10px}\n .menuButtons button{justify-content:center;gap:6px;font-size:15px;height:48px;padding:0 6px}\n .menuButtons .yellow{grid-column:span 2;font-size:20px;height:56px}\n #stats{bottom:2.2%;font-size:15px;width:100%;left:0}\n .options{display:flex;flex-direction:column}\n .order{position:relative}\n .order .thumb{width:28%;aspect-ratio:1.41;position:absolute;right:12px;top:12px;border-radius:12px;max-width:86px}\n .details{padding:13px 15px}\n .details p{margin:8px 0 8px;max-width:100%}\n .details h3{font-size:19px}\n .details aside{margin:3px 0 12px;padding-top:8px}\n .details button{min-height:40px;padding:8px}\n .tag{font-size:13px;margin:0 0 5px}\n .order small{max-width:68%;min-height:21px;margin-bottom:5px}\n #shade.client{align-items:flex-end;justify-content:center;background:linear-gradient(0deg,#091024bd,transparent 85%);padding:10px}\n #shade.client #panel{max-height:58%;width:min(460px,100%);border-radius:19px;padding:16px}\n #shade.client h2{font-size:22px}\n #shade.client header{margin-bottom:7px}\n #content>.answer{margin-top:7px;padding:10px;min-height:42px;font-size:15px}\n .quote{font-size:16px}\n #mission{max-width:calc(100% - 134px)}\n #numbers{font-size:13px;gap:4px}#numbers b{margin-right:2px}\n #mission .row{font-size:15px}\n #goal{font-size:14px}\n #touch button{width:clamp(57px,16vw,86px);height:74px;font-size:14px}\n #touch div{gap:6px}\n #toast{bottom:29%;font-size:14px}\n #mapBox{width:min(32vw,145px);top:132px}\n}\n@media(max-height:540px) and (orientation:landscape){\n .brand{top:4%;font-size:11px}\n #tools{top:4%}\n .welcome{width:43vw;bottom:auto;top:51%;transform:translateY(-50%);left:6.8vw;align-items:flex-start}\n .menuButtons{display:flex;gap:7px;width:min(36vw,258px)}\n .menuButtons button{height:clamp(33px,10.8vh,48px);min-height:0;font-size:15px;border-radius:11px;justify-content:flex-start;padding:0 9%}\n .menuButtons .yellow{height:clamp(40px,12.7vh,54px);font-size:17px}\n h1{width:min(96%,69vh);margin:0 0 2.4vh}\n #stats{font-size:13px;left:6.8%;bottom:1.3%;width:auto;min-height:31px}\n #menu{background-position:50% 50%}\n #mapBox{top:58px;width:111px}\n #mission{padding:9px 13px}#goal{margin:3px 0 5px}\n :host{--pad:12px}\n #touch button{width:73px;height:61px}\n #act{bottom:29px;min-height:45px;padding:9px 12px;font-size:15px}\n #toast{bottom:26%;max-width:56%}\n #shade.client{justify-content:flex-end;align-items:center}\n #shade.client #panel{width:46%;max-height:100%}\n #content>.answer{font-size:15px;padding:9px;margin-top:6px;min-height:38px}\n #shade.client header{margin-bottom:6px}\n .quote{font-size:16px}\n #panel{border-radius:18px;padding:15px}\n}\n@media(min-width:861px) and (hover:hover){\n #guide{left:var(--pad);transform:none;font-size:14px;background:#11182ece;font-weight:600;max-width:38vw;white-space:normal;line-height:1.55;word-spacing:1px}\n}\n@media(max-width:355px){\n #mission{max-width:calc(100% - 113px);padding:10px 8px}\n #numbers,.row{flex-wrap:wrap}\n #mapBox{width:102px;top:102px}\n .order .thumb{width:23%}\n .details h3{font-size:17px}\n}\n:host{position:fixed;inset:0;z-index:7;background:transparent;display:block}:host([hidden]){display:none!important}.orderLinks{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}.orderLinks button{flex:auto;margin:0;padding:7px;min-height:36px;font-size:14px}#game{background:transparent}</style>\n<div id=\"game\"></div>\n<main id=\"menu\">\n <div class=\"brand\"><i data-i=\"bolt\"></i> Городской курьер</div>\n <div class=\"welcome\">\n  <h1></h1>\n  <div class=\"menuButtons\">\n   <button id=\"begin\" class=\"yellow\"><i data-i=\"start\"></i>Начать смену</button>\n   <button id=\"shop\"><i data-i=\"bag\"></i>Снаряжение</button>\n   <button id=\"help\"><i data-i=\"help\"></i>Как играть</button>\n  </div>\n </div>\n <button id=\"stats\"><i data-i=\"list\"></i><span id=\"record\">История доставок</span></button>\n</main>\n<div id=\"tools\"><button id=\"cash\" aria-label=\"Баланс и покупки\"><i data-i=\"wallet\"></i><span id=\"money\"></span></button><button id=\"sound\" class=\"square\" title=\"Звук (M)\"></button><button id=\"full\" class=\"square\" title=\"Полный экран (F)\" aria-label=\"Полный экран\" data-i=\"fs\"></button></div>\n<div id=\"hud\" hidden>\n <div id=\"mission\" class=\"glass\">\n  <div class=\"row\"><i data-i=\"pin\"></i><strong id=\"address\"></strong></div>\n  <div id=\"goal\"></div>\n  <div id=\"numbers\"><i data-i=\"clock\"></i><b id=\"time\"></b><i data-i=\"box\"></i><b id=\"health\"></b><b id=\"bonus\"></b></div>\n </div>\n <div id=\"corner\"><button id=\"cam\" class=\"square\" title=\"Камера (C)\" aria-label=\"Сменить камеру\" data-i=\"camera\"></button><button id=\"pause\" class=\"square\" title=\"Пауза (P)\" aria-label=\"Пауза\" data-i=\"pause\"></button></div>\n <div id=\"mapBox\" class=\"glass\"><canvas id=\"map\" width=\"344\" height=\"344\"></canvas><div id=\"speed\"></div></div>\n <div id=\"marker\"><i data-i=\"pin\"></i><b id=\"meter\"></b></div>\n <div id=\"toast\"></div>\n <button class=\"yellow\" id=\"act\" hidden></button>\n <div id=\"guide\"></div>\n <div id=\"touch\">\n  <div class=\"steer\"><button data-move=\"left\" aria-label=\"Налево\">‹</button><button data-move=\"right\" aria-label=\"Направо\">›</button></div>\n  <div class=\"gas\"><button data-move=\"down\" id=\"reverse\">Тормоз</button><button data-move=\"up\" id=\"forward\">Газ</button></div>\n </div>\n</div>\n<div id=\"shade\" hidden><section id=\"panel\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"heading\"><header><h2 id=\"heading\"></h2><button id=\"dismiss\" class=\"square\" data-i=\"close\" aria-label=\"Закрыть\"></button></header><div id=\"content\"></div></section></div>\n<div id=\"load\" hidden><i data-i=\"bolt\"></i>Собираем заказ…</div>\n";
const coachwork=cityAssets.cars
;
const views=cityAssets.interiors;
'use strict'
const T=THREE,$=s=>ui.getElementById(s),pi=Math.PI,tau=2*pi,{sin,cos,hypot,abs,min,max,round}=Math
const clip=(v,a,b)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),v3=(...a)=>new T.Vector3(...a),pick=(arr,i)=>arr[((i%arr.length)+arr.length)%arr.length]
let seed=17
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function group(p,x=0,y=0,z=0,r=0){let a=new T.Group();a.position.set(x,y,z);a.rotation.y=r;p.add(a);return a}

const eye=new T.PerspectiveCamera(65,1,.048,1160)
function resize(){
    eye.aspect=innerWidth/innerHeight
    eye.updateProjectionMatrix()
    renderer.setPixelRatio(min(devicePixelRatio,1.65,1800/max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight,false)
}
window.addEventListener('resize',()=>{if(jobMode==='courier')resize()})
const allScenes=[]
function scene(kind){
    let s=new T.Scene()
    allScenes.push(s)
    s.background=new T.Color(kind?0xf9cfa2:0xffcfa1)
    if(!kind)s.fog=new T.FogExp2(0xffc2a2,.0064)
    const sun=new T.DirectionalLight(kind?0xffe6c6:0xffd49d,kind?1.38:2.08)
    sun.position.set(kind?4:87,kind?7:79,kind?3:-47)
    sun.castShadow=true
    const m=kind?10:133
    Object.assign(sun.shadow.camera,{left:-m,right:m,top:m,bottom:-m,near:.1,far:kind?34:340})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.setScalar(kind?1024:2048)
    sun.shadow.bias=-.00023;sun.shadow.normalBias=kind?.018:.074;sun.shadow.radius=2
    s.add(sun,sun.target,new T.HemisphereLight(kind?0xfff2e4:0xfff6ff,kind?0xc2a5a4:0xb8a5bd,kind?1.84:1.55))
    s.userData.sun=sun
    return s
}
const shapes={},materials=new Map(),paint=new T.MeshLambertMaterial({vertexColors:true}),lightPaint=new T.MeshBasicMaterial({vertexColors:true})
function mat(color,bright=false){
    if(typeof color==='object')return color
    const key=color+(bright?0x1000000:0)
    if(!materials.has(key))materials.set(key,bright?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}))
    return materials.get(key)
}
function shape(p,geo,c,x,y,z,dx,dy,dz,r=0,rx=0,rz=0){
    let a=new T.Mesh(geo,mat(c))
    a.position.set(x,y,z);a.scale.set(dx,dy,dz);a.rotation.set(rx,r,rz,'YXZ')
    if(!a.material.isMeshBasicMaterial)a.castShadow=a.receiveShadow=true
    p.add(a);return a
}
const cube=new T.BoxGeometry(),icos=[new T.IcosahedronGeometry(1,0),new T.IcosahedronGeometry(1,1),new T.IcosahedronGeometry(1,2)],panel=new T.PlaneGeometry()
function box(p,c,...args){return shape(p,softBox(cube,args[3],args[4],args[5]),c,...args)}
function ball(p,c,x,y,z,a,b=a,d=a,n=1){return shape(p,icos[n],c,x,y,z,a,b,d)}
function tube(p,c,x,y,z,a,h,b=a,n=12,rx=0,rz=0){
    const key=n+'/'+(a/b).toFixed(3)
    const geo=shapes[key]??=new T.CylinderGeometry(a/b,1,1,n)
    return shape(p,geo,c,x,y,z,b,h,b,0,rx,rz)
}
function rod(p,c,from,to,w,b=w,n=8){
    const a=v3(...from),d=v3(...to).sub(a)
    a.addScaledVector(d,.5)
    let o=tube(p,c,a.x,a.y,a.z,b,d.length(),w,n)
    o.quaternion.setFromUnitVectors(v3(0,1,0),d.normalize());return o
}
function canvasMat(w,h,draw,lit=true,alpha=false){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h)
    let map=new T.CanvasTexture(cv)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return new (lit?T.MeshBasicMaterial:T.MeshLambertMaterial)({map,transparent:alpha,depthWrite:!alpha})
}
const decals=new Map()
function face(p,c,x,y,z,w,h,ry=0,rx=0){return shape(p,panel,c,x,y,z,w,h,1,ry,rx)}
function label(p,txt,x,y,z,w,h,bg='#21334b',ink='white',r=0){
    const k=[txt,bg,ink,(w/h).toFixed(2)].join('/')
    let m=decals.get(k)
    if(!m){
        m=canvasMat(512,clip(round(512*h/w),52,512),(g,W,H)=>{
            g.fillStyle=bg;g.fillRect(0,0,W,H)
            g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
            g.font='900 '+round(H*.64)+'px "DejaVu Sans",Arial'
            g.fillText(txt,W/2,H*.54,W*.92)
        })
        decals.set(k,m)
    }
    return face(p,m,x,y,z,w,h,r)
}
const ao=canvasMat(96,96,(g,w,h)=>{
    let a=g.createRadialGradient(48,48,1,48,48,48)
    a.addColorStop(0,'rgba(33,14,39,.63)');a.addColorStop(.64,'rgba(33,14,39,.32)');a.addColorStop(1,'rgba(33,14,39,0)')
    g.fillStyle=a;g.fillRect(0,0,w,h)
},true,true)
function shadow(p,x,z,w,d,y=.009){return face(p,ao,x,y,z,w,d,0,-pi/2)}
// Bake static pieces per room or block. One indexed draw per material.
function bake(root){
    root.updateWorldMatrix(true,true)
    const inv=root.matrixWorld.clone().invert(),buckets=new Map(),pos=v3(),normal=v3(),m=new T.Matrix4(),nm=new T.Matrix3()
    root.traverse(o=>{
        if(!o.isMesh)return
        const src=o.material,geo=o.geometry,tar=src.map?src:src.isMeshBasicMaterial?lightPaint:paint
        if(!buckets.has(tar))buckets.set(tar,{p:[],n:[],c:[],uv:[],i:[]})
        let {p,n,c,uv,i}=buckets.get(tar),start=p.length/3,att=geo.attributes
        m.multiplyMatrices(inv,o.matrixWorld);nm.getNormalMatrix(m)
        for(let j=0;j<att.position.count;j++){
            pos.fromBufferAttribute(att.position,j).applyMatrix4(m).toArray(p,p.length)
            normal.fromBufferAttribute(att.normal,j).applyMatrix3(nm).normalize().toArray(n,n.length)
            if(tar.map)uv.push(att.uv.getX(j),att.uv.getY(j))
            else if(att.color)c.push(att.color.getX(j),att.color.getY(j),att.color.getZ(j))
            else src.color.toArray(c,c.length)
        }
        if(geo.index)for(const j of geo.index.array)i.push(j+start)
        else for(let j=0;j<att.position.count;j++)i.push(j+start)
    })
    keepMarkers(root,inv)
    root.clear()
    for(let [material,{p,n,c,uv,i}] of buckets){
        let g=new T.BufferGeometry()
        for(let [name,a,k] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])if(a.length)g.setAttribute(name,new T.Float32BufferAttribute(a,k))
        g.setIndex(i);g.computeBoundingSphere()
        const mesh=new T.Mesh(g,material)
        mesh.castShadow=material===paint;mesh.receiveShadow=material===paint||!!material.map&&!material.isMeshBasicMaterial
        mesh.userData.baked=true;root.add(mesh)
    }
    return root
}
function disposeScene(s){
    s.traverse(o=>{if(o.userData.baked)o.geometry.dispose();if(o.shadow)o.shadow.dispose()})
    allScenes.splice(allScenes.indexOf(s),1);s.clear()
}
const shine=c=>mat(c,true),iron=0x284054,ink=0x203044,linen=0xffe3bd,oak=0xba6b40
const houses=[
 {name:'Дом с часами',street:'Липовая, 7',number:'7',x:32,z:-76,yaw:0,levels:5,tint:0xbf5a3a,accent:0x1e7376,paint:0xffd19a,hex:'#327d77'},
 {name:'Речной квартал',street:'Набережная, 18',number:'18',x:76,z:32,yaw:-pi/2,levels:8,tint:0x47899b,accent:0x2562a2,paint:0xc2e8de,hex:'#24638a'},
 {name:'Оранжерея',street:'Садовая, 3',number:'3',x:-76,z:-32,yaw:pi/2,levels:4,tint:0xeac88d,accent:0x894767,paint:0xf8d9c9,hex:'#883f61'}
]

const glass=[0x3c6179,0x40516a,0x4d718a,0x394361,0x71879b,0x6a7289]
const gold=shine(0xffce73),bulb=shine(0xffefb4)
function pot(p,x,y,z,s=1,c=0xa44930,floral=false){
    tube(p,c,x,y+.17*s,z,.23*s,.34*s,.16*s,9)
    tube(p,c,x,y+.332*s,z,.245*s,.068*s,.245*s,9)
    tube(p,0x512d35,x,y+.372*s,z,.204*s,.012*s,.204*s,9)
    for(let i=0;i<7;i++){
        const a=i*2.39,b=.185*s*sin(a),d=.185*s*cos(a),h=s*(.55+(i%3)*.10)
        const leaf=ball(p,[0x417646,0x609341,0x92ad51][i%3],x+b,y+h,z+d,.095*s,.277*s,.096*s,0)
        leaf.rotation.set(d/s*3,a,-b/s*2)
        if(floral&&i%2===0)ball(p,i?0xf45554:0xffae33,x+b,y+h+s*.24,z+d,.088*s,.111*s,.089*s,0)
    }
}
function clock(p,x,y,z,r){
    tube(p,ink,x,y,z,r*1.12,.24,r*1.12,32,pi/2)
    tube(p,bulb,x,y,z+.13,r,.036,r,32,pi/2)
    for(let i=0;i<12;i++){
        const a=i*pi/6
        box(p,ink,x+.82*r*sin(a),y+.82*r*cos(a),z+.155,.05*r,(i%3?.12:.22)*r,.02,0,0,-a)
    }
    for(const [a,d] of [[-.94,.49],[1.16,.71]])rod(p,ink,[x,y,z+.18],[x+r*d*sin(a),y+r*d*cos(a),z+.18],.044*r)
    ball(p,0xce402f,x,y,z+.19,.088*r)
}
function doorFront(g,h,c,w=2.3){
    box(g,0x202335,0,1.56,.095,w+.42,3.12,.19)
    for(let k of [-1,1]){
        box(g,c,k*w*.25,1.44,.2,w*.49,2.88,.14)
        box(g,0x293d53,k*w*.25,1.85,.29,w*.38,1.69,.06)
        box(g,0x7596a2,k*w*.25,2.572,.33,w*.36,.16,.012)
        box(g,0xf2bc70,k*.172,1.22,.393,.05,.54,.088)
        box(g,ink,k*(w*.5+.81),2.18,.165,.29,.88,.29)
        box(g,bulb,k*(w*.5+.81),2.18,.24,.317,.62,.289)
        shadow(g,k*2,.4,3.6,1.1)
    }
    label(g,h.street.toUpperCase(),0,3.34,.32,3.35,.55,h.hex)
    box(g,ink,1.59,1.36,.16,.255,.437,.17);box(g,shine(0xa6f07a),1.59,1.48,.255,.165,.064,.03)
    for(let i=0;i<9;i++)box(g,0xc3bdb5,1.53+i%3*.055,1.36-Math.floor(i/3)*.059,.25,.034,.034,.03)
    box(g,0x88745c,0,.048,.8,2.84,.086,1.08)
}
function pane(g,x,y,w,h,trim,lit,style=0){

    box(g,0x4c3a47,x,y,.041,w+.29,h+.3,.09)
    glassFront(g,x,y,.165,w,h,lit,w>2.65&&y<3)
    box(g,trim,x,y-.5*h-.094,.152,w+.47,.15,.41)
    box(g,trim,x,y+.5*h+.085,.125,w+.33,.155,.31)
    for(let k of [-1,0,1])box(g,trim,x+k*w/2,y,.175,k?.115:.065,h+.12,.105)
    box(g,trim,x,y+h*.192,.184,w+.05,.068,.088)
    if(style)box(g,trim,x,y+.5*h+.197,.141,w+.526,.08,.391)
}
function balcony(g,x,y,w,c,wall){
    box(g,wall,x,y,.605,w+.21,.16,1.41)
    box(g,c,x,y+1.01,1.19,w,.065,.074)
    box(g,c,x,y+.19,1.19,w,.057,.055)
    const n=round(w/.236)
    for(let i=0;i<=n;i++)box(g,c,x+w*(i/n-.5),y+.58,1.19,.042,.86,.051)
    for(let k of [-1,1])box(g,c,x+w*k*.5,y+1.01,.653,.062,.07,1.156)
}
function clockHouse(g,h){
    const stone=0xffd7a1,red=0xbe5c3c,roof=0x284958
    cladding(g,red,43.6,14.6,.012,true,0,11.3)
    for(let k of [-1,1])cladding(group(g,k*21.8,0,-9.6,k*pi/2),red,19.2,14.6,.013,true,0,11.3)
    drains(g,20.724,18.55,.283)
    for(let k of [-1,1]){
        for(let j of [0,1,3])fitting(g,'condenser',k*(j===1?8.632:15.842),6.36+j*3.436,.132)
        for(let j of [0,1,2,3])fitting(g,'fluted',k*6.98,6.14+j*3.436,.129,.779,1.132,1.091)
    }
    rearWindows(group(g,0,0,-19.2,pi),43,18.6,5,12,.028)
    box(g,red,0,9.3,-9.6,43.6,18.6,19.2)
    box(g,0xcda580,0,1.98,-9.56,44,3.96,19.2)
    for(let j=0;j<8;j++)box(g,0x99745c,0,.43+j*.439,.075,44,.024,.044)
    for(const y of [.23,3.98,4.27,14.56,18.19,18.62])box(g,stone,0,y,-9.65,44.38,y===18.62?.46:.2,19.94)
    for(const x of [-21.35,-14,-4,4,14,21.35]){
        box(g,stone,x,11.27,.12,.43,14.06,.36)
        for(let y of [4.58,14.53,17.92])box(g,0xffddb5,x,y,.16,.72,.44,.47)
    }
    for(let f=0;f<4;f++){
        let y=6.14+f*3.436
        for(let i=-5;i<=5;i++){
            const x=i*3.49
            if(!i)continue
            pane(g,x,y,1.85,2.17,stone,(f*3+i*7)%4===0,true)
            if(abs(i)===3||abs(i)===1&&f%2===0){
                balcony(g,x,y-1.29,2.59,iron,stone)
                if((f+i)%2===0)pot(g,x+.77,y-1.23,.7,.93,0x883428,true)
            }
        }
        for(let k of [-1,1])for(let n=0;n<5;n++){
            let side=group(g,k*21.81,0,-2-n*3.73,k*pi/2)
            pane(side,0,y,1.83,2,stone,(f+n)%4===0)
        }
    }
    for(let k of [-1,1]){
        let wing=group(g,k*12.98)
        for(let i=-2;i<=2;i++){
            let x=i*3.44
            pane(wing,x,1.94,2.66,2.53,ink,true)
            for(let j=0;j<8;j++)box(wing,j%2?stone:0xc23828,x-1.32+j*.378,3.18,.82,.38,.136,1.57,0,.31)
            for(let j=0;j<8;j++)box(wing,j%2?stone:0xc23828,x-1.32+j*.378,2.874,1.55,.38,.235,.093)
            box(wing,oak,x,.86,.54,2.51,.21,.65)
            if(k<0){
                for(let l=-2;l<3;l++){
                    ball(wing,0xae5329,x+l*.421,1.052,.541,.204,.123,.163)
                    for(let n=-1;n<=1;n++)box(wing,0xf2ba78,x+l*.421+n*.063,1.165,.541,.028,.022,.111,.34)
                }
            }else{
                for(let j=-1;j<2;j++)cups(wing,x+.636*j,.964,.533,j?0x406352:0xe9a64a)
                box(wing,0x522e2a,x,1.957,.343,1.239,.677,.135)
                label(wing,'КОФЕ',x,1.957,.419,1.178,.512,'#522e2a','#ffecaf')
            }
        }
        label(wing,k<0?'ПЕКАРНЯ':'КОФЕ  И  ЧАЙ',0,3.882,.348,6.1,.81,'#7d2a27','#ffeca8')
        for(let j=0;j<4;j++)pot(wing,-5.7+3.89*j,.02,2.23,1.32,0xad4f32,true)
        for(let j=0;j<4;j++)box(g,0x813928,k*(7+3.76*j),19.6,-7.7,.73,2.4,.95)
        rod(g,roof,[k*22,18.79,.02],[k*22,18.79,-19.2],.171)
    }
    box(g,roof,0,19.02,-9.67,44.17,.54,19.85)
    box(g,0xe5ae75,0,10.38,.22,5.23,20.76,1.07)
    for(let i=0;i<4;i++)for(let k of [-1,1]){
        const y=5.91+i*3.43
        box(g,ink,k*.59,y,.8,.82,2.01,.17)
        box(g,i%2?gold:0x6e8d9f,k*.59,y,.93,.6,1.83,.112)
        box(g,roof,k*2.36,9.3,.83,.143,18.6,.19)
    }
    box(g,0xb7553a,0,19.9,-1.7,4.97,4.83,5.22)
    clock(g,0,20.17,1.03,1.51)
    box(g,stone,0,22.26,-1.7,5.64,.35,5.62)
    tube(g,roof,0,23.41,-1.7,.48,2.25,4,4).rotation.y=pi/4
    rod(g,roof,[0,24,-1.7],[0,26,-1.7],.07)
    ball(g,gold,0,25.81,-1.7,.24)
    let e=group(g,0,0,.79)
    doorFront(e,h,0x236360)
    box(e,roof,0,3.79,.92,6.17,.275,2.77)
    box(e,stone,0,3.64,2.32,6.17,.124,.095)
    for(let k of [-1,1]){
        tube(e,stone,k*2.58,1.79,1.92,.133,3.58,.15)
        tube(e,iron,k*2.58,.32,1.92,.229,.64)
    }
}
function riverHouse(g,h){
    for(let k of [-1,1])for(let i=0;i<5;i++){
        fitting(g,'sunshade',k*8.218,7.157+i*3.36,-.358,1,.62,1.11)
    }
    riverPromenade(g,h.number)
    const white=0xeee7d2,slate=0x273b54,ice=0x8ac9d1,brick=0xd58150
    // Offset eight-storey tower on a terracotta plinth, ribbon windows on the wings.
    rearWindows(group(g,0,0,-19.2,pi),31.7,27.7,8,10,.041)
    for(let k of [-1,1]){
        cladding(g,brick,1.49,23.62,-.309,false,k*10.4,16.002)
        for(let n=0;n<7;n++)box(g,shine(0xffce8f),k*5.062,4.145+n*3.36,.541,9.172,.043,.068)
    }
    box(g,slate,0,2.1,-9.6,42,4.2,19.2)
    box(g,0x597c8e,0,15.95,-10.65,32,23.5,17.1)
    box(g,0x395768,0,28.22,-11,32.86,1.08,17.82)
    box(g,white,4,29.24,-10,5.6,1.87,6.34)
    for(let i=0;i<6;i++)box(g,iron,4,28.619+i*.231,-6.812,4.9,.104,.168)
    for(let k of [-1,1]){
        box(g,white,k*16,13.16,-10.08,9.34,18.3,17.48)
        box(g,brick,k*10.4,16.002,-6.7,1.49,23.62,12.747)
        rod(g,white,[k*10.35,27.7,-2.36],[k*10.35,31,-2.36],.067)
        box(g,k>0?0xd55734:ice,k*10.35+.68,30.366,-2.36,1.33,.79,.05)
        for(let i=0;i<4;i++){
            const x=k*(4.83+i*4.324)
            box(g,0x26415d,x,2.074,.095,4.147,3.719,.063)
            for(let j of [-1,1]){
                const u=x+j*.935
                glassFront(g,u,2.161,.163,1.79,3.366,true,true)
                box(g,ice,u,2.806,.19,1.793,.168,.044)
                box(g,brick,x+j*2.091,1.936,.18,.183,3.9,.449)
            }
        }
        let side=group(g,k*20.694,0,-10.23,k*pi/2)
        for(let i=-1;i<2;i++){
            box(side,slate,i*5.42,13.05,.011,4.68,17.5,.124)
            for(let j=0;j<5;j++)for(let n of [-1,1])glassFront(side,i*5.42+n*1.12,6.15+j*3.47,.177,2.091,2.311,(i+j)%3===0)
        }
    }
    for(let i=0;i<7;i++){
        const y=4.14+i*3.36
        box(g,white,0,y+.12,-1.34,22.64,.31,3.72)
        box(g,slate,0,y+1.79,-1.673,20.051,2.97,1.12)
        for(let j=-4;j<=4;j++){
            let x=j*2.16
            glassFront(g,x,y+1.915,-.995,2.056,2.48,(i+2*j)%5===0)
            box(g,0x77a2bf,x,y+2.669,-.979,2.068,.217,.023)
            if(!(j%2))box(g,white,x-.225,y+1.972,-.938,.039,2.49,.045)
            if(i%2&&abs(j)===3)pot(g,x+.395,y+.275,-.48,1.234,white)
        }
        for(let k of [-1,1]){
            box(g,0x83aabc,k*5.132,y+.793,.254,9.176,.932,.146)
            box(g,0x1e475c,k*5.132,y+1.282,.254,9.201,.059,.175)
            for(let b=0;b<=5;b++)box(g,slate,k*(.61+1.813*b),y+.759,.335,.043,1.026,.061)
            if(i<5){
                const x=k*15.989
                box(g,slate,x,y+1.681,-1.24,8.36,2.646,.345)
                for(let j=0;j<4;j++)glassFront(g,x+(j-1.5)*2.02,y+1.781,-.981,1.895,2.144,(i+j+k)%4===0)
                box(g,white,x,y+.226,-.694,9.411,.241,1.778)
                box(g,brick,x,y+.775,.193,9.235,.932,.127)
            }
        }
    }
    for(let i=-2;i<=2;i++)box(g,white,i*.292,15.95,.32,.117,23.76,.421)
    box(g,white,0,4,.642,42.71,.324,2.132)
    for(let k of [-1,1]){
        let a=group(g,k*12)
        label(a,k>0?'МАРКЕТ':'ВЕЛОСЕРВИС',0,3.905,1.734,6.69,.999,'#1d4058','#82f4ed')
        for(let i of [-1,1]){
            let u=i*5
            box(a,white,u,.315,2.122,3.718,.625,1.06)
            box(a,iron,u,.631,2.122,3.501,.061,.98)
            for(let j=0;j<6;j++)ball(a,pick([0x45846b,0x659449,0x38695d],j),u+(.591*j-1.51),.841,2.122,.49,.5+sin(j)*.173,.392)
            shadow(a,u,2.15,5.8,2.42)
        }
        for(let l=0;l<3;l++)box(a,pine,0,.515,1.512+l*.216,4.24,.146,.196)
        for(let j of [-1,1])box(a,slate,j*1.64,.247,1.754,.218,.494,.67)
    }
    box(g,0x294b61,0,2.064,.382,5.82,4.116,.764)
    for(let k of [-1,1]){
        box(g,ice,k*2.72,1.991,.866,.24,3.978,.26)
        box(g,shine(0x9ffffa),k*2.71,2.036,1.002,.067,3.879,.037)
    }
    doorFront(group(g,0,0,.75),h,0x274876,2.286)
    box(g,ink,0,4.019,1.7,6.342,.343,3.578)
    for(let i of [-1,0,1])box(g,bulb,0,3.831,2.56+i*.59,5.253,.049,.097)
    label(g,h.number,0,7.372,.602,2.36,2.38,'#1d4058','#6bffed')
}
function riverPromenade(g,number){
    let wheelGeo=new T.TorusGeometry(.35,.028,6,24)
    for(let i=0;i<3;i++){
        let f=group(g,8.79+i*.91,0,4,.78)
        const enamel=[0xf59623,0x217889,0xb33536][i]
        shadow(f,0,0,1.3,2.4)
        for(let k of [-1,1]){
            shape(f,wheelGeo,ink,0,.378,k*.638,1,1,1,pi/2)
            for(let j=0;j<5;j++)rod(f,iron,[0,.378,k*.638],[0,.378+.341*sin(j*1.257),k*.638+.341*cos(j*1.257)],.007)
        }
        let a=[0,.373,-.636],b=[0,.376,.639],c=[0,.37,-.116],d=[0,.984,-.25],e=[0,.923,.461]
        for(let pair of [[a,c],[a,d],[c,d],[c,e],[d,e],[e,b]])rod(f,enamel,...pair,.034)
        box(f,ink,0,1.017,-.25,.182,.062,.243)
        rod(f,iron,[0,.914,.461],[0,1.167,.389],.026)
        rod(f,iron,[-.29,1.167,.389],[.29,1.167,.389],.028)
        box(f,iron,-.29,1.167,.389,.136,.065,.065)
        box(f,iron,.29,1.167,.389,.136,.065,.065)
    }
    for(let n of [-1,1]){
        const post=group(g,n*20.32,0,3.54)
        box(post,iron,0,1.634,0,.17,3.268,.167)
        box(post,iron,0,2.976,.04,1.425,1.446,.151)
        label(post,n>0?'P':number,0,2.976,.127,1.317,1.322,'#215280','#e6f4fb')
    }
    // Brushed steel canopy and the apartment directory on the river side.
    label(g,'2—8 ЭТ.',-3.853,2.161,.264,1.263,.396,'#1e2c3a','#f7f2ce')
    label(g,'КВ. 1—21',-3.853,1.745,.264,1.263,.396,'#1e2c3a','#f7f2ce')
    for(let j=0;j<5;j++)box(g,iron,0,4.27,j*.617+.477,6.14,.167,.176)
}
function gardenHouse(g,h){
    const maroon=0x822f42,patina=0x326365,cream=0xffecc5,rose=0xb74647
    cladding(g,h.tint,39.4,14.38,.016)
    for(let k of [-1,1]){
        for(let f=0;f<3;f++)fitting(g,'condenser',k*17.911,5.83+f*3.42,.253)
        for(let j=0;j<20;j++)box(g,0xe6d5bd,k*19.299,.394+j*.692,.112,j%2?.46:.771,.647,.474)
    }
    drains(g,18.775,14.24,.311)
    rearWindows(group(g,0,0,-19.2,pi),39.4,14.38,4,11,.041)
    box(g,h.tint,0,7.19,-9.6,39.4,14.38,19.2)
    box(g,0xb68765,0,.607,-9.63,39.805,1.214,19.43)
    for(let y of [1.31,4.228,7.455,10.664,14.148]){
        box(g,cream,0,y,-9.64,39.87,.211,19.775)
        box(g,0xd19a6f,0,y-.139,.208,39.9,.072,.149)
    }
    for(let k of [-1,1]){
        for(let l of [3.3,12.455,19.17])box(g,cream,k*l,7.184,.134,.55,14.344,.579)
        for(let i=0;i<7;i++){
            const z=-1.321-i*2.7
            const wall=group(g,k*19.691,0,z,k*pi/2)
            for(let f=0;f<4;f++){
                let y=2.714+f*3.251
                pane(wall,0,y,1.407,1.731,cream,(i+2*f+k)%5===0)
            }
        }
        let a=group(g,k*15.739,0,.13)
        box(a,maroon,0,7.444,-.8,5.878,14.888,1.967)
        for(let f=0;f<4;f++){
            const y=2.573+f*3.214
            pane(group(a,0,0,.187),0,y,2.52,1.886,cream,f%3===0,true)
            if(f){
                balcony(a,0,y-1.11,4.451,iron,cream)
                box(a,0x775236,0,y-.379,1.264,1.983,.361,.32)
                for(let l=0;l<8;l++){
                    ball(a,l%2?0x3f8146:0x719348,.236*l-.851,y-.121,1.283,.219,.209,.153,0)
                    ball(a,[rose,0xffcf33,0xe68c95][l%3],.236*l-.851,y-.052,1.366,.102,.127,.097)
                }
            }
        }
        for(let d of [4.689,7.92,10.94]){
            for(let j=1;j<=3;j++){
                const y=2.618+j*3.226
                pane(g,k*d,y,1.729,1.965,cream,j===2||d>10,true)
                for(let l of [-1,1]){
                    const x=k*d+l*1.152
                    box(g,patina,x,y,.123,.392,2.079,.176)
                    for(let b=0;b<5;b++)box(g,0x2d5154,x,y-.761+b*.381,.223,.348,.046,.069)
                }
            }
        }
        for(let u=0;u<3;u++){
            const x=k*(4.99+u*2.825)
            box(g,patina,x,2.141,.135,2.672,3.535,.381)
            box(g,u===1?bulb:gold,x,2.029,.335,2.396,3.057,.059)
            for(let j of [-1,1]){
                box(g,patina,x+.579*j,2.036,.397,.063,3.123,.111)
                pot(g,x+.5*j,.514,.986,1.026,0xffc399,true)
            }
            box(g,patina,x,2.809,.397,2.531,.079,.102)
            box(g,0x934930,x,.265,1.06,2.703,.519,.893)
            box(g,patina,x,3.674,1,2.834,.18,2.44,0,.247)
            box(g,maroon,x,3.361,2.159,2.84,.298,.101)
        }
        label(g,k===1?'ЦВЕТЫ':'ОРАНЖЕРЕЯ',k*7.793,4.051,.464,6.45,.807,'#752f42','#fff2c3')
        // Climbing vine stems follow the corners of the red bay windows.
        for(let i=0;i<35;i++){
            let x=k*(13.07+sin(i*.513)*.384),y=.798+i*.381
            ball(g,i%2?0x457131:0x659449,x,y,.582,.426+.168*sin(i),.483,.275,0)
            if(i%3===0)ball(g,i%2?0xf27e90:0xf8c449,x+.093,y-.083,.831,.146)
        }
        for(let i=0;i<7;i++){
            const u=group(g,k*(6.618+i*1.091),0,3.011)
            tube(u,0x935039,0,.374,0,.456,.748,.271,10)
            tube(u,0xb47149,0,.758,0,.493,.111,.497,10)
            for(let j=0;j<5;j++){
                ball(u,j%2?0x619343:0x387741,.221*sin(j*1.26),.938,.215*cos(j*1.26),.243,.334,.21)
                ball(u,pick([0xeabc2f,rose,0xfe9199],i+j),.27*sin(j*1.26),1.179,.252*cos(j*1.26),.125)
            }
            shadow(u,0,0,1.566,1.08)
        }
        box(g,patina,0,15.872,-9.52+k*5.124,40.5,.419,10.873,0,k*.28)
    }
    box(g,patina,0,17.386,-9.512,40.52,.263,.479)
    for(let i=0;i<5;i++){
        let a=group(g,(i-2)*7.858,0,-3.026)
        box(a,maroon,0,15.613,0,3.163,2.671,3.17)
        pane(group(a,0,0,1.603),0,15.965,1.369,1.261,cream,i%2)
        for(let k of [-1,1])box(a,0x214657,.874*k,17.129,0,2.063,.245,3.74,0,0,-k*.436)
    }
    for(let f=0;f<3;f++){
        let y=5.942+f*3.252
        pane(g,0,y,2.695,2.178,maroon,true,true)
        balcony(g,0,y-1.177,4.166,patina,cream)
        for(let k of [-1,1])pot(g,k*1.46,y-1.067,.63,1.33,maroon,true)
    }
    doorFront(g,h,maroon)
    for(let i=-6;i<=6;i++){
        const a=i/6*pi/2
        box(g,patina,2.402*sin(a),3.676+1.317*cos(a),1.021,.239,.21,2.561,0,0,-a)
        if(i!==6){
            const b=(i+1)/6*pi/2
            rod(g,patina,[2.402*sin(a),3.676+1.317*cos(a),2.263],[2.402*sin(b),3.676+1.317*cos(b),2.263],.112)
        }
    }
    for(let k of [-1,1]){
        rod(g,patina,[k*2.416,0,2.229],[k*2.416,3.766,2.229],.113)
        pot(g,k*3.365,0,2.788,2.051,0x944740,true)
    }
}

const pine=0xe6a66f,walnut=0x794333,brass=0xc28b47,ceramic=0xf5ebd7
function solid(g,x,z,w,d){
    const p=g.localToWorld(v3(x,0,z)),o=v3(0,0,1).transformDirection(g.matrixWorld)
    const factor=g.getWorldScale(v3());w*=factor.x;d*=factor.z;let root=g
    while(root.parent)root=root.parent
    ;(root.userData.walls??=[]).push([p.x,p.z,abs(o.z)*w/2+abs(o.x)*d/2,abs(o.z)*d/2+abs(o.x)*w/2])
}
function rug(g,x,z,w,d,c,b){
    box(g,c,x,.013,z,w,.017,d)
    for(let k of [-1,1]){
        for(let off of [.095,.175]){
            box(g,b,x,.026,z+k*(d/2-off),w-.12,.009,.038)
            box(g,b,x+k*(w/2-off),.026,z,.04,.009,d-.1)
        }
        for(let i=0;i<round(w*17);i++)box(g,b,x-w*.49+i/17,.018,z+k*(d*.5+.042),.021,.013,.094)
    }
    for(let i=-1;i<=1;i++)box(g,b,x+i*w*.283,.027,z,.36,.008,.36,pi/4)
}
function roomBase(s,h,flat){
    const g=group(s)
    const w=flat?11:10,d=flat?10:8,height=3.38
    s.userData.half=[w/2,d/2]
    box(g,flat?walnut:0x938777,0,-.116,0,w,.23,d)
    if(flat){
        const palette=h===0?[0xc57750,0xcc8853,0xcd7951,0xc17e5a]:h===1?[0xb1a293,0xc7b099,0xb7a58f]:[0xad6847,0xb67256,0xbe7c57]
        for(let i=0;i<34;i++)for(let j=0;j<5;j++){
            let l=max(-5.5,-5.5-i%3*.91+j*2.75),r=min(5.5,-5.5-i%3*.91+(j+1)*2.75)
            if(r-l>.05)box(g,woodMaterial(pick(palette,i*11+j*7),h),(l+r)/2,-.028,(i+.5)*10/34-5,r-l-.006,.057,10/34-.003)
        }
    }else{
        for(let i=0;i<10;i++)for(let j=0;j<8;j++){
            box(g,(i+j)%2?0xb7aea1:0xddccad,i-4.5,-.025,j-3.5,.987,.051,.985)
            if(!h)box(g,houses[h].accent,i-4,.004,j-3,.151,.012,.151,pi/4)
        }
    }
    const surfaces=[]
    for(let i=0;i<4;i++){
        const a=i*pi/2,L=i%2?d:w,D=i%2?w:d
        let wall=group(g,-sin(a)*D*.5,0,-cos(a)*D*.5,a)
        surfaces.push(wall)
        box(wall,flat&&(i===1||i===0)?houses[h].paint:0xffebcc,0,height*.5,-.111,L+.17,height,.22)
        box(wall,flat?0x784736:houses[h].accent,0,flat?.079:.68,.013,L,flat?.156:1.36,.06)
        if(!flat)box(wall,0x423e44,0,1.365,.04,L,.062,.059)
        box(wall,ceramic,0,height-.1,.036,L,.18,.13)
        box(wall,0x422239,0,height-.21,.011,L,.025,.02)
        for(let k of [-1,1])box(wall,0xffe6c6,k*L*.495,1.67,.019,.082,3.34,.066)
        if(i!==3){
            let plate=group(wall,L*.38,0,.056)
            box(plate,ceramic,0,1.035,.015,.15,.15,.039)
            box(plate,0xa9a69a,0,1.035,.037,.086,.094,.021)
        }
    }
    const ceiling=box(g,0xfff0d7,0,height+.09,0,w,.175,d)
    // Let light from the roof bounce through the room, never through exterior walls.
    g.remove(ceiling);s.add(ceiling);ceiling.castShadow=false
    const light=new T.PointLight(0xffbf78,6.1,7,1.65)
    light.position.set(-1.6,2.4,-1.34);s.add(light)
    return {g,walls:surfaces}
}
function skyline(g,x,y,w,h,style){
    const a=group(g,x,y,.048)
    box(a,ink,0,0,.002,w+.22,h+.26,.12)
    face(a,apartmentView(style),0,0,.151,w,h)
    for(let i=0;i<3;i++)box(a,0x645856,0,-h/2+.011,.154+i*.056,w,.038,.023)
    for(let k of [-1,0,1])box(a,ceramic,w*k*.48,0,.218,.088,h+.05,.115)
    box(a,ceramic,0,h*.311,.221,w,.078,.115)
    box(a,ceramic,0,-h*.5,.26,w+.32,.114,.433)
    rod(a,brass,[-w*.7,h*.5+.18,.36],[w*.7,h*.5+.18,.36],.035)
    for(let k of [-1,1])for(let i=0;i<7;i++){
        tube(a,i%2?houses[style].accent:houses[style].paint,k*(w*.418+i*.093),-.253,.362+.019*cos(i),.079,h+.81,.087,8)
    }
    for(let i=0;i<12;i++)box(a,ceramic,(i-5.5)*.117,-h*.5-.391,.183,.099,.508,.141)
    pot(a,-w*.266,-h*.5+.061,.362,.67,0x984130,true)
}
function downLight(g,x,z,y,c=iron){
    tube(g,ink,x,(y+3.38)*.5,z,.014,3.38-y)
    tube(g,c,x,y,z,.092,.219,.291,12)
    tube(g,bulb,x,y-.111,z,.27,.028)
    ball(g,bulb,x,y-.153,z,.082)
}
function picture(g,x,y,w,h,style=0){
    const a=group(g,x,y,.086)
    box(a,walnut,0,0,0,w+.162,h+.16,.092)
    box(a,ceramic,0,0,.046,w+.094,h+.092,.04)
    box(a,style?0xa9c8b7:0xffd189,0,0,.083,w,h,.023)
    tube(a,style?bulb:0xec6639,-w*.188,h*.17,.119,w*.151,.02,w*.151,24,pi/2)
    for(let k of [-1,1]){
        let d=w*.46
        box(a,k<0?0x325974:0x568b89,k*w*.149,-h*.149,.154+k*.025,d,d,.021,0,0,pi/4)
    }
    box(a,0x253750,0,-h*.383,.217,w,h*.228,.044)
}
function entryDoor(g,x,n,color,flat=false){
    const a=group(g,x,0,.081)
    box(a,0x422e35,0,1.159,.008,1.45,2.32,.161)
    box(a,color,0,1.1,.095,1.28,2.2,.116)
    for(let k of [-1,1]){
        box(a,0x523337,.267*k,1.315,.153,.478,1.327,.025)
        box(a,color,.267*k,1.313,.166,.437,1.296,.027)
    }
    box(a,0x422e35,0,.336,.16,1.069,.416,.025)
    box(a,color,0,.336,.173,1.023,.375,.026)
    ball(a,brass,0,1.558,.186,.035)
    box(a,brass,.459,1.017,.233,.056,.231,.052)
    rod(a,brass,[.46,1.045,.256],[.282,1.045,.267],.023)
    if(!flat){
        label(a,String(n),0,1.856,.218,.421,.235,'#2c2332','#ffd784')
        box(a,ceramic,.898,1.39,.093,.132,.227,.05)
        ball(a,iron,.898,1.39,.129,.054)
        box(a,0x8f604f,0,.016,.646,1.38,.029,.745)
        for(let i=-4;i<=4;i++)box(a,0xb78a5a,i*.145,.033,.646,.028,.012,.632)
    }
}
function chair(g,x,z,a,c){
    let h=group(g,x,0,z,a)
    shadow(h,0,0,1.02,1.02)
    for(let k of [-1,1])for(let j of [-1,1])box(h,walnut,k*.215,.246,j*.217,.051,.492,.053)
    box(h,c,0,.495,0,.583,.112,.581)
    box(h,c,0,.768,.246,.558,.5,.067,0,.08)
}
function counter(g,x,w,style){
    box(g,style,x,.482,0,w,.97,.792)
    box(g,ceramic,x,.989,0,w+.035,.082,.862)
    for(let k of [-1,1]){
        box(g,linen,x+k*w*.245,.493,.422,w*.462,.793,.048)
        box(g,brass,x+k*.108,.74,.481,.027,.206,.044)
    }
}
function kitchen(root,x,z,angle,h){
    const g=group(root,x,0,z,angle)
    const a=houses[h].accent
    solid(g,-.53,0,4.34,.91)
    for(let i=0;i<3;i++){
        counter(g,-1.05+i*1.07,1.049,a)
        box(g,a,-1.05+i*1.07,2.185,-.133,1.044,.863,.491)
        for(let k of [-1,1]){
            box(g,0x193b43,-1.05+i*1.07+k*.246,2.123,.12,.464,.641,.045)
            box(g,a,-1.05+i*1.07+k*.246,2.123,.149,.436,.616,.026)
            box(g,brass,-1.05+i*1.07+k*.066,1.963,.182,.029,.141,.029)
        }
        box(g,bulb,-1.05+i*1.07,1.72,.046,.908,.027,.036)
    }
    box(g,iron,-1.073,1.036,.01,.758,.033,.544)
    for(let i of [-1,1])for(let j of [-1,1])tube(g,0x8597a8,-1.075+i*.177,1.059,.01+j*.123,.103,.015)
    tube(g,0xb53127,-1.24,1.165,.154,.174,.215)
    tube(g,iron,-1.24,1.284,.154,.179,.023)
    ball(g,ink,-1.24,1.321,.154,.04)
    box(g,0x465b63,0,1.034,.046,.678,.025,.43)
    box(g,0x89b3ab,0,1.05,.046,.563,.021,.344)
    rod(g,iron,[0,1.05,-.228],[0,1.387,-.228],.027)
    rod(g,iron,[0,1.387,-.228],[0,1.387,.009],.027)
    pot(g,1.24,1.032,0,.62,0x96402b)
    box(g,0xe3aa70,.726,1.058,.114,.439,.052,.393)
    for(let j=0;j<3;j++)ball(g,j===1?0x8fbb38:0xc2432c,.627+j*.092,1.142,.1+.08*sin(j*4),.072)
    box(g,0xe1e1dc,-2.14,1.116,0,1.031,2.233,.916)
    box(g,0x546579,-2.14,.799,.472,1.022,.035,.063)
    box(g,iron,-1.751,1.44,.489,.048,.669,.064)
    for(let i=0;i<4;i++)box(g,pick([0x337f78,0xf5c345,0xffefd8],i),-2.388+i*.135,1.74+.141*sin(i*7),.491,.108,.13,.021,0,0,i)
}
function sofa(g,x,z,a,c,trim){
    let h=group(g,x,0,z,a)
    solid(h,0,0,2.96,1.08)
    cushionSet(h,c)
}
function table(g,x,z,w,d,y,c){
    solid(g,x,z,w,d);shadow(g,x,z,w*1.59,d*1.62)
    for(let k of [-1,1])for(let j of [-1,1])box(g,walnut,x+k*(w*.5-.092),y*.5,z+j*(d*.5-.089),.078,y,.078)
    box(g,c,x,y-.057,z,w,.113,d)
}
function books(g,x,y,z,n){
    for(let i=0;i<n;i++){
        const d=.226+.101*(1+sin(i+z))
        box(g,pick([0x3c7581,0x71404f,0xe39c4f,0x702f2f,0x829482],i),x+i*.082,y+d*.5,z,.076,d,.213)
        box(g,brass,x+i*.082,y+d*.68,z+.11,.068,.015,.022)
    }
}
function bookcase(g,x,z,r,c){
    const a=group(g,x,0,z,r)
    solid(a,0,0,1.858,.52)
    box(a,walnut,0,1.338,-.196,1.818,2.667,.099)
    for(let i of [-1,1])box(a,c,i*.879,1.33,0,.088,2.656,.461)
    for(let i=0;i<6;i++)box(a,c,0,.115+i*.499,0,1.78,.054,.46)
    for(let i=0;i<5;i++){
        books(a,-.761,.143+i*.5,0,i%2?7:13)
        if(i%2)box(a,0xd3986c,.326,.288+i*.5,0,.641,.282,.346)
    }
    pot(a,.55,2.646,-.076,.69,ceramic)
}
function cups(g,x,y,z,c){
    tube(g,c,x,y+.08,z,.074,.16,.069)
    tube(g,0x633424,x,y+.162,z,.066,.007)
    for(let i of [-1,1])rod(g,c,[x+.066,y+.08+i*.054,z],[x+.129,y+.08+i*.039,z],.011)
    rod(g,c,[x+.129,y+.118,z],[x+.129,y+.041,z],.011)
}
function foyer(g,x,z,r){
    let a=group(g,x,0,z,r)
    solid(a,0,0,2.1,.612)
    box(a,walnut,0,1.66,0,1.99,.201,.09)
    for(let i=-2;i<=2;i++){
        ball(a,brass,i*.375,1.663,.088,.05)
        if(i%2){
            const coat=i>0?0xc64c34:0x244764
            tube(a,coat,i*.375,1.193,.153,.12,.819,.19,7)
            for(let k of [-1,1])rod(a,coat,[i*.375+k*.074,1.539,.135],[i*.375+k*.21,1.021,.239],.074)
        }
    }
    box(a,oak,0,.428,.114,1.832,.095,.493)
    for(let k of [-1,1]){
        box(a,walnut,k*.826,.221,.111,.066,.442,.414)
        for(let i of [0,1])ball(a,i?iron:0xcf5737,i*.691-.409+k*.106,.091,.178,.099,.098,.189)
    }
}
function clockFlat(g,w){
    // Retired watchmaker's flat. Warm kitchen and a collection of wall clocks.
    skyline(w[0],1.53,1.866,3.2,1.762,0)
    kitchen(g,-2.36,-4.455,0,0)
    table(g,-2.375,-2.168,2.04,1.035,.854,pine)
    chair(g,-2.531,-1.34,0,0x477370)
    chair(g,-3.775,-2.24,-pi/2,0x477370)
    solid(g,-2.531,-1.34,.62,.62);solid(g,-3.775,-2.24,.62,.62)
    tube(g,ceramic,-2.675,.878,-2.176,.286,.037)
    for(let j=0;j<7;j++)ball(g,j%3?0xf08d2f:0xa63727,-2.675+.153*cos(j*2.39),j===6?1.13:.986,-2.176+.151*sin(j*2.39),.104)
    cups(g,-1.812,.856,-2.08,0x1e8875)
    downLight(g,-2.375,-2.168,2.336,0x176669)
    downLight(g,1.508,1.288,2.763,0x963b2b)
    sofa(g,4.645,-1.624,-pi/2,0x176e69,0x44877c)
    rug(g,2.517,-1.35,3.664,3.61,0xa43e2d,0xf6c385)
    table(g,2.563,-1.636,1.133,1.763,.521,walnut)
    box(g,linen,2.454,.545,-1.347,.567,.041,.401,.23)
    box(g,0x2f5772,2.48,.57,-1.331,.579,.016,.395,.23)
    pot(g,2.479,.528,-2.063,.61,ceramic,true)
    pot(g,4.453,.007,-4.013,1.918,0xc35f35,true);solid(g,4.453,-4.013,.88,.88)
    bookcase(g,-5.074,.75,pi/2,oak)
    picture(w[1],-2.505,1.878,1.17,1.511)
    for(let j=0;j<3;j++)clock(w[3],.24+j*1.364,2.05+j%2*.173,.165,j===1?.622:.417)
    for(let j=0;j<2;j++)picture(w[2],-3.68+j*1.35,1.852,.988,1.383,j)
    foyer(g,-2.748,4.725,pi)
    entryDoor(w[2],0,'',0x8c4e3b,true)
    rug(g,0,3.68,1.746,1.442,0x234d57,0xddb174)
    for(let k of [-1,1]){
        let x=k*3.54
        solid(g,x,2.428,3.92,.17)
        box(g,0xedc092,x,1.68,2.428,3.917,3.36,.171)
        box(g,walnut,x,1.68,2.322,3.925,.084,.085)
        box(g,walnut,k*1.58,1.68,2.428,.103,3.36,.219)
    }
    let frame=group(g,3.37,0,2.53)
    picture(frame,0,1.738,1.74,1.664,1)
    let other=group(g,-3.48,0,2.53)
    clock(other,0,1.719,.06,.645)
}
function mailboxes(g,x,base,c){
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
        const a=group(g,x+(i-2)*.531,1.886-.36*j,.158)
        box(a,ink,0,0,0,.53,.355,.21)
        box(a,c,0,0,.109,.493,.33,.041)
        box(a,0x211d2b,0,.054,.14,.351,.042,.016)
        if((i*3+j)%5===0)box(a,0xffddb4,0,.034,.157,.296,.127,.013,.03,.19,.076)
        ball(a,brass,.163,-.079,.145,.024)
        box(a,0xe2dac0,-.094,-.056,.135,.156,.054,.009)
    }
}
function lift(g,h){
    const c=houses[h].accent
    box(g,ink,0,1.306,.107,2.638,2.612,.185)
    for(let k of [-1,1]){
        box(g,0x9ca5aa,k*.545,1.208,.239,1.067,2.416,.081)
        box(g,0x74818c,k*.521,1.239,.284,.037,2.34,.018)
        box(g,c,k*1.231,1.3,.296,.239,2.6,.184)
        box(g,brass,k*.894,1.361,.297,.073,1.745,.022)
    }
    label(g,'ЛИФТ',0,2.754,.264,1.684,.456,houses[h].hex,'#ffecb5')
    box(g,iron,1.585,1.29,.135,.252,.489,.141)
    tube(g,gold,1.585,1.315,.216,.072,.036,.072,16,pi/2)
    box(g,0x4c494d,0,.04,.353,2.35,.067,.527)
}
function clockHall(g,w,landing){
    for(const k of [-1,1]){
        pot(g,k*4.32,.003,-3.15,1.735,0xad5029,true);solid(g,k*4.32,-3.15,.88,.88)
        downLight(g,k*2.39,-1.23,2.71,0x1d6260)
        downLight(g,k*2.39,1.64,2.71,0x1d6260)
    }
    if(!landing){
        clock(w[0],-2.96,2.126,.21,.576)
        mailboxes(w[1],0,0,0x286564)
        picture(w[3],.53,1.996,1.351,1.791)
        let a=group(g,4.421,0,-.42,-pi/2)
        table(a,0,0,2.166,.578,.547,oak)
        box(a,oak,0,.848,-.237,2.191,.481,.081)
    }else{
        clock(w[1],-.71,2.072,.19,.613)
        picture(w[3],0,1.892,1.49,1.48,1)
    }
    rug(g,0,0,2.313,5.398,0x8e3727,0xf4bc75)
}
function riverFlat(g,w,personal=false){
    // Sound engineer's studio with two monitors, mixer, microphone, vinyl, acoustic foam.
    const foam=0x304559,blue=0x164475
    skyline(w[1],-1.446,1.836,3.396,1.961,1)
    skyline(w[1],2.652,1.836,2.411,1.961,1)
    box(g,foam,-1.23,1.651,-4.943,7.452,3.302,.083)
    for(let i=0;i<31;i++){
        const x=-4.792+i*.194
        box(g,i%7?0x22334b:0x425878,x,1.71,-4.825,.105,3.255,.122,pi/4)
    }
    for(let i of [-1,1])box(g,shine(0x67ede9),-1.511,1.766+i*1.234,-4.714,5.84,.041,.046)
    let rack=group(g,-1.51,0,-4.08)
    table(rack,0,0,4.92,1.109,.857,pine)
    if(!personal){
    for(let k of [-1,1]){
        const a=group(rack,k*.848,0,-.076,-k*.168)
        box(a,ink,0,1.184,0,.076,.523,.065)
        box(a,ink,0,1.527,.023,1.684,.946,.113)
        box(a,shine(0x193046),0,1.527,.094,1.611,.868,.019)
        for(let i=0;i<7;i++){
            const l=.81+sin(i+5*k)*.479
            box(a,shine(0x36536b),0,1.831-i*.104,.108,1.53,.081,.013)
            box(a,shine([0x4abdbc,0xd78abe,0xffb661][i%3]),-.735+l*.5,1.831-i*.104,.122,l,.068,.017)
        }
        box(a,bulb,.317,1.53,.14,.012,.82,.02)
        const x=k*2.045
        box(rack,ink,x,1.326,.024,.522,.901,.47)
        for(let i of [-1,1]){
            const d=i>0?.102:.197
            tube(rack,i>0?0x58718b:0xf9aa2c,x,1.35+i*.192,.295,d,.088,d,24,pi/2)
            tube(rack,ink,x,1.35+i*.192,.346,d*.438,.025,d*.45,16,pi/2)
        }
    }
    box(rack,iron,0,.916,.292,1.72,.128,.454)
    for(let j=0;j<20;j++){
        box(rack,ceramic,(j-9.5)*.081,.991,.348,.075,.046,.289)
        if(![2,6].includes(j%7))box(rack,ink,(j-9)*.081,1.023,.302,.042,.062,.157)
    }
    cups(rack,1.284,.858,.32,0xc8482c)
    rod(rack,iron,[-1.435,.896,.418],[-1.455,1.799,.435],.026)
    rod(rack,iron,[-1.455,1.799,.435],[-.858,1.415,.671],.029)
    ball(rack,0x596171,-.831,1.382,.657,.102,.164,.104)
    }
    let gamer=group(g,-1.531,0,-2.681)
    shadow(gamer,0,0,1.831,1.671)
    solid(gamer,0,0,.984,1.016)
    tube(gamer,ink,0,.344,0,.083,.615)
    for(let j=0;j<5;j++){
        const a=j*pi*.4,x=.444*sin(a),z=.444*cos(a)
        rod(gamer,ink,[0,.228,0],[x,.112,z],.05)
        ball(gamer,ink,x,.086,z,.088)
    }
    box(gamer,blue,0,.63,0,.758,.198,.743)
    box(gamer,blue,0,1.129,.324,.703,1.056,.183,0,.134)
    for(let k of [-1,1]){
        box(gamer,0x1bada8,k*.281,1.134,.416,.065,.981,.039,0,.134)
        box(gamer,ink,k*.39,.828,.012,.069,.349,.098)
        box(gamer,ink,k*.39,.997,.012,.123,.082,.54)
    }
    rug(g,-1.418,-2.727,4.656,3.366,0x435497,0x73ced0)
    // A small analogue recording desk with colour-coded faders.
    if(!personal){
    let consoleUnit=group(rack,-1.371,.889,.316)
    box(consoleUnit,iron,0,0,0,.721,.067,.384)
    for(let i=0;i<8;i++){
        const x=(i-3.5)*.084
        box(consoleUnit,ink,x,.038,.063,.029,.015,.19)
        box(consoleUnit,i%3?ceramic:0xdd6034,x,.051,.056+.073*sin(i*3.86),.054,.031,.038)
        tube(consoleUnit,i%2?0x59d3ba:0xe79133,x,.071,-.116,.027,.063,.028,8)
    }
    const sign=group(w[0],.997,2.4,.251)
    label(sign,'В ЭФИРЕ',0,0,.124,1.141,.288,'#942335','#fff0e8')
    }
    // Divider between work and sleep.
    for(let j=0;j<9;j++)box(g,oak,2.115,1.688,-4.872+j*.401,.194,3.366,.152,.193)
    solid(g,2.113,-3.208,.26,3.539)
    for(let k of [-1,1])box(g,iron,2.115,1.663+k*1.487,-3.222,.226,.103,3.529)
    solid(g,3.864,-3.285,2.316,3.303)
    box(g,ink,3.864,.289,-3.285,2.316,.519,3.303)
    box(g,0xeaf0e4,3.864,.597,-3.25,2.247,.27,3.217)
    box(g,0x294f80,3.864,.759,-2.813,2.34,.182,2.301)
    for(let j=0;j<5;j++)box(g,0x478f9a,3.864,.864,-2.583+j*.18,2.333,.023,.084)
    for(let k of [-1,1])box(g,ceramic,3.864+k*.527,.868,-4.266,.952,.256,.52,.082*k)
    picture(w[0],3.89,2.133,1.453,1.427,1)
    sofa(g,4.682,.806,-pi/2,blue,0x627bb6)
    bookcase(g,-4.997,1.645,pi/2,iron)
    kitchen(g,-2.473,4.487,pi,1)
    clock(w[2],2.532,2.857,.103,.38)
    entryDoor(w[2],0,'',blue,true)
    foyer(g,3.679,4.667,pi)
    for(let j=-1;j<2;j++){
        const u=.13+.293*j
        downLight(g,1.116+j*.714,.228,2.637+u*.749,0xed9b33)
        let x=2.541+j*.967
        box(w[3],ink,x,2.006,.153,.862,.862,.143)
        tube(w[3],0x101428,x,2.006,.252,.389,.038,.389,32,pi/2)
        tube(w[3],[0xf4974e,0x37bfb5,0xe03c6b][j+1],x,2.006,.288,.115,.038,.115,16,pi/2)
    }
    plantModel(g,-4.479,.025,-2.266,2.112);solid(g,-4.479,-2.266,.95,.94)
}
function riverHall(g,w,landing){
    for(let k of [-1,1]){
        const side=w[k>0?1:3]
        box(side,0x273b54,0,1.675,.057,7.918,3.35,.092)
        for(let j=0;j<30;j++)box(side,0x385877,-3.768+j*.262,1.669,.144,.143,3.336,.138)
        for(let i of [-1,1]){
            box(side,shine(0x92e6fb),i*2.552,1.656,.214,.073,3.291,.042)
            box(g,bulb,k*1.268,3.274,i*1.879,.132,.068,2.844)
        }
        if(k<0){
            label(side,'РЕЧНОЙ',0,2.166,.259,3.332,.837,'#213c53','#88eeff')
            label(side,'К В А Р Т А Л',0,1.553,.259,3.331,.433,'#213c53','#a3ccdd')
            box(g,iron,4.418,.363,0,1.084,.725,3.854)
            solid(g,4.418,0,1.084,3.854)
            for(let j=0;j<6;j++)pot(g,4.356,.734,-1.57+j*.615,1.224,iron)
        }else if(!landing)mailboxes(group(side,0,0,.181),0,0,0x576574)
        else picture(group(side,0,0,.158),0,1.86,1.796,1.575,1)
        for(let i=-1;i<=1;i++)box(g,houses[1].accent,k*(1.73+.119*i),.011,0,.043,.012,7.756)
    }
    if(!landing)label(w[0],'18',-2.793,1.961,.11,1.167,1.242,'#1d4058','#78f9fb')
}
function bouquet(g,x,y,z,c,s=1){
    const a=group(g,x,y,z)
    a.scale.setScalar(s)
    tube(a,c,0,.142,0,.158,.284,.126)
    tube(a,c,0,.327,0,.082,.133,.16)
    tube(a,c,0,.419,0,.109,.067,.088)
    for(let i=0;i<8;i++){
        const d=.193*sin(i*2.39),e=.191*cos(i*2.39),h=.631+.102*sin(i*1.791)
        rod(a,0x53813a,[0,.337,0],[d,h,e],.011)
        const m=[0xd74555,0xed9b33,0xea747a,0xffccb9][i%4]
        for(let j=0;j<5;j++)ball(a,m,d+.054*sin(j*1.257),h,e+.054*cos(j*1.257),.048,.072,.054,0)
        ball(a,0xfbe266,d,h+.031,e,.043)
    }
}
function gardenFlat(g,w,personal=false){
    const leaf=0x34604b,berry=0x88405c
    skyline(w[0],-2.418,1.876,3.985,1.776,2)
    skyline(w[3],2.549,1.849,2.786,1.919,2)
    kitchen(g,2.501,-4.421,0,2)
    // Florist's workbench, shears, tied bouquets and paper.
    table(g,-2.841,-2.733,3.905,1.191,.943,oak)
    for(let i=0;i<7;i++){
        box(g,pick([0x813941,0xeabe89,0xe6b9b9],i),-3.548,1.021,-3.117+i*.139,.898,.139,.108)
    }
    bouquet(g,-4.357,.944,-2.786,0x99acbe,1.252)
    bouquet(g,-2.376,.944,-2.783,0x984266,1.633)
    box(g,linen,-1.529,.952,-2.644,.833,.022,.576,.117)
    for(let k of [-1,1]){
        const ring=shapes.shear??=new T.TorusGeometry(.062,.014,5,12)
        shape(g,ring,0xad3142,-1.776,.991,-2.631+k*.072,1,1,1,0,pi/2)
        rod(g,0x647987,[-1.714,.991,-2.631+k*.065],[-1.308,.993,-2.631-k*.093],.014)
    }
    for(let j=0;j<4;j++)for(let i=0;i<2;i++){
        const z=1.996-j*1.23
        if(!i){box(g,leaf,-5.066,.432,z,.746,.854,1.234);solid(g,-5.066,z,.749,1.23)}
        else if(personal)plantModel(g,-5.012,.862,z,1.342+(j%2)*.421)
        else pot(g,-5.066,.862,z,1.668+(j%2)*.533,j%2?ceramic:0x9c533e,true)
    }
    for(let i=0;i<6;i++){
        let x=-4.15+.559*i,y=2.686+.157*cos(i*1.511)
        rod(g,walnut,[x,3.33,-1.711],[x,y,-1.711],.017)
        for(let j=0;j<4;j++)ball(g,pick([0xe3955b,0xb64c57,0xdac27e],i),x+.078*sin(j*1.56),y-.062,-1.71+.078*cos(j*1.56),.078,.119,.076,0)
    }
    rug(g,.424,-.857,3.459,4.426,0xc97961,0xfce7ae)
    sofa(g,4.625,.3,-pi/2,berry,0xc97484)
    table(g,2.859,.301,1.132,1.774,.549,pine)
    bouquet(g,2.947,.549,.025,0xd19c44,.853)
    cups(g,2.667,.55,.72,leaf)
    box(g,ceramic,3.11,.576,.869,.432,.051,.445,-.311)
    bookcase(g,-4.076,4.696,pi,leaf)
    entryDoor(w[2],0,'',berry,true)
    foyer(g,2.905,4.715,pi)
    picture(w[2],2.002,1.775,1.443,1.447)
    for(let k=-1;k<=1;k++){
        if(k!==1)picture(w[3],-.345+k*1.596,1.878,1.243,1.452,k)
        downLight(g,1.453*k,-.9+1.328*sin(k*2),2.659,k?leaf:berry)
    }
    // Freestanding partition with timber lattice and training vines.
    const a=group(g,-3.392,0,2.921)
    box(a,walnut,0,.273,0,3.135,.529,.49)
    solid(a,0,0,3.14,.55)
    for(let j=-4;j<=4;j++)box(a,pine,j*.374,1.711,0,.069,2.522,.072)
    for(let j=0;j<7;j++)box(a,pine,0,.631+j*.384,0,3.072,.062,.073)
    for(let k=0;k<19;k++){
        const x=-1.342+k*.152,y=1.764+cos(k*.351)
        ball(a,k%2?0x28795b:0x76a043,x,y,.095,.134,.206,.068,0).rotation.z=k*.664
        if(k%2===0)ball(a,0xf29289,x,y+.095,.174,.086)
    }
}
function gardenHall(g,w,landing){
    for(let k of [-1,1]){
        const side=w[k>0?1:3]
        if(k===1&&!landing)mailboxes(side,0,0,0x984659)
        else picture(side,0,1.941,1.561,1.664,k===1)
        for(let j of [-1,1]){
            const a=group(g,k*3.894,0,j*2.333)
            box(a,walnut,0,.346,0,1.058,.682,1.018)
            box(a,oak,0,.709,0,1.177,.095,1.141)
            solid(a,0,0,1.17,1.14)
            if(k===j)bouquet(a,0,.76,0,0xeaa36e,1.611)
            else pot(a,0,.76,0,1.779,0x743c4c,true)
            downLight(g,k*2.444,j*1.883,2.755,0x7d3142)
        }
        for(let i=0;i<8;i++)box(g,0x576451,k*2.891,.005,i-3.5,.484,.012,.484,pi/4)
    }
    rug(g,0,-.04,3.661,4.821,0x3e7054,0xfec686)
    if(!landing){
        clock(w[0],-2.606,2.08,.136,.469)
        label(w[0],'САДОВАЯ',2.763,2.006,.143,1.912,.482,'#752f42','#ffe6c1')
        label(w[0],'3',2.763,1.417,.143,.594,.602,'#752f42','#ffe6c1')
    }
}

// Every customer is a dressed character with an individual pose, including at the doorway.
function person(root,index,angry=false){
    const outdoor=root===world,id=[9,7,8][index]
    const a=extra(outdoor?'broker':'client',outdoor?6:id)
    const base=group(root)
    base.add(a.o)
    shadow(base,0,0,1.3,.81)
    base.userData.pose={a,angry,outdoor}
    animatePerson(base,0,player)
    return base
}
function animatePerson(o,t,p){
    const {a,angry,outdoor}=o.userData.pose
    const d=dist(p,o.position)
    o.visible=!outdoor||d<62
    if(!o.visible)return
    o.rotation.y=Math.atan2(p.x-o.position.x,p.z-o.position.z)
    const talking=!outdoor&&(screen==='client'||d<2.6)
    const pose=angry?(sin(2*t)>-.42?'explain':'point'):talking?'explain':outdoor&&d<7?'wave':'idle'
    perform(a,t,pose,talking,.067*sin(t),0,angry?.104:.02,angry?0:talking?.66:.18)
}

const drivers=[]
let rider,bars,parked
function tree(...params){streetTree(...params)}
function streetLamp(...params){avenueLamp(...params)}
function bench(...params){avenueSeat(...params)}
function sadovayaBlock(){
    // A public flower garden across from the florist on Sadovaya.
    let g=group(world,-32,.04,42.4);g.scale.setScalar(.68)
    box(g,0x9c9b5b,0,.111,0,43.626,.059,43.628)
    for(let k of [-1,1])for(let n of [-1,1]){
        let a=group(g,k*12,0,n*12)
        for(let l of [-1,1]){
            tree(a,l*4.397,n*4.871,.957+rand()*.384,l===k)
            solid(a,l*4.397,n*4.871,.48,.48)
        }
        let x=k*5.79
        for(let b=0;b<3;b++){
            const t=group(a,x-k*b*1.244,0,-n*4.971)
            box(t,0xbe8965,0,.338,0,1.244,.446,5.149)
            box(t,0x703f3a,0,.577,0,1.179,.122,5.059)
            solid(t,0,0,1.239,5.142)
            for(let i=0;i<16;i++){
                let u=sin(i*1.768)*.263,v=(i-7.5)*.303
                ball(t,0x5a8135,u,.799,v,.364,.318,.389,0)
                ball(t,[0xef8d34,0xd6445a,0xf5c1a6][b],u,1.066,v,.204,.174,.198,0)
            }
        }
        bench(a,-k*7.921,-n*1.566,-k*pi/2)
        streetLamp(a,-k*8.116,-n*3.823,k*pi/2)
        for(let i=0;i<9;i++){
            const x=k*(rand()*12-5),z=n*(rand()*7)
            ball(a,i%2?0x5d7b42:0x84a32d,x,.317,z,.719,.557,.584,0)
        }
    }
    for(let i=0;i<2;i++){
        let a=group(g,0,0,0,i*pi/2)
        box(a,0xdbbc91,0,.136,0,5.77,.029,44)
        for(let k of [-1,1])box(a,0xeacdac,k*2.888,.17,0,.136,.096,43.966)
    }
    // Tiled fountain with a bronze, tiered centre.
    tube(g,0xe3c7ac,0,.363,0,4.275,.634,4.47,32)
    tube(g,0x55afb6,0,.684,0,3.909,.054,3.909,32)
    for(let j=0;j<20;j++){
        const a=j*pi*.1
        box(g,0xd6ae87,sin(a)*4.114,.793,cos(a)*4.114,1.282,.215,.469,a)
        if(j%2===0)rod(g,shine(0x9edce4),[0,2.786,0],[sin(a)*2.153,.793,cos(a)*2.153],.02,.049)
    }
    tube(g,0x265765,0,1.636,0,.249,2.233,.518)
    tube(g,0x407874,0,2.176,0,1.514,.421,.552,24)
    tube(g,0x83d5de,0,2.393,0,1.412,.041,1.412,24)
    ball(g,brass,0,3,0,.384)
    solid(g,0,0,7.597,7.597)
    bake(g)
}
function eveningSky(){
    const dome=new T.Mesh(new T.SphereGeometry(974,56,30),goldenHour(world))
    dome.renderOrder=10;world.add(dome);world.userData.dome=dome
    // Keep the original seed sequence for the road layout, trees and vehicle placement.
    for(let i=0;i<60;i++){
        rand()
        const h=17+rand()*46
        for(let l=0;l<h/4-1;l++)rand()
    }
}
function roads(){asphalt(world)}
function residence(id,h=houses[id]){
    const g=group(world,h.x,.097,h.z,h.yaw)
    ;[clockHouse,riverHouse,gardenHouse][id](g,h)
    solid(g,0,-9,43.76,20.291)
    for(let k of [-1,1]){
        // Leave the entire approach and entrance free for the scooter.
        if(id===2)solid(g,k*9.826,3.02,7.76,.975)
        if(id===1)solid(g,k*12,2.051,13.4,1.133)
        if(id===0)solid(g,k*12.96,2.232,13.14,.824)
        tree(g,k*19.1,4.608,1.18,id===0)
        solid(g,k*19.1,4.608,.522,.528)
        tree(g,k*23.489,-4.084,1.584,id===1)
        tree(g,k*23.912,-11.656,1.342,id===2)
        box(g,0x826557,k*23.579,.144,-10.131,2.132,.247,21.173)
        for(let i=0;i<6;i++)ball(g,0x70863a,k*23.659,.826,-2-i*3.1,1.442,1.227,1.626,0)
    }
    for(let k of [-1,1]){
        box(g,bulb,2.77*k,.035,5.447,.146,.017,3.911)
        for(let l of [-1,1])box(g,bulb,k*2.293,.035,5.447+l*1.906,1.012,.018,.104)
        box(g,0xc96a32,k*3.029,.412,5.535,.131,.816,.131)
        box(g,bulb,k*3.029,.602,5.535,.142,.126,.142)
    }
    if(id===1)solid(g,9.79,4,3.035,1.374)
    if(id===2){
        for(let k of [-1,1]){
            label(g,'САДОВАЯ',k*14,4.097,.478,2.551,.617,'#742b41','#fff6c4')
            box(g,0x25535a,k*2.35,2.083,5.111,.087,4.166,.094)
            for(let i=0;i<10;i++){
                const x=k*(2.35+i*1.73),y=4.097-.773*sin(i*pi/9)
                if(i!==9)rod(g,iron,[x,y,5.11],[x+k*1.73,4.097-.773*sin((i+1)*pi/9),5.11],.018)
                rod(g,ink,[x,y,5.11],[x,y-.221,5.11],.014)
                ball(g,i%2?gold:bulb,x,y-.288,5.11,.095,.126,.095)
            }
        }
    }
    bake(g)
}
function commercial(i,j,index){
    const block=group(world,i,0,j)
    const c=pick([0xcf7454,0x8997a6,0xc0ad8e,0x4a777b,0xb37560,0xe3aa58],index)
    const businesses=['КИНО','ПАССАЖ','ВОКЗАЛ','ПОЧТА','БИБЛИОТЕКА','ПЛАЗА','ОФИСЫ','АРЕНА','ПЕКАРНЯ','МАЯК']
    let levels=3+index%4,w=33
    if(abs(i)>64||abs(j)>64)levels+=2
    const gallery=i===-377&&j===-296
    if(gallery)box(block,c,0,levels*1.6+1.6,0,w,levels*3.2-3.2,w)
    else box(block,c,0,levels*1.6,0,w,levels*3.2,w)
    box(block,iron,0,levels*3.2+.22,0,w+.57,.511,w+.57)
    if(index%3)for(let k of [-1,1])box(block,0x687683,k*6,levels*3.2+1.411,2,6,2.822,9.3)
    solid(block,0,0,w+.91,w+.91)
    roofLine(block,w,w,levels*3.2+.445,index%3)
    for(let n=0;n<4;n++){
        const side=group(block,0,0,0,n*pi/2)
        const showroom=gallery&&n===0
        if(showroom)cladding(side,c,w,3.2*(levels-1),w/2+.011,index%3===0,0,levels*1.6+1.6)
        else cladding(side,c,w,3.2*levels,w/2+.011,index%3===0)
        buildingFace(side,w*.5+.011,levels*3.2,w,index%3,3.517,levels,3.2,1.68,index+n)
        shopfront(side,17.047,2.75)
        fitting(side,'portico',0,.086,17.102,.984,.991,.831)
        for(let k of [-1,1]){
            for(let u=0;u<4;u++)box(side,0x445462,k*(1.71+3.517*u),1.612,16.811,.153,2.988,.205)
            for(let u=0;u<3;u++)box(side,shine(0xffdeb4),k*(u*1.66+.8),2.818,18,1.091,.027,.093)
            box(side,0x273c51,k*15.815,1.625,17.115,.388,2.671,.176)
            box(side,shine(0xffd298),k*15.815,1.625,17.215,.147,2.396,.061)
        }
        if(!showroom)box(side,ink,0,1.677,w/2+.065,w,.07+3.269,.159)
        for(let f=0;f<levels;f++){

            box(side,linen,0,f*3.2+3.198,w/2+.224,w+.45,.219,.623)
            for(let u=-4;u<=4;u++){
                const x=u*3.517,y=f*3.2+1.68
                if(showroom&&!f&&u){
                    for(let k of [-1,1])box(side,0x263a42,x+1.685*k,1.633,16.765,.164,2.998,.219)
                    box(side,0x454947,x,2.978,16.79,3.41,.148,.176)
                    box(side,0x454947,x,.285,16.776,3.41,.16,.163)
                    continue
                }
                glassFront(side,x,y,w/2+.282,2.719,f?1.77:2.774,(u*f+index-u+n*3)%6===1,!f)
                if(f)box(side,0xcacbc1,x,y-.911,w/2+.188,2.83,.106,.47)
                box(side,0x9ca49d,x,y,w/2+.315,.078,f?1.845:2.818,.083)
            }
        }
        for(let k of [-1,1]){
            box(side,0xe3cbaa,k*15.818,levels*1.6,w/2+.226,.757,3.2*levels,.656)
            tree(side,k*11,19.386,.973+rand()*.377,index%4===0)
            solid(side,k*11,19.386,.53,.53)
            bench(side,k*6.765,19.474)
        }
        box(side,pick([0x9c4349,0x116663,0x968749],index),0,3.061,w/2+.983,12,.44,2.115)
        label(side,({'-377,-296':'АВТОСАЛОН','32,32':'ДО ДВЕРИ'})[[i,j]]||pick(businesses,index),0,3.308,w/2+2.068,8.48,1.187,'#23384a','#fff2c6')
        for(let k of [-1,1])box(side,0x567b93,k*.692,1.352,16.914,1.343,2.63,.233)
    }
    if(index%3)streetAnchor(block,'roof',6,levels*3.2+2.826,1)
    if(index%3)streetAnchor(block,'roof',-6,levels*3.2+2.826,3)
    bake(block)
    if(gallery)displayHall(block)
    block.userData.store=true
}
// One Blender body and one paint for the whole trip. Wheels share one draw per car.
const cityWheelPose=new T.Object3D(),trafficFades=new Map()
function rollCityCar(car){
    if(car.lastRoll===car.travel)return
    car.lastRoll=car.travel
    for(const [i,[x,y,r]] of car.mounts.entries()){
        cityWheelPose.position.set(x,r,-y)
        cityWheelPose.rotation.set((x<0?1:-1)*car.travel/r,x<0?pi:0,0,'YXZ')
        cityWheelPose.scale.setScalar(r/.34)
        cityWheelPose.updateMatrix()
        car.axles.setMatrixAt(i,cityWheelPose.matrix)
    }
    car.axles.instanceMatrix.needsUpdate=true
}
function movingCar(parent,type,tint){
    const paint=paintMetal(false),glass=paintMetal(false,true)
    const body=shape(parent,detailedCart(type,tint),[paint,glass],0,0,0,1,1,1)
    body.receiveShadow=true
    const mounts=coachwork[type][3]
    const axles=new T.InstancedMesh(detailedCart('rim'+type,0xffffff),paint,mounts.length)
    axles.instanceMatrix.setUsage(T.DynamicDrawUsage)
    axles.receiveShadow=true
    parent.add(axles)
    registration(type,parent)
    shadow(parent,0,0,3.98,type==='Van'?8.1:6.7,.018)
    parent.traverse(node=>node.castShadow=false)
    const car={body,axles,mounts,travel:0,faded:false}
    rollCityCar(car)
    return car
}
// A vehicle blocking the scooter camera should become translucent without changing its
// geometry or the shared paint on any other vehicle. Restore it when leaving the job.
function fadedFinish(original){
    if(trafficFades.has(original))return trafficFades.get(original)
    const faded=original.clone()
    faded.onBeforeCompile=original.onBeforeCompile
    faded.customProgramCacheKey=original.customProgramCacheKey
    faded.opacity=original.opacity*.117;faded.transparent=true;faded.depthWrite=false
    trafficFades.set(original,faded)
    return faded
}
function fadeCityCar(driver,enabled){
    const car=driver.car
    if(car.faded===enabled)return
    car.faded=enabled
    for(const child of driver.o.children){
        if(!child.isMesh)continue
        const original=child.userData.opaque??=child.material
        child.material=enabled?(Array.isArray(original)?original.map(fadedFinish):fadedFinish(original)):original
    }
}
function instantiateCars(){
    const loop=ringTraffic(),circuits=trafficLoops()
    for(let i=0;i<82;i++){
        const type=pick(['Sedan','SUV','Sedan','Van','SUV'],i),a=group(world)
        const tint=pick([0xe0942e,0x43728d,0xc6382e,0xffdba5,0xaab5bd,0x403f58,0xdf753a],i)
        const van=type==='Van',car=movingCar(a,type,tint)
        if(i>=77){
            drivers.push({o:a,type,tint,car,path:loop,sign:-1,cx:0,cz:0,d:(i-77+.37)/5,len:loop.getLength(),speed:8.25,half:van?2.894:2.246})
            continue
        }
        const id=i%circuits.length,path=circuits[id],count=ceil((77-id)/circuits.length)
        drivers.push({o:a,type,tint,car,path,sign:-1,cx:0,cz:0,d:(floor(i/circuits.length)+.163+id*.41)%count/count,len:path.getLength(),speed:id<4?6.1:id===7?10.3:8.1,half:van?2.894:2.246})
    }
}
const trafficPos=v3(),trafficAhead=v3()
function trafficTick(dt){
    world.userData.impacts?.tick(dt)
    world.userData.pedestrians?.tick(dt,player)
    districtTick(player)
    const p=player
    for(const a of drivers){
        const {path,sign,o}=a,b=o.position,dx=p.x-b.x,dz=p.z-b.z
        const sy=sin(o.rotation.y),cy=cos(o.rotation.y)
        const forward=-sy*dx-cy*dz,lateral=abs(cy*dx-sy*dz)
        const yieldTo=forward>0&&forward<a.half+(p.auto?5.7:3)&&lateral<(p.auto?2.36:1.53)
        const moving=!yieldTo||!p.auto&&abs(p.v)>3
        a.stopped=!moving
        if(moving||a.bump){
            if(moving)a.d=(a.d-sign*dt*a.speed/a.len+1)%1
            const q=path.getPoint(a.d,trafficPos),next=path.getPoint((a.d-sign*.001+1)%1,trafficAhead)
            const heading=Math.atan2(q.x-next.x,q.z-next.z)
            if(a.bump)moveDeflectedCar(a,world,q,heading,dt)
            else{o.position.set(q.x+a.cx,.018,q.z+a.cz);o.rotation.y=heading}
        }
        const range2=(p.x-b.x)**2+(p.z-b.z)**2
        o.matrixWorldAutoUpdate=o.visible=range2<215*215
        if(moving)a.car.travel+=dt*a.speed
        if(o.visible)rollCityCar(a.car)
        if(a.car.faded&&jobMode!=='courier')fadeCityCar(a,false)
    }
}
function makeCity(){
    world=scene(false)
    seed=17
    eveningSky();roads();sadovayaBlock()
    for(let i=0;i<3;i++)residence(i)
    for(const [x,z,i] of [[32,32,2],[32,-32,0],[-96,32,6],[96,-32,7],[-32,-96,4],[-32,96,3],[32,96,8],[-96,-96,0],[96,96,5],[96,-96,6],[-96,96,9]])commercial(x,z,i)
    commercial(-377,-296,7)
    instantiateCars();scooter();extensions()
}

function displayHall(block){
    const fittings=group(block)
    const pane=reflectExterior(canvasMat(16,16,c=>{c.fillStyle='#192837';c.fillRect(0,0,16,16)}))
    pane.transparent=true;pane.opacity=.179;pane.depthWrite=false
    box(fittings,0x343b40,0,1.592,9.917,33,3.196,.408)
    box(fittings,0x909491,0,.142,13.418,33,.167,6.852)
    box(fittings,0x31393f,0,3.06,13.432,33,.206,6.923)
    for(let k of [-1,1]){
        for(let i=0;i<2;i++){
            const x=(5.312+i*6.92)*k,model=models[k>0?i+6:11-i*2]
            let car=sedan(model.kind,model.color,true)
            car.o.position.set(x,.236,13.51);car.o.rotation.y=k*(i?.951:1.381)
            car.o.traverse(m=>{m.castShadow=false})
            block.add(car.o)
            for(let u of [-1,1]){
                box(fittings,shine(0xffefd7),x,2.938,13.7+u*1.26,5.51,.055,.121)
                box(fittings,shine(0xdfefff),x+2.663*u,1.64,10.168,.071,2.534,.038)
            }
            label(fittings,model.title.toUpperCase(),x,2.323,10.143,2.03,.451,'#313b40','#ffe7bc')
        }
        for(let j=1;j<=4;j++){
            const glass=face(block,pane,j*3.517*k,1.615,16.842,3.428,2.765)
            glass.renderOrder=5
        }
        box(fittings,0x3e4543,k*16.088,1.64,16.73,.913,3.2,.3)
        box(fittings,0x27323b,k*1.709,1.524,13.312,.29,3.03,6.796)
    }
    bake(fittings)
}

let broker
const stockGeometry={},districts=[],outerRoads=[],humanModels={}
function sedan(kind,tint,studio=false){
    const o=new T.Group(),shell=group(o),wheels=[]
    const s=detailedCart(kind,tint)
    const coat=paintMetal(studio)
    const part=shape(shell,s,[coat,paintMetal(studio,true)],0,0,0,1,1,1)
    part.receiveShadow=true
    registration(kind,shell)
    const wheel=detailedCart('rim'+kind,0xffffff)
    for(const [x,z,r] of coachwork[kind][3]){
        const hub=group(o,x,r,-z),rim=shape(hub,wheel,coat,0,0,0,r/.34,r/.34,r/.34,x<0?pi:0)
        wheels.push({hub,rim,r,front:z>0})
    }
    for(const [x,z,r] of coachwork[kind][3]){
        const contact=face(o,ao,x,.009,-z,.65,.757,0,-pi/2)
        contact.renderOrder=3
    }
    shadow(o,0,0,3.98,kind==='Van'?8.1:6.7,.018)
    shadow(o,0,0,2.64,kind==='Van'?6.89:5.7,.022)
    return {o,shell,wheels}
}
function extensions(){
    const templates=new Map(),field=group(world)
    box(field,0x829662,0,-.52,0,2000,.55,2000)
    box(field,0x49859a,471,-.166,-155,402,.125,1510)
    for(let i=-41;i<=16;i++){
        box(field,iron,265,.602,i*16,.14,.12,16)
        for(let l=-1;l<=1;l++)box(field,iron,265,.27,i*16+l*5.333,.12,.87,.12)
        for(let j=0;j<5;j++)box(field,0xe2cabc,276+rand()*83,-.081,i*16+rand()*16,.7+rand(),.014,1+rand()*5)
        if(i%2===0)ball(field,0x7d8960,-682,2,i*18,53,18+rand()*32,51,1)
    }
    for(let i=-37;i<=16;i+=2)ball(field,0x7c8257,i*18,-1,-710,45,20+rand()*34,49,1)
    for(let k of [-1,1])for(let i=-38;i<17;i++){
        const x=i*16
        if(k>0&&[0,-12,12].includes(i))continue
        box(field,0x8d9c7d,x,.06,k>0?264:-650,16.02,.139,6)
        box(field,0x788087,x,.595,k>0?264:-650,16.1,.348,.22)
        for(let j of [-1,1])box(field,0x485261,x+4*j,.32,k>0?264:-650,.16,.699,.17)
    }
    for(let i=-40;i<=16;i++){
        box(field,0x788087,-610,.595,i*16,.22,.348,16.1)
        for(let j of [-1,1])box(field,0x485261,-610,.32,i*16+4*j,.16,.699,.17)
    }
    bake(field)
    function makeBlock(style){
        if(templates.has(style))return templates.get(style)
        let g=new T.Group()
        if(style<=2){
            const wall=[0xca896d,0x899daa,0xefaf60][style],floors=[4,7,5][style]
            box(g,wall,0,1.59*floors,0,31.8,3.18*floors,31.8)
            box(g,iron,0,3.18*floors,0,32.33,.512,32.33)
            roofLine(g,32.2,32.2,3.18*floors+.25,style)
            if(style)box(g,iron,-4,3.18*floors+1.23,-4,9,2.56,6)
            for(let k=0;k<4;k++){
                const f=group(g,0,0,0,k*pi/2)
                cladding(f,wall,31.8,3.18*floors,15.913,style===0)
                buildingFace(f,15.913,floors*3.18,31.8,style,3.42,floors,3.18,1.83,k+style)
                shopfront(f,16.441,4.73)
                fitting(f,'portico',0,.06,16.458,1.629,1.018,.857)
                box(f,0x363c47,0,2.716,16.849,7.732,.119,2.113)
                for(let k of [-1,1])box(f,0x394756,k*14.959,1.59*floors,16.022,.298,3.18*floors,.328)
                for(let h=0;h<floors;h++){
                    box(f,0xf2d6ac,0,h*3.18+.28,15.955,32.17,.169,.294)
                    for(let n=-4;n<=4;n++){
                        let x=n*3.42
                        glassFront(f,x,h*3.18+1.83,16.027,2.43,1.887,(n*h+k+style)%7===0,!h&&style!==1)
                        box(f,0xe3d3bd,x,h*3.18+1.83,16.033,.085,1.89,.081)
                    }
                }
                box(f,iron,0,1.641,16.18,7.38,3.281,.341)
                for(let n of [-1,1])box(f,0x578894,1.189*n,1.412,16.377,2.289,2.811,.094)
                label(f,['КНИГИ','АТЕЛЬЕ','КАФЕ'][style],0,3.364,16.513,7.63,1.251,'#234055','#fff5cd')
            }
        }else if(style===3){
            box(g,0x41586b,0,3.1,0,32,6.2,32)
            for(let j=0;j<4;j++){
                const a=group(g,0,0,0,j*pi/2)
                cladding(a,0x41586b,32,6.2,16.011)
                for(let k=-1;k<=1;k++){
                    box(a,0xc2bbb0,k*9.2,2.63,16.06,7.82,5.25,.211)
                    glassFront(a,k*9.2,3.448,16.221,7.16,.486)
                    for(let n=-2;n<=2;n++)box(a,0x3c4d58,k*9.2+n*1.228,3.443,16.263,.113,.511,.071)
                    for(let i=1;i<=7;i++)box(a,0x627484,k*9.2,i*.63,16.191,7.82,.044,.043)
                }
                for(const k of [-1,1])fitting(a,'condenser',4.653*k,3.82,16.213)
                box(a,0xffaf47,0,5.81,16.25,32.52,.411,.28)
            }
            for(let j of [-1,1])tube(g,iron,9*j,9,6,.82,18,.566,12)
        }
        solid(g,0,0,32.72,32.72)
        bake(g);templates.set(style,g);return g
    }
    residence(1,{...houses[1],street:'Речная, 16',number:'16',x:182,z:-133,yaw:0})
    residence(2,{...houses[2],street:'Зелёный бульвар, 3',x:-160,z:210,yaw:pi})
    for(const [i,j,style] of cityLots){
        const block=makeBlock(style),g=block.clone()
        g.position.set(i,0,j);world.add(g)
        for(const [x,z,w,d] of block.userData.walls)world.userData.walls.push([i+x,j+z,w,d])
        districts.push(g)
    }
    broker=person(world,2,false);broker.position.set(216.5,.131,22.4)
    solid(world,216.5,22.4,.7,.56)
    for(let i=0;i<3;i++){
        let a=sedan(models[3+i].kind,models[3+i].color)
        a.o.position.set(-377+[-10,7,12][i],.128,-274.8);a.o.rotation.y=-2.1;world.add(a.o)
        solid(world,a.o.position.x,-9.6,4.85,3.4)
    }
}
function districtTick(p){
    // Re-enable each group before its first visible frame, including after a taxi trip.
    for(const g of world.userData.south||[])g.matrixWorldAutoUpdate=g.visible=p.z>20
    for(const g of districts)g.matrixWorldAutoUpdate=g.visible=(p.x-g.position.x)**2+(p.z-g.position.z)**2<225**2
    const stores=world.userData.shops??=world.children.filter(g=>g.userData.store)
    for(const g of stores)g.matrixWorldAutoUpdate=g.visible=(p.x-g.position.x)**2+(p.z-g.position.z)**2<(g.userData.commerce?120:225)**2
    for(const g of outerRoads)g.matrixWorldAutoUpdate=g.visible=(p.x-g.position.x)**2+(p.z-g.position.z)**2<246**2
    if(broker)animatePerson(broker,performance.now()*.001,p)
    world.userData.dome.position.set(p.x,0,p.z)
}

// Vertex finish comes from Blender material indices. Keep glass, trim and paint in one draw.
const metallicLookup=[
 [.55,.265,.88,0],[.51,.241,.88,0],[.51,.241,.88,0],[.56,.33,.32,0],
 [.03,.56,.05,0],[.43,.37,.11,0],[0,.69,0,0],[.79,.325,.23,0],
 [.93,.163,.41,0],[.36,.108,1,0],[.14,.322,.52,0],[.26,.27,.54,.24],
 [.06,.21,.6,2.4],[.16,.19,.61,.8],[.31,.18,.51,.71],[.38,.26,.38,0],[.045,.44,.085,0],[.14,.12,.43,0],[.59,.25,.27,0]]
const currentMaterials=new Map()
const finishes8={}
function paintMetal(studio=false,glazed=false){
    const key='car21-'+studio+'-'+glazed
    if(finishes8[key])return finishes8[key]
    // Diffuse paint with baked occlusion, a soft sky tint and real brake lights.
    // No cubemap lookups or per-pixel search for reflected buildings.
    const material=new T.MeshLambertMaterial({vertexColors:true,transparent:glazed,depthWrite:!glazed,side:T.DoubleSide,forceSinglePass:true})
    material.customProgramCacheKey=()=>key
    material.onBeforeCompile=shader=>{
        if(!studio)shader.uniforms.streetField=streetLightField
        shader.uniforms.vehiclePose=carImage
        shader.uniforms.stopping=stopLamp
        const varying='varying vec4 vTrim;varying vec3 vBodyPos,vLocation;\n'
        shader.vertexShader='attribute vec4 finish;'+varying+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n vTrim=finish; vBodyPos=position;vLocation=(modelMatrix*vec4(position,1.)).xyz;')
        shader.fragmentShader='uniform sampler2D streetField;uniform vec4 vehiclePose;uniform float stopping;\n'+varying+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 upNormal=inverseTransformDirection(normal,viewMatrix);
            float sky=smoothstep(-.52,.91,upNormal.y);
            ${glazed?`
            float angle=1.-abs(dot(normalize(cameraPosition-vLocation),upNormal));
            vec3 tint=mix(vec3(.012,.029,.045),vec3(.058,.102,.136),sky);
            outgoingLight=mix(tint,vec3(.09,.144,.171),.57*angle*angle)+.054*outgoingLight;
            diffuseColor.a*=.832+.106*angle;
            `:`
            float panel=smoothstep(.72,.86,vTrim.z);
            float height=smoothstep(.14,1.08,vBodyPos.y);
            vec3 lit=outgoingLight*mix(.92,.74+.16*height+.055*sky,panel);
            lit+=diffuseColor.rgb*(.034+.18*panel)*sky;
            lit+=vec3(.019,.026,.034)*sky*(vTrim.x+.47*panel);
            ${studio?'':`
            vec2 shadowPos=vLocation.xz+vLocation.y*vec2(-.196,1.)*3.86;
            float sunShade=texture2D(streetField,(shadowPos+vec2(683.,714.))/vec2(1024.,1280.)).g;
            lit*=mix(vec3(1.021,1.019,.997),vec3(.698,.782,.899),sunShade);
            `}
            float lightGain=1.12;
            if(vTrim.w>.69&&vTrim.w<.73&&vBodyPos.z>1.1){
                float braking=stopping*(1.-smoothstep(2.7,3.8,length(vehiclePose.xy-vLocation.xz)));
                lightGain=.52+braking*4.9;
                lit+=braking*vec3(.46,.064,.022);
            }
            lit+=vTrim.w*diffuseColor.rgb*lightGain;
            outgoingLight=lit/(1.+max(vec3(0.),lit-.68)*.83);
            `}
            #include <opaque_fragment>
          `)
    }
    finishes8[key]=material
    return material
}
// Decode positions, normals, trim and the original glass groups only once per model.
// Paint variants share all immutable buffers except the per-vertex colours.
const carBases=new Map()
function detailedCart(id,c){
    if(stockGeometry[id+c])return stockGeometry[id+c]
    const template=carBases.get(id)
    if(template){
        const {base,indices,shade}=template
        const variant=new T.BufferGeometry(),color=new T.Color(c)
        for(const [key,att] of Object.entries(base.attributes))variant.setAttribute(key,att)
        const paint=base.attributes.color.clone()
        for(let i=0;i<indices.length;i++){
            const t=shade[i]
            paint.setXYZ(indices[i],color.r*t,color.g*t,color.b*t)
        }
        variant.setAttribute('color',paint)
        variant.setIndex(base.index)
        for(const group of base.groups)variant.addGroup(group.start,group.count,group.materialIndex)
        variant.boundingSphere=base.boundingSphere
        stockGeometry[id+c]=variant
        return variant
    }
    const [positions,norm,idx,wheels,dirt]=coachwork[id]
    const paintIndex=[],tone=[]
    const read=typeof binary==='function'?binary:(raw,D)=>new D(Uint8Array.from(atob(raw),s=>s.charCodeAt(0)).buffer)
    const pos=read(positions,Int32Array),p=new Float32Array(pos.length),n=read(norm,Int8Array),ao=read(dirt,Uint8Array)
    for(let i=0;i<pos.length;i++)p[i]=pos[i]*.0001
    const rgb=new Float32Array(p.length),normals=new Int8Array(p.length),params=new Float32Array(n.length)
    const paintColors=coachwork.paint.map(([value,paint])=>new T.Color(paint?c:value))
    for(let i=0;i<p.length/3;i++){
        const k=n[i*4+3]
        paintColors[k].toArray(rgb,i*3)
        const f=.23+.77*ao[i]/255
        if(coachwork.paint[k][1]){paintIndex.push(i);tone.push(f)}
        for(let j=0;j<3;j++){normals[i*3+j]=n[i*4+j];rgb[i*3+j]*=f}
        params.set(metallicLookup[k],i*4)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
    g.setAttribute('finish',new T.BufferAttribute(params,4))
    const all=read(idx,Uint16Array)
    if(id.startsWith('rim'))g.setIndex(new T.BufferAttribute(all,1))
    else{
        // Write the two material groups directly into a single typed index buffer.
        let split=0
        for(let i=0;i<all.length;i+=3)if(n[all[i]*4+3]!==9)split+=3
        const packed=new Uint16Array(all.length)
        let opaque=0,glass=split
        for(let i=0;i<all.length;i+=3){
            const window=n[all[i]*4+3]===9,k=window?glass:opaque
            packed[k]=all[i];packed[k+1]=all[i+1];packed[k+2]=all[i+2]
            if(window)glass+=3;else opaque+=3
        }
        g.setIndex(new T.BufferAttribute(packed,1))
        g.addGroup(0,split,0);g.addGroup(split,all.length-split,1)
    }
    g.computeBoundingSphere()
    carBases.set(id,{base:g,indices:Uint16Array.from(paintIndex),shade:tone})
    stockGeometry[id+c]=g;return g
}
function registration(kind,parent){
    const [y,z,name,rearZ=z]=({Sedan:[2.381,.447,'М 204 ТР'],SUV:[2.49,.619,'Е 318 НА'],Van:[2.812,.535,'С 716 ОК'],GT:[2.514,.527,'А 530 НК'],Vega:[2.378,.354,'Р 720 МТ'],Rally:[2.231,.305,'В 480 ТХ'],
    AE86:[2.121,.417,'А 086 ЕК',.604],R34:[2.321,.41,'Р 034 НС',.478],
    R32:[2.278,.413,'Р 032 НС',.468],R35:[2.366,.41,'Р 035 НС',.482],
    MarkII:[2.37,.439,'М 100 КТ',.455],Zonda:[2.292,.36,'С 012 РА',.379]})[kind]
    const m=currentMaterials.get(kind)||canvasMat(384,88,(c,w,h)=>{
        c.fillStyle='#f6faf1';c.fillRect(0,0,w,h)
        c.fillStyle='#142332';c.font='bold 61px Arial';c.fillText(name,8,66,273)
        c.fillRect(289,2,4,82);c.font='bold 45px Arial';c.fillText('77',310,46)
        c.font='bold 18px Arial';c.fillText('RUS',298,71)
        c.fillStyle='#124f9e';c.fillRect(342,61,31,6);c.fillStyle='#cc372a';c.fillRect(342,67,31,6)
    },false)
    currentMaterials.set(kind,m)
    for(const k of kind==='Zonda'?[1]:[-1,1]){
        const h=k>0?rearZ:z
        const reach=y+(k===1&&kind==='Vega'?-.13:0)
        box(parent,0x1b2531,0,h,k*(reach-.067),.486,.126,.159)
        face(parent,m,0,h,k*(reach+.016),.465,.104,k>0?0:pi)
    }
}

const yellow=0xffb20a,teal=0x106267,chrome=0x98b5bd,tire=0x18202d
function boltDecal(){
    return canvasMat(256,256,(c,w,h)=>{
        c.fillStyle='#ffae0a';c.fillRect(0,0,w,h)
        c.fillStyle='#fffae5';c.beginPath()
        for(let [x,y] of [[138,24],[63,141],[116,140],[91,225],[197,94],[144,94],[180,24]])c.lineTo(x,y)
        c.fill()
    })
}
function handlebar(g){
    const t=group(g)
    for(let k of [-1,1]){
        rod(t,chrome,[0,0,0],[k*.377,.005,.102],.019)
        rod(t,ink,[k*.235,0,.063],[k*.392,0,.106],.027)
        rod(t,chrome,[k*.219,0,.047],[k*.346,.212,-.018],.009)
        ball(t,teal,k*.364,.231,-.018,.081,.066,.028,2)
        ball(t,chrome,k*.364,.233,-.009,.073,.06,.026,2)
        ball(t,0x362433,k*.305,.036,.083,.061,.045,.052)
        rod(t,yellow,[k*.325,.007,.14],[k*.47,-.135,.391],.053,.088)
    }
    ball(t,teal,0,.013,0,.181,.109,.114,2)
    tube(t,iron,0,.037,.103,.08,.031,.081,24,1.204)
    tube(t,shine(0x9fe0d8),0,.044,.118,.069,.015,.069,24,1.204)
    rod(t,0xdf411e,[0,.043,.138],[.029,.064,.126],.005)
    return t
}
function scooter(){
    bars=bake(handlebar(hands))
    const rig=group(world),frame=group(rig),carriage=group(frame),wheels=[]
    const bolt=boltDecal()
    shadow(rig,0,0,1.621,3.126,.029)
    for(let k of [-1,1]){
        const hub=group(frame,0,.307,k*.659)
        tube(hub,tire,0,0,0,.306,.16,.306,26,0,pi/2)
        tube(hub,chrome,0,0,0,.199,.173,.199,22,0,pi/2)
        tube(hub,ink,0,0,0,.115,.193,.115,16,0,pi/2)
        for(let q of [-1,1]){
            for(let i=0;i<6;i++)rod(hub,iron,[q*.088,0,0],[q*.088,.181*sin(i*pi/3),.181*cos(i*pi/3)],.012)
            rod(carriage,chrome,[q*.098,.307,k*.659],[q*.098,.616,k*.521],.036)
        }
        wheels.push(bake(hub))
    }
    const a=carriage
    ball(a,teal,0,.496,.363,.346,.239,.562,2)
    box(a,teal,0,.339,-.179,.522,.113,.629)
    ball(a,teal,0,.536,-.636,.21,.122,.347,2)
    ball(a,teal,0,.727,-.522,.304,.415,.13,2).rotation.x=.239
    ball(a,tire,0,.748,.193,.306,.123,.515,2)
    box(a,chrome,0,.724,.792,.46,.046,.277)
    box(a,iron,0,.513,.907,.353,.176,.059)
    box(a,shine(0xff3529),0,.529,.945,.307,.106,.031)
    label(a,'07 • ДД',0,.352,.989,.251,.119,'#fff6d9','#192740')
    rod(a,teal,[0,.743,-.518],[0,1.116,-.464],.062)
    const fork=bake(handlebar(frame));fork.position.set(0,1.12,-.462)
    tube(a,chrome,0,1.124,-.576,.121,.081,.122,24,pi/2)
    tube(a,bulb,0,1.124,-.621,.101,.031,.101,24,pi/2)
    for(let k of [-1,1]){
        ball(a,shine(0xff9928),k*.215,.54,.865,.047,.049,.043)
    }
    const courierAvatar=extra('scooter',1)
    perform(courierAvatar,0,'scooter')
    courierAvatar.o.rotation.y=pi
    courierAvatar.o.position.set(0,.363,.04)
    frame.add(courierAvatar.o)
    const helmet=group(courierAvatar.b[3],0,.079,0)
    ball(helmet,yellow,0,0,0,.138,.119,.149,2)
    ball(helmet,ink,0,-.062,.084,.144,.069,.101,2)
    tube(helmet,iron,0,-.027,0,.145,.018,.144,20)
    const bag=group(a,0,1.181,.402)
    box(bag,tire,0,0,0,.602,.601,.445)
    box(bag,yellow,0,0,.012,.571,.559,.437)
    box(bag,yellow,0,.297,0,.574,.039,.41)
    box(bag,iron,0,.211,.027,.612,.027,.431)
    box(bag,ceramic,0,-.202,.239,.557,.045,.016)
    face(bag,bolt,0,.033,.236,.321,.322)
    for(let k of [-1,1]){
        box(bag,yellow,k*.3,-.033,0,.031,.414,.376)
        face(bag,bolt,k*.319,-.02,0,.27,.273,k*pi/2)
    }
    bake(a)
    for(let child of [a,fork,...wheels])for(const mesh of child.children)mesh.castShadow=false
    rider={rig,frame,wheels,fork}
}

let ac,bus,motor,rpmSound
function wakeSound(){
    if(!profile.sound)return
    if(!ac)try{
        ac=new (window.AudioContext||window.webkitAudioContext)()
        bus=ac.createGain();bus.gain.value=.29;bus.connect(ac.destination)
        motor=ac.createGain();motor.gain.value=0;motor.connect(bus)
        rpmSound=ac.createOscillator()
        rpmSound.type='triangle';rpmSound.frequency.value=82;rpmSound.connect(motor);rpmSound.start()
    }catch{ac=null}
    if(ac?.state==='suspended')ac.resume().catch(()=>{})
}
function ping(freq,span=.143,delay=0){
    if(!profile.sound||!ac)return
    const t=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain()
    o.type=freq<300?'triangle':'sine'
    o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*(freq<300?.6:1.04),t+span)
    o.connect(v);v.connect(bus)
    v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.32,t+.006)
    v.gain.exponentialRampToValueAtTime(.0001,t+span)
    o.start(t);o.stop(t+span+.01)
}
function sfx(){
    if(!ac)return
    const t=ac.currentTime,v=stage==='outside'&&!screen&&profile.sound?abs(player.v):0
    motor.gain.setTargetAtTime(v*.005,t,.081)
    rpmSound.frequency.setTargetAtTime(62+v*13.9,t,.044)
}
function interactSound(code){
    if(code===0){ping(717,.46);ping(557,.56,.241)}
    if(code===1)ping(923,.09)
    if(code===2){ping(172,.097);ping(178,.104,.21)}
}

const orders=[
 {client:'Виктор Павлович',goods:['Горячий обед','Пирог с яблоками','Свежая выпечка'],pay:340,bonus:140,limit:115,unit:1,level:3,contact:0,note:'Позвоните в дверь. Телефон на зарядке.',ok:'Вот и обед! Уже тарелку достал. Скажите, приборы внутри?',mad:'Я к окну уже три раза подходил! Вы куда пропали?',bad:'Ну и как мне вас услышать? Я просил звонить в дверь!',calm:'Сейчас проверим заказ вместе.',nice:'Давайте проверим, всё ли на месте.',thanks:'Даже салфетки положили! Спасибо, молодой человек.',apology:'Спасибо, что объяснили. В следующий раз предупредите.'},
 {client:'Максим',goods:['Два латте','Сет роллов','Холодный лимонад'],pay:425,bonus:195,limit:76,unit:2,level:6,contact:1,note:'Идёт запись. Только сообщение в чат, без звонка!',ok:'У меня через минуту прямой эфир! Вы могли бы поторопиться?',mad:'Уже перерыв закончился, а я всё ещё жду заказ! Это нормально?',bad:'Мне теперь весь дубль заново писать! Вы вообще читаете комментарии?',calm:'Извините. Давайте я быстро всё передам.',nice:'Уже здесь. Передам тихо, удачного эфира!',thanks:'Ладно, успели. Спасибо, что прочитали комментарий.',apology:'Ладно, без жалобы. У меня эфир начинается.'},
 {client:'Алина',goods:['Букет пионов','Керамическая ваза','Саженец лимона'],pay:530,bonus:230,limit:98,unit:0,level:4,contact:2,note:'Слегка постучите. Звонок не работает.',ok:'Это подарок. Можете показать, в каком состоянии упаковка?',mad:'Гости уже пришли! Посмотрите, сколько времени. И коробка целая?',bad:'Я же просила постучать! В мастерской не слышно телефон.',calm:'Простите. Давайте осмотрим упаковку.',nice:'Конечно, давайте осмотрим со всех сторон.',thanks:'Прекрасно! Это как раз то, что я хотела.',apology:'Хорошо, я сама проверю. Заказ принимаю.'}
]
const contacts=['Позвонить в дверь','Написать в чат','Постучать']
const defaults={cash:0,done:0,top:0,likes:0,sound:true,first:false,tools:[false,false,false],count:[0,0,0],history:[]}
const profile=linkPurse(bank,'delivery',defaults,true)
function save(){persist()}
function contract(id){
    const c=orders[id],h=houses[id],n=profile.count[id]
    let level=2+(c.level-2+n)%(h.levels-1),slot=(c.unit+n)%3
    return {...c,id,h,level,slot,number:(level-2)*3+slot+1,goods:c.goods[n%3],limit:c.limit+(profile.tools[2]?22:0)}
}
const rub=n=>Math.round(n).toLocaleString('ru')+' ₽',timer=n=>Math.floor(abs(n)/60)+':'+String(Math.floor(abs(n))%60).padStart(2,'0')
let job=null,stage='menu',room=null,resident=null,world=null,focus=null,screen='',gameTime=0
let player={x:0,z:0,yaw:0,v:0,lean:0,tilt:0,turn:0,step:0},userCam=profile.first
function startJob(id){
    job={...contract(id),elapsed:0,health:100,fines:[],lost:[],hits:0,floor:1,tip:0,cool:0,wrong:[],warned:false}
    stage='outside'
    if(!world)makeCity()
    refreshSun()
    const position=closestLane({x:32,z:id===2?-3.8:3.6},a=>!unsafeCar(a.x,a.z)&&!blocked(a.x,a.z,world.userData.walls,.73)&&!unsafeCar(a.x+2*sin(a.yaw),a.z-2*cos(a.yaw)))
    Object.assign(player,position,{auto:false,v:0,turn:0,lean:0,tilt:0,step:0})
    enterPlay()
    toast(id===2?'Хрупкий груз · при ударе урон выше на 20%':'Заказ в сумке. Езжай к метке на карте.',4)
    ping(623)
}
function lost(reason){
    if(job.lost.includes(reason))return
    const first=!job.lost.length
    job.lost.push(reason)
    if(first)toast('Без премии · '+reason,4,true)
}
function fine(reason,cost){
    job.fines.push([reason,cost])
    toast(reason+'  −'+rub(cost),3.7,true);ping(145)
}
function impact(strength){
    if(!job||job.cool>0||strength<3.1)return
    job.cool=2
    let loss=round((strength*1.63+5)*(profile.tools[1]?.48:1)*(job.id===2?1.2:1))
    job.health=max(0,job.health-loss);job.hits++
    if(job.health<76)lost('Повреждение упаковки')
    fine('Столкновение',50)
}
function advance(dt){
    if(!job)return
    job.elapsed+=dt
    job.cool=max(0,job.cool-dt)
    if(job.elapsed>job.limit&&!job.warned){
        job.warned=true;lost('Опоздание');ping(164)
    }
}
function refreshSun(){renderer.shadowMap.needsUpdate=true}
function enterRoom(next){
    if(room)disposeScene(room)
    stage=next;room=scene(true)
    resident=null
    const j=job,id=j.id,flat=stage==='flat'
    const {g,walls:w}=roomBase(room,id,flat)
    Object.assign(player,{x:0,z:flat?3.73:3.05,v:0,yaw:0,turn:0,tilt:0,step:0,lean:0})
    if(flat){
        ;[clockFlat,riverFlat,gardenFlat][id](g,w)
        resident=person(room,id,upset())
        resident.position.set(id===1?.183:0,0,id===2?-1.136:-.62)
        solid(g,resident.position.x,resident.position.z,.68,.59)
        toast(j.client+' приглашает войти',2.4)
    }else{
        const landing=stage==='landing'
        ;[clockHall,riverHall,gardenHall][id](g,w,landing)
        if(landing){
            for(let i=0;i<3;i++)entryDoor(w[0],(i-1)*3.19,(j.floor-2)*3+i+1,[0x914929,0x366082,0x613448][id])
            lift(w[2],id)
            label(w[0],j.floor+'  ЭТАЖ',0,2.788,.24,2.13,.436,j.h.hex)
            player.z=2.19
        }else{
            lift(w[0],id)
            entryDoor(w[2],0,'',j.h.accent,true)
            label(w[2],'ВЫХОД',0,2.613,.29,1.411,.352,'#237060')
        }
    }
    bake(g);refreshSun()
    enterPlay()
}
function canUse(){
    const p=player,j=job
    if(!j)return null
    if(stage==='outside'){
        const d=dist(p,j.h)
        for(let other of houses)if(other!==j.h&&dist(p,other)<8.6)return ['Другой дом · нужен '+j.h.street,null]
        if(d<=8.65)return abs(p.v)>2.35?['Притормози у входа',null]:['Войти в подъезд',()=>enterRoom('lobby')]
    }
    if(stage==='lobby'&&hypot(p.x,p.z+3.68)<2.86)return ['Вызвать лифт',elevator]
    if(stage==='landing'){
        if(hypot(p.x,p.z-3.68)<1.224)return ['Сменить этаж',elevator]
        const i=clip(round(p.x/3.19)+1,0,2)
        if(hypot(p.x-(i-1)*3.19,p.z+3.79)<2.218){
            let n=(j.floor-2)*3+i+1
            return ['Квартира '+n,()=>door(n)]
        }
    }
    if(stage==='flat'&&resident&&dist(p,resident.position)<2.39)return ['Передать заказ',talk]
    return null
}
function elevator(){
    const j=job
    openPanel('lift','Лифт',`<p class="muted">${j.h.street} · кв. ${j.number} · <strong>${j.level} этаж</strong></p><div class="floors">${Array.from({length:j.h.levels},(_,i)=>`<button class="floor ${j.floor===i+1?'here':''}" data-floor="${i+1}">${i+1}</button>`).join('')}</div><p class="tiny">За каждый этаж в пути пройдёт 2 секунды.</p>`)
    ui.querySelectorAll('[data-floor]').forEach(n=>n.onclick=()=>goFloor(+n.dataset.floor))
}
function goFloor(n){
    advance(abs(n-job.floor)*2)
    job.floor=n;ping(861)
    enterRoom(n===1?'lobby':'landing')
    toast(n===job.level?'Нужный этаж. Найди квартиру '+job.number:'Нужен '+job.level+' этаж. Вернись к лифту.',3)
}
function door(n){
    let j=job
    if(j.number!==n){
        openPanel('wrong','Квартира '+n,`<p>Проверь адрес на чеке. За беспокойство соседей могут выписать штраф в 80 ₽.</p>`+btn('Сверить адрес',enterPlay,'yellow')+btn('Всё равно постучать',()=>{
            const once=!j.wrong.includes(n)
            if(once){j.wrong.push(n);fine('Жалоба из кв. '+n,80)}
            advance(6);enterPlay();toast('«Вы ошиблись дверью!»'+(once?' · Штраф 80 ₽':''),3,true)
        }))
        return
    }
    openPanel('door','Квартира '+n,`<p class="quote">${j.note}</p>`+contacts.map((c,i)=>btn(c,()=>contact(i))).join(''))
}
function contact(i){
    const j=job
    j.noise=i!==j.contact
    if(j.noise)lost('Не учтена просьба клиента')
    interactSound(i)
    enterRoom('flat')
    if(j.noise)toast('Клиент сердится · премия снята',4,true)
}
function upset(){return job.id===1||job.lost.length>0}
function talk(){
    const j=job,issue=j.lost.length>0
    const phrase=j.noise?j.bad:j.health<76?'Упаковка помята! Вы уронили мой заказ?':issue?j.mad:j.ok
    const choices=[btn(issue?j.calm:j.nice,()=>resolve(0),'answer'),btn('Вот заказ. Мне пора.',()=>resolve(1),'answer'),btn('Сами бы за ним и сходили!',()=>resolve(2),'answer')]
    if(j.id===1)choices.push(choices.shift())
    openPanel('client',j.client,`<div class="mood ${upset()?'red':''}">${upset()?'Сердится':'Ждёт заказ'}</div><p class="quote">«${phrase}»</p>`+choices.join(''),true)
}
function resolve(option){
    const j=job
    if(!j||screen!=='client')return
    if(option===2){lost('Грубый ответ');fine('Жалоба клиента',160)}
    if(option===1&&upset())lost('Нерешённый конфликт')
    if(j.health<55)fine('Испорченный заказ',120)
    const good=option===0
    j.tip=good&&!j.lost.length?70:0
    j.prize=j.lost.length?0:j.bonus
    const sum=j.pay+j.prize+j.tip-j.fines.reduce((a,f)=>a+f[1],0)
    j.total=max(-profile.cash,sum)
    profile.cash+=j.total;j.civic=payShift('courier',j.total);profile.done++;profile.count[j.id]++
    if(good)profile.likes++
    profile.top=max(profile.top,j.total)
    const reply=good?j.lost.length?j.apology:j.thanks:option===1?'Хорошо, оставляйте.':'Я напишу в поддержку. Так с людьми не разговаривают!'
    profile.history.unshift({address:j.h.street,goods:j.goods,total:j.total})
    profile.history.length=min(profile.history.length,8)
    save();moneyUI();ping(j.prize?844:287)
    openPanel('paid','Заказ доставлен',`<p class="muted">${j.client} · «${reply}»</p>
        <div class="bill">${line('Доставка',rub(j.pay))}${line(j.prize?'Премия':'Без премии',rub(j.prize))}
        ${j.lost.length?'<p class="lost">'+j.lost.join(' · ')+'</p>':''}
        ${line('Чаевые',rub(j.tip))}${j.fines.map(f=>line(f[0],'−'+rub(f[1]),'bad')).join('')}
        ${j.total>sum?line('Защита от долга',rub(j.total-sum)):''}
        ${line('За доставку',rub(j.total),'total')}${j.civic?line('Три профессии','+3 000 ₽','total'):''}</div>`+btn('Следующий заказ',()=>{clearTrip();orderBoard()},'yellow')+btn('В город',home),true)
}

const keys=new Set(),holds=new Map()
let drag=null
const pressed=c=>Number(keys.has(c)||Array.from(holds.values()).includes(c))
const steerKey={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyQ:'strafeL',KeyR:'strafeR',Space:'brake',ShiftLeft:'brake',ShiftRight:'brake'}
function resetKeys(){keys.clear();holds.clear();drag=null;ui.querySelectorAll('.held').forEach(n=>n.classList.remove('held'))}
function look(dx,dy){
    if(screen||!job)return
    if(stage==='outside')return
    player.yaw+=dx*.005
    player.tilt=clip(player.tilt-dy*.004,-1.03,.82)
}
function bindInput(){
    addEventListener('keydown',e=>{if(jobMode!=='courier')return;
        if(e.ctrlKey||e.altKey||e.metaKey)return
        if(!e.repeat&&e.code==='KeyF')fullscreen()
        if(!e.repeat&&e.code==='KeyM')soundToggle()
        if(!e.repeat&&(e.code==='Escape'||e.code==='KeyP'))back()
        if(screen||!job)return
        if(steerKey[e.code]){keys.add(steerKey[e.code]);e.preventDefault()}
        if(e.repeat)return
        if(e.code==='KeyC')camToggle()
        if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();use()}
    })
    addEventListener('keyup',e=>keys.delete(steerKey[e.code]))
    addEventListener('blur',()=>{resetKeys();if(!screen&&job)pauseGame()})
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&!screen&&job)pauseGame()})
    for(const n of ui.querySelectorAll('[data-move]')){
        n.onpointerdown=e=>{
            e.preventDefault();n.setPointerCapture(e.pointerId)
            holds.set(e.pointerId,n.dataset.move);n.classList.add('held')
        }
        n.onlostpointercapture=n.onpointerup=n.onpointercancel=e=>{holds.delete(e.pointerId);n.classList.remove('held')}
        n.oncontextmenu=e=>e.preventDefault()
    }
    const cv=$('game')
    cv.onpointerdown=e=>{if(screen||stage==='outside')return;cv.setPointerCapture(e.pointerId);drag=e}
    cv.onpointermove=e=>{
        if(drag&&drag.pointerId===e.pointerId){
            look(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e
        }
    }
    cv.onlostpointercapture=()=>drag=null
    cv.oncontextmenu=e=>e.preventDefault()
}
function use(){if(!screen&&job)canUse()?.[1]?.()}
function camToggle(){
    if(stage!=='outside'||screen)return
    userCam=!userCam;profile.first=userCam;save()
    toast(userCam?'Камера на руле':'Камера сзади')
}
function blocked(x,z,walls,r){
    for(let i=0;i<walls.length;i++){
        const a=walls[i],dx=abs(x-a[0])-a[2],dz=abs(z-a[1])-a[3]
        if(dx<r&&dz<r&&max(dx,0)**2+max(dz,0)**2<r*r)return true
    }
    return false
}
function walk(dt){
    const p=player,turn=pressed('right')-pressed('left')
    p.turn=mix(p.turn,turn,1-Math.exp(-dt*15))
    p.yaw+=dt*2.186*p.turn
    const f=pressed('up')-pressed('down'),s=pressed('strafeR')-pressed('strafeL'),v=(pressed('brake')?4.28:2.96)*dt/max(1,hypot(f,s))
    const dx=(f*sin(p.yaw)+s*cos(p.yaw))*v,dz=(-f*cos(p.yaw)+s*sin(p.yaw))*v
    const {half:[w,d],walls=[]}=room.userData
    const x=clip(p.x+dx,-w+.44,w-.44),z=clip(p.z+dz,-d+.49,d-.49)
    let moved=0
    if(!blocked(x,p.z,walls,.193)){moved+=abs(p.x-x);p.x=x}
    if(!blocked(p.x,z,walls,.193)){moved+=abs(p.z-z);p.z=z}
    p.step+=moved*3.23

}
const hands=new T.Scene(),handsEye=new T.PerspectiveCamera(61,1,.012,4)
hands.add(new T.HemisphereLight(0xfff0d7,0xacc6df,2.24))
const deskLight=new T.DirectionalLight(0xffd288,1.9);deskLight.position.set(-4,7,1);hands.add(deskLight)
const packs=[]
function parcel(id){
    if(packs[id])return packs[id]
    const g=group(hands)
    for(let k of [-1,1]){
        rod(g,0xffac18,[k*.268,-.099,.266],[k*.186,-.014,.016],.064,.053)
        rod(g,iron,[k*.197,-.024,.062],[k*.19,-.017,.015],.057)
        ball(g,0xe9a47d,k*.185,0,.005,.044,.036,.056)
        ball(g,0xffb98a,k*.171,.03,-.014,.021,.036,.02).rotation.x=.841
    }
    const c=[0xc68a50,0x2d6878,0xc58265][id]
    box(g,c,0,0,0,.338,.18,.238)
    box(g,id===2?0xf9dfaa:0xf9b446,0,.092,0,.349,.021,.248)
    for(let k of [-1,1])box(g,ink,k*.127,.003,.121,.011,.194,.007)
    label(g,id===2?'ХРУПКОЕ':'ДО ДВЕРИ',0,.028,.123,.193,.059,id===2?'#b74138':'#222c41','#fff6d8')
    if(id===1){
        for(let k of [-1,1]){
            tube(g,ceramic,k*.078,.14,0,.052,.086,.049)
            tube(g,ink,k*.078,.187,0,.056,.014)
        }
    }else if(id===2){
        box(g,0xb03d53,0,.102,0,.022,.004,.254)
        for(let k of [-1,1])ball(g,0xd53545,k*.022,.121,0,.034,.013,.024).rotation.z=k*.451
    }else{
        box(g,ceramic,0,.105,0,.157,.004,.103)
        for(let i=0;i<5;i++)box(g,ink,-.02,.108,.031-i*.016,.083+.025*sin(i),.002,.005)
    }
    return packs[id]=bake(g)
}
function firstPerson(){
    const p=player
    eye.position.set(p.x,1.559+.019*sin(p.step*2),p.z)
    eye.rotation.set(-.101+p.tilt,-p.yaw,0,'YXZ')
    if(screen==='client'){
        const r=resident.position
        const a=Math.atan2(p.x-r.x,p.z-r.z)
        eye.position.set(r.x+1.785*sin(a),1.566,r.z+1.785*cos(a))
        eye.rotation.set(eye.aspect<1?-.309:-.173,a-(eye.aspect>1.17?.313:0),0,'YXZ')
    }
}
function overlay3D(){
    for(const a of packs)if(a)a.visible=false
    if(bars)bars.visible=false
    if(screen||stage==='outside'&&!userCam)return
    let a
    if(stage==='outside'){
        a=bars;a.position.set(0,-.262,-.559)
        a.rotation.z=-player.lean*.38
    }else{
        a=parcel(job.id)
        a.position.set(.007*sin(player.step),-.324+.005*sin(player.step*2),-.488)
        a.rotation.set(.144,.049*sin(player.step),.017*cos(player.step))
    }
    a.visible=true;a.scale.setScalar(min(1,.95*eye.aspect+.081))
    if(stage!=='outside')a.position.y=-.277-.046*a.scale.y
    else if(eye.aspect<1)a.position.y=-.224
    if(handsEye.aspect!==eye.aspect){handsEye.aspect=eye.aspect;handsEye.updateProjectionMatrix()}
    renderer.autoClear=false;renderer.clearDepth();renderer.render(hands,handsEye);renderer.autoClear=true
}
function unsafeCar(x,z){
    for(const a of drivers){
        let t=a.o.rotation.y,dx=x-a.o.position.x,dz=z-a.o.position.z
        if(abs(dx)>4||abs(dz)>4)continue
        if(abs(dx*cos(t)-dz*sin(t))<1.38&&abs(dx*sin(t)+dz*cos(t))<a.half+.52)return true
    }
    return false
}
function drive(dt){
    const p=player
    let gas=pressed('up'),braking=pressed('down'),speed=abs(p.v)
    const stop=pressed('brake')
    if(stop)p.v=Math.sign(p.v)*max(0,speed-dt*11.7)
    else if(gas)p.v+=dt*(p.v<0?8.31:4.75-.103*speed)
    else if(braking)p.v-=dt*(p.v>0?8.317:2.433)
    else p.v=Math.sign(p.v)*max(0,speed-dt*(1.71+speed*.143))
    p.v=clip(p.v,-3.664,profile.tools[0]?17.481:13.889)
    const steering=pressed('right')-pressed('left')
    p.turn=mix(p.turn,steering,1-Math.exp(-dt*(steering?6.7:11)))
    p.yaw+=dt*p.turn*(speed<.5?1.434:1.885-.046*speed)*(p.v<-.51?-1:1)
    if(!steering&&speed>.7){
        const ideal=round(p.yaw/(pi/2))*pi/2
        if(abs(ideal-p.yaw)<.308)p.yaw=mix(p.yaw,ideal,1-Math.exp(-dt*3.1))
    }
    p.lean=mix(p.lean,-p.turn*min(.32,speed*.031),1-Math.exp(-dt*6))
    const vx=p.v*sin(p.yaw),vz=-p.v*cos(p.yaw)
    let x=p.x+vx*dt,z=p.z+vz*dt
    const walls=world.userData.walls
    const hit=trafficContact(drivers,p,x,z,p.yaw,.39,.94,p.v,dt,.28)
    if(hit.hits)impact(hit.peak)
    p.v=hit.speed;x+=hit.shiftX;z+=hit.shiftZ
    world.userData.pedestrians?.hit(x,z,p.yaw,.39,.94,p.v)
    {
        let wallX=roadBarrier(x,p.z,.44)||blocked(x,p.z,walls,.437),wallZ=roadBarrier(p.x,z,.44)||blocked(p.x,z,walls,.437)
        if(!wallX&&!wallZ&&(blocked(x,z,walls,.437)||roadBarrier(x,z,.44)))wallX=wallZ=true
        const strikes=world.userData.impacts.hit(p,wallX?p.x:x,wallZ?p.z:z,p.yaw,.39,.94,p.v)
        if(strikes){impact(speed);p.v*=.69}
        if(!wallX)p.x=x
        if(!wallZ)p.z=z
        if(wallX||wallZ){
            const force=hypot(wallX?vx:0,wallZ?vz:0)
            impact(force)
            if(force>speed*.58)p.v*=-.053
        }
    }
    p.step+=p.v*dt
}
function placeScooter(){
    const p=player,{rig,frame,wheels,fork}=rider
    const at=metro.project(p),sidewalk=at.d>at.seg.rd.width
    rig.visible=!userCam
    rig.position.set(p.x,sidewalk?.143:.017,p.z)
    rig.rotation.y=-p.yaw;frame.rotation.z=p.lean
    fork.rotation.y=-.244*p.turn
    wheels[0].rotation.set(-p.step/.306,-.244*p.turn,0,'YXZ')
    wheels[1].rotation.x=-p.step/.306
    const a=sin(p.yaw),b=cos(p.yaw)
    for(const aCar of drivers){
        const dx=aCar.o.position.x-p.x,dz=aCar.o.position.z-p.z
        const d=dz*b-dx*a
        const fade=!userCam&&d>0&&d<7.16&&abs(dx*b+dz*a)<2.13
        fadeCityCar(aCar,fade)
    }
    if(userCam){
        eye.position.set(p.x+.245*a,1.568+rig.position.y,p.z-.245*b)
        eye.rotation.set(-.112,-p.yaw,p.lean*.317,'YXZ')
    }else{
        let reach=eye.aspect<1?5.449:4.372
        for(let i=1.1;i<reach;i+=.3)if(blocked(p.x-i*a,p.z+i*b,world.userData.walls,.143)){
            reach=max(.716,i-.41);break
        }
        eye.position.set(p.x-reach*a,2.597+.113*reach+rig.position.y,p.z+reach*b)
        eye.lookAt(p.x+1.784*a,1.251,p.z-1.784*b)
    }
}
function drawScene(){
    const street=stage==='outside'
    if(street)placeScooter()
    else {
        if(resident)animatePerson(resident,performance.now()*.001,player)
        firstPerson()
    }
    renderer.render(street?world:room,eye)
    overlay3D()
}

const icons={
 start:'<path fill="currentColor" d="M6 4l13 8-13 8z"/>',
 bag:'<path d="M5 8a7 7 0 0114 0l1 11c0 1-1 2-2 2H6a2 2 0 01-2-2z"/><path d="M8 21v-6a1 1 0 011-1h6a1 1 0 011 1v6M9 8h6"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 115 1.7L12 13v.7M12 17v.1"/>',
 sound:'<path d="M4 9h3l5-4v14l-5-4H4zM16 8a6 6 0 010 8M18.5 5a10 10 0 010 14"/>',
 mute:'<path d="M4 9h3l5-4v14l-5-4H4zM16 10l5 5m0-5l-5 5"/>',
 fs:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 camera:'<rect x="2" y="6" width="20" height="14" rx="3"/><circle cx="12" cy="13" r="4"/><path d="M8 6l1-3h6l1 3"/>',
 wallet:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 9V6l13-3v3m5 5h-6v4h6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0Z"/><circle cx="12" cy="10" r="3"/>',
 pause:'<path stroke-width="4" d="M8 6v12m8-12v12"/>',
 close:'<path d="M6 6l12 12M6 18L18 6"/>',
 tick:'<path d="M4 13l5 5L20 6"/>',
 box:'<path d="M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5v3"/>',
 menu:'<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
 star:'<path d="M12 2l3 6.5 7 .9-5.3 5.2 1.5 7.1-6.2-3.6-6.2 3.6 1.5-7.1L2 9.4l7-.9z"/>',
 bolt:'<path fill="currentColor" stroke="none" d="M11 1h8l-5.4 8H20L6 23l4-10H4Z"/>',
 list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
 bike:'<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l5-9 4 9H6m12 0L14 4h3m-6 3H7"/>'
}
function ico(k){return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">'+icons[k]+'</svg>'}

let uid=0,lastTime=0,toastUntil=0
const cb=new Map()
function btn(title,fn,t=''){
    cb.set(++uid,fn)
    return '<button class="'+t+'" data-cb="'+uid+'">'+title+'</button>'
}
function line(name,value,cls=''){return '<div class="line '+cls+'"><span>'+name+'</span><b>'+value+'</b></div>'}
function setText(id,v){let a=$(id);if(a.textContent!==String(v))a.textContent=String(v)}
function openPanel(id,title,html,locked=false){
    screen=id
    $('shade').hidden=false;$('shade').className=id
    $('heading').textContent=title
    $('dismiss').hidden=locked
    $('content').innerHTML=html
    let keep=new Set()
    for(let b of $('content').querySelectorAll('[data-cb]')){
        keep.add(+b.dataset.cb)
        b.onclick=cb.get(+b.dataset.cb)
    }
    for(let k of cb.keys())if(!keep.has(k))cb.delete(k)
    $('panel').scrollTop=0
    $('hud').hidden=true
    $('tools').hidden=true
    resetKeys();sfx()
    if(id==='client')drawScene()
}
function clearTrip(){
    job=null;stage='menu';resident=null;focus=null
    if(room){disposeScene(room);room=null}
    screen='home'
    $('menu').hidden=true;$('tools').hidden=true;$('hud').hidden=true;$('shade').hidden=true
    $('toast').textContent='';toastUntil=0
    resetKeys();moneyUI();sfx()
}
function home(){clearTrip();backCity('courier')}
function moneyUI(){
    setText('money',rub(profile.cash))
    setText('record',profile.done?'Доставлено заказов · '+profile.done:'История доставок')
    $('sound').innerHTML=ico(profile.sound?'sound':'mute')
    $('sound').setAttribute('aria-label',profile.sound?'Выключить звук':'Включить звук')
}
function soundToggle(){
    profile.sound=!profile.sound
    wakeSound();moneyUI();save();sfx()
    if(bus)bus.gain.value=profile.sound?.29:0
    ping(450)
}
async function fullscreen(){
    try{
        if(document.fullscreenElement)await document.exitFullscreen()
        else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
        else throw Error()
    }catch{
        if(!screen)toast('Полный экран недоступен в этом браузере')
        else openPanel('notice','Полный экран','<p>Браузер не разрешает полноэкранный режим. Попробуй открыть игру в отдельной вкладке.</p>')
    }
}
function back(){
    if(!screen&&job)return pauseGame()
    if(['client','paid','home','loading'].includes(screen))return
    if(screen==='pause'||job)enterPlay()
    else home()
}
function enterPlay(){
    screen='';$('hud').hidden=false;$('tools').hidden=true;$('shade').hidden=true;$('menu').hidden=true
    resetKeys()
    const out=stage==='outside'
    $('cam').hidden=!out;$('mapBox').hidden=!out
    setText('forward',out?'Газ':'Вперёд')
    setText('reverse',out?'Тормоз':'Назад')
    setText('guide',out?'WASD  Движение    ·    Пробел  Тормоз    ·    C  Камера':'WASD  Ходьба    ·    Мышь  Обзор    ·    E  Действие')
    lastTime=performance.now()
    paintUI()
}
function toast(message,n=2.5,warn=false){
    setText('toast',message);$('toast').className=warn?'bad':''
    toastUntil=gameTime+n
}
function returnToRoad(){
    const p=player
    const best=closestLane(p,a=>!unsafeCar(a.x,a.z)&&!blocked(a.x,a.z,world.userData.walls,.67))
    if(!best)return
    Object.assign(p,best,{v:0,turn:0,lean:0})
    enterPlay();toast('Скутер снова на дороге')
}
function pauseGame(){
    if(!job)return
    openPanel('pause','Пауза',`<p><b>${job.h.street} · ${job.level} этаж · кв. ${job.number}</b></p>
        <p class="muted">${job.goods} · ${job.client}</p><p>«${job.note}»</p>`
        +line('Штрафы',rub(job.fines.reduce((a,f)=>a+f[1],0)))+
        btn('Продолжить',enterPlay,'yellow')+btn(profile.sound?'Выключить звук':'Включить звук',()=>{soundToggle();pauseGame()})+
        (stage==='outside'?btn('Вернуться на дорогу',returnToRoad):'')+btn('Полный экран',fullscreen)+btn('Управление',help)+btn('Завершить смену',()=>openPanel('leave','Прервать заказ?',
            '<p>Оплата за текущую доставку не начислится. Предыдущие заказы и покупки сохранятся.</p>'+btn('Продолжить',enterPlay,'yellow')+btn('В город',home))))
}
function help(){
    openPanel('help','Как играть',`<p>Выбери заказ. На старте посылка уже в сумке. Жёлтая линия на карте ведёт к подъезду. Остановись у разметки перед дверью.</p>
    <p>В подъезде подойди к лифту и выбери этаж. Сверь номер на двери с адресом и выполни просьбу клиента. В квартире подойди к жильцу.</p>
    <p class="muted">На телефоне используй кнопки по краям. В помещении веди пальцем по экрану, чтобы осмотреться.</p>
    ${line('Газ и тормоз','W / S')}${line('Повороты','A / D')}${line('Тормоз или бег','Пробел')}${line('Шаг вбок','Q / R')}${line('Действие','E')}${line('Камера скутера','C')}${line('Полный экран','F')}${line('Звук и пауза','M / P')}
    <p class="muted">За столкновение снимут 50 ₽, за беспокойство соседа 80 ₽, за грубость 160 ₽. Опоздание, нарушение просьбы или сохранность ниже 76% лишают премии. За сохранность ниже 55% дополнительно снимут 120 ₽.</p>`+btn('Понятно',back,'yellow'))
}
function stats(){
    openPanel('stats','История доставок',line('Выполнено',profile.done)+line('Вежливые ответы',profile.likes)+line('Лучшая выплата',rub(profile.top))+
        (profile.history.length?profile.history.map(h=>line(h.address+' · '+h.goods,rub(h.total))).join(''):'<p class="muted">Здесь появятся последние восемь доставок.</p>')+btn('Выбрать заказ',orderBoard,'yellow'))
}
const shopItems=[
 ['bike','Мощный привод','Скорость до 63 км/ч вместо 50.',830],
 ['box','Мягкий вкладыш','Урон посылке при ударе ниже на 52%.',440],
 ['clock','Приоритетная сборка','Ещё 22 секунды на каждую доставку.',1290]
]
function equipment(){
    openPanel('shop','Снаряжение',line('На счету',rub(profile.cash),'total')+shopItems.map(([icon,name,desc,price],i)=>
    '<div class="entry"><i>'+ico(icon)+'</i><div><b>'+name+'</b><small>'+desc+'</small></div>'+(profile.tools[i]?'<span class="ok">Куплено</span>':btn(rub(price),()=>{
        if(profile.cash<price){setText('shopMsg','Не хватает '+rub(price-profile.cash)+'. Выполни ещё заказ.');return}
        if(!profile.tools[i]){profile.cash-=price;profile.tools[i]=true;save();moneyUI();equipment();ping(781)}
    },profile.cash>=price?'yellow':''))+'</div>').join('')+'<p class="tiny" id="shopMsg">Покупки действуют во всех следующих сменах.</p>'+btn('Выбрать заказ',orderBoard))
}
function orderBoard(){
    openPanel('orders','Заказы на смену',`<p class="muted">На счету ${rub(profile.cash)} · Время пойдёт после выдачи заказа.</p><div class="options">`+houses.map((h,i)=>{
        const j=contract(i)
        return `<article class="order"><img src="${views[i]}" class="thumb" alt="${h.name}"><div class="details"><div class="tag">${ico('clock')} ${timer(j.limit)} · ${['Спокойный','Срочный','Хрупкий'][i]}</div><h3>${h.street}</h3><small>${j.goods} · ${j.level} этаж</small>
        <p>«${j.note}»</p><aside><strong>${rub(j.pay)}</strong><b>+ ${rub(j.bonus)} премия</b></aside>`+btn('Взять заказ',()=>launch(i),'yellow')+'</div></article>'
    }).join('')+'</div><div class="orderLinks">'+btn('В город',home)+btn('Снаряжение',equipment)+btn('История',stats)+btn('Помощь',help)+'</div>')
}
function launch(i){
    if(screen!=='orders')return
    screen='loading';$('load').hidden=false
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
        startJob(i);trafficTick(0);drawScene();paintUI()
        $('load').hidden=true;lastTime=performance.now()
    }))
}
const mapCtx=$('map').getContext('2d')
function navMap(){
    const g=mapCtx,p=player,h=job.h
    g.setTransform(1,0,0,1,0,0)
    g.fillStyle='#19263d';g.fillRect(0,0,344,344)
    const scale=dist(p,h)>150?.854:1.755
    g.setTransform(scale,0,0,scale,172-scale*(p.x+h.x)/2,172-scale*(p.z+h.z)/2)
    atlasStreets(g,false)
    drawSouth(g,false)
    for(let i of houses){
        g.save();g.translate(i.x,i.z);g.rotate(i.yaw)
        g.fillStyle=h===i?'#926240':'#685773';g.fillRect(-22,-7,44,10);g.restore()
    }
    g.strokeStyle='#ffcb32';g.lineCap='round';g.lineJoin='round';g.lineWidth=2.27
    south.trace(g,routeTo(p,h))
    for(const a of drivers){
        const {x,z}=a.o.position
        g.fillStyle='#bdcad8';g.fillRect(x-1.1,z-1.1,2.2,2.2)
    }
    g.fillStyle='#ffca32';g.beginPath();g.arc(h.x,h.z,5.25,0,tau);g.fill()
    g.fillStyle='#192237';g.beginPath();g.arc(h.x,h.z,2.81,0,tau);g.fill()
    g.save();g.translate(p.x,p.z);g.rotate(p.yaw)
    g.fillStyle='#53f6df';g.strokeStyle='#152438';g.lineWidth=1.38
    g.beginPath();g.moveTo(0,-8);g.lineTo(5.88,6);g.lineTo(0,3.8);g.lineTo(-5.88,6);g.closePath();g.fill();g.stroke();g.restore()
    setText('speed',(p.v<-.1?'R  ':'')+round(abs(p.v)*3.6)+' км/ч')
}
const marker3=v3()
function targetPin(){
    const p=player,h=job.h,out=stage==='outside'
    let target=out?[h.x,5,h.z]:stage==='lobby'?[0,2.23,-3.6]:stage==='landing'?job.floor===job.level?[(job.slot-1)*3.19,2.331,-3.68]:[0,2.34,3.68]:[resident.position.x,2.09,resident.position.z]
    let [x,y,z]=target,d=hypot(x-p.x,z-p.z),diff=Math.atan2(x-p.x,p.z-z)-p.yaw
    const a=$('marker')
    a.hidden=!!focus&&focus[1]!==null
    if(a.hidden)return
    const dir=sin(diff)<0?-1:1
    marker3.set(x,y,z).project(eye)
    let sx=(marker3.x+1)*innerWidth/2,sy=(1-marker3.y)*innerHeight/2
    if(cos(diff)<-.02||marker3.z>1||sx<46||sx>innerWidth-46){
        sx=innerWidth*.5+(innerWidth*.5-51)*dir;sy=innerHeight*.557
        setText('meter',cos(diff)<-.65?'Сзади':dir>0?'Справа':'Слева')
    }else{
        setText('meter',out?round(d)+' м':stage==='landing'&&job.floor===job.level?'Кв. '+job.number:stage==='flat'?job.client.split(' ')[0]:'Лифт')
    }
    a.style.left=clip(sx,56,innerWidth-56)+'px';a.style.top=clip(sy,88,innerHeight*.73)+'px'
}
function paintUI(){
    if(!job)return
    const j=job,goal=stage==='outside'?'Доедь до подъезда':stage==='lobby'?'Лифт · '+j.level+' этаж':stage==='landing'?(j.floor===j.level?'Найди квартиру '+j.number:'В лифт · нужен этаж '+j.level):'Передай заказ · '+j.client
    setText('address',j.h.street+' · кв. '+j.number)
    setText('goal',goal)
    const left=Math.ceil(j.limit-j.elapsed)
    setText('time',left>0?timer(left):'0:00')
    $('time').classList.toggle('bad',left<15)
    setText('health',j.health+'%')
    setText('bonus',j.lost.length?'Без премии':'+'+rub(j.bonus))
    $('bonus').classList.toggle('bad',!!j.lost.length)
    focus=canUse()
    const act=$('act')
    act.hidden=!focus
    if(focus){
        setText('act',(!focus[1]||matchMedia('(pointer:coarse)').matches||innerWidth<861?'':'E   ·   ')+focus[0]);act.disabled=!focus[1]
    }
    if(stage==='outside')navMap()
    targetPin()
    if(gameTime>toastUntil)setText('toast','')
}
function tick(time){
    let dt=clip((time-lastTime)*.001,0,.191)
    lastTime=time
    if(job&&!screen){
        gameTime+=dt
        advance(dt)
        while(dt>1e-7){
            const f=min(.016,dt)
            if(stage==='outside'){trafficTick(f);drive(f)}else walk(f)
            dt-=f
        }
        drawScene();paintUI();sfx()
    }
    
}
for(const el of ui.querySelectorAll('[data-i]'))el.innerHTML=ico(el.dataset.i)
for(const [id,fn] of Object.entries({begin:orderBoard,shop:equipment,cash:equipment,help,stats,pause:pauseGame,dismiss:back,full:fullscreen,cam:camToggle,act:use,sound:soundToggle}))$(id).onclick=fn
$('shade').onclick=e=>{if(e.target===$('shade'))back()}
ui.addEventListener('pointerdown',wakeSound)
bindInput();clearTrip()
window.addEventListener('resize',()=>{if(job&&screen&&screen!=='loading')drawScene()})

function detachedInterior(g,w,n){
    const h=realty[n+3],mirror=n%2?-1:1,accent=[0xa34b2e,0x346458,0x2a6080,0x694567][n]
    entryDoor(w[2],0,0,h.roof,true)
    kitchen(g,mirror*2.52,-4.433,0,n%3)
    skyline(w[0],-mirror*2.59,1.851,4.104,n===3?2.667:1.961,n%3)
    skyline(w[mirror===1?1:3],0,1.838,3.713,2.127,n%3)
    rug(g,-2.36*mirror,-.63,4.74,4.48,accent,0xeac88e)
    sofa(g,-2.64*mirror,-2.693,0,accent)
    table(g,-2.554*mirror,-.883,1.912,.921,.486,n===3?iron:oak)
    cups(g,-2.385*mirror,.492,-.834,accent)
    plantModel(g,-4.85*mirror,0,-3.756,2.09);solid(g,-4.85*mirror,-3.756,.841,.88)
    bookcase(g,4.99*mirror,-1.837,-mirror*pi/2,h.roof)
    for(const k of [-1,1]){
        if(k===mirror)downLight(g,k*2.42,-.713,2.692)
        if(n<2)for(let i=-1;i<=1;i++)box(g,walnut,k*2.7,3.221,i*3.1,5.5,.24,.21)
    }
    if(n===0){
        box(g,0x734b39,-3.281,1.592,4.266,2.83,3.24,1.311)
        box(g,ink,-3.281,.76,3.574,2.24,1.388,.136)
        box(g,walnut,-3.281,1.55,3.525,3.19,.176,.468)
        solid(g,-3.281,4.2,3.21,1.563)
    }else if(n===1){
        for(let j=0;j<2;j++)bookcase(g,2.308+1.93*j,4.714,pi,oak)
        table(g,3.25,2.952,2.93,1.164,.872,walnut)
        books(g,2.012,.887,2.987,9)
        chair(g,3.064,1.856,0,accent)
    }else if(n===2){
        table(g,-3.31,3.912,3.11,.734,.898,ink)
        for(let k of [-1,1]){
            box(g,walnut,-3.31+k*1.142,1.31,3.989,.596,.833,.556)
            for(let i of [1.207,1.557])tube(g,ink,-3.31+k*1.142,i,3.684,.148,.053,.141,16,pi/2)
        }
        for(let i=0;i<17;i++)box(g,linen,-4.074+i*.091,.944,3.806,.083,.061,.419)
        for(let i=0;i<16;i++)if(i%7!==2&&i%7!==6)box(g,ink,-4.028+i*.091,1.002,3.916,.058,.068,.229)
    }else{
        box(g,ink,3.056,1.69,4.815,4.512,2.676,.229)

        for(let k of [-1,1])box(g,ink,3.056+k*1.793,.442,4.49,.491,.898,.509)
    }
}
return {
  open(){resize();wakeSound();if(bus)bus.gain.value=profile.sound?.29:0;clearTrip();orderBoard()},
  frame:tick,
  city(){if(!world)makeCity();world.userData.half=[611,652];return world},
  sedan,
  recoat(car,m){car.shell.children[0].geometry=detailedCart(m.kind,m.color)},
  marketView(v){for(const a of drivers)if(Math.abs(a.o.position.x-v.x)<9&&Math.abs(a.o.position.z-v.z)<11)a.o.visible=false},
  collide(p,x,z,yaw,w,d,speed,dt,mass){return trafficContact(drivers,p,x,z,yaw,w,d,speed,dt,mass)},
  driverNear(x,z){return unsafeCar(x,z)},
  flat(id){
    const s=scene(true),{g,walls:w}=roomBase(s,id%3,true)
    if(id>=3)detachedInterior(g,w,id-3)
    else if(id===1)riverFlat(g,w,true)
    else gardenFlat(g,w,true)
    detailResidence(s,g,w,id)
    bake(g);lightRoom(s,g,id>=3?2:id)
    if(id===1)studioHardware(s)
    return s
  },
  park(){
    rider.rig.visible=true;rider.frame.rotation.z=0
    rider.rig.position.set(29,.13,11.3);rider.rig.rotation.y=1.23
  },
  street(dt,w){
    Object.assign(player,{x:w.x,z:w.z,v:w.speed||0,auto:!!w.auto})
    trafficTick(dt)
  }
}

}
function truckModule(ui,bank,persist){
ui.innerHTML="<style>\n*{box-sizing:border-box}\n:host{--accent:#ffbe50;--sub:#a7bac9;--line:#ffffff20;--back:#111c29;--board:clamp(355px,32vw,475px)}\n:host{margin:0;overflow:hidden;background:var(--back);font:15px/1.35 Arial,sans-serif;color:#f7fafb;user-select:none;overscroll-behavior:none}\n#screen{position:fixed;inset:0;z-index:-1;touch-action:none}\nbutton{color:inherit;background:#f6fafc0d;border:1px solid var(--line);border-radius:11px;padding:12px 16px;font:bold 14px Arial;cursor:pointer;transition:background .15s,border-color .15s;touch-action:manipulation}\nbutton:hover:enabled,button:focus-visible{border-color:var(--accent);background:#ffffff18}\nbutton:active{transform:translateY(1px)}\nbutton:disabled{opacity:.52;cursor:default}\nbutton.go{background:var(--accent);color:#182330;text-align:center;padding:17px;font-size:16px;border:0}\nbutton.go:hover:enabled{background:#ffcf77}\nh1,h2,p{margin:0}b{color:var(--accent)}\nsmall{font-size:11px;letter-spacing:1.55px;text-transform:uppercase;font-weight:bold}\n.sub,p{color:var(--sub)}\n[hidden]{display:none!important}\n.row,.split,.brand,.controls{display:flex;align-items:center;gap:10px}\n.split{justify-content:space-between}\n.brand{font-weight:900;font-size:19px;text-transform:uppercase;letter-spacing:-.7px;font-style:italic;white-space:nowrap}\n.mark{display:inline-block;width:38px;height:24px;transform:skew(-29deg);background:repeating-linear-gradient(to right,var(--accent) 0 8px,transparent 8px 13px);margin:0 4px}\n#board{position:absolute;inset:0 auto 0 0;width:var(--board);display:flex;flex-direction:column;background:linear-gradient(155deg,#172636,#101a27 60%);padding:clamp(17px,3.8vh,38px) clamp(18px,2.1vw,36px) 25px;box-shadow:8px 0 50px #08162638;border-right:1px solid #ffffff0f}\n.ledger{margin:22px 0 0;border-top:1px solid var(--line);padding:17px 0 18px;font-size:15px}\n.ledger b{font-size:21px}\nh1{font-size:clamp(24px,3.7vh,34px);letter-spacing:-1.45px}\n#list{overflow:auto;min-height:0;flex:1;margin:13px -7px 12px 0;padding-right:7px;scrollbar-width:thin;scrollbar-color:#556579 transparent}\n.job{width:100%;display:block;padding:clamp(10px,1.9vh,18px) 14px;margin-bottom:8px;font-size:15px;text-align:left;font-weight:bold}\n.job:last-child{margin-bottom:0}\n.job .split{gap:4px}\n.job span{white-space:nowrap}\n.job em{display:block;color:#afc0ce;font-size:12px;font-style:normal;font-weight:400;margin-top:7px}\n.job.on,.model.on{background:#ffbe5013;border-color:var(--accent)}\n.job.on em{color:#edd3a7}\n.job:not(.on) b{color:#e5ecee}\n#take{display:flex;align-items:center;justify-content:space-between;width:100%;padding:16px 21px}\n#garageControls{pointer-events:none;position:absolute;inset:0 0 0 var(--board);display:flex;flex-direction:column;justify-content:space-between;padding:27px 3.2vw;background:linear-gradient(#0b152070,transparent 23%,transparent 69%,#0b1520ae)}\n#garageControls button,#garageControls .row{pointer-events:auto}\n#name{font-size:clamp(27px,3vw,49px);letter-spacing:-1.7px;text-shadow:0 1px 14px #080f1b66}\n#garageControls .sub{color:#d4e0ea;text-shadow:0 1px 4px #0006;font-size:14px}\n#selectors{display:flex;gap:10px;margin-top:14px;max-width:670px}\n.model{flex:1;background:#192535c9;padding:12px 16px;text-align:left;font-size:16px}\n.model.on{background:#302d24db}\n.model i{display:inline-block;width:9px;height:9px;border-radius:100%;margin-right:9px}\n.model span{display:block;font-weight:400;color:#c3d0db;margin-top:6px;font-size:13px}\n#inspect{position:absolute;top:20px;right:26px;display:flex;gap:10px}\n.floating,.icon,.glass{background:#101c29ec;border:1px solid #ffffff21;box-shadow:0 7px 30px #0e1b2733}\n.icon{padding:10px 13px;color:#eff4f7;font-size:13px;border-radius:10px}\n.floating{position:absolute;border-radius:16px;padding:17px 22px}\n#nav{top:22px;left:22px;width:clamp(243px,22vw,350px)}\n#city{font-size:22px;margin-top:5px;letter-spacing:-.7px}\n#bar{height:5px;background:#ffffff25;border-radius:7px;margin:12px 0;overflow:hidden}\n#bar i{display:block;background:var(--accent);height:100%;border-radius:7px}\n#buttons{position:absolute;right:22px;top:22px;display:flex;gap:7px}\n#dash{bottom:22px;right:22px;min-width:236px}\n#dash strong{font:700 45px/1 Arial;letter-spacing:-2px;font-variant-numeric:tabular-nums}\n#gear{background:#fff1;border-radius:5px;padding:5px 8px;color:var(--accent);font-weight:bold}\n#status{border-top:1px solid var(--line);margin-top:11px;padding-top:10px;font-size:13px}\n#msg{position:absolute;top:21%;left:50%;transform:translateX(-50%);background:#0d1926eb;font-weight:bold;text-align:center;border-radius:12px;max-width:49vw}\n#msg:not(:empty){padding:12px 18px}\n#tips{left:22px;bottom:22px;font-size:13px;line-height:1.7}\n#cab{position:absolute;inset:0;pointer-events:none;overflow:hidden}\n#cab:before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,#0b151d 0%,#283744 5%,#141c25 6%,#090f17 7%,#0a142270 7.3%,#244e7315 17%,transparent 24%)}\n#cab:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#090e14 0%,#32404d 2%,transparent 4%,transparent 96%,#354353 98%,#111924);clip-path:polygon(0 0,100% 0,100% 100%,99.2% 100%,97.6% 6%,2.4% 6%,.8% 100%,0 100%)}\n#hud.first #tips,#hud.first #dash{display:none}\n#hud.first #nav{padding:10px 16px}\n#hud.first #bar{margin:7px 0}\n#hud.first #city{font-size:18px}\n#hud.first #msg{top:17%;font-size:14px}\n#hud.first .blind{top:68%}\n#hud.first #buttons{right:3.1vw}\n#hud.first #nav{left:3.1vw}\n#hresult{display:none}\n#hud.first #hresult{display:flex;font-size:12px;border-top:1px solid var(--line);margin-top:5px;padding-top:5px;gap:8px}\n#touch{display:none}\n#modal{position:absolute;inset:0;background:#081324a8;display:grid;place-items:center;backdrop-filter:blur(6px);z-index:3}\n.glass{width:min(426px,94vw);padding:28px;border-radius:19px;max-height:93vh;overflow:auto}\n.glass h2{font-size:29px;letter-spacing:-1px;margin:7px 0 15px}\n.glass p{line-height:1.7;font-size:15px;margin-bottom:13px}\n.glass .split{padding:8px 0;border-bottom:1px solid var(--line)}\n.glass button{width:100%;margin-top:10px}\n@media (max-height:730px){.ledger{margin-top:13px;padding:11px 0}.job{padding:10px 12px}.job em{margin-top:4px}#board{padding-top:18px;padding-bottom:15px}#garageControls{padding:18px 22px}#selectors{margin-top:9px}.model{padding:10px}}\n@media(max-width:890px){:host{--board:332px}.brand{font-size:16px}#board{padding-left:15px;padding-right:15px}.job{font-size:14px}#selectors{gap:5px}.model{padding:9px;font-size:14px}.model span{font-size:11px}#garageControls{padding:15px}#garageControls .sub{font-size:12px}}\n@media(max-width:720px) and (orientation:portrait){\n#board{inset:47% 0 0;width:100%;padding:10px 16px 14px;border:0}\n#garageControls{inset:0 0 53%;padding:11px 15px}\n.brand{font-size:15px}.mark{width:30px;height:17px}.ledger{position:absolute;top:12px;right:16px;border:0;margin:0;padding:0}.ledger b{font-size:17px}.ledger span{display:none}\n#titleLine{margin-top:11px}h1{font-size:23px}\n#list{margin:8px -6px 8px 0}.job{padding:9px 13px;margin-bottom:6px}.job em{margin-top:4px}\n#garageControls .sub{font-size:11px}.model{font-size:13px;padding:8px 10px}.model span{font-size:11px;margin-top:3px}\n#name{font-size:24px}.icon{padding:9px;font-size:12px}#take{padding:13px 15px}\n#garageControls .row{gap:5px}#nav{left:8px;top:10px;padding:12px;width:186px;font-size:12px}#buttons{right:8px;top:10px;display:grid;grid-template-columns:repeat(2,1fr);gap:4px}#buttons .icon{font-size:11px}#city{font-size:17px}#msg{top:24%;font-size:13px;max-width:90vw;width:max-content}\n}\n@media(pointer:coarse),(max-width:800px){\n#touch{display:flex;position:absolute;bottom:10px;left:2%;width:96%;gap:7px;touch-action:none}#touch button{flex:1;height:clamp(48px,8vh,77px);background:#112132cc;touch-action:none;font-size:17px}#touch button:active{background:#875f24}#touch button:nth-child(3){margin-left:7%}\n#dash{bottom:calc(10vh + 16px);right:10px;padding:10px 15px;min-width:177px;font-size:12px}#dash strong{font-size:30px}#tips{display:none}#status{font-size:12px}\n}\n@media(max-height:500px){#board{padding-top:9px}.ledger{margin-top:6px;padding:6px 0}.ledger b{font-size:16px}h1{font-size:21px}#garageControls{padding:10px 16px}.model span{display:none}#tips{display:none}#nav{top:9px;left:9px;padding:9px 12px;font-size:12px;width:193px}#city{font-size:17px}#buttons{top:8px;right:8px}#msg{top:33%;font-size:12px}}\n\n.blind{position:absolute;top:51%;border-radius:8px;color:#ffca66;background:#231b13d4;padding:9px 13px;font-size:13px;font-weight:bold}\n#leftWarn{left:10px}#rightWarn{right:10px}\n@media (max-width:475px){#garageControls #buy{font-size:11px;padding:8px 7px}#garageControls .sub{font-size:10px}#garageControls .row{max-width:50%}.blind{font-size:11px}}\n\n#loading{position:fixed;inset:0;background:#111d29;display:grid;place-items:center;z-index:10;text-align:center;padding:22px}\n#loading p{margin:18px auto;line-height:1.55}\n@media (max-width:475px){#garageControls .row{max-width:55%}#garageControls .icon{font-size:11px;padding:9px 7px}}\n\n.fs{align-items:center;justify-content:center;display:inline-flex;gap:7px}\n.fs svg{height:16px;width:16px;flex-shrink:0;stroke:currentColor;fill:none;stroke-width:2}\n.fs.active svg{transform:rotate(180deg)}\n#garageControls .fs{padding:10px 11px}\n#notice{position:fixed;left:50%;bottom:16%;transform:translateX(-50%);z-index:20;text-align:center;width:min(410px,90%);padding:16px;background:#151f2df7;border-radius:12px;box-shadow:0 6px 20px #0006;pointer-events:none}\n#tuning{width:100%;margin:12px 0;accent-color:var(--accent)}\n.tuningEnds{display:flex;justify-content:space-between;font-size:12px;color:#b8c5d3;margin:-8px 0 14px}\n#steeringValue{float:right;color:var(--accent)}\n#camBtn{min-width:85px}\n@media(max-width:1140px){.fs span{display:none}}\n@media(max-width:960px){#garageControls .row{gap:4px}#garageControls .icon{padding:9px 7px;font-size:12px}#garageControls .sub{font-size:11px}}\n@media(max-width:800px){#buttons{gap:4px}#buttons .icon{padding:8px;font-size:12px}#camBtn{min-width:60px}}\n@media(max-width:720px) and (orientation:portrait){\n#garageControls .row{max-width:60%}#garageControls .icon{font-size:11px;padding:8px 6px}\n#hud.first #msg{top:25%;font-size:12px}\n#buttons .fs{grid-column:2;grid-row:3}\n#hud.first #nav{left:8px;padding:10px 12px;width:44vw}\n#hud.first #buttons{right:8px}\n#hud.first #hresult{font-size:10px;flex-wrap:wrap}\n#hud.first #city{font-size:15px}\n#hud.first .blind{top:56%}\n#hud.first #cargo{font-size:10px;letter-spacing:.5px}\n}\n@media(max-height:500px){\n#hud.first #nav{top:6px;left:8px;padding:6px 10px;width:176px}\n#hud.first #nav small{display:none}\n#hud.first #city{font-size:15px;margin-top:0}\n#hud.first #msg{top:21%;font-size:11px;padding:6px}\n#hud.first #hresult{font-size:11px}\n#hud.first .blind{top:34%}\n#hud.first #touch{justify-content:space-between}\n#hud.first #touch button{flex:0 1 11%}\n#hud.first #touch button:nth-child(3){margin-left:auto}\n}\n@media(max-width:640px) and (orientation:landscape){\n#buttons{display:grid;grid-template-columns:repeat(3,1fr)}\n#garageControls .split:first-child{flex-wrap:wrap;gap:3px}\n#garageControls .split small{display:none}\n.model i,.model span{display:none}\n.model{font-size:12px;padding:5px}\n}\n#modes{display:flex;gap:3px;padding:4px;border-radius:12px;background:#08121f90;margin-top:12px}\n#modes button{flex:1;background:none;border:1px solid transparent;padding:10px 0;font-size:13px;border-radius:8px;color:#c9d6e0;position:relative}\n#modes button:hover,#modes button:focus-visible{border-color:#ffbe50a0}\n#modes button[aria-pressed=true]{background:#324352;color:white;box-shadow:inset 0 -2px #ffc967}\n#modes #trialsTab,#modes #shopTab{color:#ffcb71}\n#modes .saved:after,#modes .completed:after{content:'';position:absolute;top:3px;right:4px;border-radius:100%;width:5px;height:5px;background:#6be4ac}\n.paint{padding:10px 13px;border-radius:11px;background:#203040;margin-bottom:8px}\n.paint .split{min-height:32px;font-size:14px}\n.paint .icon{padding:7px 10px;color:#ffca71}\n.palette{display:flex;gap:7px;margin:9px 0}\n.palette button{padding:0;flex:1;aspect-ratio:1;border:1px solid #ffffff3d;border-radius:50%;background:linear-gradient(145deg,#fff8,transparent 45%,#0004),var(--metal)}\n.palette button[aria-pressed=true]{outline:2px solid #ffc96c;outline-offset:2px}\n.shopNote{font-size:13px;margin:10px 0}\n.job.part{padding:12px 14px}\n.job.part b{color:#ffcb71;font-size:13px}\n.levels{display:block;width:50px;height:4px;background:#ffffff25;margin-top:9px;border-radius:6px;overflow:hidden}\n.levels i{display:block;height:100%;background:#71dfb6}\nbutton.trialCard{display:flex;align-items:center;text-align:left;gap:16px}\n.trialCard>span{display:grid;place-items:center;min-width:45px;height:45px;border-radius:12px;background:#ffbc4817;color:var(--accent)}\n.trialCard strong{font-size:17px}\n.trialCard em{display:block;font:normal 13px/1.35 Arial;color:#bfced9;margin:6px 0 7px}\n.trialCard small{color:#ffce7e;letter-spacing:.5px}\n#yard{position:fixed;inset:0;pointer-events:none;background:linear-gradient(#0414204f,transparent 18%,transparent 80%,#09172765)}\n#yard button{pointer-events:auto;touch-action:none}\n.trialTop,.trialKeys{display:flex;align-items:center;gap:9px}\n.trialTop{margin:14px auto 0;background:#101c29ef;border:1px solid #ffffff25;border-radius:14px;padding:10px 15px;max-width:min(580px,96vw)}\n.yardLabel{display:flex;flex-direction:column;flex:1}\n.yardLabel strong{font-size:19px;font-variant-numeric:tabular-nums}\n.yardLabel small{color:#bccfdd;letter-spacing:.5px}\n#trialClock{color:var(--accent)}\n#trialObjective,#roadAction{background:#101d2bee;padding:10px 15px;text-align:center;font-size:14px;font-weight:bold;border-radius:11px;width:max-content;max-width:95vw;margin:7px auto;color:white}\n#roadAction{position:absolute;top:38%;left:50%;transform:translateX(-50%);background:var(--accent);color:#182330;font-size:16px;padding:15px 20px}\n#pumpDistance{font-size:12px;color:#a6d6ff;margin-top:5px}\n.trialKeys{position:absolute;inset:auto 2.5% max(14px,env(safe-area-inset-bottom)) 2.5%}\n.trialKeys button{background:#102234e8;min-height:58px;min-width:80px;text-shadow:0 1px 5px #0001}\n.trialKeys button:active,.trialKeys #liftKey.ready{background:#ffbf55;color:#102234}\n.trialKeys>button:nth-child(-n+2){font-size:23px}\n.trialCenter{flex:1;text-align:center}\n#controlsHint{font-size:12px;color:#fff;text-shadow:0 1px 4px #070d18;margin-top:5px}\n#brakeKey{color:#ffcb78}\n#wheelGame{position:relative;width:min(224px,66vw,47vh);aspect-ratio:1;margin:0 auto 12px;border-radius:50%;background:radial-gradient(circle,#161e29 0 16%,#768897 17%,#334756 21%,#344856 48%,#abbcca 49%,#495967 54%,#121a23 56%,#25313d 65%,#08111b 68%);box-shadow:0 7px 22px #0004}\nbutton.bolt{position:absolute;width:20%;aspect-ratio:1;padding:0;transform:translate(-50%,-50%);border-radius:50%;margin:0;color:#14202d;font-size:17px;border:2px solid #fff9;background:linear-gradient(140deg,#f6fafc,#8fa4b4)}\nbutton.bolt:disabled{background:#62d3a9;opacity:1;border-color:#96ebcd}\nbutton.bolt:hover:enabled{background:#ffcb71}\n#nextBolt{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:var(--accent);font-size:24px}\n#boltHint{text-align:center;color:#ffcb71}\n@media(max-width:980px),(max-height:730px){#modes{margin-top:7px}#modes button{padding:8px 0;font-size:12px}}\n@media(max-width:780px),(max-height:560px){\n    #controlsHint{display:none}.trialTop{padding:7px;gap:4px;margin-top:7px}.trialTop .icon{padding:9px 7px;font-size:12px}\n    .yardLabel strong{font-size:14px}.yardLabel small{letter-spacing:0;font-size:10px}\n    #trialObjective{font-size:12px;padding:6px 9px;margin-top:4px}\n    .trialKeys{gap:4px;bottom:9px}.trialKeys button{padding:8px 3px;min-width:0;flex:1;font-size:12px;min-height:50px}\n    .trialCenter{flex:1.55}.trialCenter button{width:100%}\n    .glass{padding:18px}.glass p{font-size:14px;margin-bottom:7px}\n    .glass h2{font-size:23px;margin:4px 0 9px}\n    button.trialCard{padding:9px;gap:10px}\n    #pumpDistance{font-size:10px}#hud.first #msg{top:max(26%,157px)}\n}\n@media(max-height:500px){\n    #modes{margin-top:4px;padding:1px}#modes button{padding:5px 0}\n    #board{padding-bottom:6px}#titleLine .icon{padding:6px 9px}#list{margin:4px -7px 4px 0}#take{padding:9px 12px}\n    #hud.first #msg,#msg{top:31%;max-width:50vw}\n    #roadAction{top:46%}.trialKeys button{min-height:43px;max-width:84px}\n    .trialTop{max-width:450px;margin-top:4px;padding:4px 8px}.trialTop button{padding:6px}\n}\n:host{position:fixed;inset:0;z-index:7;background:transparent;display:block}:host([hidden]){display:none!important}#gesture{position:absolute;inset:0;touch-action:none}#toTown{margin-left:auto;color:var(--accent);padding:4px 11px;font-size:14px;min-height:31px}</style><div id=\"gesture\"></div>\n<div id=\"loading\"><div><div class=\"brand\"><i class=\"mark\"></i>Северный тракт</div><p id=\"loadText\">Загружаем тягачи…</p></div></div>\n<div id=\"home\">\n<div id=\"board\">\n<div class=\"brand\"><i class=\"mark\"></i>Автобаза<button class=\"icon\" id=\"toTown\" data-truck=\"exitTown()\">← В город</button></div>\n<div class=\"ledger split\"><span class=\"sub\" id=\"rank\"></span><b id=\"balance\"></b></div>\n<div id=\"titleLine\" class=\"split\"><h1 id=\"titleText\">Биржа грузов</h1><button class=\"icon\" data-truck=\"help()\">Управление</button></div>\n<nav id=\"modes\" aria-label=\"Гараж\">\n<button id=\"shortTab\" data-truck=\"bookTab(false)\">Рейсы</button>\n<button id=\"longTab\" data-truck=\"bookTab(true)\">Дальние</button>\n<button id=\"trialsTab\" data-truck=\"challenges()\">Задания</button>\n<button id=\"shopTab\" data-truck=\"shop()\">Тюнинг</button>\n</nav>\n<div id=\"list\"></div>\n<button class=\"go\" id=\"take\" data-truck=\"primaryAction()\"></button>\n</div>\n<section id=\"garageControls\">\n<div class=\"split\"><div><h2 id=\"name\"></h2><p class=\"sub\" id=\"spec\"></p></div>\n<div class=\"row\"><button id=\"buy\" class=\"icon\" data-truck=\"buy()\"></button><button class=\"icon\" data-truck=\"inspect(true)\">Обзор 360°</button><button class=\"fs icon\" data-truck=\"fullscreen()\" aria-label=\"На весь экран\" title=\"На весь экран (F)\"><svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6\"/></svg><span>На весь экран</span></button></div></div>\n<div><div class=\"split\"><small>Выбор тягача</small><span class=\"sub\" id=\"rent\"></span></div><div id=\"selectors\"></div></div>\n</section>\n</div>\n<div id=\"inspect\" hidden><button class=\"fs icon\" data-truck=\"fullscreen()\" aria-label=\"На весь экран\" title=\"На весь экран (F)\"><svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6\"/></svg><span>На весь экран</span></button><button class=\"icon\" id=\"orbit\" data-truck=\"toggleOrbit()\">Остановить</button><button class=\"icon\" data-truck=\"inspect(false)\">Назад</button></div>\n<div id=\"hud\" hidden>\n<div id=\"cab\" hidden></div>\n<section id=\"nav\" class=\"floating\"><small id=\"cargo\"></small><h2 id=\"city\"></h2><div id=\"bar\"><i id=\"progress\"></i></div><div class=\"split\"><span class=\"sub\" id=\"left\"></span><b id=\"eta\"></b></div><div id=\"pumpDistance\" hidden></div><div class=\"split\" id=\"hresult\"></div></section>\n<div id=\"buttons\"><button class=\"icon\" id=\"camBtn\" data-truck=\"camera()\">Камера</button><button class=\"icon\" id=\"cruise\" data-truck=\"cruise()\">Круиз</button><button class=\"icon\" data-truck=\"mute()\" id=\"audio\">Звук</button><button class=\"icon\" data-truck=\"pause()\">Пауза</button><button class=\"fs icon\" data-truck=\"fullscreen()\" aria-label=\"На весь экран\" title=\"На весь экран (F)\"><svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6\"/></svg><span>На весь экран</span></button></div>\n<div class=\"floating\" id=\"tips\">W / S　Газ и тормоз　　 A / D　Руль<br>С　Камера　　 K　Круиз　　 Esc　Пауза</div>\n<div id=\"dash\" class=\"floating\"><div class=\"split\"><div><strong id=\"speed\">0</strong> км/ч</div><span id=\"gear\">A1</span></div>\n<div class=\"split\" id=\"status\"><span>Бак <b id=\"fuel\"></b></span><span>Груз <b id=\"health\"></b></span></div></div>\n<div id=\"leftWarn\" class=\"blind\" hidden>← Авто слева</div><div id=\"rightWarn\" class=\"blind\" hidden>Авто справа →</div><div id=\"msg\"></div>\n<button id=\"roadAction\" class=\"go\" data-truck=\"startRepair()\" hidden>Помочь · E　+500 ₽</button>\n<div id=\"touch\"><button data-key=\"KeyA\">←</button><button data-key=\"KeyD\">→</button><button data-key=\"KeyS\">Стоп</button><button data-key=\"KeyW\">Газ</button></div>\n</div>\n<div id=\"yard\" hidden>\n    <div class=\"trialTop\">\n        <div class=\"yardLabel\"><strong id=\"trialName\"></strong><small id=\"trialBest\"></small></div>\n        <div class=\"yardLabel\"><strong id=\"trialClock\"></strong><small id=\"trialScore\"></small></div>\n        <button class=\"icon\" data-truck=\"pauseTrial()\">Пауза</button>\n        <button class=\"icon\" data-truck=\"leaveTrial()\">Выйти</button>\n    </div>\n    <div id=\"trialObjective\"></div>\n    <div class=\"trialKeys\">\n        <button data-yard=\"KeyA\" aria-label=\"Влево\">←</button><button data-yard=\"KeyD\" aria-label=\"Вправо\">→</button>\n        <div class=\"trialCenter\">\n            <button id=\"liftKey\" data-truck=\"handleLift()\">Поднять · E</button>\n            <button id=\"brakeKey\" data-yard=\"Space\">Стоп</button>\n            <div id=\"controlsHint\"></div>\n        </div>\n        <button id=\"reverseKey\" data-yard=\"KeyS\"></button><button id=\"gasKey\" data-yard=\"KeyW\"></button>\n    </div>\n</div>\n<div id=\"notice\" hidden></div><div id=\"modal\" hidden><section class=\"glass\" id=\"dialog\"></section></div>\n";

const db=cityAssets.freight, T=THREE, $=id=>ui.getElementById(id)
const {sin,cos,min,max,abs,atan,PI,sqrt,exp}=Math
const clip=(x,l,h)=>max(l,min(h,x)), mix=(a,b,k)=>a+(b-a)*k, vec=(...a)=>new T.Vector3(...a)

const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.065,1050)
const sun=new T.DirectionalLight(0xffedce,2.24),fill=new T.HemisphereLight(0xe4efff,0x89715c,1.08)
sun.position.set(-5,11,-4);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.25,far:40})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.018;sun.shadow.bias=-.0002
scene.add(sun,sun.target,fill)
const group=p=>{let g=new T.Group();p.add(g);return g}
function mesh(p,geo,mat,x=0,y=0,z=0){
    let o=new T.Mesh(geo,mat);p.add(o);o.position.set(x,y,z);return o
}
const cube=new T.BoxGeometry(),plain={}
function box(p,c,x,y,z,w,h,d){
    const m=typeof c==='object'?c:(plain[c]??=new T.MeshLambertMaterial({color:c}))
    const obj=mesh(p,softBox(cube,w,h,d),m,x,y,z);obj.scale.set(w,h,d);return obj
}
const basic=(c)=>new T.MeshBasicMaterial({color:c})
function environment(studio){
    // Linear HDR latitude/longitude map, prefiltered to approximate rough reflections.
    const W=512,H=256,pixels=new Uint16Array(W*H*4)
    for(let i=0;i<W*H;i++){
        const a=((i%W)/W-.5)*2*PI,b=(Math.floor(i/W)/H-.5)*PI
        const y=sin(b),x=cos(b)*cos(a),z=cos(b)*sin(a)
        let r,g,bl
        if(studio){
            const floor=.12+.21*(1+y)
            r=floor*.62;g=floor*.79;bl=floor
            if(y>0){
                let strip=(abs(y-.29)<.09 && abs(sin(a*2.7+.3))>.44)||(abs(y-.78)<.12 && cos(a*4)>.02)
                const vert=y<.7&&abs(sin(a*4+.9))<.093
                const power=strip?4.9:vert?3.5:y>.91?2.75:.23+max(0,sin(a*3.1))*.18
                r=power*(x<0?1:.86); g=power; bl=power*(x<0?.91:1.16)
            }else if(y>-.09){r=.025;g=.033;bl=.052}
        }else{
            const trees=.045+.037*sin(41*a)+.026*sin(92*a)+.018*sin(167*a)
            const f=1-clip(y*1.35,0,1)
            r=.22+f*.95;g=.47+f*.82;bl=.88+f*.55
            if(y<trees){r=.058;g=.096;bl=.066}
            if(y<-.03){r=.14;g=.148;bl=.16}
            let glow=Math.pow(max(0,-.55*x+.68*y+.483*z),60)
            r+=glow*12;g+=glow*10;bl+=glow*7
        }
        let k=i*4
        for(const v of [r,g,bl,1])pixels[k++]=T.DataUtils.toHalfFloat(v)
    }
    const tex=new T.DataTexture(pixels,W,H,T.RGBAFormat,T.HalfFloatType)
    tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true
    return tex
}
let indoor=environment(true),outdoor=environment(false)
scene.environment=indoor
function binary(s,Type){
    if(Uint8Array.fromBase64)return new Type(Uint8Array.fromBase64(s).buffer)
    let raw=atob(s),a=new Uint8Array(raw.length)
    for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(i)
    return new Type(a.buffer)
}
const geometryCache={},surfaces=Object.values(db.materials).map(([c,...p])=>[new T.Color('#'+c),p])
function unpack(id){
    if(geometryCache[id])return geometryCache[id]
    const g=new T.BufferGeometry(),m=db[id],p=Float32Array.from(binary(m.p,Int16Array),q=>q*.0005)
    let n=binary(m.n,Int8Array),len=p.length/3,normal=new Int8Array(p.length),col=new Float32Array(p.length),info=new Float32Array(len*4)
    for(let i=0;i<len;i++){
        normal.set(n.subarray(i*4,i*4+3),i*3)
        let [c,params]=surfaces[n[i*4+3]]
        c.toArray(col,i*3);info.set(params,i*4)
    }
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    g.setAttribute('color',new T.BufferAttribute(col,3))
    g.setAttribute('finish',new T.BufferAttribute(info,4))
    g.setIndex(new T.BufferAttribute(binary(m.i,len<=65535?Uint16Array:Uint32Array),1))
    return geometryCache[id]=g
}
let braking={value:0},lamps={value:0}
const finish=new T.MeshPhysicalMaterial({vertexColors:true,envMapIntensity:.72,clearcoat:1,clearcoatRoughness:.12})
finish.onBeforeCompile=s=>{
    s.uniforms.braking=braking;s.uniforms.lamps=lamps
    s.vertexShader='attribute vec4 finish;varying vec4 vFinish;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=finish;')
    s.fragmentShader='varying vec4 vFinish; uniform float braking;uniform float lamps;\n'+s.fragmentShader
        .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.x;')
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=vFinish.y;')
        .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
            material.clearcoat=vFinish.z;
            totalEmissiveRadiance=diffuseColor.rgb*vFinish.w*(1.0+(vFinish.w<1.?braking*6.0:lamps));`)
}
function vehicle(id,parent){
    let root=group(parent)
    const solid=mesh(root,unpack(id),finish)
    solid.castShadow=solid.receiveShadow=true
    root.userData.axles=[]
    for(let [x,y,z] of db[id].wheels||[]){
        const hub=group(root);hub.position.set(x,z,-y)
        let w=mesh(hub,unpack('wheel'),finish);w.scale.x=Math.sign(x)
        w.castShadow=w.receiveShadow=true;root.userData.axles.push(hub)
    }
    return root
}
function roll(root,d,turn=0,base=1){
    // Ackermann geometry, positive world X is to the driver's right.
    const tangent=Math.tan(turn)
    for(let h of root.userData.axles){
        h.children[0].rotation.x=-d/.522
        if(h.position.z< -2)h.rotation.y=atan(tangent/(1+h.position.x*tangent/base))
    }
}
// Soft contact under the tyres supplements directional shadows.
const shadeTex=(()=>{
    const c=document.createElement('canvas');c.width=c.height=128
    const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,5,64,64,64)
    g.addColorStop(0,'#000f');g.addColorStop(.51,'#000b');g.addColorStop(1,'#0000')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
    return new T.CanvasTexture(c)
})()
function shade(p,x,z,w,l,alpha=.72){
    let plane=mesh(p,new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({map:shadeTex,transparent:true,opacity:alpha,depthWrite:false}),x,.025,z)
    plane.rotation.x=-PI/2;return plane
}
const showroom=group(scene),roadGroup=group(scene),rig=group(scene)
const ground=new T.MeshStandardMaterial({color:0x273440,roughness:.48,metalness:.15,envMapIntensity:.12})
const platform=mesh(showroom,new T.PlaneGeometry(200,200),ground)
platform.rotation.x=-PI/2;platform.receiveShadow=true
for(let r of [6.45,6.51,7.88]){
    const ring=mesh(showroom,new T.RingGeometry(r,r+(r>7?.017:.023),192),basic(0x4e6278),0,.004,0)
    ring.rotation.x=-PI/2
}
const rim=new T.DirectionalLight(0xcceaff,1.6);rim.position.set(1,2.7,4.7);showroom.add(rim)
const mounted={}
let economy=false,tractor,originZ=0,spin=-.66,tilt=.205,zoom=1
function mount(id){
    if(tractor)tractor.visible=false
    tractor=mounted[id]??=vehicle(id,rig)
    tractor.visible=true
    originZ=id==='Bars'?3.69:2.13
    if(!tractor.userData.shadow){
        tractor.userData.shadow=shade(tractor,0,-originZ+1,5.6,id==='Bars'?14.8:10.4)
        for(let h of tractor.userData.axles)shade(tractor,h.position.x,h.position.z,1.12,1.82,.92)
    }
}
function layout(){if(jobMode!=='truck')return;
    renderer.setPixelRatio(economy?Math.min(.82,850/innerWidth):Math.min(window.devicePixelRatio,1.65))
    renderer.setSize(innerWidth,innerHeight,false)
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
window.addEventListener('resize',layout);layout()
function garage(){
    scene.background=new T.Color(0x161f2b)
    scene.environment=indoor;showroom.visible=rig.visible=true;roadGroup.visible=false;scene.fog=new T.FogExp2(0x161f2b,.020)
    rig.position.set(0,0,originZ);rig.rotation.y=0
    sun.color.set(0xffedce);sun.castShadow=true;sun.position.set(-5,11,-5);sun.target.position.set(0,0,0)
    sun.intensity=2.4;fill.intensity=.8
    renderer.shadowMap.needsUpdate=true
    roll(tractor,0)
}
function lookAtTruck(dx=0,dy=0,w=innerWidth,h=innerHeight){
    let radius=(originZ>3?12.4:10.15)*zoom*max(1,1.72/(w/h))
    scene.fog.density=min(.02,.29/radius);cam.fov=36;cam.near=.1;cam.far=240
    cam.position.set(radius*cos(tilt)*sin(spin),1.87+radius*sin(tilt),-radius*cos(tilt)*cos(spin))
    cam.lookAt(0,1.87,0)
    cam.setViewOffset(innerWidth,innerHeight,-dx,-dy,innerWidth,innerHeight);cam.updateProjectionMatrix()
}

// Tileable value noise. Each band is periodic at both edges of the sheet.
function periodicBand(seed,w,h){
    const rnd=randFactory(seed),v=Float32Array.from({length:w*h},()=>rnd()-.5)
    return (u,t)=>{
        const x=u*w,y=t*h,a=Math.floor(x),b=Math.floor(y),f=x-a,g=y-b
        const nx=(a+1)%w,i=b*w,j=(b+1)%h*w
        return mix(mix(v[i+a],v[i+nx],f),mix(v[j+a],v[j+nx],f),g)
    }
}
function asphaltSurface(c,w,h){
    const rnd=randFactory(4011),coarse=periodicBand(214,17,31),grit=periodicBand(57,241,436),age=periodicBand(8,41,9)
    const data=c.createImageData(w,h),a=data.data
    // A tile spans all four lanes. Each wheel path gets a slightly different
    // width and irregular edges. A scraped aggregate strip catches the light.
    for(let j=0;j<h;j++){
        const v=j/h,bias=.053*sin(PI*6*v)+.031*sin(PI*18*v)
        for(let i=0;i<w;i++){
            const u=i/w,x=abs((u-.5)*16.5),mid=x>3.83?5.72:1.91
            const patch=coarse(u,v),small=grit(u,v),wear=age(u,v)
            const line=abs(abs(x-mid+bias+small*.082)-.817)
            const tracks=max(0,1-line/(.53+patch*.22))
            const edge=clip((x-7.06)*1.12,0,1)
            const bright=81+10*patch+20*small+8*wear+(rnd()-.5)*31
            const level=bright-tracks*(9+wear*8)+edge*(12+small*12)
            const q=4*(i+j*w)
            a[q]=level-4+edge*6;a[q+1]=level-1+edge*2;a[q+2]=level+2-edge*8;a[q+3]=255
        }
    }
    c.putImageData(data,0,0)
    // Sealed cracks and old repairs are kept out of the paint layer.
    c.lineCap=c.lineJoin='round'
    for(let j=0;j<10;j++){
        let x=rnd()*.88*w,y=rnd()*.86*h
        const rw=19+rnd()*73,rh=27+rnd()*114
        c.fillStyle=j%3?'#1a1b231f':'#a3a29b18'
        c.strokeStyle='#28293147';c.lineWidth=.85
        c.beginPath();c.moveTo(x,y);c.lineTo(x+rw,y+1.6);c.lineTo(x+rw+2,y+rh);c.lineTo(x-1,y+rh+1)
        c.closePath();c.fill();c.stroke()
    }
    for(let j=0;j<37;j++){
        let x=rnd()*w,y=rnd()*h
        const ax=rnd()*6-3,ay=rnd()*4-2
        c.beginPath();c.moveTo(x,y)
        for(let k=0;k<11+Math.floor(rnd()*18);k++){
            x+=ax+7*rnd()-3.5;y+=ay+9*rnd()-4.5
            c.lineTo(x,y)
        }
        c.strokeStyle='#19192059';c.lineWidth=.69+1.17*rnd();c.stroke()
    }
    for(let j=0;j<420;j++){
        const p=rnd(),x=rnd()*w,y=rnd()*h,len=12+190*rnd()
        c.strokeStyle=p>.5?'#24262821':'#beb9ae12'
        c.lineWidth=.51+1.41*rnd()
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+2*rnd(),y+.67*len,x+4*rnd()-2,y+len);c.stroke()
    }
}
function pebbles(c,w,h){
    const rand=randFactory(486),data=c.createImageData(w,h),u=data.data
    const bands=periodicBand(113,28,5)
    for(let i=0;i<w*h;i++){
        const n=118+23*bands(i%w/w,Math.floor(i/w)/h)+75*(rand()-.5)
        u.set([n+4,n,n-8,255],i*4)
    }
    c.putImageData(data,0,0)
    for(let j=0;j<32000;j++){
        const x=w*rand(),y=h*rand(),d=.56+2.19*rand()**3
        c.fillStyle=rand()<.4?'#5c544ba3':'#afa798b3'
        c.fillRect(x,y,d,d*.68);c.fillStyle='#35312a59';c.fillRect(x,y+d*.69,d,1)
    }
}
function roadPaint(c,w,h){
    const rnd=randFactory(28)
    c.fillStyle='#ebede9';c.fillRect(0,0,w,h)
    for(let i=0;i<7900;i++){
        c.fillStyle=rnd()>.87?'#333334aa':'#70706959'
        c.fillRect(rnd()*w,rnd()*h,rnd()*1.46,1+6*rnd())
    }
}
function vergeSurface(c,w,h){
    const rnd=randFactory(318),cover=periodicBand(842,5,7),hue=periodicBand(82,29,25),grain=periodicBand(6,125,124)
    const data=c.createImageData(w,h),p=data.data
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const u=i/w,v=j/h
        const b=cover(u,v),s=hue(u,v),l=205+52*b+32*s+35*grain(u,v)+rnd()*39
        p.set([l+s*32,l,l-7-b*58,255],4*(j*w+i))
    }
    c.putImageData(data,0,0)
}
function sharedSurface(map,color=0xffffff){
    const m=new T.MeshLambertMaterial({map,color})
    m.userData.roadSurface=true
    return m
}
function highwayMaterials(){
    const paint=bitmap(128,512,roadPaint,true)
    return [
        sharedSurface(bitmap(1024,2048,asphaltSurface,true)),sharedSurface(paint),
        sharedSurface(paint,0xffcb61),sharedSurface(bitmap(512,512,pebbles,true)),
        bitmap(512,512,vergeSurface,true)
    ]
}
function stripeUV(mat,x,s){
    if(mat===tar)return [x/16.5+.5,s/47.5]
    if(mat===sideRoad)return [x/7.6,s/7.6]
    if(mat===laneMark||mat===yellowMark)return [x*2.7,s/4.2]
    if(mat===verge)return [x/27,s/27]
    return [x/8,s/8]
}
// Roll-formed steel section, looking along a one-metre length of W-beam.
// The strips are instanced and stretched to meet the next mounting post.
function steelRail(){
    const profile=[[.058,-.175],[.058,-.151],[-.045,-.118],[-.045,-.079],[.046,-.024],[.046,.024],
                   [-.045,.079],[-.045,.118],[.058,.151],[.058,.172],[.097,.172]]
    const g=new T.BufferGeometry(),pts=[],idx=[]
    profile.forEach(([x,y],j)=>{
        pts.push(x,y,-.5,x,y,.5)
        const i=j*2
        if(j)idx.push(i-2,i-1,i,i,i-1,i+1)
    })
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setIndex(idx);g.computeVertexNormals()
    const railMat=new T.MeshStandardMaterial({metalness:.52,roughness:.48,flatShading:true,side:T.DoubleSide})
    return woodlandMesh(g,railMat)
}
function roadFurniture(item,rect,k,s,town){
    if(!town){
        const angle=-atan(slope(s))
        if(cos(s*.016+route+k)>.36){
            const tangent=(curve(s+5)-curve(s-5))*.1
            const yaw=-atan(tangent)
            const x=k*9.23+.5*(curve(s+5)+curve(s-5))-curve(s)
            item(guardBeam,0xb7bdbe,x,.787,s,1,1,10.06/cos(yaw),yaw+(k>0?0:PI))
            for(const q of [-5,0]){
                rect(0x687484,k*9.351,.371,s+q,.131,.929,.193,yaw)
                rect(0x535f68,k*9.296,.791,s+q,.21,.203,.081,yaw)
                rect(0xbdc7cb,k*9.17,.786,s+q,.083,.061,.118,yaw)
            }
        }
        // Delineators and recessed reflectors along the shoulder.
        rect(0xe4e4dd,k*8.89,.519,s,.156,1.059,.227,angle)
        rect(0x252f35,k*8.89,.835,s,.172,.223,.246,angle)
        rect(k>0?0xffba57:0xffffff,k*8.89+.14*slope(s),.838,s-.129,.099,.087,.031,angle)
        if(!economy){
            rect(0x333635,k*7.942,.009,s,.158,.037,.224,angle)
            rect(0xffefd0,k*7.942,.028,s-.016,.111,.025,.146,angle)
            rect(0x6a6654,k*7.978,-.004,s+4,.335,.017,1.236,angle)
        }
    }
    if(k===1&&!economy){
        rect(0x453e30,0,.011,s,.163,.043,.194)
        rect(0xffb03e,0,.033,s,.112,.031,.13)
    }
}
function mergeArrow(parent,s){
    // Position an asphalt stencil in road coordinates instead of screen space.
    const path=[[-.16,0],[.16,0],[.16,1.58],[1.3,3.54],[1.62,3.02],[1.97,5.51],[.373,4.259],[.97,4.036],[-.16,1.84]]
    const pts=path.map(([x,v])=>new T.Vector2(x,v))
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(path.flatMap(([x,v])=>[curve(s+v)+5.71+x,.006,-s-v]),3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(path.flatMap(([x,v])=>[x*2,v*.25]),2))
    geo.setIndex(T.ShapeUtils.triangulateShape(pts,[]).flat());geo.computeVertexNormals()
    mesh(parent,geo,laneMark)
}

// Route distances and all rigid bodies are in metres, with -Z forward.
let route=0,terrain=null,weather=0,arrival,bay,station
const curve=s=>31*sin(.0078*s+route*1.6)+10*sin(.0155*s+route*.78)+4*sin(.024*s+route)
const slope=s=>(curve(s+1)-curve(s-1))*.5
function put(o,s,x=0,height=0){
    o.position.set(curve(s)+x,height,-s)
    o.rotation.y=-atan(slope(s))
}
function randFactory(seed){
    let t=seed
    return ()=>{t=(Math.imul(t,1664525)+1013904223)>>>0;return t/4294967296}
}
function bitmap(w,h,paint,repeat=false){
    let c=document.createElement('canvas');c.width=w;c.height=h
    paint(c.getContext('2d'),w,h)
    let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
    if(repeat){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4}
    return tex
}
let groundTex=bitmap(512,512,(ctx,w,h)=>{
    let a=ctx.createImageData(w,h),rand=randFactory(12)
    for(let i=0;i<w*h;i++){
        let v=193+rand()*62
        a.data.set([v,v,v,255],i*4)
    }
    ctx.putImageData(a,0,0)
},true)
function noiseMat(c){return new T.MeshLambertMaterial({color:c,map:groundTex})}
const [tar,laneMark,yellowMark,sideRoad,vergeTexture]=highwayMaterials()
function stripData(mat,l,r,height,start,end,step,skip,data){
    const {points,uv,ix}=data
    for(let a=start;a<end;a+=step+skip){
        let b=min(end,a+step),i=points.length/3
        for(let s of [a,b])for(let x of [l,r]){
            // Taper the approach and departure instead of a square slab.
            if(l>8&&mat===tar&&x===r){
                const q=clip(min(s-start,end-s)/58,0,1)
                x=l+.01+(r-l)*q*q*(3-2*q)
            }
            points.push(curve(s)+x,height,-s)
            uv.push(...stripeUV(mat,x,s))
        }
        ix.push(i,i+1,i+2,i+1,i+3,i+2)
    }
    return data
}
function roadStrip(parent,mat,l,r,height,start,end,step=5,skip=0){
    return stripMesh(parent,mat,stripData(mat,l,r,height,start,end,step,skip,{points:[],uv:[],ix:[]}))
}
function stripMesh(parent,mat,{points,uv,ix}){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingSphere()
    const o=mesh(parent,geo,mat)
    o.receiveShadow=true
    return o
}
const sky=mesh(roadGroup,new T.SphereGeometry(855,32,14),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{warm:{value:0}},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform float warm;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    void main(){
        vec3 n=normalize(dir);float y=max(.001,n.y);
        vec3 horizon=mix(vec3(.69,.85,.98),vec3(1.,.51,.274),warm);
        vec3 c=mix(horizon,mix(vec3(.085,.35,.74),vec3(.11,.14,.31),warm),pow(min(1.,y*1.52),.55));
        float a=max(0.,dot(n,normalize(vec3(-.57,.38-.225*warm,-1.))));
        vec2 uv=n.xz/(y+.04)*2.35;
        float mist=noise(uv)*.56+noise(uv*2.35)*.28+noise(uv*5.2)*.12+noise(uv*12.)*.04;
        float cover=smoothstep(.477,.786,mist)*smoothstep(.0,.13,y);
        c=mix(c,mix(vec3(1.,.987,.965),vec3(.98,.598,.409),warm),cover*.84);
        c+=vec3(1.,.787,.429)*(pow(a,9.)*.4+pow(a,118.)*.61+smoothstep(.99945,.99975,a));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
    }`
}))
// Let existing opaque depth reject hidden sky fragments before cloud noise.
sky.renderOrder=10
const shadowQuad=new T.PlaneGeometry(1,1)
shadowQuad.rotateX(-PI/2)
const treeShade=new T.MeshBasicMaterial({transparent:true,map:shadeTex,opacity:.48,depthWrite:false})
let roundGeo=new T.DodecahedronGeometry(1),treeBark=new T.CylinderGeometry(.7,1,1,7)
let sceneryMat=new T.MeshLambertMaterial({flatShading:true}),hillsMat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
function hills(parent){
    let random=randFactory(36)
    for(let i=0;i<3;i++){
        let a=[],c=[],count=171
        function profile(t,z){
            return 36+19*i+26*sin(5*t+i*.72)+8*cos(14*t)+z*random()*.35
        }
        let grids=[]
        for(let x=0;x<count;x++){
            let t=2*PI*x/(count-1),h=max(25,profile(t,25)),r=304+i*95
            grids.push([[-30,r-97],[h*.52,r-53+random()*32],[h*.84,r-22],[h,r]].map(([y,s])=>[sin(t)*s,y,cos(t)*s]))
        }
        grids[count-1]=grids[0]
        for(let x=0;x<count-1;x++)for(let y=0;y<3;y++){
            for(let q of [grids[x][y],grids[x+1][y],grids[x][y+1],grids[x+1][y],grids[x+1][y+1],grids[x][y+1]]){
                a.push(...q);c.push(...new T.Color(q[1]>90&&i>0?0xcad4da:y>0?0x536774:0x314f49).toArray())
            }
        }
        let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals()
        hillsMat.side=T.DoubleSide;mesh(parent,g,hillsMat)
    }
}
const ridges=group(roadGroup);hills(ridges)
function sign(parent,s,x,text,sub,color='#105c53',wide=5.5,height=2.1,h=3.1){
    const map=bitmap(768,288,(ctx,w,h)=>{
        ctx.fillStyle=color;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#fcfcf8';ctx.lineWidth=7;ctx.strokeRect(10,10,w-20,h-20)
        ctx.textAlign='center';ctx.fillStyle='white';ctx.font='bold 72px Arial';ctx.fillText(text,w/2,125,w-42)
        ctx.font='48px Arial';ctx.fillText(sub,w/2,219,w-50)
    })
    let support=group(parent);put(support,s,x)
    mesh(support,new T.PlaneGeometry(wide,height),new T.MeshBasicMaterial({map}),0,h,0)
    for(let k of [-1,1])box(support,0x737e85,k*wide*.32,h/2,-.09,.12,h,.12)
    return support
}
// Keep only nearby sectors. Every sector has its own seed so a saved ride
// can be reopened in the same forest without generating the preceding road.
const sectors=new Map()
let pumps=[],stops=[],helpPoint=Infinity,sectorIndex=null,verge
function freeSector(part){
    part.traverse(o=>{
        if(o.isInstancedMesh)o.dispose()
        if(woodland.has(o.geometry))return
        if(o.geometry&&![cube,treeBark,roundGeo,shadowQuad,geometryCache.cityWheel].includes(o.geometry))o.geometry.dispose()
        if(o.material?.userData.roadSurface)return
        if(o.material?.map===shadeTex)o.material.dispose()
        if(o.material?.map&&o.material.map!==groundTex&&o.material.map!==shadeTex){o.material.map.dispose();o.material.dispose()}
    })
    terrain.remove(part)
}
function releaseRoute(){
    if(!terrain)return
    clearPrefetch()
    for(const part of sectors.values())freeSector(part)
    sectors.clear();sectorIndex=null
    verge.dispose();roadGroup.remove(terrain);terrain=null
}
function generateRoute(job){
    releaseRoute();terrain=group(roadGroup)
    const len=job.l
    pumps=job.long?Array.from({length:len/2500-1},(_,i)=>(i+1)*2500):[Math.floor(len*.52)]
    stops=job.long?Array.from({length:Math.ceil(len/10000)},(_,i)=>i*10000+1150):[Math.floor(len*.26)]
    station=pumps.find(s=>s+110>ride.d)??Infinity
    helpPoint=stops.find(s=>s+110>ride.d)??Infinity
    verge=sharedSurface(vergeTexture,[0x778749,0x989956,0x7c9a63][route%3])
    streamRoad(ride.d)
    weather=route%2
    sky.material.uniforms.warm.value=weather
    scene.fog=new T.FogExp2(weather?0xe1b398:0xb6d5e4,.0039)
    scene.environment=outdoor
    fill.intensity=weather?.81:1.55
    sun.intensity=weather?2.45:3.24
    sun.color.set(weather?0xffbe82:0xfff0d7)
    sun.position.set(-6,8,-9);sun.target.position.set(0,0,0)
    sun.castShadow=false;showroom.visible=false;roadGroup.visible=true
    cam.clearViewOffset();cam.far=1020;
}
// The scene still contains exactly six sectors. A seventh is built off-scene
// in small idle slices, then attached at the original 200 m boundary.
let prefetch=null
const idleRoad=typeof window.requestIdleCallback==='function'
function clearPrefetch(){
    if(!prefetch)return
    const {part,task}=prefetch
    if(task!=null){
        if(idleRoad)cancelIdleCallback(task)
        else clearTimeout(task)
    }
    prefetch=null
    freeSector(part)
}
function sectorWork(index){
    const part=new T.Group()
    part.userData.chunk=index*200
    return {part,index,steps:buildSector(part,index*200,routeJob),ready:false,task:null}
}
function advancePrefetch(job){
    const run=deadline=>{
        if(job!==prefetch)return
        job.task=null
        const until=performance.now()+1
        do{
            if(job.steps.next().done){job.ready=true;return}
        }while(performance.now()<until&&(!deadline||deadline.timeRemaining()>1))
        advancePrefetch(job)
    }
    job.task=idleRoad?requestIdleCallback(run,{timeout:60}):setTimeout(run,20)
}
function streamRoad(d){
    const i=Math.floor(d/200)
    if(i===sectorIndex)return
    sectorIndex=i
    for(const [j,obj] of sectors){
        if(j<i-2||j>i+3){freeSector(obj);sectors.delete(j)}
    }
    for(let j=i-2;j<=i+3;j++)if(!sectors.has(j)){
        const job=prefetch?.index===j?prefetch:sectorWork(j)
        if(job===prefetch){
            if(job.task!=null){
                if(idleRoad)cancelIdleCallback(job.task)
                else clearTimeout(job.task)
            }
            prefetch=null
        }
        // Teleports, loading saves and very slow devices use the same generator.
        if(!job.ready)while(!job.steps.next().done){}
        sectors.set(j,job.part);terrain.add(job.part)
    }
    clearPrefetch()
    if((i+1)*200<=routeJob.l+49){
        prefetch=sectorWork(i+4)
        advancePrefetch(prefetch)
    }
}
function* buildSector(terrain,chunk,job){
    const len=job.l,end=chunk+200,padStart=len-112
    const here=s=>s>=chunk&&s<end
    const landscape=job.long&&chunk>=200&&end<len?(Math.floor((chunk+400)/1200)+route)%5:-1
    const open=landscape===1||landscape===3
    if(landscape===1){
        const rotors=terrain.userData.rotors=[]
        for(let i=0;i<2;i++){
            const t=chunk+45+100*i,side=i?1:-1
            const post=group(terrain)
            put(post,t,side*(62+11*randFactory(t)()))
            post.rotation.y=side*-.42
            box(post,0xc3ccce,0,17,0,1.27,34,1.27)
            box(post,0xec6a34,0,6,0,1.29,1,1.29)
            box(post,0xf1eddd,0,34,0,2.4,2.3,4)
            const blades=group(post);blades.position.set(0,34,2.72)
            box(blades,0xef6431,0,0,.33,1.8,1.8,1.39)
            for(let k=0;k<3;k++){
                const blade=group(blades);blade.rotation.z=k*2*PI/3
                box(blade,0xe7edea,0,7,0,1.25,14,.47)
                box(blade,0xfcf2db,0,16,0,.793,4,.331)
                box(blade,0xdc5422,0,18,0,.78,1.34,.33)
            }
            rotors.push(blades)
        }
    }
    const rand=randFactory(781+route*713+Math.imul(chunk/200,994279)),pick=a=>a[Math.floor(rand()*a.length)]
    const localPumps=pumps.filter(v=>v>=chunk-130&&v<end+130)
    const localStops=stops.filter(v=>v>=chunk-130&&v<end+130)
    const pullOff=s=>localPumps.some(v=>abs(s-v)<120)||localStops.some(v=>abs(s-v)<115)
    roadStrip(terrain,verge,-365,365,-.106,chunk,end,20)
    roadStrip(terrain,sideRoad,-10.65,10.65,-.052,chunk,end,2.5)
    roadStrip(terrain,tar,-8.25,8.25,-.014,chunk,end,2.5)
    // Non-overlapping painted strips share materials. Submit two meshes
    // instead of six, retaining every vertex, normal, UV and dashed gap.
    const yellow={points:[],uv:[],ix:[]},white={points:[],uv:[],ix:[]}
    for(let k of [-1,1]){
        for(let [x,w,m,step,gap] of [[.155,.124,yellowMark,2.5,0],[3.83,.15,laneMark,4,6],[7.65,.16,laneMark,2.5,0]]){
            stripData(m,k*x-w/2,k*x+w/2,.002,chunk,end,step,gap,m===yellowMark?yellow:white)
        }
    }
    stripMesh(terrain,yellowMark,yellow)
    stripMesh(terrain,laneMark,white)
    yield
    for(let s of [...localPumps,len])if(here(s)){
        mergeArrow(terrain,s-96)
        roadStrip(terrain,tar,8.25,27,-.015,s-112,s+106)
        roadStrip(terrain,laneMark,13.3,13.5,.001,s-73,s+78,3,3)
        if(s===len){
            roadStrip(terrain,bayMat,8.35,13.18,.004,len,len+48,3)
            sign(terrain,len-187,12.6,job.city,'Склад   •   180 м  →')
            sign(terrain,len+57,10.99,'РАЗГРУЗКА','↓    СТОП    ↓','#086a53',5,1.9,5.54)
        }else makePump(terrain,s)
        const center=s===len?len+24:s
        for(let q of [8.36,13.04])roadStrip(terrain,laneMark,q,q+.127,.008,center-20,center+20)
        for(let q of [-19,19])roadStrip(terrain,laneMark,8.35,13.18,.012,center+q,center+q+.25)
    }
    for(const s of localStops)if(here(s))makeHelpPoint(terrain,s)
    if(here(108))sign(terrain,108,12.53,job.city,'↑  '+km(len))
    if(job.long&&chunk>0&&chunk%1000===0&&chunk<len&&!pullOff(chunk)){
        const region=['Боровой','Озёрный','Карельский','Медвежий','Полярный'][Math.floor(chunk/10000)]
        sign(terrain,chunk,12.6,chunk%10000===0?region+' район':job.city,'↑  '+km(len-chunk))
    }
    {
        yield
        const byGeo=new Map(),tmp=new T.Object3D(),color=new T.Color()
        function item(geo,c,x,y,s,w,h,d,yaw=0){
            let pack=byGeo.get(geo)
            if(!pack)byGeo.set(geo,pack={matrices:[],colors:[]})
            tmp.position.set(curve(s)+x,y,-s);tmp.rotation.set(0,yaw,0);tmp.scale.set(w,h,d);tmp.updateMatrix()
            tmp.matrix.toArray(pack.matrices,pack.matrices.length)
            color.set(c).toArray(pack.colors,pack.colors.length)
        }
        const rect=(...args)=>item(cube,...args)
        function warehouse(side,s,x,depth){
            let h=6+rand()*5,m=pick([0x8c979d,0xc6b09b,0x9cadb2]),yaw=-atan(slope(s))
            rect(m,x,h/2,s,16,h,depth,yaw)
            rect(0x39464e,x,h+.065,s,16.9,.45,depth+1,yaw)
            for(let j=-1;j<2;j++){
                let f=s+j*(depth/3.6),a=x-side*8.15
                rect(0x30414d,a,2.4,f,1.18,4.84,3.8,yaw)
                rect(0xe4c886,a,5.3,f,1.4,.24,3.8,yaw)
            }
        }
        for(let k of [-1,1]){
            if(landscape===2){
                for(let n=0;n<11;n++){
                    const s=chunk+rand()*200,h=16+rand()*45
                    item(roundGeo,pick([0x606974,0x737a83,0x758586]),k*(76+rand()*23),4,s,48,h,27)
                    if(h>40)item(roundGeo,0xd4e3e7,k*79,5+h*.71,s,17,h*.32,12)
                }
            }
            if(landscape===3){
                for(let j=0;j<20;j++){
                    const s=chunk+j*10
                    rect(k===1?0xc2a346:0xbab058,k*89,.1,s,82,.4,10.05)
                    for(let n=0;n<3;n++)rect(0xbc9142,k*(54+n*16),.36,s,2,.22,10.1)
                    if(j%3===0){
                        const x=k*(67+rand()*44)
                        item(treeBark,0xe4c060,x,1.16,s,1.62,2.31,1.62)
                    }
                }
            }
            if(!economy)roadsidePlants(item,k,chunk,pullOff,len)
            for(let i=0;i<(open?38:146);i++){
                if(i%48===0)yield
                let s=chunk+rand()*200,x=12.8+rand()**1.21*103
                if(open&&x<107)continue
                if(k===1&&(pullOff(s)||abs(s-len)<130)&&x<54)continue
                if((Math.floor(s/347)+route)%4===1&&x<43)continue
                let h=4+rand()**1.6*15,sz=h*(.12+rand()*.064)
                item(shadowQuad,0x000000,k*x,-.082,s,2.65*sz,1,sz*2.9,.77)
                if(i%4===0||landscape===4&&i%3===0){
                    const shrub=landscape===4?pick([0xcf832b,0x96602c,0xa9a535,0xc2542a]):pick([0x607a35,0x899738,0x607a2c,0x547931])
                    for(let n=0;n<5;n++){
                        const a=n*2.4+s,r=.56+.13*sin(n*s)
                        item(roundGeo,shrub,k*x+sz*(n?.56*sin(a):0),sz*(n?.32:.68),s+sz*(n?.56*cos(a):0),sz*r*1.15,sz*r,sz*r,a)
                    }
                }else{
                    const c=pick([0x4e865e,0x527452,0x739c67,0x507b66,0x508651])
                    addSpruce(item,k*x,s,h,sz,c)
                }
            }
            yield
            for(let s=chunk;s<chunk+200;s+=10){
                const town=k>0&&(pullOff(s)||s>padStart-20)
                roadFurniture(item,rect,k,s,town)
                if(s%50===0&&(town||k<0)){
                    let off=k*(town?14.1:9.78)
                    rect(0x535f66,off,4.125,s,.134,8.25,.148)
                    rect(0x303f48,off,.34,s,.267,.756,.257)
                    rect(0xc3cacf,off,1.218,s,.154,.096,.159)
                    rect(0x515e6b,off,7.838,s,.152,.246,.165)
                    rect(0x48576b,off-k*1.215,8.28,s,2.556,.096,.126)
                    rect(0x425159,off-k*2.22,8.223,s,1.044,.234,.481)
                    rect(0xfff0cc,off-k*2.22,8.107,s,.912,.065,.406)
                }
                if(s%50===0&&!town&&!open&&(Math.floor(s/347)+route)%4===1)warehouse(k,s,k*(25+rand()*8),21)
            }
        }
        if(chunk<=len&&chunk+200>len)for(let s of [len-58,len-7,len+44,len+95])warehouse(1,s,32,35)
        for(const [geo,items] of byGeo){
            yield
            let o=new T.InstancedMesh(geo,geo===shadowQuad?treeShade:woodland.get(geo)||sceneryMat,items.colors.length/3);terrain.add(o)
            o.instanceMatrix.array.set(items.matrices)
            o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(items.colors),3)
            o.computeBoundingSphere()
            prepareInstances(terrain,o)
        }
    }
    // Fix transforms only on immutable scenery. Keep turbine blades animated.
    terrain.traverse(o=>{
        if(!terrain.userData.rotors?.includes(o)){
            o.updateMatrix()
            o.matrixAutoUpdate=false
        }
    })
}
function makePump(terrain,half){
    sign(terrain,half-120,12.6,'АЗС   →','120 м','#204983')
    let canopy=group(terrain);put(canopy,half,17.4)
    for(let j of [-9,9]){
        box(canopy,0xacc4c5,.1,3.27,j,.5,6.54,.5)
        for(let q of [-1,1]){
            box(canopy,0x375681,q*1.55,1.073,j,1.5,2.15,1.016)
            box(canopy,0xf5ebd6,q*1.55,1.5,j,1.51,.85,1.05)
        }
    }
    box(canopy,0xd3ddd8,0,6.52,0,14,.62,28)
    box(canopy,0x204983,0,6.94,0,14.18,.43,28.12)
    box(canopy,0xf0cd62,0,7.23,0,14.18,.14,28.12)
    roadStrip(terrain,fuelMat,8.35,13.18,.004,half-20,half+20,4)
}
const bayMat=noiseMat(0x35b58a),fuelMat=noiseMat(0x5886c6)

const coldSky=new T.Color(0xb6d5e4),warmSky=new T.Color(0xe1b398),noon=new T.Color(0xfff0d7),dusk=new T.Color(0xffbe82)
function timeOfDay(r){
    const t=clip(r.d/routeJob.l,0,1)
    const warm=route===7?1-t:route===8?.35*(1-t)+.96*t**3:t*t
    weather=+(warm>.5)
    sky.material.uniforms.warm.value=warm
    scene.fog.color.lerpColors(coldSky,warmSky,warm)
    sun.color.lerpColors(noon,dusk,warm)
    sun.intensity=3.24-.79*warm;fill.intensity=1.55-.74*warm
    for(const sector of sectors.values()){
        const rotors=sector.userData.rotors
        if(rotors)rotors.forEach((g,i)=>g.rotation.z=r.elapsed*.715+i+sector.userData.chunk*.032)
    }
}

// The same seed describes the twigs in each bough and its far silhouette.
// Spruces use actual branch whorls near the road. Distant stands are crossed
// cutouts with a depth test, so the forest needs no per-tree depth sorting.
const woodland=new Map()
function woodlandMesh(geometry,material){
    woodland.set(geometry,material)
    return geometry
}
function stroke(c,x,y,u,v,thick,level){
    c.strokeStyle='rgb('+level+','+level+','+level+')'
    c.lineWidth=thick;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function pineSpray(c,w,h){
    const rnd=randFactory(4551)
    c.lineCap='round'
    stroke(c,w*.5,h,w*.5,12,8,121)
    for(let i=0;i<35;i++){
        const t=i/36
        for(let side of [-1,1]){
            const a=w*.5,b=h*(1-t),reach=w*(.17+.294*rnd())*(1-t)**.56
            const u=a+side*reach,v=b-min(b-6,reach*(.45+rnd()*.8))
            stroke(c,a,b,u,v,4+5*(1-t),121+Math.floor(70*rnd()))
            for(let j=0;j<18;j++){
                const k=j/18,x=mix(a,u,k),y=mix(b,v,k)
                const extent=(.47+.4*rnd())*(1-.46*k)*min(74,reach*.71)
                const angle=(j%2?.28:1.04)+rnd()*.45
                const dx=side*extent*cos(angle),dy=-extent*sin(angle)
                const value=Math.floor(136+70*rnd()+32*k)
                stroke(c,x,y,x+dx,y+dy,2+3.4*(1-k),value)
                for(let n=0;n<6;n++){
                    const f=n/6,twigX=x+dx*f,twigY=y+dy*f
                    const dir=angle+(n%2?.66:-.69)
                    stroke(c,twigX,twigY,twigX+side*extent*.4*cos(dir),twigY-.4*extent*sin(dir),2.6,min(value+15,255))
                }
            }
        }
    }
}
function needleTree(c,w,h){
    const rnd=randFactory(52)
    c.lineCap='round'
    stroke(c,w*.5,h,w*.5,h*.028,10,90)
    for(let n=0;n<47;n++)for(const sign of [-1,1]){
        const v=n/47,sy=(.834-v*.809)*h
        const reach=w*(.31+.207*rnd())*(1-v)**.91
        const angle=(.12+rnd()*.53)*(1-v)-.12*v
        const level=105+Math.floor(91*rnd()+40*v)
        for(let j=0;j<24;j++){
            const t=j/24
            const a=w*.5+t*reach*sign,b=sy+reach*t*(angle+.16*t)
            const extent=(.32+rnd()*.62)*(1-.55*t)*min(39,reach*.24)
            const dir=(j%3===0?-.54:.73)+rnd()*.49
            const u=a+sign*extent*cos(dir),v2=b+extent*sin(dir)
            stroke(c,a,b,u,v2,5,level)
            for(let k=0;k<8;k++){
                const f=k/8,x=mix(a,u,f),y=mix(b,v2,f)
                stroke(c,x,y,x+sign*extent*(.14+rnd()*.39),y+extent*(rnd()-.55)*.76,3+rnd()*3,level+11)
            }
        }
    }
}
const frondTexture=bitmap(384,512,pineSpray),standTexture=bitmap(512,1024,needleTree)
const boughMat=new T.MeshLambertMaterial({map:frondTexture,alphaTest:.32,side:T.DoubleSide,vertexColors:true})
const standMat=new T.MeshLambertMaterial({map:standTexture,alphaTest:.26,side:T.DoubleSide,vertexColors:true})
const woodMat=new T.MeshLambertMaterial({vertexColors:true})
function foliageGeometry(){
    const coords=[],color=[],normal=[],uv=[],faces=[]
    return {
        point(x,y,z,u,v,shade,nx,ny,nz){
            coords.push(x,y,z);uv.push(u,v);color.push(shade,shade,shade)
            normal.push(nx,ny,nz)
        },
        quad(){
            const i=coords.length/3-4
            faces.push(i,i+1,i+2,i+1,i+3,i+2)
        },
        finish(mat){
            let g=new T.BufferGeometry()
            for(let [key,data,size] of [['position',coords,3],['uv',uv,2],['color',color,3],['normal',normal,3]])
                g.setAttribute(key,new T.Float32BufferAttribute(data,size))
            g.setIndex(faces);g.normalizeNormals()
            return woodlandMesh(g,mat)
        }
    }
}
function spruceFronds(seed,count){
    const rnd=randFactory(seed),g=foliageGeometry()
    for(let tier=0;tier<count;tier++){
        const v=1-(1-tier/(count-1))**1.62,height=.255+v*.742
        const radius=.056+.97*(1-v)**.686
        let n=8-Math.floor(v*4),spin=rnd()*PI*2
        for(let i=0;i<n;i++){
            const theta=spin+2*PI*(i+rnd()*.42)/n
            const dx=cos(theta),dz=sin(theta)
            const len=radius*(.79+.33*rnd()),wide=len*(.54+rnd()*.27)
            const tip=height+.008*v-len*(.068+.077*rnd())
            const lum=.798+.46*rnd()+.32*v
            const root=height+(rnd()-.5)*.082*radius
            for(const sign of [-1,1]){
                // One half of a bent, drooping bough on each side of its spine.
                for(let t of [0,1])for(let q of [0,1]){
                    const side=wide*q*sign*(1-.37*t)
                    const x=(t-.036)*len*dx+side*dz,z=(t-.036)*len*dz-side*dx
                    const y=mix(root,tip,t)-q*.069*len
                    g.point(x,y,z,.5+.5*sign*q,t,lum*(.63+.37*t-.09*q),dx+sign*q*dz,.256,dz-sign*q*dx)
                }
                g.quad()
            }
        }
    }
    return g.finish(boughMat)
}
function crossedSpruce(){
    const g=foliageGeometry()
    for(let i=0;i<3;i++){
        const dx=cos(i*PI/3),dz=sin(i*PI/3)
        for(let y of [0,1])for(let sign of [-1,1])
            g.point(dx*sign*1.14,y,dz*sign*1.14,(1+sign)*.5,y,.87+.38*y,dx*sign,.38,dz*sign)
        g.quad()
    }
    return g.finish(standMat)
}
function trunk(){
    const g=foliageGeometry()
    for(let j=0;j<7;j++){
        for(let v of [0,1])for(let a of [j,j+1]){
            const t=2*PI*a/7,r=v?.11:1
            g.point(r*sin(t),v,r*cos(t),a/7,v,.63+.34*sin(j*4.4),sin(t),0,cos(t))
        }
        g.quad()
    }
    return g.finish(woodMat)
}
const fullSpruce=spruceFronds(101,14),slimSpruce=spruceFronds(184,11),simpleSpruce=crossedSpruce(),bark=trunk()
function addSpruce(item,x,s,h,sz,tint){
    const yaw=sin(x*15+s*12)*PI,slender=sin(s*3+x)<0
    if(abs(x)<65&&!economy){
        const half=h*.653,mid=s-half*.832
        item(firShadow,0x363d4a,x+half*.555+curve(s)-curve(mid),.024,mid,2.47*sz,1,half*2,-2.554)
    }
    const radius=sz*(slender?.948:1.102)
    item(bark,0x76513b,x,-.13,s,h*.014,h*.98,h*.014,yaw)
    item(abs(x)>43||economy?simpleSpruce:slender?slimSpruce:fullSpruce,tint,x,-.083,s,radius,h,radius,yaw)
}
// Directional ground projection uses the same branch silhouette as distant trees.
// The projection lies flat. It can cover the gravel, asphalt or the lane paint.
const firShadow=woodlandMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:standTexture,transparent:true,opacity:.38,depthWrite:false,color:0x101a28}))
function groundCover(c,w,h){
    const rnd=randFactory(9027)
    for(let i=0;i<111;i++){
        const x=(.085+.83*rnd())*w,y=h*(.16+.42*abs(x/w-.5)+.57*rnd())
        const xx=x+w*(rnd()-.5)*.24
        c.fillStyle='hsl(72,10%,'+(42+50*rnd())+'%)'
        c.beginPath();c.moveTo(x-1.6,h);c.lineTo(x+.34*(xx-x)-1.4,y*.85+h*.15)
        c.lineTo(xx,y*.71);c.lineTo(x+.34*(xx-x)+1.4,y*.85+h*.15);c.lineTo(x+1.6,h);c.fill()
    }
}
const weedMat=new T.MeshBasicMaterial({map:bitmap(256,128,groundCover),alphaTest:.27,side:T.DoubleSide,vertexColors:true})
function weeds(){
    const g=foliageGeometry()
    for(let i=0;i<3;i++){
        const dx=cos(i*PI/3),dz=sin(i*PI/3)
        for(let y of [0,1])for(let sign of [-1,1])g.point(dx*sign+.16*y,y,dz*sign,(1+sign)*.5,y,.81+.67*y,dx*sign,1,dz*sign)
        g.quad()
    }
    return g.finish(weedMat)
}
const tufts=weeds()
function roadsidePlants(item,k,chunk,pullOff,len){
    const rnd=randFactory(k*9023+chunk)
    for(let i=0;i<168;i++){
        const s=chunk+200*rnd()
        if(k>0&&(pullOff(s)||abs(s-len)<138))continue
        const reach=10.97+11*(rnd()**2)
        const h=.203+.338*rnd()**2
        item(tufts,[0xabb869,0xb5bd66,0xb5bc77,0xe3c781,0xadb263][i%5],k*reach,-.119,s,.9*h,h,h*.573,7*rnd())
    }
}

const guardBeam=steelRail()

// Each sector's scenery uses one instanced draw per mesh. Three tests the
// combined bounding sphere, which also submits hundreds of off-screen objects.
// Compact only the visible transforms before each camera, preserving draw order.
// The canonical data is immutable; only the two GPU attributes are scratch space.
const clipFrustum=new T.Frustum(),clipMatrix=new T.Matrix4()
function prepareInstances(sector,mesh){
    const geometry=mesh.geometry
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    const box=geometry.boundingBox
    const c=box.getCenter(new T.Vector3()),e=box.getSize(new T.Vector3()).multiplyScalar(.5)
    const n=mesh.count,m=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor.array.slice()
    const bounds=new Float32Array(n*6),last=new Int32Array(n)
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(let i=0;i<n;i++){
        const a=i*16,b=i*6
        last[i]=i
        // Transformed box in world space. Sector groups have identity transforms.
        // Leave a margin for float rounding on the 50 km route.
        for(let k=0;k<3;k++){
            bounds[b+k]=m[a+k]*c.x+m[a+k+4]*c.y+m[a+k+8]*c.z+m[a+k+12]
            bounds[b+k+3]=abs(m[a+k])*e.x+abs(m[a+k+4])*e.y+abs(m[a+k+8])*e.z+.045
            lo[k]=min(lo[k],bounds[b+k]-bounds[b+k+3])
            hi[k]=max(hi[k],bounds[b+k]+bounds[b+k+3])
        }
    }
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    ;(sector.userData.batches??=[]).push({mesh,m,colors,n,bounds,last,lo,hi})
}
// Reuse a single work list. Most distant groups are entirely inside the
// view, so only check individual boxes against planes crossing the group.
const activePlanes=new Array(6)
function clipBatch(batch,planes){
    const {mesh,m,colors,n,bounds,last,lo,hi}=batch
    if(!clipFrustum.intersectsSphere(mesh.boundingSphere)){
        mesh.visible=false
        return
    }
    let planeCount=0
    for(let k=0;k<6;k++){
        const plane=planes[k],v=plane.normal
        const x=+(v.x<0),y=+(v.y<0),z=+(v.z<0)
        if((x?lo:hi)[0]*v.x+(y?lo:hi)[1]*v.y+(z?lo:hi)[2]*v.z+plane.constant<0){
            mesh.visible=false
            return
        }
        if((x?hi:lo)[0]*v.x+(y?hi:lo)[1]*v.y+(z?hi:lo)[2]*v.z+plane.constant<0){
            activePlanes[planeCount++]=plane
        }
    }
    if(!planeCount&&mesh.count===n){
        mesh.visible=true
        return
    }
    let count=0,changed=false
    const mat=mesh.instanceMatrix.array,col=mesh.instanceColor.array
    instance:for(let i=0;i<n;i++){
        const b=i*6,x=bounds[b],y=bounds[b+1],z=bounds[b+2]
        const dx=bounds[b+3],dy=bounds[b+4],dz=bounds[b+5]
        for(let k=0;k<planeCount;k++){
            const plane=activePlanes[k],v=plane.normal
            if(v.x*x+v.y*y+v.z*z+plane.constant+abs(v.x)*dx+abs(v.y)*dy+abs(v.z)*dz<0)continue instance
        }
        if(last[count]!==i){
            last[count]=i;changed=true
            const src=16*i,dst=16*count
            for(let k=0;k<16;k++)mat[dst+k]=m[src+k]
            col[count*3]=colors[i*3];col[count*3+1]=colors[i*3+1];col[count*3+2]=colors[i*3+2]
        }
        count++
    }
    mesh.visible=count>0
    mesh.count=count
    if(changed){
        // A subsequent mirror may restore rows which are outside this camera.
        // Mark only the prefix we actually wrote, keeping untouched rows valid.
        for(const [attribute,stride] of [[mesh.instanceMatrix,16],[mesh.instanceColor,3]]){
            attribute.clearUpdateRanges()
            attribute.addUpdateRange(0,count*stride)
            attribute.needsUpdate=true
        }
    }
}
function cullScenery(camera){
    camera.updateMatrixWorld()
    clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    clipFrustum.setFromProjectionMatrix(clipMatrix)
    for(const sector of terrain.children){
        if(!sector.visible)continue
        const batches=sector.userData.batches
        if(batches)for(let i=0;i<batches.length;i++)clipBatch(batches[i],clipFrustum.planes)
    }
}

// An exterior has tens of thousands of triangles behind the driver's seat.
// Share all vertex attributes with the original, filter just the index, and
// select it only if a world-space box proves the omitted triangles cannot
// intersect the camera frustum. The full body is restored before other views.
const cabIndices=new WeakMap(),testBox=new T.Box3()
function frontSection(source){
    let cached=cabIndices.get(source)
    if(cached)return cached
    const index=source.index.array,xyz=source.attributes.position
    const retained=[],rear=new T.Box3(),point=new T.Vector3()
    for(let i=0;i<index.length;i+=3){
        const a=index[i],b=index[i+1],c=index[i+2]
        if(xyz.getZ(a)<-4.25||xyz.getZ(b)<-4.25||xyz.getZ(c)<-4.25){
            retained.push(a,b,c)
        }else{
            rear.expandByPoint(point.fromBufferAttribute(xyz,a))
            rear.expandByPoint(point.fromBufferAttribute(xyz,b))
            rear.expandByPoint(point.fromBufferAttribute(xyz,c))
        }
    }
    const geometry=new T.BufferGeometry()
    for(const key in source.attributes)geometry.setAttribute(key,source.attributes[key])
    geometry.setIndex(retained)
    if(!source.boundingSphere)source.computeBoundingSphere()
    geometry.boundingSphere=source.boundingSphere
    cached={geometry,rear:rear.expandByScalar(.04)}
    cabIndices.set(source,cached)
    return cached
}
function drawHighway(){
    cullScenery(cam)
    if(view!==1){renderer.render(scene,cam);return}
    const body=tractor.children[0],source=body.geometry
    const section=frontSection(source)
    body.updateWorldMatrix(true,false)
    if(!clipFrustum.intersectsBox(testBox.copy(section.rear).applyMatrix4(body.matrixWorld))){
        body.geometry=section.geometry
    }
    try{renderer.render(scene,cam)}finally{body.geometry=source}
}

// Planar articulated truck. Metres, seconds, kg, N and radians.
// Road coordinates are -Z and a lateral offset from the painted centreline.
const chassisSpec=[
    {tare:14500,base:3.55,pull:44500,brakes:108000},
    {tare:15800,base:3.67,pull:53400,brakes:116000},
    {tare:17900,base:6.81,pull:59700,brakes:124000}
]
const relax=(x,to,tau,dt)=>mix(x,to,1-exp(-dt/tau))
const approach=(x,to,delta)=>x+clip(to-x,-delta,delta)
const ratios=[13.3,9.25,6.6,4.7,3.35,2.38,1.71,1.29,1.0]
function dynamics(model,payload){
    const truck=chassisSpec[model],mass=truck.tare+payload*1000
    return {...truck,mass,load:clip((mass-18500)/23500,0,1),pedal:0,pressure:0,
        accel:0,steer:0,rack:0,roadSteer:0,frontAngle:0,yawRate:0,lateral:0,heading:atan(slope(0)),
        trailerHeading:atan(slope(0)),km:0,rpm:620,shift:0,shiftLock:0,brake:false,
        lean:0,leanRate:0,pitch:0,pitchRate:0,camYaw:0,wheel:0,jolt:0}
}
function brakeForce(r){
    // Trailer brakes share the load, but the same pedal travel stops a heavier load later.
    return min(4.35*(r.retarder??1),(r.brakes+(r.mass-r.tare)*.83)/r.mass)
}
function brakingDistance(r){
    return r.v*.38+r.v*r.v/(2*(brakeForce(r)+.14))
}
function gearbox(r,dt){
    r.shift=max(0,r.shift-dt);r.shiftLock=max(0,r.shiftLock-dt)
    const rpm=r.v*(60/(2*PI*.522))*3.19*ratios[r.gear-1]
    if(!r.shiftLock){
        let dir=rpm>1770&&r.gear<ratios.length?1:rpm<930&&r.gear>1?-1:0
        if(dir){
            r.gear+=dir;r.shift=.31;r.shiftLock=.66
        }
    }
    if(r.v<.72){r.gear=1;r.shift=0}
    r.rpm=relax(r.rpm,max(620+320*r.pedal,rpm),.16,dt)
}
function powertrain(r,dt,gas,brake,offroad){
    const emergency=keys.Space
    if(brake)r.cruise=0
    let gap=Infinity,follow=0
    for(const car of traffic){
        const ahead=car.s-r.d-r.truck.nose-car.len
        if(ahead>-1&&abs(car.x-r.x)<2.57&&ahead<gap){gap=ahead;follow=car.dir*car.speed}
    }
    const closing=max(0,r.v-follow)
    r.warn=gap<max(11,closing*2.35+closing**2/(2*brakeForce(r)))&&closing>2.5
    r.follow=false
    let throttle=gas&&!brake?1:0,pressure=brake?1:0
    // Include rolling resistance, aerodynamic drag and drivetrain overrun.
    const drag=r.mass*.068+3.85*r.v*r.v
    const force=min(r.pull, r.truck.hp*735.5*1.22/max(3.2,r.v))
    if(r.cruise&&!gas&&!brake){
        let speed=r.cruise
        if(follow>=0&&gap<130){
            const margin=9+1.57*r.v+closing*closing/9
            speed=min(speed,max(0,follow+(gap-margin)*.37))
            r.follow=speed<r.cruise-.5
        }
        let target=(speed-r.v)*.87
        throttle=clip((target*r.mass+drag)/force,0,1)
        pressure=clip((-target-.14)/brakeForce(r),0,1)
    }
    r.pedal=relax(r.pedal,throttle,brake?.073:throttle>r.pedal?.39:.24,dt)
    r.pressure=approach(r.pressure,pressure,dt*(emergency?7:pressure>r.pressure?1.95:3.55))
    r.brake=r.pressure>.075
    gearbox(r,dt)
    const clutch=1-.71*sin(PI*r.shift/.31)
    const engineForce=force*r.pedal*clutch*clip((r.truck.top/3.6-r.v)/1.1,0,1)
    const overrun=(1-r.pedal)*min(1,r.v/4)*.21
    const decel=r.pressure*brakeForce(r)*(emergency?1.52:1)
    let target=min(2.2-.55*r.load,(engineForce-drag)/r.mass)-overrun-decel
    if(offroad)target-=min(3.2,r.v*.34)
    if(r.v<.001&&target<0)target=0
    r.accel=relax(r.accel,target,emergency?.07:.105+.042*r.load,dt)
    r.v=clip(r.v+r.accel*dt,0,r.truck.top/3.6)
    if(!r.v)r.accel=0
}
function steeringRack(r,dt,command){
    // Keyboard and touch use the same virtual steering axis. It winds on more
    // slowly near highway speed. Passing through centre is faster than turning in.
    const v=r.v, weight=r.load, length=(r.base-3.55)/3.26
    const highway=1-1/(1+(v/14)**2)
    const sensitivity=clip(account.steering??1,.65,1.3)
    const winding=command!==0&&r.steer*command>=0
    const turnSpeed=(1.54-.65*highway)/(1+.13*weight+.06*length)
    const centreSpeed=(1.89+.44*highway)/(1+.09*weight)
    const rate=winding?turnSpeed*sensitivity:centreSpeed
    r.steer=approach(r.steer,command,rate*dt)
    // Keep fine corrections close to neutral. Large inputs still allow a lane change.
    const linear=.58-.14*highway
    const demand=r.steer*(linear+(1-linear)*abs(r.steer))
    // Bicycle model relative to the centreline. The steering assist compensates
    // the road bend and damps heading error without pulling toward a lane centre.
    const wheelbase=r.base+(.0024+.0014*weight)*v*v
    const gain=(4.63-.48*weight-.12*length)*(1+.37*(sensitivity-1))
    const cornering=1/(10.6+v*v/gain)
    const preview=sqrt(4.12**2+((.53+.022*weight)*v)**2)
    const requested=atan(wheelbase*(demand*cornering-r.yaw/preview))
    const lock=clip(requested,-.55,.55)
    // Mechanical sweep limit and servo response smooth out both press and release.
    const slew=(.55-.44*highway)/(1+.10*weight)
    const hydraulic=relax(r.rack,lock,.073+.022*weight+.013*length,dt)
    r.rack=approach(r.rack,hydraulic,dt*slew)
    const lateralCap=2.86-.43*weight
    const yawLimit=min(v*Math.tan(.55)/r.base,lateralCap/max(.5,v))
    const target=clip(v*Math.tan(r.rack)/wheelbase,-yawLimit,yawLimit)
    const inertia=.068+.038*highway+.036*weight+.018*length
    r.yawRate=clip(relax(r.yawRate,target,inertia,dt),-yawLimit,yawLimit)
}
function steerTruck(r,dt,command,exit){
    const v=r.v,prev=r.d,road=atan(slope(prev)),oldYaw=r.yaw
    steeringRack(r,dt,command)
    r.yaw=clip(oldYaw+r.yawRate*dt,-.49,.49)
    const travelled=v*dt
    const beforeX=curve(prev)+r.x
    // Integrate about the midpoint. Road-relative yaw of zero keeps the
    // current lane offset exactly, even through a bend or a low-FPS frame.
    const midYaw=.5*(oldYaw+r.yaw)
    const midRoad=atan(slope(prev+.5*travelled*cos(road+midYaw)))
    r.d+=travelled*cos(midRoad+midYaw)
    r.x+=travelled*sin(midYaw)/cos(midRoad)
    const bend=atan(slope(r.d))-road
    const offset=r.pullOff??station
    const taper=clip((r.d-offset-65)/40,0,1)
    const boundary=exit?12.92-(r.d<offset+120?4.96*taper:0):7.96
    if(r.x>boundary||r.x< -7.96){
        r.x=clip(r.x,-7.96,boundary)
        if(r.yaw*r.x>0){r.yaw=relax(r.yaw,0,.18,dt);r.yawRate=0}
    }
    r.km+=travelled
    r.heading=atan(slope(r.d))+r.yaw
    // No lateral slip at the centre of the trailer bogie (8.435 m aft of the pin).
    let dx=curve(r.d)+r.x-beforeX,dz=r.d-prev
    r.trailerHeading+=(dx*cos(r.trailerHeading)-dz*sin(r.trailerHeading))/8.435
    r.tailX=curve(r.d)+r.x-10*sin(r.trailerHeading)-curve(r.d-10*cos(r.trailerHeading))
    const roadRate=bend/dt
    const roadAngle=atan(r.base*roadRate/max(.5,v))
    r.roadSteer=relax(r.roadSteer,roadAngle,.11,dt)
    r.frontAngle=clip(r.roadSteer+r.rack,-.57,.57)
    // The cockpit wheel and the rendered front axle use the actual rack position.
    r.wheel=16.5*r.frontAngle
    r.camYaw=relax(r.camYaw,r.yaw,.16+.04*r.load,dt)
    r.lateral=relax(r.lateral,clip(v*(roadRate+r.yawRate),-4,4),.15,dt)
    // Damped sprung cab: load transfer on braking and roll opposite the turn.
    const k=52-10*r.load
    r.leanRate+=dt*(k*(r.lateral*(.008+.003*r.load)-r.lean)-9.8*r.leanRate)
    r.lean+=r.leanRate*dt
    r.pitchRate+=dt*(67*(.004*r.accel-r.pitch)-11.2*r.pitchRate)
    r.pitch+=r.pitchRate*dt
    r.jolt=relax(r.jolt,0,.27,dt)
}

const trucks=[
    {id:'Vector',name:'Вектор',hp:380,top:96,rent:0,buy:0,nose:5.06,tag:'4×2',color:'#f15f45'},
    {id:'Taiga',name:'Тайга',hp:480,top:110,rent:450,buy:9500,nose:5.34,tag:'6×4',color:'#46c4bd'},
    {id:'Bars',name:'Барс',hp:570,top:125,rent:900,buy:22000,nose:8.1,tag:'6×4',color:'#ffbb42'}
]
const jobs=[
    {name:'Мебель',city:'Сосновка',mass:8,l:1200,reward:2400,unlock:0},
    {name:'Сталь',city:'Приозёрск',mass:21,l:2100,reward:4600,unlock:0},
    {name:'Стекло',city:'Лесной',mass:10,l:2700,reward:7300,unlock:1,fragile:true},
    {name:'Турбины',city:'Северный порт',mass:24,l:3600,reward:10800,unlock:2},
    {name:'Микрочипы',city:'Полярск',mass:5,l:4400,reward:16500,unlock:3,fragile:true},
    {name:'Медтехника',city:'Маяк',mass:12,l:5300,reward:21700,unlock:4,fragile:true,deadline:265},
    {name:'Запчасти',city:'Рудный',mass:14,l:5000,reward:13200,unlock:0,long:true},
    {name:'Бумага',city:'Белоречье',mass:19,l:10000,reward:28700,unlock:0,long:true},
    {name:'Генератор',city:'Североморье',mass:23,l:50000,reward:158000,unlock:0,long:true}
]
const moneyText=n=>n.toLocaleString('ru')+' ₽',km=n=>(n/1000).toLocaleString('ru')+' км'
const account=linkPurse(bank,'freight',{wins:0,owned:[true,false,false],record:0})
function save(){persist()}
let chosen=2,routeJob=jobs[route],ride=null,paused=false,view=0,keys={},sound=null
const trailer=vehicle('Trailer',roadGroup)
shade(trailer,0,5.1,5.2,17,.83)
for(let hub of trailer.userData.axles)shade(trailer,hub.position.x,hub.position.z,1.08,1.85,.89)
const traffic=[]
const wheelPose=new T.Object3D()
const rollingFinish=new T.MeshLambertMaterial({vertexColors:true})
function cityWheels(root,id){
    const wheels=new T.InstancedMesh(unpack('cityWheel'),rollingFinish,4)
    wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
    wheels.userData.mounts=db[id].wheels
    root.add(wheels)
    spinCity(wheels,0,0)
    return wheels
}
function spinCity(wheels,d,turn){
    for(const [i,[x,y,r]] of wheels.userData.mounts.entries()){
        wheelPose.position.set(x,r,-y)
        wheelPose.rotation.set(-d/r,(y>0?turn:0)+(x<0?PI:0),0,'YXZ')
        // Reverse spin for the wheels flipped to face the left side.
        if(x<0)wheelPose.rotation.x*=-1
        wheelPose.scale.setScalar(r/.34)
        wheelPose.updateMatrix()
        wheels.setMatrixAt(i,wheelPose.matrix)
    }
    wheels.instanceMatrix.needsUpdate=true
}
function trafficFinish(lamp,signal){
    const surface=new T.MeshLambertMaterial({vertexColors:true})
    surface.onBeforeCompile=s=>{
        s.uniforms.stopLight=lamp;s.uniforms.indicator=signal
        s.vertexShader='attribute vec4 finish;varying vec4 vTrim;varying float sideX;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vTrim=finish;sideX=position.x;')
        s.fragmentShader='varying vec4 vTrim;varying float sideX;uniform float stopLight;uniform float indicator;\n'+s.fragmentShader
            .replace('#include <emissivemap_fragment>',
              'float power=vTrim.w; if(power>0.0 && power<1.0)power*=0.42+stopLight*6.2;'+
              'if(abs(power-1.8)<.01)power=sideX*indicator>0.0?6.0:0.03;totalEmissiveRadiance=diffuseColor.rgb*power;')
    }
    return surface
}
function carFinish(id,color){
    const geo=unpack(id).clone(),colors=geo.getAttribute('color'),first=geo.getAttribute('finish')
    for(let j=0;j<colors.count;j++){
        if(abs(first.getZ(j)-.8)<.001)colors.setXYZ(j,color.r,color.g,color.b)
    }
    return geo
}
function makeTraffic(){
    const r=randFactory(89)
    for(let i=0;i<20;i++){
        const id=['Van','Sedan','SUV','Sedan','SUV','Sedan','SUV','Van'][i%8]
        const parent=group(roadGroup)
        const color=new T.Color([0xe5e6db,0xd6442b,0x34659a,0xe5b14c,0x3c4650,0x158886,0x9b3632,0xcecdcb,0x495567][i%9])
        const lamp={value:0},signal={value:0}
        const car=mesh(parent,carFinish(id,color),trafficFinish(lamp,signal))
        const rollers=cityWheels(parent,id)
        const len=id==='Van'?3:2.37,dir=i%4<2?1:-1
        shade(parent,0,.03,3.8,len*2.9,.8)
        shade(parent,0,.018,2.95,len*2.4,.74)
        traffic.push({parent,rollers,car,lamp,signal,len,dir,x:0,s:0,speed:0,want:14+r()*7,lane:0})
    }
}
makeTraffic()
function resetTraffic(){
    traffic.forEach((car,i)=>{
        car.lane=(i%2===0?5.72:1.91)*car.dir
        car.x=car.lane
        car.s=ride.d+94+Math.floor(i/4)*112+(i%4)*41
        if(i===1)car.s=ride.d-57
        car.want=car.dir===1?(i%2?26+(i%3)*1.8:14+i%6):19+i%8
        car.speed=car.want;car.cool=0;car.roll=0;car.pitch=0;car.bank=0;car.turnSignal=0;car.lamp.value=0
    })
}
function tickTraffic(dt){
    const R=ride
    // Include both ends of the semitrailer and anticipate steering out of a lay-by.
    const tip=R.x+Math.sin(R.yaw)*R.truck.nose
    const predicted=tip+Math.sin(R.yaw+R.yawRate*.35)*min(15,R.v*1.35)
    const merging=R.x>7.5&&R.v<12&&abs(R.d-R.pullOff)<95
    const occupied=x=>x>min(R.tailX,R.x,predicted,merging?5.72:Infinity)-2.52&&x<max(R.tailX,R.x,predicted)+2.52
    for(const a of traffic){
        if(a.s<R.d-85||a.s>R.d+720){
            // Recycle offscreen, avoiding a second car at the entry point
            let pos=(a.dir>0&&a.want>R.v+2)?R.d-80:R.d+431
            for(let attempt=0;attempt<15;attempt++){
                if(!traffic.some(b=>a!==b&&abs(b.s-pos)<18&&abs(b.x-a.lane)<2.6))break
                pos=pos<R.d?R.d+404:pos+22
            }
            a.s=pos;a.x=a.lane;a.speed=a.want
        }
        let target=a.want,block=Infinity,follow=0
        for(let b of traffic){
            const delta=(b.s-a.s)*a.dir
            if(b!==a&&a.dir===b.dir&&delta>0&&delta<block&&abs(a.x-b.x)<2.32){
                follow=b.speed;block=delta-b.len-a.len
            }
        }
        if(a.dir>0&&a.s<R.d-8&&(occupied(a.x)||occupied(a.lane))&&R.d-a.s-11-a.len<block){
            block=R.d-a.s-11-a.len;follow=R.v
        }
        const safe=5+a.speed*1.04
        if(block<safe+17)target=min(a.want,max(0,follow+(block-safe)*.54))
        a.cool-=dt
        let passing=a.lane<3
        if(a.dir===1&&a.cool<0&&abs(a.lane-a.x)<.12){
            let next=passing?5.72:1.91
            if(((!passing&&target<a.want-1.6)||(passing&&a.want<24&&block>54))&&
               !traffic.some(b=>b!==a&&b.dir>0&&abs(b.s-a.s)<(b.s>a.s?32:25)&&(abs(b.x-next)<2.4||b.lane===next))&&
               !(abs(R.d-a.s)<56&&occupied(next))){
                a.lane=next;a.cool=4.8;a.turnSignal=Math.sign(next-a.x)
            }
        }
        a.lamp.value=+(target<a.speed-.6)
        a.pitch=relax(a.pitch,a.lamp.value?.021:target>a.speed+1?-.012:0,.142,dt)
        a.bank=relax(a.bank,clip((a.lane-a.x)*.019,-.026,.026),.27,dt)
        a.roll+=a.speed*dt
        a.speed+=clip(target-a.speed,-8.6*dt,2.4*dt)
        a.x+=clip(a.lane-a.x,-2.16*dt,2.16*dt)
        a.s+=a.dir*a.speed*dt
        // Cars approaching from behind leave room for the trailer when merging.
        if(a.dir>0&&a.s<R.d-10&&(occupied(a.x)||occupied(a.lane))&&R.d-a.s<13+a.len){
            a.s=R.d-13-a.len;a.speed=min(a.speed,R.v)
        }
        // Tractor and articulated trailer swept separately, including the longer hood.
        const along=a.s-R.d
        const localX=along<0?mix(R.x,R.tailX,clip(-along/10,0,1)):R.x+Math.sin(R.yaw)*min(along,R.truck.nose)
        if(along<R.truck.nose+a.len&&along> -11-a.len&&abs(a.x-localX)<2.21){
            if(R.cool<=0){
                let impact=abs(R.v-a.speed*a.dir)
                R.damage=min(100,R.damage+Math.round((6+min(21,impact*.61))*(routeJob.fragile?1.6:1)*R.risk))
                R.v*=.61;R.jolt=.021;R.pedal=0;R.cool=1.5;R.cruise=0;R.msg='Столкновение';clickFX()
            }
            a.s=R.d+490
        }
    }
}
function engine(){
    if(!sound && window.AudioContext){
        let ctx=new AudioContext(),master=ctx.createGain(),motor=ctx.createGain(),osc=ctx.createOscillator(),low=ctx.createBiquadFilter()
        master.gain.value=0;motor.gain.value=.09;low.type='lowpass';low.frequency.value=185;osc.type='sawtooth'
        osc.connect(low);low.connect(motor);motor.connect(master);master.connect(ctx.destination);osc.start()
        let buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),samples=buffer.getChannelData(0)
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
        const src=ctx.createBufferSource(),roadNoise=ctx.createGain(),lp=ctx.createBiquadFilter()
        src.buffer=buffer;src.loop=true;src.connect(lp);lp.frequency.value=678;lp.connect(roadNoise);roadNoise.connect(master);roadNoise.gain.value=0;src.start()
        sound={ctx,master,osc,roadNoise,buffer}
    }
    if(sound)sound.ctx.resume().catch(()=>{})
}
function soundUpdate(){
    if(!sound)return
    const {master,ctx,osc,roadNoise}=sound
    let moving=ride&&!paused&&!account.mute
    master.gain.setTargetAtTime(moving?.75:0,ctx.currentTime,.065)
    if(moving){
        let {v,rpm,pedal}=ride
        osc.frequency.setTargetAtTime(rpm/20+pedal*4,ctx.currentTime,.071)
        roadNoise.gain.setTargetAtTime(v*.0026,ctx.currentTime,.09)
    }
}
function clickFX(){
    if(!sound)return
    const {ctx,buffer,master}=sound,src=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter()
    src.buffer=buffer;src.connect(f);f.frequency.value=253;f.connect(g);g.connect(master);g.gain.value=.98
    g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.45);src.start();src.stop(ctx.currentTime+.48)
}
function rent(){return account.owned[chosen]?0:trucks[chosen].rent}
function start(resume=false){
    routeJob=jobs[route];if(account.wins<routeJob.unlock)return
    if(!resume&&routeJob.long&&account.checkpoint){
        if(account.checkpoint.route===route&&account.checkpoint.truck===chosen)return resumeLong()
        return pop('Начать новый рейс?','<p>Сохранённый рейс в город '+jobs[account.checkpoint.route].city+' заменится новым.</p>',btn('startFresh()','Начать заново',true)+btn('closeBox()','Назад'))
    }
    engine();paused=false;view=account.view??1
    ride={...rigSetup(),x:5.72,tailX:5.72,v:0,gear:1,d:0,cruise:0,fuel:100,filled:false,cost:0,yaw:0,damage:0,cool:0,msg:'',elapsed:0,brake:false}
    ride.cleanLegs=0;ride.leg=0;ride.lastDamage=0;ride.assists=0;ride.servicedAt=-1;ride.filledAt=-1
    if(resume)loadPosition()
    resetTraffic();generateRoute(routeJob)
    ride.filled=ride.filledAt===station
    if(routeJob.long)savePosition()
    switchScreen('hud');showRide();clearDriveInput()
}
function cruise(){
    if(ride&&!paused)ride.cruise=ride.cruise?0:(ride.v>3?ride.v:22.22)
}
function backup(){
    if(!ride||ride.d<routeJob.l-12)return
    clearDriveInput()
    Object.assign(ride,rigSetup());ride.d=routeJob.l-94;ride.trailerHeading=atan(slope(ride.d));ride.x=ride.tailX=5.72;ride.v=ride.yaw=ride.cruise=0;resetTraffic()

}
function refuel(){
    const R=ride
    if(!R||R.filled||R.v>.6||abs(R.d-station)>20||R.x<8.95||R.x>12.8)return
    R.fuel=100;R.filled=true;R.filledAt=station;R.cost+=220;R.msg='Бак заправлен  ·  −220 ₽';R.cool=2
}
function step(dt){
    const R=ride,J=routeJob,gas=keys.KeyW||keys.ArrowUp,brake=keys.KeyS||keys.ArrowDown||keys.Space
    R.elapsed+=dt;R.cool-=dt
    const safe=J.l-R.d,pump=R.d-station
    const exit=safe<107||abs(pump)<106||abs(R.d-helpPoint)<106
    R.pullOff=abs(R.d-helpPoint)<106?helpPoint:station
    const steer=(keys.ArrowRight||keys.KeyD?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)
    const previous=R.km
    powertrain(R,dt,gas,brake,R.x< -6.99||(!exit&&R.x>7.1))
    steerTruck(R,dt,steer,exit)
    const ds=R.km-previous
    R.fuel-=ds/R.capacity*(.022+J.mass*.000183+chosen*.00092+R.v*.000105)
    if(R.fuel<=0){
        R.cost+=850;R.v=R.cruise=0;R.msg='Техпомощь • топливо  −850 ₽';R.cool=3;R.fuel=60
    }
    tickTraffic(dt)
    refuel()
    if(R.d>=station+110){station=pumps.find(s=>s+110>R.d)??Infinity;R.filled=station===Infinity}
    if(R.d>=helpPoint+110)helpPoint=stops.find(s=>s+110>R.d)??Infinity
    if(J.long){
        if(R.leg<J.l/5000&&R.d>=(R.leg+1)*5000){
            if(R.damage===R.lastDamage&&R.damage<100){
                R.cleanLegs++
                if(R.d<J.l-100)notice('5 км без повреждений · +600 ₽ к оплате')
            }
            R.leg++;R.lastDamage=R.damage
        }
        if(R.d>=R.nextSave)savePosition()
    }
    if(R.d>=J.l+48){R.d=J.l+49;R.v=R.cruise=0}
    if(R.d>=J.l&&R.d<=J.l+48&&R.v<.36&&R.x>=8.88&&R.x<=12.84)finishRide()
}
function displayTraffic(R){
    for(const a of traffic){
        // Keep recycling behind the fog and outside the visible stretch of highway.
        a.parent.visible=a.s>R.d-63&&a.s<R.d+395
        if(!a.parent.visible)continue
        a.signal.value=a.cool>2.5&&a.cool%.72<.39?a.turnSignal:0
        spinCity(a.rollers,a.roll,-a.bank*3.1)
        a.car.rotation.set(a.pitch,0,-a.bank)
        put(a.parent,a.s,a.x)
        a.parent.rotation.y+=(a.dir<0?PI:0)-clip((a.lane-a.x)*.04,-.1,.1)
    }
}
function showRide(){
    const R=ride
    if(!R)return
    put(rig,R.d,R.x)
    rig.rotation.y-=R.yaw
    trailer.position.copy(rig.position)
    trailer.rotation.y=-R.trailerHeading
    tractor.children[0].rotation.set(R.pitch,0,R.lean)
    trailer.children[0].rotation.z=R.lean*.55
    roll(tractor,R.km,-R.frontAngle,R.base);roll(trailer,R.km);braking.value=+R.brake
    displayTraffic(R)
    const s=R.d,o=rig.position.x,m=slope(s)
    streamRoad(s)
    if(routeJob.long)timeOfDay(R)
    hazardLight.color.set(R.elapsed%1<.52?0xffbf22:0x9e4512)
    cam.fov=innerWidth<innerHeight?77:58
    cam.near=.085
    if(view===1){
        // Clip the opaque exterior glazing. The camera sits at the left-hand seat.
        const cockpitZ=[3.88,3.98,4.24][chosen]
        const heave=.0027*sin(R.km*.89)*min(1,R.v/12)+R.jolt*sin(R.elapsed*29)
        cam.position.copy(rig.localToWorld(vec(-.51-R.lean*.52,2.69+heave+R.pitch*.73,-cockpitZ)))
        cam.fov=innerWidth<innerHeight?86:64
        cam.near=1.48
        const heading=atan(m)*.72+atan(slope(s+18))*.28+R.camYaw*.88
        cam.rotation.order='YXZ'
        cam.rotation.set(-.12+R.pitch*.78,-heading,R.lean*.69,'YXZ')
    }else if(view===2){
        cam.position.set(curve(s-18)+R.tailX-6.1,5.6+R.pitch*2,-s+18)
        cam.lookAt(o-.8*m,1.77,-s+.8)
    }else{
        cam.position.set(o-23*m-1.6*R.camYaw,9.34+R.pitch*2,-s+23)
        cam.lookAt(curve(s+18)+R.x,1.8,-s-18)
    }
    cam.updateProjectionMatrix();sky.position.copy(cam.position);ridges.position.z=-s
}

// An interior camera renders the Blender dashboard in metres. The forward
// camera remains at the driver's eye in the world and sees over the bonnet.
const inside=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.04,4)
inside.environment=indoor
const overcast=new T.HemisphereLight(0xfff8ef,0x596884,1.66)
const spill=new T.DirectionalLight(0xffeed6,2.1);spill.position.set(-3,4,1)
inside.add(overcast,spill)
const consoleBase=group(inside)
const dashMesh=mesh(consoleBase,unpack('Dashboard'),finish,0,.045,0)
const wheelHub=group(consoleBase)
wheelHub.position.set(0,-.31,-.63);wheelHub.rotation.x=-.19
const steeringWheel=mesh(wheelHub,unpack('Steering'),finish)
steeringWheel.scale.setScalar(.736)
function screenTexture(w,h,x,y,z,width,height,round=false){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    map.generateMipmaps=false;map.minFilter=T.LinearFilter
    const m=new T.MeshBasicMaterial({map,toneMapped:false})
    const o=mesh(consoleBase,round?new T.CircleGeometry(width/2,64):new T.PlaneGeometry(width,height),m,x,y,z)
    return {ctx:c.getContext('2d'),map,o}
}
const tach=screenTexture(416,416,-.175,-.19,-.829,.159,.159,true)
const speedo=screenTexture(416,416,.175,-.19,-.829,.159,.159,true)
const display=screenTexture(432,344,0,-.18,-.832,.159,.129)
const gps=screenTexture(600,348,.485,-.247,-.815,.298,.173)
function dial(target,reading,top,number,unit,warning){
    if(target.reading===reading)return
    target.reading=reading
    const g=target.ctx
    const angle=v=>PI*(.774+1.452*(v/top))
    g.save();g.translate(208,208)
    const grad=g.createRadialGradient(0,0,20,0,0,205)
    grad.addColorStop(0,'#1d3345');grad.addColorStop(1,'#060d18')
    g.fillStyle=grad;g.fillRect(-208,-208,416,416)
    g.lineWidth=7;g.strokeStyle='#4b6275'
    g.beginPath();g.arc(0,0,197,angle(0),angle(top));g.stroke()
    g.strokeStyle='#fa623b';g.beginPath();g.arc(0,0,196,angle(warning),angle(top));g.stroke()
    g.font='bold 33px Arial';g.textAlign='center';g.textBaseline='middle'
    for(let i=0;i<=number*5;i++){
        const a=angle(i*top/(number*5)),x=cos(a),y=sin(a)
        let r=i%5?175:157;g.lineWidth=i%5?2.6:5
        g.strokeStyle=g.fillStyle=i*top>=warning*number*5?'#ff8b67':'#e6f4f9'
        g.beginPath();g.moveTo(x*r,y*r);g.lineTo(x*191,y*191);g.stroke()
        if(i%5===0)g.fillText(String(i*top/(number*5)),x*127,y*127)
    }
    g.font='bold 25px Arial';g.fillStyle='#bad0df';g.fillText(unit,0,79)
    g.rotate(angle(clip(reading,0,top)))
    g.shadowColor='#ef6e21';g.shadowBlur=8;g.fillStyle='#ff8434'
    g.beginPath();g.moveTo(-39,-6);g.lineTo(181,-2);g.lineTo(181,2);g.lineTo(-39,6);g.fill()
    g.shadowBlur=0;g.beginPath();g.arc(0,0,22,0,PI*2);g.fillStyle='#8fa3b1';g.fill()
    g.beginPath();g.arc(0,0,16,0,PI*2);g.fillStyle='#193042';g.fill()
    g.restore();target.map.needsUpdate=true
}
function instruments(r){
    dial(tach,r.rpm/100,30,6,'×100 об/мин',22)
    dial(speedo,r.v*3.6,140,7,'км/ч',120)
    if(display.gear!==r.gear||display.cruise!==r.cruise||display.truck!==r.truck||display.speed!==Math.round(r.v*3.6)||display.fuel!==r.fuel){
        display.gear=r.gear;display.cruise=r.cruise;display.truck=r.truck
        display.speed=Math.round(r.v*3.6);display.fuel=r.fuel
        const c=display.ctx
        c.fillStyle='#081420';c.fillRect(0,0,432,344)
        c.fillStyle='#b9daef';c.font='bold 42px Arial';c.fillText('A'+r.gear,18,53)
        c.fillStyle=r.cruise?'#77f1cf':'#92abbe';c.textAlign='right';c.font='bold 34px Arial'
        c.fillText(r.cruise?'K  '+Math.round(r.cruise*3.6):r.truck.name.toUpperCase(),402,52)
        c.textAlign='center';c.font='bold 135px Arial';c.fillStyle='#f9fbfd';c.fillText(Math.round(r.v*3.6),211,178)
        c.font='bold 32px Arial';c.fillStyle='#9abed1';c.fillText('км/ч',216,216)
        c.fillStyle='#243744';c.fillRect(30,246,372,16)
        c.fillStyle=r.fuel>22?'#7ce4bc':'#ffb742';c.fillRect(30,246,r.fuel*3.72,16)
        c.textAlign='left';c.font='bold 34px Arial';c.fillText('Бак  '+Math.ceil(r.fuel)+'%',30,312)
        display.map.needsUpdate=true
    }
    if(gps.ride===r&&gps.distance===r.d&&gps.x===r.x&&gps.yaw===r.yaw&&gps.damage===r.damage&&gps.station===station&&gps.help===helpPoint)return
    gps.ride=r;gps.distance=r.d;gps.x=r.x;gps.yaw=r.yaw;gps.damage=r.damage;gps.station=station;gps.help=helpPoint
    const g=gps.ctx,J=routeJob
    g.fillStyle='#132738';g.fillRect(0,0,600,348)
    g.save();g.translate(265,254)
    const span=380,scale=.48,angle=atan(slope(r.d))
    const origin=curve(r.d),sn=sin(angle),cs=cos(angle)
    function pos(s,x=0){
        let t=s-r.d,dx=curve(s)+x-origin-r.x
        return [(dx*cs-t*sn)*1.91,-scale*(t*cs+dx*sn)]
    }
    g.fillStyle='#1b3b40'
    for(let i=0;i<11;i++){
        const s=(Math.floor(r.d/70)-3+i)*70
        for(let side of [-1,1]){
            let [x,y]=pos(s,side*46)
            g.beginPath();g.arc(x+side*104,y,87+35*sin(s),0,2*PI);g.fill()
        }
    }
    function routeLine(x,color,width){
        g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.beginPath()
        for(let t=-235;t<span+100;t+=5)g.lineTo(...pos(r.d+t,x))
        g.stroke()
    }
    routeLine(0,'#658398',37);routeLine(0,'#344658',32)
    routeLine(4,'#ffb84a',11)
    for(let point of [station,helpPoint,J.l+22]){
        if(abs(point-r.d)>500)continue
        const [x,y]=pos(point,11)
        g.fillStyle=point===station?'#428aff':point===helpPoint?'#e78221':'#0bcb90'
        g.fillRect(x-14,y-19,145,44)
        g.fillStyle='#fff';g.font='bold 27px Arial';g.fillText(point===station?'АЗС':point===helpPoint?'Помощь':'Склад',x-4,y+12)
    }
    g.rotate(r.yaw);g.lineWidth=6;g.strokeStyle='#fff';g.fillStyle='#25b8ff'
    g.beginPath();g.moveTo(0,-38);g.lineTo(24,18);g.lineTo(0,9);g.lineTo(-24,18);g.closePath();g.fill();g.stroke()
    g.restore()
    g.fillStyle='#0a1622';g.fillRect(0,0,600,70)
    g.font='bold 36px Arial';g.fillStyle='#f2fafb';g.fillText(J.city,19,48,327)
    g.fillStyle='#ffbb47';g.textAlign='right';g.fillText(Math.ceil(max(0,J.l-r.d))+' м',582,48);g.textAlign='left'
    g.fillStyle='#122435';g.fillRect(0,302,600,46);g.fillStyle='#bdd5e4';g.font='bold 28px Arial'
    g.fillText('ГРУЗ   '+J.mass+' т     /     '+(100-r.damage)+'%',25,334)
    gps.map.needsUpdate=true
}
// Each mirror is a separate rear camera. The nearby side of the semitrailer
// enters the inner edge of its reflection as the rig turns.
const mirrors=[-1,1].map(side=>{
    const target=new T.WebGLRenderTarget(160,272,{depthBuffer:true})
    target.texture.repeat.x=-1;target.texture.offset.x=1
    let mount=group(inside)
    let housing=new T.MeshStandardMaterial({color:0x151d27,roughness:.36,metalness:.22})
    const trim=new T.MeshStandardMaterial({color:0x697683,metalness:.66,roughness:.29})
    box(mount,housing,0,0,-.015,.169,.294,.033)
    box(mount,trim,0,0,.001,.153,.273,.008)
    for(let y of [-.099,.098])box(mount,housing,side*.12,y,-.014,.117,.013,.012)
    const plane=mesh(mount,new T.PlaneGeometry(.146,.264),new T.MeshBasicMaterial({map:target.texture,toneMapped:false}),0,0,.007)
    return {side,target,mount,cam:new T.PerspectiveCamera(52,160/272,.24,183)}
})
let instrumentTime=-1,reflectionTime=-1,reflectionRoute=-1
function drawMirrors(r){
    let temp=renderer.getRenderTarget()
    const oldBG=scene.background
    // Neither camera sees the front cab. Cull it and the forward sectors
    // before drawing the mirror targets, even on a sharp bend.
    const facingAway=terrain.children.filter(o=>o.visible&&o.userData.chunk>r.d+18)
    for(const o of facingAway)o.visible=false
    rig.visible=false
    // The main render already updated all world matrices this frame.
    const auto=scene.matrixWorldAutoUpdate
    scene.matrixWorldAutoUpdate=false
    scene.background=new T.Color(weather?0xf9bf96:0xb8dcf4)
    for(let m of mirrors){
        const c=m.cam,side=m.side
        c.position.copy(rig.localToWorld(vec(1.619*side,2.623,chosen===2?-4.6:-4.51)))
        const bearing=r.heading-.182*side
        c.lookAt(c.position.x-32*sin(bearing),c.position.y-5.8,c.position.z+32*cos(bearing))
        renderer.setRenderTarget(m.target)
        cullScenery(c)
        renderer.render(scene,c)
    }
    renderer.setRenderTarget(temp)
    scene.matrixWorldAutoUpdate=auto
    rig.visible=true
    for(const o of facingAway)o.visible=true
    scene.background=oldBG
}
function placeCabin(r){
    const ratio=innerWidth/innerHeight
    const narrow=ratio<1.1,touch=matchMedia('(pointer:coarse)').matches||innerWidth<=800
    eye.aspect=ratio;eye.updateProjectionMatrix()
    const scale=min(1,ratio/.78)
    consoleBase.scale.set(scale,scale,1)
    consoleBase.position.set(r.lean*.18,-.022-(1-scale)*.316+(touch?.021:0)+r.pitch*.13,0)
    steeringWheel.rotation.z=-r.wheel
    eye.rotation.z=r.lean*.17
    overcast.intensity=weather?1.17:1.55
    spill.color.set(weather?0xffbe88:0xe5f2ff)
    for(let m of mirrors){
        let width=min(.17,ratio*.154),dist=.94
        m.mount.scale.setScalar(width/.169)
        m.mount.position.set(m.side*(.577*dist*ratio-.64*width),narrow?.068:.041,-dist)
        m.mount.rotation.y=-m.side*.12
    }
}
const cabinDepth=new T.MeshBasicMaterial({colorWrite:false})
function renderCabin(){
    const r=ride,now=r.elapsed
    if(now<reflectionTime||reflectionRoute!==route||now-reflectionTime>(economy?.18:.088)){
        drawMirrors(r);reflectionTime=now;reflectionRoute=route
    }
    if(now<instrumentTime||now-instrumentTime>1/30||dirty){
        instruments(r);instrumentTime=now
    }
    renderer.autoClear=false;renderer.clearDepth()
    // Resolve front surfaces before the physical shader runs on the many
    // overlapping opaque panels, bezels, screens and steering wheel.
    inside.overrideMaterial=cabinDepth
    renderer.render(inside,eye)
    inside.overrideMaterial=null
    renderer.render(inside,eye)
    renderer.autoClear=true
}
// At z=-1.12, this rectangle is inside the two overlapping, opaque dash
// pads in interior.py. Project its corners each frame; crop only if both
// edges extend beyond the viewport and the lower edge spans its bottom.
const padPoint=new T.Vector3()
function hiddenByCabin(){
    eye.updateMatrixWorld()
    consoleBase.updateMatrixWorld()
    let upper=1
    for(const x of [-1.85,1.85])for(const y of [-.79,-.245]){
        padPoint.set(x,y,-1.12).applyMatrix4(consoleBase.matrixWorld).project(eye)
        if((x<0?padPoint.x> -1.01:padPoint.x<1.01)||(y<-.5&&padPoint.y> -1.01))return 0
        if(y>-.5)upper=min(upper,padPoint.y)
    }
    return max(0,Math.floor((upper+1)*innerHeight*.5)-3)
}
function drawDrive(){
    const cabin=view===1
    if(cabin)placeCabin(ride)
    const bottom=cabin?hiddenByCabin():0
    if(bottom){
        renderer.setScissor(0,bottom,innerWidth,innerHeight-bottom+1)
        renderer.setScissorTest(true)
    }
    drawHighway()
    if(bottom)renderer.setScissorTest(false)
    if(cabin)renderCabin()
}

// One resumable long haul. No runtime Three.js objects go into local storage.
function savePosition(){
    const R=ride
    if(!R||!routeJob.long)return
    const {d,x,km,damage,cost,fuel,elapsed,servicedAt,filledAt,assists,cleanLegs,leg,lastDamage}=R
    account.checkpoint={route,truck:chosen,d,x,km,damage,cost,fuel,elapsed,servicedAt,filledAt,assists,cleanLegs,leg,lastDamage}
    R.nextSave=d+500
    save()
}
function loadPosition(){
    const {route:_,truck:__,...pos}=account.checkpoint
    Object.assign(ride,pos)
    ride.heading=ride.trailerHeading=atan(slope(ride.d));ride.tailX=ride.x
    ride.msg='Рейс восстановлен · нажми газ';ride.cool=3
}
function startFresh(){
    delete account.checkpoint
    start()
}
function resumeLong(){
    if(!account.checkpoint)return
    chosen=account.checkpoint.truck
    route=account.checkpoint.route
    mount(trucks[chosen].id);applyPaint()
    start(true)
}
function parkRide(){
    savePosition();cancelRide(true)
}
window.addEventListener('pagehide',savePosition)
document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&ride){
        if(!paused)pause()
        savePosition()
    }
})
const amberMat=noiseMat(0xd68633),hazardLight=basic(0xffaa15)
function makeHelpPoint(terrain,s){
    roadStrip(terrain,tar,8.25,24,-.015,s-107,s+106)
    roadStrip(terrain,amberMat,8.35,13.18,.004,s-18,s+18)
    for(const x of [8.36,13.01])roadStrip(terrain,yellowMark,x,x+.15,.009,s-18,s+18)
    sign(terrain,s-103,12.4,'НУЖНА ПОМОЩЬ','Фургон  •  100 м  →','#ac5318')
    sign(terrain,s+24,15.9,'ШИНОМОНТАЖ','+500 ₽','#995325',4.7,1.8)
    const van=group(terrain)
    put(van,s+2,16.9)
    mesh(van,unpack('Van').clone(),finish)
    cityWheels(van,'Van')
    shade(van,0,0,3.8,8.7,.84)
    box(van,0x1d303b,0,2.833,0,1.38,.096,.378)
    for(let i of [-1,1]){
        box(van,hazardLight,.42*i,2.977,0,.427,.212,.352)
        box(van,hazardLight,.72*i,.89,3.146,.312,.127,.1)
        box(van,0x273143,-1.89+.15*i,.44,-.72,.207,.89,.26)
    }
    box(van,0xd18d60,-1.89,1.655,-.72,.317,.36,.33)
    box(van,0x263954,-1.89,1.856,-.72,.386,.136,.4)
    box(van,0xff8426,-1.89,1.133,-.72,.636,.704,.345)
    box(van,0xffedb5,-1.89,1.139,-.72,.651,.133,.359)
    for(let z=4;z<18;z+=3){
        box(van,0x222937,-1.38,.041,z,.592,.082,.592)
        box(van,0xff6505,-1.38,.343,z,.348,.625,.348)
        box(van,0xffefd6,-1.38,.498,z,.355,.14,.355)
    }
}
const canAssist=()=>ride&&ride.servicedAt!==helpPoint&&abs(ride.d-helpPoint)<=18&&ride.x>8.85&&ride.x<12.88&&ride.v<.5
let service=null
function startRepair(){
    if(!canAssist()||paused)return
    paused=true;clearDriveInput();soundUpdate()
    service={order:[1,2,3,4,5,6],count:0}
    const o=service.order
    for(let i=o.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1))
        ;[o[i],o[j]]=[o[j],o[i]]
    }
    const bolts=o.map((n,i)=>{
        const angle=i*PI/3
        return '<button class="bolt" id="bolt'+n+'" style="left:'+(50+31*sin(angle))+'%;top:'+(50-31*cos(angle))+'%" data-truck="boltClick('+n+')">'+n+'</button>'
    }).join('')
    pop('Помощь в пути','<p>Нажми на гайки по порядку, от 1 до 6. За помощь водителю получишь 500 ₽.</p><div id="wheelGame">'+bolts+'<strong id="nextBolt">1</strong></div><div id="boltHint">Найди гайку № 1</div>',btn('endRepair()','Вернуться к рейсу'))
}
function boltClick(n){
    if(!service)return
    if(n!==service.count+1){
        $('boltHint').textContent='Сначала гайка № '+(service.count+1)
        return
    }
    $('bolt'+n).disabled=true
    service.count++
    if(n<6){
        $('nextBolt').textContent=n+1
        $('boltHint').textContent='Готово '+n+' из 6 · дальше № '+(n+1)
    }else{
        ride.servicedAt=helpPoint
        ride.assists++
        ride.msg='Водитель снова в пути  ·  +500 ₽';ride.cool=4
        account.cash+=500
        if(routeJob.long)savePosition()
        else save()
        endRepair()
    }
}
function endRepair(){
    service=null;closeBox();clearDriveInput()
    paused=false;dirty=true;soundUpdate()
}

const parts=[
    ['Двигатель','Мощность и тяга +8%, скорость +3 км/ч',[3200,10600,27800]],
    ['Ретардер','Торможение на 8% эффективнее',[1900,6700,17800]],
    ['Дополнительный бак','Запас хода +30% от базового',[2600,7900,22800]],
    ['Крепления груза','Ущерб при столкновении −15%',[1400,5400,16400]]
]
const colors=[
    ['Заводской','',0],
    ['Сапфир','#1658c5',2100],
    ['Вишня','#9b103b',2600],
    ['Изумруд','#048763',3100],
    ['Жемчуг','#e3edf3',3800],
    ['Аметист','#7e45dd',4400],
    ['Графит','#292f3b',4900],
    ['Медь','#d85f29',5700]
]
account.builds??=trucks.map(()=>({levels:[0,0,0,0],unlocked:[0],paint:0}))
const buildFor=()=>account.builds[chosen]
function tunedTruck(i){
    const t=trucks[i],level=account.builds[i].levels[0]
    return {...t,hp:Math.round(t.hp*(1+.08*level)),top:t.top+3*level}
}
function rigSetup(){
    const config=dynamics(chosen,routeJob.mass),[power,brake,tank,rack]=buildFor().levels
    const retarder=1+.08*brake
    return {...config,truck:tunedTruck(chosen),pull:config.pull*(1+.08*power),brakes:config.brakes*retarder,retarder,capacity:1+.30*tank,risk:1-.15*rack}
}
let shopOpen=false,previewColor=null
function applyPaint(){
    const code=previewColor??buildFor().paint
    const g=tractor.children[0].geometry
    if(g.userData.colorIndex===code)return
    const col=g.getAttribute('color'),mat=g.getAttribute('finish')
    if(!g.userData.factory)g.userData.factory=col.array.slice()
    const shade=code?new T.Color(colors[code][1]):null
    col.array.set(g.userData.factory)
    if(shade)for(let i=0;i<col.count;i++)if(abs(mat.getZ(i)-.8)<.001)col.setXYZ(i,shade.r,shade.g,shade.b)
    col.needsUpdate=true;g.userData.colorIndex=code;dirty=true
}
function shop(){
    shopOpen=true;previewColor=null;menu();$('list').scrollTop=0
}
function showParts(){
    const conf=buildFor(),t=trucks[chosen],own=account.owned[chosen],which=previewColor??conf.paint
    const [paint,,price]=colors[which],unlocked=conf.unlocked.includes(which)
    const swatches=colors.map(([name,color],i)=>'<button title="'+name+'" aria-label="'+name+'" aria-pressed="'+(which===i)+'" style="--metal:'+(color||t.color)+'" data-truck="tryPaint('+i+')"></button>').join('')
    const rows=parts.map(([name,desc,prices],i)=>{
        let l=conf.levels[i],price=prices[l]
        return '<button class="job part" '+(!own||!price?'disabled':'')+' data-truck="upgrade('+i+')"><span class="split"><span>'+name+'</span><b>'+(price?moneyText(price):'Макс.')+'</b></span><em>'+desc+'</em><i class="levels"><i style="width:'+100*l/3+'%"></i></i></button>'
    }).join('')
    const paintButton=!own?'':which===conf.paint?'<b>На тягаче</b>':'<button class="icon" data-truck="upgrade(4)">'+(unlocked?'Нанести':'Купить · '+moneyText(price))+'</button>'
    $('list').innerHTML='<div class="paint"><small>Металлик</small><div class="palette">'+swatches+'</div><div class="split"><strong>'+paint+'</strong>'+paintButton+'</div></div>'+
        (own?'':'<p class="shopNote">Для установки купи тягач или выбери свой «Вектор».</p>')+rows
    $('take').innerHTML=own?'<span>К рейсам</span><span>→</span>':'<span>Купить «'+t.name+'»</span><span>'+moneyText(t.buy)+'</span>'
}
function tryPaint(i){
    previewColor=i;applyPaint();showParts()
}
function upgrade(i,confirm=false){
    if(!shopOpen||!account.owned[chosen])return
    const conf=buildFor(),code=previewColor??conf.paint,paint=i===4
    const price=paint?(conf.unlocked.includes(code)?0:colors[code][2]):parts[i][2][conf.levels[i]]
    if(price===undefined)return
    const title=paint?'Цвет «'+colors[code][0]+'»':parts[i][0]+' · ур. '+(conf.levels[i]+1)
    if(price>account.cash)return pop(title,'<p>Не хватает '+moneyText(price-account.cash)+'. Можно заработать на испытаниях или в рейсе.</p>',btn('closeBox()','В мастерскую',true))
    if(price&&!confirm)return pop(title,'<p>Тягач «'+trucks[chosen].name+'»<br>'+(paint?'Краску можно наносить повторно бесплатно.':parts[i][1])+'</p><div class="split"><span>Останется на счету</span><b>'+moneyText(account.cash-price)+'</b></div>',btn('upgrade('+i+',true)','Установить за '+moneyText(price),true)+btn('closeBox()','Назад'))
    account.cash-=price
    if(paint){
        if(!conf.unlocked.includes(code))conf.unlocked.push(code)
        conf.paint=code;previewColor=null
    }else conf.levels[i]++
    save();menu()
}
function bookTab(long){
    shopOpen=false;previewColor=null
    if(!!jobs[route].long!==long)route=long?(account.checkpoint?.route??6):0
    menu();$('list').scrollTop=0
}
function primaryAction(){
    if(shopOpen)return account.owned[chosen]?bookTab(!!jobs[route].long):buy()
    if(account.checkpoint?.route===route)return resumeLong()
    start()
}

// Port yard challenges share the actual tractor and the player's saved account.
const games=[
    ['Погрузчик','Перевези три палеты в зону отправки.',650,'<path d="M3 16V9h6V4h5l3 7v5M3 16h14M19 3v15h4M8 16h5"/><circle cx="6" cy="18" r="2"/><circle cx="15" cy="18" r="2"/>'],
    ['Слалом','Проведи тягач через шесть ворот по порядку.',900,'<path d="M4 20 10 3h4l6 17M2 21h20M6 15h12M8 9h8"/>'],
    ['Задний ход','Поставь полуприцеп в размеченный бокс.',1100,'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>']
]
const pict=path=>'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>'
const medalTime=t=>t.toFixed(1).replace('.',',')+' с'
account.yardTimes??=[0,0,0]
let yard=null
const yardScene=group(scene),yardCam=new T.OrthographicCamera(-1,1,1,-1,.1,220)
yardScene.visible=false
const lotTraction=vehicle('Trailer',yardScene)
shade(lotTraction,0,5.1,5.2,17,.83)
const yardModels=[]
const coneFoot=new T.CylinderGeometry(.085,.29,.88,12)
const forkTyre=new T.CylinderGeometry(.39,.39,.27,20)
function forkModel(){
    const a=group(yardScene),steel=0x203446,amber=0xf99816
    box(a,steel,0,.51,0,1.66,.35,2.44)
    box(a,amber,0,.87,.57,1.72,.66,1.44)
    box(a,0xffbc2c,0,1.21,.67,1.62,.16,1.25)
    box(a,steel,0,1.1,1.306,1.29,.34,.036)
    for(let i=0;i<5;i++)box(a,0x4a5564,0,.985+i*.055,1.331,1.16,.021,.022)
    box(a,0x22303a,0,1.36,.27,.87,.91,.221)
    box(a,0x385875,0,1.53,-.11,.63,.717,.555)
    box(a,amber,0,1.983,-.161,.517,.279,.528)
    box(a,0x132331,0,1.39,-.77,1.23,.245,.313)
    for(let side of [-1,1]){
        for(let z of [-.87,.85]){
            const tire=mesh(a,forkTyre,plain[steel],side*.842,.39,z)
            tire.rotation.z=PI/2
            box(a,0xe5ab57,side*.977,.4,z,.03,.334,.334)
            box(a,steel,.694*side,1.6,z,.11,1.83,.109)
        }
        box(a,steel,.612*side,1.473,-1.312,.145,2.947,.19)
        box(a,0x8a9ba8,.58*side,1.448,-1.43,.083,2.802,.073)
        box(a,0xffefa0,side*.608,2.422,-.91,.236,.13,.11)
    }
    box(a,amber,0,2.574,-.055,1.66,.17,2.11)
    for(let i=-2;i<=2;i++)box(a,steel,i*.259,2.677,-.12,.154,.04,1.38)
    box(a,steel,0,2.859,-1.319,1.318,.164,.181)
    a.userData.lift=group(a)
    for(let k of [-1,1])box(a.userData.lift,0x495663,.476*k,.101,-2.14,.157,.109,1.659)
    box(a.userData.lift,steel,0,.635,-1.48,1.387,1.214,.114)
    shade(a,0,0,3.54,5.34,.83)
    a.traverse(o=>{if(o.isMesh&&o.material.map!==shadeTex)o.castShadow=true})
    return a
}
const forklift=forkModel()
function pallet(p,x,z,i){
    let a=group(p);a.position.set(x,0,z)
    const paper=[0xcc8044,0xe3aa68,0xae794f][i%3]
    for(let j=-1;j<=1;j++)box(a,0x975a2c,.61*j,.098,0,.217,.182,1.44)
    for(let j=-2;j<=2;j++)box(a,0xc79962,0,.221,j*.312,1.66,.081,.271)
    for(let k of [-1,1])for(let j of [-1,1]){
        box(a,paper,.397*k,.74,.34*j,.773,.964,.659)
        box(a,0xe4c196,.397*k,.777,.34*j,.104,.909,.667)
        box(a,0xffecbd,.397*k,1.23,.34*j,.401,.013,.26)
    }
    for(let k of [-1,1])box(a,0x254557,k*.657,.701,0,.058,1.131,1.412)
    return a
}
function paintYard(kind){
    const long=kind===1,scale=long?14:27,depth=long?144:54
    const texture=bitmap(54*scale,depth*scale,(c,w,h)=>{
        let rnd=randFactory(257)
        c.fillStyle='#56616c';c.fillRect(0,0,w,h)
        for(let j=0;j<32000;j++){
            c.fillStyle=rnd()>.5?'#ccd2dd20':'#10293821'
            c.fillRect(rnd()*w,rnd()*h,rnd()*3+1,rnd()*2+1)
        }
        c.translate(w/2,h/2);c.scale(scale,scale)
        if(long)c.translate(0,45)
        for(let x=-25;x<=25;x+=5){
            for(let z=long?-115:-25;z<=25;z+=5){
                c.fillStyle='rgba(20,25,30,'+(rnd()*.066)+')';c.fillRect(x,z,5,5)
                c.strokeStyle='#25394c53';c.lineWidth=.034;c.strokeRect(x,z,5,5)
            }
        }
        for(let i=0;i<36;i++){
            c.beginPath();c.arc(22*rnd()-11,25-rnd()*depth,rnd()*12+3,1,4.2)
            c.lineWidth=.11+rnd()*.18;c.strokeStyle='#202e3a23';c.stroke()
        }
        for(let j of [-1,1]){
            c.fillStyle='#efc361';c.fillRect(j*(kind===0?10:14),-118,.096,146)
            c.fillStyle='#e7e1cd';c.fillRect(j*(kind===0?10.3:14.3),-118,.108,146)
        }
        c.textAlign='center';c.textBaseline='middle'
        function stencilled(x,z,s,label){
            c.font='900 '+s+'px Arial';c.fillStyle='#f8eed699';c.fillText(label,x,z)
        }
        function area(x,z,w,h,col){
            c.fillStyle=col+'72';c.fillRect(x,z,w,h)
            c.lineWidth=.121;c.strokeStyle=col;c.strokeRect(x,z,w,h)
            c.save();c.beginPath();c.rect(x,z,w,h);c.clip();c.lineWidth=.112;c.strokeStyle=col+'9a'
            for(let j=-h;j<w;j+=.86){c.beginPath();c.moveTo(x+j,z);c.lineTo(x+j+h,z+h);c.stroke()}
            c.restore()
        }
        if(kind===0){
            area(-8.97,3.35,17.94,3.83,'#49e1a4')
            stencilled(0,5.34,1.09,'ОТПРАВКА')
            for(let i=0;i<3;i++){
                area(-7.49+i*6,-6.49,2.98,2.98,'#ffc056')
                stencilled(-6+i*6,-7.53,1.28,'0'+(i+1))
            }
        }else if(long){
            for(let i=0;i<6;i++)stencilled(-11,-20*i,2.53,'0'+(i+1))
            for(let z=-110;z<=17;z+=5){
                c.fillStyle='#e8f0f56e';c.fillRect(-.06,z,.12,2)
            }
        }else{
            for(let x of [-7,0,7]){
                area(x-2.41,3,4.82,14.2,x===0?'#42e3a4':'#96a4ad')
                stencilled(x,15.77,1.29,x===0?'02':x<0?'01':'03')
            }
            c.setLineDash([.74,.61]);c.lineWidth=.135;c.strokeStyle='#f8d582'
            c.beginPath();c.moveTo(0,-15);c.lineTo(0,17);c.stroke()
        }
    })
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    let mat=new T.MeshLambertMaterial({map:texture})
    return {mat,depth}
}
function yardLot(kind){
    if(yardModels[kind])return yardModels[kind]
    let p=group(yardScene),batches=new Map(),tmp=new T.Object3D()
    function add(c,x,y,z,w,h,d,geo=cube,rot=0){
        tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,rot,0);tmp.updateMatrix()
        if(!batches.has(geo))batches.set(geo,[])
        batches.get(geo).push([tmp.matrix.clone(),new T.Color(c)])
    }
    const {mat,depth}=paintYard(kind)
    let deck=mesh(p,new T.PlaneGeometry(54,depth),mat,0,-.015,kind===1?-45:0)
    deck.rotation.x=-PI/2;deck.receiveShadow=true
    const edge=kind===0?11:15
    const upper=kind===1?-120:-23
    add(0x69743f,0,-.323,-46,450,.54,450)
    for(let k of [-1,1]){
        for(let i=upper;i<24;i+=3.8){
            add(0xe4e4da,k*edge,.369,i,.625,.738,3.655)
            add(0x273440,k*edge,.778,i,.69,.095,3.68)
            for(let n=-1;n<=1;n++)add(0xf8af34,k*edge,.836,i+n*1.1,.691,.082,.55)
        }
        for(let i=upper;i<25;i+=7.1){
            let tone=[0xc95b36,0x376482,0x368582,0xb14d38,0xc99d46][Math.abs(Math.floor(i))%5]
            const x=(edge+3.12)*k
            add(tone,x,1.38,i,2.85,2.76,6.682)
            for(let j=0;j<11;j++)add(tone,x,2.809,i-3+.591*j,2.74,.12,.245)
            for(let a of [-1,1]){
                add(0x344354,x+1.4*a,1.43,i,.1,2.873,6.74)
                add(0xe7d9be,x,2.792,i+3.28*a,2.79,.084,.093)
            }
        }
    }
    const end=kind===1?-116:kind===0?-10:-23
    add(0x314358,0,2.86,end-4.1,38,5.72,7)
    add(0x7390a0,0,5.79,end-4.1,39,.2,7.53)
    for(let j=-2;j<=2;j++){
        add(0x152536,j*6,2.45,end-.533,4.47,4.91,.351)
        add(0xf3b84e,j*6,5.36,end-.45,5.29,.232,.515)
        for(let i=0;i<10;i++)add(0x5e7184,j*6,.19+i*.473,end-.27,4.18,.427,.186)
    }
    function cone(x,z){
        add(0x252c39,x,.06,z,.83,.138,.83)
        add(0xff5e1c,x,.62,z,1,1.34,1,coneFoot)
        add(0xfff3e5,x,.678,z,.699,.298,.699,coneFoot)
    }
    const marks=[]
    if(kind===1){
        for(let [i,x] of [0,4,-4,4,-4,0].entries()){
            const z=-20*i
            for(let k of [-1,1])for(let j=0;j<2;j++)cone(x+k*(3.74+j*.73),z-j*.58)
            const gate=box(p,basic(0xffc15c),x,.018,z,7.11,.054,.35)
            marks.push({x,z,gate})
        }
    }else if(kind===2){
        for(let x of [-10.2,-3.36,3.36,10.2]){
            cone(x,3);cone(x,16.9)
            add(0xf9c351,x,.063,10,.23,.118,12.7)
        }
        for(let x of [-7,0,7])add(0xe6b742,x,.215,17.65,4.2,.43,.324)
    }else{
        for(let i=0;i<3;i++)marks.push(pallet(p,-6+6*i,-5,i))
    }
    for(let [geo,items] of batches){
        let inst=new T.InstancedMesh(geo,sceneryMat,items.length)
        items.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c)})
        inst.castShadow=inst.receiveShadow=true
        p.add(inst)
    }
    return yardModels[kind]={p,marks}
}
const yardEl=id=>$(id)
function challenges(){
    yard=null;yardScene.visible=false;previewColor=null;menu()
    const rows=games.map(([name,desc,prize,icon],i)=>{
        const best=account.yardTimes[i]
        return '<button class="trialCard" data-truck="beginTrial('+i+')"><span>'+pict(icon)+'</span><div><strong>'+name+'</strong><em>'+desc+'</em><small>'+(best?'Рекорд '+medalTime(best)+'  ·  ':'')+'+'+moneyText(best?prize/5:prize)+'</small></div></button>'
    }).join('')
    pop('Испытания','<p>Выбери задание. За первый успех платят больше. Рекорды сохраняются.</p>'+rows,btn('closeBox()','В гараж'))
}
function beginTrial(kind){
    closeBox()
    previewColor=null;applyPaint()
    clearDriveInput()
    drag=null
    account.yardTimes??=[0,0,0]
    const lot=yardLot(kind)
    for(let t of yardModels)if(t)t.p.visible=t===lot
    yard={kind,lot,x:kind===0?-6:0,z:kind===0?4.6:kind===1?11:-11,h:0,tail:0,v:0,dx:0,dz:0,km:0,turn:0,
          done:0,carry:null,running:false,frozen:false,timer:0,miss:0,flash:0,flashText:'',input:{},best:account.yardTimes[kind]}
    for(const m of [...forklift.userData.lift.children])if(m.isGroup)yardModels[0].p.add(m)
    if(kind===0){
        for(let [i,m] of lot.marks.entries()){
            lot.p.add(m);m.visible=true;m.rotation.set(0,0,0);m.position.set(-6+i*6,0,-5)
        }
        forklift.userData.lift.position.y=0
    }
    switchScreen('yard')
    yardScene.visible=true;forklift.visible=kind===0;rig.visible=kind!==0;lotTraction.visible=kind===2
    roadGroup.visible=showroom.visible=false
    scene.background=new T.Color(0x62744c);scene.environment=outdoor;scene.fog=null
    fill.intensity=1.16;sun.intensity=3.12;sun.color.set(0xffebcc);sun.castShadow=!economy
    sun.shadow.camera.left=sun.shadow.camera.bottom=-24;sun.shadow.camera.right=sun.shadow.camera.top=24
    sun.shadow.camera.far=96;sun.shadow.camera.updateProjectionMatrix()
    $('trialName').textContent=games[kind][0]
    $('trialBest').textContent=yard.best?'Рекорд '+medalTime(yard.best):'Награда '+moneyText(games[kind][2])
    $('liftKey').hidden=kind!==0
    $('brakeKey').hidden=kind===0
    $('reverseKey').textContent=kind===0?'Вниз':'Назад'
    $('gasKey').textContent=kind===0?'Вверх':'Вперёд'
    $('controlsHint').textContent=kind===0?'WASD · Ехать     E · Вилы':'W / S · Ход     A / D · Руль     Пробел · Стоп'
    drawTrial()
}
function leaveTrial(){
    yard=null;yardScene.visible=false
    const c=sun.shadow.camera;c.left=c.bottom=-9;c.right=c.top=9;c.far=40;c.updateProjectionMatrix()
    rig.rotation.set(0,0,0);rig.visible=true
    $('yard').hidden=true
    challenges()
}
function pauseTrial(){
    if(!yard||yard.finished)return
    yard.frozen=!yard.frozen;yard.input={}
    if(yard.frozen)pop('Испытание на паузе','<p>'+games[yard.kind][1]+'</p>',btn('pauseTrial()','Продолжить',true)+btn('beginTrial(yard.kind)','Заново')+btn('leaveTrial()','К испытаниям'))
    else closeBox()
}
function trialWin(){
    const y=yard
    if(y.finished)return
    y.finished=y.frozen=true;y.input={}
    const t=Math.max(.1,y.timer)
    const [name,,prize]=games[y.kind]
    const reward=y.best?prize/5:prize
    account.cash+=reward
    if(!y.best||t<y.best)account.yardTimes[y.kind]=t
    save()
    pop('Задание выполнено','<p>'+name+' · '+medalTime(t)+(y.miss?' · промахов '+y.miss:'')+'</p><div class="split"><span>Заработано</span><b>+'+moneyText(reward)+'</b></div><div class="split"><span>Лучшее время</span><b>'+medalTime(account.yardTimes[y.kind])+'</b></div>',
       btn('beginTrial('+(y.kind+1)%3+')','Дальше · '+games[(y.kind+1)%3][0],true)+btn('beginTrial(yard.kind)','Повторить')+btn('leaveTrial()','К испытаниям'))
}
function trialNote(text){
    yard.flashText=text;yard.flash=1.5
}
function nearbyPallet(y){
    return y.lot.marks.find(m=>m.visible&&m.parent===y.lot.p&&Math.hypot(m.position.x-y.x,m.position.z-y.z+2.17)<1.56)
}
function handleLift(){
    const y=yard
    if(!y||y.kind!==0||y.frozen)return
    if(y.carry){
        if(y.z<3.36){trialNote('Довези палету до зелёной полосы');return}
        let m=y.carry
        y.lot.p.add(m);m.position.set(-6+y.done*6,0,7.81);m.rotation.set(0,0,0)
        m.visible=true
        y.carry=null;y.done++
        if(y.done===3)trialWin()
        else trialNote('Отгружено · '+y.done+' из 3')
    }else{
        const m=nearbyPallet(y)
        if(!m){trialNote('Подведи вилы к палете');return}
        y.carry=m;forklift.userData.lift.add(m);m.position.set(0,.15,-2.14)
        y.flash=0
    }
}
function trialKey(code,on){
    const y=yard
    if(!y)return
    if(on&&code==='Escape'){if(y.finished)leaveTrial();else pauseTrial();return}
    if(y.frozen)return
    if(on&&code==='KeyR'){beginTrial(y.kind);return}
    if(on&&code==='KeyE'){handleLift();return}
    if(!driveKeys.has(code))return
    y.input[code]=on
    if(on)y.running=true
}
function tickTrial(dt){
    const y=yard
    if(y.frozen)return
    y.flash=max(0,y.flash-dt)
    if(!y.running)return
    y.timer+=dt
    const k=y.input
    const lr=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0)
    const fb=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0)
    if(y.kind===0){
        const speed=(y.carry?4:5.4)/max(1,Math.hypot(lr,fb))
        y.dx=relax(y.dx,lr*speed,.095,dt);y.dz=relax(y.dz,-fb*speed,.095,dt)
        y.x=clip(y.x+y.dx*dt,-8.32,8.32);y.z=clip(y.z+y.dz*dt,-4.1,6.99)
        forklift.userData.lift.position.y=relax(forklift.userData.lift.position.y,y.carry?.55:0,.14,dt)
        return
    }
    const reverse=y.kind===2
    const goal=k.Space?0:fb*(fb<0?(reverse?4.35:5.5):(reverse?6.5:12.4))
    y.v=approach(y.v,goal,dt*(k.Space?13:!goal||goal*y.v<0?8.6:5))
    y.turn=relax(y.turn,lr*(reverse?.48:.40),.15,dt)
    const ds=y.v*dt,base=chassisSpec[chosen].base
    const heading=clip(y.h+ds*Math.tan(y.turn)/base,-1.14,1.14)
    const dx=ds*sin((y.h+heading)*.5),dz=-ds*cos((y.h+heading)*.5)
    let nx=y.x+dx,nz=y.z+dz
    const angle=y.tail+(dx*cos(y.tail)+dz*sin(y.tail))/8.435
    if(abs(nx)>12.5||nz>18||reverse&&(nz< -15||nz+11.17*cos(angle)>18||abs(nx-10*sin(angle))>13||abs(heading-angle)>.99)){
        y.v=0
        trialNote('Граница площадки · смени направление')
        return
    }
    y.x=nx;y.z=nz;y.h=heading;y.tail=angle;y.km+=ds
    if(!reverse){
        const mark=y.lot.marks[y.done]
        if(nz<=mark.z){
            if(abs(y.x-mark.x)<3.05){
                y.done++
                if(y.done===6)trialWin()
            }else{
                y.x=0;y.z=mark.z+13.5;y.h=y.turn=y.v=0;y.miss++;y.timer+=3
                trialNote('Мимо ворот · +3 с · ещё попытка')
            }
        }
    }else{
        const backX=y.x-11*sin(y.tail),backZ=y.z+11*cos(y.tail)
        y.remaining=16-backZ
        y.aligned=abs(backX)<1.25&&abs(y.x)<1.22&&abs(y.tail)<.19&&abs(y.h)<.4
        y.inside=abs(y.remaining)<1.62&&y.aligned
        if(y.inside&&abs(y.v)<.18)trialWin()
    }
}
function drawTrial(){
    const y=yard,kind=y.kind
    let zoom=kind===0?20.5:kind===1?47:innerHeight<560?62:58,aspect=innerWidth/innerHeight
    const span=max(zoom,(kind===0?23:32)/aspect)
    const z=kind===0?-.2:kind===1?y.z-10:-1.6
    const c=yardCam
    c.left=-span*aspect*.5;c.right=-c.left;c.top=span*.5;c.bottom=-c.top
    c.position.set(0,55,z+23);c.lookAt(0,0,z);c.updateProjectionMatrix()
    sun.position.set(-10,22,z+12);sun.target.position.set(0,0,z);renderer.shadowMap.needsUpdate=true
    if(kind===0)forklift.position.set(y.x,.012,y.z)
    else{
        rig.position.set(y.x,.01,y.z);rig.rotation.y=-y.h
        roll(tractor,y.km,-y.turn,chassisSpec[chosen].base)
        if(kind===2){
            lotTraction.position.copy(rig.position);lotTraction.rotation.y=-y.tail
            roll(lotTraction,y.km)
        }else y.lot.marks.forEach(({gate},i)=>{
            gate.material.color.set(i<y.done?0x45e7ba:i===y.done?0xffbe50:0xbcc4cc)
            gate.scale.z=i===y.done?.62:.18
        })
    }
    setLabel('trialClock',medalTime(y.timer))
    const near=kind===0&&nearbyPallet(y)
    let text
    if(kind===0){
        text=y.carry?(y.z>=3.36?'Выгрузи палету в зелёной зоне':'Вези палету вниз к зоне отправки'):near?'Подними палету кнопкой E':'Подведи вилы к любой палете'
        setLabel('liftKey',y.carry?'Выгрузить · E':'Поднять · E')
        $('liftKey').classList.toggle('ready',y.carry?y.z>=3.36:!!near)
    }else if(kind===1){
        let m=y.lot.marks[y.done]
        text=m?'Ворота '+(y.done+1)+' из 6 · '+(m.x===0?'центр':m.x>0?'справа':'слева'):'Финиш'
    }else{
        text=y.inside?'Остановись в боксе':!y.running?'Сдай назад в бокс 02 и остановись':!y.aligned?'Выровняй прицеп по оси бокса 02':y.remaining<0?'Подай тягач вперёд':'Назад ещё '+max(0,y.remaining||0).toFixed(1).replace('.',',')+' м'
    }
    setLabel('trialObjective',y.flash>0?y.flashText:text)
    setLabel('trialScore',kind===0?y.done+' / 3 палет':kind===1?y.done+' / 6 ворот':Math.round(abs(y.v)*3.6)+' км/ч')
    renderer.render(scene,c)
}

let gallery=false,autoSpin=false,dirty=true,lastRender=0,drag=null,st=0
function switchScreen(screen){
    for(let id of ['home','inspect','hud','yard'])$(id).hidden=screen!==id
    $('modal').hidden=true
    dirty=true
}
function menu(){
    mount(trucks[chosen].id);applyPaint();garage();braking.value=0;lamps.value=0
    tractor.children[0].rotation.set(0,0,0)
    switchScreen('home')
    const t=tunedTruck(chosen),J=jobs[route]
    $('titleText').textContent=shopOpen?'Мастерская':'Биржа грузов'
    $('trialsTab').title='Испытания · пройдено '+account.yardTimes.filter(Boolean).length+' из 3'
    $('trialsTab').classList.toggle('completed',account.yardTimes.every(Boolean))
    for(const [id,on] of [['shortTab',!shopOpen&&!J.long],['longTab',!shopOpen&&J.long],['shopTab',shopOpen]]){
        $(id).setAttribute('aria-pressed',String(on))
    }
    $('longTab').classList.toggle('saved',!!account.checkpoint)
    $('rank').textContent='Рейсов  ·  '+account.wins
    $('balance').textContent=moneyText(account.cash)
    $('name').textContent=t.name
    $('spec').textContent=t.tag+'  ·  '+t.hp+' л. с.  ·  '+t.top+' км/ч'
    $('rent').textContent=rent()?'Аренда за рейс  '+moneyText(rent()):'В собственности'
    $('buy').hidden=account.owned[chosen]
    $('buy').textContent=innerWidth<480?'Купить':'Купить  ·  '+moneyText(t.buy)
    $('selectors').innerHTML=trucks.map((_,i)=>tunedTruck(i)).map((t,i)=>`<button class="model ${i===chosen?'on':''}" data-truck="selectTruck(${i})"><i style="background:${t.color}"></i>${t.name}<span>${t.hp} л. с.　/　${t.tag}</span></button>`).join('')
    const y=$('list').scrollTop
    if(shopOpen){showParts();$('list').scrollTop=y;garageCamera();return}
    const checkpoint=account.checkpoint
    $('list').innerHTML=jobs.map((j,i)=>{
        if(!!j.long!==!!J.long)return ''
        const saved=checkpoint?.route===i
        let lock=j.unlock>account.wins
        return `<button class="job ${i===route?'on':''}" data-truck="pickJob(${i})" ${lock?'disabled':''}>
        <span class="split"><span>${j.name}</span><b>${moneyText(j.reward)}</b></span><em>${j.city}　·　${j.mass} т　·　${km(j.l)}</em>
        ${j.long?'<em>'+(saved?'Сохранено · '+trucks[checkpoint.truck].name+' · '+km(Math.floor(checkpoint.d/10)*10):'АЗС каждые 2,5 км · '+(j.l===50000?'5 остановок помощи':'помощь в пути'))+'</em>':''}
        ${lock?'<em>Нужно завершить рейсов — '+j.unlock+'</em>':j.deadline?'<em>Срочно • 4 мин 25 с • хрупкий</em>':j.fragile?'<em>Хрупкий груз</em>':''}</button>`
    }).join('')
    $('list').scrollTop=y
    $('take').innerHTML='<span>Начать рейс</span><span>'+moneyText(J.reward-rent())+'　→</span>'
    if(checkpoint?.route===route)$('take').innerHTML='<span>Продолжить рейс</span><span>'+trucks[checkpoint.truck].name+' →</span>'
    garageCamera()
}
function pickJob(i){
    if(jobs[i].unlock<=account.wins){route=i;menu()}
}
function selectTruck(i){
    previewColor=null;chosen=i;spin=-.71;zoom=1;tilt=.198;menu()
}
function garageCamera(){
    const board=$('board').getBoundingClientRect(),mobile=board.top>0
    if(gallery)lookAtTruck()
    else if(mobile)lookAtTruck(0,(board.top-innerHeight)/2-2,innerWidth,innerHeight*.8)
    else lookAtTruck(board.width/2,-6,innerWidth-board.width,innerHeight*.8)
}
function inspect(on){
    gallery=autoSpin=on;zoom=1
    $('orbit').textContent='Остановить'
    if(on){switchScreen('inspect');garageCamera()}
    else {tilt=.198;spin=-.71;menu()}
}
function toggleOrbit(){autoSpin=!autoSpin;$('orbit').textContent=autoSpin?'Остановить':'Вращать'}
function pop(title,body,buttons){
    $('modal').hidden=false;$('dialog').scrollTop=0
    $('dialog').innerHTML='<small><b>Северный тракт</b></small><h2>'+title+'</h2>'+body+buttons
}
function btn(action,label,accent=false){return `<button class="${accent?'go':''}" data-truck="${action}">${label}</button>`}
function closeBox(){$('modal').hidden=true}
function buy(confirm=false){
    const t=trucks[chosen]
    if(account.owned[chosen])return
    if(account.cash<t.buy)return pop(t.name,'<p>До покупки не хватает '+moneyText(t.buy-account.cash)+'. Тягач можно арендовать за '+moneyText(t.rent)+' за рейс.</p>',btn('exitTown()','В город',true)+btn('closeBox()','К заказам'))
    if(!confirm)return pop('Купить «'+t.name+'»?','<p>После покупки плата за аренду исчезнет.</p>',btn('buy(true)','Купить за '+moneyText(t.buy),true)+btn('closeBox()','Назад'))
    account.cash-=t.buy;account.owned[chosen]=true;save();menu()
}
function help(){
    pop('Управление',`<p>W / S или ↑ / ↓ — газ и тормоз<br>A / D или ← / → — руль<br>Пробел — экстренное торможение<br>C — три камеры · K — адаптивный круиз<br>1 — кабина · 2 — сзади · 3 — сбоку<br>F — на весь экран · Esc — пауза<br>M — звук</p>
    <p>Коротко нажми A или D для небольшой поправки курса. Для перестроения удерживай клавишу и отпускай заранее. Чувствительность руля можно изменить в паузе. Повороты дороги сглаживает рулевой ассистент. Повреждения уменьшают оплату.</p>
    <p>В «Заданиях» есть погрузчик, слалом и парковка. В «Тюнинге» можно улучшить свой тягач и покрасить кузов.</p>
    <p>Остановись на оранжевой площадке и нажми E, чтобы помочь водителю. На дальних маршрутах прогресс сохраняется каждые 500 м в этом браузере. Каждые 5 км без новых повреждений добавляют 600 ₽ при доставке. В паузе можно сохранить рейс и выйти.</p>
    <p>На длинных маршрутах остановись на синей площадке АЗС справа. Заправка стоит 220 ₽, вызов техпомощи — 850 ₽.</p>
    <p>На финише выезжай правее белой линии и тормози на зелёной площадке. Если проскочишь, нажми R или кнопку повтора.</p>`,btn('closeBox()','Понятно',true))
}
function switchGraphics(){
    economy=!economy
    // Rebuild only the six active sectors, keeping physics and stop history.
    if(ride){
        clearPrefetch()
        for(const sector of sectors.values())freeSector(sector)
        sectors.clear();sectorIndex=null;streamRoad(ride.d)
    }
    layout();dirty=true
    $('graphicsBtn').textContent=economy?'Графика · экономная':'Графика · высокая'
}
function pause(){
    if(!ride||service)return
    paused=!paused;clearDriveInput();soundUpdate()
    if(paused)pop('Рейс приостановлен','<p>'+routeJob.name+' → '+routeJob.city+'<br>Осталось '+Math.max(0,Math.round(routeJob.l-ride.d))+' м</p><label for="tuning">Чувствительность руля <b id="steeringValue">'+Math.round((account.steering??1)*100)+'%</b></label><input id="tuning" type="range" min="65" max="130" step="5" value="'+Math.round((account.steering??1)*100)+'" data-steering><div class="tuningEnds"><span>Плавнее</span><span>Быстрее</span></div>',btn('pause()','Продолжить',true)+'<button id="graphicsBtn" data-truck="switchGraphics()">Графика · '+(economy?'экономная':'высокая')+'</button>'+(routeJob.long?btn('parkRide()','Сохранить и выйти'):'')+btn('abandonRide()','Отменить рейс'))
    else closeBox()
}
function abandonRide(){
    if(routeJob.long)return pop('Отменить рейс?','<p>Сохранение этого маршрута будет удалено.</p>',btn('pause()','Продолжить рейс',true)+btn('cancelRide()','Отменить без сохранения'))
    cancelRide()
}
function cancelRide(keep=false){
    if(!keep&&routeJob.long){delete account.checkpoint;save()}
    releaseRoute();service=null
    ride=null;paused=false;clearDriveInput();soundUpdate();menu()
}
function finishRide(){
    const J=routeJob,R=ride
    let loss=Math.round(J.reward*R.damage/100),late=J.deadline&&R.elapsed>J.deadline?Math.round(.25*J.reward):0
    let total=max(0,J.reward+600*R.cleanLegs-rent()-R.cost-loss-late)
    account.cash+=total;const civic=payShift('truck',total)
    if(total>0)account.wins++
    account.record=max(account.record,total)
    save()
    const unlock=total&&jobs.find(j=>j.unlock===account.wins)
    const line=(a,v)=>'<div class="split"><span>'+a+'</span><span>'+moneyText(v)+'</span></div>'
    let info='<p>'+J.name+' → '+J.city+'<br>'+km(J.l)+' · '+timeText(R.elapsed)+' · Сохранность '+(100-R.damage)+'%</p>'+
        line('По договору',J.reward)+line('Аренда',-rent())+line('Топливо и помощь',-R.cost)+line('Повреждения',-loss)+(late?line('Опоздание',-late):'')+
        (R.cleanLegs?line('Без повреждений · '+R.cleanLegs+' × 5 км',R.cleanLegs*600):'')+line('Зачислено',total)+(unlock?'<p style="margin-top:12px"><b>Новый груз · '+unlock.name+'</b></p>':'')
    if(civic)info+=line('Три профессии',3000)
    if(R.assists)info+='<p>Помощь в пути · уже получено '+moneyText(500*R.assists)+'</p>'
    cancelRide();pop(total?'Груз доставлен':'Рейс без оплаты',info,btn('exitTown()','В город',true)+btn('closeBox()','К заказам')+btn('beginTrial(2)','Парковка · +'+moneyText(account.yardTimes[2]?220:1100)))
}
const timeText=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
function mute(){account.mute=!account.mute;save();soundUpdate()}
let noticeTimeout,screenChangedAt=-1000
function notice(text){
    clearTimeout(noticeTimeout);$('notice').hidden=false
    $('notice').textContent=text
    noticeTimeout=setTimeout(()=>$('notice').hidden=true,3300)
}
const inFullscreen=()=>!!(document.fullscreenElement||document.webkitFullscreenElement)
async function fullscreen(){
    try{
        const el=document.documentElement
        if(inFullscreen())await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
        else await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
    }catch{
        notice('Браузер ограничил полный экран. На компьютере открой игру в отдельной вкладке и нажми F11.')
    }
}
function resizeGame(){
    screenChangedAt=performance.now()
    const active=inFullscreen(),label=active?'Свернуть':'На весь экран'
    ui.querySelectorAll('.fs').forEach(b=>{
        b.classList.toggle('active',active)
        b.title=label+' (F)';b.setAttribute('aria-label',label)
        b.querySelector('span').textContent=label
        b.querySelector('path').setAttribute('d',active?'M2 7h5V2m6 0v5h5m0 6h-5v5m-6 0v-5H2':'M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6')
    })
    layout();dirty=true
}
document.addEventListener('fullscreenchange',resizeGame)
document.addEventListener('webkitfullscreenchange',resizeGame)
function setSteering(v){
    account.steering=Number(v)/100
    $('steeringValue').textContent=v+'%'
    save()
}
function camera(index=(view+1)%3){
    if(!ride)return
    view=index;account.view=index;save();dirty=true;reflectionTime=instrumentTime=-1
}

function setLabel(id,value){
    const el=$(id),next=String(value)
    if(el.textContent!==next)el.textContent=next
}
function hideIf(id,hidden){
    const el=$(id)
    if(el.hidden!==!!hidden)el.hidden=!!hidden
}
function paintHud(){
    let R=ride,J=routeJob,left=J.l-R.d,pump=station-R.d
    hideIf('cab',view!==1)
    $('hud').classList.toggle('first',view===1)
    setLabel('camBtn',['Сзади','Кабина','Сбоку'][view])
    if(!$('camBtn').title)$('camBtn').title='Сменить камеру (C)'
    const fuel=Math.ceil(R.fuel)
    if(R.hudFuel!==fuel||R.hudDamage!==R.damage){
        R.hudFuel=fuel;R.hudDamage=R.damage
        $('hresult').innerHTML='<span>Бак <b>'+fuel+'%</b></span><span>Груз <b>'+(100-R.damage)+'%</b></span><span>'+(Math.round(R.mass/100)/10).toLocaleString('ru')+' т</span>'
    }
    setLabel('speed',Math.round(3.6*R.v))
    setLabel('health',100-R.damage+'%')
    setLabel('fuel',Math.ceil(R.fuel)+'%')
    if(R.lowFuel!==(R.fuel<24)){$('fuel').style.color=R.fuel<24?'#ff785f':'';R.lowFuel=R.fuel<24}
    setLabel('gear','A'+R.gear)
    setLabel('cargo',J.name+' · '+J.mass+' Т'+(J.fragile?' · ХРУПКИЙ':''))
    setLabel('city',J.city)
    if(R.hudDistance!==R.d){
        $('progress').style.width=min(100,100*R.d/J.l)+'%'
        R.hudDistance=R.d
    }
    setLabel('left',left>1000?km(Math.ceil(left/10)*10):max(0,Math.ceil(left))+' м')
    setLabel('eta',J.deadline?(R.elapsed>J.deadline?'Опоздание':'До срока '+timeText(J.deadline-R.elapsed)):timeText(R.elapsed))
    setLabel('cruise',R.cruise?(R.follow?'Дистанция ':'Круиз ')+Math.round(R.cruise*3.6):'Круиз')
    setLabel('audio',account.mute?'Без звука':'Звук вкл.')
    let leftClear=true,rightClear=true
    for(const a of traffic){
        if(a.dir<0||a.s>=R.d+7||a.s<=R.d-17)continue
        const delta=a.x-R.x
        if(abs(delta)>2.17&&abs(delta)<4.58){if(delta<0)leftClear=false;else rightClear=false}
    }
    hideIf('leftWarn',leftClear)
    hideIf('rightWarn',rightClear)
    const van=helpPoint-R.d,call=R.servicedAt!==helpPoint&&van<220&&van>=-18
    hideIf('roadAction',!canAssist())
    const nearGas=pump<210&&pump>-20&&!R.filled
    const hint=call?(canAssist()?'':van>100?'Помощь в пути через '+Math.round(van)+' м · +500 ₽':'Остановись на оранжевой площадке справа'):''
    hideIf('pumpDistance',!J.long)
    if(J.long){
        const nextPump=pumps.find(s=>s>R.d-20&&s!==R.filledAt)
        let message=nextPump?'АЗС через '+(nextPump-R.d>999?km(Math.ceil((nextPump-R.d)/100)*100):max(0,Math.ceil(nextPump-R.d))+' м'):'Дальше только склад'
        if(R.leg<J.l/5000&&R.damage===R.lastDamage&&R.damage<100)message+=' · +600 ₽ на '+(R.leg+1)*5+' км'
        setLabel('pumpDistance',message)
    }
    const msg=R.cool>0?R.msg:R.warn&&!R.follow?'Сбавь скорость · машина впереди':left< -48?'':left<0?'Тормози на зелёной площадке справа':left<115?'Склад →   Перестройся на площадку справа':left<235?'Склад через '+Math.round(left)+' м  ·  Сбавь скорость':nearGas?'АЗС →  Стоп на синей площадке  ·  220 ₽':call?hint:R.x<0?'Встречная полоса':R.x>7.23?'Обочина':R.elapsed<4?(innerWidth<800?'Нажми «Газ», чтобы поехать':'W / ↑   Газ　·　S / ↓   Тормоз'):''
    const stop=brakingDistance(R)
    const stoppingAtPump=!R.filled&&pump<110&&pump>0&&R.x>7.7
    const toTarget=stoppingAtPump?pump:call&&R.x>7.7?van:left+21
    const slowing=toTarget>0&&toTarget<stop+max(8,R.v*.5)&&R.v>3&&R.cool<=0
    if(left<= -48){
        if(!$('retry'))$('msg').innerHTML='<button id="retry" data-truck="backup()">Повторить заезд на склад · R</button>'
    }else{
        const text=slowing?'Тормози  ·  до остановки ≈ '+Math.ceil(stop)+' м':msg
        if($('msg').textContent!==text)$('msg').textContent=text
    }
}
// Split a low-FPS frame at the original input times. A tap can begin and end
// between two draws. Applying the last key state to a whole frame loses that tap.
const driveKeys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'])
const changes=[]
let lastDrive=0
function clearDriveInput(){
    keys={}
    changes.length=0
    lastDrive=performance.now()
}
function driveInput(code,down,time){
    if(!ride||paused||!driveKeys.has(code))return
    const at=time>0&&time<1e12?time:performance.now()
    const previous=changes.length?changes[changes.length-1].at:lastDrive
    changes.push({at:max(previous,at),code,down})
}
function advanceDrive(now){
    if(now<=lastDrive)return
    let at=max(lastDrive,now-250)
    lastDrive=now
    function advanceTo(end){
        while(at<end-1e-6&&ride&&!paused){
            const ms=min(1000/120,end-at)
            step(ms*.001)
            at+=ms
        }
    }
    while(changes.length&&changes[0].at<=now&&ride&&!paused){
        const change=changes.shift()
        advanceTo(change.at)
        if(ride&&!paused)keys[change.code]=change.down
    }
    advanceTo(now)
}
window.onkeydown=e=>{if(jobMode!=='truck')return;
    if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
        e.preventDefault();fullscreen();return
    }
    if(yard){
        if(!e.repeat)trialKey(e.code,true)
        if(driveKeys.has(e.code))e.preventDefault()
        return
    }
    if(service){
        if(!e.repeat&&e.code==='Escape')endRepair()
        else if(!e.repeat&&/^(Digit|Numpad)[1-6]$/.test(e.code))boltClick(+e.code.slice(-1))
        return
    }
    if(e.code==='Escape'&&!e.repeat){
        if(inFullscreen()){fullscreen();return}
        if(performance.now()-screenChangedAt<250)return
        if(ride)pause()
        else if(gallery)inspect(false)
        else closeBox()
        return
    }
    if(!ride||paused)return
    if(!e.repeat)driveInput(e.code,true,e.timeStamp)
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyE')startRepair()
    if(e.code==='KeyC')camera()
    if(e.code==='Digit1')camera(1)
    if(e.code==='Digit2')camera(0)
    if(e.code==='Digit3')camera(2)
    if(e.code==='KeyK')cruise()
    if(e.code==='KeyM')mute()
    if(e.code==='KeyR')backup()
}
window.onkeyup=e=>jobMode!=='truck'?null:yard?trialKey(e.code,false):driveInput(e.code,false,e.timeStamp)
window.onblur=()=>{if(ride&&!paused)pause();else if(yard&&!yard.frozen)pauseTrial()}
ui.querySelectorAll('[data-yard]').forEach(b=>{
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);trialKey(b.dataset.yard,true)}
    b.onlostpointercapture=()=>trialKey(b.dataset.yard,false)
    b.oncontextmenu=e=>e.preventDefault()
})
ui.querySelectorAll('[data-key]').forEach(b=>{
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);driveInput(b.dataset.key,true,e.timeStamp)}
    b.onlostpointercapture=e=>driveInput(b.dataset.key,false,e.timeStamp)
    b.oncontextmenu=e=>e.preventDefault()
})
const surf=$('gesture')
surf.onpointerdown=e=>{
    if(ride||yard)return
    if(autoSpin)toggleOrbit()
    drag=e;surf.setPointerCapture(e.pointerId)
}
surf.onpointermove=e=>{
    if(!drag||ride||yard)return
    spin-=(e.clientX-drag.clientX)*.009
    tilt=clip(tilt+(e.clientY-drag.clientY)*.005,.028,.76)
    drag=e;dirty=true
}
surf.onlostpointercapture=()=>drag=null
surf.onwheel=e=>{if(!ride&&!yard){zoom=clip(zoom+e.deltaY*.0007,.65,1.43);dirty=true}}
window.addEventListener('resize',()=>{dirty=true})
function frame(now){
    const dt=min(.25,(now-lastRender)/1000);lastRender=now
    if(yard){
        if(!yard.frozen||dirty){
            let t=min(.16,dt)
            while(t>0&&!yard.frozen){const p=min(t,.01);tickTrial(p);t-=p}
            drawTrial();dirty=false
        }
        ;return
    }
    if(ride){
        if(!paused){
            advanceDrive(now)
            soundUpdate()
        }
        if(ride&&(!paused||dirty)){showRide();paintHud();drawDrive();dirty=false}
    }
    if(!ride&&(dirty||autoSpin)){
        if(autoSpin)spin+=dt*.32
        garageCamera();renderer.render(scene,cam);dirty=false
    }
    if(!$('loading').hidden)$('loading').hidden=true
    
}
if(account.checkpoint&&jobs[account.checkpoint.route]?.long){
    route=account.checkpoint.route;chosen=account.checkpoint.truck
}



function exitTown(){
    if(ride||yard)return
    autoSpin=gallery=false
    closeBox();clearDriveInput();soundUpdate()
    backCity('truck')
}
const api={exitTown,startFresh,help,bookTab,challenges,shop,primaryAction,buy,inspect,fullscreen,toggleOrbit,camera,cruise,mute,pause,startRepair,pauseTrial,leaveTrial,handleLift,selectTruck,pickJob,upgrade,boltClick,tryPaint,switchGraphics,backup,beginTrial,closeBox,endRepair,abandonRide,parkRide,cancelRide}
ui.addEventListener('click',e=>{
    const cmd=e.target.closest('[data-truck]')?.dataset.truck
    if(!cmd)return
    const m=/^(\w+)\((.*)\)$/.exec(cmd)
    if(!m||!Object.hasOwn(api,m[1]))return
    const args=m[2]?m[2].split(',').map(a=>a==='true'?true:a==='false'?false:a==='yard.kind'?yard.kind:Number(a)):[]
    api[m[1]](...args)
})
ui.addEventListener('input',e=>{if(e.target.hasAttribute('data-steering'))setSteering(e.target.value)})
return {
    open(){
        renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
        resizeGame();lastRender=performance.now();menu();dirty=true
    },
    frame,
    park(s){
        const parked=vehicle('Vector',s)
        parked.position.set(-518,.143,-170.5);parked.rotation.y=-2.82
        s.environment=outdoor
        shade(parked,0,-1.34,4.87,10.4,.74)
        s.userData.walls.push([-518,-170.5,2.1,4.25])
    }
}

}

const held=new Set(),touchKeys=new Map(),look={yaw:0,pitch:0,radius:14}
let stickX=0,stickZ=0,stickId=-1,drag=null,prev=performance.now(),bobTimer=0,dirty=false
function pressed(k){
    if(held.has(k))return true
    if(touchKeys.size)for(const value of touchKeys.values())if(value===k)return true
    return false
}
function releaseStick(){
    stickId=-1;stickX=stickZ=0;$('stick').style.transform=''
}
function clearControls(){
    duty?.keys.clear();field?.keys.clear();raid?.keys.clear();held.clear();touchKeys.clear();drag=null;releaseStick()
    for(let b of document.querySelectorAll('.pressed'))b.classList.remove('pressed')
}
function resetLook(){Object.assign(look,{yaw:0,pitch:0,radius:14})}
function beginDay(){
    clearResponder()
    boulevard?.userData.impacts?.reset()
    mode='home';passed=false;viewId=0;run=null;minute=account.clock||0;beat=0;bobTimer=0
    clearControls();resetLook()
    if(!starterHome)starterHome=interior()
    apartment=homeScene(account.residence)
    passed=account.residence!==0
    door.z=passed?4.65:-4.65
    destination=null;unseat()
    if(boulevard?.userData.player)boulevard.userData.player.visible=false
    decorate();starterHome.userData.card.visible=!passed;renderer.shadowMap.needsUpdate=true
    Object.assign(walker,{x:0,z:passed?2.16:3.26,yaw:0,pitch:-.117,bob:0,run:0,side:0})
    closeMenu()
}
function joinTrain(resume=false){
    if(mode!=='depot'||!checkJob('rail'))return
    const saved=account.railPark
    if(saved&&!resume&&overlay!=='replaceTrain'){
        openMenu('replaceTrain','<h2>Начать новый рейс?</h2><p>Сохранённый рейс до станции «'+stock[saved.id].stop+'» будет заменён.</p>'+btn('restoreTrain','Продолжить сохранённый','yellow')+btn('drive','Начать заново')+btn('depot','Назад'))
        return
    }
    if(resume&&saved){choice=routeId=saved.id;trip=saved.len}
    mode='rail';run=createRun(choice,trip);viewId=0;beat=0
    if(resume&&saved){
        Object.assign(run,saved);run.goal=run.places[run.idx];run.fast=false;beat=run.p
    }
    if(saved){delete account.railPark;save()}
    prev=performance.now()
    resetLook();layout();cockpit(choice)
    renderer.shadowMap.needsUpdate=true;closeMenu()
    show('toast',false)
}
function parkTrain(){
    if(mode!=='rail'||overlay!=='pause'||!run||run.state==='done')return
    const {train,places,sections,goal,...record}=run
    account.railPark=record;save();backCity('rail');notify('Рейс сохранён · продолжить можно в депо')
}
function actionKey(){
    if(overlay)return
    if(driving){autoAction();return}
    if(mode==='rail'){
        if(run.state==='ready')depart()
        else if(run.state==='stop')service()
        else if(run.state==='missed')recoverTrain()
        return
    }
    footInfo()
    if(!action)return
    if(mode==='mart')return insideMart.action==='exit'?exitMart():tillScreen()
    if(mode==='home'){
        if(byDesk()){studioMenu();return}
        if(!passed){
            passed=true;apartment.userData.card.visible=false
            renderer.shadowMap.needsUpdate=true
            tone(571);notify('Пропуск в кармане')
        }else enterStreet()
    }else if(mode==='street')visit(nearby)
}
let mainAvatar
function thirdPerson(world,person){
    const hero=mainAvatar??=performer(1)
    if(!world.userData.player){
        const w=world.userData.player=group(world)
        shadow(w,0,0,1.15,.84,.05)
    }
    const w=world.userData.player
    if(hero.o.parent!==w)w.add(hero.o)
    hero.o.rotation.y=pi
    const stride=min(1,hypot(person.run,person.side)/2.4)
    perform(hero,person.bob/6.4+performance.now()*.00033,'idle',false,0,stride)
}
function walk(dt){
    const p=walker,s=mode==='mart'?insideMart.room:mode==='home'?apartment:boulevard
    p.yaw+=(+pressed('right')-pressed('left'))*dt*1.865
    let x=+pressed('east')-pressed('west')+stickX,z=+pressed('up')-pressed('down')-stickZ
    const speed=(mode==='mart'?2.78:pressed('sprint')&&account.driverHP>=25?6.35:mode==='home'?2.78:4.08)/max(hypot(x,z),1)
    p.run=mix(p.run,z*speed,1-exp(-dt*13));p.side=mix(p.side,x*speed,1-exp(-dt*13))
    const dx=(p.run*sin(p.yaw)+p.side*cos(p.yaw))*dt,dz=(-p.run*cos(p.yaw)+p.side*sin(p.yaw))*dt
    function free(x,z){
        let [w,d]=s.userData.half
        if(mode==='home'&&!account.residence&&((installed(5)&&abs(x+1.721)<1.001&&z< -3.933)||(installed(7)&&x< -4.051&&abs(z+2.447)<1.02)))return false
        if(mode==='street')return !blockedCity(x,z,.244)&&!s.userData.impacts.onFoot(x,z,.23)
        return abs(x)<w-.389&&abs(z)<d-.416&&!(s.userData.walls||[]).some(([a,b,c,h])=>abs(a-x)<c+.229&&abs(b-z)<h+.229)
    }
    if(free(p.x+dx,p.z))p.x+=dx
    if(free(p.x,p.z+dz))p.z+=dz
    const l=hypot(dx,dz)
    p.bob+=l*2.39
    if(l>.001&&p.bob>bobTimer){tone(115,.099,.063,'triangle',0,.379);bobTimer=p.bob+pi}
}
function moveEye(){
    if(mode==='street')streetCast(boulevard)
    if(driving){driveCamera();return}
    const p=walker,s=mode==='mart'?insideMart.room:mode==='home'?apartment:boulevard
    if(mode==='mart')martStaff(s)
    if(mode==='home'&&!account.residence)fish()
    if(s.userData.firelight)s.userData.firelight.intensity=2.3+.38*sin(elapsed*6.37)+.19*sin(elapsed*13.4)
    if(viewId)thirdPerson(s,p)
    const w=s.userData.player;if(w)w.visible=viewId!==0
    if(viewId===0){
        eye.position.set(p.x,1.633+.019*cos(p.bob*2),p.z)
        eye.rotation.set(p.pitch,-p.yaw,.003*sin(p.bob),'YXZ')
    }else{
        w.position.set(p.x,.032+.025*sin(p.bob*2),p.z);w.rotation.y=-p.yaw
        let reach=2.83
        if(mode==='street')for(let d=.4;d<reach;d+=.22)if(s.userData.impacts.wall(p.x-d*sin(p.yaw),p.z+d*cos(p.yaw),.08)){reach=d-.22;break}
        if(mode==='mart')for(let d=.35;d<reach;d+=.14){
            const x=p.x-d*sin(p.yaw),z=p.z+d*cos(p.yaw)
            if(s.userData.walls.some(([u,v,w,h])=>abs(u-x)<w+.1&&abs(v-z)<h+.1)){reach=d-.16;break}
        }
        const [width,depth]=s.userData.half
        eye.position.set(clip(p.x-reach*sin(p.yaw),.4-width,width-.4),2.286,clip(p.z+reach*cos(p.yaw),.4-depth,depth-.39))
        eye.lookAt(p.x+sin(p.yaw)*1.466,1.222+p.pitch*2.4,p.z-cos(p.yaw)*1.466)
    }
    useWorld(s)
}
function moveCamera(){
    if(mode==='depot'){
        const m=stock[choice],t=elapsed*.29,a=sin(t)*1.83
        eye.position.set(-7.396+a,3.407+.591*cos(t),-m.length-7.86)
        eye.lookAt(0,2.127,-m.length+4.519)
        eye.rotateY(.302*min(1.7,eye.aspect/1.49))
        moveTrain(formation,0)
        useWorld(track);return
    }
    const r=run,p=r.p,a=heading(p),m=stock[r.id]
    let t=r.time,sw=r.v*.00013*sin(p*.116)
    if(!viewId){
        const off=r.id===2?0:.477
        eye.position.copy(at(p+m.length-.932,off,3.359+sw))
        eye.rotation.set(-.073+look.pitch,a+look.yaw,sw*.121,'YXZ')
    }else{
        const phi=a+look.yaw+(viewId===1?-.412:-2.57),R=look.radius*(viewId===1?1.295:1.55)
        let q=at(p,0,2.125)
        eye.position.copy(q).add(v3(R*sin(phi),max(-.71,R*(viewId===1?.47:.163)+look.pitch*R),R*cos(phi)))
        eye.lookAt(at(p+(viewId===1?9.25:2.843),0,1.902))
    }
    stream(p);moveTrain(formation,p,r.v,!viewId);encounters()
    useWorld(track)
    if(!viewId)displayCab()
}
function camToggle(){
    if(overlay)return
    if(driving){driveView=(driveView+1)%3;orbit=0;notify(['Вид сзади','С капота','С высоты'][driveView]);return}
    viewId=(viewId+1)%(mode==='rail'?3:2)
    resetLook();uiMode()
    notify(['Из кабины','Вид со стороны','Встречный вид'][viewId].replace('Из кабины',mode==='rail'?'Из кабины':'От первого лица'))
}
function feature(k){
    if(overlay||!run)return
    if(k==='assistBtn'){
        run.assist=!run.assist;account.help=run.assist;save()
        notify(run.assist?'Помощник включён':'Ручное торможение',!run.assist)
    }else if(k==='fast'){run.fast=!run.fast}
    else if(k==='horn')useHorn()
    else if(k==='wipe')run.wipers=!run.wipers
}
async function full(){
    try{
        if(document.fullscreenElement||document.webkitFullscreenElement){
            if(document.exitFullscreen)await document.exitFullscreen()
            else document.webkitExitFullscreen()
        }else{
            const root=document.documentElement
            if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
            else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen()
            else throw Error()
            try{await screen.orientation.lock('landscape')}catch{}
        }
    }catch{notify('На этом устройстве поверни экран и открой игру через меню браузера')}
}
function soundToggle(){account.mute=!account.mute;save();wake();uiMode();acoustics()}
function lookMove(dx,dy){
    if(driving){orbit+=dx*.005;orbit=Math.atan2(sin(orbit),cos(orbit));return}
    if(mode==='rail'){
        const sign=viewId?1:-1
        look.yaw+=dx*.0046*sign
        if(!viewId)look.yaw=clip(look.yaw,-1.03,1.03)
        look.pitch=clip(look.pitch+dy*.004*sign,viewId?-.28:-.47,viewId?.78:.272)
    }else{
        walker.yaw+=dx*.005;walker.pitch=clip(walker.pitch-dy*.0045,-1.154,.95)
    }
}
function controls(){
    for(const n of ['sound','cam','sun','full','pause','horn','wipe','shop'])$(n).innerHTML=icon(n)
    document.querySelector('.brand').innerHTML=icon('train')
    const keys={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'west',KeyD:'east',ArrowLeft:'left',ArrowRight:'right',Space:'emergency',KeyX:'idle',ShiftLeft:'sprint'}
    addEventListener('keydown',e=>{
        if(jobMode||e.ctrlKey||e.altKey||e.metaKey)return
        const k=e.code
        if(k==='Tab')return
        if(k==='Space'||k.startsWith('Arrow'))e.preventDefault()
        if(e.repeat)return
        wake()
        if(duty){shiftKey(e);return}
        const interact=['Enter','Space','KeyE'].includes(k)
        if(interact&&(conversation||film||raid||field||deskGame))e.preventDefault()
        if(conversation){
            if(/^Digit[12]$/.test(k))advanceExchange(+k.at(-1)-1)
            else if(interact)advanceExchange()
        }else if(film&&interact)advanceFilm()
        else if(raid){
            raid.keys.add(k)
            if(k==='Space')blast()
            if(k==='KeyE'||k==='Enter')bankUse()
        }else if(field){
            field.keys.add(k)
            if(interact)setAction('useSet')
            else if(/^Digit[1-3]$/.test(k))setAction('cam'+(+k.at(-1)-1))
            else if(field.n===14){
                if(k==='KeyA'||k==='ArrowLeft')setAction('dirL')
                if(k==='KeyD'||k==='ArrowRight')setAction('dirR')
            }
        }else if(deskGame){
            const code={ArrowLeft:'regXM',ArrowRight:'regXP',ArrowDown:'regYP',ArrowUp:'regYM',KeyA:'regXM',KeyD:'regXP',KeyS:'regYP',KeyW:'regYM'}[k]
            if(deskGame.n===2&&code)deskAction(code)
            if(interact&&deskGame.solved)deskAction('deskWin')
        }
        if(interact&&e.defaultPrevented&&k!=='Space')return
        if(k==='KeyI'){inventoryToggle();return}
        if(k==='KeyJ'&&!overlay&&['home','street'].includes(mode)){pageMenu();return}
        if(k==='KeyL'&&overlay==='phone'){closeMenu();return}
        if(k==='KeyL'&&['home','street'].includes(mode)&&!overlay){leisureMenu();return}
        if(k==='KeyG'&&['home','street'].includes(mode)&&(!overlay||overlay==='map')){mapToggle();return}
        if(k==='KeyF')full()
        if(k==='KeyM'){soundToggle();return}
        if(k==='KeyP'||k==='Escape'){e.preventDefault();pause();return}
        if(overlay){
            if(overlay==='select'&&k==='Enter'){e.preventDefault();joinTrain()}
            if(overlay==='select'&&/^Digit[1-3]$/.test(k))chooseTrain(+k.slice(-1)-1)
            return
        }
        if(k==='KeyQ'&&driving&&auto.id<BUS_ID){
            driveView=0;orbit=abs(orbit)>1.4?0:-pi/2;auto.cameraHold=.38;auto.orbitTravel=0
            return
        }
        if(k==='KeyR'&&driving){repairShortcut();return}
        if(k==='KeyK'&&!driving&&mode!=='mart'){storeMenu();return}
        if(keys[k]==='up'&&mode==='rail'&&run.state==='ready')depart()
        if(keys[k])held.add(keys[k])
        if(k==='KeyE'||k==='Enter'){e.stopImmediatePropagation();actionKey();e.preventDefault()}
        if(k==='KeyC')camToggle()
        const f={KeyH:'horn',KeyB:'assistBtn',KeyT:'fast',KeyV:'wipe'}
        if(f[k])feature(f[k])
    })
    addEventListener('keyup',e=>{duty?.keys.delete(e.code);held.delete(keys[e.code]);raid?.keys.delete(e.code);field?.keys.delete(e.code)})
    $('modal').onclick=e=>{
        const cmd=e.target.closest('button')?.dataset.cmd
        if(cmd)commands(cmd)
    }
    $('inventoryBtn').onclick=inventoryToggle
    $('condition').onclick=repairShortcut
    $('shop').onclick=()=>storeMenu();$('pause').onclick=pause;$('cam').onclick=camToggle;$('action').onclick=actionKey
    $('full').onclick=$('rotate').onclick=full;$('sound').onclick=soundToggle
    for(let k of ['assistBtn','horn','wipe','fast'])$(k).onclick=()=>feature(k)
    for(let b of document.querySelectorAll('[data-key]')){
        b.onpointerdown=e=>{
            if(b.dataset.key==='up'&&run?.state==='ready'&&!overlay)depart()
            b.setPointerCapture(e.pointerId);touchKeys.set(e.pointerId,b.dataset.key);b.classList.add('pressed')
        }
        b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{touchKeys.delete(e.pointerId);b.classList.remove('pressed')}
    }
    document.addEventListener('fullscreenchange',()=>{$('full').innerHTML=icon(document.fullscreenElement?'exit':'full');resize()})
    const canvas=$('game')
    addEventListener('pointerdown',()=>{if(!jobMode)wake()},{capture:true})
    function joystick(e){
        const b=$('pad').getBoundingClientRect(),dx=e.clientX-b.left-b.width*.5,dz=e.clientY-b.top-b.height*.5
        let factor=max(40,hypot(dx,dz))
        stickX=dx/factor;stickZ=dz/factor;$('stick').style.transform='translate('+stickX*39+'px,'+stickZ*39+'px)'
    }
    $('pad').onpointerdown=e=>{stickId=e.pointerId;$('pad').setPointerCapture(e.pointerId);joystick(e)}
    $('pad').onpointermove=e=>{if(e.pointerId===stickId)joystick(e)}
    $('pad').onlostpointercapture=releaseStick
    canvas.onpointerdown=e=>{if(!overlay){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}}
    canvas.onpointermove=e=>{
        if(overlay||e.pointerId!==drag?.id)return
        lookMove(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY
    }
    canvas.onlostpointercapture=()=>drag=null
    canvas.onwheel=e=>{look.radius=clip(look.radius+sign(e.deltaY)*1.6,11.771,39.483)}
    canvas.oncontextmenu=e=>e.preventDefault()
    addEventListener('blur',clearControls)
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden){clearControls();if(overlay==='duty')pauseShift();if(overlay==='live')pauseLive();if((mode==='rail'||driving)&&!overlay)pause();acoustics()}
        prev=performance.now()
    })
}
function draw(){
    if(mode==='home'||mode==='street'||mode==='mart')moveEye()
    else moveCamera()
    refresh()
}
function tick(t){
    if(jobMode){
        prev=t
        ;(jobMode==='truck'?truck:courier).frame(t)
        requestAnimationFrame(tick)
        return
    }
    const dt=clip((t-prev)*.001,0,.166)
    prev=t;elapsed+=dt
    if(!overlay){
        const riding=mode==='rail'
        let left=riding&&run.fast?dt*4:dt
        minute+=left*(riding?.11:.13)
        while(left>1e-8&&!overlay){
            const f=min(driving?min(.025,.88/max(1,abs(auto.speed))):.025,left)
            if(riding)updateRun(f);else if(driving)autoStep(f);else walk(f)
            left-=f
        }
        if(riding&&(pressed('left')||pressed('right')))lookMove((pressed('left')?-1:1)*dt*230,0)
    }
    if(overlay==='live'&&!document.hidden)tickStream(dt)
    if(!overlay&&mode==='street')courier.street(dt,walker)
    if(!overlay&&mode==='street'){
        if(task?.plot)streetStoryTick(dt)
        if(requestCar)responderStep(dt)
        show('callPin',!!requestCar)
        if(requestCar){
            const d=dist(requestCar,walker)
            text('callPin',requestCar.name+' · '+(requestCar.arrived?(d<7?'Поговорить · E':'На месте · '+round(d)+' м'):'Едут · '+round(d)+' м'))
        }
    }
    if(duty){if(overlay==='duty')shiftFrame(dt)}
    else if(conversation)animateExchange(dt)
    else if(field)fieldFrame(dt)
    else if(film)movieFrame(dt)
    else if(overlay==='arcade')vaultFrame(dt)
    else if(overlay==='passenger')passengerFrame(dt)
    else if(overlay==='incident')incidentFrame(dt)
    else if(overlay==='trade'){liveBalance();if(dirty)renderMarket()}
    else if(['dealer','estate'].includes(overlay))present()
    else if(overlay==='shop'&&viewShop)showroom()
    else if(!overlay||overlay==='select'||dirty){draw();dirty=false}
    if(t>until)show('toast',false)
    acoustics()
    requestAnimationFrame(tick)
}
addEventListener('resize',()=>{dirty=true})
for(let name of ['asphalt','pavers','skydome','spray'])districtMap(name)
controls();setupCity();beginDay();draw();show('load',false);requestAnimationFrame(tick)
