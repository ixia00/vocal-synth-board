/* 일러스트 얼굴 찾기: LBP 캐스케이드를 브라우저에서 돌린다.
   학습 데이터(face-data.js)는 lbpcascade_animeface를 변환한 것.
   The MIT License (MIT)
   Copyright (C) 2011 by nagadomi@nurs.or.jp
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
   documentation files (the "Software"), to deal in the Software without restriction, including without limitation
   the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
   to permit persons to whom the Software is furnished to do so, subject to the following conditions:
   The above copyright notice and this permission notice shall be included in all copies or substantial portions of
   the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
   THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
   CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
   DEALINGS IN THE SOFTWARE. */
{
const WIN=24,MAXSIDE=640;
let model;
const load=()=>model??=new Promise((ok,no)=>{ // 처음 쓸 때 한 번만 내려받는다
  const s=document.createElement('script');s.src='face-data.js';s.onload=()=>window.FACE_MODEL?ok(window.FACE_MODEL):no(Error('face-data.js'));s.onerror=no;document.head.append(s)}).catch(e=>{model=null;throw e});

function level(ctx,src,w,h,scale,M,out){ // 한 배율에서 훑기
  ctx.canvas.width=w;ctx.canvas.height=h;ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(src,0,0,w,h);
  const d=ctx.getImageData(0,0,w,h).data,n=w*h,g=new Uint8Array(n),H=new Uint32Array(256);
  for(let i=0;i<n;i++)H[g[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8]++;
  const lut=new Uint8Array(256);let k=0;while(k<255&&!H[k])k++;const lo=H[k],den=Math.max(1,n-lo); // 명암 고르게
  for(let i=k+1,c=0;i<256;i++){c+=H[i];lut[i]=Math.round(c*255/den)}
  const W=w+1,I=new Uint32Array(W*(h+1));
  for(let y=0;y<h;y++)for(let x=0,s=0;x<w;x++){s+=lut[g[y*w+x]];I[(y+1)*W+x+1]=I[y*W+x+1]+s}
  const R=M.rects.map(([x,y,a,b])=>[0,1,2,3].flatMap(j=>[0,1,2,3].map(i=>(y+j*b)*W+x+i*a)));
  const step=scale>2?1:2;
  for(let y=0;y+WIN<=h;y+=step)for(let x=0;x+WIN<=w;x+=step){
    const o=y*W+x;let ok=true;
    for(const st of M.stages){let sum=0;
      for(let q=1;q<st.length;q++){const c=st[q],p=R[c[0]],v=(a,b,e,f)=>I[o+p[f]]-I[o+p[b]]-I[o+p[e]]+I[o+p[a]];
        const m=v(5,6,9,10);
        const code=(v(0,1,4,5)>=m?128:0)|(v(1,2,5,6)>=m?64:0)|(v(2,3,6,7)>=m?32:0)|(v(6,7,10,11)>=m?16:0)|(v(10,11,14,15)>=m?8:0)|(v(9,10,13,14)>=m?4:0)|(v(8,9,12,13)>=m?2:0)|(v(4,5,8,9)>=m?1:0);
        sum+=c[1+(code>>5)]>>>(code&31)&1?c[9]:c[10]}
      if(sum<st[0]){ok=false;break}}
    if(ok)out.push([x*scale,y*scale,WIN*scale])}}

function group(a,min){ // 겹친 후보 묶기
  const G=[];
  for(const r of a){const g=G.find(g=>{const x=g.x/g.n,y=g.y/g.n,s=g.s/g.n,d=.25*Math.min(s,r[2]);return Math.abs(x-r[0])<d&&Math.abs(y-r[1])<d&&Math.abs(x+s-r[0]-r[2])<d&&Math.abs(y+s-r[1]-r[2])<d});
    if(g){g.x+=r[0];g.y+=r[1];g.s+=r[2];g.n++}else G.push({x:r[0],y:r[1],s:r[2],n:1})}
  return G.filter(g=>g.n>=min).map(g=>({x:g.x/g.n,y:g.y/g.n,s:g.s/g.n,n:g.n}))}

/* 그림(canvas)에서 얼굴 정사각형 목록 [{x,y,s}]을 원본 픽셀로 돌려준다. 유력한 것부터. */
const upright=async(src,iw,ih)=>{
  const M=await load(),k=Math.min(1,MAXSIDE/Math.max(iw,ih)),bw=iw*k,bh=ih*k,ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),out=[];
  for(let s=1;Math.min(bw,bh)/s>=WIN;s*=1.1){level(ctx,src,Math.round(bw/s),Math.round(bh/s),s,M,out);await new Promise(r=>setTimeout(r))}
  let f=group(out,4);
  f=f.filter(a=>!f.some(b=>b!==a&&(b.n>a.n||(b.n===a.n&&b.s>a.s))&&a.x+a.s/2>b.x&&a.x+a.s/2<b.x+b.s&&a.y+a.s/2>b.y&&a.y+a.s/2<b.y+b.s));
  return f.sort((a,b)=>b.s*Math.sqrt(b.n)-a.s*Math.sqrt(a.n)).map(a=>({x:a.x/k,y:a.y/k,s:a.s/k,n:a.n}))};
window.findFaces=async src=>{
  const w=src.width,h=src.height,r=await upright(src,w,h);if(r.length)return r;
  if(h>w*1.2){ // 전신 그림: 위쪽만 크게 다시 본다
    const c=document.createElement('canvas');c.width=w;c.height=Math.round(h*.42);c.getContext('2d').drawImage(src,0,0);
    const q=await upright(c,w,c.height);if(q.length)return q}
  for(const t of[-.35,.35]){ // 못 찾으면 고개를 기울인 경우도 본다
    const k=Math.min(1,MAXSIDE/Math.max(w,h)),c=document.createElement('canvas'),C=Math.cos(t),S=Math.sin(t),W=Math.ceil((w*C+h*Math.abs(S))*k),H=Math.ceil((h*C+w*Math.abs(S))*k);
    c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.translate(W/2,H/2);x.rotate(t);x.scale(k,k);x.drawImage(src,-w/2,-h/2);
    const q=await upright(c,W,H);
    if(q.length)return q.map(a=>{const X=a.x+a.s/2-W/2,Y=a.y+a.s/2-H/2,s=a.s/k;return{x:(X*C+Y*S)/k+w/2-s/2,y:(-X*S+Y*C)/k+h/2-s/2,s,n:a.n}})}
  return[]};
}
