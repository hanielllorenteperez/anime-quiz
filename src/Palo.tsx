// El muñeco propio del canal: «Palo». Cabeza blanca redonda, tres pelos, bufanda roja.
// El origen (x, y) es el punto entre los pies. Mide unos 420 de alto a tamaño 1.
// Ángulos en grados desde «hacia abajo»; positivo = hacia la derecha.
import React from "react";
import { random, useCurrentFrame } from "remotion";

export type Miembro = [number, number]; // [hombro o cadera, codo o rodilla]
export type Pose = { bi: Miembro; bd: Miembro; pi: Miembro; pd: Miembro; inclina?: number; baja?: number };
export type Cara = "normal" | "feliz" | "susto" | "frio" | "tranquilo" | "dormido";
export type Ropa = "nada" | "camiseta" | "pieles";

export const DE_PIE: Pose = { bi: [-22, -8], bd: [22, 8], pi: [-12, -6], pd: [12, 6] };

const TINTA = "#17171c";
const punta = (x: number, y: number, ang: number, l: number): [number, number] => [
  x + Math.sin((ang * Math.PI) / 180) * l,
  y + Math.cos((ang * Math.PI) / 180) * l,
];

export const Palo: React.FC<{
  x: number;
  y: number;
  t?: number; // tamaño
  pose?: Pose;
  cara?: Cara;
  ropa?: Ropa;
  mira?: number; // -1 izquierda, 1 derecha
  habla?: boolean;
  mascota?: boolean; // pelos y bufanda
  borde?: boolean; // quitarlo en multitudes (monta más rápido)
}> = ({ x, y, t = 1, pose = DE_PIE, cara = "normal", ropa = "nada", mira = 0, habla = false, mascota = true, borde = true }) => {
  const f = useCurrentFrame();
  const paso = Math.floor(f / 5);
  // el trazo «vibra» un poco, como dibujado a mano
  const v = (k: string) => (random(`${k}-${paso % 3}`) - 0.5) * 3.2;

  const baja = pose.baja ?? 0;
  const cadera: [number, number] = [0, -160 + baja];
  const cuello = punta(cadera[0], cadera[1], 180 - (pose.inclina ?? 0), 130);
  const cabeza = punta(cuello[0], cuello[1], 180 - (pose.inclina ?? 0), 68);
  const hombro = punta(cuello[0], cuello[1], -(pose.inclina ?? 0), 22);

  const miembro = (k: string, base: [number, number], m: Miembro, l1: number, l2: number) => {
    const c = punta(base[0], base[1], m[0], l1);
    const e = punta(c[0], c[1], m[1], l2);
    const d = `M ${base[0] + v(k + "a")} ${base[1]} L ${c[0] + v(k + "b")} ${c[1] + v(k + "c")} L ${e[0] + v(k + "d")} ${e[1]}`;
    return <path key={k} d={d} stroke={TINTA} strokeWidth={15} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  };

  const parpadea = f % 95 < 4;
  const ox = mira * 12;
  const ojo = (dx: number) => {
    const cx = cabeza[0] + dx + ox;
    const cy = cabeza[1] - 8;
    if (cara === "dormido" || cara === "tranquilo" || parpadea)
      return <path d={`M ${cx - 10} ${cy} q 10 8 20 0`} stroke={TINTA} strokeWidth={6} fill="none" strokeLinecap="round" />;
    if (cara === "susto")
      return (
        <g>
          <circle cx={cx} cy={cy} r={14} fill="#fff" stroke={TINTA} strokeWidth={4} />
          <circle cx={cx} cy={cy} r={5} fill={TINTA} />
        </g>
      );
    return <circle cx={cx} cy={cy} r={8.5} fill={TINTA} />;
  };

  const bx = cabeza[0] + ox;
  const by = cabeza[1] + 28;
  const abre = habla && f % 8 < 4;
  let boca: React.ReactNode;
  if (cara === "frio")
    boca = <path d={`M ${bx - 22} ${by} l 7 -7 l 8 10 l 8 -10 l 8 10 l 8 -10 l 7 7`} stroke={TINTA} strokeWidth={5} fill="none" />;
  else if (cara === "susto") boca = <ellipse cx={bx} cy={by + 3} rx={12} ry={16} fill={TINTA} />;
  else if (abre) boca = <ellipse cx={bx} cy={by + 2} rx={13} ry={9} fill={TINTA} />;
  else if (cara === "feliz" || cara === "tranquilo")
    boca = <path d={`M ${bx - 20} ${by - 4} q 20 20 40 0`} stroke={TINTA} strokeWidth={6} fill="none" strokeLinecap="round" />;
  else boca = <path d={`M ${bx - 14} ${by} q 14 5 28 0`} stroke={TINTA} strokeWidth={6} fill="none" strokeLinecap="round" />;

  const onda = Math.sin(f / 5) * 10;

  return (
    <g transform={`translate(${x} ${y}) scale(${t})`}>
      <ellipse cx={0} cy={4} rx={105} ry={16} fill="#000" opacity={0.22} />
      {/* borde claro para que se vea sobre fondos oscuros */}
      <g style={borde ? { filter: "drop-shadow(0 0 3px #fff) drop-shadow(0 0 3px #fff) drop-shadow(0 0 2px #fff)" } : undefined}>
        {miembro("pi", cadera, pose.pi, 84, 80)}
        {miembro("pd", cadera, pose.pd, 84, 80)}
        <path d={`M ${cadera[0]} ${cadera[1]} L ${cuello[0]} ${cuello[1]}`} stroke={TINTA} strokeWidth={15} strokeLinecap="round" />
        {ropa !== "nada" && (
          <path
            d={`M ${hombro[0] - 32} ${hombro[1] - 8} L ${hombro[0] + 32} ${hombro[1] - 8} L ${cadera[0] + 52} ${cadera[1] + 18}
              ${ropa === "pieles" ? `l -17 -12 l -17 18 l -18 -16 l -18 16 l -17 -18` : ""} L ${cadera[0] - 52} ${cadera[1] + 18} Z`}
            fill={ropa === "pieles" ? "#8b5a35" : "#3f8fe0"}
            stroke={TINTA}
            strokeWidth={9}
            strokeLinejoin="round"
          />
        )}
        {miembro("bi", hombro, pose.bi, 70, 66)}
        {miembro("bd", hombro, pose.bd, 70, 66)}
        <circle cx={cabeza[0] + v("c")} cy={cabeza[1]} r={68} fill={cara === "frio" ? "#d6e9ff" : "#fff"} stroke={TINTA} strokeWidth={13} />
        {mascota && (
          <path
            d={`M ${cabeza[0] - 8} ${cabeza[1] - 68} q -18 -34 -40 -26 M ${cabeza[0]} ${cabeza[1] - 70} q 0 -40 -12 -50 M ${cabeza[0] + 8} ${cabeza[1] - 68} q 12 -34 36 -34`}
            stroke={TINTA}
            strokeWidth={9}
            fill="none"
            strokeLinecap="round"
          />
        )}
        {ojo(-23)}
        {ojo(23)}
        {boca}
        {mascota && (
          <g fill="#e23b3b" stroke={TINTA} strokeWidth={7} strokeLinejoin="round">
            <path d={`M ${cuello[0] - 6} ${cuello[1] + 6} q -50 ${10 + onda} -92 ${34 - onda} l 12 24 q 38 -24 88 -34 Z`} />
            <path d={`M ${cuello[0] - 46} ${cuello[1] - 8} q 46 26 92 0 l 4 24 q -50 30 -100 0 Z`} />
          </g>
        )}
      </g>
    </g>
  );
};
