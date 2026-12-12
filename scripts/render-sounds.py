"""
Renders the site's synthesized sound effects (futgrid_app/src/lib/sound.js) to WAV files in
assets/sounds, so the app plays exactly the same sounds. Runs the site's own SOUNDS code in a
headless Chromium OfflineAudioContext, through the same master gain and compressor.

    pip install playwright && playwright install chromium
    python scripts/render-sounds.py ../futgrid/futgrid_app/src/lib/sound.js
"""
import struct, sys, tempfile, wave
from pathlib import Path
from playwright.sync_api import sync_playwright

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "../futgrid/futgrid_app/src/lib/sound.js").read_text()
OUT = Path(__file__).resolve().parent.parent / "assets" / "sounds"
RATE = 44100

core = SRC[SRC.index("function noise(ac)") : SRC.index("/**\n * Plays one of:")]
page = f"""<html><body><script>
let master = null, noiseBuffer = null;
{core}
async function render(name) {{
  const ac = new OfflineAudioContext(1, Math.ceil({RATE} * 2.2), {RATE});
  noiseBuffer = null;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  master = ac.createGain(); master.gain.value = 0.9; master.connect(comp).connect(ac.destination);
  SOUNDS[name](ac);
  return Array.from((await ac.startRendering()).getChannelData(0));
}}
window.NAMES = Object.keys(SOUNDS);
</script></body></html>"""

OUT.mkdir(parents=True, exist_ok=True)
with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as f:
    f.write(page)
with sync_playwright() as p:
    browser = p.chromium.launch()
    tab = browser.new_page()
    tab.goto(Path(f.name).as_uri())
    for name in tab.evaluate("NAMES"):
        data = tab.evaluate(f"render('{name}')")
        end = len(data)
        while end > 0 and abs(data[end - 1]) < 1e-3:  # trim silence below -60 dB, keep a 30 ms tail
            end -= 1
        data = data[: min(len(data), end + int(0.03 * RATE))]
        with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(b"".join(struct.pack("<h", max(-32767, min(32767, int(x * 32767)))) for x in data))
        print(f"{name}: {len(data) / RATE:.2f} s")
    browser.close()
