'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')

// Load the scripts as the same browser globals used by index.html.
const scope=vm.createContext({console,TextDecoder,TextEncoder,URL})
for(const file of ['three.min.js','pieces.js','rules.js']){
  vm.runInContext(readFileSync(join(__dirname,file),'utf8'),scope,{filename:file})
}
const {repertoire,movesFor,lines,buildFrames,algebraic,indexOfSquare,carvePieces,THREE}=
  vm.runInContext('({repertoire,movesFor,lines,buildFrames,algebraic,indexOfSquare,carvePieces,THREE})',scope)

test('All 24,576 empty-board origin and destination combinations',()=>{
  for(const {id,file,demo} of repertoire){
    assert.ok(movesFor(id,indexOfSquare(file)).includes(indexOfSquare(demo)))
    for(let from=0;from<64;from++){
      assert.equal(indexOfSquare(algebraic(from)),from)
      const targets=movesFor(id,from)
      const allowed=new Set(targets)
      assert.equal(allowed.size,targets.length)
      for(const q of allowed)assert.ok(q>=0 && q<64)
      for(let to=0;to<64;to++){
        const x=Math.abs(from%8-to%8)
        const y=Math.abs((from>>3)-(to>>3))
        const straight=x*y===0
        const diagonal=x===y
        const expected={
          king:Math.max(x,y)===1,
          queen:straight||diagonal,
          rook:straight,
          bishop:diagonal,
          knight:x*y===2,
          pawn:to-from===8||((from>>3)===1&&to-from===16)
        }
        assert.equal(allowed.has(to),from!==to && expected[id],
          id+' '+algebraic(from)+' to '+algebraic(to))
      }
    }
  }
})
test('All four opening timelines retain identities through capture and castling',()=>{
  let plies=0,captures=0,castles=0
  for(const line of lines){
    const frames=buildFrames(line)
    const moves=line.moves.split(' ')
    assert.equal(line.notation.split(' ').length,moves.length)
    assert.equal(frames.length,moves.length+1)
    moves.forEach((move,ply)=>{
      const before=frames[ply],after=frames[ply+1]
      const from=indexOfSquare(move),to=indexOfSquare(move.slice(2))
      const actor=before.findIndex(p=>p.q===from)
      const target=before.findIndex(p=>p.q===to)
      assert.ok(actor>=0)
      assert.equal(actor>>4,ply%2)
      assert.equal(after[actor].q,to)
      if(target!==-1){
        assert.notEqual(target>>4,actor>>4)
        assert.equal(after[target].q,-1)
        captures++
      }
      if(before[actor].name==='king' && Math.abs(to-from)===2){
        const rook=before.findIndex(p=>p.q===from+3)
        assert.equal(before[rook].name,'rook')
        assert.equal(after[rook].q,from+1)
        castles++
      }
      const occupied=after.map(p=>p.q).filter(q=>q!==-1)
      assert.equal(new Set(occupied).size,occupied.length)
      plies++
    })
  }
  assert.deepEqual([plies,captures,castles],[42,4,2])
})
test('The labeled sections reconstruct each full model exactly',()=>{
  for(const quality of [0,1]){
    const collection=carvePieces(THREE,quality)
    for(const {id} of repertoire){
      const {geometry,h,sections}=collection[id]
      assert.ok(h>0 && Number.isFinite(h))
      for(const attribute of Object.values(geometry.attributes)){
        assert.ok(attribute.array.every(Number.isFinite))
      }
      if(!quality)continue
      assert.ok(sections.length>=4)
      let offset=0
      for(const part of sections){
        assert.ok(part.label && Math.abs(part.center)<=h/2)
        assert.equal(part.geometry.attributes.position,geometry.attributes.position)
        const indices=part.geometry.index.array
        assert.ok(indices.length && indices.every((v,i)=>v===geometry.index.array[offset+i]))
        offset+=indices.length
      }
      assert.equal(offset,geometry.index.count)
    }
  }
})
