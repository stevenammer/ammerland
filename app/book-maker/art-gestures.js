
(function(root){
  "use strict";
  function distance(a,b){ return Math.hypot(b.x-a.x,b.y-a.y); }
  function angle(a,b){ return Math.atan2(b.y-a.y,b.x-a.x) * 180 / Math.PI; }
  function midpoint(a,b){ return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}; }
  function begin(points, transform){
    var a=points[0], b=points[1], mid=midpoint(a,b);
    return {distance:Math.max(1,distance(a,b)), angle:angle(a,b), mid:mid,
      x:transform.x,y:transform.y,scale:transform.scale,rotation:transform.rotation};
  }
  function update(points, start, frame){
    var a=points[0], b=points[1], mid=midpoint(a,b), rect=frame;
    return {
      x:Math.max(4,Math.min(96,start.x+(mid.x-start.mid.x)/rect.width*100)),
      y:Math.max(4,Math.min(96,start.y+(mid.y-start.mid.y)/rect.height*100)),
      scale:Math.max(.45,Math.min(3.2,start.scale*distance(a,b)/start.distance)),
      rotation:Math.round(start.rotation+angle(a,b)-start.angle)
    };
  }
  function css(t){ return "translate(-50%,-50%) rotate("+t.rotation+"deg) scale("+t.scale+") scaleX("+(t.flipX?-1:1)+") scaleY("+(t.flipY?-1:1)+")"; }
  var api={begin:begin,update:update,css:css};
  root.BookArtGestures=api;
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
