/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */const ee=`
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
`,oe=`precision highp float;
uniform mat4 uView, uProj;
uniform float uWind, uTime, uHold, uMouseAmt, uPixel;
uniform vec2 uMouse;
`,ue=oe+ee+`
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
  }`,fe=`precision mediump float;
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
  }`,ce=oe+ee+`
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
  }`,de=`precision mediump float;
  uniform vec3 uSand, uInk;
  varying float vA, vHold;
  void main(){
    float uHold = vHold;
    float m = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(mix(uInk, uSand, 0.4 + uHold*0.5), m*vA);
  }`,V=n=>[1,3,5].map(t=>parseInt(n.slice(t,t+2),16)/255),pe=(n,t)=>[n[0]-t[0],n[1]-t[1],n[2]-t[2]],te=(n,t)=>[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]],W=(n,t)=>n[0]*t[0]+n[1]*t[1]+n[2]*t[2],k=n=>{const t=Math.hypot(n[0],n[1],n[2])||1;return[n[0]/t,n[1]/t,n[2]/t]};function me(n,{small:t,reduce:y,onHold:F,onReady:ne,onFail:B}){const o=n.getContext("webgl",{antialias:!0,alpha:!0,premultipliedAlpha:!1,powerPreference:"low-power"});if(!o)return B("no WebGL"),null;const A=t?40:72,x=t?120:240,v=-18,I=18,M=-18,D=6,G=o.getExtension("KHR_parallel_shader_compile");function j(e,r){const a=o.createProgram();for(const[i,s]of[[o.VERTEX_SHADER,e],[o.FRAGMENT_SHADER,r]]){const f=o.createShader(i);o.shaderSource(f,s),o.compileShader(f),o.attachShader(a,f)}return o.linkProgram(a),a}const S=[j(ue,fe),j(ce,de)],E=A*(x-1),m=new Float32Array(E*6),C=new Float32Array(E*2);let h=0,X=0;for(let e=0;e<A;e++){const r=M+(D-M)*(e/(A-1)),a=e/(A-1);for(let i=0;i<x-1;i++)m[h++]=v+(I-v)*(i/(x-1)),m[h++]=0,m[h++]=r,m[h++]=v+(I-v)*((i+1)/(x-1)),m[h++]=0,m[h++]=r,C[X++]=a,C[X++]=a}const w=t?700:2200,H=new Float32Array(w*3),K=new Float32Array(w);for(let e=0;e<w;e++)H[e*3]=v+Math.random()*(I-v),H[e*3+1]=Math.random(),H[e*3+2]=M+Math.random()*(D-M),K[e]=Math.random();const b=e=>{const r=o.createBuffer();return o.bindBuffer(o.ARRAY_BUFFER,r),o.bufferData(o.ARRAY_BUFFER,e,o.STATIC_DRAW),r},re=[{prog:S[0],mode:o.LINES,count:E*2,attrs:[["position",b(m),3],["aRow",b(C),1]]},{prog:S[1],mode:o.POINTS,count:w,attrs:[["position",b(H),3],["aSeed",b(K),1]]}],l={uInk:V("#1b1d22"),uAccent:V("#2f6bff"),uSand:V("#c4802e"),uWind:0,uTime:0,uHold:0,uMouseAmt:0,uMouse:[99,99],uPixel:1,uView:null,uProj:null};function ae(e){for(const[r,a]of Object.entries(l)){const i=o.getUniformLocation(e,r);!i||a===null||(typeof a=="number"?o.uniform1f(i,a):a.length===2?o.uniform2fv(i,a):a.length===3?o.uniform3fv(i,a):o.uniformMatrix4fv(i,!1,a))}}const u={fov:42,aspect:1,eye:[0,3.1,8.5],target:[0,0,-2.5]};function Y(){const e=1/Math.tan(u.fov*Math.PI/360),r=.1,a=100;l.uProj=new Float32Array([e/u.aspect,0,0,0,0,e,0,0,0,0,(a+r)/(r-a),-1,0,0,2*a*r/(r-a),0]);const i=k(pe(u.eye,u.target)),s=k(te([0,1,0],i)),f=te(i,s),p=u.eye;return l.uView=new Float32Array([s[0],f[0],i[0],0,s[1],f[1],i[1],0,s[2],f[2],i[2],0,-W(s,p),-W(f,p),-W(i,p),1]),{x:s,y:f,z:i}}const R=[99,99],c={x:0,y:0,tx:0,ty:0};let P=Y(),L=0,d=!1,g=0,U=[0,!1];function q(e,r){c.tx=e,c.ty=r;const a=Math.tan(u.fov*Math.PI/360),i=k([0,1,2].map(s=>-P.z[s]+P.x[s]*e*a*u.aspect+P.y[s]*r*a));if(i[1]<-1e-4){const s=(.2-u.eye[1])/i[1];R[0]=u.eye[0]+i[0]*s,R[1]=u.eye[2]+i[2]*s,L=1}}function ie(e,r,a){if(!e||!r)return;const i=Math.min(a||1,t?1.5:2);n.width=Math.round(e*i),n.height=Math.round(r*i),o.viewport(0,0,n.width,n.height),u.aspect=e/r,u.fov=e/r<.8?58:42,l.uPixel=i}o.enable(o.BLEND),o.blendFunc(o.SRC_ALPHA,o.ONE_MINUS_SRC_ALPHA),o.clearColor(0,0,0,0);const Z=globalThis.requestAnimationFrame?e=>globalThis.requestAnimationFrame(e):e=>setTimeout(()=>e(performance.now()),16);let N=!0,_=0,O=performance.now(),T=0,J=!1;const Q=()=>{T||(O=performance.now(),T=Z($))};function $(e){T=0;const r=Math.min((e-O)/1e3,.05);O=e,g+=((d?1:0)-g)*(d?r*1.4:r*2.6);const a=d?Math.round(Math.min(1,g/.95)*100)/100:0;(a!==U[0]||d!==U[1])&&(U=[a,d],F(a,d)),l.uWind+=r*(y?.02:.12+g*1.6),l.uTime+=r,l.uHold=g;const i=1-Math.pow(.001,r);l.uMouse=[l.uMouse[0]+(R[0]-l.uMouse[0])*i,l.uMouse[1]+(R[1]-l.uMouse[1])*i],l.uMouseAmt+=(L-l.uMouseAmt)*Math.min(1,r*3),c.x+=(c.tx-c.x)*Math.min(1,r*2),c.y+=(c.ty-c.y)*Math.min(1,r*2),u.eye=[c.x*.6,3.1+c.y*.25+_*2.4+g*.3*Math.sin(e*.02),8.5-_*3],u.target=[0,-_*1.2,-2.5],P=Y(),o.clear(o.COLOR_BUFFER_BIT);for(const s of re){o.useProgram(s.prog),ae(s.prog);for(const[f,p,le]of s.attrs){const z=o.getAttribLocation(s.prog,f);z<0||(o.bindBuffer(o.ARRAY_BUFFER,p),o.enableVertexAttribArray(z),o.vertexAttribPointer(z,le,o.FLOAT,!1,0,0))}o.drawArrays(s.mode,0,s.count);for(const[f]of s.attrs){const p=o.getAttribLocation(s.prog,f);p>=0&&o.disableVertexAttribArray(p)}}N&&(T=Z($))}const se=()=>S.every(e=>!G||o.getProgramParameter(e,G.COMPLETION_STATUS_KHR));return(function e(){if(!se())return setTimeout(e,16);const r=S.find(a=>!o.getProgramParameter(a,o.LINK_STATUS));if(r){B(o.getProgramInfoLog(r));return}J=!0,N&&Q(),ne()})(),{move:q,down(e,r,a){a&&(d=!0),q(e,r)},up(){d=!1},leave(){L=0,d=!1},resize:ie,visible(e){N=e,e&&J&&Q()},setScroll(e){_=e}}}if(typeof WorkerGlobalScope<"u"&&self instanceof WorkerGlobalScope){let n=null;self.onmessage=({data:t})=>{t.type==="init"?(n=me(t.canvas,{small:t.small,reduce:t.reduce,onHold:(y,F)=>self.postMessage({type:"hold",p:y,holding:F}),onReady:()=>self.postMessage({type:"ready"}),onFail:y=>self.postMessage({type:"fail",why:String(y||"")})}),n&&n.resize(t.w,t.h,t.dpr)):n&&typeof n[t.type]=="function"&&n[t.type](...t.args||[])}}export{me as createDunes};
