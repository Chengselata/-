import * as T from './vendor/three.module.min.js';

const finishes = [
  {inlay:0x98a99a, metal:0x728577, base:0xbac7b8, lamps:0xfff4d8, birds:0xe6dfc0, floor:'stone'},
  {inlay:0x7ca8b3, metal:0x597783, base:0xb4cbd1, lamps:0xddeeff, birds:0xe0edf1, floor:'stone'},
  {inlay:0xa57851, metal:0x9d7655, base:0xad8a72, lamps:0xffddb7, birds:0xd4a577, floor:'timber'},
  {inlay:0xba985c, metal:0x9a7847, base:0xb49769, lamps:0xffe5b9, birds:0xdbc797, floor:'timber'},
  {inlay:0x92727d, metal:0x735866, base:0x463b48, lamps:0xfadac3, birds:0xc29696, floor:'stone'},
  {inlay:0x88b3bf, metal:0x71959e, base:0xc1d7d9, lamps:0xe1f6ff, birds:0xeef8fa, floor:'stone'}
];
const face = {north:0,south:Math.PI,east:-Math.PI/2,west:Math.PI/2};

function standard(color, metalness=0) {
  return new T.MeshStandardMaterial({color,metalness,roughness:.78});
}

function beam(parent, material, size, at) {
  const mesh=new T.Mesh(new T.BoxGeometry(...size),material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

function surfaceMap(kind, width, depth) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const ctx=tile.getContext('2d');
  const timber=kind==='timber';
  ctx.fillStyle=timber?'#dfd1b9':'#e4e0d7';
  ctx.fillRect(0,0,512,512);
  let seed=381;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  if(timber){
    for(let plank=0;plank<16;plank++){
      const offset=plank*32, shade=207+Math.floor(rand()*38);
      ctx.fillStyle=`rgb(${shade},${shade-12},${shade-29})`;
      ctx.fillRect(offset,0,31,512);
      ctx.fillStyle='#86765f75';
      ctx.fillRect(offset,0,1.7,512);
      ctx.fillRect(offset,128+(plank%4)*74,31,1.3);
    }
    for(let i=0;i<1650;i++){
      const x=rand()*512,y=rand()*512;
      ctx.fillStyle=i%2?'#50453512':'#fff4d519';
      ctx.fillRect(x,y,.5+rand(),9+rand()*59);
    }
  }else{
    for(let i=0;i<5800;i++){
      const x=rand()*512,y=rand()*512;
      ctx.fillStyle=['#82756d30','#9e8d7835','#fdf9f480','#b49c8638'][i%4];
      ctx.fillRect(x,y,.4+rand()*2.1,.4+rand()*1.75);
    }
  }
  const texture=new T.CanvasTexture(tile);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(width/(timber?3.4:4.7),depth/(timber?4.2:4.7));
  texture.anisotropy=4;
  return texture;
}

function foldedBird(material, span, sweep) {
  const points=[
    [0,.04,-.27], [0,.015,.29],
    [-.39,.12,-.12], [-.95,.22,sweep], [-.44,-.075,.13],
    [.39,.12,-.12], [.95,.22,sweep], [.44,-.075,.13]
  ].flat();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setIndex([0,1,4,0,4,2,2,4,3,0,5,7,0,7,1,5,6,7]);
  const sharp=geometry.toNonIndexed();
  geometry.dispose();
  sharp.computeVertexNormals();
  const sculpture=new T.Mesh(sharp,material);
  sculpture.scale.setScalar(span*.5);
  return sculpture;
}

export function fitRoomArchitecture(scene,room,walls,index,floor) {
  const finish=finishes[index];
  floor.material.map=surfaceMap(finish.floor,room.w,room.d);
  floor.material.roughness=.87;
  floor.material.needsUpdate=true;
  const metal=standard(finish.metal,.28);
  const lower=standard(finish.base);
  const rail=standard(finish.inlay,.22);
  const softLight=new T.MeshBasicMaterial({color:finish.lamps});

  for(const wall of walls){
    const group=new T.Group();
    group.rotation.y=face[wall.side];
    group.position.set(wall.x,0,wall.z);
    scene.add(group);
    const length=wall.length-.09;
    beam(group,lower,[length,.23,.035],[0,.126,.097]);
    beam(group,rail,[length,.019,.049],[0,.248,.104]);
    beam(group,metal,[length,.085,.12],[0,4.325,.138]);
    beam(group,softLight,[length,.017,.04],[0,4.269,.188]);
  }

  const height=index===5?4.63:4.19;
  for(const x of [-room.w*.245,room.w*.245]){
    beam(scene,metal,[.13,.093,room.d*.71],[room.x+x,height,room.z]);
    for(const z of [-.25,0,.25]){
      beam(scene,softLight,[.033,.019,room.d*.13],[room.x+x,height-.052,room.z+room.d*z]);
    }
  }

  const silhouettes=[
    [[0,-.19,1.08,.40]], // A single bird at rest over the prologue.
    [[-.21,.20,1.30,.18],[.03,-.03,1.55,.44],[.21,-.21,1.12,.64]],
    [[.09,-.18,1.33,.19]],
    [[-.14,.06,1.12,.36],[.17,-.15,1.38,.56]],
    [[0,-.11,1.51,.42]],
    [[-.25,.20,1.12,.20],[-.13,.03,1.56,.38],[.04,-.12,1.38,.54],[.21,-.18,1.12,.66],[.29,-.34,.86,.81]]
  ][index];
  const birdMaterial=new T.MeshStandardMaterial({
    color:finish.birds,roughness:.55,metalness:.16,side:T.DoubleSide,
    emissive:finish.birds,emissiveIntensity:index===4?.16:.055
  });
  const cable=standard(finish.metal,.35);
  for(const [x,z,width,yaw] of silhouettes){
    const bird=foldedBird(birdMaterial,width,.27+yaw*.15);
    const y=height-.40-Math.abs(x)*.46;
    bird.position.set(room.x+x*room.w,y,room.z+z*room.d);
    bird.rotation.set(-.14+yaw*.26,yaw-.35,.07-yaw*.18);
    scene.add(bird);
    const length=height-y;
    beam(scene,cable,[.009,length,.009],[bird.position.x,y+length/2,bird.position.z]);
  }
}

export function addPortalTrim(scene,side,x,z,gap,roomIndex) {
  const frame=new T.Group();
  frame.position.set(x,0,z);
  frame.rotation.y=face[side];
  scene.add(frame);
  const finish=finishes[roomIndex];
  const metal=standard(finish.metal,.35);
  const accent=standard(finish.inlay,.28);
  const light=new T.MeshBasicMaterial({color:finish.lamps});
  for(const sign of [-1,1]){
    beam(frame,metal,[.105,3.24,.12],[sign*(gap+.063),1.62,.122]);
    beam(frame,accent,[.025,3.18,.024],[sign*(gap+.023),1.59,.184]);
  }
  beam(frame,metal,[gap*2+.23,.113,.13],[0,3.205,.126]);
  beam(frame,light,[gap*2-.13,.021,.04],[0,3.137,.155]);
  beam(frame,accent,[gap*2,.014,.23],[0,.009,.03]);
}
