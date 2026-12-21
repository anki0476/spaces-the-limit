import * as T from 'three'
import {pi} from 'studio'
import {model} from 'hardware'
import {sides,steel,ink,chalk,white,flame,windowBlue,seam,lamp} from 'forms'
import {block,base,grid,wall} from 'civic'

export function transit(g,root){
  const level=2.697
  // Continuous racetrack. Cars follow the same arc-length parameter as the rails.
  const path=new T.CurvePath(),v=(a,b)=>new T.Vector3(a,0,b)
  function straight(x,z,X,Z){path.add(new T.LineCurve3(v(x,z),v(X,Z)))}
  function turn(x,z,m,n,X,Z){path.add(new T.QuadraticBezierCurve3(v(x,z),v(m,n),v(X,Z)))}
  straight(19.44,-28.6,19.44,12.55)
  turn(19.44,12.55,19.44,15.38,16.61,15.38)
  straight(16.61,15.38,-10.06,15.38)
  turn(-10.06,15.38,-12.761,15.38,-12.761,12.679)
  straight(-12.761,12.679,-12.761,9.79)
  turn(-12.761,9.79,-12.761,7.32,-14.302,7.32)
  straight(-14.302,7.32,-14.302,-30.51)
  turn(-14.302,-30.51,-14.302,-33.08,-12.1,-33.08)
  straight(-12.1,-33.08,15.19,-33.08)
  turn(15.19,-33.08,19.44,-33.08,19.44,-28.6)
  const length=path.getLength(),at=t=>path.getPoint(((t/length)%1+1)%1)
  let last=at(0)
  for(let n=1;n<=248;n++){
    const next=at(length*n/248),dist=next.distanceTo(last)
    const p=g.at((last.x+next.x)/2,level,(last.z+next.z)/2,Math.atan2(next.x-last.x,next.z-last.z))
    block(p,.583,.163,dist+.044,seam,0,-.092,0)
    block(p,.723,.071,dist+.066,chalk,0,-.01,0)
    for(const k of sides)block(p,.052,.061,dist+.031,ink,k*.194,.045,0)
    if(n%5===0 && !(last.x>7.36 && last.x<11.23) && !(last.x>3.17 && last.x<7.1 && last.z<-23)){
      block(p,.296,level-base+.6,.316,wall,0,-(level-base+.654)*.5,0)
      block(p,.54,.238,.472,steel,0,-.226,0)
    }
    last=next
  }
  const stop=g.at(19.44,level,6.51)
  for(const s of sides){
    // Two boarding platforms leave the running rails exposed through the station.
    block(stop,.686,.212,5.69,chalk,s*.646,.054,0)
    block(stop,.665,.035,5.677,wall,s*.637,.17,0)
    block(stop,.042,.012,5.628,0xffbb4e,s*.387,.193,0)
    block(stop,.041,.047,5.681,steel,s*.961,.511,0)
    block(stop,.031,.036,5.681,steel,s*.961,.35,0)
    for(const k of sides){
      block(stop,.037,.335,.038,steel,s*.961,.35,k*2.814)
      block(stop,.826,.112,.094,ink,s*.492,.842,k*2.593)
      block(stop,.53,.044,.111,lamp,s*.467,.845,k*2.593)
      block(stop,.117,.128,.124,flame,s*.815,.802,k*2.593)
    }
    for(let i=-2;i<=2;i++)block(stop,.08,.997,.094,seam,.815*s,.543,i*1.288)
    stop.box(1.126,.069,5.815,0x89bbc5,s*.479,1.054,0,{rz:-s*.329,r:0})
    for(let j=-2;j<=2;j++)stop.box(1.116,.08,.071,white,s*.474,1.078,j*1.343,{rz:-s*.329,r:0})
  }
  const cars=[]
  for(let j=0;j<2;j++)for(let i=0;i<4;i++){
    const body=model(root,c=>{
      block(c,.424,.175,1.359,steel,0,.15,0)
      c.box(.511,.414,1.459,chalk,0,.347,0,{r:.117})
      c.box(.525,.194,1.463,windowBlue,0,.373,0,{r:.078})
      block(c,.514,.045,1.21,j?flame:0x21bbba,0,.251,0)
      for(const k of sides)for(let n=-1;n<=1;n++)block(c,.027,.178,.049,white,k*.259,.374,n*.338)
      if(!i)for(const k of sides)block(c,.084,.043,.055,lamp,k*.13,.252,.698)
    })
    cars.push({body,offset:18+j*length*.535-i*1.51})
  }
  return t=>{
    for(const {body,offset} of cars){
      const d=t*1.247+offset,a=at(d-.531),b=at(d+.531),[x,z]=grid((a.x+b.x)*.5,(a.z+b.z)*.5)
      body.position.set(x,level+.066,z)
      body.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)-pi/4
    }
  }
}
