"""Build the Chrome Web Store ZIP from the release allowlist."""

import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
RELEASE_FILES = (
    "manifest.json",
    "content.js",
    "styles.css",
    "popup.html",
    "popup.js",
    "icons/icon16.png",
    "icons/icon48.png",
    "icons/icon128.png",
    "_locales/en/messages.json",
    "_locales/tr/messages.json",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Path to the output ZIP")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    output = args.output or ROOT / f"compact-sidebar-{manifest['version']}.zip"
    missing = [name for name in RELEASE_FILES if not (ROOT / name).is_file()]
    if missing:
        parser.error("Missing release files: " + ", ".join(missing))
    with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
        for name in RELEASE_FILES:
            archive.write(ROOT / name, name)
    print(output.resolve())


if __name__ == "__main__":
    main()
