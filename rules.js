'use strict'

const repertoire = [
  {id:'king',name:'King',info:'One square in any direction. The one piece you must protect at all costs.',detail:'Step onto a neighboring square that isn’t under attack. In this empty-board study, every square around the king is safe.',file:'e4',demo:'f5',value:'Royal',start:'e1',tint:['#ff8353','#d83922','#83191a']},
  {id:'queen',name:'Queen',info:'The most powerful piece. It glides along ranks, files and diagonals.',detail:'Slide along a straight or diagonal line, as far as the board allows. In a game, the first piece in your path stops the slide.',file:'d4',demo:'h8',value:'9 points',start:'d1',tint:['#db7e9f','#a92956','#490e32']},
  {id:'knight',name:'Knight',info:'A leap in an L shape. The only piece that can jump over the others.',detail:'Move two squares along one axis and one across it. The knight jumps over intervening pieces and lands on the opposite color.',file:'d4',demo:'f5',value:'3 points',start:'b1, g1',tint:['#83b7cf','#295a91','#0d244f']},
  {id:'bishop',name:'Bishop',info:'A diagonal specialist, bound to one color for the entire game.',detail:'Trace an open diagonal in either direction. A bishop starting on a dark square will always finish on a dark square.',file:'d4',demo:'a7',value:'3 points',start:'c1, f1',tint:['#88b89e','#276b59','#10352f']},
  {id:'rook',name:'Rook',info:'A tower of straight lines. It commands every open rank and file.',detail:'Travel across a rank or along a file. Rooks cannot turn a corner or pass through other pieces in a single move.',file:'d4',demo:'d8',value:'5 points',start:'a1, h1',tint:['#f5bb61','#c06920','#672d14']},
  {id:'pawn',name:'Pawn',info:'A quiet first step. Reach the far side to become a more powerful piece.',detail:'This white pawn can open with one or two steps. After that it moves one step forward. It captures diagonally and promotes on the eighth rank.',file:'e2',demo:'e4',value:'1 point',start:'a2–h2',tint:['#b39cdc','#785292','#341a51']}
]
const indexOfSquare = name => 'abcdefgh'.indexOf(name[0])+(Number(name[1])-1)*8
const algebraic = q => 'abcdefgh'[q%8]+(1+(q>>3))
function movesFor(type,q){
  const out=[],x=q%8,y=q>>3
  function ray(dx,dy,max){
    for(let step=1;step<=max;step++){
      const a=x+step*dx,b=y+step*dy
      if(a<0||a>7||b<0||b>7)break
      out.push(a+b*8)
    }
  }
  if(type==='pawn')ray(0,1,y===1?2:1)
  else for(const f of [-1,1])for(const g of [-1,1]){
    if(type==='knight'){ray(f,g*2,1);ray(2*f,g,1);continue}
    if(type!=='rook')ray(f,g,type==='king'?1:7)
  }
  if(['rook','queen','king'].includes(type))for(const d of [-1,1]){
    ray(d,0,type==='king'?1:7);ray(0,d,type==='king'?1:7)
  }
  return out
}
const lines=[
  {title:'Ruy Lopez',text:'White develops the bishop with pressure on the knight guarding e5. Watch the bishop retreat and the king castle.',moves:'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7',notation:'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'},
  {title:'Sicilian Defense',text:'Black challenges the center from the flank. The exchange on d4 opens the c-file for Black and gives White quick development.',moves:'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6',notation:'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'},
  {title:'Queen’s Gambit',text:'White offers the c-pawn for influence in the center. In this accepted line the light-squared bishop eventually recaptures it.',moves:'d2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5',notation:'d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5'},
  {title:'King’s Indian',text:'Black develops the bishop on g7 and allows White to build a broad center before challenging it with the e-pawn.',moves:'d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5',notation:'d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5'}
]
function buildFrames(line){
  const home=['rook','knight','bishop','queen','king','bishop','knight','rook']
  // Stable piece indices let castling and captures play in both directions.
  let position=Array.from({length:32},(_,i)=>({
    name:i%16<8?home[i%8]:'pawn',q:i%8+[0,8,56,48][i>>3]
  }))
  const frames=[position]
  for(const ply of line.moves.split(' ')){
    const from=indexOfSquare(ply),to=indexOfSquare(ply.slice(2))
    const piece=position.find(p=>p.q===from)
    if(!piece)throw Error('Missing piece for '+ply)
    const castle=piece.name==='king'&&to-from===2
    position=position.map(p=>{
      if(p===piece)return {...p,q:to}
      if(p.q===to)return {...p,q:-1}
      if(castle&&p.q===from+3)return {...p,q:from+1}
      return p
    })
    frames.push(position)
  }
  return frames
}
