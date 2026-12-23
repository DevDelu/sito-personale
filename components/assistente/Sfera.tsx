"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { FaseVoce } from "@/hooks/useConversazioneVocale";
import st from "./assistente.module.css";

// La sfera dell'assistente: una goccia di vetro con dentro veli di luce bordeaux,
// rosa e ambra che si intrecciano. Disegnata in WebGL (nessuna libreria, un solo quadrato): quando Lorenzo
// parla il bordo si increspa col volume, mentre Radar pensa i veli corrono. Senza WebGL
// resta il gradiente CSS sotto; con "riduci movimento" è un'immagine ferma.

const VERTICI = "attribute vec2 p;varying vec2 u;void main(){u=p;gl_Position=vec4(p,0.,1.);}";

const FRAMMENTI = `
precision highp float;
varying vec2 u;
uniform float t,e,px;
// Un nastro di luce: nitido lungo la cresta, sfumato da un lato solo come un velo.
float velo(vec2 p,float k,float v,float amp,float fase){
  float y=amp*(sin(p.x*k+t*v+fase)+.55*sin(p.x*k*1.9-t*v*.7+fase*2.3));
  float d=p.y-y;
  float cresta=.012/(abs(d)+.012);
  float coda=exp(-abs(d)*(d<0.?3.2:13.));
  return cresta*.55+coda*.6;
}
void main(){
  float a=atan(u.y,u.x);
  // Il bordo respira appena; con la voce si increspa.
  float onda=sin(a*3.+t*1.1)*.5+sin(a*5.-t*1.6)*.3+sin(a*2.-t*.7)*.4;
  float raggio=.86+onda*(.008+e*.05)+e*.05;
  float r=length(u)/raggio;
  float bordo=1.-smoothstep(1.-2.5*px,1.,r);
  if(bordo<=0.){gl_FragColor=vec4(0.);return;}
  float z=sqrt(max(0.,1.-r*r));
  vec3 N=vec3(u/raggio,z);
  // Dentro il vetro lo spazio si curva verso il bordo, come in una lente.
  vec2 q=N.xy*(1.15+.45*(1.-z));
  float g=t*.17;
  mat2 m1=mat2(cos(g),-sin(g),sin(g),cos(g));
  mat2 m2=mat2(cos(-g*.8+2.1),-sin(-g*.8+2.1),sin(-g*.8+2.1),cos(-g*.8+2.1));
  mat2 m3=mat2(cos(g*.6+4.),-sin(g*.6+4.),sin(g*.6+4.),cos(g*.6+4.));
  float amp=.17+e*.3;
  vec3 col=mix(vec3(.42,.09,.19),vec3(.16,.03,.08),smoothstep(-.7,.8,-N.y+N.x*.4));
  col+=vec3(.86,.24,.38)*velo(m1*q,2.3,.9,amp,0.)*.8;
  col+=vec3(1.,.55,.35)*velo(m2*q,2.7,-.75,amp*.85,1.7)*.5;
  col+=vec3(1.,.7,.78)*velo(m3*q,2.,.6,amp*1.1,3.9)*.45;
  col*=.55+.6*z;
  col=1.-exp(-col*2.1);
  float fr=pow(1.-z,2.4);
  col=mix(col,vec3(1.,.8,.8),fr*(.5+.35*max(0.,N.y*.6-N.x*.5+.3)));
  col+=vec3(1.)*pow(max(0.,dot(N,normalize(vec3(-.45,.62,.66)))),60.)*.5;
  col+=vec3(1.,.8,.75)*pow(max(0.,dot(N,normalize(vec3(.5,-.66,.56)))),12.)*.2;
  gl_FragColor=vec4(min(col,1.)*bordo,bordo);
}`;

// velocità dei veli ed energia di base per ogni fase
const PASSO: Record<FaseVoce, [number, number]> = {
  spento: [0.55, 0.08],
  avvio: [0.9, 0.15],
  ascolto: [0.8, 0.14],
  registro: [1.2, 0.2],
  penso: [2.6, 0.3],
  parlo: [1.5, 0.4],
};

export function Sfera({ misura, fase, livello }: { misura: number; fase: FaseVoce; livello: RefObject<number> }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const faseRef = useRef(fase);
  useEffect(() => {
    faseRef.current = fase;
  }, [fase]);

  useEffect(() => {
    const el = tela.current;
    const gl = el?.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!el || !gl) return;
    const lato = Math.round(misura * Math.min(3, window.devicePixelRatio || 1));
    el.width = el.height = lato;
    const programma = gl.createProgram();
    for (const [tipo, testo] of [[gl.VERTEX_SHADER, VERTICI], [gl.FRAGMENT_SHADER, FRAMMENTI]] as const) {
      const s = gl.createShader(tipo);
      if (!s) return;
      gl.shaderSource(s, testo);
      gl.compileShader(s);
      gl.attachShader(programma, s);
    }
    gl.linkProgram(programma);
    if (!gl.getProgramParameter(programma, gl.LINK_STATUS)) return;
    gl.useProgram(programma);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(programma, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, lato, lato);
    gl.uniform1f(gl.getUniformLocation(programma, "px"), 2 / lato);
    const uT = gl.getUniformLocation(programma, "t");
    const uE = gl.getUniformLocation(programma, "e");
    el.dataset.pronta = "true";

    const ferma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tempo = 4;
    let velocita = PASSO.spento[0];
    let energia = PASSO.spento[1];
    let prima = 0;
    let giro = 0;
    const disegna = (ora: number) => {
      const dt = prima ? Math.min(0.05, (ora - prima) / 1000) : 0;
      prima = ora;
      const [v, base] = PASSO[faseRef.current];
      // Tutto cambia con dolcezza: mai scatti tra una fase e l'altra.
      velocita += (v - velocita) * Math.min(1, dt * 3);
      energia += (Math.min(1, base + livello.current * 0.8) - energia) * Math.min(1, dt * 10);
      tempo += dt * velocita;
      gl.uniform1f(uT, tempo);
      gl.uniform1f(uE, energia);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!ferma) giro = requestAnimationFrame(disegna);
    };
    giro = requestAnimationFrame(disegna);
    // Se il telefono toglie la grafica all'app, si torna al gradiente.
    const persa = () => {
      cancelAnimationFrame(giro);
      delete el.dataset.pronta;
    };
    el.addEventListener("webglcontextlost", persa);
    return () => {
      cancelAnimationFrame(giro);
      el.removeEventListener("webglcontextlost", persa);
    };
  }, [misura, livello]);

  return (
    <span className={st.sfera} style={{ width: misura, height: misura }} aria-hidden>
      <canvas ref={tela} />
    </span>
  );
}
