# -*- coding: utf-8 -*-
r"""
Se usa UNA SOLA VEZ en el PC de Haniel para dar permiso a la fábrica de subir Shorts
al canal «Anime Quiz» (solo alcance youtube.upload).
OJO: al entrar con Google, elegir el canal «Anime Quiz» (NO otro canal).

  python obtener_permiso_youtube.py <carpeta con client_secret.json>

Guarda permiso_youtube.json en esa misma carpeta (fuera del repositorio).
"""
import json
import sys
from pathlib import Path

from google_auth_oauthlib.flow import InstalledAppFlow

carpeta = Path(sys.argv[1])
flow = InstalledAppFlow.from_client_secrets_file(str(carpeta / "client_secret.json"), ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.force-ssl"])
cred = flow.run_local_server(port=0, prompt="consent", access_type="offline", open_browser=False)
(carpeta / "permiso_youtube.json").write_text(
    json.dumps({"YT_CLIENT_ID": cred.client_id, "YT_CLIENT_SECRET": cred.client_secret, "YT_REFRESH_TOKEN": cred.refresh_token}, indent=1),
    encoding="utf-8",
)
print("Permiso guardado")
