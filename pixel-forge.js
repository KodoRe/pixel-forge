/* ============================================================================
   pixel-forge.js — Extended pixel-art sprite engine.
   Superset of pixel-sprite.js (Neo's PixelSprite engine).
   Adds: humanoid/animal/item/tile/icon/particle/tree/building generators,
   Animator, Spritesheet, Palette tools, Layer compositing, Node.js support.
   window.PixelSprite aliased for full backward compatibility.
   MIT License — KodoRe/pixel-forge
   ============================================================================ */
(function(root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    var nc; try { nc = require('canvas'); } catch(e) {}
    module.exports = factory(nc || null);
  } else {
    root.PixelForge = factory(null);
    root.PixelSprite = root.PixelForge;
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function(nodeCanvas) {
  'use strict';

  /* ---- canvas factory (browser or Node via 'canvas' package) ---- */
  function makeCanvas(w, h) {
    var c = nodeCanvas ? nodeCanvas.createCanvas(w, h) : document.createElement('canvas');
    c.width = w; c.height = h; return c;
  }

  /* ---- color parsing: #rgb #rgba #rrggbb #rrggbbaa -> [r,g,b,a] ---- */
  function parseColor(hex) {
    if (Array.isArray(hex)) return hex;
    if (typeof hex !== 'string') return [0,0,0,0];
    var s = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    if (s.length === 3 || s.length === 4) {
      var r=parseInt(s[0]+s[0],16),g=parseInt(s[1]+s[1],16),b=parseInt(s[2]+s[2],16);
      return [r,g,b, s.length===4 ? parseInt(s[3]+s[3],16) : 255];
    }
    if (s.length === 6 || s.length === 8) {
      var r2=parseInt(s.slice(0,2),16),g2=parseInt(s.slice(2,4),16),b2=parseInt(s.slice(4,6),16);
      return [r2,g2,b2, s.length===8 ? parseInt(s.slice(6,8),16) : 255];
    }
    return [0,0,0,0];
  }

  /* ---- RLE codec ---- */
  function rleDecode(str, res) {
    var out=new Array(res*res),k=0,toks=String(str).split(',');
    for(var t=0;t<toks.length;t++){
      var tok=toks[t]; if(!tok) continue;
      var star=tok.indexOf('*');
      if(star>=0){var c=parseInt(tok.slice(0,star),10),idx=parseInt(tok.slice(star+1),10);
        for(var j=0;j<c&&k<out.length;j++) out[k++]=idx;
      } else { if(k<out.length) out[k++]=parseInt(tok,10); }
    }
    while(k<res*res) out[k++]=0; return out;
  }
  function rleEncode(grid) {
    var parts=[],i=0,n=grid.length;
    while(i<n){var v=grid[i],c=1;while(i+c<n&&grid[i+c]===v)c++;
      parts.push(c>1?c+'*'+v:''+v);i+=c;}
    return parts.join(',');
  }

  /* ---- grid drawing primitives ---- */
  function setPixel(g,N,x,y,idx){if(x>=0&&y>=0&&x<N&&y<N)g[y*N+x]=idx;}
  function fillRect(g,N,x,y,w,h,idx){
    for(var fy=y;fy<y+h;fy++) for(var fx=x;fx<x+w;fx++) setPixel(g,N,fx,fy,idx);}
  function fillCircle(g,N,cx,cy,r,idx){
    var r2=r*r;
    for(var fy=Math.floor(cy-r);fy<=Math.ceil(cy+r);fy++)
      for(var fx=Math.floor(cx-r);fx<=Math.ceil(cx+r);fx++)
        if((fx-cx)*(fx-cx)+(fy-cy)*(fy-cy)<=r2) setPixel(g,N,fx,fy,idx);}
  function fillEllipse(g,N,cx,cy,rx,ry,idx){
    for(var fy=Math.floor(cy-ry);fy<=Math.ceil(cy+ry);fy++)
      for(var fx=Math.floor(cx-rx);fx<=Math.ceil(cx+rx);fx++){
        var dx=(fx-cx)/rx,dy=(fy-cy)/ry; if(dx*dx+dy*dy<=1) setPixel(g,N,fx,fy,idx);}}
  function outlineRect(g,N,x,y,w,h,idx){
    for(var fx=x;fx<x+w;fx++){setPixel(g,N,fx,y,idx);setPixel(g,N,fx,y+h-1,idx);}
    for(var fy=y;fy<y+h;fy++){setPixel(g,N,x,fy,idx);setPixel(g,N,x+w-1,fy,idx);}}
  function tileHash(x,y,seed){
    var h=((x*73856093)^(y*19349663)^((seed||0)*83492791))>>>0;
    return h%100;}

  /* ---- generator registry ---- */
  var gen = {};

  /* ---- gen.blob: glossy round pet (original PixelSprite generator, fully preserved) ---- */
  gen.blob = function(res, bodyPalette, params) {
    params=params||{};
    var N=res,grid=new Array(N*N).fill(0);
    var palette=(bodyPalette||['#0000','#1a1a2e','#2a8a74','#38ba8c','#6edeaa','#bcf8d0']).slice(0,6);
    palette[6]='#ffffff';palette[7]=palette[1];palette[8]='#ff96b4';palette[9]='#ffffff';
    var cx=0.5,cy=0.55,ry=params.bigger?0.44:0.41,rxBase=params.bigger?0.43:0.40;
    function rxAt(v){return rxBase*(1.0+0.10*(v-cy));}
    function body(u,v){var du=u-cx,dv=v-cy,rx=rxAt(v);return Math.sqrt((du/rx)*(du/rx)+(dv/ry)*(dv/ry))<=1.0;}
    function inPx(x,y){if(x<0||y<0||x>=N||y>=N)return false;return body((x+0.5)/N,(y+0.5)/N);}
    function dist(ax,ay,bx,by){var dx=ax-bx,dy=ay-by;return Math.sqrt(dx*dx+dy*dy);}
    for(var y=0;y<N;y++) for(var x=0;x<N;x++){
      var u=(x+0.5)/N,v=(y+0.5)/N,i=y*N+x;
      if(!body(u,v)) continue;
      var lr=dist(u,v,cx-0.13,cy-0.16)/0.47;
      grid[i]=lr<0.42?5:lr<0.66?4:lr<0.90?3:2;}
    var ow=Math.max(1,Math.round(N/64)),ol=new Array(N*N).fill(false);
    for(var y2=0;y2<N;y2++) for(var x2=0;x2<N;x2++){
      if(!inPx(x2,y2)) continue;var edge=false;
      for(var oy=-ow;oy<=ow&&!edge;oy++) for(var ox=-ow;ox<=ow;ox++) if(!inPx(x2+ox,y2+oy)){edge=true;break;}
      if(edge) ol[y2*N+x2]=true;}
    for(var k=0;k<N*N;k++) if(ol[k]) grid[k]=1;
    (function(){var sx=Math.round((cx-0.17)*N),sy=Math.round((cy-0.23)*N),r=Math.max(1,Math.round(N/40));
      for(var dy=-r;dy<=r;dy++) for(var dx=-r;dx<=r;dx++){if(Math.abs(dx)+Math.abs(dy)>r)continue;
        var X=sx+dx,Y=sy+dy;if(inPx(X,Y))grid[Y*N+X]=9;}})();
    function cheek(cn){for(var y=0;y<N;y++) for(var x=0;x<N;x++){
      var u=(x+0.5)/N,v=(y+0.5)/N,i=y*N+x,c=grid[i];
      if(c>=2&&c<=5&&dist(u,v,cn,0.61)<0.055)grid[i]=8;}}
    cheek(0.28);cheek(0.72);
    var eyes=[[0.37,0.50],[0.63,0.50]];
    if(params.blink){
      eyes.forEach(function(e){for(var y=0;y<N;y++) for(var x=0;x<N;x++){
        var u=(x+0.5)/N,v=(y+0.5)/N,i=y*N+x,dmu=u-e[0],dmv=v-(e[1]-0.02),rm=Math.sqrt(dmu*dmu+dmv*dmv);
        if(rm>0.055&&rm<0.085&&dmv>0.004)grid[i]=7;}});
    } else {
      eyes.forEach(function(e){for(var y=0;y<N;y++) for(var x=0;x<N;x++){
        var u=(x+0.5)/N,v=(y+0.5)/N,i=y*N+x,de=dist(u,v,e[0],e[1]);
        if(de<0.125)grid[i]=6;if(de<0.063)grid[i]=7;
        if(dist(u,v,e[0]-0.028,e[1]-0.034)<0.024)grid[i]=9;}});}
    for(var y3=0;y3<N;y3++) for(var x3=0;x3<N;x3++){
      var u=(x3+0.5)/N,v=(y3+0.5)/N,i=y3*N+x3,dmu=u-0.5,dmv=v-0.605,rm=Math.sqrt(dmu*dmu+dmv*dmv);
      if(rm>0.058&&rm<0.092&&dmv>0.006)grid[i]=7;}
    return {grid:grid,palette:palette};
  };


  /* ---- gen.humanoid: bipedal character (front/back/left/right, idle/walk/attack/hurt) ---- */
  gen.humanoid = function(res, palette, params) {
    params = params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var skin   = params.skinTone   || '#f5c5a3';
    var shirt  = params.shirtColor || '#3355aa';
    var pants  = params.pantsColor || '#223355';
    var hair   = params.hairColor  || '#331100';
    var outline= '#111111';
    var pal = ['#0000', outline, skin, shirt, pants, hair,
               params.hatColor||shirt, '#ffffff', '#ff4444', '#ffdd44'];
    // 0=transp 1=outline 2=skin 3=shirt 4=pants 5=hair 6=hat 7=white 8=red 9=yellow
    var pose = params.pose || 'idle';
    var facing = params.facing || 'front';
    // proportions in pixels (relative to res=32 base)
    var sc = N/32;
    var headR = Math.round(4*sc);
    var headX = Math.round(N/2), headY = Math.round(5*sc);
    var torsoX = Math.round(N/2-3*sc), torsoY = Math.round(headY+headR+1);
    var torsoW = Math.round(6*sc+1), torsoH = Math.round(8*sc);
    var legW = Math.round(2*sc+1), legH = Math.round(7*sc);
    var armW = Math.round(2*sc), armH = Math.round(6*sc);
    var legLX = Math.round(N/2-legW-1), legRX = Math.round(N/2+1);
    var legY = torsoY+torsoH;
    var armLX = torsoX-armW, armRX = torsoX+torsoW;
    var armY = torsoY;
    // walk offsets
    var legLOff=0,legROff=0,armLOff=0,armROff=0;
    if(pose==='walk1'){legLOff=-Math.round(2*sc);legROff=Math.round(2*sc);armLOff=Math.round(1*sc);armROff=-Math.round(1*sc);}
    if(pose==='walk2'){legLOff=Math.round(2*sc);legROff=-Math.round(2*sc);armLOff=-Math.round(1*sc);armROff=Math.round(1*sc);}
    if(pose==='attack'){armROff=-Math.round(3*sc);legLOff=Math.round(1*sc);}
    if(pose==='hurt'){armLOff=Math.round(2*sc);armROff=Math.round(2*sc);}
    // draw back-to-front: legs, torso, arms, head
    fillRect(grid,N,legLX,legY+legLOff,legW,legH,4);
    fillRect(grid,N,legRX,legY+legROff,legW,legH,4);
    outlineRect(grid,N,legLX,legY+legLOff,legW,legH,1);
    outlineRect(grid,N,legRX,legY+legROff,legW,legH,1);
    fillRect(grid,N,torsoX,torsoY,torsoW,torsoH,3);
    outlineRect(grid,N,torsoX,torsoY,torsoW,torsoH,1);
    fillRect(grid,N,armLX,armY+armLOff,armW,armH,3);
    fillRect(grid,N,armRX,armY+armROff,armW,armH,3);
    outlineRect(grid,N,armLX,armY+armLOff,armW,armH,1);
    outlineRect(grid,N,armRX,armY+armROff,armW,armH,1);
    // hands (skin)
    fillRect(grid,N,armLX,armY+armLOff+armH-Math.round(2*sc),armW,Math.round(2*sc),2);
    fillRect(grid,N,armRX,armY+armROff+armH-Math.round(2*sc),armW,Math.round(2*sc),2);
    // head
    fillCircle(grid,N,headX,headY,headR,2);
    // hair top
    fillRect(grid,N,headX-headR,headY-headR,headR*2+1,Math.round(2*sc),5);
    // eyes
    var eyeY=headY-Math.round(1*sc);
    var eyeL=headX-Math.round(2*sc),eyeR=headX+Math.round(1*sc);
    setPixel(grid,N,eyeL,eyeY,1);setPixel(grid,N,eyeR,eyeY,1);
    if(facing==='back'){
      // back of head — just hair color
      fillCircle(grid,N,headX,headY,headR,5);
      setPixel(grid,N,eyeL,eyeY,5);setPixel(grid,N,eyeR,eyeY,5);
    }
    return {grid:grid,palette:pal};
  };

  /* ---- gen.animal: 4-legged creature or bird ---- */
  gen.animal = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var pri  = params.primaryColor   || '#e8a87c';
    var sec  = params.secondaryColor || '#c47e4a';
    var eye  = '#111111';
    var pal  = ['#0000', eye, pri, sec, '#ffffff', '#ffccaa', '#333333', '#ff9999'];
    var sp   = params.species || 'cat';
    var pose = params.pose    || 'idle';
    var sc   = N/32;
    if(sp==='bird'){
      // body ellipse
      fillEllipse(grid,N,Math.round(N/2),Math.round(N/2+2*sc),Math.round(6*sc),Math.round(4*sc),2);
      // head
      fillCircle(grid,N,Math.round(N/2),Math.round(N/2-3*sc),Math.round(3*sc),2);
      // beak
      fillRect(grid,N,Math.round(N/2+2*sc),Math.round(N/2-4*sc),Math.round(2*sc),Math.round(1*sc),9);
      // eye
      setPixel(grid,N,Math.round(N/2-1),Math.round(N/2-4*sc),1);
      // wings
      var wingOff=(pose==='walk1')?-Math.round(2*sc):(pose==='walk2')?Math.round(1*sc):0;
      fillEllipse(grid,N,Math.round(N/2-5*sc),Math.round(N/2+wingOff),Math.round(3*sc),Math.round(2*sc),3);
      fillEllipse(grid,N,Math.round(N/2+5*sc),Math.round(N/2-wingOff),Math.round(3*sc),Math.round(2*sc),3);
      // tail feathers
      fillEllipse(grid,N,Math.round(N/2),Math.round(N/2+6*sc),Math.round(2*sc),Math.round(3*sc),3);
    } else {
      // quadruped: head + body + 4 legs + tail + ears
      var bodyX=Math.round(N/2), bodyY=Math.round(N/2+2*sc);
      var bRX=Math.round(7*sc), bRY=Math.round(4*sc);
      fillEllipse(grid,N,bodyX,bodyY,bRX,bRY,2);
      // head
      var headX=Math.round(N/2+6*sc), headY=Math.round(N/2-1*sc);
      fillCircle(grid,N,headX,headY,Math.round(3.5*sc),2);
      // muzzle
      fillEllipse(grid,N,headX+Math.round(2*sc),headY+Math.round(1*sc),Math.round(1.5*sc),Math.round(1*sc),5);
      // eyes
      setPixel(grid,N,headX+Math.round(1*sc),headY-Math.round(1*sc),1);
      // ears
      var earStyle=params.earStyle||'pointy';
      if(earStyle==='pointy'||sp==='cat'||sp==='fox'){
        for(var ey=0;ey<Math.round(3*sc);ey++){setPixel(grid,N,headX-Math.round(1*sc),headY-Math.round(3*sc)-ey,2);setPixel(grid,N,headX+Math.round(1*sc),headY-Math.round(3*sc)-ey,2);}
      } else if(earStyle==='floppy'||sp==='dog'){
        fillEllipse(grid,N,headX-Math.round(1*sc),headY+Math.round(1*sc),Math.round(1*sc),Math.round(3*sc),3);
        fillEllipse(grid,N,headX+Math.round(3*sc),headY+Math.round(1*sc),Math.round(1*sc),Math.round(3*sc),3);
      } else {
        fillCircle(grid,N,headX,headY-Math.round(3*sc),Math.round(1.5*sc),2);
      }
      // legs (4 stubs)
      var legY=bodyY+bRY-Math.round(1*sc);
      var legH=Math.round(4*sc), legW=Math.round(2*sc);
      var lOff1=(pose==='walk1'||pose==='run1')?-Math.round(2*sc):0;
      var lOff2=(pose==='walk2'||pose==='run2')?-Math.round(2*sc):0;
      fillRect(grid,N,bodyX-Math.round(5*sc),legY+lOff1,legW,legH,2);
      fillRect(grid,N,bodyX-Math.round(2*sc),legY+lOff2,legW,legH,2);
      fillRect(grid,N,bodyX+Math.round(1*sc),legY+lOff2,legW,legH,2);
      fillRect(grid,N,bodyX+Math.round(4*sc),legY+lOff1,legW,legH,2);
      // tail
      fillEllipse(grid,N,bodyX-Math.round(7*sc),bodyY-Math.round(2*sc),Math.round(1*sc),Math.round(4*sc),sp==='fox'?9:3);
      // nose dot
      setPixel(grid,N,headX+Math.round(3*sc),headY+Math.round(1*sc),1);
    }
    // secondary color markings (ears tips, paws)
    if(sp==='fox'){
      // white belly
      fillEllipse(grid,N,Math.round(N/2),Math.round(N/2+2*sc),Math.round(4*sc),Math.round(2*sc),4);
    }
    return {grid:grid,palette:pal};
  };

  /* ---- gen.item: weapons/collectibles ---- */
  gen.item = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var pri  = params.primaryColor   || '#c0c0c0';
    var sec  = params.secondaryColor || '#8b6914';
    var glow = params.glowColor      || '#ffff00';
    var type = params.type || 'sword';
    var pal  = ['#0000','#111111',pri,sec,glow,'#ffffff','#ff3333','#3399ff','#ff9900','#aaff00'];
    var sc=N/16, cx=Math.round(N/2), cy=Math.round(N/2);
    if(type==='sword'){
      // blade (vertical)
      fillRect(grid,N,cx-Math.round(sc),Math.round(2*sc),Math.round(2*sc),Math.round(10*sc),2);
      // crossguard
      fillRect(grid,N,cx-Math.round(3*sc),Math.round(7*sc),Math.round(6*sc),Math.round(1*sc),3);
      // grip
      fillRect(grid,N,cx-Math.round(sc),Math.round(8*sc),Math.round(2*sc),Math.round(4*sc),3);
      // pommel
      fillCircle(grid,N,cx,Math.round(13*sc),Math.round(sc),3);
      // blade edge highlight
      fillRect(grid,N,cx,Math.round(2*sc),Math.round(sc),Math.round(10*sc),5);
    } else if(type==='shield'){
      fillEllipse(grid,N,cx,cy,Math.round(5*sc),Math.round(6*sc),2);
      fillRect(grid,N,cx-Math.round(1*sc),cy-Math.round(2*sc),Math.round(2*sc),Math.round(4*sc),3);
      fillRect(grid,N,cx-Math.round(3*sc),cy-Math.round(1*sc),Math.round(6*sc),Math.round(2*sc),3);
    } else if(type==='coin'){
      fillCircle(grid,N,cx,cy,Math.round(5*sc),4);
      fillCircle(grid,N,cx,cy,Math.round(4*sc),8);
      setPixel(grid,N,cx,cy,4);
    } else if(type==='heart'){
      var h=Math.round(2*sc);
      fillCircle(grid,N,cx-h,cy-h,h+Math.round(0.5*sc),6);
      fillCircle(grid,N,cx+h,cy-h,h+Math.round(0.5*sc),6);
      // triangle bottom
      for(var row=0;row<Math.round(5*sc);row++){
        var hw=Math.round((5-row/sc*0.8)*sc);
        fillRect(grid,N,cx-hw,cy+row,hw*2,1,6);}
    } else if(type==='star'){
      var sr=Math.round(5*sc);
      for(var a=0;a<5;a++){
        var ang=(-Math.PI/2)+(a*2*Math.PI/5);
        var x1=Math.round(cx+sr*Math.cos(ang)), y1=Math.round(cy+sr*Math.sin(ang));
        var ang2=ang+Math.PI/5, ir=Math.round(sr*0.4);
        var x2=Math.round(cx+ir*Math.cos(ang2)), y2=Math.round(cy+ir*Math.sin(ang2));
        fillRect(grid,N,Math.min(x1,x2),Math.min(y1,y2),Math.max(1,Math.abs(x1-x2)),Math.max(1,Math.abs(y1-y2)),4);}
      fillCircle(grid,N,cx,cy,Math.round(2*sc),4);
    } else if(type==='key'){
      fillCircle(grid,N,cx,Math.round(5*sc),Math.round(3*sc),2);
      fillCircle(grid,N,cx,Math.round(5*sc),Math.round(2*sc),0);
      setPixel(grid,N,cx,Math.round(5*sc),2);
      fillRect(grid,N,cx,Math.round(8*sc),Math.round(sc),Math.round(6*sc),2);
      fillRect(grid,N,cx+Math.round(sc),Math.round(10*sc),Math.round(sc),Math.round(sc),2);
      fillRect(grid,N,cx+Math.round(sc),Math.round(12*sc),Math.round(sc),Math.round(sc),2);
    } else if(type==='potion'){
      fillEllipse(grid,N,cx,cy+Math.round(2*sc),Math.round(4*sc),Math.round(5*sc),7);
      fillRect(grid,N,cx-Math.round(sc),cy-Math.round(3*sc),Math.round(2*sc),Math.round(3*sc),2);
      fillRect(grid,N,cx-Math.round(2*sc),cy-Math.round(4*sc),Math.round(4*sc),Math.round(sc),2);
      // bubble inside
      fillCircle(grid,N,cx-Math.round(sc),cy+Math.round(sc),Math.round(sc),5);
    } else if(type==='axe'){
      fillRect(grid,N,cx-Math.round(sc),Math.round(3*sc),Math.round(2*sc),Math.round(10*sc),3);
      fillEllipse(grid,N,cx+Math.round(3*sc),Math.round(6*sc),Math.round(4*sc),Math.round(4*sc),2);
      fillRect(grid,N,cx+Math.round(2*sc),Math.round(5*sc),Math.round(sc),Math.round(2*sc),5);
    } else if(type==='bow'){
      // curved bow — arc approximation
      for(var bi=0;bi<Math.round(10*sc);bi++){var bx=cx-Math.round(3*sc)+Math.round(Math.sin(bi/N*Math.PI*2)*2*sc);setPixel(grid,N,bx,Math.round(3*sc)+bi,3);}
      fillRect(grid,N,cx,Math.round(2*sc),Math.round(sc),Math.round(12*sc),4);
    } else if(type==='wand'){
      fillRect(grid,N,cx-Math.round(0.5*sc),Math.round(3*sc),Math.round(sc),Math.round(10*sc),3);
      fillCircle(grid,N,cx,Math.round(3*sc),Math.round(2*sc),4);
      // sparkles
      setPixel(grid,N,cx-Math.round(2*sc),Math.round(sc),4);
      setPixel(grid,N,cx+Math.round(2*sc),Math.round(2*sc),4);
    }
    // outline pass
    for(var iy=0;iy<N;iy++) for(var ix=0;ix<N;ix++){
      if(grid[iy*N+ix]===0) continue;
      var hasEmpty=false;
      var nb=[[-1,0],[1,0],[0,-1],[0,1]];
      for(var ni=0;ni<4;ni++){var nx=ix+nb[ni][0],ny=iy+nb[ni][1];
        if(nx<0||ny<0||nx>=N||ny>=N||grid[ny*N+nx]===0){hasEmpty=true;break;}}
      if(hasEmpty&&grid[iy*N+ix]!==1) grid[iy*N+ix]=1;}
    return {grid:grid,palette:pal};
  };


  /* ---- resolve sprite data -> {res, grid, palette} ---- */
  function resolve(data) {
    if(data.gen){
      if(!gen[data.gen]) throw new Error('PixelForge: unknown generator "'+data.gen+'"');
      var g=gen[data.gen](data.res,data.palette,data.params||{});
      return {res:data.res,grid:g.grid,palette:g.palette};
    }
    return {res:data.res,grid:rleDecode(data.pixels,data.res),palette:data.palette};
  }

  /* ---- rasterize index grid + palette -> offscreen canvas ---- */
  function rasterize(res, grid, palette) {
    var buf=makeCanvas(res,res),bx=buf.getContext('2d'),img=bx.createImageData(res,res);
    var pal=palette.map(parseColor);
    for(var i=0;i<res*res;i++){var c=pal[grid[i]]||[0,0,0,0],o=i*4;
      img.data[o]=c[0];img.data[o+1]=c[1];img.data[o+2]=c[2];img.data[o+3]=c[3]!==undefined?c[3]:255;}
    bx.putImageData(img,0,0);return buf;
  }

  /* ---- cache ---- */
  function djb2(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return h>>>0;}
  function keyOf(data,frame){
    var base=data.gen?'g:'+data.gen+':'+JSON.stringify(data.params||{}):'p:'+djb2(data.pixels||'');
    return data.res+'|'+(data.palette||[]).join(',')+'|'+base+'|f'+(frame||0);}
  var cache={};
  function spriteOf(data,frame){
    if(data.frames&&data.frames.length){data=data.frames[(frame||0)%data.frames.length];frame=0;}
    var k=keyOf(data,frame);if(cache[k])return cache[k];
    var r=resolve(data);return(cache[k]={buffer:rasterize(r.res,r.grid,r.palette),res:r.res});}
  function draw(ctx,data,dx,dy,dw,dh,frame){
    var s=spriteOf(data,frame);if(dh===undefined)dh=dw;
    ctx.imageSmoothingEnabled=false;ctx.drawImage(s.buffer,0,0,s.res,s.res,dx,dy,dw,dh);}


  /* ---- gen.tile: ground/environment tiles ---- */
  gen.tile = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var type=params.type||'grass', v=params.variation||0;
    var pal;
    if(type==='grass'){
      pal=['#0000','#2d5a1b','#3a7a24','#4c9e30','#6abf40','#8fd65a','#c8f08a'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){var h=tileHash(x,y,v);grid[y*N+x]=h<5?5:h<20?4:h<50?3:2;}
      // darker spots
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){if(tileHash(x+50,y+50,v+1)<8)grid[y*N+x]=1;}
    } else if(type==='stone'){
      pal=['#0000','#333333','#555555','#777777','#999999','#bbbbbb','#dddddd'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){var h=tileHash(x,y,v);grid[y*N+x]=h<10?2:h<35?3:h<65?4:h<85?5:6;}
      // crack lines
      for(var i=0;i<2+v;i++){var cx2=Math.round((tileHash(i,0,v+5)/100)*N),cy2=Math.round((tileHash(0,i,v+5)/100)*N);
        for(var s=0;s<Math.round(N/3);s++)setPixel(grid,N,cx2+s,cy2+Math.round(s*0.5),2);}
    } else if(type==='water'){
      pal=['#0000','#0a1a3a','#0d2b5e','#1244a0','#1a5cbf','#2e8ad4','#a8d4f0'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){
        var wave=Math.sin((x+v*3)/4)*2+Math.sin((y)/3)*1.5;
        grid[y*N+x]=wave>2?5:wave>0?4:wave>-2?3:2;}
      // foam flecks
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){if(tileHash(x,y,v+10)<3)grid[y*N+x]=6;}
    } else if(type==='sand'){
      pal=['#0000','#8b6914','#c4922a','#e0b060','#f0c878','#f8dea0','#fff6cc'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){var h=tileHash(x,y,v);grid[y*N+x]=h<5?2:h<25?3:h<60?4:h<85?5:6;}
    } else if(type==='wood'){
      pal=['#0000','#3d1f00','#6b3a10','#8b5020','#a86030','#c07840','#d4945a'];
      for(var y=0;y<N;y++){var shade=y%4<2?4:3;for(var x=0;x<N;x++){grid[y*N+x]=shade;if(tileHash(x,y,v)<5)grid[y*N+x]=2;}}
      // grain lines
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){if(tileHash(x,y,v+3)<4)grid[y*N+x]=5;}
    } else if(type==='lava'){
      pal=['#0000','#1a0000','#4a0800','#8b1800','#c43000','#ff6000','#ffcc00'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){
        var lv=Math.sin(x/3+v)*2+Math.cos(y/3)*2;grid[y*N+x]=lv>3?6:lv>1?5:lv>-1?4:lv>-2?3:2;}
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){if(tileHash(x,y,v+20)<8)grid[y*N+x]=1;}
    } else if(type==='brick'){
      pal=['#0000','#3d1800','#7a3218','#a04828','#c06038','#d4785a','#e8a080'];
      var bw=Math.round(N/4),bh=Math.round(N/3);
      for(var y=0;y<N;y++){var row=Math.floor(y/bh),off=(row%2)*Math.round(bw/2);
        for(var x=0;x<N;x++){var bx=(x+off)%bw;grid[y*N+x]=(bx===0||y%bh===0)?2:4+(bx+y)%2;}}
    } else if(type==='ice'){
      pal=['#0000','#a0d8ef','#c0e8ff','#d8f4ff','#eafaff','#ffffff','#b8eeff'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){var h=tileHash(x,y,v);grid[y*N+x]=h<10?2:h<40?3:h<70?4:h<90?5:6;}
      for(var i=0;i<3;i++){var ix=tileHash(i*7,v,0)%N,iy=tileHash(v,i*7,0)%N;
        for(var s=0;s<Math.round(N/4);s++)setPixel(grid,N,ix+s,iy,1);}
    } else if(type==='dirt'){
      pal=['#0000','#2a1200','#4a2208','#6b3a10','#8b5220','#a06830','#c08448'];
      for(var y=0;y<N;y++) for(var x=0;x<N;x++){var h=tileHash(x,y,v);grid[y*N+x]=h<8?2:h<30?3:h<60?4:h<82?5:6;}
    } else if(type==='metal'){
      pal=['#0000','#1a1a1a','#3a3a3a','#585858','#787878','#a0a0a0','#d8d8d8'];
      for(var y=0;y<N;y++){var shade=y%2===0?5:4;for(var x=0;x<N;x++){grid[y*N+x]=shade;}
        if(y%(Math.round(N/4))===0)for(var x=0;x<N;x++)grid[y*N+x]=2;}
    }
    return {grid:grid,palette:pal};
  };

  /* ---- gen.icon: UI icons, clean at res=8..16 ---- */
  gen.icon = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var pri  = params.primaryColor  || '#ff4466';
    var out  = params.outlineColor  || '#111111';
    var type = params.type || 'heart';
    var pal  = ['#0000', out, pri, '#ffdd00', '#44aaff', '#ffffff', '#aaaaaa', '#ff8800'];
    var sc   = N/16, cx=Math.round(N/2), cy=Math.round(N/2);
    if(type==='heart'){
      var hr=Math.round(2.5*sc);
      fillCircle(grid,N,cx-Math.round(1.5*sc),cy-Math.round(1*sc),hr,2);
      fillCircle(grid,N,cx+Math.round(1.5*sc),cy-Math.round(1*sc),hr,2);
      for(var r2=0;r2<Math.round(5*sc);r2++){var hw2=Math.round((4-r2/sc*0.7)*sc);fillRect(grid,N,cx-hw2,cy+r2,hw2*2,1,2);}
    } else if(type==='star'){
      var points=5,outer=Math.round(6*sc),inner=Math.round(2.5*sc);
      for(var p=0;p<points*2;p++){
        var a2=(-Math.PI/2)+p*Math.PI/points,r3=p%2===0?outer:inner;
        var px=Math.round(cx+r3*Math.cos(a2)),py=Math.round(cy+r3*Math.sin(a2));
        fillCircle(grid,N,px,py,Math.round(sc),2);}
      fillCircle(grid,N,cx,cy,Math.round(2*sc),2);
    } else if(type==='coin'){
      fillCircle(grid,N,cx,cy,Math.round(6*sc),3);fillCircle(grid,N,cx,cy,Math.round(5*sc),7);
      setPixel(grid,N,cx,cy,3);
    } else if(type==='shield'){
      fillEllipse(grid,N,cx,cy,Math.round(5*sc),Math.round(6*sc),4);
      fillRect(grid,N,cx-Math.round(0.5*sc),cy-Math.round(2*sc),Math.round(sc),Math.round(4*sc),5);
      fillRect(grid,N,cx-Math.round(3*sc),cy-Math.round(0.5*sc),Math.round(6*sc),Math.round(sc),5);
    } else if(type==='skull'){
      fillCircle(grid,N,cx,cy-Math.round(sc),Math.round(5*sc),6);
      fillRect(grid,N,cx-Math.round(3*sc),cy+Math.round(3*sc),Math.round(6*sc),Math.round(2*sc),6);
      // eye sockets
      fillCircle(grid,N,cx-Math.round(1.5*sc),cy-Math.round(1.5*sc),Math.round(1.5*sc),0);
      fillCircle(grid,N,cx+Math.round(1.5*sc),cy-Math.round(1.5*sc),Math.round(1.5*sc),0);
      // nose
      setPixel(grid,N,cx,cy+Math.round(0.5*sc),0);
      // teeth
      for(var t=0;t<3;t++)fillRect(grid,N,cx-Math.round(2.5*sc)+t*Math.round(1.5*sc),cy+Math.round(3*sc),Math.round(sc),Math.round(1.5*sc),0);
    } else if(type==='gem'){
      // diamond shape
      fillRect(grid,N,cx-Math.round(3*sc),cy,Math.round(6*sc),Math.round(4*sc),4);
      fillRect(grid,N,cx-Math.round(2*sc),cy-Math.round(2*sc),Math.round(4*sc),Math.round(2*sc),4);
      setPixel(grid,N,cx,cy+Math.round(5*sc),4);fillRect(grid,N,cx-Math.round(sc),cy+Math.round(4*sc),Math.round(2*sc),Math.round(sc),4);
      // shine
      setPixel(grid,N,cx-Math.round(sc),cy-Math.round(sc),5);
    } else if(type==='bolt'){
      // lightning: diagonal slash
      for(var bl=0;bl<N;bl++)setPixel(grid,N,Math.round(cx+3*sc-bl*0.4),bl,3);
      fillRect(grid,N,cx-Math.round(2*sc),cy,Math.round(4*sc),Math.round(2*sc),3);
    } else if(type==='key'){
      fillCircle(grid,N,cx-Math.round(2*sc),cy-Math.round(2*sc),Math.round(3*sc),4);
      fillCircle(grid,N,cx-Math.round(2*sc),cy-Math.round(2*sc),Math.round(2*sc),0);
      fillRect(grid,N,cx,cy-Math.round(2*sc),Math.round(6*sc),Math.round(1.5*sc),4);
      fillRect(grid,N,cx+Math.round(3*sc),cy-Math.round(2*sc),Math.round(sc),Math.round(2*sc),4);
    } else if(type==='lock'){
      fillRect(grid,N,cx-Math.round(3*sc),cy,Math.round(6*sc),Math.round(5*sc),4);
      fillCircle(grid,N,cx,cy,Math.round(3*sc),4);fillCircle(grid,N,cx,cy,Math.round(2*sc),0);
      fillRect(grid,N,cx-Math.round(0.5*sc),cy+Math.round(1*sc),Math.round(sc),Math.round(2*sc),4);
    } else if(type==='check'){
      for(var ci=0;ci<Math.round(4*sc);ci++){setPixel(grid,N,cx-Math.round(3*sc)+ci,cy+ci-Math.round(1*sc),2);setPixel(grid,N,cx-Math.round(3*sc)+ci+1,cy+ci-Math.round(1*sc),2);}
      for(var ci=0;ci<Math.round(6*sc);ci++){setPixel(grid,N,cx-Math.round(1*sc)+ci,cy+Math.round(3*sc)-ci,2);setPixel(grid,N,cx-Math.round(1*sc)+ci+1,cy+Math.round(3*sc)-ci,2);}
    } else if(type==='cross'){
      fillRect(grid,N,cx-Math.round(0.5*sc),cy-Math.round(5*sc),Math.round(sc),Math.round(10*sc),7);
      fillRect(grid,N,cx-Math.round(5*sc),cy-Math.round(0.5*sc),Math.round(10*sc),Math.round(sc),7);
    } else if(type==='question'){
      fillCircle(grid,N,cx,cy-Math.round(3*sc),Math.round(3*sc),4);fillCircle(grid,N,cx,cy-Math.round(3*sc),Math.round(2*sc),0);
      fillRect(grid,N,cx-Math.round(0.5*sc),cy-Math.round(1*sc),Math.round(sc),Math.round(3*sc),4);
      fillCircle(grid,N,cx,cy+Math.round(3*sc),Math.round(sc),4);
    } else if(type==='arrow'){
      fillRect(grid,N,cx-Math.round(4*sc),cy-Math.round(0.5*sc),Math.round(8*sc),Math.round(sc),4);
      for(var ai=0;ai<Math.round(4*sc);ai++){fillRect(grid,N,cx+Math.round(4*sc)-ai,cy-ai,1,ai*2+1,4);}
    }
    // outline pass
    var tmpG=grid.slice();
    for(var iy=0;iy<N;iy++) for(var ix=0;ix<N;ix++){
      if(tmpG[iy*N+ix]===0||tmpG[iy*N+ix]===1) continue;
      var nb=[[-1,0],[1,0],[0,-1],[0,1]];
      for(var ni=0;ni<4;ni++){var nx=ix+nb[ni][0],ny=iy+nb[ni][1];
        if(nx<0||ny<0||nx>=N||ny>=N||tmpG[ny*N+nx]===0)grid[iy*N+ix]=1;}}
    return {grid:grid,palette:pal};
  };

  /* ---- gen.particle: single-frame effect burst ---- */
  gen.particle = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var col=params.color||'#ffdd00',inten=params.intensity||0.7,type=params.type||'spark';
    var pal=['#0000','#111111',col,'#ffffff','#ff8800','#aaaaaa','#ccccff','#ff4444'];
    var sc=N/16,cx=Math.round(N/2),cy=Math.round(N/2);
    var spokes=type==='explosion'?12:type==='magic'?8:6;
    for(var i=0;i<spokes;i++){
      var ang=i*(2*Math.PI/spokes),len=Math.round((3+Math.random()*4)*sc*inten);
      for(var s=1;s<=len;s++){
        var px=Math.round(cx+Math.cos(ang)*s),py=Math.round(cy+Math.sin(ang)*s);
        var idx=s/len>0.7?3:s/len>0.4?2:4;setPixel(grid,N,px,py,idx);}}
    if(type==='smoke'){
      for(var ci=0;ci<4;ci++){fillCircle(grid,N,cx+Math.round((ci-2)*sc),cy-Math.round(ci*sc),Math.round((3-ci*0.5)*sc),5);}
    } else if(type==='bubble'){
      fillCircle(grid,N,cx,cy,Math.round(5*sc),0);outlineRect(grid,N,cx-Math.round(5*sc),cy-Math.round(5*sc),Math.round(10*sc)+1,Math.round(10*sc)+1,6);
      setPixel(grid,N,cx-Math.round(2*sc),cy-Math.round(2*sc),3);
    } else if(type==='dust'){
      for(var di=0;di<8;di++){var dx=Math.round((tileHash(di,0,1)/100)*N*0.8),dy=Math.round((tileHash(0,di,2)/100)*N*0.8);fillCircle(grid,N,dx,dy,Math.round(sc),5);}
    }
    return {grid:grid,palette:pal};
  };

  /* ---- gen.tree: vegetation ---- */
  gen.tree = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var type=params.type||'oak',season=params.season||'summer';
    var trunk=params.trunkColor||'#5c3a1e';
    var leaf =params.leafColor||(season==='autumn'?'#c06020':season==='winter'?'#88aabb':season==='spring'?'#88ee44':'#2d8a2d');
    var pal=['#0000','#111111',trunk,leaf,'#4aaa4a','#dddddd','#ff4444','#8b6914'];
    var sc=N/32;
    if(type==='pine'){
      // trunk
      fillRect(grid,N,Math.round(N/2-sc),Math.round(N*0.65),Math.round(2*sc),Math.round(N*0.35),2);
      // triangle tiers
      for(var ti=0;ti<3;ti++){var tw=Math.round((8-ti*2)*sc),ty=Math.round((0.1+ti*0.18)*N);
        for(var tr=0;tr<Math.round(7*sc)-Math.round(ti*2*sc);tr++){var tw2=Math.round(tw*(1-tr/(Math.round(7*sc))));fillRect(grid,N,Math.round(N/2)-tw2,ty+tr,tw2*2,1,season==='winter'?5:3);}}
    } else if(type==='palm'){
      // trunk (curved)
      for(var pi=0;pi<Math.round(N*0.7);pi++){var px=Math.round(N/2)+Math.round(Math.sin(pi/N*Math.PI)*3*sc);fillRect(grid,N,px,N-1-pi,Math.round(sc),1,2);}
      // fronds
      for(var fi=0;fi<6;fi++){var fa=fi*(Math.PI/3),fl=Math.round(6*sc);
        for(var fs=0;fs<fl;fs++){var fx=Math.round(N/2+Math.cos(fa)*fs),fy=Math.round(Math.round(N*0.3)+Math.sin(fa)*fs);setPixel(grid,N,fx,fy,3);setPixel(grid,N,fx+1,fy,3);}}
    } else if(type==='cactus'){
      // main trunk
      fillRect(grid,N,Math.round(N/2-sc),Math.round(N*0.1),Math.round(2*sc),Math.round(N*0.85),3);
      // arms
      fillRect(grid,N,Math.round(N/2+sc),Math.round(N*0.3),Math.round(2*sc),Math.round(N*0.25),3);
      fillRect(grid,N,Math.round(N/2+sc),Math.round(N*0.3),Math.round(3*sc),Math.round(sc),3);
      fillRect(grid,N,Math.round(N/2-3*sc),Math.round(N*0.45),Math.round(2*sc),Math.round(N*0.2),3);
      fillRect(grid,N,Math.round(N/2-3*sc),Math.round(N*0.45),Math.round(3*sc),Math.round(sc),3);
    } else if(type==='mushroom'){
      fillRect(grid,N,Math.round(N/2-sc),Math.round(N*0.55),Math.round(2*sc),Math.round(N*0.4),2);
      fillEllipse(grid,N,Math.round(N/2),Math.round(N*0.45),Math.round(7*sc),Math.round(5*sc),6);
      // spots
      for(var si=0;si<4;si++){var sx=Math.round((tileHash(si,0,1)/100)*N*0.6+N*0.2),sy=Math.round((tileHash(0,si,2)/100)*N*0.25+N*0.2);fillCircle(grid,N,sx,sy,Math.round(sc),5);}
    } else {
      // oak: trunk + layered canopy
      fillRect(grid,N,Math.round(N/2-sc),Math.round(N*0.5),Math.round(2*sc),Math.round(N*0.5),2);
      fillCircle(grid,N,Math.round(N/2),Math.round(N*0.35),Math.round(7*sc),season==='winter'?0:3);
      fillCircle(grid,N,Math.round(N/2-3*sc),Math.round(N*0.4),Math.round(5*sc),season==='winter'?0:4);
      fillCircle(grid,N,Math.round(N/2+3*sc),Math.round(N*0.38),Math.round(5*sc),season==='winter'?0:4);
      if(season==='winter'){
        // bare branches
        for(var bi=0;bi<4;bi++){var bx=Math.round(N/2)+Math.round((bi-2)*3*sc);for(var bs=0;bs<Math.round(5*sc);bs++)setPixel(grid,N,bx+Math.round(bs*0.3),Math.round(N*0.5)-bs,2);}
      }
      if(season==='autumn'){
        for(var ai=0;ai<6;ai++){var ax=Math.round((tileHash(ai,1,3)/100)*N),ay=Math.round((tileHash(1,ai,3)/100)*N*0.5);setPixel(grid,N,ax,ay,6);}
      }
    }
    return {grid:grid,palette:pal};
  };

  /* ---- gen.building: side/top-view structures ---- */
  gen.building = function(res, palette, params) {
    params=params||{};
    var N=res, grid=new Array(N*N).fill(0);
    var wall=params.wallColor||'#c8b090';
    var roof=params.roofColor||'#8b2020';
    var win =params.windowColor||'#aaddff';
    var type=params.type||'house';
    var pal=['#0000','#111111',wall,roof,win,'#ffffff','#8b6914','#555555'];
    var sc=N/32;
    if(type==='tower'){
      fillRect(grid,N,Math.round(N*0.3),Math.round(N*0.1),Math.round(N*0.4),Math.round(N*0.85),2);
      outlineRect(grid,N,Math.round(N*0.3),Math.round(N*0.1),Math.round(N*0.4),Math.round(N*0.85),1);
      // battlements
      for(var bi=0;bi<3;bi++)fillRect(grid,N,Math.round(N*0.3)+bi*Math.round(N*0.14),Math.round(N*0.05),Math.round(N*0.10),Math.round(N*0.07),2);
      // windows
      for(var wi=0;wi<3;wi++)fillRect(grid,N,Math.round(N*0.42),Math.round(N*(0.25+wi*0.22)),Math.round(N*0.16),Math.round(N*0.12),4);
      // door arch
      fillRect(grid,N,Math.round(N*0.4),Math.round(N*0.75),Math.round(N*0.2),Math.round(N*0.2),4);
    } else if(type==='castle'){
      // main keep
      fillRect(grid,N,Math.round(N*0.2),Math.round(N*0.3),Math.round(N*0.6),Math.round(N*0.65),2);
      outlineRect(grid,N,Math.round(N*0.2),Math.round(N*0.3),Math.round(N*0.6),Math.round(N*0.65),1);
      // towers
      fillRect(grid,N,Math.round(N*0.05),Math.round(N*0.2),Math.round(N*0.2),Math.round(N*0.75),2);
      fillRect(grid,N,Math.round(N*0.75),Math.round(N*0.2),Math.round(N*0.2),Math.round(N*0.75),2);
      // battlements
      for(var bi2=0;bi2<4;bi2++)fillRect(grid,N,Math.round(N*0.2)+bi2*Math.round(N*0.16),Math.round(N*0.24),Math.round(N*0.10),Math.round(N*0.08),2);
      // gate
      fillRect(grid,N,Math.round(N*0.4),Math.round(N*0.65),Math.round(N*0.2),Math.round(N*0.3),4);
      // windows
      for(var wi2=0;wi2<2;wi2++)for(var wj=0;wj<2;wj++)fillRect(grid,N,Math.round(N*(0.28+wi2*0.28)),Math.round(N*(0.38+wj*0.18)),Math.round(N*0.10),Math.round(N*0.10),4);
    } else if(type==='hut'){
      fillRect(grid,N,Math.round(N*0.15),Math.round(N*0.55),Math.round(N*0.7),Math.round(N*0.4),2);
      outlineRect(grid,N,Math.round(N*0.15),Math.round(N*0.55),Math.round(N*0.7),Math.round(N*0.4),1);
      // thatched roof (triangle)
      for(var ri=0;ri<Math.round(N*0.4);ri++){var rw=Math.round(N*0.5*(1-ri/(N*0.4)));fillRect(grid,N,Math.round(N/2)-rw,Math.round(N*0.15)+ri,rw*2,1,3);}
      // door
      fillRect(grid,N,Math.round(N*0.42),Math.round(N*0.7),Math.round(N*0.16),Math.round(N*0.25),6);
      // window
      fillRect(grid,N,Math.round(N*0.22),Math.round(N*0.62),Math.round(N*0.14),Math.round(N*0.12),4);
    } else {
      // house: walls + roof + door + window
      fillRect(grid,N,Math.round(N*0.1),Math.round(N*0.45),Math.round(N*0.8),Math.round(N*0.5),2);
      outlineRect(grid,N,Math.round(N*0.1),Math.round(N*0.45),Math.round(N*0.8),Math.round(N*0.5),1);
      // roof (triangle)
      for(var ri2=0;ri2<Math.round(N*0.35);ri2++){var rw2=Math.round(N*0.45*(1-ri2/(N*0.35)));fillRect(grid,N,Math.round(N/2)-rw2-Math.round(N*0.05),Math.round(N*0.1)+ri2,rw2*2+Math.round(N*0.1),1,3);}
      // door
      fillRect(grid,N,Math.round(N*0.42),Math.round(N*0.65),Math.round(N*0.16),Math.round(N*0.3),6);
      // windows
      fillRect(grid,N,Math.round(N*0.16),Math.round(N*0.52),Math.round(N*0.18),Math.round(N*0.14),4);
      fillRect(grid,N,Math.round(N*0.66),Math.round(N*0.52),Math.round(N*0.18),Math.round(N*0.14),4);
      // chimney
      fillRect(grid,N,Math.round(N*0.65),Math.round(N*0.05),Math.round(N*0.10),Math.round(N*0.25),2);
    }
    return {grid:grid,palette:pal};
  };

  gen.building = gen.building;
  // END_GENERATORS

  /* ---- Animator: named-state animation controller ---- */
  function Animator(spriteData) {
    this.states = {};
    this.currentState = null;
    this.currentFrame = 0;
    this._elapsed = 0;
    this._easing = Math.floor;
    this._endCb = null;
    if (spriteData) { this.addState('default', spriteData.frames || [spriteData], 12, true); this.setState('default'); }
  }
  Animator.prototype.addState = function(name, frames, fps, loop) {
    this.states[name] = { frames: Array.isArray(frames) ? frames : [frames], fps: fps||12, loop: loop!==false };
    return this;
  };
  Animator.prototype.setState = function(name) {
    if (!this.states[name]) return this;
    if (this.currentState === name) return this;
    this.currentState = name; this.currentFrame = 0; this._elapsed = 0; return this;
  };
  Animator.prototype.setEasing = function(fn) { this._easing = fn; return this; };
  Animator.prototype.onEnd = function(fn) { this._endCb = fn; return this; };
  Animator.prototype.update = function(dt) {
    var st = this.states[this.currentState]; if (!st) return;
    this._elapsed += dt;
    var frameDur = 1 / st.fps, total = st.frames.length;
    while (this._elapsed >= frameDur) {
      this._elapsed -= frameDur; this.currentFrame++;
      if (this.currentFrame >= total) {
        if (st.loop) { this.currentFrame = 0; }
        else { this.currentFrame = total - 1; if (this._endCb) this._endCb(this.currentState); }
      }
    }
  };
  Animator.prototype.draw = function(ctx, x, y, w, h) {
    var st = this.states[this.currentState]; if (!st) return;
    var f = this._easing(this.currentFrame) % st.frames.length;
    draw(ctx, st.frames[f], x, y, w, h || w);
  };

  /* ---- Spritesheet: pack/unpack sprite grids ---- */
  var Spritesheet = {
    pack: function(sprites, cols) {
      cols = cols || Math.ceil(Math.sqrt(sprites.length));
      var rows = Math.ceil(sprites.length / cols);
      var sw = spriteOf(sprites[0]).res, sh = sw;
      var buf = makeCanvas(sw * cols, sh * rows);
      var ctx = buf.getContext('2d'); ctx.imageSmoothingEnabled = false;
      for (var i = 0; i < sprites.length; i++) {
        var s = spriteOf(sprites[i]);
        ctx.drawImage(s.buffer,0,0,s.res,s.res,(i%cols)*sw,Math.floor(i/cols)*sh,sw,sh);
      }
      return buf;
    },
    toDataURL: function(sprites, cols) { return Spritesheet.pack(sprites, cols).toDataURL('image/png'); },
    toFrames: function(animDef) { return (animDef.frames||[animDef]).map(function(f){return spriteOf(f).buffer;}); },
    unpack: function(canvas, spriteW, spriteH) {
      var ctx=canvas.getContext('2d'),cols=Math.floor(canvas.width/spriteW),rows=Math.floor(canvas.height/(spriteH||spriteW)),out=[];
      for(var r=0;r<rows;r++) for(var c=0;c<cols;c++) out.push(ctx.getImageData(c*spriteW,r*(spriteH||spriteW),spriteW,spriteH||spriteW));
      return out;
    }
  };

  /* ---- Palette: color tools + era presets ---- */
  function hexToHsl(hex) {
    var c=parseColor(hex),r=c[0]/255,g=c[1]/255,b=c[2]/255;
    var max=Math.max(r,g,b),min=Math.min(r,g,b),h,s,l=(max+min)/2;
    if(max===min){h=s=0;}else{var d=max-min;s=l>0.5?d/(2-max-min):d/(max+min);
      if(max===r)h=(g-b)/d+(g<b?6:0); else if(max===g)h=(b-r)/d+2; else h=(r-g)/d+4; h/=6;}
    return [h,s,l,c[3]];
  }
  function hslToHex(h,s,l,a) {
    var r,g,b;
    if(s===0){r=g=b=l;}else{
      function hue2rgb(p,q,t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;}
      var q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;r=hue2rgb(p,q,h+1/3);g=hue2rgb(p,q,h);b=hue2rgb(p,q,h-1/3);}
    function toHex(x){var h=Math.round(x*255).toString(16);return h.length===1?'0'+h:h;}
    var ah=a!==undefined&&a!==255?toHex(a):'';
    return '#'+toHex(r)+toHex(g)+toHex(b)+ah;
  }
  function lerpColor(c1,c2,t){
    var a=parseColor(c1),b=parseColor(c2);
    return '#'+[0,1,2,3].map(function(i){return Math.round(a[i]+(b[i]-a[i])*t).toString(16).padStart(2,'0');}).join('').replace(/ff$/,'');}

  var Palette = {
    swap: function(data, newPalette) { return Object.assign({},data,{palette:newPalette}); },
    shift: function(data, hueRot) {
      var p=(data.palette||[]).map(function(h){var hsl=hexToHsl(h);return hslToHex((hsl[0]+hueRot+1)%1,hsl[1],hsl[2],hsl[3]);});
      return Object.assign({},data,{palette:p});},
    lerp: function(p1,p2,t){return p1.map(function(c,i){return lerpColor(c,p2[i]||c,t);});},
    darken: function(pal,amt){return pal.map(function(h){var c=parseColor(h);return '#'+[c[0],c[1],c[2]].map(function(v){return Math.max(0,Math.round(v*(1-amt))).toString(16).padStart(2,'0');}).join('');});},
    lighten: function(pal,amt){return pal.map(function(h){var c=parseColor(h);return '#'+[c[0],c[1],c[2]].map(function(v){return Math.min(255,Math.round(v+(255-v)*amt)).toString(16).padStart(2,'0');}).join('');});},
    grayscale: function(pal){return pal.map(function(h){var c=parseColor(h),g=Math.round(c[0]*0.299+c[1]*0.587+c[2]*0.114),gh=g.toString(16).padStart(2,'0');return '#'+gh+gh+gh;});},
    NES:     ['#7c7c7c','#0000fc','#0000bc','#4428bc','#940084','#a80020','#a81000','#881400','#503000','#007800','#006800','#005800','#004058','#000000','#bcbcbc','#0078f8','#0058f8','#6844fc','#d800cc','#e40058','#f83800','#e45c10','#ac7c00','#00b800','#00a800','#00a844','#008888','#000000','#f8f8f8','#3cbcfc','#6888fc','#9878f8','#f878f8','#f85898','#f87858','#fca044','#f8b800','#b8f818','#58d854','#58f898','#00e8d8','#787878','#000000','#fcfcfc','#a4e4fc','#b8b8f8','#d8b8f8','#f8b8f8','#f8a4c0','#f0d0b0','#fce0a8','#f8d878','#d8f878','#b8f8b8','#b8f8d8','#00fcfc','#f8d8f8','#000000'],
    GAMEBOY: ['#0f380f','#306230','#8bac0f','#9bbc0f'],
    PICO8:   ['#000000','#1d2b53','#7e2553','#008751','#ab5236','#5f574f','#c2c3c7','#fff1e8','#ff004d','#ffa300','#ffec27','#00e436','#29adff','#83769c','#ff77a8','#ffccaa'],
    CGA:     ['#000000','#0000aa','#00aa00','#00aaaa','#aa0000','#aa00aa','#aa5500','#aaaaaa','#555555','#5555ff','#55ff55','#55ffff','#ff5555','#ff55ff','#ffff55','#ffffff']
  };

  /* ---- Layer: composite multiple sprites ---- */
  var Layer = {
    compose: function(layers) {
      var maxW=0,maxH=0;
      layers.forEach(function(l){var s=spriteOf(l.data);maxW=Math.max(maxW,s.res+(l.dx||0));maxH=Math.max(maxH,s.res+(l.dy||0));});
      var buf=makeCanvas(maxW,maxH),ctx=buf.getContext('2d');ctx.imageSmoothingEnabled=false;
      layers.forEach(function(l){
        var s=spriteOf(l.data);
        ctx.save();
        ctx.globalCompositeOperation=(l.blend==='multiply'?'multiply':l.blend==='screen'?'screen':l.blend==='overlay'?'overlay':'source-over');
        ctx.drawImage(s.buffer,0,0,s.res,s.res,(l.dx||0),(l.dy||0),s.res,s.res);
        ctx.restore();});
      return buf;
    }
  };


  /* ---- public API ---- */
  var PixelForge = {
    // Core (PixelSprite-compatible)
    sprite:spriteOf, draw:draw, gen:gen,
    rleEncode:rleEncode, rleDecode:rleDecode,
    parseColor:parseColor,
    clearCache:function(){cache={};},
    // Extended systems
    Animator:Animator,
    Spritesheet:Spritesheet,
    Palette:Palette,
    Layer:Layer,
    // Convenience: generate grid+palette directly (useful for Node/testing)
    generate:function(genName, res, palette, params){
      return gen[genName](res, palette, params);
    }
  };
  return PixelForge;

}));
