"""Limpa somente MP4s avulsos com publicação confirmada no TikTok."""
import argparse
import json
import os
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse, unquote
from zoneinfo import ZoneInfo

def data_publicacao(d):
    raw = d.get("publicationConfirmedAt") or d.get("publicationDate")
    if isinstance(raw, dict):
        dt = datetime.fromisoformat(raw["dateTime"])
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=ZoneInfo(raw["timezone"]))
    else:
        dt = datetime.fromisoformat(raw)
    if dt.tzinfo is None:
        raise ValueError("data sem fuso")
    return dt

def candidato(d, repo, agora):
    ep = d.get("episode", "")
    if not isinstance(ep, str) or not re.fullmatch(r"[a-zA-Z0-9_-]+", ep):
        return None
    if d.get("status") != "publicado":
        return None
    url = urlparse(d.get("publicUrl") or "")
    if url.scheme != "https" or not (url.hostname == "tiktok.com" or (url.hostname or "").endswith(".tiktok.com")):
        return None
    path = f"avulsos_prontos/{ep}.mp4"
    source = urlparse(d.get("mediaUrl") or "")
    if source.scheme != "https" or source.hostname != "raw.githubusercontent.com" or unquote(source.path) != f"/{repo}/main/{path}":
        return None
    try:
        published = data_publicacao(d)
    except (ValueError, TypeError, KeyError, AttributeError):
        return None
    if published >= agora - timedelta(days=5):
        return None
    return path, published

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--aplicar", action="store_true")
    args = parser.parse_args()
    repo = os.environ["GITHUB_REPOSITORY"]
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    agora = datetime.now(timezone.utc)
    elegiveis = []
    for receipt in sorted(Path("conteudo/tiktok_metricool").glob("*.json")):
        d = json.loads(receipt.read_text(encoding="utf-8"))
        c = candidato(d, repo, agora)
        if not c:
            continue
        path, published = c
        if subprocess.run(["git", "ls-files", "--error-unmatch", "--", path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
            continue
        # Não apagar uma versão renderizada DEPOIS da publicação registrada.
        commits = json.loads(subprocess.check_output(["gh", "api", "--method", "GET", f"repos/{repo}/commits", "-f", f"path={path}", "-f", f"sha={head}", "-F", "per_page=1"], text=True))
        if not commits:
            continue
        modified = datetime.fromisoformat(commits[0]["commit"]["committer"]["date"])
        if modified > published:
            continue
        elegiveis.append(path)
    print(json.dumps({"simulacao": not args.aplicar, "arquivos": elegiveis}, ensure_ascii=False, indent=2))
    if args.aplicar:
        for path in elegiveis:
            subprocess.run(["git", "update-index", "--force-remove", "--", path], check=True)

if __name__ == "__main__":
    main()
