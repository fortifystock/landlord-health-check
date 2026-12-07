"""Bundle index.html + CSS + JS into one self-contained HTML file (prototype mode).

Usage: python3 tools/build-artifact.py  ->  dist/health-check-prototype.html
The bundled copy has no backend endpoint, so it runs in prototype mode and
states clearly that no details are sent or stored.
"""
import pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text()
css = (root / "css/styles.css").read_text()

html = html.replace('<link rel="stylesheet" href="css/styles.css">', "<style>\n" + css + "\n</style>")
runtime = '<script>window.FORTIFY_RUNTIME = { endpoint: "", enablePrint: false };</script>\n'
html = html.replace('<script src="js/config.js"></script>', runtime + '<script src="js/config.js"></script>')
for name in ["config", "scoring", "app"]:
    js = (root / f"js/{name}.js").read_text().replace("</script", "<\\/script")
    html = html.replace(f'<script src="js/{name}.js"></script>', "<script>\n" + js + "\n</script>")

assert not re.search(r'src="js/|href="css/', html), "unbundled asset left"
out = root / "dist" / "health-check-prototype.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print("Wrote", out, len(html), "bytes")
