import * as T from './vendor/three.module.min.js';
const gold=0xa9883f, iron=0x47433c, clay=0xbda179, ivory=0xd8c7a0;
let grain;
const metalWorks=new Set([12,19,23,27,30,32]);
const glazedWorks=new Set([11,15,21,22,28]);
const vesselMaps=new Map();

function vesselDecoration(number) {
  if(typeof document==='undefined')return null;
  if(vesselMaps.has(number))return vesselMaps.get(number);
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');
  const redFigure=number===15;
  ctx.fillStyle=redFigure?'#30221d':'#a57c55';
  ctx.fillRect(0,0,1024,512);
  const pigment=redFigure?'#bd673c':'#d2ae71';
  const offset=redFigure?'#512d20':'#5d402a';
  ctx.strokeStyle=pigment;
  ctx.fillStyle=pigment;
  ctx.lineWidth=2.5;
  for(const y of [94,104,318,334,346,372,388])ctx.fillRect(0,y,1024,y%3?3:2);
  for(let x=0;x<1024;x+=16){
    ctx.beginPath();ctx.moveTo(x,350);ctx.lineTo(x+8,366);ctx.lineTo(x+16,350);ctx.stroke();
  }
  for(const x of [175,512,847]){
    ctx.save();ctx.translate(x,228);
    if(redFigure){
      ctx.beginPath();ctx.ellipse(0,-67,13,16,0,0,Math.PI*2);ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-6,-56);ctx.bezierCurveTo(-42,-41,-27,13,-35,64);
      ctx.lineTo(26,62);ctx.bezierCurveTo(17,24,16,-20,8,-54);ctx.fill();
      ctx.lineCap='round';ctx.lineWidth=10;
      ctx.beginPath();ctx.moveTo(6,-42);ctx.quadraticCurveTo(33,-29,59,-48);ctx.stroke();
      ctx.strokeStyle=offset;ctx.lineWidth=2.1;
      for(const d of [-14,-4,6,16]){
        ctx.beginPath();ctx.moveTo(d,-31);ctx.quadraticCurveTo(d-13,6,d+3,52);ctx.stroke();
      }
      ctx.strokeStyle=pigment;
      ctx.lineWidth=2.5;
      for(const sign of [-1,1]){
        ctx.beginPath();ctx.moveTo(sign*79,53);ctx.quadraticCurveTo(sign*92,-51,sign*54,-74);ctx.stroke();
      }
    }else{
      ctx.beginPath();ctx.ellipse(16,14,33,20,-.18,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.moveTo(35,13);ctx.quadraticCurveTo(41,-27,49,-38);ctx.lineWidth=10;ctx.stroke();
      ctx.beginPath();ctx.ellipse(51,-42,9,7,0,0,Math.PI*2);ctx.fill();
      ctx.lineWidth=3;
      for(let plume=0;plume<9;plume++){
        const theta=-2.65+plume*.19;
        const ex=-22+Math.cos(theta)*84,ey=17+Math.sin(theta)*77;
        ctx.beginPath();ctx.moveTo(6,15);ctx.quadraticCurveTo(-47,6,ex,ey);ctx.stroke();
        ctx.beginPath();ctx.ellipse(ex,ey,6,10,-theta,0,Math.PI*2);ctx.stroke();
      }
      for(const leg of [4,20]){
        ctx.beginPath();ctx.moveTo(leg,26);ctx.lineTo(leg-4,52);ctx.lineTo(leg+5,51);ctx.stroke();
      }
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=T.RepeatWrapping;
  map.anisotropy=4;
  vesselMaps.set(number,map);
  return map;
}
export function makeModel(n) {
  if(!grain&&typeof Image!=='undefined'){
    grain=new T.TextureLoader().load(new URL('./art/model-grain.webp',import.meta.url).href);
    grain.wrapS=grain.wrapT=T.RepeatWrapping;
    grain.repeat.set(3,3);
  }
  const metal=metalWorks.has(n);
  const glaze=glazedWorks.has(n);
  const group=new T.Group();
  function mesh(geometry,color,x,y,z,metalness=0) {
    const part=new T.Mesh(geometry,new T.MeshStandardMaterial({color,metalness:metalness||(metal?.34:glaze?.09:.02),roughness:glaze?.42:metal?.55:.74,bumpMap:grain||null,bumpScale:glaze?.027:.035,side:T.DoubleSide}));
    part.position.set(x,y,z);group.add(part);return part;
  }
  const ball=(x,y,z,a,b,c,color) => {
    const part=mesh(new T.SphereGeometry(1,32,20),color,x,y,z);
    part.scale.set(a,b,c);return part;
  };
  const box=(x,y,z,a,b,c,color)=>mesh(new T.BoxGeometry(a,b,c),color,x,y,z);
  function bar(a,b,r,color) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const position=start.clone().lerp(end,.5);
    const part=mesh(new T.CylinderGeometry(r,r,start.distanceTo(end),12),color,...position);
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
  }
  function lathe(profile,color) {
    return mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72),color,0,0,0);
  }
  function ring(x,y,z,r,t,color,horizontal=true) {
    const part=mesh(new T.TorusGeometry(r,t,10,60),color,x,y,z);
    if(horizontal)part.rotation.x=Math.PI/2;
    return part;
  }
  function curve(points,r,color){
    const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    return mesh(new T.TubeGeometry(path,Math.max(18,points.length*7),r,8,false),color,0,0,0);
  }
  function ornament(x,y,z,width,angle,color) {
    const petal=ball(x,y,z,width,width*.29,width*.22,color);
    petal.rotation.z=angle;
    return petal;
  }
  function bird(x,y,z,s,color,tail=1) {
    ball(x,y,z,.33*s,.21*s,.16*s,color);
    ball(x+.24*s,y+.15*s,z,.109*s,.113*s,.099*s,color);
    ball(x+.316*s,y+.146*s,z+.049*s,.012*s,.014*s,.012*s,0x231f19);
    ball(x+.316*s,y+.146*s,z-.049*s,.012*s,.014*s,.012*s,0x231f19);
    ball(x+.343*s,y+.117*s,z,.079*s,.04*s,.055*s,color);
    ball(x-.34*s,y-.035*s,z,.23*s*tail,.044*s,.08*s,color).rotation.z=.19;
    for(const side of [-1,1]){
      ball(x-.025*s,y+.025*s,z+side*.12*s,.23*s,.105*s,.035*s,color).rotation.z=.2;
      const shade=new T.Color(color).multiplyScalar(.78).getHex();
      for(let i=0;i<8;i++){
        ball(x+(.09-i*.037)*s,y-(.005+i*.004)*s,z+side*(.15-i*.002)*s,.095*s,.017*s,.008*s,shade).rotation.z=.35+i*.022;
      }
    }
  }
  function torso(x,y,z,scale,color) {
    ball(x,y+.67*scale,z,.15*scale,.18*scale,.135*scale,color);
    ball(x,y+.31*scale,z,.24*scale,.29*scale,.16*scale,color);
    for(const side of [-1,1]){
      bar([x+side*.11*scale,y+.19*scale,z],[x+side*.14*scale,y-.31*scale,z+.04*scale],.085*scale,color);
      bar([x+side*.17*scale,y+.45*scale,z],[x+side*.27*scale,y+.19*scale,z+.2*scale],.061*scale,color);
    }
  }
  if(n===11){
    lathe([[0,0],[.52,0],[.57,.07],[.54,.19],[.5,.23]],0x476c9f);
    lathe([[0,1.52],[.12,1.49],[.21,1.41],[.42,1.25],[.49,1.1]],0x5278af);
    ring(0,.24,0,.49,.035,0xeae4cb);ring(0,1.08,0,.49,.04,0xeae4cb);
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14;
      bar([.48*Math.cos(a),.23,.48*Math.sin(a)],[.48*Math.cos(a),1.11,.48*Math.sin(a)],.009,gold);
    }
    ball(0,1.56,0,.08,.07,.08,0xf0e9d8);
    for(let i=0;i<22;i++){
      const a=i*Math.PI*2/22;
      const x=Math.cos(a),z=Math.sin(a);
      const blossom=ball(.552*x,.123,.552*z,.043,.036,.017,0xe7e0c7);
      blossom.rotation.y=Math.PI/2-a;
      ball(.56*x,.125,.56*z,.013,.013,.013,0x355582);
      if(i%2===0)bar([.49*x,.68,.49*z],[.49*x,.71,.49*z],.015,0xd4a958);
    }
    ring(0,.071,0,.568,.015,0x273959);
    ring(0,.16,0,.546,.014,0xe7e0c7);
    ring(0,1.25,0,.414,.011,0xe7e0c7);
    ring(0,.63,0,.484,.009,0x776147);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const x=Math.cos(a),z=Math.sin(a);
      const band=[[.49,1.11],[.412,1.24],[.265,1.39],[.095,1.49]].map(([r,y])=>[r*x,y,r*z]);
      curve(band,.012,0xdedcc8);
      const bud=ball(.36*x,1.294,.36*z,.031,.023,.031,0x273f6c);
      bud.rotation.y=a;
    }
    const latch=ring(.13,.72,.476,.031,.008,0x917246,false);
    latch.scale.y=1.32;
    bar([-.107,.26,.481],[-.107,.62,.481],.012,0x395272);
    bar([.105,.26,.481],[.105,.62,.481],.012,0x395272);
    curve([[-.107,.62,.48],[-.076,.69,.485],[0,.718,.485],[.075,.69,.485],[.105,.62,.481]],.012,0x395272);
    ring(0,1.61,0,.046,.009,0xd2b67d,false);
    bar([-.34,.56,0],[.34,.56,0],.019,0x766045);
  } else if(n===12){
    box(0,.08,0,1.48,.16,.65,iron);
    for(const x of [-.68,.68])for(const z of [-.26,.26]){
      bar([x,.1,z],[x,1.1,z],.024,iron);ball(x,1.12,z,.043,.06,.04,iron);
    }
    for(const z of [-.26,.26]){
      const top=ring(0,.7,z,.61,.018,iron,false);
      top.geometry.dispose();top.geometry=new T.TorusGeometry(.61,.018,8,30,Math.PI);
      bar([-.65,.69,z],[.65,.69,z],.018,iron);
      for(let i=-6;i<=6;i++)bar([i*.1,.18,z],[i*.1,.25,z],.01,gold);
    }
    for(const z of [-.274,.274]){
      bar([-.58,.36,z],[.58,.36,z],.009,0x78654b);
      for(let i=-7;i<=7;i++){
        const x=i*.078;
        const top=.70+Math.sqrt(.59*.59-x*x);
        bar([x,.23,z],[x,top,z],.0065,0x4c4235);
      }
    }
    for(const x of [-.61,.61]){
      for(let i=-3;i<=3;i++)bar([x,.24,i*.068],[x,.73,i*.068],.009,iron);
      ball(x,.09,.31,.062,.036,.022,0x8c7555);
    }
    bar([-.51,.37,0],[.51,.37,0],.015,0x8b7148);
    for(const z of [-.33,.33]){
      for(let i=-6;i<=6;i++){
        const x=i*.103;
        curve([[x-.04,.092,z],[x-.022,.136,z],[x+.022,.136,z],[x+.04,.092,z]],.006,0x9b7b50);
        ball(x,.082,z,.008,.008,.011,0xa78759);
      }
      for(const x of [-.65,.65]){
        ring(x,1.17,z,.026,.009,0x57483a,false);
        ball(x,.26,z,.025,.028,.015,0x8c7555);
      }
    }
    for(const x of [-.63,.63])for(const z of [-.255,.255]){
      const foot=ball(x,.021,z,.056,.036,.043,0x3a352f);
      foot.rotation.y=.2;
    }
    bird(.22,.4,.02,.52,gold);
  } else if(n===13){
    bird(.04,.35,0,1.27,ivory);
    ball(-.2,.68,-.03,.22,.18,.15,ivory);
    for(let i=0;i<4;i++)bar([-.34+i*.083,.68,.1],[-.28+i*.073,.4,.16],.038,ivory);
    ball(-.27,.86,-.05,.15,.2,.13,ivory).rotation.z=.28;
    const patina=0xb5a485;
    for(let i=0;i<4;i++){
      const x=-.34+i*.083;
      curve([[x,.63,.139],[x+.028,.54,.164],[x+.055,.46,.192]],.009,patina);
    }
    ball(-.016,.54,.119,.069,.108,.052,ivory).rotation.z=-.4;
  } else if(n===15||n===21){
    const color=n===15?0x271e19:0x947049;
    const vessel=lathe([[0,0],[.29,0],[.32,.09],[.27,.14],[.41,.24],[.54,.49],[.58,.74],[.5,.99],[.34,1.14],[.26,1.26],[.32,1.29],[.32,1.34],[.24,1.34],[.24,1.21],[.28,1.12]],color);
    const decoration=vesselDecoration(n);
    if(decoration){vessel.material.map=decoration;vessel.material.color.set(0xffffff);}
    for(const [r,y] of [[.302,.052],[.312,.084],[.319,1.311],[.316,1.337]])ring(0,y,0,r,.012,n===15?0xbb6e38:gold);
    const rim=n===15?0x9d4423:0xb08b57;
    lathe([[.22,1.337],[.253,1.34],[.272,1.33],[.269,1.29]],rim);
    if(n===15)for(const side of [-1,1]){
      curve([[side*.465,1.01,0],[side*.61,1.044,.021],[side*.661,.935,.033],[side*.594,.80,.02],[side*.53,.756,0]],.037,color);
    }
  } else if(n===19){
    box(0,.055,0,1.2,.11,.89,iron);
    torso(-.24,.45,-.07,.75,iron);torso(.27,.45,.04,.70,0x565451);
    bird(.3,.27,.27,.47,iron);
  } else if(n===22){
    const tile=new T.Shape();
    const outline=[[-.18,-.58],[.18,-.58],[.24,-.24],[.57,-.18],[.57,.18],[.24,.24],[.18,.57],[-.18,.57],[-.24,.24],[-.57,.18],[-.57,-.18],[-.24,-.24]];
    outline.forEach(([x,y],i)=>i?tile.lineTo(x,y):tile.moveTo(x,y));tile.closePath();
    const part=mesh(new T.ExtrudeGeometry(tile,{depth:.065,bevelEnabled:true,bevelSize:.016,bevelThickness:.016,bevelSegments:2}),0x615347,0,.63,0);
    part.rotation.x=-.20;
    for(let i=0;i<4;i++)ball(0,.62,.085,.04+.047*i,.04+.047*i,.013,i%2?0x75624e:ivory);
  } else if(n===23){
    bird(0,.25,0,1.02,gold);
    for(const side of [-1,1])for(let i=0;i<11;i++){
      const a=ring(side*(.1+i*.026),.51+i*.049,0,.029,.007,gold,false);a.scale.y=1.42;a.rotation.y=i%2*Math.PI/2;
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      ball(.07*Math.cos(a),.3+.045*Math.sin(a),.15,.025,.010,.011,0xd1a35d);
    }
  } else if(n===25){
    const body=box(0,.61,0,1.07,1.07,.065,0xa88962);
    body.rotation.z=.032;
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const shade=(i+j)%2?0xab582d:0x292925;
      ball((j-1)*.29,.22+i*.245,.047,.114,.073,.012,shade).rotation.z=.33;
    }
  } else if(n===27){
    for(const x of [-.37,.37]){
      for(const side of [-1,1])bar([x+side*.25,.39,0],[x+side*.25,.96,0],.032,iron);
      bar([x-.25,.96,0],[x+.25,.96,0],.03,iron);
      ball(x,.39,0,.245,.14,.075,iron);ball(x,.25,0,.08,.15,.06,iron);ball(x,.49,.08,.055,.105,.047,iron);
    }
  } else if(n===28){
    const before=group.children.length;
    lathe([[0,0],[.34,0],[.45,.029],[.59,.084],[.65,.14],[.66,.175],[.638,.202],[.605,.18],[.54,.137],[.43,.108],[0,.088]],0x822b25);
    for(const [r,y,color] of [[.628,.174,0xa84e3e],[.579,.132,0x71322c],[.543,.124,0x983e32]]){
      ring(0,y,0,r,.008,color);
    }
    for(let i=0;i<12;i++){
      const theta=i*Math.PI/6;
      const x=.37*Math.cos(theta),z=.37*Math.sin(theta);
      for(let petal=0;petal<4;petal++){
        const a=theta+petal*Math.PI*.5;
        const leaf=ball(x+.051*Math.cos(a),.122,z+.051*Math.sin(a),.054,.009,.028,i%2?0xa74837:0xb35440);
        leaf.rotation.y=-a;
        curve([[x,.126,z],[x+.043*Math.cos(a),.132,z+.043*Math.sin(a)],[x+.083*Math.cos(a),.127,z+.083*Math.sin(a)]],.0035,0xc1664e);
      }
      ball(x,.127,z,.018,.012,.018,0x71332b);
    }
    for(const side of [-1,1]){
      ball(side*.146,.111,side*.075,.13,.02,.055,0xb4614e).rotation.y=side*.63;
      ball(side*.252,.116,side*.02,.029,.023,.029,0xbb6b55);
      for(let plume=0;plume<5;plume++){
        curve([[side*.087,.124,side*.084],[side*(.009-plume*.013),.132,side*(.14+plume*.013)],[-side*(.13+plume*.012),.121,side*(.13+plume*.027)]],.0055,0xba6650);
      }
    }
    const flatware=new T.Group();
    for(const piece of group.children.slice(before))flatware.add(piece);
    flatware.rotation.x=1.2;
    flatware.position.set(0,.73,0);
    group.add(flatware);
  } else if(n===30){
    bird(0,.74,0,1.38,0x92703b,1.65);
    ball(.43,.67,0,.11,.09,.10,0x856339);
    bar([.16,.54,0],[.16,.12,0],.034,gold);
  } else if(n===31){
    ball(-.09,.27,0,.53,.22,.20,clay).rotation.z=.16;
    ball(.22,.53,0,.17,.34,.15,clay).rotation.z=.25;
    ball(.23,.84,0,.129,.15,.126,clay);
    for(const x of [.185,.265])ball(x,.85,.113,.019,.013,.016,0x695544);
  } else if(n===32){
    ball(0,.63,0,.12,.14,.08,gold);ball(0,.39,0,.13,.22,.07,gold);
    for(const x of [-.039,.039])ball(x,.657,.073,.009,.006,.006,0x352c21);
    ball(0,.628,.08,.016,.023,.011,0xd1a957);
    for(const z of [-1,1])for(const y of [.318,.365,.412,.46]){
      curve([[-.095,y,z*.052],[0,y-.039,z*.074],[.095,y,z*.052]],.005,0xd9ae61);
    }
    for(const side of [-1,1])for(let i=0;i<10;i++){
      const feather=ball(side*(.16+i*.047),.43-i*.006,.015,.073,.07,.021,i%3?0x334c62:gold);
      feather.rotation.z=side*.3;
    }
    for(let i=-2;i<=2;i++)ball(i*.045,.18,0,.025,.11,.025,i%2?gold:0x36536a);
    for(const side of [-1,1])for(let i=0;i<8;i++){
      const x=side*(.17+i*.053);
      ball(x,.447-i*.005,.027,.019,.012,.013,0x719d99);
      ball(x,.41-i*.005,.024,.016,.010,.011,0xab654d);
      curve([[x-.021,.358-i*.004,.019],[x,.402-i*.004,.030],[x+.012,.468-i*.004,.023]],.004,0xe2b867);
    }
  } else if(n===33){
    const white=0xeeeae0;
    ball(0,1.11,0,.185,.32,.13,white);
    ball(.013,1.49,0,.145,.135,.13,white);
    ball(.05,1.43,.123,.075,.044,.115,ivory);
    for(const side of [-1,1]){
      bar([side*.082,.92,0],[side*.09,.25,.02],.074,white);
      ball(side*.09,.23,.06,.075,.048,.11,white);
      bar([side*.16,1.29,0],[side*.01,.99,.18],.063,white);
    }
    bar([-.26,1.69,.15],[.29,.77,.19],.036,0x533c2b);
    ball(.059,1.522,.111,.017,.014,.018,0x394e58);
    for(const side of [-1,1]){
      curve([[side*.11,1.32,.079],[side*.066,1.22,.113],[side*.095,1.13,.123],[side*.015,1.067,.136]],.009,0xa8a6a0);
      for(let i=0;i<6;i++)ornament(side*(.027+i*.013),1.48+i*.011,-.044,.014,.24,0xd4cdbd);
    }
    for(const y of [1.091,1.127,1.159])ball(0,y,.128,.009,.01,.008,0xded6c5);
  } else if(n===34){
    const plate=box(0,.61,0,.36,1.15,.05,ivory);
    plate.rotation.z=.075;
    ball(.02,.73,.043,.082,.21,.031,0x9d8863);
    ball(.068,.98,.051,.07,.075,.018,0xb39d78);
    for(let i=0;i<5;i++)ball(-.05,.65+i*.045,.05,.11,.02,.014,0xb29b70).rotation.z=.52;
  }
  const bounds=new T.Box3().setFromObject(group);
  const center=bounds.getCenter(new T.Vector3());
  for(const part of group.children)part.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
  return group;
}
export function makeTurntable(radius, depth=.145) {
  const table=new T.Group();
  const edge=new T.MeshStandardMaterial({color:0x3e271f,roughness:.44,metalness:.15});
  const top=new T.MeshStandardMaterial({color:0x333531,roughness:.83});
  const collar=new T.MeshStandardMaterial({color:0xa7875f,roughness:.45,metalness:.48});
  function disk(r,h,y,material) {
    const part=new T.Mesh(new T.CylinderGeometry(r,r,h,88),material);
    part.position.y=y;
    part.castShadow=true;
    part.receiveShadow=true;
    table.add(part);
  }
  disk(radius*.96,depth,-depth/2,edge);
  disk(radius,depth*.115,-depth*.21,collar);
  disk(radius*.985,depth*.15,-depth*.075,top);
  return table;
}

export function createModelStage(number) {
  const world=new T.Scene();
  world.background=new T.Color(0x222523);
  world.add(new T.HemisphereLight(0xf8f3e6,0x788275,1.55));
  const piece=makeModel(number);
  const size=new T.Box3().setFromObject(piece).getSize(new T.Vector3());
  piece.scale.setScalar(1.58/Math.max(size.x,size.y,size.z));
  const height=size.y*piece.scale.x;
  const radius=Math.hypot(size.x,size.z)*piece.scale.x*.5+.15;
  const table=makeTurntable(Math.max(.57,radius));
  const turntable=new T.Group();
  turntable.add(piece,table);
  world.add(turntable);
  piece.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true;}});
  const key=new T.DirectionalLight(0xffe7c2,3.2);
  key.position.set(2.7,4.8,3.1);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-2.1,right:2.1,top:2.1,bottom:-2.1,near:.1,far:12});
  key.shadow.normalBias=.012;
  key.shadow.bias=-.00012;
  key.shadow.radius=2.5;
  world.add(key);
  const accent=new T.DirectionalLight(0xc7dfdc,1.22);
  accent.position.set(-2.6,2,-2.9);
  world.add(accent);
  const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x292c28,roughness:1}));
  ground.rotation.x=-Math.PI/2;
  ground.position.y=-.153;
  ground.receiveShadow=true;
  world.add(ground);
  return {world,turntable,height,radius};
}

export async function mountModel(pane,number) {
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.14;
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','展品旋转台，拖动或按方向键旋转，滚轮或加减键缩放');
  canvas.tabIndex=0;
  const controls=document.createElement('div');
  controls.className='model-controls';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','旋转台操作');
  pane.replaceChildren(canvas,controls);

  const {world,turntable,height,radius}=createModelStage(number);
  const camera=new T.PerspectiveCamera(37,1,.035,250);
  const start={az:.38,el:.29,zoom:1};
  let az=start.az,el=start.el,zoom=start.zoom;
  let width=0,viewHeight=0;
  const fingers=new Map();
  function draw(){
    const w=pane.clientWidth,h=Math.max(235,Math.min(480,innerHeight*.54));
    if(!w)return;
    if(w!==width||h!==viewHeight){
      width=w;viewHeight=h;
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    }
    const fit=Math.max(3.3,(radius+.20)/(Math.tan(T.MathUtils.degToRad(camera.fov*.5))*Math.min(1,camera.aspect)));
    const distance=fit*zoom;
    const center=height*.45-.015;
    turntable.rotation.y=az;
    camera.position.set(0,center+Math.sin(el)*distance,Math.cos(el)*distance);
    camera.lookAt(0,center,0);
    renderer.render(world,camera);
  }
  function change(turn=0,tilt=0,magnify=1) {
    az+=turn;
    el=T.MathUtils.clamp(el+tilt,-.06,1.21);
    zoom=T.MathUtils.clamp(zoom*magnify,.5,1.75);
    draw();
  }
  function reset(){
    ({az,el,zoom}=start);
    draw();
  }
  for(const [label,action] of [
    ['向左转',()=>change(-Math.PI/8)],
    ['向右转',()=>change(Math.PI/8)],
    ['放大',()=>change(0,0,.83)],
    ['缩小',()=>change(0,0,1.2)],
    ['复位',reset]
  ]){
    const button=document.createElement('button');
    button.type='button';button.textContent=label;
    button.addEventListener('click',action);
    controls.append(button);
  }
  function fingerSpan(){
    const [one,two]=fingers.values();
    return Math.max(1,Math.hypot(one.x-two.x,one.y-two.y));
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||fingers.size>=2)return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  });
  canvas.addEventListener('pointermove',event=>{
    const before=fingers.get(event.pointerId);
    if(!before)return;
    const span=fingers.size===2?fingerSpan():0;
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(span)change(0,0,span/fingerSpan());
    else change((event.clientX-before.x)*.011,(event.clientY-before.y)*.008);
  });
  canvas.addEventListener('lostpointercapture',event=>fingers.delete(event.pointerId));
  canvas.addEventListener('pointercancel',event=>fingers.delete(event.pointerId));
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    change(0,0,Math.exp(T.MathUtils.clamp(event.deltaY*.002,-.22,.22)));
  },{passive:false});
  canvas.addEventListener('keydown',event=>{
    const keys={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,.12],ArrowDown:[0,-.12],'+':[0,0,.85],'=':[0,0,.85],'-':[0,0,1.18]};
    if(event.key==='0'){event.preventDefault();reset();}
    else if(keys[event.key]){event.preventDefault();change(...keys[event.key]);}
  });
  const observer=new ResizeObserver(draw);
  observer.observe(pane);
  pane.addEventListener('model:dispose',()=>{
    observer.disconnect();
    world.traverse(object=>{
      object.geometry?.dispose();
      object.material?.dispose();
      object.shadow?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
  },{once:true});
  draw();
}
