#!/usr/bin/env python3
"""
Generate content-hashed responsive WebP variants for portfolio artwork previews.

- Reads preview images from public/artworks/{photoshop,illustrator-mockups,blender,
  unreal-project-x,digital-drawing} (never originals/ or hero/).
- Writes 480/960/1600 px variants to public/artwork-variants/<folder>/.
- Filenames include a short content hash so they can be cached immutably.
- Writes src/responsiveImageManifest.json for the frontend srcset helper.
- Rebuilds the mobile hero layers from the desktop masters at 640 px.
- Never deletes or overwrites source artwork. Originals and desktop heroes are untouched.

Requires: Pillow (pip install Pillow)
Run from the repository root: python scripts/generate-responsive-artwork.py
"""
from __future__ import annotations

import hashlib
import io
import json
import re
import shutil
import time
from pathlib import Path
from urllib.parse import quote

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
ARTWORKS = PUBLIC / "artworks"
VARIANTS = PUBLIC / "artwork-variants"
MANIFEST = ROOT / "src" / "responsiveImageManifest.json"

FOLDERS = [
    "photoshop",
    "illustrator-mockups",
    "blender",
    "unreal-project-x",
    "digital-drawing",
]
WIDTHS = (480, 960, 1600)
QUALITY = 82
METHOD = 6
SKIP_DIRS = {"originals", "responsive"}
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# Mobile hero is re-derived from the desktop master, not from the existing
# mobile derivative, to avoid a second generation loss.
HERO_MOBILE_WIDTH = 640
HERO_QUALITY = 82


def slug(text: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", text).strip("-._")
    return cleaned or "image"


def encode_url(path: Path) -> str:
    return quote(str(path).replace("\\", "/"), safe="/")


def encode_variant(width: int, source: Image.Image) -> tuple[bytes, int, int]:
    height = max(1, round(source.height * width / source.width))
    frame = source.resize((width, height), Image.Resampling.LANCZOS)
    if frame.mode not in ("RGB", "RGBA"):
        frame = frame.convert("RGBA" if "A" in frame.getbands() else "RGB")
    buffer = io.BytesIO()
    frame.save(
        buffer,
        "WEBP",
        quality=QUALITY,
        method=METHOD,
        alpha_quality=100,
        exact=True,
    )
    return buffer.getvalue(), width, height


def collect_sources() -> list[Path]:
    files: list[Path] = []
    for folder in FOLDERS:
        base = ARTWORKS / folder
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file():
                continue
            if any(part in SKIP_DIRS for part in path.relative_to(base).parts):
                continue
            if path.suffix.lower() not in EXTENSIONS:
                continue
            if path.name.startswith("."):
                continue
            files.append(path)
    return files


def build_variants() -> dict:
    if VARIANTS.exists():
        shutil.rmtree(VARIANTS)
    VARIANTS.mkdir(parents=True, exist_ok=True)

    manifest: dict[str, dict] = {}
    before = after = 0
    generated = 0
    skipped = 0
    rows: list[tuple[str, int, int]] = []

    for source_path in collect_sources():
        try:
            with Image.open(source_path) as source:
                if getattr(source, "n_frames", 1) > 1:
                    skipped += 1
                    continue
                source.load()
                width, height = source.size
                if width < 420:
                    skipped += 1
                    continue
                relative = source_path.relative_to(ARTWORKS)
                folder = relative.parent.as_posix()
                base = source_path.stem
                variants: dict[str, str] = {}
                for target in WIDTHS:
                    if target > width * 1.1:
                        continue
                    payload, out_w, out_h = encode_variant(target, source)
                    digest = hashlib.sha256(payload).hexdigest()[:10]
                    filename = f"{slug(base)}-{target}-{digest}.webp"
                    out_path = VARIANTS / folder / filename
                    out_path.parent.mkdir(parents=True, exist_ok=True)
                    out_path.write_bytes(payload)
                    variants[str(target)] = "/" + encode_url(out_path.relative_to(PUBLIC))
                    after += len(payload)
                    generated += 1
                if variants:
                    key = "/artworks/" + relative.as_posix()
                    manifest[key] = {
                        "w": width,
                        "h": height,
                        "variants": variants,
                    }
                    before += source_path.stat().st_size
                    rows.append((key, source_path.stat().st_size, sum(
                        len((VARIANTS / folder / Path(url).name).read_bytes())
                        for url in variants.values()
                    )))
        except Exception as error:  # noqa: BLE001 - report and continue
            print(f"SKIP {source_path}: {error}")
            skipped += 1

    MANIFEST.write_text(
        json.dumps(manifest, indent=1, sort_keys=True) + "\n", encoding="utf-8"
    )

    print(f"Variants generated: {generated}")
    print(f"Sources with variants: {len(manifest)}")
    print(f"Skipped: {skipped}")
    print(f"Source preview bytes: {before / 1048576:.2f} MB")
    print(f"Variant bytes (all widths): {after / 1048576:.2f} MB")
    return {"manifest": len(manifest), "generated": generated, "before": before, "after": after}


def optimize_mobile_hero() -> list[tuple[str, int, int]]:
    """Re-encode mobile hero layers from the 1216px desktop masters."""
    hero = ARTWORKS / "hero"
    mobile = hero / "mobile"
    if not mobile.is_dir():
        return []

    backup = ROOT / "backups" / f"hero-mobile-{time.strftime('%Y-%m-%dT%H-%M-%S')}"
    changed: list[tuple[str, int, int]] = []

    for name in ("kairo-textured.webp", "kairo-wireframe.webp", "kairo-ao.webp"):
        source_path = hero / name
        target_path = mobile / name
        if not source_path.is_file() or not target_path.is_file():
            continue
        with Image.open(source_path) as source:
            source.load()
            height = round(source.height * HERO_MOBILE_WIDTH / source.width)
            frame = source.resize((HERO_MOBILE_WIDTH, height), Image.Resampling.LANCZOS)
            if frame.mode != "RGBA":
                frame = frame.convert("RGBA")
            buffer = io.BytesIO()
            frame.save(
                buffer,
                "WEBP",
                quality=HERO_QUALITY,
                method=METHOD,
                alpha_quality=100,
                exact=True,
            )
            payload = buffer.getvalue()

        before = target_path.stat().st_size
        after = len(payload)
        if after >= before * 0.97:
            changed.append((name, before, before))
            continue

        backup.mkdir(parents=True, exist_ok=True)
        shutil.copy2(target_path, backup / name)
        target_path.write_bytes(payload)
        changed.append((name, before, after))

    if changed:
        print("Mobile hero:")
        for name, before, after in changed:
            print(f"  {name}: {before / 1024:.1f} KB -> {after / 1024:.1f} KB")
        if any(after < before for _, before, after in changed):
            print(f"  backup: {backup.relative_to(ROOT)}")
    return changed


if __name__ == "__main__":
    print("Generating responsive artwork variants...")
    build_variants()
    print("\nOptimizing mobile hero layers...")
    optimize_mobile_hero()
