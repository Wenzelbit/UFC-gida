// Whole painted cels, advanced by distance. No runtime limb reconstruction.
const walkFrame=(()=>{
  const cycles=new Map(),retreat=new Map();
  // Boot contact → weight transfer → feet together → open stance.
  const shuffle=[0,1,2,1];
  frameFor.retreat=sheets=>{
    for(const [group,sheet] of sheets.entries()){
      const edges=(size,n)=>Array.from({length:n+1},(_,i)=>Math.round(i*size/n));
      const rows=group===4?6:5;
      const poses=splitSheet(sheet,[edges(sheet.width,3),edges(sheet.height,rows)]);
      for(let j=0;j<rows;j++){
        const id=group*5+j,frames=poses.slice(j*3,j*3+3);
        frameFor.setPoses(id,frames,retreat);
      }
    }
  };
  function frameFor(p){
    const back=p.walk*p.dir<0;
    if((back&&![17,19,24].includes(p.id)) || p.id===6){
      const t=back?1-p.gait:p.gait;
      return retreat.get(p.id)[shuffle[Math.floor(t*4)%4]];
    }
    const phase=Math.floor(p.gait*4)%4;
    return cycles.get(p.id)[phase];
  }
  frameFor.setPoses=(id,images,target=cycles)=>{
    target.set(id,images.map((img,j)=>{
      const frame=canvas(320,220),o=frame.getContext("2d");
      const w=Math.round(img.width*220/img.height);
      o.imageSmoothingEnabled=false;
      o.drawImage(img,Math.round(160-w/2),0,w,220);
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
