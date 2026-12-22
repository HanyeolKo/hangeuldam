#!/usr/bin/env python3
"""Check redistribution evidence using npm ci, the bundled source archive and Python 3.11+."""
import hashlib
import json
from pathlib import Path
import re
import struct
import tomllib
import zipfile


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
NOTICES = PUBLIC / "licenses"
VENDOR = PUBLIC / "vendor"
STUDIO = PUBLIC / "studio"
MODULES = ROOT / "node_modules"
SOURCE = PUBLIC / "source"
RHWP = NOTICES / "rhwp"
FONTS = STUDIO / "fonts"


def check(ok, message):
    if not ok:
        raise ValueError(str(message))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify(path, digest):
    check(sha(path.read_bytes()) == digest, f"Unexpected content: {path}")


def same(a, b):
    check(a.read_bytes() == b.read_bytes(), f"File mismatch: {a} and {b}")


def inventory(folder):
    return {str(path.relative_to(folder)) for path in folder.rglob("*") if path.is_file()}


def check_vendor():
    core = MODULES / "@rhwp/core"
    sdk = MODULES / "@rhwp/editor"
    purify = MODULES / "dompurify"
    for name in ("rhwp.js", "rhwp_bg.wasm"):
        same(VENDOR / name, core / name)
    for name in ("index.js", "transport.js", "document-agent-contract.js", "LICENSE"):
        same(VENDOR / "editor-sdk" / name, sdk / name)
    same(VENDOR / "purify.es.mjs", purify / "dist/purify.es.mjs")
    same(NOTICES / "dompurify/LICENSE", purify / "LICENSE")
    same(NOTICES / "editor-sdk/LICENSE", sdk / "LICENSE")
    same(NOTICES / "HANGEULDAM-MIT.txt", ROOT / "LICENSE")
    same(RHWP / "LICENSE", core / "LICENSE")
    notices = inventory(core / "notices")
    check(notices and inventory(RHWP / "notices") == notices, "RHWP notice list changed")
    for name in notices:
        same(RHWP / "notices" / name, core / "notices" / name)
    for name, digest in {
        "noble-hashes/LICENSE": "4f221aee6e072336700c408c68ab3b96a3fc09f6aebe6f48f1bd99e5ef13faec",
        "dompurify/Babel-helpers-LICENSE": "4be9d87b56a306293223b490c0d0b245e9e94f39884147bf051a6c7b825aeb30",
        "rhwp/urw-base35/COPYING.txt": "57c8ff33c9c0cfc3ef00e650a1cc910d7ee479a8bc509f6c9209a7c2a11399d6",
        "rhwp/urw-base35/LICENSE.txt": "772b1b47eead8722156abaed483154e1dd1137e7035290550cea6444192a2e3f",
    }.items():
        verify(NOTICES / name, digest)
    canvas = NOTICES / "canvaskit"
    files = json.loads((canvas / "manifest.json").read_bytes())
    check(files and {f["path"] for f in files} == inventory(canvas) - {"manifest.json"}, "CanvasKit list")
    for record in files:
        verify(canvas / record["path"], record["sha256"])
    return {"rhwp_notices": len(notices), "canvaskit_files": len(files)}


def check_studio():
    builds = ROOT / "vendor-sources"
    for name in ("hangeuldam-studio.patch", "BUILD.md", "packaging.json"):
        same(SOURCE / name, builds / name)
    records = json.loads((builds / "build-manifest.json").read_bytes())["files"]
    packaging = json.loads((SOURCE / "packaging.json").read_bytes())
    wasm = ROOT / packaging["sharedWasm"]
    verify(wasm, packaging["sha256"])
    original, = [r["path"] for r in records if r["path"].startswith("assets/rhwp_bg-")]
    expected = {r["path"] for r in records} - {original}
    check(inventory(STUDIO) == expected | {"offline-test.html"}, "Studio file list changed")
    count = 0
    for record in records:
        name = record["path"]
        data = (wasm if name == original else STUDIO / name).read_bytes()
        # Reverse only the two URL changes made by vendor-studio.mjs before comparison.
        if name.endswith(".js"):
            count += data.count(b"../../vendor/rhwp_bg.wasm")
            data = data.replace(b"../../vendor/rhwp_bg.wasm", Path(original).name.encode())
        check(len(data) == record["bytes"] and sha(data) == record["sha256"], name)
    check(count == packaging["replacedReferences"], "Unexpected number of WASM references")
    return {"studio_build_files": len(records), "wasm_url_changes": count}


def check_fonts():
    entries = json.loads((FONTS / "licenses/font-notices.json").read_bytes())["fonts"]
    for item in entries:
        verify(FONTS / item["file"], item["sha256"])
        for name in item["licenseFiles"]:
            check((FONTS / "licenses" / name).stat().st_size, name)
    derived = "LatinModernMath-VariableOutline-subset.otf"
    manifest = (FONTS / "MANIFEST-RHWP-LMM-VariableOutline.txt").read_text(encoding="utf-8")
    check(derived in manifest and "RHWP LMM Variable Outline" in manifest, "Derived font notice")
    verify(FONTS / derived, re.search(r"파생 SHA-256: ([0-9a-f]{64})", manifest)[1])
    reader = {
        "NanumGothic-Regular.ttf": "76f45ef4a6bcff344c837c95a7dcc26e017e38b5846d5ae0cdcb5b86be2e2d31",
        "OFL-NanumGothic.txt": "eeacf16032901d0ed0456876ec77b8f0fda6b3fecec7d972f8543eb602e6c30f",
        "NanumMyeongjo-Regular.ttf": "7ed9e8653a8ed04285d51dc343ffea6eb3d9c73afc27383ea8929ee4ffd03205",
        "OFL-NanumMyeongjo.txt": "8eb1c1019fe7fe6d0b6e7d7bbbba1d9cbdd969d8c5f26455708f6cfb8a77284c",
    }
    for name, digest in reader.items():
        verify(PUBLIC / "fonts" / name, digest)
    expected = {FONTS / f["file"] for f in entries} | {FONTS / derived}
    expected |= {PUBLIC / "fonts" / f for f in reader if f.endswith(".ttf")}
    actual = {p for p in PUBLIC.rglob("*") if p.suffix.lower() in {".otf", ".ttf", ".ttc", ".woff", ".woff2", ".hft"}}
    check(expected == actual, f"Unreviewed font change: {expected ^ actual}")
    return {"font_files": len(actual)}


def check_crates(lock):
    # Cargo.lock covers more than the linked WASM, including other targets and tests.
    packages = {(p["name"], p["version"]): p["checksum"] for p in tomllib.loads(lock.decode())["package"]
                if p.get("source", "").startswith("registry+")}
    count = len(packages)
    data = (RHWP / "CARGO-NOTICES.txt").read_bytes()
    header = re.compile(rb"\n========== \[(\d+)] SHA-256 ([a-f0-9]{64}) \| (\d+) bytes ==========\n")
    offset = header.search(data).start()
    intro, index = data[:offset].decode().split("Cargo.lock SHA-256 " + sha(lock) + "\n\n")
    referenced, seen = set(), set()
    for record in index.strip().split("\n\n"):
        name_version, source, *notices = record.splitlines()
        key, license_id = name_version.split("  |  ")
        digest = packages.pop(tuple(key.split()))
        check(license_id and source.endswith("  SHA-256 " + digest) and notices, key)
        for line in notices:
            referenced.add(re.fullmatch(r"  \[(\d+)] .+", line)[1])
    check(intro and not packages, "Missing Cargo packages")
    while offset < len(data):
        match = header.match(data, offset)
        check(match, f"Invalid notice boundary at {offset}")
        number, digest, size = match.groups()
        offset = match.end() + int(size)
        check(sha(data[match.end():offset]) == digest.decode(), f"Notice {number} changed")
        check(number.decode() not in seen and data[offset:offset+1] == b"\n", number)
        seen.add(number.decode())
        offset += 1
    check(seen == referenced, "Missing or unreferenced Cargo notices")
    return {"registry_packages": count, "distinct_crate_notices": len(seen)}


def check_source():
    digest, filename = (SOURCE / "SHA256SUMS").read_text().split()
    verify(SOURCE / filename, digest)
    with zipfile.ZipFile(SOURCE / filename) as archive:
        def upstream(name):
            return archive.read("rhwp-source/" + name)

        check(upstream("LICENSE") == (RHWP / "LICENSE").read_bytes(), "RHWP source license")
        report = check_crates(upstream("Cargo.lock"))
        info = json.loads(upstream("data/font-metrics/nimbus-roman/source.json"))
        check(upstream(info["generator"]), "No origin generator")
        check(upstream("data/font-metrics/nimbus-roman/URW-FONT-NOTICE.txt") ==
              (RHWP / "notices/data/font-metrics/nimbus-roman/URW-FONT-NOTICE.txt").read_bytes(), "URW notice")
        tables = upstream("src/renderer/font_metric_nimbus_roman.rs").decode()
        wasm = (VENDOR / "rhwp_bg.wasm").read_bytes()
        widths = [struct.pack("<" + size + "H", *map(int, re.findall(r"\d+", values)))
                  for size, values in re.findall(r"static W_\d+_\d+: \[u16; (\d+)\] = \[([^\]]+)\];", tables)
                  if int(size) > 70]
        # Evidence of numeric widths only. Do not infer copyright or a license from a byte match.
        report["long_nimbus_width_arrays"] = len(widths)
        report["matching_arrays_in_wasm"] = sum(values in wasm for values in widths)
        check(len(widths) == report["matching_arrays_in_wasm"] == 12, "Reassess Nimbus metrics on engine change")
        return report


def check_credits():
    for path in ["README.md", "LICENSE-REVIEW.md", "public/index.html", "public/start/index.html",
                 "public/app.js", "public/licenses.html"]:
        source = (ROOT / path).read_text(encoding="utf-8")
        for text in ("한컴의 HWP", "한글과컴퓨터의 한글"):
            check(f"본 제품은 {text} 문서 파일(.hwp) 공개 문서를 참고하여 개발하였습니다." in source, path)
    page = (PUBLIC / "licenses.html").read_text(encoding="utf-8")
    for link in re.findall(r'href="\./([^"]+)"', page):
        check((PUBLIC / link.split("#", 1)[0]).is_file(), f"Broken license link: {link}")


if __name__ == "__main__":
    report = check_vendor() | check_studio() | check_fonts() | check_source()
    check_credits()
    print(json.dumps(report, indent=2))
