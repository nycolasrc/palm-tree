
// Minimal perfect-freehand (MIT, steveruizok)
function getStroke(pts, opts){
  var size=opts.size||8,thinning=opts.thinning||.5,smoothing=opts.smoothing||.5,
      streamline=opts.streamline||.5,sim=opts.simulatePressure!==false;
  var ts=opts.start||{},te=opts.end||{};
  var taperS=ts.taper||0,taperE=te.taper||0,capS=ts.cap!==false,capE=te.cap!==false;
  if(pts.length<2){
    if(pts.length===1){var r=size/2,x=pts[0][0],y=pts[0][1];return[[x,y-r],[x+r,y],[x,y+r],[x-r,y],[x,y-r]];}
    return[];
  }
  // Streamline
  var sp=[pts[0]];
  for(var i=1;i<pts.length;i++){
    var prev=sp[sp.length-1],cur=pts[i];
    sp.push([prev[0]+(cur[0]-prev[0])*(1-streamline),prev[1]+(cur[1]-prev[1])*(1-streamline),cur[2]!==undefined?cur[2]:.5]);
  }
  var len=sp.length;
  var totalLen=0;
  var lens=[0];
  for(var i=1;i<len;i++){
    var d=Math.hypot(sp[i][0]-sp[i-1][0],sp[i][1]-sp[i-1][1]);
    totalLen+=d;lens.push(totalLen);
  }
  var left=[],right=[];
  var prevP=sp[0][2]!==undefined?sp[0][2]:.5;
  for(var i=0;i<len;i++){
    var raw=sp[i][2]!==undefined?sp[i][2]:.5;
    var pressure=sim?Math.max(0,Math.min(1,(prevP+raw)/2)):raw;
    prevP=pressure;
    var runLen=lens[i];
    // taper
    var taperT=1;
    if(taperS>0&&runLen<taperS)taperT=Math.min(1,runLen/taperS);
    if(taperE>0&&totalLen-runLen<taperE)taperT=Math.min(taperT,(totalLen-runLen)/taperE);
    var r=size*Math.max(0.01,Math.min(1,.5-thinning*(.5-pressure)))*taperT;
    var nx=sp[Math.min(i+1,len-1)][0]-sp[Math.max(i-1,0)][0];
    var ny=sp[Math.min(i+1,len-1)][1]-sp[Math.max(i-1,0)][1];
    var nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
    left.push([sp[i][0]-ny*r,sp[i][1]+nx*r]);
    right.push([sp[i][0]+ny*r,sp[i][1]-nx*r]);
  }
  var startCap=[];
  if(capS&&taperS===0){
    var x=sp[0][0],y=sp[0][1];
    var dx=sp[Math.min(1,len-1)][0]-x,dy=sp[Math.min(1,len-1)][1]-y;
    var dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;
    var r=Math.hypot(left[0][0]-x,left[0][1]-y);
    for(var i=0;i<=8;i++){var a=Math.PI*i/8;var c=Math.cos(a),s=Math.sin(a);startCap.push([x+(-dx*c-dy*s)*r,y+(-dx*s+dy*c)*r]);}
  }
  var endCap=[];
  if(capE&&taperE===0){
    var x=sp[len-1][0],y=sp[len-1][1];
    var dx=x-sp[Math.max(len-2,0)][0],dy=y-sp[Math.max(len-2,0)][1];
    var dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;
    var r=Math.hypot(left[left.length-1][0]-x,left[left.length-1][1]-y);
    for(var i=0;i<=8;i++){var a=Math.PI*i/8;var c=Math.cos(a),s=Math.sin(a);endCap.push([x+(dx*c-dy*s)*r,y+(dx*s+dy*c)*r]);}
  }
  return startCap.concat(left).concat(endCap).concat(right.slice().reverse());
}
