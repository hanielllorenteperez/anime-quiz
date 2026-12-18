// Logo (800×800, se recorta en círculo) y banner (2560×1440, zona segura 1235×338) del canal.
//   npx remotion still src/canal.tsx Logo ../canal/logo.png   ·   ... Banner ../canal/banner.png
import React from "react";
import { AbsoluteFill, Composition, registerRoot, staticFile } from "remotion";

const TINTA = "#17171c";
const F = "Fredoka, 'Arial Rounded MT Bold', sans-serif";
const EMOJI = "'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
const Fuente = () => <style>{`@font-face{font-family:Fredoka;src:url(${staticFile("quiz/fredoka.ttf")}) format("truetype");font-weight:300 700;}`}</style>;
const FONDO = "radial-gradient(circle at 50% 35%, #ef4444 0%, #4c0519 100%)";
const Letras: React.FC<{ s: number; c?: string; children: React.ReactNode }> = ({ s, c = "#fff", children }) => (
  <div style={{ fontFamily: F, fontWeight: 700, fontSize: s, color: c, lineHeight: 1, textAlign: "center", WebkitTextStroke: `${s * 0.09}px ${TINTA}`, paintOrder: "stroke fill", textShadow: `0 ${s * 0.07}px 0 ${TINTA}` }}>{children}</div>
);

const Logo = () => (
  <AbsoluteFill style={{ background: FONDO, alignItems: "center", justifyContent: "center" }}>
    <Fuente />
    <div style={{ fontFamily: EMOJI, fontSize: 330, lineHeight: 1.1 }}>🍥</div>
    <Letras s={150}>ANIME</Letras>
    <Letras s={150} c="#ffd23f">QUIZ</Letras>
  </AbsoluteFill>
);

const Banner = () => (
  <AbsoluteFill style={{ background: FONDO, alignItems: "center", justifyContent: "center" }}>
    <Fuente />
    {["🍥", "⚡", "🏴‍☠️", "🗡️", "🐉", "🌸", "🥷", "📓", "🍙", "👒", "🔥", "🌙"].map((e, i) => (
      <div key={i} style={{ position: "absolute", fontFamily: EMOJI, fontSize: 150, opacity: 0.25, left: 60 + (i % 6) * 430, top: i < 6 ? 170 : 1080, transform: `rotate(${i % 2 ? 14 : -14}deg)` }}>{e}</div>
    ))}
    <Letras s={170}>ANIME <span style={{ color: "#ffd23f" }}>QUIZ</span></Letras>
    <div style={{ height: 28 }} />
    <Letras s={62}>Adivina el anime 🍥 ¿Llegas a la 6?</Letras>
  </AbsoluteFill>
);

registerRoot(() => (
  <>
    <Composition id="Logo" component={Logo} width={800} height={800} fps={30} durationInFrames={1} />
    <Composition id="Banner" component={Banner} width={2560} height={1440} fps={30} durationInFrames={1} />
  </>
));
