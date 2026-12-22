// Short vertical «Adivina con emojis»: 6 rondas de fácil a imposible, 3 opciones,
// cuenta atrás de 3 s y respuesta con confeti. Los tiempos salen del props.json de voz.py.
import React from "react";
import {
  AbsoluteFill, Audio, cancelRender, Composition, continueRender, delayRender, interpolate, random, registerRoot,
  Sequence, spring, staticFile, useCurrentFrame,
} from "remotion";
import { Palo, Pose } from "./Palo";

const FPS = 30;
const s = (seg: number) => Math.round(seg * FPS);
const TINTA = "#17171c";
const FUENTE = "Fredoka, 'Arial Rounded MT Bold', 'Segoe UI', sans-serif";
const EMOJI = "'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
const NIVELES = ["FÁCIL", "FÁCIL+", "MEDIO", "DIFÍCIL", "EXPERTO", "IMPOSIBLE"];
const COLOR = ["#22c55e", "#14b8a6", "#f59e0b", "#f97316", "#ef4444", "#a21caf"];
const FONDO = [["#7c3aed", "#2e1065"], ["#db2777", "#500724"], ["#2563eb", "#0b1f5c"], ["#ea580c", "#5a1c05"], ["#dc2626", "#4c0519"], ["#9b1fc4", "#1e0536"]];

type Ronda = { pista?: string; emojis: string[]; opciones: string[]; correcta: number; dato?: string };
type Datos = {
  receta: { tema: string; musica: string; rondas: Ronda[]; formato?: string; sombra?: boolean; tema_visible?: string; gancho?: string; estilo?: number; vol?: number; directo?: boolean };
  carpeta: string; intro: number; outro: number; rondas: { q: number; a: number; d?: number }[];
};

const tiempos = (d: Datos) => {
  const intro = d.receta.directo ? 0 : Math.max(s(2.4), s(d.intro + 0.4));
  let t = intro;
  const r = d.rondas.map((o) => {
    const de = t;
    const q = s(0.2);
    const cuenta = q + s(Math.max(o.q + 0.1, 1.2));
    const revela = cuenta + s(3);
    const voz = revela + s(0.25);
    const dato = voz + s(Math.max(o.a + 0.3, 1.1)); // dato curioso
    const dura = o.d ? dato + s(o.d + 0.7) : voz + s(Math.max(o.a + 0.6, 1.7));
    t += dura;
    return { de, q, cuenta, revela, voz, dato, dura };
  });
  const outro = { de: t, dura: s(d.outro + 1.6) };
  return { intro, r, outro, total: t + outro.dura };
};

if (typeof window !== "undefined" && typeof FontFace !== "undefined") {
  const espera = delayRender("Cargando Fredoka");
  const ff = new FontFace("Fredoka", `url(${staticFile("quiz/fredoka.ttf")}) format("truetype")`, { weight: "300 700" });
  ff.load().then((f) => { document.fonts.add(f); continueRender(espera); }).catch((e) => cancelRender(e));
}

const cabe = (txt: string, max: number, ancho: number) => Math.min(max, Math.floor(ancho / (0.56 * Math.max(1, txt.length))));

const Texto: React.FC<{ children: React.ReactNode; size: number; color?: string; borde?: number; style?: React.CSSProperties }> = ({
  children, size, color = "#fff", borde = 0, style,
}) => (
  <div style={{
    fontFamily: FUENTE, fontWeight: 700, fontSize: size, color, lineHeight: 1.08, textAlign: "center",
    WebkitTextStroke: borde ? `${borde}px ${TINTA}` : undefined, paintOrder: "stroke fill",
    textShadow: borde ? `0 ${borde * 0.8}px 0 ${TINTA}` : undefined, ...style,
  }}>{children}</div>
);

const Emo: React.FC<{ e: string; size: number; style?: React.CSSProperties }> = ({ e, size, style }) => (
  <div style={{ fontFamily: EMOJI, fontSize: size, lineHeight: 1.15, ...style }}>{e}</div>
);

const FONDOS = [FONDO,
  [["#0f766e", "#042f2e"], ["#4338ca", "#1e1b4b"], ["#b45309", "#451a03"], ["#be123c", "#4c0519"], ["#15803d", "#052e16"], ["#1d4ed8", "#0f172a"]],
  [["#334155", "#020617"], ["#a21caf", "#3b0764"], ["#0369a1", "#082f49"], ["#9f1239", "#3f0617"], ["#4d7c0f", "#1a2e05"], ["#6d28d9", "#1e0b4b"]]];
const Fondo: React.FC<{ n: number; emojis: string[]; estilo?: number }> = ({ n, emojis, estilo = 0 }) => {
  const f = useCurrentFrame();
  const [c1, c2] = FONDOS[estilo % 3][n % 6];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 35%, ${c1} 0%, ${c2} 115%)` }}>
      {Array.from({ length: 16 }).map((_, i) => {
        const x = random(`x${i}`) * 1080 - 40;
        const y = ((random(`y${i}`) * 2100 - f * (1.2 + random(`v${i}`) * 2)) % 2100 + 2100) % 2100 - 100;
        return <Emo key={i} e={emojis[i % emojis.length]} size={50 + random(`r${i}`) * 60}
          style={{ position: "absolute", left: x, top: y, opacity: 0.14, transform: `rotate(${f * (random(`g${i}`) - 0.5) * 2}deg)` }} />;
      })}
    </AbsoluteFill>
  );
};

const Logo: React.FC<{ t?: number }> = ({ t = 1 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12 * t, background: "#fff", padding: `${8 * t}px ${28 * t}px ${8 * t}px ${18 * t}px`, borderRadius: 999, border: `${6 * t}px solid ${TINTA}`, boxShadow: `0 ${7 * t}px 0 ${TINTA}` }}>
    <Emo e="⚽" size={46 * t} />
    <Texto size={44 * t} color={TINTA}>FÚTBOL <span style={{ color: "#16a34a" }}>QUIZ</span></Texto>
  </div>
);

const Barra: React.FC<{ i: number; total: number; f: number }> = ({ i, total, f }) => (
  <div style={{ position: "absolute", top: 70, width: 1080, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <Logo t={0.82} />
      <div style={{ background: COLOR[i], border: `6px solid ${TINTA}`, borderRadius: 999, padding: "6px 28px", boxShadow: `0 7px 0 ${TINTA}`, transform: `scale(${spring({ frame: f - 4, fps: FPS, config: { damping: 8 } })}) rotate(${Math.sin(f / 6) * 2}deg)` }}>
        <Texto size={40} borde={5}>{i + 1}/{total} · {(total === 4 ? ["FÁCIL", "FÁCIL+", "MEDIO", "IMPOSIBLE"] : NIVELES)[i]}</Texto>
      </div>
    </div>
    <div style={{ display: "flex", gap: 10 }}>
      {Array.from({ length: total }).map((_, k) => (
        <div key={k} style={{ width: 120, height: 22, borderRadius: 99, border: `5px solid ${TINTA}`, background: k <= i ? COLOR[k] : "rgba(255,255,255,.3)" }} />
      ))}
    </div>
  </div>
);

const Confeti: React.FC<{ desde: number; x: number; y: number }> = ({ desde, x: x0, y: y0 }) => {
  const f = useCurrentFrame() - desde;
  if (f < 0 || f > 55) return null;
  const colores = ["#ffd23f", "#ff5c8a", "#3a86ff", "#2ec4b6", "#fff", "#ff9f1c"];
  return (
    <svg width={1080} height={1920} style={{ position: "absolute" }}>
      {Array.from({ length: 60 }).map((_, i) => {
        const ang = random(`a${i}`) * Math.PI * 2;
        const vel = 12 + random(`s${i}`) * 24;
        const x = x0 + Math.cos(ang) * vel * f;
        const y = y0 + Math.sin(ang) * vel * f * 0.8 + 0.9 * f * f;
        return <rect key={i} x={x} y={y} width={16} height={28} rx={4} fill={colores[i % 6]} transform={`rotate(${f * 14 + i * 37} ${x + 8} ${y + 14})`} opacity={interpolate(f, [35, 55], [1, 0], { extrapolateLeft: "clamp" })} />;
      })}
    </svg>
  );
};

type T = ReturnType<typeof tiempos>["r"][number];

const Opcion: React.FC<{ txt: string; i: number; f: number; t: T; buena: boolean }> = ({ txt, i, f, t, buena }) => {
  const entra = spring({ frame: f - 5 - i * 4, fps: FPS, config: { damping: 13, stiffness: 140 } });
  const rev = f >= t.revela;
  const k = rev ? spring({ frame: f - t.revela, fps: FPS, config: { damping: 8 } }) : 0;
  const tiembla = rev && !buena ? Math.sin((f - t.revela) * 2.2) * 14 * Math.max(0, 1 - (f - t.revela) / 12) : 0;
  return (
    <div style={{
      position: "absolute", left: 60, top: 1160 + i * 142, width: 840, height: 120, borderRadius: 30, background: rev ? (buena ? "#2fd36b" : "#ff4d5e") : "#fff",
      border: `7px solid ${TINTA}`, boxShadow: `0 10px 0 ${TINTA}`, display: "flex", alignItems: "center", gap: 22, padding: "0 22px",
      transform: `translateX(${(1 - entra) * 1100 + tiembla}px) scale(${buena && rev ? 1 + 0.07 * k : 1})`, opacity: rev && !buena ? 0.65 : 1,
    }}>
      <div style={{ width: 76, height: 76, borderRadius: 99, background: rev ? "#fff" : ["#1e7be6", "#f59e0b", "#a21caf"][i], border: `6px solid ${TINTA}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Texto size={44} color={rev ? TINTA : "#fff"}>{rev ? (buena ? "✓" : "✗") : "ABC"[i]}</Texto>
      </div>
      <Texto size={cabe(txt, 62, 670)} color={rev ? "#fff" : TINTA} borde={rev ? 4 : 0} style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap" }}>{txt}</Texto>
    </div>
  );
};

const Cuenta: React.FC<{ f: number; t: T }> = ({ f, t }) => {
  if (f < t.cuenta || f >= t.revela) return null;
  const restante = 3 - (f - t.cuenta) / FPS;
  const num = Math.ceil(restante);
  const color = num === 3 ? "#22c55e" : num === 2 ? "#ffd23f" : "#ff4d4d";
  const latido = 1 + 0.18 * Math.max(0, 1 - ((f - t.cuenta) % FPS) / 7);
  return (
    <svg width={210} height={210} style={{ position: "absolute", left: 435, top: 885, transform: `scale(${latido})` }}>
      <circle cx={105} cy={105} r={92} fill="#fff" stroke={TINTA} strokeWidth={9} />
      <circle cx={105} cy={105} r={74} fill="none" stroke={color} strokeWidth={22} strokeLinecap="round" strokeDasharray={2 * Math.PI * 74} strokeDashoffset={2 * Math.PI * 74 * (1 - restante / 3)} transform="rotate(-90 105 105)" />
      <text x={105} y={138} textAnchor="middle" fontFamily={FUENTE} fontWeight={700} fontSize={96} fill={TINTA}>{num}</text>
    </svg>
  );
};

const RondaV: React.FC<{ d: Datos; i: number; t: T }> = ({ d, i, t }) => {
  const f = useCurrentFrame();
  const r = d.receta.rondas[i];
  const rev = f >= t.revela;
  const panel = spring({ frame: f, fps: FPS, config: { damping: 12, stiffness: 120 } });
  const tam = r.emojis.length > 3 ? 170 : r.emojis.length > 2 ? 210 : 300;
  return (
    <AbsoluteFill>
      <Fondo n={i} emojis={r.emojis} estilo={d.receta.estilo} />
      <Barra i={i} total={d.receta.rondas.length} f={f} />
      <Texto size={58} borde={7} style={{ position: "absolute", top: 262, width: 1080 }}>{r.pista ? "¿QUÉ SERÁ?" : d.receta.tema === "jugador" ? "¿QUIÉN ES?" : "¿QUÉ EQUIPO ES?"}</Texto>
      <div style={{ position: "absolute", left: 50, top: 370, width: 980, height: 490, borderRadius: 48, background: "linear-gradient(180deg,#fff,#eef2ff)", border: `9px solid ${TINTA}`, boxShadow: `0 14px 0 ${TINTA}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 30, transform: `scale(${0.6 + 0.4 * panel})` }}>
        {r.pista ? <div style={{ padding: "0 50px", textAlign: "center", fontFamily: "Fredoka, sans-serif", fontWeight: 700, fontSize: r.pista.length > 70 ? 62 : 74, lineHeight: 1.18, color: TINTA, transform: `scale(${spring({ frame: f - 3, fps: FPS, config: { damping: 10 } })})` }}>🔎 {r.pista}</div> : r.emojis.map((e, k) => {
          const p = spring({ frame: f - 3 - k * 6, fps: FPS, config: { damping: 8 } });
          return <Emo key={k} e={e} size={tam} style={{ transform: `scale(${p}) translateY(${Math.sin(f / 9 + k * 2) * 14}px) rotate(${Math.sin(f / 14 + k) * 5}deg)`, filter: d.receta.sombra && !rev ? "brightness(0)" : undefined }} />;
        })}
      </div>
      {rev && (
        <div style={{ position: "absolute", top: 930, width: 1080, display: "flex", justifyContent: "center" }}>
          <div style={{ background: "#ffd23f", border: `8px solid ${TINTA}`, borderRadius: 28, padding: "4px 44px", boxShadow: `0 10px 0 ${TINTA}`, transform: `scale(${spring({ frame: f - t.revela, fps: FPS, config: { damping: 9 } })}) rotate(-2deg)` }}>
            <Texto size={cabe(r.opciones[r.correcta], 84, 760)} color={TINTA} style={{ whiteSpace: "nowrap" }}>{r.opciones[r.correcta]}</Texto>
          </div>
        </div>
      )}
      {d.receta.formato === "abierto" ? (
        !rev && <Texto size={84} borde={8} style={{ position: "absolute", top: 1230, width: 1080 }}>¿Cuál es?<br /><span style={{ color: "#ffd23f", fontSize: 60 }}>Sin opciones</span></Texto>
      ) : r.opciones.map((o, k) => <Opcion key={k} txt={o} i={k} f={f} t={t} buena={k === r.correcta} />)}
      {r.dato && d.rondas[i].d && f >= t.dato ? (
        <div style={{ position: "absolute", left: 30, top: 1155, width: 1020, height: 430, background: "#fff", border: `8px solid ${TINTA}`, borderRadius: 40, boxShadow: `0 12px 0 ${TINTA}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22, padding: "0 44px", boxSizing: "border-box", transform: `scale(${spring({ frame: f - t.dato, fps: FPS, config: { damping: 12 } })})` }}>
          <Texto size={cabe(r.opciones[r.correcta], 66, 820)} color="#16a34a">{r.opciones[r.correcta]}</Texto>
          <Texto size={52} color={TINTA} style={{ lineHeight: 1.2 }}>{r.dato}</Texto>
        </div>
      ) : null}
      {r.dato && d.rondas[i].d ? <Sequence from={t.dato}><Audio src={staticFile(`${d.carpeta}/d${i + 1}.mp3`)} /></Sequence> : null}
      <Cuenta f={f} t={t} />
      <Confeti desde={t.revela} x={480} y={d.receta.formato === "abierto" ? 1000 : 1220 + r.correcta * 142} />
      <Sequence durationInFrames={s(0.3)}><Audio src={staticFile(`${d.carpeta}/pop.wav`)} volume={0.6} /></Sequence>
      <Sequence from={t.q}><Audio src={staticFile(`${d.carpeta}/q${i + 1}.mp3`)} /></Sequence>
      {[0, 1, 2].map((k) => <Sequence key={k} from={t.cuenta + k * FPS} durationInFrames={s(0.3)}><Audio src={staticFile(`${d.carpeta}/tic.wav`)} volume={0.8} /></Sequence>)}
      <Sequence from={t.revela} durationInFrames={s(0.6)}><Audio src={staticFile(`${d.carpeta}/ding.wav`)} volume={0.7} /></Sequence>
      <Sequence from={t.voz}><Audio src={staticFile(`${d.carpeta}/a${i + 1}.mp3`)} /></Sequence>
    </AbsoluteFill>
  );
};

const POSES: Record<string, Pose> = {
  celebra: { bi: [-125, -155], bd: [125, 155], pi: [-18, -8], pd: [18, 8] },
  saluda: { bi: [-20, -8], bd: [110, 160], pi: [-12, -6], pd: [12, 6] },
};
const Muneco: React.FC<{ x: number; y: number; t: number; pose: Pose; habla: boolean }> = (p) => (
  <svg width={1080} height={1920} style={{ position: "absolute" }}><Palo x={p.x} y={p.y} t={p.t} pose={p.pose} cara="feliz" habla={p.habla} /></svg>
);

// El primer segundo enseña ya el reto: los emojis de la ronda más fácil, sin respuesta.
const Inicio: React.FC<{ d: Datos }> = ({ d }) => {
  const f = useCurrentFrame();
  const todos = d.receta.rondas.flatMap((r) => r.emojis);
  return (
    <AbsoluteFill>
      <Fondo n={0} emojis={todos} estilo={d.receta.estilo} />
      <div style={{ position: "absolute", top: 150, width: 1080, display: "flex", justifyContent: "center", transform: `scale(${spring({ frame: f, fps: FPS, config: { damping: 10 } })})` }}><Logo t={1.5} /></div>
      <div style={{ position: "absolute", top: 380, width: 1080 }}>
        <Texto size={110} borde={10}>ADIVINA EL<br />{(d.receta.tema_visible || d.receta.tema).toUpperCase()}</Texto>
        <Texto size={62} borde={6} color="#ffd23f" style={{ marginTop: 20 }}>{d.receta.tema === "pista" ? "con una pista" : d.receta.sombra ? "por su silueta" : "solo con emojis"}</Texto>
      </div>
      <div style={{ position: "absolute", top: 830, width: 1080, display: "flex", justifyContent: "center", gap: 30 }}>
        {d.receta.rondas[0].emojis.map((e, k) => <Emo key={k} e={e} size={260} style={{ filter: d.receta.sombra ? "brightness(0)" : undefined, transform: `scale(${spring({ frame: f - 2 - k * 5, fps: FPS, config: { damping: 8 } })}) rotate(${Math.sin(f / 8 + k) * 8}deg)` }} />)}
      </div>
      <div style={{ position: "absolute", top: 1240, width: 1080, display: "flex", justifyContent: "center", transform: `scale(${spring({ frame: f - 10, fps: FPS, config: { damping: 8 } }) * (1 + 0.05 * Math.sin(f / 4))}) rotate(-3deg)` }}>
        <div style={{ background: "#ff3b5c", border: `8px solid ${TINTA}`, borderRadius: 30, padding: "10px 40px", boxShadow: `0 10px 0 ${TINTA}` }}><Texto size={58} borde={5}>{d.receta.gancho || "¿Llegas a la 6?"}</Texto></div>
      </div>
      <Muneco x={890} y={1780} t={0.55} pose={POSES.saluda} habla={f < s(d.intro)} />
      <Audio src={staticFile(`${d.carpeta}/intro.mp3`)} />
    </AbsoluteFill>
  );
};

const Final: React.FC<{ d: Datos }> = ({ d }) => {
  const f = useCurrentFrame();
  const rs = d.receta.rondas;
  return (
    <AbsoluteFill>
      <Fondo n={5} emojis={rs.flatMap((r) => r.emojis)} estilo={d.receta.estilo} />
      <Texto size={104} borde={9} style={{ position: "absolute", top: 130, width: 1080 }}>¿Cuántas<br />acertaste?</Texto>
      <div style={{ position: "absolute", top: 440, left: 90, width: 900, display: "flex", flexDirection: "column", gap: 14 }}>
        {rs.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#fff", border: `6px solid ${TINTA}`, borderRadius: 26, padding: "6px 26px", transform: `translateX(${(1 - spring({ frame: f - 4 - i * 3, fps: FPS, config: { damping: 12 } })) * 1100}px)` }}>
            <Emo e={r.emojis.join("")} size={54} />
            <Texto size={cabe(r.opciones[r.correcta], 46, 520)} color={TINTA} style={{ whiteSpace: "nowrap" }}>{r.opciones[r.correcta]}</Texto>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", top: 1270, width: 1080, display: "flex", flexDirection: "column", alignItems: "center", gap: 24 }}>
        <Texto size={52} borde={6}>Escríbelo en los comentarios</Texto>
        <div style={{ background: "#ff0000", border: `7px solid ${TINTA}`, borderRadius: 26, padding: "12px 46px", boxShadow: `0 9px 0 ${TINTA}`, transform: `scale(${1 + 0.06 * Math.sin(f / 4)})` }}><Texto size={64}>SUSCRÍBETE</Texto></div>
      </div>
      <Muneco x={150} y={1800} t={0.5} pose={POSES.celebra} habla={f < s(d.outro)} />
      <Audio src={staticFile(`${d.carpeta}/outro.mp3`)} />
    </AbsoluteFill>
  );
};

const Video: React.FC<{ d: Datos }> = ({ d }) => {
  const t = tiempos(d);
  const bordes = [...t.r.map((o) => o.de), t.outro.de];
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      {t.intro > 0 && <Sequence durationInFrames={t.intro}><Inicio d={d} /></Sequence>}
      {t.r.map((o, i) => <Sequence key={i} from={o.de} durationInFrames={o.dura}><RondaV d={d} i={i} t={o} /></Sequence>)}
      <Sequence from={t.outro.de} durationInFrames={t.outro.dura}><Final d={d} /></Sequence>
      {bordes.map((b, k) => <Sequence key={k} from={Math.max(0, b - 4)} durationInFrames={s(0.4)}><Audio src={staticFile(`${d.carpeta}/whoosh.wav`)} volume={0.6} /></Sequence>)}
      <Audio loop src={staticFile(`quiz/${d.receta.musica}`)} volume={0.09 * (d.receta.vol ?? 1)} />
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition
    id="Emojis" component={Video} width={1080} height={1920} fps={FPS} durationInFrames={900}
    defaultProps={{ d: null as unknown as Datos }}
    calculateMetadata={({ props }) => ({ durationInFrames: tiempos(props.d).total })}
  />
));
