#!/usr/bin/env python3
"""Verify the MGU Store tool artifact without installing it."""
import argparse
import hashlib
import io
import json
import re
import struct
import tarfile
import zipfile
from pathlib import Path, PurePosixPath


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def safe(name):
    p = PurePosixPath(name)
    return bool(name) and not p.is_absolute() and ".." not in p.parts and "\\" not in name


def verify(package, component):
    require(component["id"] == "my-tube-d" and component["kind"] == "tool",
            "Wrong source component")
    require(re.fullmatch(r"\d+\.\d+\.\d+", component["version"]), "Invalid version")
    require(package.name == f'{component["id"]}@{component["version"]}.tgz',
            "Unexpected archive name")
    with tarfile.open(package, "r:gz") as archive:
        members = archive.getmembers()
        by_name = {m.name: m for m in members}
        require(len(by_name) == len(members), "Duplicate archive paths")
        require(all(m.isfile() and safe(m.name) for m in members),
                "Unsafe or non-regular archive member")
        def read(name):
            require(name in by_name, f"Missing member: {name}")
            return archive.extractfile(by_name[name]).read()
        metadata = json.loads(read("component.json"))
        for key in ("id", "kind", "version", "mguHmi", "check", "enable", "restart"):
            require(metadata.get(key) == component.get(key), f"Manifest mismatch: {key}")
        require(metadata.get("mguHmi") == ["ID7"], "Artifact is not restricted to ID7")
        expected = {f["path"]: f for f in component["files"]}
        observed = {f["path"]: f for f in metadata["files"]}
        require(len(observed) == len(metadata["files"]) and observed.keys() == expected.keys(),
                "Missing, duplicate or unexpected files in artifact manifest")
        expected_names = {"component.json"}
        for path, spec in expected.items():
            require(safe(path), f"Invalid file path: {path}")
            name = f"files/{path}"
            expected_names.add(name)
            content = read(name)
            require(bool(content), f"Empty file: {path}")
            require(observed[path]["sha256"] == sha256(content), f"SHA-256 mismatch: {path}")
            require(int(observed[path]["mode"], 8) == int(spec["mode"], 8) == by_name[name].mode,
                    f"File mode mismatch: {path}")
        units = {u["name"] for u in component.get("units", [])}
        require(units == {u["name"] for u in metadata.get("units", [])}, "Unit manifest mismatch")
        for unit in units:
            name = f"units/{unit}"
            expected_names.add(name)
            require(bool(read(name)), f"Empty unit: {unit}")
        require(set(by_name) == expected_names, "Unexpected archive member")
        elf = read("files/ytdec")
        require(elf[:6] == b"\x7fELF\x02\x01" and struct.unpack_from("<H", elf, 18)[0] == 62,
                "ytdec must be a little-endian x86-64 ELF")
        require(by_name["files/ytdec"].mode & 0o111, "ytdec is not executable")
        with zipfile.ZipFile(io.BytesIO(read("files/ytdlp.pyz"))) as pyz:
            names = pyz.namelist()
            require("__main__.py" in names and any(n.startswith("yt_dlp/") for n in names)
                    and any(n.startswith("yt_dlp_ejs/") for n in names), "Incomplete yt-dlp zipapp")
            require(all(safe(n) and not n.endswith((".so", ".dylib", ".pyd")) for n in names),
                    "Unexpected native or unsafe file in zipapp")
            require(pyz.testzip() is None, "Corrupt zipapp")
    print(f"Verified {package.name}: {len(observed)} files, x86-64 decoder, ID7 manifest and checksums")
    return sha256(package.read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    parser.add_argument("--component", type=Path, required=True)
    parser.add_argument("--source-commit", required=True)
    parser.add_argument("--packer-commit", required=True)
    args = parser.parse_args()
    require(all(re.fullmatch(r"[a-f0-9]{40}", s) for s in
                (args.source_commit, args.packer_commit)), "Invalid provenance commit")
    component = json.loads(args.component.read_text())
    digest = verify(args.package, component)
    output = args.package.parent
    (output / "SHA256SUMS").write_text(f"{digest}  {args.package.name}\n")
    (output / "build-provenance.json").write_text(json.dumps({
        "id": component["id"], "version": component["version"],
        "sourceCommit": args.source_commit, "packerCommit": args.packer_commit,
        "artifact": args.package.name, "sha256": digest,
        "size": args.package.stat().st_size, "requires": component["requires"],
        "mguHmi": component["mguHmi"],
        "validation": "build, ABI and offline tests; physical vehicle not tested"
    }, indent=2) + "\n")


if __name__ == "__main__":
    main()
