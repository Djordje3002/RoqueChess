'use strict'

// Turned profiles use [radius, height]. Models share one smooth, indexed mesh
// per silhouette and a material tag for the metal inlays, felt and recessed cuts.
function carvePieces(T, quality = 1) {
  const tau = Math.PI * 2
  const latheSegments = quality === 1 ? 96 : 32
  const shapes = {}
  let pos, norm, tag, indices, parts
  const start = () => { pos=[]; norm=[]; tag=[]; indices=[]; parts=[] }
  // Keep the full mesh for the board. Each component can also reuse its own
  // range of the index buffer, with the same origin, normals and materials.
  const section = (label, y) => parts.push({label,y,start:indices.length})
  function append(geometry, mat=0, at=[0,0,0], rotation=[0,0,0]){
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation))
    matrix.setPosition(...at)
    geometry.applyMatrix4(matrix)
    const v=geometry.getAttribute('position'), n=geometry.getAttribute('normal')
    const offset=pos.length/3
    for(let i=0;i<v.count;i++){
      pos.push(v.getX(i),v.getY(i),v.getZ(i))
      norm.push(n.getX(i),n.getY(i),n.getZ(i))
      tag.push(mat)
    }
    if(geometry.index){
      for(const i of geometry.index.array)indices.push(i+offset)
    }else for(let i=0;i<v.count;i++)indices.push(i+offset)
    geometry.dispose()
  }
  function finish(name){
    const geometry=new T.BufferGeometry()
    const bounds=new T.Box3().setFromArray(pos)
    const h=bounds.max.y-bounds.min.y
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
    geometry.setAttribute('finish',new T.Float32BufferAttribute(tag,1))
    geometry.setIndex(indices)
    geometry.translate(0,-bounds.min.y-h/2,0)
    geometry.computeBoundingSphere()
    const sections=quality===1 ? parts.map(({label,y,start},i)=>{
      const shape=new T.BufferGeometry()
      for(const [key,attribute] of Object.entries(geometry.attributes))shape.setAttribute(key,attribute)
      shape.setIndex(indices.slice(start,parts[i+1]?.start))
      shape.boundingSphere=geometry.boundingSphere
      return {geometry:shape,label,center:y-bounds.min.y-h/2}
    }) : []
    shapes[name]={geometry,h,sections}
    start()
  }
  function turn(points,mat=0,angle=0,arc=tau) {
    const path=points.map(p=>new T.Vector2(...p))
    append(new T.LatheGeometry(path, Math.max(7,Math.round(latheSegments*arc/tau)),angle,arc),mat)
  }
  function bead(r,y,thickness,mat=1){
    append(new T.TorusGeometry(r,thickness,quality===1?12:6,latheSegments),mat,[0,y,0],[Math.PI/2,0,0])
  }
  function ball(x,y,z,w,h=w,d=w,mat=0,rot=[0,0,0]){
    const n=quality===1?32:14
    append(new T.SphereGeometry(1,n,n*.75|0).scale(w,h,d),mat,[x,y,z],rot)
  }
  function band(rad,y,h,mat=1){
    turn([[rad-.02,y],[rad,y],[rad+.009,y+.009],[rad+.009,y+h-.009],[rad,y+h],[rad-.02,y+h]],mat)
  }
  function foot(){
    section('Felt pad',.033)
    turn([[0,0],[.821,0],[.84,.016],[.84,.052],[.82,.065],[0,.065]],2)
    section('Base',.405)
    turn([[0,.039],[.75,.039],[.85,.041],[.88,.047],[.91,.07],[.92,.09],[.92,.158],[.91,.176],[.876,.19],
      [.875,.24],[.915,.253],[.941,.279],[.956,.323],[.957,.371],[.936,.419],[.89,.454],
      [.815,.47],[.8,.493],[.82,.52],[.832,.557],[.818,.597],[.787,.626],[.738,.642],
      [.69,.675],[.657,.709],[.641,.74],[.636,.768],[.607,.789],[.52,.8],[0,.8]])
    band(.895,.182,.067)
    bead(.91,.174,.009);bead(.915,.252,.008)
    bead(.805,.487,.01)
    bead(.639,.744,.019)
    // Machined brass sockets are hidden under the stem when assembled.
    if(quality)turn([[.34,.79],[.34,.806],[.298,.812],[.28,.794]],1)
  }
  function body(y,neck=.318){
    section('Stem',.5*(.82+y))
    const points=[[0,.757],[.63,.757],[.633,.785],[.62,.805],[.57,.831]]
    for(let i=0;i<=24;i++){
      const t=i/24
      const r=neck+(.55-neck)*(1-t)**3.2+(.071*t**7)
      points.push([r,.835+t*(y-.835)])
    }
    points.push([.42,y+.026],[.475,y+.05],[.489,y+.076],[.491,y+.103],[.46,y+.122],[.415,y+.14],[0,y+.141])
    turn(points)
    bead(.439,y+.152,.021)
    section('Collar',y+.278)
    turn([[0,y+.155],[.40,y+.155],[.425,y+.165],[.525,y+.182],[.602,y+.205],[.628,y+.235],[.63,y+.273],[.606,y+.302],
      [.54,y+.323],[.425,y+.34],[.404,y+.362],[.402,y+.427],[0,y+.434]])
    band(.412,y+.35,.048)
  }
  function extrude(shape,depth,bevel,at,rot=[0,0,0],mat=0){
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:quality===1?5:2,curveSegments:10})
    g.translate(0,0,-depth/2)
    append(g,mat,at,rot)
  }
  function polygon(points){
    const s=new T.Shape()
    points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y))
    s.closePath()
    return s
  }
  start()
  foot(); body(2.33)
  section('Crown',3.22)
  turn([[0,2.723],[.375,2.723],[.394,2.765],[.412,2.798],[.414,2.844],[.375,2.887],[.367,2.936],
    [.378,2.99],[.413,3.10],[.461,3.215],[.519,3.313],[.559,3.363],[.58,3.41],[.577,3.46],
    [.55,3.485],[.48,3.5],[.475,3.55],[.498,3.568],[.507,3.596],[.494,3.628],[.462,3.653],
    [.391,3.668],[.352,3.7],[.31,3.754],[.247,3.795],[.158,3.818],[.112,3.822],[0,3.822]])
  band(.50,3.497,.069); bead(.563,3.395,.015)
  bead(.392,2.854,.014)
  turn([[.12,3.797],[.16,3.82],[.169,3.86],[.122,3.896],[0,3.9]],1)
  section('Cross',4.3)
  const cross=polygon([[-.103,0],[.103,0],[.073,.324],[.34,.299],[.34,.511],[.073,.491],[.108,.77],[-.108,.77],[-.073,.491],[-.34,.511],[-.34,.299],[-.073,.324]])
  extrude(cross,.116,.035,[0,3.86,0])
  finish('king')

  foot();body(2.19,.29)
  section('Head',2.87)
  turn([[0,2.59],[.361,2.59],[.413,2.625],[.424,2.672],[.386,2.716],[.36,2.75],[.355,2.81],[.376,2.91],[.441,3.055],[.486,3.115],[.48,3.2],[.44,3.255],[.37,3.31],[.28,3.365],[.176,3.398],[0,3.408]])
  band(.464,3.071,.074);bead(.389,2.71,.018)
  section('Coronet',3.50)
  const teeth=10
  // Ruffled, hollow crown with a continuous curved rim.
  const p=[],ix=[],steps=quality===1?240:100
  for(let i=0;i<=steps;i++){
    const a=tau*i/steps
    const scallop=(1-(.5-.5*Math.cos(teeth*a))**.36)**1.24
    const top=3.36+.388*scallop,r=.549+.121*scallop
    const profile=[[.438,3.123],[.482,3.15],[r-.003,top-.025],[r,top],[r-.018,top+.017],[r-.048,top],[r-.064,top-.022],[.382,3.17]]
    for(let j=0;j<8;j++){
      p.push(Math.sin(a)*profile[j][0],profile[j][1],Math.cos(a)*profile[j][0])
      if(i&&j){const q=i*8+j;ix.push(q-9,q-1,q,q-9,q,q-8)}
    }
  }
  const crown=new T.BufferGeometry()
  crown.setAttribute('position',new T.Float32BufferAttribute(p,3)); crown.setIndex(ix); crown.computeVertexNormals()
  append(crown)
  for(let i=0;i<teeth;i++){
    const a=tau*i/teeth
    ball(Math.sin(a)*.649,3.733,Math.cos(a)*.649,.069,.069,.069,1)
  }
  ball(0,3.375,0,.327,.363,.327);ball(0,3.793,0,.131,.131,.131,1)
  finish('queen')

  foot();body(1.96,.284)
  turn([[0,2.33],[.362,2.33],[.398,2.382],[.42,2.424],[.41,2.465],[.346,2.51],[0,2.52]])
  section('Mitre',2.91)
  // The diagonal opening is carved through both sides in the surface shader.
  turn([[0,2.457],[.233,2.457],[.33,2.482],[.384,2.526],[.44,2.595],[.481,2.678],[.501,2.78],[.493,2.876],[.452,2.981],[.386,3.086],[.286,3.217],[.193,3.349],[.114,3.47],[.075,3.527],[0,3.53]],3)
  bead(.383,2.483,.018)
  section('Finial',3.56)
  ball(0,3.548,0,.129,.135,.129,1)
  finish('bishop')

  foot()
  section('Tower',1.5)
  turn([[0,.76],[.61,.76],[.65,.81],[.64,.864],[.59,.91],[.567,.955],[.542,1.13],[.519,1.42],[.498,1.86],[.506,2.053],[.546,2.117],
    [.646,2.168],[.704,2.195],[.726,2.243],[.716,2.285],[.671,2.313],[0,2.313]])
  bead(.61,.894,.022);band(.692,2.306,.071)
  section('Parapet',2.49)
  turn([[0,2.36],[.668,2.36],[.733,2.406],[.743,2.464],[.743,2.623],[.72,2.649],[.577,2.651],[.55,2.627],[.55,2.53],[0,2.53]])
  bead(.718,2.4,.012)
  section('Battlements',2.80)
  for(let i=0;i<6;i++){
    const merlon=new T.Shape()
    merlon.absarc(0,0,.718,-.344,.344,false)
    merlon.absarc(0,0,.575,.344,-.344,true)
    merlon.closePath()
    extrude(merlon,.349,.026,[0,2.783,0],[-Math.PI/2,0,tau*i/6])
  }
  finish('rook')
  foot();body(1.368,.285)
  section('Head',2.19)
  ball(0,2.193,0,.563)
  finish('pawn')
  foot()
  section('Plinth',.87)
  turn([[0,.766],[.61,.766],[.681,.798],[.693,.86],[.66,.918],[.571,.974],[0,.99]])
  bead(.679,.887,.018)
  section('Horse',2.31)
  // Loft oval cross sections along the neck and muzzle. Last component
  // is the fore/aft slope of the section, used to shape the horse's jaw.
  function loft(keys,mat=0,z=0){
    const points=[], idx=[], sections=quality===1?48:20
    const sides=quality===1?48:20
    const curves=[0,1].map(k=>new T.CatmullRomCurve3(keys.map(row=>new T.Vector3(...(k?[row[3],row[4]||0,0]:row.slice(0,3)))),false,'catmullrom',.42))
    for(let j=0;j<=sections;j++){
      const {x,y,z:r}=curves[0].getPoint(j/sections),{x:wide,y:slope}=curves[1].getPoint(j/sections)
      for(let i=0;i<sides;i++){
        const a=tau*i/sides,c=Math.cos(a)
        points.push(x+r*c,y+slope*c,z+wide*Math.sin(a))
        const k=j*sides+i,n=j*sides+(i+1)%sides
        if(j)idx.push(k-sides,k,n,n,n-sides,k-sides)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(idx);geo.computeVertexNormals()
    append(geo,mat)
  }
  loft([[0,.91,0,0],[0,.91,.545,.47],[.028,1.074,.581,.506],[.18,1.455,.508,.386],[.319,1.94,.364,.288],[.283,2.307,.361,.269],[.078,2.706,.45,.319],[-.079,2.942,.407,.277],[-.15,3.078,.224,.127],[-.15,3.15,0,0]])
  loft([[-.929,1.885,0,0],[-.925,1.954,.17,.122,-.05],[-.926,2.058,.246,.184,-.083],[-.86,2.229,.253,.186,-.095],[-.633,2.443,.326,.189,-.113],[-.422,2.578,.406,.241,-.112],[-.277,2.765,.421,.293,-.018],[-.225,2.949,.317,.253,.02],[-.15,3.073,.181,.132],[-.15,3.1,0,0]])
  loft([[-.264,2.2,0,0],[-.297,2.27,.19,.172],[-.248,2.404,.303,.269],[-.192,2.644,.337,.321],[-.18,2.79,.25,.245],[-.189,2.9,0,0]])
  function stroke(path,diam,mat=0){
    const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
    append(new T.TubeGeometry(curve,quality===1?21:10,diam,quality===1?9:5,false),mat)
  }
  for (const d of [-1,1]){
    loft([[-.08,2.85,.065,.062],[-.09,3.052,.139,.09],[-.071,3.189,.119,.082],[-.009,3.397,.041,.028],[.034,3.47,0,0]],0,d*.153)
    ball(-.518,2.752,d*.233,.104,.058,.03,2,[0,0,.25])
    ball(-.535,2.749,d*.255,.049,.038,.023,1)
    stroke([[-.641,2.744,d*.16],[-.551,2.834,d*.236],[-.425,2.847,d*.26],[-.32,2.82,d*.269]],.026)
    ball(-1.022,2.209,d*.165,.068,.036,.023,2,[0,0,.54])
    stroke([[-1.149,2.063,d*.055],[-1.037,2.027,d*.148],[-.942,2.013,d*.171],[-.826,2.058,d*.167]],.014,2)
    stroke([[.367,1.028,d*.334],[.56,1.444,d*.257],[.561,1.872,d*.18],[.422,2.353,d*.231],[.221,2.651,d*.233]],.042)
  }
  // Swept mane with overlapping carved ridges.
  const ridge=new T.CatmullRomCurve3([[.021,3.133,0],[.39,2.959,0],[.694,2.578,0],[.835,2.08,0],[.819,1.545,0],[.649,1.072,0]].map(v=>new T.Vector3(...v)))
  for(let j=0;j<13;j++){
    const a=ridge.getPoint(j/13),b=ridge.getPoint((j+1)/13)
    const dx=b.x-a.x,dy=b.y-a.y
    const w=Math.hypot(dx,dy),nx=-dy/w,ny=dx/w
    const outline=polygon([[a.x-nx*.32,a.y-ny*.32],[a.x-nx*.064,a.y-ny*.064],[b.x+nx*.025,b.y+ny*.025],[b.x+dx*.08-nx*.31,b.y+dy*.08-ny*.31]])
    extrude(outline,.17+j*.004,.033,[0,0,0])
  }
  finish('knight')
  return shapes
}
