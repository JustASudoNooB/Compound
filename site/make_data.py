"""Writes site/data.json from the app itself.

    python site/make_data.py          (needs Pillow and Node)

The version, the looks and the points come out of ../index.html. The two sums the page repeats (the compound balance and the
levels) are cut out of the app and run in Node on test cases, so the page can check its own copy against them.
"""
import base64
import colorsys
import io
import json
import random
import re
import subprocess
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = (HERE.parent / "index.html").read_text(encoding="utf-8")


def func(name):
    i = APP.index(f"function {name}(")
    depth, j = 0, APP.index("{", i)
    for k in range(j, len(APP)):
        depth += {"{": 1, "}": -1}.get(APP[k], 0)
        if depth == 0:
            return APP[i:k + 1]


def looks():
    out = {}
    for m in re.finditer(r"\{ id:'(\w+)',(?: flag:'\w+',)? name:'([^']+)', line:'((?:[^'\\]|\\.)*)', chrome:'(#\w+)', sheet:'(#\w+)', a:'(#\w+)', b:'(#\w+)'", APP):
        out.setdefault(m[1], [m[2], m[3].replace("\\'", "'"), *m.groups()[3:]])
    order = ["ucl", "shonen", "cyber", *FAMILIES, *[k for k in out if k not in ("ucl", "shonen", "cyber")]]
    out.update(families())
    return [out[k] for k in order]


FAMILIES = ("neon", "aurora", "holo", "orbit")


def families():
    """The four futuristic looks are written as hues in the app. Run its own recipe and turn the result into plain colours."""
    i = APP.index("var FAMS = {")
    block = APP[i:APP.index("};", i) + 2]
    js = block + func("hsl") + """
    function famPreview(){} function futureTheme""" + func("futureTheme")[len("function futureTheme"):] + """
    console.log(JSON.stringify(Object.keys(FAMS).map(f => { const t = futureTheme(f, FAMS[f].h1, FAMS[f].h2); return [f, t.name, t.line, t.chrome, t.sheet, t.a, t.b] })))"""
    rows = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    return {f: [n, line, *[to_hex(c) for c in cols]] for f, n, line, *cols in rows}


def to_hex(c):
    if c.startswith("#"):
        return c
    v = [float(x) for x in re.findall(r"[\d.]+", c)]
    if c.startswith("rgb"):
        return "#%02x%02x%02x" % tuple(int(x) for x in v[:3])
    r, g, b = colorsys.hls_to_rgb(v[0] / 360, v[2] / 100, v[1] / 100)
    return "#%02x%02x%02x" % tuple(round(x * 255) for x in (r, g, b))


def shots():
    out = {}
    for k in ("today", "calendar", "learn", "goals", "board", "growth"):
        im = Image.open(HERE.parent / "docs" / "screenshots" / f"{k}.jpg").convert("RGB")
        im = im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, "WEBP", quality=72, method=6)
        out[k] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
    return out


def main():
    rnd = random.Random(8)
    days = [[rnd.random() < p for _ in range(n)] for n, p in ((365, 1), (365, .9), (200, .5), (30, .0), (365, .72))]
    levels = [0, 10, 149, 150, 151, 349, 350, 1000, 5230, 20000]
    js = func("compoundSeries") + func("levelInfo") + f"""
    const days={json.dumps(days)}, lv={levels};
    console.log(JSON.stringify({{ c: days.map(d => {{ const s = compoundSeries(d.map((k, i) => ({{ date: i, planned: 1, completed: +k, plannedWeight: 5, completedWeight: k ? 5 : 0 }}))).vals; return s[s.length - 1] }}), l: lv.map(x => levelInfo(x)) }}))"""
    got = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    xp = dict(re.findall(r"(\d):(\d+)", re.search(r"XP_BY_WEIGHT = \{([^}]*)\}", APP)[1]))
    lk = looks()
    ver = json.loads((HERE.parent / "version.json").read_text())["version"]
    data = {"version": ver, "xp": xp, "looks": lk, "shots": shots(), "check": {"days": [[len(d), sum(d)] for d in days], "bal": got["c"], "lv": levels, "li": [[x["level"], x["into"], x["need"]] for x in got["l"]]}}
    (HERE / "data.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(ver, xp, len(lk), [x[0] for x in lk], data["check"]["bal"], data["check"]["li"])


if __name__ == "__main__":
    main()
