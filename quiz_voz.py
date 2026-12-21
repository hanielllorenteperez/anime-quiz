"""Voces (gratis, edge-tts) y sonidos de «Anime Quiz».
Uso: python voz.py guiones/<nombre>.json  ->  public/voz/<nombre>/*.mp3 + props.json"""
import asyncio, json, math, random, struct, sys, wave
from pathlib import Path
import av
import edge_tts

AQUI = Path(__file__).parent
RECETA = AQUI / sys.argv[1]
NOMBRE = RECETA.stem
r = json.loads(RECETA.read_text(encoding="utf-8"))
OUT = AQUI / "public" / "voz" / NOMBRE
OUT.mkdir(parents=True, exist_ok=True)


def dura(f):
    """Segundos hasta el final de la voz (sin el silencio que edge-tts deja al final)."""
    total, ultimo = 0.0, 0.0
    with av.open(str(f)) as c:
        for x in c.decode(audio=0):
            a = x.to_ndarray()
            n = x.samples / x.sample_rate
            if abs(a).max() > 0.02:
                ultimo = total + n
            total += n
    return min(total, ultimo + 0.12) if ultimo else total


async def decir(texto, destino, ritmo=None, volumen="+0%"):
    for i in range(8):   # el servicio de voz a veces corta: más intentos y con más espera
        try:
            await edge_tts.Communicate(texto, r["voz"], rate=ritmo or r["ritmo"], volume=volumen).save(str(destino))
            d = dura(destino)
            if d > 0.3:
                return round(d, 3)
        except Exception as e:
            print("reintento", i + 1, e)
        await asyncio.sleep(3 * (i + 1))
    raise SystemExit("No se pudo hacer la voz: " + texto)


def guardar(destino, muestras, sr=44100):
    with wave.open(str(destino), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32000)) for v in muestras))


def tono(destino, notas, vol=0.5):
    """Sonidito sintetizado (sin licencias): lista de (frecuencia, segundos)."""
    sr, m = 44100, []
    for fr, seg in notas:
        n = int(sr * seg)
        for k in range(n):
            env = math.exp(-k / (sr * seg * 0.35))
            m.append(vol * env * (math.sin(2 * math.pi * fr * k / sr) + 0.3 * math.sin(4 * math.pi * fr * k / sr)))
    guardar(destino, m, sr)


def whoosh(destino, seg=0.32, vol=0.22):
    """Transición suave: tono que sube rápido («fiuu»), sin ruido (el soplido de ruido sonaba a «ffff»)."""
    sr, m, fase = 44100, [], 0.0
    n = int(sr * seg)
    for k in range(n):
        t = k / n
        fr = 380 + 900 * t * t
        fase += 2 * math.pi * fr / sr
        env = math.sin(math.pi * t) ** 2
        m.append(vol * env * (math.sin(fase) + 0.25 * math.sin(2 * fase)))
    guardar(destino, m, sr)


def zumbido(destino, seg=0.28, vol=0.25):
    """«Error» grave para las opciones malas."""
    sr = 44100
    n = int(sr * seg)
    guardar(destino, [vol * (1 if math.sin(2 * math.pi * 140 * k / sr) > 0 else -1) * (1 - k / n) for k in range(n)], sr)


async def main():
    datos = {"receta": r, "carpeta": f"voz/{NOMBRE}", "rondas": []}
    datos["intro"] = 0 if r.get("directo") else await decir(r["intro"], OUT / "intro.mp3")   # variante «directo»: sin presentación, empieza ya el primer reto
    datos["outro"] = await decir(r["outro"], OUT / "outro.mp3")
    for n, ro in enumerate(r["rondas"], 1):
        q = await decir(ro["pregunta"], OUT / f"q{n}.mp3")
        a = await decir(ro.get("respuesta_voz", ro["respuesta"]), OUT / f"a{n}.mp3", volumen="+20%")
        dato = {"q": q, "a": a}
        if ro.get("dato"):   # dato curioso tras la respuesta (13/12: más contenido propio)
            dato["d"] = await decir(ro.get("dato_voz") or ro["dato"], OUT / f"d{n}.mp3")
        datos["rondas"].append(dato)
        print(n, q, a)
    tono(OUT / "tic.wav", [(1300, 0.08)], 0.35)
    tono(OUT / "ding.wav", [(880, 0.10), (1320, 0.12), (1760, 0.30)], 0.4)
    tono(OUT / "pop.wav", [(520, 0.05), (780, 0.07)], 0.3)
    whoosh(OUT / "whoosh.wav")
    zumbido(OUT / "error.wav")
    (OUT / "props.json").write_text(json.dumps({"d": datos}, ensure_ascii=False), encoding="utf-8")
    print("listo")


asyncio.run(main())
