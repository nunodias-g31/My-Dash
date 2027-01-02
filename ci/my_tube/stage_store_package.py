#!/usr/bin/env python3
"""Stage a qualified My Tube service in the branch-source Store catalogue."""
import argparse
import importlib.util
import json
import re
import shutil
import tarfile
import tempfile
from pathlib import Path


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--artifact-dir", type=Path, required=True)
    parser.add_argument("--source-commit", required=True)
    parser.add_argument("--packer-commit", required=True)
    args = parser.parse_args()
    require(all(re.fullmatch(r"[a-f0-9]{40}", s) for s in
                (args.source_commit, args.packer_commit)), "Invalid commit")
    appdir = Path("apps/my_tube")
    source = json.loads((appdir / "service/component.json").read_text())
    app = json.loads((appdir / "app.json").read_text())
    require(app["id"] == "my_tube" and source["id"] == "my-tube-d", "Wrong component IDs")
    require(app["version"] == source["version"], "App/service version mismatch")
    version = source["version"]
    package = args.artifact_dir / f"my-tube-d@{version}.tgz"
    provenance = json.loads((args.artifact_dir / "build-provenance.json").read_text())
    require(provenance["sourceCommit"] == args.source_commit and
            provenance["packerCommit"] == args.packer_commit, "Build source mismatch")
    require(provenance["artifact"] == package.name and provenance["size"] == package.stat().st_size
            and provenance["id"] == source["id"] and provenance["version"] == version
            and provenance["requires"] == source["requires"] and provenance["mguHmi"] == ["ID7"],
            "Build provenance does not match the source manifest")
    verifier_path = appdir / "service/tools/verify_artifact.py"
    spec = importlib.util.spec_from_file_location("verify_artifact", verifier_path)
    verifier = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(verifier)
    sha = verifier.verify(package, source)
    require(provenance["sha256"] == sha, "Build digest mismatch")
    require((args.artifact_dir / "SHA256SUMS").read_text().strip() == f"{sha}  {package.name}",
            "SHA256SUMS mismatch")
    target = Path("packages/my-tube-d")
    target.parent.mkdir(exist_ok=True)
    # Store's branch reader packs files relative to the component's folder.
    # Preserve the exact qualified bytes, using a self-contained tool tree.
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".my-tube-stage-") as temp:
        stage = Path(temp)
        with tarfile.open(package, "r:gz") as archive:
            metadata = json.load(archive.extractfile("component.json"))
            for member in archive.getmembers():
                if member.name == "component.json":
                    continue
                require(member.isfile() and verifier.safe(member.name), "Unsafe package file")
                out = stage / member.name
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(archive.extractfile(member).read())
                out.chmod(member.mode)
        for file in metadata["files"]:
            file["from"] = "files/" + file["path"]
        for unit in metadata.get("units", []):
            unit["from"] = "units/" + unit["name"]
        for key in ("requires", "uninstallable", "license"):
            if key in source:
                metadata[key] = source[key]
        write_json(stage / "component.json", metadata)
        shutil.copyfile(args.artifact_dir / "build-provenance.json", stage / "build-provenance.json")
        if target.exists():
            shutil.rmtree(target)
        shutil.copytree(stage, target)
    catalog_file = Path("mgu-repo.json")
    catalog = json.loads(catalog_file.read_text())
    require(catalog["schema"] == 1 and isinstance(catalog["components"], list),
            "Unsupported repository catalogue")
    others = [c for c in catalog["components"] if c.get("id") not in ("my_tube", "my-tube-d")]
    require(any(c.get("id") == "my_dash" for c in others), "My Dash would be lost")
    catalog["components"] = others + [
        {"id": "my_tube", "kind": "app", "path": str(appdir), "manifest": "app.json", "icon": "icon.png",
         "mguHmi": ["ID7"], "requires": {"my-tube-d": version, "mgu-render": source["requires"]["mgu-render"]},
         "build": {"python": "apps/my_tube/kit/tools/build.py", "args": ["{id}"], "sdk": "oap-sdk",
                   "output": "dist/{id}@{version}.tgz", "shared": ["apps/my_tube/kit/tools/build.py"]}},
        {"id": "my-tube-d", "kind": "tool", "path": str(target)}
    ]
    write_json(catalog_file, catalog)
    readme = appdir / "README.md"
    note = ("**Not installable yet.** The repository's Store catalogue does not list it: "
            "the service package needs the video decoder built for the head unit (Docker), which has not been done.")
    replacement = (
        "**Experimental Store build available.** On an iDrive 7 MGU, add "
        "`nunodias-g31/My-Dash` with channel `branch:main` to the MGU Store, "
        "alongside the original dependency sources in Requirements below. Install **My Tube** "
        "with its `my-tube-d` dependency. The service is built and checked for ID7 in GitHub Actions; "
        "the app builds with the head unit's own SDK. Physical BMW validation is still pending. "
        "The centre screen, cluster and HUD video are intended for stationary evaluation."
    )
    s = readme.read_text()
    if note in s:
        readme.write_text(s.replace(note, replacement, 1))
    else:
        require("**Experimental Store build available.**" in s, "README installation status changed")
    root_readme = Path("README.md")
    overview = root_readme.read_text()
    old_listing = "The My Dash source lists **only** `my_dash`; it does not offer replacement copies of other apps or renderers."
    new_listing = "The My Dash source lists `my_dash`, `my_tube` and its `my-tube-d` service; it does not offer replacement copies of other apps or renderers."
    if old_listing in overview:
        overview = overview.replace(old_listing, new_listing, 1)
    else:
        require(new_listing in overview, "Root README catalogue description changed")
    section = "## My Tube (ID7)"
    if section not in overview:
        marker = "## Development gallery"
        require(marker in overview, "Root README gallery section changed")
        overview = overview.replace(marker, section + "\n\n"
            "![My Tube application icon](apps/my_tube/icon.png)\n\n"
            "**My Tube " + app["version"] + "** is an experimental video application for stationary evaluation. "
            "The same `branch:main` source offers My Tube and its qualified ID7 service. "
            "Keep the original MGU Store dependency sources, including RideTube for `jap-node22`. "
            "Installation on a physical BMW has not yet been confirmed. "
            "See the [My Tube README](apps/my_tube/README.md) for requirements, testing and upstream attribution.\n\n"
            + marker, 1)
    root_readme.write_text(overview)
    print(f"Staged {package.name} from {args.source_commit}, SHA-256 {sha}")


if __name__ == "__main__":
    main()
