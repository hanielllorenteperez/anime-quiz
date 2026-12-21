# -*- coding: utf-8 -*-
"""Fábrica de «Anime Quiz» — gratis, sin IAs de pago.

  python quiz/fabrica_quiz.py comprobar      -> revisa las listas
  python quiz/fabrica_quiz.py preparar 2     -> deja 2 recetas nuevas en quiz/hoy/*.json
Alterna «anime» (emojis) y «personaje» (siluetas). Lo ya usado se apunta en quiz/estado-bot.json (lo hace subir_quiz.py).
"""
import json
import re
import random
import sys
from datetime import datetime, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
ESTADO = AQUI / "estado-bot.json"
HOY = AQUI / "hoy"
TEMAS = {"anime": "animes.txt", "personaje": "personajes.txt", "pista": "animes.txt"}
# varias pistas por turno (13/12): la misma música en todos los vídeos cuenta como contenido repetitivo
# (archivo, nombre para el crédito, volumen para que suenen igual)
MUSICAS = [
    ("monkeys-spinning-monkeys.mp3", "Monkeys Spinning Monkeys", 1.0),
    ("gracia--mischief-maker.mp3", "Mischief Maker", 0.5),
    ("sneaky-snitch.mp3", "Sneaky Snitch", 0.88),
    ("investigations.mp3", "Investigations", 1.14),
    ("fluffing-a-duck.mp3", "Fluffing a Duck", 0.75),
    ("carefree.mp3", "Carefree", 1.2),
    ("jaunty-gumption.mp3", "Jaunty Gumption", 0.45),
    ("run-amok.mp3", "Run Amok", 0.68),
    ("scheming-weasel.mp3", "Scheming Weasel (faster)", 1.5),
    ("quirky-dog.mp3", "Quirky Dog", 0.4),
]
DATOS = dict(l.strip().split("|", 1) for l in (AQUI / "datos.txt").read_text(encoding="utf-8").splitlines()
             if "|" in l and not l.startswith("#"))
PRON = sorted((tuple(l.strip().split("|", 1)) for l in (AQUI / "pronunciacion.txt").read_text(encoding="utf-8").splitlines()
               if "|" in l and not l.startswith("#")), key=lambda x: -len(x[0]))


def suena(txt):
    """Texto tal como debe decirlo la voz (nombres japoneses/ingleses con letras españolas)."""
    for a, b in PRON:
        txt = txt.replace(a, b)
    return txt


DIFICULTADES = [1, 1, 2, 3, 4, 5]
PREGUNTAS = [["Esta es fácil."], ["¿Y esta?", "Otra sencilla."], ["Nivel medio.", "¿Y esta otra?"],
             ["Ahora se pone difícil.", "Piénsalo bien."], ["Solo para expertos.", "¿Te la sabes?"], ["¡La imposible!"]]


def esconder(dato, nombre, tipo="anime"):
    """Pista: el dato curioso empezando por «Este anime…» / «Este personaje…» en vez del nombre.
    None si el dato no empieza por el nombre o si queda alguna palabra del nombre (se regalaría)."""
    if not dato.lower().startswith(nombre.lower()):
        return None
    resto = dato[len(nombre):]
    claves = [nombre] + [w for w in re.split(r"[\s:/'-]+", nombre) if len(w) >= 4]
    if any(w.lower() in resto.lower() for w in claves):
        return None
    return f"Este {tipo}" + resto


def cargar(tema):
    cosas = []
    if tema == "pista":   # animes y personajes que tienen dato curioso con el que se puede dar una pista
        vistos = set()
        for fich, tipo in (("personajes.txt", "personaje"), ("animes.txt", "anime")):
            for linea in (AQUI / fich).read_text(encoding="utf-8").splitlines():
                if linea.count("|") == 2 and not linea.startswith("#"):
                    e, r, d = (x.strip() for x in linea.split("|"))
                    p = esconder(DATOS.get(r, ""), r, tipo) if DATOS.get(r) else None
                    if p and r not in vistos:
                        vistos.add(r)
                        cosas.append({"emojis": ["❓"], "nombre": r, "dif": int(d), "pista": p, "tipo": tipo})
        return cosas
    for linea in (AQUI / TEMAS[tema]).read_text(encoding="utf-8").splitlines():
        if linea.strip() and not linea.startswith("#"):
            e, r, d = (x.strip() for x in linea.split("|"))
            cosas.append({"emojis": e.split(), "nombre": r, "dif": int(d)})
    return cosas


def leer_estado():
    if ESTADO.exists():
        return json.loads(ESTADO.read_text(encoding="utf-8"))
    return {"ciclo": 1, "usadas": [], "shorts": []}


def guardar_estado(e):
    ESTADO.write_text(json.dumps(e, ensure_ascii=False, indent=1), encoding="utf-8")


def elegir(cosas, usadas, tema, rnd, difs=None):
    elegidos = []
    for dif in (difs or DIFICULTADES):
        pool = [c for c in cosas if c["dif"] == dif and c not in elegidos]
        libres = [c for c in pool if f"{tema}:{c['nombre']}" not in usadas]
        if not libres:  # nivel gastado: otra vuelta
            usadas.difference_update(f"{tema}:{c['nombre']}" for c in pool)
            libres = pool
        c = rnd.choice(libres)
        elegidos.append(c)
        usadas.add(f"{tema}:{c['nombre']}")
    return elegidos


def sin_repetir(opciones, previos, rnd):
    """Un título que no se haya usado en los últimos 60 Shorts (ni en esta tanda)."""
    libres = [t for t in opciones if t not in previos]
    t = rnd.choice(libres or opciones)
    previos.add(t)
    return t


def receta(tema, elegidos, cosas, rnd, previos, n):
    rondas = []
    for i, c in enumerate(elegidos):
        falsas = rnd.sample([x["nombre"] for x in cosas if x["nombre"] != c["nombre"] and abs(x["dif"] - c["dif"]) <= 1 and x.get("tipo") == c.get("tipo")], 2)
        ops = falsas + [c["nombre"]]
        rnd.shuffle(ops)
        rondas.append({"emojis": c["emojis"], "opciones": ops, "correcta": ops.index(c["nombre"]), "pais": c["nombre"], "dato": DATOS.get(c["nombre"], ""),
                       "pregunta": rnd.choice(PREGUNTAS[[0, 1, 2, 5][i] if len(elegidos) == 4 else i]) if tema != "pista" else "Pista: " + suena(c["pista"]), "respuesta": f"¡{c['nombre']}!", "respuesta_voz": f"¡{suena(c['nombre'])}!", "dato_voz": suena(DATOS.get(c["nombre"], ""))})
    art = {"anime": "el anime", "personaje": "el personaje", "pista": "el anime o personaje"}[tema]
    plural = {"anime": "animes", "personaje": "personajes", "pista": "animes y personajes"}[tema]
    escondidas = "escondidos"
    if tema == "pista":
        for ro, c in zip(rondas, elegidos):
            ro["pista"] = c["pista"]
            ro["dato"] = ro["dato_voz"] = ""   # la pista ya ES el dato: no se repite
    sombra = tema == "personaje"
    formato = "abierto" if n % 3 == 2 else "opciones"   # 1 de cada 3 sin opciones A/B/C
    intro = rnd.choice([f"¡Adivina {art} solo con emojis! ¿Llegas a la seis?",
                        f"Seis retos de emojis. ¿Adivinas {art}?",
                        f"Hay seis {plural} {escondidas} en estos emojis. ¡Vamos!",
                        f"A ver cuánto sabes de {plural}. ¡Tres segundos cada uno!",
                        f"Empieza fácil y termina imposible. ¿Adivinas {art}?",
                        f"Mira los emojis y piensa rápido. ¿Cuál es {art}?",
                        f"Reto de {plural} con emojis. ¡Apunta tus aciertos!"])
    if sombra:
        intro = rnd.choice(["¡Adivina el personaje por su silueta! ¿Llegas al seis?",
                            "Seis personajes de anime escondidos en la sombra. ¡Vamos!",
                            "Mira la sombra y piensa rápido. ¿Quién es?"])
    if tema == "pista":
        intro = rnd.choice(["Hoy no hay emojis: solo una pista. ¿Adivinas el anime o el personaje?",
                            "Seis pistas, seis respuestas. ¡Lee rápido y piensa más rápido!",
                            "Reto de pistas de anime. ¿Llegas a la seis?"])
    if formato == "abierto" and tema != "pista":
        intro = rnd.choice([f"Hoy sin opciones. ¿Adivinas {art} solo con emojis?",
                            f"Modo difícil: seis {plural} y ninguna opción. ¡Vamos!"])
    outro = rnd.choice(["¿Cuántas acertaste? ¡Escríbelo en los comentarios y suscríbete!",
                        "¿Cuántas sabías? ¡Cuéntamelo y suscríbete para más!",
                        "¿Cuál te costó más? ¡Te leo en los comentarios!",
                        "Deja tu puntuación abajo y vuelve por el siguiente reto."])
    gancho = rnd.choice(["¿Llegas a la 6?", "¿Cuántas sacas?", "3 segundos cada una", "De fácil a imposible", "¿Puedes con la última?"])
    if formato == "abierto":
        gancho = "¡SIN opciones!"
    icono = {"anime": "🍥", "personaje": "👤", "pista": "🔎"}[tema]
    e = ["".join(c["emojis"]) for c in elegidos]
    e = e + [e[-1]] * (6 - len(e))   # (variante corta: 4 retos)
    titulos = [f"Adivina {art} {"por su silueta" if sombra else "con emojis"} {icono} ¿Llegas a la 6?",
               f"{e[3]} ¿Qué {tema} es? 6 retos de emojis",
               f"{e[0]} Empieza fácil… y acaba en {e[5]}",
               f"¿Reconoces {art} en {e[2]}? {icono}",
               f"{e[4]} Esta es de nivel experto {icono}",
               f"{e[5]} ¿Puedes con la última? {icono}",
               f"6 {plural} {escondidas} en emojis {icono}",
               f"{e[1]} Tienes 3 segundos: adivina {art}",
               f"¿Cuánto sabes de {plural}? Pruébalo con emojis {icono}",
               f"{e[2]} + 5 {plural} más para adivinar {icono}",
               f"De {e[0]} a {e[5]}: reto de {plural} {icono}",
               f"Piensa rápido: ¿qué {tema} es {e[3]}?"]
    if formato == "abierto":
        titulos = [f"{e[3]} Sin opciones: ¿qué {tema} es? {icono}",
                   f"Modo difícil {icono}: adivina {art} sin ayuda",
                   f"6 {plural} {escondidas} y ninguna pista {e[4]}",
                   f"¿Te atreves sin opciones? {e[5]} {icono}"]
    if tema == "pista":
        titulos = ["🔎 Adivina el anime con una pista ¿Llegas a la 6?", "🔎 6 pistas de anime: ¿cuántas sabes?", "¿Sabes de anime? Pistas de fácil a imposible 🔎",
                   "🔎 Solo una pista: ¿qué anime o personaje es?", "Reto de pistas de anime 🍥 ¿Llegas a la 6?", "🔎 Lee la pista y adivina el anime"]
    titulo = sin_repetir(titulos, previos, rnd) + " #shorts"
    pregunta_abajo = rnd.choice(["¿Cuántas acertaste? 👇 Escríbelo en los comentarios.",
                                 "¿Cuál fue la más difícil? 👇 Cuéntamelo abajo.",
                                 "Deja tu puntuación del 0 al 6 👇"])
    pista = MUSICAS[n % len(MUSICAS)]
    lista = "\n".join(f"{i + 1}. {''.join(c['emojis'])} → {c['nombre']}" for i, c in enumerate(elegidos))
    if tema == "pista":
        lista = "\n".join(f"{i + 1}. {c['pista']} → {c['nombre']}" for i, c in enumerate(elegidos))
    descripcion = (f"{pregunta_abajo}\n\nRespuestas:\n{lista}\n\n"
                   f"#anime #quiz #adivina #shorts\n\nMúsica: «{pista[1]}» Kevin MacLeod (incompetech.com), licencia CC BY 4.0.")
    corto = len(elegidos) == 4
    if corto:   # los textos hablan de «6»/«seis» retos: ajustarlos a 4
        ad = lambda x: re.sub(r"\b6\b", "4", x).replace("seis", "cuatro").replace("Seis", "Cuatro")
        titulo, gancho, pregunta_abajo, intro, outro, descripcion = (ad(x) for x in (titulo, gancho, pregunta_abajo, intro, outro, descripcion))
    return {
        "variante": "corto-directo" if corto else "largo-intro", "directo": corto,
        "modo": tema, "tema": tema, "tema_visible": "anime o personaje" if tema == "pista" else tema, "sombra": sombra, "voz": "es-MX-JorgeNeural", "ritmo": "+8%", "musica": pista[0], "vol": pista[2],
        "intro": intro, "outro": outro, "formato": formato, "gancho": gancho, "estilo": n % 3, "rondas": rondas, "claves": [f"{tema}:{c['nombre']}" for c in elegidos],
        "youtube": {"titulo": titulo[:100], "descripcion": descripcion,
                    "etiquetas": ["adivina el anime", "quiz de anime", "anime", "adivina " + art, "quiz", "trivia", "otaku", "reto"]},
    }


def preparar(cuantos):
    estado = leer_estado()
    usadas = set(estado["usadas"])
    HOY.mkdir(exist_ok=True)
    for viejo in HOY.glob("*.json"):
        viejo.unlink()
    ahora = datetime.now(timezone.utc)
    rnd = random.Random(ahora.timestamp())
    hechos = []
    previos = {s.get('titulo', '').replace(' #shorts', '') for s in estado['shorts'][-60:]}
    for k in range(1, cuantos + 1):
        tema = list(TEMAS)[(len(estado["shorts"]) + k - 1) % len(TEMAS)]
        cosas = cargar(tema)
        n = len(estado['shorts']) + k - 1
        corto = n % 2 == 1   # prueba 21/12: la mitad de los Shorts son «corto-directo» (4 retos, sin presentación) para comparar la retención
        r = receta(tema, elegir(cosas, usadas, tema, rnd, [1, 2, 3, 5] if corto else None), cosas, rnd, previos, n)
        nombre = f"e{ahora:%Y%m%d-%H%M}-{k}"
        (HOY / f"{nombre}.json").write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
        hechos.append(nombre)
        print(f"  {nombre}: [{tema}] " + ", ".join(x["pais"] for x in r["rondas"]))
    print("LISTA=" + " ".join(hechos))


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "preparar":
        preparar(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
    else:
        for t in TEMAS:
            c = cargar(t)
            print(t, len(c), {d: sum(x["dif"] == d for x in c) for d in range(1, 6)})
