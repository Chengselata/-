import * as T from './vendor/three.module.min.js';
import {makeModel,makeTurntable} from './models.js?v=artifact-studio';
import {addRoomFinishes} from './finishes.js';
import {fitRoomArchitecture,addPortalTrim} from './architecture.js';
const byId=id=>document.getElementById(id);
const movement={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
const layouts=[
  {x:0,z:0,w:11.8,d:10.8,wall:0xdde5d8,floor:0xc9b18c,ambient:2.30},
  {x:17.2,z:0,w:15.6,d:12.6,wall:0xdcebec,floor:0xb6ac98,ambient:2.16},
  {x:17.2,z:17.2,w:12.2,d:13.4,wall:0xc6a38a,floor:0x967966,ambient:1.13},
  {x:0,z:17.2,w:15,d:13.8,wall:0xc7a477,floor:0xa18566,ambient:1.56},
  {x:-17.2,z:17.2,w:11.4,d:10.5,wall:0x302a37,floor:0x423b47,ambient:.23},
  {x:-17.2,z:0,w:15.6,d:16.3,wall:0xd9e4e5,floor:0xc9b899,ambient:2.6}
];
const doors=layouts.map((_,i)=>[(i+5)%6,(i+1)%6]);
const gap=1.75;
const walkMargin=.27;
export function createGallery() {
  const {rooms,preface,closing,poems}=window.catalog;
  const viewport=byId('gallery-viewport');
  const focus=byId('gallery-focus');
  const viewer=byId('viewer');
  const reader=byId('wall-reader');
  const textBlocks=lines=>lines.map(text=>({text}));
  const inspect=byId('gallery-inspect');
  const select=byId('gallery-rooms');
  const workSelect=byId('gallery-work-location');
  const workPoints=new Map();
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden','true');
  viewport.prepend(renderer.domElement);
  const scene=new T.Scene();
  scene.background=new T.Color(0x201e27);
  scene.fog=new T.Fog(0x29262d,23,58);
  const ambient=new T.HemisphereLight(0xfff4df,0x7c8caf,1);
  scene.add(ambient);
  const camera=new T.PerspectiveCamera(64,1,.055,68);
  camera.rotation.order='YXZ';
  const ray=new T.Raycaster(),screen=new T.Vector2(),loader=new T.TextureLoader();
  const keys=new Map(),targets=[],occluders=[],passages=[],obstacles=[];
  const lightGroups=[];
  const floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
  const marker=new T.Mesh(new T.RingGeometry(.16,.205,32),new T.MeshBasicMaterial({color:0xffe3a1,side:T.DoubleSide}));
  marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);
  let route=[];
  const touchPoints=new Map();
  let pinchDistance=0;
  let roomIndex=0,yaw=0,pitch=0,centered,drag,frame,last,running=false;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const noise=ctx.createImageData(256,256);
  let seed=416;
  for(let i=0;i<noise.data.length;i+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const tone=229+(seed>>>27)*.8;
    noise.data.set([tone,tone,tone,255],i);
  }
  ctx.putImageData(noise,0,0);
  ctx.strokeStyle='#8b857d20';
  for(let i=0;i<140;i++){
    const x=(i*93)%256,y=(i*61)%256;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+6+(i%4),y+1);ctx.stroke();
  }
  const paper=new T.CanvasTexture(canvas);
  paper.colorSpace=T.SRGBColorSpace;
  paper.wrapS=paper.wrapT=T.RepeatWrapping;
  paper.repeat.set(4,2);
  function box(w,h,d,color,x,y,z,options={}) {
    const material=new T.MeshStandardMaterial({color,roughness:options.paper?.94:.70,map:options.paper?paper:null});
    const object=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    object.position.set(x,y,z);object.rotation.y=options.angle||0;
    scene.add(object);
    return object;
  }
  function hallLabel(room) {
    return room === rooms[0] || room === rooms.at(-1) ? room.label : '第'+(room.n-1)+'展厅';
  }
  function passageSign(destination) {
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#202823';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='600 116px "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('→'+hallLabel(destination),512,128,940);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(2.55,.6375),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  }
  function addExitCurtain(x,z) {
    const material=new T.MeshStandardMaterial({color:0x687c72,roughness:.99,side:T.DoubleSide});
    for(const side of [-1,1]){
      const folds=new T.PlaneGeometry(.72,3.04,44,30);
      const points=folds.attributes.position;
      for(let i=0;i<points.count;i++){
        const across=(points.getX(i)+.36)/.72;
        const down=(1.52-points.getY(i))/3.04;
        const width=.61+.16*Math.cos(down*Math.PI*2);
        points.setXYZ(i,side*(gap-across*width),3.10-down*3.04,
          .076*Math.sin(across*Math.PI*11+down*.51)+side*.035*across*down);
      }
      folds.computeVertexNormals();
      const cloth=new T.Mesh(folds,material);
      cloth.position.set(x,0,z);
      cloth.rotation.y=Math.PI/2;
      scene.add(cloth);
      occluders.push(cloth);
      obstacles.push({x,z:z-side*(gap-.35),angle:Math.PI/2,w:.45,d:.12});
    }
  }
  function wallText(room, placement, title, blocks, work) {
    const {x,z,angle=0,width=3.1,y=1.78,height=2.1}=placement;
    const surface=document.createElement('canvas');
    surface.width=1536;surface.height=Math.round(1536*height/width);
    const ink=surface.getContext('2d');
    ink.fillStyle=room.ambient<.9?'#f7e9d7':'#202c2b';
    const serif='Songti SC, Noto Serif CJK SC, SimSun, Georgia, serif';
    ink.font='600 '+(work?64:82)+'px '+serif;
    ink.fillText(title,70,112,surface.width-140);
    function wrap(text, span) {
      const rows=[];let row='';
      for (const word of text.match(/(?:[\p{Script=Latin}\p{Script=Arabic}\p{Number}\p{Punctuation}]+)[ \t]*|[^\n]/gu)||[]) {
        if(row&&ink.measureText(row+word).width>span){rows.push(row.trimEnd());row='';}
        row+=word;
      }
      if(row)rows.push(row.trimEnd());
      return rows;
    }
    const poetry=blocks.every(block=>block.lang);
    let size=work?43:poetry?58:69;
    const column=surface.width-140;
    let rows;
    do {
      ink.font=size+'px '+serif;
      rows=blocks.map(block=>block.text.split('\n').flatMap(line=>wrap(line,column)));
      const count=rows.reduce((sum,lines)=>sum+lines.length+(poetry?1.8:.42),0);
      if(185+count*size*1.36<surface.height-53||size<=16)break;
      size-=2;
    } while(true);
    let top=191;
    for(const [i,block] of blocks.entries()){
      const rtl=block.lang==='fa';
      ink.direction=rtl?'rtl':'ltr';
      ink.textAlign=rtl?'right':'left';
      const left=70;
      if(poetry){
        ink.font='500 '+Math.round(size*.72)+'px sans-serif';
        ink.fillText({en:'英语',fr:'法语',fa:'波斯语'}[block.lang],rtl?left+column:left,top,column);
        top+=size*1.05;
      }
      ink.font=(block.lang==='fr'?'italic ':'')+size+'px '+(block.lang==='fa'?'Noto Naskh Arabic, serif':block.lang?'Georgia, serif':serif);
      let lineY=top;
      for(const row of rows[i]){
        ink.fillText(row,rtl?left+column:left,lineY,column);
        lineY+=size*1.36;
      }
      top=lineY+size*(poetry?1.1:.56);
    }
    const texture=new T.CanvasTexture(surface);
    texture.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
    sign.position.set(room.x+x,y,room.z+z);
    sign.rotation.y=angle;
    if(work)sign.userData.work=work;
    else sign.userData.wall={title,blocks};
    targets.push(sign);scene.add(sign);
    return sign;
  }
  function workLabel(room,work,width,height) {
    const metadata=[work.maker,work.originDate||work.date,work.medium,work.size,'馆藏编号 '+work.accession].filter(Boolean).join('  ·  ');
    return wallText(room,{x:0,z:0,width,height},work.labelTitle||work.title,textBlocks([metadata,...work.description.split('\n')]),work);
  }
  function locateWork(room,work,x,y,z,angle,reach) {
    workPoints.set(work.n,{roomIndex:layouts.indexOf(room),x,y,z,angle,reach,title:work.title});
    const distance=Math.max(1.17,reach+.63);
    const dx=x+Math.sin(angle)*distance;
    const dz=z+Math.cos(angle)*distance;
    const pin=makePin(
      T.MathUtils.clamp(dx,room.x-room.w/2+.27,room.x+room.w/2-.27),
      T.MathUtils.clamp(dz,room.z-room.d/2+.27,room.z+room.d/2-.27)
    );
    pin.userData.location={work:work.n,title:work.title};
  }
  const pinCanvas=document.createElement('canvas');
  pinCanvas.width=pinCanvas.height=96;
  const pinInk=pinCanvas.getContext('2d');
  const halo=pinInk.createRadialGradient(48,48,3,48,48,45);
  halo.addColorStop(0,'rgba(255,255,255,.76)');
  halo.addColorStop(.36,'rgba(255,255,255,.33)');
  halo.addColorStop(1,'rgba(255,255,255,0)');
  pinInk.fillStyle=halo;
  pinInk.fillRect(0,0,96,96);
  pinInk.fillStyle='#fffdfa';
  pinInk.beginPath();pinInk.arc(48,48,11,0,Math.PI*2);pinInk.fill();
  const pinTexture=new T.CanvasTexture(pinCanvas);
  pinTexture.colorSpace=T.SRGBColorSpace;
  const pinMaterial=new T.MeshBasicMaterial({map:pinTexture,transparent:true,depthWrite:false});
  const pinGeometry=new T.PlaneGeometry(.36,.36);
  function makePin(x,z) {
    const pin=new T.Mesh(pinGeometry,pinMaterial);
    pin.rotation.x=-Math.PI/2;
    pin.position.set(x,.027,z);
    targets.push(pin);scene.add(pin);
    return pin;
  }
  function hanging(room,work,x,z,angle) {
    const group=new T.Group();
    group.position.set(room.x+x,1.88,room.z+z);group.rotation.y=angle;scene.add(group);
    const rail=box(2.29,.045,.065,0x7b7258,0,0,0);
    rail.position.y=.89;group.add(rail);
    for(const side of [-1,1]){
      const thread=box(.018,1.72,.019,0x766c56,0,0,0);
      thread.position.set(side*.8,1.74,0);group.add(thread);
    }
    const fabric=new T.Mesh(new T.PlaneGeometry(2.16,1.67),new T.MeshStandardMaterial({color:0xb4a18a,side:T.DoubleSide,roughness:1}));
    fabric.userData.work=work;targets.push(fabric);group.add(fabric);
    loader.load(work.image||work.thumb,texture=>{
      texture.colorSpace=T.SRGBColorSpace;
      const ratio=texture.image.width/texture.image.height;
      const width=Math.min(2.16,1.67*ratio);
      fabric.geometry.dispose();fabric.geometry=new T.PlaneGeometry(width,width/ratio);
      fabric.material.map=texture;fabric.material.color.set(0xffffff);fabric.material.needsUpdate=true;
    });
    const label=workLabel(room,work,1.2,.62);
    label.position.set(.47,-1.17,.021);group.add(label);
    obstacles.push({x:room.x+x,z:room.z+z,angle,w:1.25,d:.30});
    spotlight(room,room.x+x,1.88,room.z+z,angle);
    locateWork(room,work,room.x+x,1.88,room.z+z,angle,.27);
  }
  function panel(room, placement, work) {
    const {x,z,angle=0,w=2.4,y=1.78}=placement;
    const mount=new T.Group();
    mount.position.set(room.x+x,y,room.z+z);mount.rotation.y=angle;scene.add(mount);
    const backing=new T.Mesh(new T.BoxGeometry(w,1.72,.058),new T.MeshStandardMaterial({color:0x696052,roughness:.85}));
    backing.userData.work=work;targets.push(backing);mount.add(backing);
    const mat=new T.Mesh(new T.PlaneGeometry(w-.06,1.66),new T.MeshStandardMaterial({color:0xe4d8bf,roughness:1}));
    mat.position.z=.034;mount.add(mat);
    loader.load(work.image||work.thumb,map=>{
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      const ratio=map.image.width/map.image.height;
      const width=Math.min(w-.16,1.58*ratio);
      const image=new T.Mesh(new T.PlaneGeometry(width,width/ratio),new T.MeshStandardMaterial({map,roughness:.91,emissive:0x17140f,emissiveIntensity:.55}));
      image.position.z=.041;mount.add(image);
    });
    const label=workLabel(room,work,1.40,.70);
    label.position.set(w/2-.70,-1.22,.042);
    mount.add(label);
    spotlight(room,mount.position.x,y,mount.position.z,angle);
    locateWork(room,work,mount.position.x,y,mount.position.z,angle,.14);
  }
  function spotlight(room,x,y,z,angle) {
    const lamp=new T.SpotLight(room===layouts[3]?0xffd5a5:0xffebcb, room.ambient<.5?29:room===layouts[3]?28:19,10,.50,.68,1.6);
    lamp.position.set(x+Math.sin(angle)*1.55,4.1,z+Math.cos(angle)*1.55);
    lamp.target.position.set(x,y,z);
    room.lights.add(lamp,lamp.target);
    const housing=new T.Mesh(new T.CylinderGeometry(.085,.115,.22,12),new T.MeshStandardMaterial({color:0x4b4942,roughness:.7}));
    housing.position.copy(lamp.position);
    housing.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),lamp.target.position.clone().sub(lamp.position).normalize());
    scene.add(housing);
  }
  function pedestal(room,work,x,z,angle) {
    const px=room.x+x,pz=room.z+z;
    const stand=box(1.28,.85,1.08,room.ambient<.5?0x4f4657:0xafa084,px,.425,pz,{angle,paper:true});
    stand.userData.work=work;targets.push(stand);
    obstacles.push({x:px,z:pz,r:.82});
    const model=makeModel(work.n);
    model.position.set(px,.908,pz);model.rotation.y=angle+.25;
    const size=new T.Box3().setFromObject(model).getSize(new T.Vector3());
    model.scale.setScalar(Math.min(1.0/Math.hypot(size.x,size.z),1.35/size.y));
    model.traverse(object=>{if(object.isMesh){object.userData.work=work;object.userData.orbit=true;targets.push(object);}});
    scene.add(model);
    const mount=makeTurntable(.52,.058);
    mount.position.set(px,.908,pz);
    mount.traverse(object=>{if(object.isMesh){object.userData.work=work;object.userData.orbit=true;targets.push(object);}});
    scene.add(mount);
    const label=workLabel(room,work,1.02,.66);
    label.position.set(px,.44,pz);label.rotation.y=angle;
    label.translateX(.12);label.translateZ(.552);
    spotlight(room,px,1.25,pz,angle);
    locateWork(room,work,px,1.26,pz,angle,.77);
  }
  function direction(a,b) {
    if(a.x!==b.x)return b.x>a.x?'east':'west';
    return b.z>a.z?'south':'north';
  }
  function wall(room, side, links, wallFinishes) {
    const horizontal=side==='north'||side==='south';
    const sign=side==='north'||side==='west'?-1:1;
    const fixed=horizontal?room.z+sign*room.d/2:room.x+sign*room.w/2;
    const span=horizontal?room.w:room.d;
    function segment(len,shift,height=4.45,base=0,color=room.wall) {
      const wall=horizontal?box(len,height,.17,color,room.x+shift,base+height/2,fixed,{paper:true}):box(.17,height,len,color,fixed,base+height/2,room.z+shift,{paper:true});
      occluders.push(wall);
      if(base===0)wallFinishes.push({side,length:len,x:wall.position.x,z:wall.position.z});
    }
    const there=links.find(i=>direction(room,layouts[i])===side);
    const exterior=room===layouts[0]&&side==='north';
    if(there===undefined&&!exterior){segment(span,0);return;}
    const width=span/2-gap;
    for(const off of [-1,1])segment(width,off*(gap+width/2));
    segment(gap*2,0,1.30,3.15);
    addPortalTrim(scene,side,horizontal?room.x:fixed,horizontal?fixed:room.z,gap,layouts.indexOf(room));
    if(room===layouts[0]&&there===layouts.length-1)addExitCurtain(fixed-.18,room.z);
    if(!exterior){
      const pin=makePin(horizontal?room.x:fixed-sign*.66,horizontal?fixed-sign*.66:room.z);
      pin.userData.location={hall:there,title:rooms[there].title};
    }
  }
  for(const [i,room] of layouts.entries()){
    room.lights=new T.Group();scene.add(room.lights);lightGroups.push(room.lights);
    const floor=box(room.w,.15,room.d,room.floor,room.x,-.08,room.z,{paper:true});
    if(i===5){
      box(room.w,.12,room.d,0xe4e8e3,room.x,5.2,room.z);
      const lightWell=new T.Mesh(new T.PlaneGeometry(10,4),new T.MeshBasicMaterial({color:0xe3eff4}));
      lightWell.rotation.x=Math.PI/2;lightWell.position.set(room.x,4.9,room.z);
      scene.add(lightWell);
      const daylight=new T.DirectionalLight(0xc8e9ff,1.65);
      daylight.position.set(room.x+3,5.6,room.z-2);daylight.target.position.set(room.x,0,room.z);
      room.lights.add(daylight,daylight.target);
    }else box(room.w,.12,room.d,(i===4?0x625462:0xc7c5b8),room.x,4.48,room.z,{paper:true});
    const wallFinishes=[];
    for(const side of ['north','south','east','west'])wall(room,side,doors[i],wallFinishes);
    addRoomFinishes(scene,room,wallFinishes,i);
    fitRoomArchitecture(scene,room,wallFinishes,i,floor);
    const works=new Map(rooms[i].works.map(work=>[work.n,work]));
    const n=-room.d/2+.13,s=room.d/2-.13,w=-room.w/2+.13,e=room.w/2-.13;
    const north=(x,width)=>({x,z:n,w:width});
    const south=(x,width)=>({x,z:s,angle:Math.PI,w:width});
    const west=(z,width)=>({x:w,z,angle:Math.PI/2,w:width});
    const east=(z,width)=>({x:e,z,angle:-Math.PI/2,w:width});
    const placements=[
      [[1,east(-3.48,2.52)],[2,east(3.48,2.52)]],
      [[3,north(-4.7)],[4,north(-1.35)],[5,north(2.1,2.65)],[6,east(-3.95)],[7,south(-4.8)],[10,east(-.55)],[9,east(3.1)],[8,south(5.05)]],
      [[20,south(.2,2.8)],[14,east(-3.2)],[16,east(2.5)],[17,west(3.85)],[18,west(-3.8)]],
      [],
      [[36,west(-2.65,1.75)],[35,west(.15,1.85)],[37,south(-1.45,1.9)]],
      [[38,north(2.6,2.85)],[39,south(3.65,2.85)],[40,west(-2.15,3.25)]]
    ][i];
    placements.forEach(([number,position])=>panel(room,position,works.get(number)));
    const intro=[
      {...north(3.62),width:3.5,height:2.52,y:2},
      {...west(-3.45),width:3.14,height:2.42,y:2},
      {...north(3.53),width:3.15,height:2.36,y:2},
      {...east(-4.4),width:3.43,height:2.5,y:2},
      {...east(-3.25),width:2.72,height:2.45,y:2},
      {...south(-4.18),width:3.88,height:2.36,y:2}
    ][i];
    wallText(room,intro,hallLabel(rooms[i])+'  '+rooms[i].title,textBlocks(rooms[i].intro));
    if(i===0){
      wallText(room,{...south(1.48),width:5.2,height:2.96,y:2.08},'展览导言',textBlocks(preface));
      loader.load('./art/exhibition-poster.webp',texture=>{
        texture.colorSpace=T.SRGBColorSpace;
        texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
        const height=2.85;
        const width=height*texture.image.width/texture.image.height;
        const poster=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture}));
        const position=south(-3.30);
        poster.position.set(room.x+position.x,2.06,room.z+position.z);
        poster.rotation.y=position.angle;
        scene.add(poster);
      });
    }
    if(i===1)wallText(room,{...north(5.48),width:3.8,height:2.48,y:1.96},poems[5].title,poems[5].items);
    if(i===5){
      wallText(room,{...west(2.38),width:4.3,height:2.48,y:1.96},poems[40].title,poems[40].items);
      wallText(room,{...north(-3.2),width:4.2,height:2.35,y:2},'展览结语',textBlocks(closing));
    }
    const islands=[
      [],[],
      [[12,1.41,-2.75,1.55-Math.PI/2],[11,-1.41,-2.75,1.55-Math.PI/2],[13,4.05,1.1,.4-Math.PI/2],[15,3.85,3.45,-.4-Math.PI/2],[19,-3.75,3.65,-.55-Math.PI/2]],
      [[21,-4.25,-.45,.45],[22,-4.3,2.15,.5],[28,-3.95,4.7,.7],[23,4.35,-2.55,-.65],[27,4.45,-4.45,-.6],[30,4.35,2.65,-.55]],
      [[31,-2.85,-2.23,.4],[32,-.3,-2.05,.25],[34,2.15,-2.25,-.4],[33,.1,2.78,2.8]],
      []
    ][i];
    islands.forEach(([number,x,z,angle])=>pedestal(room,works.get(number),x,z,angle));
    if(i===3){
      hanging(room,works.get(24),-1.7,-3.65,.07);
      hanging(room,works.get(26),1.78,-3.48,-.19);
      hanging(room,works.get(29),-1.92,.62,.28);
      hanging(room,works.get(25),1.84,3.3,-.30);
    }
  }
  for(const [i,a] of layouts.entries()){
    const b=layouts[(i+1)%layouts.length];
    const horizontal=a.z===b.z;
    const middleX=(a.x+b.x)/2,middleZ=(a.z+b.z)/2;
    const low=horizontal?Math.min(a.x,b.x):Math.min(a.z,b.z),high=horizontal?Math.max(a.x,b.x):Math.max(a.z,b.z);
    const aSpan=horizontal?a.w:a.d,bSpan=horizontal?b.w:b.d;
    const aFirst=horizontal?a.x<b.x:a.z<b.z;
    const endOne=low+(aFirst?aSpan:bSpan)/2,endTwo=high-(aFirst?bSpan:aSpan)/2;
    const run=endTwo-endOne;
    const x=horizontal?(endOne+endTwo)/2:middleX,z=horizontal?middleZ:(endOne+endTwo)/2;
    passages.push({x,z,w:horizontal?run+1.2:gap*2,d:horizontal?gap*2:run+1.2});
    box(horizontal?run+.08:gap*2,.15,horizontal?gap*2:run+.08,0x9c866b,x,-.08,z,{paper:true});
    box(horizontal?run+.08:gap*2,.1,horizontal?gap*2:run+.08,0x807967,x,3.12,z);
    for(const s of [-1,1])occluders.push(box(horizontal?run+.05:.17,3.15,horizontal?.17:run+.05,0xaf9c83,x+(horizontal?0:s*gap),1.575,z+(horizontal?s*gap:0),{paper:true}));
    // The right-pointing arrow follows the route when read from the left-hand wall.
    for(const [travel,destination] of [[aFirst?1:-1,rooms[(i+1)%rooms.length]],[aFirst?-1:1,rooms[i]]]){
      const side=horizontal?-travel:travel;
      const sign=passageSign(destination);
      sign.scale.setScalar(Math.min(.82,run*.66/3.18));
      const inset=gap-.097;
      sign.position.set(x+(horizontal?0:side*inset),1.95,z+(horizontal?side*inset:0));
      sign.rotation.y=horizontal?(side>0?Math.PI:0):(side>0?-Math.PI/2:Math.PI/2);
      scene.add(sign);
    }
  }
  // The open north door leads to a walkable terrace with a view of the garden.
  const terrace={x:0,z:-9.05,w:7.3,d:7.9};
  passages.push({x:0,z:-5.5,w:gap*2,d:2.0},terrace);
  const stone=new T.Mesh(new T.BoxGeometry(7.3,.16,7.9),new T.MeshBasicMaterial({color:0xd9ceae}));
  stone.position.set(0,-.085,-9.05);scene.add(stone);
  const landscape=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({color:0x8a9a75}));
  landscape.rotation.x=-Math.PI/2;landscape.position.set(0,-.25,-14);scene.add(landscape);
  const horizon=new T.Mesh(new T.PlaneGeometry(95,25),new T.MeshBasicMaterial({color:0xbcd9df}));
  horizon.position.set(0,12,-45);scene.add(horizon);
  for(const [x,z,height] of [[-5.9,-13,2.8],[5.2,-12,2.4],[8.5,-17,3.4],[-9.1,-17,3.8],[3.9,-24,3.1],[-3.2,-19,2.3]]){
    const tree=new T.Mesh(new T.IcosahedronGeometry(1,2),new T.MeshBasicMaterial({color:x>0?0x758b65:0x607d63}));
    tree.position.set(x,height*.92,z);tree.scale.set(.7*height,height,.7*height);scene.add(tree);
    box(.23,height,.22,0x79694d,x,height/2,z);
  }
  function updateRoom(index) {
    roomIndex=index;
    const room=rooms[index];
    byId('gallery-title').textContent=room.title;
    byId('gallery-stage').textContent=room.label+' · '+room.stage;
    select.value=String(index);
    for(const [i,button] of [...byId('gallery-map').children].entries())button.setAttribute('aria-current',String(i===index));
    ambient.intensity=layouts[index].ambient;
    lightGroups.forEach((group,i)=>{group.visible=i===index;});
  }
  function goTo(index) {
    clearWalk();
    const room=layouts[index],previous=layouts[(index+5)%6];
    const side=direction(room,previous);
    const position=index===0?[0,-4.15,Math.PI]:{
      north:[0,-room.d/2+1.2,Math.PI],south:[0,room.d/2-1.2,0],
      east:[room.w/2-1.2,0,Math.PI/2],west:[-room.w/2+1.2,0,-Math.PI/2]
    }[side];
    camera.position.set(room.x+position[0],1.63,room.z+position[1]);
    yaw=position[2];pitch=-.11;updateRoom(index);centerOn(null);
  }
  function goToWork(number) {
    const point=workPoints.get(number);
    if(!point)return false;
    for(const radius of [2.35,1.85,2.9,1.35,3.6]){
      for(const turn of [0,.27,-.27,.53,-.53,.82,-.82]){
        const angle=point.angle+turn;
        const x=point.x+Math.sin(angle)*radius,z=point.z+Math.cos(angle)*radius;
        if(!contains(layouts[point.roomIndex],x,z,.35)||!walkable(x,z))continue;
        // Check the final metres so a curtain or another pedestal cannot obscure the work.
        const near={x:point.x+Math.sin(angle)*1.01,z:point.z+Math.cos(angle)*1.01};
        if(!direct({x,z},near))continue;
        clearWalk();
        camera.position.set(x,1.63,z);
        yaw=angle;pitch=Math.atan2(point.y-1.63,radius);
        camera.fov=63;camera.updateProjectionMatrix();
        updateRoom(point.roomIndex);
        workSelect.value=String(number);
        centerOn(null);
        return true;
      }
    }
    return false;
  }
  function contains(area,x,z,margin=0) {
    return Math.abs(x-area.x)<area.w/2-margin&&Math.abs(z-area.z)<area.d/2-margin;
  }
  function walkable(x,z) {
    if(!layouts.some(r=>contains(r,x,z,walkMargin))&&!passages.some(r=>contains(r,x,z,walkMargin)))return false;
    return !obstacles.some(o=>{
      const dx=x-o.x,dz=z-o.z;
      if(o.r)return Math.hypot(dx,dz)<o.r;
      return Math.abs(dx*Math.cos(o.angle)-dz*Math.sin(o.angle))<o.w&&Math.abs(dx*Math.sin(o.angle)+dz*Math.cos(o.angle))<o.d;
    });
  }
  function clearWalk(){
    route=[];
    marker.visible=false;
  }
  function direct(from,to){
    const count=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.13));
    for(let i=1;i<=count;i++){
      const t=i/count;
      if(!walkable(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t))return false;
    }
    return true;
  }
  function planRoute(from,to){
    if(!walkable(to.x,to.z))return [];
    if(direct(from,to))return [to];
    const unit=.45;
    const node=(x,z)=>({x:x*unit,z:z*unit,ix:x,iz:z});
    const startX=Math.round(from.x/unit),startZ=Math.round(from.z/unit);
    const queue=[],seen=new Set();
    for(const dx of [-1,0,1])for(const dz of [-1,0,1]){
      const start=node(startX+dx,startZ+dz);
      if(!walkable(start.x,start.z)||!direct(from,start))continue;
      queue.push(start);seen.add(start.ix+','+start.iz);
    }
    for(let i=0;i<queue.length;i++){
      const current=queue[i];
      if(Math.hypot(current.x-to.x,current.z-to.z)<unit*1.85&&direct(current,to)){
        const path=[to];
        for(let link=current;link;link=link.previous)path.unshift(link);
        const result=[];
        let origin=from;
        for(let j=0;j<path.length;){
          let k=path.length-1;
          while(k>j&&!direct(origin,path[k]))k--;
          origin=path[k];result.push(origin);j=k+1;
        }
        return result;
      }
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const next=node(current.ix+dx,current.iz+dz);
        const key=next.ix+','+next.iz;
        if(seen.has(key)||!walkable(next.x,next.z)||!direct(current,next))continue;
        seen.add(key);next.previous=current;queue.push(next);
      }
    }
    return [];
  }
  function clickScene(x,y){
    const target=hit(x,y);
    if(target){clearWalk();openTarget(target);return;}
    const point=ray.ray.intersectPlane(floorPlane,new T.Vector3());
    if(!point)return;
    const distance=point.distanceTo(camera.position);
    if(distance>35||ray.intersectObjects(occluders,false)[0]?.distance<distance-.025)return;
    const planned=planRoute(camera.position,point);
    if(!planned.length)return;
    route=planned;
    marker.position.set(point.x,.022,point.z);
    marker.visible=true;
  }
  function followRoute(pos,distance){
    while(route.length&&distance>0){
      const point=route[0];
      const dx=point.x-pos.x,dz=point.z-pos.z;
      const remaining=Math.hypot(dx,dz);
      if(remaining<=distance){
        pos.x=point.x;pos.z=point.z;distance-=remaining;
        route.shift();
      }else{
        pos.x+=dx*distance/remaining;pos.z+=dz*distance/remaining;
        break;
      }
    }
    if(!route.length)marker.visible=false;
  }
  function centerOn(content){
    if(centered===content)return;
    centered=content;
    inspect.hidden=!content;
    inspect.textContent=content?.location?'前往 · '+content.location.title:content?.wall?'阅读墙文 · '+content.wall.title:content?.work?(content.orbit?'旋转查看《':'查看《')+content.work.title+'》':'';
  }
  function hit(x,y){
    screen.set(x,y);
    ray.setFromCamera(screen,camera);
    const data=ray.intersectObjects(targets.concat(occluders),false)[0]?.object.userData;
    return data?.work||data?.wall||data?.location?data:null;
  }
  function openTarget(content){
    if(content?.location){
      if(content.location.work)goToWork(content.location.work);
      else goTo(content.location.hall);
    }else if(content?.work){
      window.dispatchEvent(new CustomEvent('gallery:work',{detail:{number:content.work.n,orbit:Boolean(content.orbit)}}));
    }else if(content?.wall){
      const {title,blocks}=content.wall;
      byId('wall-reader-title').textContent=title;
      byId('wall-reader-text').replaceChildren(...blocks.map(block=>{
        const paragraph=document.createElement('p');
        paragraph.textContent=block.text;
        if(block.lang)paragraph.lang=block.lang;
        if(block.lang==='fa')paragraph.dir='rtl';
        return paragraph;
      }));
      reader.showModal();
    }
  }
  reader.addEventListener('close',()=>focus.focus());
  function tick(now){
    if(!running)return;
    const dt=Math.min((now-last)/1000,.06);last=now;
    if(!viewer.open&&!reader.open){
      const held=new Set(keys.values());
      const f=Number(held.has('forward'))-Number(held.has('back'));
      const s=Number(held.has('right'))-Number(held.has('left'));
      const step=3.55*dt/Math.max(1,Math.hypot(f,s));
      const pos=camera.position;
      if(f||s){
        clearWalk();
        const x=pos.x+(s*Math.cos(yaw)-f*Math.sin(yaw))*step;
        const z=pos.z+(-f*Math.cos(yaw)-s*Math.sin(yaw))*step;
        if(walkable(x,pos.z))pos.x=x;
        if(walkable(pos.x,z))pos.z=z;
      }else if(route.length)followRoute(pos,step);
      const found=layouts.findIndex(a=>contains(a,pos.x,pos.z));
      if(found>=0&&found!==roomIndex)updateRoom(found);
    }
    camera.rotation.set(pitch,yaw,0);
    renderer.render(scene,camera);centerOn(hit(0,0));
    frame=requestAnimationFrame(tick);
  }
  function resize(){
    if(!running||!viewport.clientHeight)return;
    renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);
    camera.aspect=viewport.clientWidth/viewport.clientHeight;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(viewport);
  function rotate(dx,dy){yaw-=dx*.005;pitch=T.MathUtils.clamp(pitch-dy*.005,-1.16,1.16);}
  function zoomView(factor){
    camera.fov=T.MathUtils.clamp(camera.fov*factor,25,86);
    camera.updateProjectionMatrix();
  }
  function span(){
    const [a,b]=touchPoints.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  focus.addEventListener('wheel',event=>{
    event.preventDefault();
    zoomView(Math.exp(T.MathUtils.clamp(event.deltaY*(event.ctrlKey?.010:.0025),-.17,.17)));
  },{passive:false});
  focus.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    focus.setPointerCapture(event.pointerId);
    if(event.pointerType==='touch'){
      touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(touchPoints.size===2){pinchDistance=span();drag=null;return;}
    }
    if(touchPoints.size>1||drag)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:0};
  });
  focus.addEventListener('pointermove',event=>{
    if(touchPoints.has(event.pointerId)){
      touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(touchPoints.size>=2){
        const distance=span();
        if(pinchDistance)zoomView(pinchDistance/distance);
        pinchDistance=distance;
        return;
      }
    }
    if(drag?.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    drag.moved+=Math.hypot(dx,dy);
    if(drag.moved>4)rotate(dx,dy);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  focus.addEventListener('pointerup',event=>{
    touchPoints.delete(event.pointerId);
    if(touchPoints.size<2)pinchDistance=0;
    if(drag?.id!==event.pointerId)return;
    if(drag.moved<7){
      const bounds=focus.getBoundingClientRect();
      clickScene((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
    }
    drag=null;
  });
  focus.addEventListener('lostpointercapture',event=>{
    touchPoints.delete(event.pointerId);
    if(drag?.id===event.pointerId)drag=null;
    if(touchPoints.size<2)pinchDistance=0;
  });
  focus.addEventListener('click',event=>{if(event.detail===0)openTarget(centered);});
  inspect.addEventListener('click',()=>openTarget(centered));
  const panelElement=byId('walkthrough');
  panelElement.addEventListener('keydown',event=>{
    if((event.target===select||event.target===workSelect)||viewer.open||reader.open||event.ctrlKey||event.metaKey||event.altKey)return;
    if(movement[event.code]){
      keys.set(event.code,movement[event.code]);event.preventDefault();
    }else if(['+','=','-','0'].includes(event.key)){
      if(event.key==='0'){camera.fov=64;camera.updateProjectionMatrix();}
      else zoomView(event.key==='-'?1.12:.89);
      event.preventDefault();
    }else if(['KeyQ','KeyE'].includes(event.code)){
      rotate(event.code==='KeyQ'?-28:28,0);event.preventDefault();
    }
  });
  window.addEventListener('keyup',event=>keys.delete(event.code));
  window.addEventListener('blur',()=>keys.clear());
  for(const [i,room] of rooms.entries()){
    const option=document.createElement('option');
    option.value=String(i);option.textContent=room.label+' · '+room.title;select.append(option);
    const marker=document.createElement('button');
    marker.type='button';marker.textContent=room.label;marker.title=room.title;
    marker.addEventListener('click',()=>{goTo(i);focus.focus();});
    byId('gallery-map').append(marker);
    const entries=document.createElement('optgroup');
    entries.label=room.label+' · '+room.title;
    for(const work of room.works){
      const option=document.createElement('option');
      option.value=String(work.n);option.textContent=work.title;entries.append(option);
    }
    workSelect.append(entries);
  }
  select.addEventListener('change',()=>{goTo(Number(select.value));workSelect.value='';focus.focus();});
  workSelect.addEventListener('change',()=>{if(workSelect.value)goToWork(Number(workSelect.value));focus.focus();});
  goTo(0);
  return {
    start(){if(running)return;running=true;last=performance.now();resize();frame=requestAnimationFrame(tick);},
    stop(){running=false;keys.clear();touchPoints.clear();pinchDistance=0;drag=null;clearWalk();cancelAnimationFrame(frame);}
  };
}
