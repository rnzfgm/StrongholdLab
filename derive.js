import {Renderer,BaseTexture} from 'pixi.js'
import {TextureAtlas} from '@pixi-spine/base'
import {Spine,SkeletonBinary,SkeletonJson,AtlasAttachmentLoader} from '@pixi-spine/runtime-3.8'
const renderer=new Renderer({width:176,height:192,preserveDrawingBuffer:true,backgroundAlpha:0})
export async function derive(key){
 const u='/output/models/'+key
 const img=new Image()
 img.src=u+'.png'
 const [atlas,skel]=await Promise.all([fetch(u+'.atlas').then(r=>r.text()),fetch(u+'.skel').then(r=>r.arrayBuffer()).then(b=>new Uint8Array(b)),img.decode()])
 const base=BaseTexture.from(img)
 const tex=new TextureAtlas(atlas,(_,cb)=>cb(base))
 const loader=new AtlasAttachmentLoader(tex)
 const data=skel[0]===123?new SkeletonJson(loader).readSkeletonData(JSON.parse(new TextDecoder().decode(skel))):new SkeletonBinary(loader).readSkeletonData(skel)
 const obj=new Spine(data)
 obj.autoUpdate=false
 const anim=data.animations.find(t=>/^idle$/i.test(t.name))||data.animations.find(t=>/idle/i.test(t.name))||data.animations[0]
 obj.state.setAnimation(0,anim.name,true)
 obj.update(.15)
 obj.scale.set(.30)
 obj.position.set(88,169)
 renderer.render(obj)
 const pic=renderer.view.toDataURL()
 obj.destroy({children:true});base.destroy()
 return pic
}

