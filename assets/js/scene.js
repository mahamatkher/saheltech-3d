/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */const Q=`
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
  float dune(vec2 p, float wind, float hold){
    float ridge = sin(p.x*0.42 + wind*0.6 + fbm(p*0.25)*3.0);
    ridge = pow(ridge*0.5+0.5, 1.6);
    float h = ridge*1.15 + fbm(vec2(p.x*0.22 + wind*0.35, p.y*0.45))*1.4;
    h += sin(p.x*3.2 + p.y*0.8 + wind*3.0)*0.03*(1.0+hold*3.0);
    return h*(1.0 + hold*0.9) - 1.0;
  }
`,$=`precision highp float;
uniform mat4 uView, uProj;
uniform float uWind, uTime, uHold, uMouseAmt, uPixel;
uniform vec2 uMouse;
`,ie=$+Q+`
  attribute vec3 position; attribute float aRow;
  varying float vRow, vGlow, vCrest, vX, vHold;
  void main(){
    vec3 p = position;
    vHold = uHold;
    float h = dune(p.xz, uWind, uHold);
    float d = distance(p.xz, uMouse);
    p.y = h + exp(-d*d*0.35)*1.35*uMouseAmt + sin(d*3.2 - uTime*4.0)*exp(-d*0.55)*0.12*uMouseAmt;
    vGlow = exp(-d*d*0.22) * uMouseAmt;
    vCrest = smoothstep(0.35, 1.3, h);
    vRow = aRow; vX = p.x;
    gl_Position = uProj * uView * vec4(p, 1.0);
  }`,se=`precision mediump float;
  uniform vec3 uInk, uAccent, uSand;
  varying float vRow, vGlow, vCrest, vX, vHold;
  void main(){
    float uHold = vHold;
    float far = smoothstep(0.0, 0.55, vRow);
    float near = 1.0 - smoothstep(0.86, 1.0, vRow);
    float side = 1.0 - smoothstep(11.0, 17.5, abs(vX));
    vec3 col = mix(uInk, uSand, vCrest*0.35*uHold);
    col = mix(col, uAccent, clamp(vGlow*1.2 + uHold*vCrest*0.7, 0.0, 1.0));
    float a = (0.10 + 0.42*far) * near * side + vGlow*0.55;
    gl_FragColor = vec4(col, a * (0.55 + 0.45*far));
  }`,ue=$+Q+`
  attribute vec3 position; attribute float aSeed;
  varying float vA, vHold;
  void main(){
    vec3 p = position;
    vHold = uHold;
    p.x = mod(p.x + 18.0 + uWind*(1.5 + aSeed*2.5), 36.0) - 18.0;
    p.y = dune(p.xz, uWind, uHold) + 0.05 + p.y*(0.25 + uHold*2.2) + sin(uTime*1.3 + aSeed*30.0)*0.08;
    vec4 mv = uView * vec4(p, 1.0);
    gl_Position = uProj * mv;
    gl_PointSize = (1.0 + aSeed*1.6) * uPixel * (6.0 / -mv.z);
    vA = (0.22 + uHold*0.6) * (1.0 - smoothstep(13.0, 18.0, abs(p.x))) * (0.4 + aSeed*0.6);
  }`,le=`precision mediump float;
  uniform vec3 uSand, uInk;
  varying float vA, vHold;
  void main(){
    float uHold = vHold;
    float m = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(mix(uInk, uSand, 0.4 + uHold*0.5), m*vA);
  }`,O=r=>[1,3,5].map(n=>parseInt(r.slice(n,n+2),16)/255),fe=(r,n)=>[r[0]-n[0],r[1]-n[1],r[2]-n[2]],ee=(r,n)=>[r[1]*n[2]-r[2]*n[1],r[2]*n[0]-r[0]*n[2],r[0]*n[1]-r[1]*n[0]],z=(r,n)=>r[0]*n[0]+r[1]*n[1]+r[2]*n[2],V=r=>{const n=Math.hypot(r[0],r[1],r[2])||1;return[r[0]/n,r[1]/n,r[2]/n]};function ce(r,{small:n,reduce:T,onReady:oe,onFail:W}){const o=r.getContext("webgl",{antialias:!0,alpha:!0,depth:!1,premultipliedAlpha:!1,powerPreference:"low-power"});if(!o)return W("no WebGL"),null;const A=n?40:72,y=n?120:240,p=-18,F=18,x=-18,k=6,B=o.getExtension("KHR_parallel_shader_compile");function D(e,a){const i=o.createProgram();for(const[t,s]of[[o.VERTEX_SHADER,e],[o.FRAGMENT_SHADER,a]]){const f=o.createShader(t);o.shaderSource(f,s),o.compileShader(f),o.attachShader(i,f)}return o.linkProgram(i),i}const S=[D(ie,se),D(ue,le)],I=A*(y-1),d=new Float32Array(I*6),E=new Float32Array(I*2);let m=0,G=0;for(let e=0;e<A;e++){const a=x+(k-x)*(e/(A-1)),i=e/(A-1);for(let t=0;t<y-1;t++)d[m++]=p+(F-p)*(t/(y-1)),d[m++]=0,d[m++]=a,d[m++]=p+(F-p)*((t+1)/(y-1)),d[m++]=0,d[m++]=a,E[G++]=i,E[G++]=i}const w=n?700:2200,M=new Float32Array(w*3),j=new Float32Array(w);for(let e=0;e<w;e++)M[e*3]=p+Math.random()*(F-p),M[e*3+1]=Math.random(),M[e*3+2]=x+Math.random()*(k-x),j[e]=Math.random();const b=e=>{const a=o.createBuffer();return o.bindBuffer(o.ARRAY_BUFFER,a),o.bufferData(o.ARRAY_BUFFER,e,o.STATIC_DRAW),a},te=[{prog:S[0],mode:o.LINES,count:I*2,attrs:[["position",b(d),3],["aRow",b(E),1]]},{prog:S[1],mode:o.POINTS,count:w,attrs:[["position",b(M),3],["aSeed",b(j),1]]}],u={uInk:O("#1b1d22"),uAccent:O("#2f6bff"),uSand:O("#c4802e"),uWind:0,uTime:0,uHold:0,uMouseAmt:0,uMouse:[99,99],uPixel:1,uView:null,uProj:null};function ne(e){for(const[a,i]of Object.entries(u)){const t=o.getUniformLocation(e,a);!t||i===null||(typeof i=="number"?o.uniform1f(t,i):i.length===2?o.uniform2fv(t,i):i.length===3?o.uniform3fv(t,i):o.uniformMatrix4fv(t,!1,i))}}const l={fov:42,aspect:1,eye:[0,3.1,8.5],target:[0,0,-2.5]};function X(){const e=1/Math.tan(l.fov*Math.PI/360),a=.1,i=100;u.uProj=new Float32Array([e/l.aspect,0,0,0,0,e,0,0,0,0,(i+a)/(a-i),-1,0,0,2*i*a/(a-i),0]);const t=V(fe(l.eye,l.target)),s=V(ee([0,1,0],t)),f=ee(t,s),g=l.eye;return u.uView=new Float32Array([s[0],f[0],t[0],0,s[1],f[1],t[1],0,s[2],f[2],t[2],0,-z(s,g),-z(f,g),-z(t,g),1]),{x:s,y:f,z:t}}const R=[99,99],c={x:0,y:0,tx:0,ty:0};let H=X(),C=0,v=!1,h=0;function K(e,a){c.tx=e,c.ty=a;const i=Math.tan(l.fov*Math.PI/360),t=V([0,1,2].map(s=>-H.z[s]+H.x[s]*e*i*l.aspect+H.y[s]*a*i));if(t[1]<-1e-4){const s=(.2-l.eye[1])/t[1];R[0]=l.eye[0]+t[0]*s,R[1]=l.eye[2]+t[2]*s,C=1}}function re(e,a,i){if(!e||!a)return;const t=Math.min(i||1,n?1.5:2);r.width=Math.round(e*t),r.height=Math.round(a*t),o.viewport(0,0,r.width,r.height),l.aspect=e/a,l.fov=e/a<.8?58:42,u.uPixel=t}o.enable(o.BLEND),o.blendFunc(o.SRC_ALPHA,o.ONE_MINUS_SRC_ALPHA),o.clearColor(0,0,0,0);const Y=globalThis.requestAnimationFrame?e=>globalThis.requestAnimationFrame(e):e=>setTimeout(()=>e(performance.now()),16);let L=!0,P=0,U=performance.now(),_=0,q=!1;const Z=()=>{_||(U=performance.now(),_=Y(J))};function J(e){_=0;const a=Math.min((e-U)/1e3,.05);U=e,h+=((v?1:0)-h)*(v?a*1.4:a*2.6),u.uWind+=a*(T?.02:.12+h*1.6),u.uTime+=a,u.uHold=h;const i=1-Math.pow(.001,a);u.uMouse=[u.uMouse[0]+(R[0]-u.uMouse[0])*i,u.uMouse[1]+(R[1]-u.uMouse[1])*i],u.uMouseAmt+=(C-u.uMouseAmt)*Math.min(1,a*3),c.x+=(c.tx-c.x)*Math.min(1,a*2),c.y+=(c.ty-c.y)*Math.min(1,a*2),l.eye=[c.x*.6,3.1+c.y*.25+P*2.4+h*.3*Math.sin(e*.02),8.5-P*3],l.target=[0,-P*1.2,-2.5],H=X(),o.clear(o.COLOR_BUFFER_BIT);for(const t of te){o.useProgram(t.prog),ne(t.prog);for(const[s,f,g]of t.attrs){const N=o.getAttribLocation(t.prog,s);N<0||(o.bindBuffer(o.ARRAY_BUFFER,f),o.enableVertexAttribArray(N),o.vertexAttribPointer(N,g,o.FLOAT,!1,0,0))}o.drawArrays(t.mode,0,t.count);for(const[s]of t.attrs){const f=o.getAttribLocation(t.prog,s);f>=0&&o.disableVertexAttribArray(f)}}L&&(_=Y(J))}const ae=()=>S.every(e=>!B||o.getProgramParameter(e,B.COMPLETION_STATUS_KHR));return(function e(){if(!ae())return setTimeout(e,16);const a=S.find(i=>!o.getProgramParameter(i,o.LINK_STATUS));if(a){W(o.getProgramInfoLog(a));return}q=!0,L&&Z(),oe()})(),{move:K,down(e,a,i){i&&(v=!0),K(e,a)},up(){v=!1},leave(){C=0,v=!1},resize:re,visible(e){L=e,e&&q&&Z()},setScroll(e){P=e}}}if(typeof WorkerGlobalScope<"u"&&self instanceof WorkerGlobalScope){let r=null;self.onmessage=({data:n})=>{n.type==="init"?(r=ce(n.canvas,{small:n.small,reduce:n.reduce,onReady:()=>self.postMessage({type:"ready"}),onFail:T=>self.postMessage({type:"fail",why:String(T||"")})}),r&&r.resize(n.w,n.h,n.dpr)):r&&typeof r[n.type]=="function"&&r[n.type](...n.args||[])}}export{ce as createDunes};
