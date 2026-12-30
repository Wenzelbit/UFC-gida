// Whole painted cels, advanced by distance. No runtime limb reconstruction.
const walkFrame=(()=>{
  const cycles=new Map();
  function frameFor(p){
    const phase=Math.floor(p.gait*4)%4;
    return cycles.get(p.id)[phase];
  }
  frameFor.setPoses=(id,images)=>{
    cycles.set(id,images.map((img,j)=>{
      const frame=canvas(224,220),o=frame.getContext("2d");
      const w=Math.round(img.width*220/img.height);
      o.imageSmoothingEnabled=false;
      o.drawImage(img,Math.round(112-w/2),0,w,220);
      return {frame,x:0,y:0,shoes:id===1?[
        [[-55,-9],[55,-9]],[[-51,-27],[33,-8]],[[-21,-16],[11,-7]],[[-63,-9],[59,-18]]
      ][j]:null};
    }));
  };
  frameFor.load=sheets=>{
    const groups=[[0,1,2,3,4],[7,8,9,10],[11,12,13,14],[15,16,17,18]];
    sheets.forEach((sheet,n)=>{
      const ids=groups[n],frames=splitSheet(sheet,[[0,339,680,1024],
        n?[0,379,764,1145,1536]:[0,308,612,916,1221,1536]]);
      ids.forEach((id,j)=>frameFor.setPoses(id,[sprites[id][0],...frames.slice(j*3,j*3+3)]));
    });
  };
  return frameFor;
})();
