/**
 * The two-ink print, as a fragment shader.
 *
 * Each ink is a rotated grid of dots that never moves. Pictures sit underneath
 * and decide how large each dot is: red is the key ink, green the second one.
 * Two pictures are loaded at a time, and `mixT` reprints the first as the
 * second, sweeping across like a press. Bass swims because its picture is bent
 * before it is read.
 */
export const HALFTONE = `precision highp float;
uniform sampler2D A,B;
uniform vec2 R,M,off;
uniform vec4 bA,bB,bP;
uniform float t,cell,mixT,ink,on,flipA,flipB,swimA,swimB;
uniform vec3 key,second,P;

vec2 place(vec2 p,vec4 box,float flip,float swim){
  vec2 u=(p-box.xy)/box.zw;
  if(flip>.5)u.x=1.-u.x;
  float k=u.x*u.x;
  u.y+=swim*(.034*k+.004)*sin(u.x*4.6-t*2.);
  u.x+=swim*.006*sin(t*1.1)*k;
  return u;
}
vec2 read(sampler2D picture,vec2 u){
  vec2 inside=step(vec2(0.),u)*step(u,vec2(1.));
  return texture2D(picture,u).rg*inside.x*inside.y;
}
float ink1(vec2 z,int which){
  vec2 a=read(A,place(z,bA,flipA,swimA));
  vec2 b=read(B,place(z,bB,flipB,swimB));
  float s=clamp(mixT*1.7-z.x/R.x*.7,0.,1.);
  vec2 c=mix(a,b,s*s*(3.-2.*s));
  vec2 d=((z-bP.xy)/bP.zw-P.xy)*vec2(1.5,1.);
  float near=1.-smoothstep(P.z*.75,P.z,length(d));
  float v=which==0?c.r*mix(1.,.34,on*(1.-near)):c.g*mix(1.,.6,on*(1.-near))+step(.02,c.g)*near*on*.5;
  return v*ink*(1.+.5*max(0.,1.-length(z-M)/(cell*26.)));
}
float grid(vec2 p,float angle,int which){
  float c=cos(angle),n=sin(angle);
  vec2 q=mat2(c,-n,n,c)*p,base=floor(q/cell-.5);
  float v=0.;
  for(int i=0;i<2;i++)for(int j=0;j<2;j++){
    vec2 g=(base+vec2(float(i),float(j))+.5)*cell;
    float r=cell*.735*sqrt(clamp(ink1(mat2(c,n,-n,c)*g,which),0.,1.2));
    v=max(v,smoothstep(.75,-.75,length(q-g)-r)*step(.4,r));
  }
  return v;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
  float s=grid(p-off,1.309,1),k=grid(p,.262,0),a=max(k,s);
  gl_FragColor=vec4(mix(second,key,k)*a,a);
}`;
