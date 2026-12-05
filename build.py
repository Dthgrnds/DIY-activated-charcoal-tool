"""Bundle the Carbon Filter Designer into one self-contained HTML file.

Inlines three.js (r128, MIT), OrbitControls, manifold-3d 3.5.5 (Apache-2.0;
JS and WASM), wavetube.js, filtercalc.js, filterparts.js and printest.js into
src/index.html, so the result works offline as a local file and as a hosted
page (no CDN fetches at run time).

Usage:  python3 build.py        (standard library only)
Writes index.html next to this file (served by GitHub Pages).
"""

from __future__ import annotations

import base64
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
VENDOR = HERE / "vendor"
OUT = HERE / "index.html"


def classic_manifold(src: str) -> str:
    """The ES-module build of manifold-3d as a classic script (window.ManifoldModule)."""
    src = src.replace("import.meta.url", '"https://localhost/manifold.js"')
    assert src.rstrip().endswith("export default Module;"), "unexpected manifold.js ending"
    return src.rstrip()[: -len("export default Module;")] + "window.ManifoldModule=Module;\n"


def classic(src: str, name: str) -> str:
    """An ES module wrapped as window.<name>. Imports of the other bundled
    modules become reads of their globals."""
    def imp(m: re.Match) -> str:
        names, path = m.group(1), m.group(2)
        glob = {"./filtercalc.js": "FilterCalc", "./wavetube.js": "WaveTube"}[path]
        return f"const {{{names}}} = window.{glob};"
    src = re.sub(r'^import \{([^}]*)\} from "([^"]+)";', imp, src, flags=re.M)
    assert "import " not in "\n".join(l for l in src.splitlines() if l.startswith("import")), name
    names = re.findall(r"^export (?:const|function) (\w+)", src, flags=re.M)
    body = re.sub(r"^export ", "", src, flags=re.M)
    return f"window.{name}=(()=>{{\n{body}\nreturn {{{', '.join(names)}}};\n}})();\n"


def safe(js: str) -> str:
    return js.replace("</script", "<\\/script")


def main() -> None:
    page = (HERE / "src" / "index.html").read_text()
    parts = {
        "/*__THREE__*/": (VENDOR / "three.min.js").read_text(),
        "/*__ORBIT__*/": (VENDOR / "OrbitControls.js").read_text(),
        "/*__MANIFOLD__*/": classic_manifold((VENDOR / "manifold.js").read_text()),
        "/*__WAVETUBE__*/": classic((HERE / "wavetube.js").read_text(), "WaveTube"),
        "/*__FILTERCALC__*/": classic((HERE / "filtercalc.js").read_text(), "FilterCalc"),
        "/*__FILTERPARTS__*/": classic((HERE / "filterparts.js").read_text(), "FilterParts"),
        "/*__PRINTEST__*/": classic((HERE / "printest.js").read_text(), "PrintEst"),
        "__WASM_B64__": base64.b64encode((VENDOR / "manifold.wasm").read_bytes()).decode(),
    }
    for key, value in parts.items():
        assert page.count(key) == 1, key
        page = page.replace(key, safe(value))
    doc = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
           '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
           '<style>body{margin:0}[hidden]{display:none!important}</style>\n</head>\n<body>\n'
           + page + "\n</body>\n</html>\n")
    OUT.write_text(doc)
    print(f"wrote {OUT.name} ({OUT.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
