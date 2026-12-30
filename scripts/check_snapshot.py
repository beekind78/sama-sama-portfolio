"""Check the selected Git snapshot before sharing the portfolio repository."""

import argparse
import hashlib
import re
import struct
import subprocess
import zlib
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = "scripts/public-files.txt"
SELF = "scripts/check_snapshot.py"
TEXT_SUFFIXES = {".txt", ".py", ".js", ".css", ".html", ".json", ".webmanifest", ".md", ".yml", ".yaml"}
TEXT_NAMES = {".gitignore", ".gitattributes", "LICENSE"}
BINARY_SUFFIXES = {".png", ".woff2"}
OCR_MODEL = "public/ocr/eng.traineddata.gz"
OCR_RUNTIME_SHA256 = {
    "public/ocr/eng.traineddata.gz": "45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91",
    "public/ocr/tesseract-core-lstm.wasm.js": "eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680",
    "public/ocr/tesseract-core-relaxedsimd-lstm.wasm.js": "861a536cf9ef8e63cb644d57bab39c388f37f7d6b6f60024b741c5f6b39a59b3",
    "public/ocr/tesseract-core-simd-lstm.wasm.js": "c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38",
    "public/ocr/tesseract.esm.min.js": "64871d76c75609fd5413b88a8171e2ef40deedd77d5875ba23df104b2d05eb29",
    "public/ocr/worker.min.js": "576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d",
}
LARGE_OCR_RUNTIME = {
    "public/ocr/tesseract-core-lstm.wasm.js",
    "public/ocr/tesseract-core-relaxedsimd-lstm.wasm.js",
    "public/ocr/tesseract-core-simd-lstm.wasm.js",
}
PATH_PART = re.compile(r"[A-Za-z0-9._-]+")
BLOCKED_PART = re.compile(
    r"(?:\.(?:git|env(?:\..*)?)|node_modules|__pycache__|logs?|debug|releases|tmp|backups?|exports?)",
    re.IGNORECASE,
)
RESERVED_PART = re.compile(r"(?:aux|con|nul|prn|(?:com|lpt)[0-9])(?:\..*)?", re.IGNORECASE)
BLOCKED_NAME = re.compile(
    r"(?:firebase[-_]config|firestore[-_]debug|service[-_]account|credentials|"
    r"\.env|[-_.]debug(?:[-_.]|$)|\.(?:bak|log|sqlite|db|p12|pem|key|zip|map)$)",
    re.IGNORECASE,
)
OID = re.compile(r"[0-9a-f]{40}(?:[0-9a-f]{24})?")

SENSITIVE = (
    ("possible credential or private key", re.compile(
        r"AIza[0-9A-Za-z_-]{35}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|"
        r"(?:AKIA|ASIA)[A-Z0-9]{16}|sb_secret_[A-Za-z0-9_-]{12,}|"
        r"sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}|"
        r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----|"
        r"eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"
    )),
    ("secret-like assignment", re.compile(
        r"""\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|private[_-]?key|password|"""
        r"""supabase[_-]?secret[_-]?key)['"]?\s*[:=]\s*['"][^\s'"]{16,}['"]""",
        re.IGNORECASE,
    )),
    ("production service or project identifier", re.compile(
        r"(?:\b(?:pages|workers)\.dev\b|\b(?:firebaseapp\.com|web\.app|supabase\.(?:co|in))\b|"
        r"\b(?:firestore|identitytoolkit|securetoken|firebaseinstallations)\.googleapis\.com\b|"
        r"\bgstatic\.com/firebasejs\b|\baccounts\.google\.com\b|"
        r"\bour[-_]little[-_]space[-_][a-z0-9]{3,}\b)",
        re.IGNORECASE,
    )),
    ("personal home or profile path", re.compile(
        r"""(?:[A-Za-z]:[\\/]+Users[\\/]+|(?<!\w)/(?:Users|home)/)[A-Za-z0-9._-]+""",
        re.IGNORECASE,
    )),
    ("embedded raster or encoded binary", re.compile(
        r"data:(?:image/(?:jpeg|png|webp)|application/octet-stream);base64,", re.IGNORECASE,
    )),
)
EMAIL = re.compile(r"[\w.+-]+@((?:[a-z0-9-]+\.)+[a-z]{2,})\b", re.IGNORECASE)
URL = re.compile(
    r"""(?:\b(?:https?|wss?|ftp)://|(?<![:/\\\w])//(?=[\w.-]+\.[a-z]{2,}\b))[^\s"'<>\\(){};,]+""",
    re.IGNORECASE,
)
LOOPBACK = {"localhost", "127.0.0.1", "::1"}
DOC_ORIGINS = {"github.com", "docs.github.com"}
DEMO_URL = "https://beekind78.github.io/sama-sama-portfolio/"
SCOPED_LINKS = {
    "public/demo-data.js": {"https://shopee.com.my/search?keyword=foldable%20shopping%20bag"},
    "tests/demo-data.test.js": {
        "https://shopee.com.my/search?keyword=storage+box",
        "https://shopee.com.my/search?keyword=clips",
    },
    "public/calendar.js": {"https://calendar.google.com/calendar/r/eventedit"},
    "public/milestones.js": {"https://www.cdc.gov/act-early/milestones/", "https://thewonderweeks.com/leaps/"},
    "public/vaccines.js": {"https://infosihat.moh.gov.my/images/media_sihat/garis_panduan/pdf/Jadual_imunisasi.pdf"},
    "public/fonts/OFL.txt": {"https://github.com/undercasetype/Fraunces", "http://scripts.sil.org/OFL"},
    "public/THIRD-PARTY-LICENSES.txt": {"https://iconmcp.com/"},
    "public/ocr/tesseract.esm.min.js": {"https://cdn.jsdelivr.net/npm/tesseract.js@v"},
    "public/ocr/worker.min.js": {
        "https://cdn.jsdelivr.net/npm/@tesseract.js-data/",
        "https://cdn.jsdelivr.net/npm/tesseract.js-core@v",
    },
    "public/ocr/TESSERACT-BROWSER-NOTICES.txt": {
        "https://github.com/facebook/regenerator/blob/main/LICENSE",
    },
    "public/ocr/TESSERACT-JS-LICENSE.md": {
        "http://www.apache.org/licenses/", "http://www.apache.org/licenses/LICENSE-2.0",
    },
    "public/ocr/TESSERACT-WORKER-NOTICES.txt": {
        "https://feross.org", "https://feross.org/opensource",
        "https://github.com/facebook/regenerator/blob/main/LICENSE",
        "https://github.com/imaya/zlib.js",
    },
    "public/ocr/TESSERACT-CORE-LICENSE.txt": {
        "http://www.apache.org/licenses/", "http://www.apache.org/licenses/LICENSE-2.0",
    },
    "public/ocr/THIRD-PARTY-NOTICES.txt": {
        "https://github.com/naptha/tesseract.js/tree/v7.0.0",
        "https://github.com/naptha/tesseract.js-core/tree/v7.0.0",
        "https://github.com/naptha/tessdata",
        "https://raw.githubusercontent.com/naptha/tessdata/806cd9adc8c6e8abc11c782db1818c990576bebc/LICENSE",
        "http://www.apache.org/licenses/", "http://www.apache.org/licenses/LICENSE-2.0",
        "https://raw.githubusercontent.com/Balearica/tesseract/2a9c1c49c360462733c386d2a44fcd22c4e21411/LICENSE",
        "https://raw.githubusercontent.com/DanBloomberg/leptonica/4af068b56a9674da915debea4ed7e1b9885b17e8/leptonica-license.txt",
        "https://raw.githubusercontent.com/mirrorer/giflib/fa37672085ce4b3d62c51627ab3c8cf2dda8009a/COPYING",
        "https://raw.githubusercontent.com/LuaDist/libjpeg/6c0fcb8ddee365e7abc4d332662b06900612e923/README",
        "http://www.ijg.org/files/wallace.ps.gz", "http://www.ecma-international.org/publications/techreports/E-TR-098.htm",
        "http://www.ijg.org/files/jfif.ps.gz", "http://www.ijg.org/files/jfif.txt.gz",
        "http://www.ijg.org/files/", "http://www.ijg.org/files/jpegsrc.v9a.tar.gz",
        "http://www.ijg.org/files/jpegsr9a.zip", "http://www.faqs.org/faqs/jpeg-faq/",
        "https://raw.githubusercontent.com/glennrp/libpng/a37d4836519517bdce6cb9d956092321eca3e73b/LICENSE",
        "https://gitlab.com/libtiff/libtiff/-/raw/b51bb157123264e26d34c09cc673d213aea61fc7/COPYRIGHT",
        "https://raw.githubusercontent.com/webmproject/libwebp/20ef03ee351d4ff03fc5ff3ec4804a879d1b9d5c/COPYING",
        "https://raw.githubusercontent.com/webmproject/libwebp/20ef03ee351d4ff03fc5ff3ec4804a879d1b9d5c/PATENTS",
        "https://raw.githubusercontent.com/JuliaMath/openlibm/ae2d91698508701c83cab83714d42a1146dccf85/LICENSE.md",
        "https://github.com/JuliaMath/openlibm/graphs/contributors",
        "https://raw.githubusercontent.com/madler/zlib/21767c654d31d2dccdde4330529775c6c5fd5389/README",
        "http://tools.ietf.org/html/rfc1950", "http://zlib.net/", "http://zlib.net/zlib_faq.html",
        "http://marknelson.us/1997/01/01/zlib-engine/",
        "http://java.sun.com/developer/technicalArticles/Programming/compression/",
        "http://search.cpan.org/~pmqs/IO-Compress-Zlib/", "http://docs.python.org/library/zlib.html",
        "http://wiki.tcl.tk/4610", "http://palmzlib.sourceforge.net/",
        "https://raw.githubusercontent.com/feross/buffer/v6.0.3/LICENSE",
        "https://raw.githubusercontent.com/feross/ieee754/v1.2.1/LICENSE",
        "https://raw.githubusercontent.com/imaya/zlib.js/0.3.1/LICENSE",
        "https://github.com/imaya/zlib.js",
        "https://raw.githubusercontent.com/facebook/regenerator/cb755fd82c648cbc5307a5a2d61cdd598e698fc4/LICENSE",
        "ftp://ftp.sgi.com/graphics/tiff/TIFF6.ps.gz",
        "ftp://rtfm.mit.edu/pub/usenet/news.answers/jpeg-faq/",
    },
}
LEGAL_CONTACT_EMAILS = {
    "mail-server@rtfm.mit.edu", "jpeg-info@jpegclub.org", "steve@moshier.net",
    "aj@suse.de", "zlib@gzip.org", "info@winimage.com", "markn@ieee.org",
    "pmqs@cpan.org", "amk@amk.ca", "jloup@gzip.org", "madler@alumni.caltech.edu",
}
SCOPED_EMAILS = {
    "public/ocr/THIRD-PARTY-NOTICES.txt": LEGAL_CONTACT_EMAILS,
    SELF: LEGAL_CONTACT_EMAILS,
}
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
SAFE_PNG_CHUNKS = {b"IHDR", b"PLTE", b"IDAT", b"IEND", b"tRNS", b"pHYs", b"gAMA", b"cHRM", b"sRGB", b"sBIT", b"bKGD"}


def git(*args, input_data=None):
    return subprocess.run(
        ["git", *args], cwd=ROOT, input=input_data, capture_output=True, check=True,
    ).stdout


def snapshot(staged):
    actual_root = Path(git("rev-parse", "--show-toplevel").decode("utf-8").strip()).resolve()
    if actual_root != ROOT:
        raise ValueError("Run the check from the portfolio Git repository.")
    files = {}
    if staged:
        common = ("diff", "--cached", "--name-only", "-z", "--no-renames")
        visible = git(*common, "--ita-visible-in-index")
        hidden = git(*common, "--ita-invisible-in-index")
        if visible != hidden:
            raise ValueError("Finish staging any intent-to-add files before checking the index.")
        records = git("ls-files", "--stage", "-z")
    else:
        records = git("ls-tree", "-r", "-z", "--full-tree", "HEAD")
    seen = set()
    for entry in records.split(b"\0"):
        if not entry:
            continue
        meta, raw_path = entry.split(b"\t", 1)
        path = raw_path.decode("utf-8")
        if staged:
            mode, oid, stage = meta.decode("ascii").split()
            if stage != "0":
                raise ValueError("Resolve staged Git conflicts before checking the index.")
        else:
            mode, kind, oid = meta.decode("ascii").split()
            if kind != "blob":
                raise ValueError("The selected Git snapshot contains a non-file object.")
        if mode not in {"100644", "100755"} or not OID.fullmatch(oid):
            raise ValueError("The selected Git snapshot contains a symlink or unsupported file mode.")
        if path.casefold() in seen:
            raise ValueError("The selected Git snapshot contains case-colliding paths.")
        seen.add(path.casefold())
        files[path] = oid
    return files


def path_is_safe(path):
    parts = path.split("/")
    if not all(
        PATH_PART.fullmatch(part)
        and part not in {".", ".."}
        and not part.endswith(".")
        and not BLOCKED_PART.fullmatch(part)
        and not RESERVED_PART.fullmatch(part)
        and not BLOCKED_NAME.search(part)
        for part in parts
    ):
        return False
    return path in TEXT_NAMES or path == OCR_MODEL or PurePosixPath(path).suffix in TEXT_SUFFIXES | BINARY_SUFFIXES


def read_manifest(oid):
    if int(git("cat-file", "-s", oid)) > 64_000:
        raise ValueError("The publication manifest exceeds its size limit.")
    paths = git("cat-file", "blob", oid).decode("utf-8").splitlines()
    if len(paths) != len(set(paths)) or not all(path_is_safe(path) for path in paths):
        raise ValueError("The publication manifest contains a duplicate or disallowed path.")
    if not {MANIFEST, SELF, ".github/workflows/verify.yml"} <= set(paths):
        raise ValueError("The publication manifest must list itself, the checker and its workflow.")
    return set(paths)


def read_blobs(files):
    request = "".join(oid + "\n" for oid in files.values()).encode("ascii")
    sizes = git("cat-file", "--batch-check", input_data=request).splitlines()
    if len(sizes) != len(files):
        raise ValueError("Could not read object sizes from the selected snapshot.")
    total = 0
    for path, header in zip(files, sizes):
        fields = header.decode("ascii").split()
        if len(fields) != 3 or fields[0] != files[path] or fields[1] != "blob":
            raise ValueError("A selected file does not point to a Git blob.")
        size = int(fields[2])
        limit = 4_000_000 if PurePosixPath(path).suffix in BINARY_SUFFIXES or path == OCR_MODEL or path in LARGE_OCR_RUNTIME else 1_000_000
        if not 0 <= size <= limit:
            raise ValueError(f"{path}: file exceeds the publication size limit.")
        total += size
    if total > 20_000_000:
        raise ValueError("The selected snapshot exceeds the publication size limit.")
    data = git("cat-file", "--batch", input_data=request)
    offset = 0
    for path, header in zip(files, sizes):
        prefix = header + b"\n"
        if not data.startswith(prefix, offset):
            raise ValueError("Git object content does not match the selected snapshot.")
        start = offset + len(prefix)
        end = start + int(header.split()[-1])
        if data[end:end + 1] != b"\n":
            raise ValueError("A selected Git object is incomplete.")
        yield path, data[start:end]
        offset = end + 1
    if offset != len(data):
        raise ValueError("Git returned unexpected object content.")


def clean_png(data):
    if not data.startswith(PNG_SIGNATURE):
        return False
    offset = len(PNG_SIGNATURE)
    seen = set()
    while offset + 12 <= len(data):
        size, chunk = struct.unpack_from(">I4s", data, offset)
        crc_at = offset + 8 + size
        if chunk not in SAFE_PNG_CHUNKS or crc_at + 4 > len(data):
            return False
        if zlib.crc32(data[offset + 4:crc_at]) != struct.unpack_from(">I", data, crc_at)[0]:
            return False
        if not seen and (chunk != b"IHDR" or size != 13):
            return False
        if chunk == b"IHDR" and seen:
            return False
        if chunk == b"IEND":
            return size == 0 and crc_at + 4 == len(data) and b"IDAT" in seen
        seen.add(chunk)
        offset = crc_at + 4
    return False


def clean_font(data):
    if len(data) < 48:
        return False
    header = struct.unpack_from(">4sIIHHIIHHIIIII", data)
    return header[0] == b"wOF2" and header[2] == len(data) and header[3] > 0 and not any(header[4:5] + header[9:])


def example_host(host):
    return host in {"example.com", "example.net", "example.org"} or host.endswith((".example", ".test", ".invalid"))


def url_is_allowed(path, raw):
    if raw in {"http://…", "https://…"}:
        return True
    raw = raw.rstrip(".,!")
    if raw == "http://www.w3.org/2000/svg":
        return True
    if path in {"README.md", SELF} and raw == DEMO_URL:
        return True
    if raw in SCOPED_LINKS.get(path, ()):
        return True
    if path == SELF and any(raw in sources for sources in SCOPED_LINKS.values()):
        return True
    try:
        url = urlsplit(raw)
        host = url.hostname or ""
        port = url.port
    except ValueError:
        return False
    fixture_url = path.startswith("tests/") and example_host(host)
    if fixture_url:
        return True
    if url.username or url.password or url.scheme not in {"http", "https"}:
        return False
    if host in LOOPBACK:
        return True
    documentation = path.endswith(".md") or path.endswith("LICENSES.txt") or path.endswith("OFL.txt")
    if documentation and url.scheme == "https" and port is None and host in DOC_ORIGINS:
        return True
    return path.endswith("OFL.txt") and url.scheme == "https" and port is None and host == "openfontlicense.org"


def check_file(path, data):
    suffix = PurePosixPath(path).suffix
    if path in OCR_RUNTIME_SHA256:
        if hashlib.sha256(data).hexdigest() != OCR_RUNTIME_SHA256[path]:
            return ["unreviewed OCR runtime bytes"]
        return []
    if path == OCR_MODEL:
        return [] if data.startswith(b"\x1f\x8b") else ["unexpected OCR language-model bytes"]
    if suffix == ".png":
        return [] if clean_png(data) else ["unexpected PNG bytes or unreviewed metadata"]
    if suffix == ".woff2":
        return [] if clean_font(data) else ["unexpected WOFF2 bytes or private metadata"]
    try:
        content = data.decode("utf-8")
    except UnicodeDecodeError:
        return ["unexpected binary file"]
    if any(ord(char) < 32 and char not in "\t\r\n" for char in content):
        return ["unexpected encoded or control data"]
    findings = [label for label, pattern in SENSITIVE if pattern.search(content)]
    if any(
        not example_host(match.group(1).lower()) and match.group(0).lower() not in SCOPED_EMAILS.get(path, set())
        for match in EMAIL.finditer(content)
    ):
        findings.append("non-example email address")
    if any(not url_is_allowed(path, match.group()) for match in URL.finditer(content)):
        findings.append("unapproved network destination")
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    choices = parser.add_mutually_exclusive_group()
    choices.add_argument("--staged", action="store_true", help="Check the Git index instead of HEAD.")
    choices.add_argument("--head", action="store_true", help="Check the exact HEAD commit (default).")
    args = parser.parse_args()
    try:
        files = snapshot(args.staged)
        if MANIFEST not in files:
            raise ValueError("The selected snapshot does not contain the publication manifest.")
        approved = read_manifest(files[MANIFEST])
        unexpected, missing = files.keys() - approved, approved - files.keys()
        if unexpected or missing:
            # Unexpected filenames can contain private information. Keep them out of CI logs.
            raise ValueError(f"File allowlist mismatch ({len(unexpected)} unlisted, {len(missing)} missing).")
        findings = [
            f"{path}: {label}"
            for path, data in read_blobs(files)
            for label in check_file(path, data)
        ]
        if findings:
            raise ValueError("Publication check failed:\n" + "\n".join(findings))
    except subprocess.CalledProcessError:
        parser.exit(1, "Could not read the selected Git snapshot. Check that it exists.\n")
    except UnicodeError:
        parser.exit(1, "The selected snapshot has a non-UTF-8 path or manifest.\n")
    except ValueError as error:
        parser.exit(1, str(error) + "\n")
    print(f"Publication check passed for {'the Git index' if args.staged else 'HEAD'} ({len(files)} files).")


if __name__ == "__main__":
    main()
