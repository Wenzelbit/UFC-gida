// One job per worker. Hand the prepared sheet to the renderer by transfer,
// so the frame loop never has to read back a full-sized graphics surface.
const curves=new Map();
let surface;
self.onmessage=async({data:{url,haze}})=>{
  let source;
  try{
    const response=await fetch(url);
    if(!response.ok)throw Error("Sheet unavailable");
    source=await createImageBitmap(await response.blob());
    const {width:w,height:h}=source;
    if(!surface||surface.width!==w||surface.height!==h)surface=new OffscreenCanvas(w,h);
    const c=surface.getContext("2d",{willReadFrequently:true});
    // transferToImageBitmap replaces the drawing buffer with a blank one.
    c.drawImage(source,0,0);
    source.close();source=null;
    const pixels=c.getImageData(0,0,w,h),rgba=pixels.data;
    let curve=curves.get(haze);
    if(!curve){
      curve=Uint8ClampedArray.from({length:256},(_,a)=>(a-haze)*255/(255-haze));
      curves.set(haze,curve);
    }
    for(let i=3;i<rgba.length;i+=4)rgba[i]=curve[rgba[i]];
    c.putImageData(pixels,0,0);
    const bitmap=surface.transferToImageBitmap();
    self.postMessage(bitmap,[bitmap]);
  }catch{
    self.postMessage(null);
  }finally{source?.close();}
};
