import * as T from './vendor/three.module.min.js';

const palettes = [
  {wall:'#658879', floor:'#78968d', alpha:.29},
  {wall:'#4f7887', floor:'#608497', alpha:.33},
  {wall:'#866349', floor:'#755841', alpha:.42},
  {wall:'#98713c', floor:'#8a6639', alpha:.44},
  {wall:'#ad8d9e', floor:'#887695', alpha:.37},
  {wall:'#527c88', floor:'#658c9b', alpha:.34}
];

function stroke(ctx, points) {
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.stroke();
}

function wings(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x-size,y-size*.29);
  ctx.quadraticCurveTo(x-size*.36,y-size*.40,x,y);
  ctx.quadraticCurveTo(x+size*.48,y-size*.47,x+size,y-size*.37);
  ctx.stroke();
}

function motif(ctx, index, x, y, size) {
  const s = size;
  if (index === 0) {
    for (const dy of [-s*.23,0,s*.23]) {
      ctx.beginPath();
      ctx.moveTo(x-s,y+dy);
      ctx.bezierCurveTo(x-s*.30,y+dy-s*.28,x+s*.28,y+dy+s*.28,x+s,y+dy);
      ctx.stroke();
    }
  } else if (index === 1) {
    wings(ctx,x-s*.3,y+s*.12,s*.67);
    wings(ctx,x+s*.62,y-s*.35,s*.36);
  } else if (index === 2) {
    for (const r of [s*.40,s*.64,s*.86]) {
      ctx.beginPath();
      ctx.ellipse(x,y+s*.21,r,r*.65,0,Math.PI,2*Math.PI);
      ctx.stroke();
    }
  } else if (index === 3) {
    for (const k of [-1,0,1]) {
      stroke(ctx,[[x+k*s*.62-s*.22,y],[x+k*s*.62,y-s*.22],[x+k*s*.62+s*.22,y],[x+k*s*.62,y+s*.22],[x+k*s*.62-s*.22,y]]);
    }
  } else if (index === 4) {
    for(const d of [-1,1]) {
      stroke(ctx,[[x,y],[x+d*s*.42,y-s*.36],[x+d*s*.98,y-s*.32],[x+d*s*.55,y+s*.13],[x,y]]);
    }
  } else {
    wings(ctx,x-s*.73,y+s*.17,s*.31);
    wings(ctx,x-s*.08,y-s*.08,s*.42);
    wings(ctx,x+s*.72,y-s*.36,s*.31);
  }
}

function patternMaterial(index, floor) {
  const canvas = document.createElement('canvas');
  canvas.width = floor ? 768 : 384;
  canvas.height = floor ? 768 : 96;
  const ctx = canvas.getContext('2d');
  const palette = palettes[index];
  ctx.strokeStyle = floor ? palette.floor : palette.wall;
  ctx.lineWidth = floor ? 2.5 : 3;
  ctx.lineCap = 'round';
  if (floor) {
    ctx.strokeRect(20,20,728,728);
    for(const n of [84,234,384,534,684]) {
      for(const edge of [42,726]) {
        motif(ctx,index,n,edge,27);
      }
    }
    if(index === 0 || index === 1 || index === 5) {
      ctx.globalAlpha = .5;
      motif(ctx,index,384,384,140);
    }
  } else {
    for(const x of [48,144,240,336]) motif(ctx,index,x,55,36);
    stroke(ctx,[[0,87],[384,87]]);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  return new T.MeshBasicMaterial({map,transparent:true,opacity:palette.alpha,depthWrite:false});
}

export function addRoomFinishes(scene, room, walls, index) {
  const floor = new T.Mesh(new T.PlaneGeometry(room.w-.45,room.d-.45),patternMaterial(index,true));
  floor.rotation.x = -Math.PI/2;
  floor.position.set(room.x,.008,room.z);
  scene.add(floor);

  const base = patternMaterial(index,false);
  const angle = {north:0,south:Math.PI,east:-Math.PI/2,west:Math.PI/2};
  for(const wall of walls) {
    const material = base.clone();
    material.map = base.map.clone();
    material.map.wrapS = T.RepeatWrapping;
    material.map.repeat.x = Math.max(1,Math.round(wall.length/2.3));
    material.map.needsUpdate = true;
    const stripe = new T.Mesh(new T.PlaneGeometry(wall.length-.025,.29),material);
    stripe.rotation.y = angle[wall.side];
    stripe.position.set(wall.x,4.09,wall.z);
    stripe.translateZ(.092);
    scene.add(stripe);
  }
}
