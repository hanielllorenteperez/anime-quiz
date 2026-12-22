# -*- coding: utf-8 -*-
r"""ESTADÍSTICAS de «Quiz de Fútbol» (API oficial de YouTube, gratis).

Cada 3 horas (GitHub Actions, estadisticas.yml) apunta en estadisticas/videos.json, igual que The Sentinel Global:
  - del canal: suscriptores, vistas totales y número de vídeos;
  - de cada Short apuntado en quiz/estado-bot.json: vistas, likes y comentarios.
Hiam (Agentes › Quiz de Fútbol) lo lee de GitHub y lo enseña debajo de cada miniatura.

También los últimos comentarios de cada Short y si el canal ya los respondió ("respondido").
Permiso: OAuth con youtube.upload + youtube.force-ssl (secretos YT_*). Cupo: ~4 unidades de 10.000 cada vez.
"""
import json
import os
import re
import sys
from datetime import datetime, timezone

from googleapiclient.discovery import build

CANAL = os.environ.get("YT_CANAL", "UCKMzK_QUegb78pY4qHF8Kdw")  # Quiz de Fútbol
ULTIMOS = 5
SALIDA = os.path.join("estadisticas", "videos.json")


def youtube():
    if os.environ.get("YT_API_KEY"):
        return build("youtube", "v3", developerKey=os.environ["YT_API_KEY"], cache_discovery=False)
    from google.oauth2.credentials import Credentials
    cred = Credentials(None, refresh_token=os.environ["YT_REFRESH_TOKEN"], client_id=os.environ["YT_CLIENT_ID"],
                       client_secret=os.environ["YT_CLIENT_SECRET"], token_uri="https://oauth2.googleapis.com/token")
    return build("youtube", "v3", credentials=cred, cache_discovery=False)


def num(d, k):
    try:
        return int(d.get(k, 0))
    except (TypeError, ValueError):
        return 0


def main():
    if not os.environ.get("YT_API_KEY") and not os.environ.get("YT_REFRESH_TOKEN"):
        print("Sin permiso para leer cifras (faltan los secretos YT_*).")
        return
    estado = json.load(open(os.path.join("quiz", "estado-bot.json"), encoding="utf-8"))
    ids = []
    for s in estado.get("shorts", []):
        m = re.search(r"(?:shorts/|youtu\.be/|v=)([\w-]{11})", s.get("url", ""))
        if m and m.group(1) not in ids:
            ids.append(m.group(1))
    yt = youtube()
    canal = {}
    try:
        r = yt.channels().list(part="statistics,snippet", id=CANAL).execute()
    except Exception as e:
        print("YouTube no deja leer las cifras con este permiso:", str(e)[:200])
        sys.exit(0)
    if r.get("items"):
        s = r["items"][0]["statistics"]
        canal = {"nombre": r["items"][0]["snippet"].get("title", ""), "suscriptores": num(s, "subscriberCount"),
                 "suscriptores_ocultos": bool(s.get("hiddenSubscriberCount")), "vistas": num(s, "viewCount"),
                 "videos": num(s, "videoCount")}
    videos = {}
    for i in range(0, len(ids), 50):
        r = yt.videos().list(part="statistics,status,snippet", id=",".join(ids[i:i + 50])).execute()
        for v in r.get("items", []):
            s = v.get("statistics", {})
            videos[v["id"]] = {"titulo": v["snippet"].get("title", ""), "visible": v.get("status", {}).get("privacyStatus", ""),
                               "vistas": num(s, "viewCount"), "likes": num(s, "likeCount"), "comentarios": num(s, "commentCount"),
                               "ultimos": []}
    # Últimos comentarios del canal, repartidos por Short (1 unidad por página de 100)
    pagina = None
    for _ in range(2):
        try:
            r = yt.commentThreads().list(part="snippet,replies", allThreadsRelatedToChannelId=CANAL, maxResults=100,
                                         order="time", textFormat="plainText", pageToken=pagina).execute()
        except Exception as e:  # si falla, las cifras siguen valiendo
            print("No pude leer los comentarios:", str(e)[:200])
            break
        for h in r.get("items", []):
            vid = h["snippet"].get("videoId", "")
            s = h["snippet"]["topLevelComment"]["snippet"]
            if vid in videos and len(videos[vid]["ultimos"]) < ULTIMOS:
                resp = [c["snippet"] for c in h.get("replies", {}).get("comments", [])
                        if c["snippet"].get("authorChannelId", {}).get("value") == CANAL]
                videos[vid]["ultimos"].append({
                    "autor": s.get("authorDisplayName", ""),
                    "texto": (s.get("textOriginal") or s.get("textDisplay", ""))[:400],
                    "likes": num(s, "likeCount"), "fecha": s.get("publishedAt", ""),
                    "nuestro": s.get("authorChannelId", {}).get("value") == CANAL,
                    "respondido": bool(resp),
                    "respuesta": (resp[0].get("textOriginal") or resp[0].get("textDisplay", ""))[:400] if resp else "",
                })
        pagina = r.get("nextPageToken")
        if not pagina:
            break

    os.makedirs("estadisticas", exist_ok=True)
    json.dump({"leido": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "canal": canal, "videos": videos},
              open(SALIDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Canal: {canal.get('suscriptores')} suscriptores, {canal.get('vistas')} vistas · {len(videos)} Shorts → {SALIDA}")


if __name__ == "__main__":
    main()
