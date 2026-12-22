# -*- coding: utf-8 -*-
r"""Sube un Short de «Quiz de Fútbol» a YouTube (API oficial, gratis) y lo apunta en la libreta.

  python quiz/subir_quiz.py quiz/hoy/<nombre>.json salida/<nombre>.mp4 privado|programado

- privado    -> se sube en PRIVADO (para revisar).
- programado -> se sube privado con hora de publicación: YouTube lo hace PÚBLICO solo a la
                siguiente hora libre de quiz/config.json ("horas_utc"). Nunca salen 2 a la vez.
Necesita: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (secretos de GitHub).
Si YouTube dice que se acabó el cupo del día, sale con código 3 (la fábrica deja de subir hasta mañana).
"""
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from fabrica_quiz import guardar_estado, leer_estado  # noqa: E402

FMT = "%Y-%m-%dT%H:%M:%S.000Z"


def youtube():
    cred = Credentials(
        None,
        refresh_token=os.environ["YT_REFRESH_TOKEN"],
        client_id=os.environ["YT_CLIENT_ID"],
        client_secret=os.environ["YT_CLIENT_SECRET"],
        token_uri="https://oauth2.googleapis.com/token",
        scopes=["https://www.googleapis.com/auth/youtube.upload"],
    )
    return build("youtube", "v3", credentials=cred, cache_discovery=False)


def siguiente_hora(estado, ahora=None):
    """Primera hora de config.json que falte más de 20 min y no esté cogida por otro Short."""
    cfg = json.loads((AQUI / "config.json").read_text(encoding="utf-8"))
    ahora = ahora or datetime.now(timezone.utc)
    ocupadas = {s.get("publica") for s in estado["shorts"] if s.get("publica")}
    huecos = []
    for dia in range(0, 8):
        base = (ahora + timedelta(days=dia)).replace(second=0, microsecond=0)
        for h in cfg["horas_utc"]:
            hh, mm = (int(x) for x in h.split(":"))
            huecos.append(base.replace(hour=hh, minute=mm))
    for t in sorted(huecos):
        if t - ahora > timedelta(minutes=20) and t.strftime(FMT) not in ocupadas:
            return t.strftime(FMT)
    raise SystemExit("No hay horas libres en los próximos 7 días")


def cupo_agotado(err):
    return isinstance(err, HttpError) and err.resp.status in (403, 429) and (
        b"quotaExceeded" in err.content or b"uploadLimitExceeded" in err.content or b"rateLimitExceeded" in err.content)


def main():
    receta_p, mp4, modo = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
    receta = json.loads(receta_p.read_text(encoding="utf-8"))
    yt_meta = receta["youtube"]
    estado = leer_estado()
    publica = siguiente_hora(estado) if modo == "programado" else None
    cuerpo = {
        "snippet": {
            "title": yt_meta["titulo"],
            "description": yt_meta["descripcion"][:4990],
            "tags": yt_meta["etiquetas"][:30],
            "categoryId": "27",  # Educación
            "defaultLanguage": "es",
            "defaultAudioLanguage": "es",
        },
        "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False},
    }
    if publica:
        cuerpo["status"]["publishAt"] = publica
        print(f"Se hará público solo el {publica} (UTC)", flush=True)
    try:
        media = MediaFileUpload(mp4, mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
        pet = youtube().videos().insert(part="snippet,status", body=cuerpo, media_body=media)
        resp = None
        while resp is None:
            st, resp = pet.next_chunk()
            if st:
                print(f"  subido {int(st.progress() * 100)} %", flush=True)
    except HttpError as e:
        if cupo_agotado(e):
            print("YouTube no deja subir más hoy (cupo agotado).")
            sys.exit(3)
        raise
    vid = resp["id"]
    url = f"https://youtube.com/shorts/{vid}"
    print("Subido:", url, "· estado:", resp.get("status", {}).get("uploadStatus"), flush=True)
    # apuntar en la libreta: palabras usadas + el Short
    estado = leer_estado()
    estado["usadas"] = sorted(set(estado["usadas"]) | set(receta["claves"]))  # «capital:fr», «bandera:jp»…
    estado["shorts"].append({
        "nombre": receta_p.stem, "fecha": datetime.now(timezone.utc).strftime(FMT), "tema": receta["modo"],
        "palabras": [r["pais"] for r in receta["rondas"]], "titulo": yt_meta["titulo"], "url": url,
        "modo": modo, "publica": publica, "variante": receta.get("variante", "largo-intro"), "retos": len(receta["rondas"]),
    })
    guardar_estado(estado)
    Path("salida").mkdir(exist_ok=True)
    with open("salida/subidos.txt", "a", encoding="utf-8") as f:
        cuando = f"público el {publica} UTC" if publica else "PRIVADO"
        f.write(f"- {yt_meta['titulo']} → {url} ({cuando})\n")


if __name__ == "__main__":
    main()
