#!/usr/bin/env python3
"""Remove mídia já consumida e impede o estoque de MP4 de crescer sem limite.

Os roteiros em episodios/ e o ledger conteudo/publicados.json nunca são apagados.
Mantemos até N episódios únicos completos e inéditos.
Os pares antigos são apenas histórico; a limpeza respeita a confirmação
de entrega do Telegram e nunca remove arquivos sem recibo válido.

Uso:
    python motor/limpar_reels.py --alvo 8
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
REELS = RAIZ / "reels"
PUBLICADOS = RAIZ / "conteudo" / "publicados.json"
RX = re.compile(r"^(ep\d{3,}(?:-p[12])?)(?=\.|-)")


def publicados() -> set[str]:
    if not PUBLICADOS.exists():
        return set()
    dados = json.loads(PUBLICADOS.read_text(encoding="utf-8"))
    return {
        str(x.get("id"))
        for x in dados
        if x.get("id") and not x.get("ensaio")
    }


def arquivos_por_id() -> dict[str, list[Path]]:
    grupos: dict[str, list[Path]] = {}
    if not REELS.exists():
        return grupos
    for p in REELS.iterdir():
        if not p.is_file():
            continue
        m = RX.match(p.name)
        if m:
            grupos.setdefault(m.group(1), []).append(p)
    return grupos


def _tem(grupos: dict[str, list[Path]], ep_id: str, sufixo: str) -> bool:
    return any(p.name == ep_id + sufixo for p in grupos.get(ep_id, []))


def selecionar_mantidos(alvo: int, feitos: set[str], grupos: dict[str, list[Path]]) -> set[str]:
    """Só os futuros epNNN entram no estoque. Preserva o registro histórico."""
    disponiveis = sorted(ep_id for ep_id in grupos
                         if re.fullmatch(r"ep\d{3,}", ep_id)
                         and all(x not in feitos for x in
                                 (ep_id, ep_id + "-p1", ep_id + "-p2"))
                         and _tem(grupos, ep_id, ".mp4")
                         and _tem(grupos, ep_id, "-capa.jpg"))
    # Os formatos precisam ter vagas próprias no estoque; um lote de longos
    # não pode levar à remoção de curtos ainda aguardando o Instagram.
    curtos, longos = [], []
    for ep_id in disponiveis:
        roteiro = RAIZ / "episodios" / f"{ep_id}.json"
        try:
            ep = json.loads(roteiro.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            ep = {}
        (curtos if ep.get("formato") == "lista_3_sinais" else longos).append(ep_id)
    metade = max(1, alvo // 2)
    mantidos = set(curtos[:metade] + longos[:max(1, alvo - metade)])
    if len(mantidos) < alvo:
        mantidos.update(x for x in disponiveis if x not in mantidos
                        and len(mantidos) < alvo)
    return mantidos


def limpar(alvo: int = 8, simular: bool = False) -> dict:
    feitos = publicados()
    agora = datetime.now(timezone.utc)
    def antigos_ha(dias: int) -> set[str]:
        limite = agora - timedelta(days=dias)
        antigos, recentes = set(), set()
        for item in json.loads(PUBLICADOS.read_text(encoding="utf-8")) if PUBLICADOS.exists() else []:
            if item.get("ensaio") or not item.get("media_id"):
                continue
            try:
                data = datetime.fromisoformat(item["quando"])
                if data.tzinfo is None:
                    continue
            except (ValueError, KeyError, TypeError):
                continue
            (antigos if data < limite else recentes).add(str(item.get("id")))
        return antigos - recentes

    antigos_mp4, antigos_img = antigos_ha(5), antigos_ha(7)
    grupos = arquivos_por_id()
    manter = selecionar_mantidos(alvo, feitos, grupos)
    recibos_path = RAIZ / "conteudo" / "telegram_entregues.json"
    recibos = json.loads(recibos_path.read_text(encoding="utf-8")) if recibos_path.exists() else {}
    remover: list[Path] = []

    def digest(p: Path) -> str:
        with p.open("rb") as stream:
            return hashlib.file_digest(stream, "sha256").hexdigest()

    for ep_id, arquivos in grupos.items():
        video = REELS / f"{ep_id}.mp4"
        story = REELS / f"{ep_id}-story.mp4"
        prova_path = REELS / f"{ep_id}.limpeza.json"
        recibo = recibos.get(ep_id, {})
        completo = recibo.get("status") == "complete" or ("status" not in recibo and recibo.get("telegram_message_id"))
        if not completo or not recibo.get("hash"):
            manter.add(ep_id)
            continue
        source = video if video.is_file() else story
        confirmado = source.is_file() and not source.is_symlink() and digest(source) == recibo["hash"]
        try:
            prova = json.loads(prova_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            prova = {}
        if prova.get("video_sha256") != recibo["hash"]:
            prova = {}
        if not confirmado and (video.exists() or not prova):
            manter.add(ep_id)
            continue

        def elegivel(antigos: set[str]) -> bool:
            pair = re.fullmatch(r'(ep\d{3,})-p[12]', ep_id)
            return ep_id in antigos and (not pair or all(pair.group(1) + '-p' + n in antigos for n in ('1', '2')))

        imagens = [p for p in arquivos if not p.is_symlink() and p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}]
        # A prova preserva a associação entre cada imagem e a versão confirmada
        # quando o MP4 sai dois dias antes das imagens.
        if confirmado and video.is_file() and elegivel(antigos_mp4):
            prova = {"video_sha256": recibo["hash"], "imagens": {p.name: digest(p) for p in imagens}}
            if not simular:
                prova_path.write_text(json.dumps(prova, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            remover.append(video)
        if confirmado and elegivel(antigos_mp4) and ep_id + "-story" in antigos_mp4 and story.is_file() and not story.is_symlink() and digest(story) == recibo["hash"]:
            remover.append(story)
        if elegivel(antigos_img):
            for arquivo in imagens:
                if "-story" in arquivo.stem and ep_id + "-story" not in antigos_img:
                    continue
                dados = arquivo.read_bytes()
                git_hash = hashlib.sha1(b"blob " + str(len(dados)).encode() + b"\0" + dados).hexdigest()
                if (video.is_file() and confirmado) or prova.get("imagens", {}).get(arquivo.name) == digest(arquivo) or (confirmado and prova.get("imagens_git", {}).get(arquivo.name) == git_hash):
                    remover.append(arquivo)
        else:
            manter.add(ep_id)

    bytes_total = sum(p.stat().st_size for p in remover if p.exists())
    if not simular:
        for p in remover:
            p.unlink(missing_ok=True)

    return {
        "removidos": 0 if simular else len(remover),
        "elegiveis": [str(p.relative_to(RAIZ)) for p in remover],
        "bytes": bytes_total,
        "gb": round(bytes_total / 1_000_000_000, 3),
        "mantidos": sorted(manter),
        "simular": simular,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--alvo", type=int, default=8)
    ap.add_argument("--simular", action="store_true")
    a = ap.parse_args()
    print(json.dumps(limpar(max(1, a.alvo), a.simular), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

