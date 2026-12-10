"""Read-only forensic primitives. No guessed metadata and no shell commands."""

import hashlib, io, json, mimetypes, os, struct, zipfile, shutil, subprocess
from pathlib import Path
from PIL import Image, ExifTags

CHUNK = 1024 * 1024
MAX_EXTRACT = int(os.environ.get("MAX_EXTRACT_BYTES", 256 * CHUNK))
MAX_ENTRIES = int(os.environ.get("MAX_FILE_ENTRIES", 100000))


def hashes(path):
    hs = {a: hashlib.new(a) for a in ("md5", "sha1", "sha256", "sha512")}
    with open(path, "rb") as f:
        while data := f.read(CHUNK):
            for h in hs.values():
                h.update(data)
    return {a: h.hexdigest() for a, h in hs.items()}


def metadata(path, name):
    result = {
        "mime": mimetypes.guess_type(name)[0] or "application/octet-stream",
        "size": Path(path).stat().st_size,
        "hashes": hashes(path),
        "source_timestamps": None,
        "note": "Filesystem upload times are not source evidence timestamps.",
    }
    try:
        import magic

        result["mime"] = magic.from_file(str(path), mime=True)
    except (ImportError, OSError):
        result["mime_note"] = "Extension-based MIME hint; libmagic unavailable."
    if shutil.which("exiftool"):
        try:
            run = subprocess.run(
                ["exiftool", "-json", "-n", "-G", str(Path(path).resolve())],
                capture_output=True,
                timeout=20,
                check=True,
            )
            fields = json.loads(run.stdout)[0]
            result["embedded_metadata"] = {
                k: v
                for k, v in fields.items()
                if not k.startswith(("File:", "System:", "ExifTool:"))
                and k != "SourceFile"
            }
        except (subprocess.SubprocessError, ValueError):
            result["exiftool_note"] = "Metadata tool failed or timed out."
    else:
        result["document_metadata_note"] = (
            "Install ExifTool for supported document metadata."
        )
    try:
        with Image.open(path) as im:
            result.update(
                format=im.format,
                dimensions=list(im.size),
                exif={
                    ExifTags.TAGS.get(k, str(k)): str(v)[:2000]
                    for k, v in im.getexif().items()
                },
            )
            gps = im.getexif().get_ifd(34853)
            if gps:
                result["gps"] = {
                    ExifTags.GPSTAGS.get(k, str(k)): str(v) for k, v in gps.items()
                }
    except (OSError, ValueError, Image.DecompressionBombError):
        result["metadata_note"] = "EXIF unavailable or format unsupported by Pillow."
    return result


def tsk_image(path):
    try:
        import pytsk3 as tsk
    except ImportError as e:
        raise RuntimeError(
            "pytsk3 unavailable. Install native dependencies; analysis was not performed."
        ) from e
    if str(path).lower().endswith(".e01"):
        try:
            import pyewf
        except ImportError as e:
            raise RuntimeError(
                "E01 requires pyewf/libewf. No analysis performed."
            ) from e
        handle = pyewf.handle()
        handle.open(pyewf.glob(str(path)))

        class Ewf(tsk.Img_Info):
            def __init__(self):
                super().__init__(url="", type=tsk.TSK_IMG_TYPE_EXTERNAL)

            def read(self, offset, size):
                handle.seek(offset)
                return handle.read(size)

            def get_size(self):
                return handle.get_media_size()

            def close(self):
                handle.close()

        return tsk, Ewf()
    return tsk, tsk.Img_Info(str(path))


def analyze(path, emit, canceled):
    tsk, img = tsk_image(path)
    try:
        partitions = []
        try:
            volume = tsk.Volume_Info(img)
            for p in volume:
                if p.flags & tsk.TSK_VS_PART_FLAG_ALLOC:
                    partitions.append(
                        {
                            "offset": int(p.start) * int(volume.info.block_size),
                            "start_sector": int(p.start),
                            "sectors": int(p.len),
                            "sector_size": int(volume.info.block_size),
                            "description": p.desc.decode(errors="replace"),
                        }
                    )
        except OSError:
            pass
        if not partitions:
            partitions = [
                {
                    "offset": 0,
                    "description": "Unpartitioned filesystem",
                    "sector_size": 512,
                }
            ]
        count = 0
        supported = 0
        warnings = []
        for p in partitions:
            if canceled():
                raise RuntimeError("Canceled")
            try:
                fs = tsk.FS_Info(img, offset=p["offset"])
            except OSError as e:
                emit("partition", p["description"], {**p, "error": str(e)[:500]})
                warnings.append(str(e)[:200])
                continue
            supported += 1
            ftype = int(fs.info.ftype)
            fsname = next(
                (
                    name
                    for name, flag in [
                        ("NTFS", tsk.TSK_FS_TYPE_NTFS),
                        ("FAT32", tsk.TSK_FS_TYPE_FAT32),
                        ("EXT4", tsk.TSK_FS_TYPE_EXT4),
                        ("FAT16", tsk.TSK_FS_TYPE_FAT16),
                        ("FAT12", tsk.TSK_FS_TYPE_FAT12),
                    ]
                    if ftype == int(flag)
                ),
                str(ftype),
            )
            p.update(
                filesystem=fsname,
                block_size=int(fs.info.block_size),
                block_count=int(fs.info.block_count),
            )
            emit("partition", p["description"], p)
            visited = set()
            stack = [(int(fs.info.root_inum), "")]
            while stack:
                inode, prefix = stack.pop()
                if inode in visited:
                    continue
                visited.add(inode)
                try:
                    directory = fs.open_dir(inode=inode)
                except OSError:
                    continue
                for f in directory:
                    if canceled():
                        raise RuntimeError("Canceled")
                    name = f.info.name.name.decode("utf-8", errors="replace")
                    if name in (".", "..") or not f.info.meta:
                        continue
                    m = f.info.meta
                    deleted = bool(f.info.name.flags & tsk.TSK_FS_NAME_FLAG_UNALLOC)
                    isdir = m.type == tsk.TSK_FS_META_TYPE_DIR
                    details = {
                        "inode": int(m.addr),
                        "offset": p["offset"],
                        "full_path": prefix + "/" + name,
                        "deleted": deleted,
                        "directory": isdir,
                        "size": int(m.size),
                        "ctime": int(m.ctime) or None,
                        "mtime": int(m.mtime) or None,
                        "atime": int(m.atime) or None,
                        "crtime": int(getattr(m, "crtime", 0)) or None,
                        "recoverability": "Not verified; extraction required"
                        if deleted
                        else None,
                    }
                    emit("file", name, details)
                    count += 1
                    if count >= MAX_ENTRIES:
                        raise RuntimeError(
                            f"Entry limit reached ({MAX_ENTRIES}); partial inventory retained"
                        )
                    if isdir and not deleted:
                        stack.append((int(m.addr), details["full_path"]))
        if not supported:
            raise RuntimeError(
                "No supported filesystem detected; image may be encrypted, damaged, or unsupported. "
                + "; ".join(warnings)
            )
        return {
            "files": count,
            "partitions": len(partitions),
            "warnings": warnings,
            "media_size": img.get_size(),
        }
    finally:
        img.close()


def extract(path, details, destination):
    if details["directory"]:
        raise ValueError("Directory extraction is not supported")
    if details["size"] > MAX_EXTRACT:
        raise ValueError("File exceeds extraction limit")
    tsk, img = tsk_image(path)
    try:
        fs = tsk.FS_Info(img, offset=details["offset"])
        f = fs.open_meta(inode=details["inode"])
        remaining = details["size"]
        offset = 0
        with open(destination, "xb") as out:
            while remaining:
                block = f.read_random(offset, min(CHUNK, remaining))
                if not block:
                    break
                out.write(block)
                offset += len(block)
                remaining -= len(block)
        return {
            "bytes_extracted": offset,
            "expected_size": details["size"],
            "complete_length": remaining == 0,
            "warning": "Content extracted; original authenticity and overwritten blocks cannot be determined from length alone.",
        }
    finally:
        img.close()


SIGNATURES = {
    "JPG": (b"\xff\xd8\xff", b"\xff\xd9"),
    "PNG": (b"\x89PNG\r\n\x1a\n", b"IEND\xaeB`\x82"),
    "PDF": (b"%PDF-", b"%%EOF"),
    "GIF": (b"GIF8", b"\x00;"),
    "ZIP": (b"PK\x03\x04", b"PK\x05\x06"),
}


def carve(path, start, length, folder, canceled):
    """Bounded candidate carving; validators are deliberately conservative."""
    if length > 256 * CHUNK:
        raise ValueError("Scan scope exceeds 256 MiB")
    seen = set()
    count = 0
    with open(path, "rb") as f:
        end = min(Path(path).stat().st_size, start + length)
        cursor = start
        while cursor < end:
            if canceled():
                raise RuntimeError("Canceled")
            f.seek(cursor)
            chunk = f.read(min(CHUNK + 16, end - cursor))
            for fmt, (header, footer) in SIGNATURES.items():
                pos = 0
                while (pos := chunk.find(header, pos)) >= 0:
                    absolute = cursor + pos
                    pos += len(header)
                    if (fmt, absolute) in seen:
                        continue
                    seen.add((fmt, absolute))
                    f.seek(absolute)
                    candidate = f.read(min(16 * CHUNK, end - absolute))
                    tail = candidate.find(footer, len(header))
                    valid = False
                    if tail < 0:
                        continue
                    stop = tail + len(footer)
                    if fmt == "ZIP":
                        if tail + 22 > len(candidate):
                            continue
                        stop = (
                            tail
                            + 22
                            + int.from_bytes(candidate[tail + 20 : tail + 22], "little")
                        )
                    candidate = candidate[:stop]
                    try:
                        if fmt in ("PNG", "JPG", "GIF"):
                            with Image.open(io.BytesIO(candidate)) as im:
                                im.verify()
                            valid = True
                        elif fmt == "ZIP":
                            with zipfile.ZipFile(io.BytesIO(candidate)) as z:
                                valid = bool(z.infolist())
                    except Exception:
                        pass
                    digest = hashlib.sha256(candidate).hexdigest()
                    dest = folder / (digest + "." + fmt.lower())
                    duplicate = dest.exists()
                    if not duplicate:
                        dest.write_bytes(candidate)
                    yield {
                        "offset": absolute,
                        "format": fmt,
                        "validated": valid,
                        "duplicate": duplicate,
                        "sha256": digest,
                        "path": str(dest),
                        "size": len(candidate),
                    }
                    count += 1
                    if count >= 200:
                        return
            cursor += CHUNK
