"""Makes the app's recorded voices on this computer, with nothing sent anywhere.

  node scripts/voice-lines.mjs > lines.json
  python make-voices.py speak lines.json     makes each missing line (resumable; waits while the computer is busy)
  python make-voices.py check lines.json     writes each one back down with a local listener and lists the odd ones
  python make-voices.py pack  lines.json     squeezes everything made so far into overlay/voices

Voice: Kokoro v1.0 (Apache 2.0), already on this computer; KOKORO_DIR says where. Run with nice -n 15.
"""
import hashlib, json, os, re, subprocess, sys, time
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
MODELS = Path(os.environ.get("KOKORO_DIR", "models/kokoro"))
CACHE = Path(os.environ.get("VOICE_CACHE", Path.home() / ".cache/kid-voices"))
SR, THREADS, START_UNDER, PAUSE_OVER, STYLE = 24000, 2, 8.0, 10.0, 30

# who: (voice, speed, lift). Lift plays it back faster and higher, for small creatures; the speed makes up for it.
CAST = {
    "reader": ("af_heart", 0.88, 1.0),
    # Dress Up
    "juno": ("af_nova", 0.95, 1.0), "plume": ("bf_emma", 0.95, 1.05), "button": ("bm_george", 0.88, 0.95),
    "marigold": ("af_sarah", 0.95, 1.08), "zip": ("am_puck", 1.05, 1.1), "velvet": ("bf_isabella", 0.9, 1.0),
    "cosmo": ("am_echo", 0.95, 1.0), "pepper": ("af_sky", 1.05, 1.12), "wren": ("af_nicole", 1.05, 1.0),
    # Trading friends
    "pim": ("af_jessica", 1.0, 1.2), "bo": ("am_michael", 1.0, 1.08), "moss": ("bf_alice", 0.88, 1.0),
    "inky": ("am_liam", 1.0, 1.15), "fern": ("af_nicole", 1.0, 1.1), "crumb": ("bm_fable", 0.98, 1.0),
    # Seekers
    "owl": ("bm_lewis", 0.9, 1.0), "cat": ("af_kore", 0.95, 1.1), "rabbit": ("af_river", 1.0, 1.18),
    "dog": ("am_fenrir", 0.95, 1.0), "bat": ("bf_lily", 1.0, 1.15), "robot": ("am_adam", 0.92, 1.0),
    "bear": ("am_onyx", 0.88, 0.95), "octopus": ("af_alloy", 1.0, 1.12),
}
# Words the voice gets wrong, spelled the way they sound. Whole words only; filled in from the check.
SOUNDS = json.loads((ROOT / "scripts/voice-sounds.json").read_text())


def spoken(line):
    text = line["text"]
    for word, sound in SOUNDS.get("anywhere", {}).items():
        text = re.sub(rf"\b{re.escape(word)}\b", sound, text)
    return SOUNDS.get("lines", {}).get(line["text"], text)


def where(line):
    cast = CAST[line["who"]]
    kind = "letter" if line.get("letter") else "word" if line.get("word") else "line"
    return CACHE / (hashlib.sha1(json.dumps([3 if kind == "line" else 4, cast, kind, spoken(line)]).encode()).hexdigest()[:20])


def wait_for_quiet():
    told = False
    if os.environ.get("NOW"): return
    limit = START_UNDER if not wait_for_quiet.going else PAUSE_OVER
    while float(Path("/proc/loadavg").read_text().split()[0]) >= limit:
        if not told:
            print("waiting: the computer is busy", flush=True); told = True
        limit = START_UNDER
        time.sleep(15)
    wait_for_quiet.going = True
wait_for_quiet.going = False


class Speaker:
    def __init__(self):
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        o = ort.SessionOptions(); o.intra_op_num_threads = THREADS; o.inter_op_num_threads = 1
        self.k = Kokoro.from_session(ort.InferenceSession(str(MODELS / "kokoro-v1.0.onnx"), sess_options=o, providers=["CPUExecutionProvider"]), str(MODELS / "voices-v1.0.bin"))

    def sounds(self, text, lang):
        return " ".join(self.k.tokenizer.phonemize(text, lang).split())

    def say(self, phonemes, voice, speed):
        """The sound, and where in it each phoneme starts (one more entry for the end)."""
        return self.k._create_batch(phonemes, self.k.get_voice_style(voice), speed, False)

    def make(self, line):
        voice, speed, lift = CAST[line["who"]]
        speed /= lift
        lang = "en-gb" if voice[0] == "b" else "en-us"
        text = spoken(line)
        if line.get("word") or line.get("letter"):
            # In its own short-line style a single word comes out clipped; the style of a longer line says it in full.
            # Nothing is cut from a sentence, so no neighbour's sound can stick to it.
            tokens = self.k.tokenizer.tokenize(self.sounds(text, lang).rstrip(".") + ".")
            audio, _ = self.k._infer(tokens, self.k.get_voice_style(voice)[STYLE - 1], speed * 0.95)
            return tidy(audio), [0.0]
        phonemes = self.sounds(text, lang)
        if not re.search(r"[.!?…,]$", phonemes):
            phonemes += "."
        audio, edges = self.say(phonemes, voice, speed)
        known = self.k.tokenizer.known(phonemes)
        starts = [int(edges[i]) for i, c in enumerate(known) if c not in ' "“”(' and (i == 0 or known[:i].rstrip('"“”(').endswith(" ") or known[:i].strip('"“”( ') == "")]
        end = int(edges[len(known)])
        words = [w for w in line["text"].split(" ")]
        if len(starts) != len(words):
            # Little words get run together ("of the"), so share the sentence out by how long each word sounds.
            size = [max(1, len(self.sounds(re.sub(r"[^\w']", "", w) or "a", lang))) + (3 if re.search(r"[.,!?;:…]\W*$", w) else 0) + 1 for w in words]
            total, at, first = sum(size), 0, starts[0]
            guess = []
            for s in size:
                guess.append(first + (end - first) * at / total); at += s
            # Snap each guess to a real word start when one is close.
            starts = [min(starts, key=lambda s: abs(s - g)) if min(abs(s - g) for s in starts) < 0.12 * SR else int(g) for g in guess]
            starts = list(np.maximum.accumulate(starts))
        cut, head = tidy(audio, keep=True)
        return cut, [max(0.0, (s - head) / SR * 1000 / lift) for s in starts]


def tidy(audio, keep=False):
    """Trims the quiet ends, evens out the loudness and softens the edges."""
    audio = np.asarray(audio, dtype=np.float32)
    loud = np.flatnonzero(np.abs(audio) > max(0.006, 0.02 * np.abs(audio).max()))
    if not len(loud):
        raise ValueError("silent")
    a, b = max(0, loud[0] - 720), min(len(audio), loud[-1] + 2400)
    cut = audio[a:b].copy()
    power = np.sqrt(np.mean(cut[np.abs(cut) > 0.02 * np.abs(cut).max()] ** 2))
    cut *= min(0.13 / power, 0.92 / np.abs(cut).max())
    cut[:240] *= np.linspace(0, 1, 240); cut[-720:] *= np.linspace(1, 0, 720)
    return (cut, a) if keep else cut


def speak(lines):
    CACHE.mkdir(parents=True, exist_ok=True)
    todo = [l for l in lines if not where(l).with_suffix(".json").exists()]
    print(f"{len(todo)} of {len(lines)} to make", flush=True)
    speaker, began, made = None, time.time(), 0.0
    for i, line in enumerate(todo, 1):
        wait_for_quiet()
        speaker = speaker or Speaker()
        p = where(line)
        try:
            audio, starts = speaker.make(line)
        except Exception as e:
            print("FAILED", line, repr(e), flush=True); continue
        sf.write(p.with_suffix(".flac"), audio, SR)
        lift = CAST[line["who"]][2]
        p.with_suffix(".json").write_text(json.dumps({"ms": round(len(audio) / SR * 1000 / lift), "words": [round(s) for s in starts], "lift": lift, "text": line["text"], "who": line["who"]}))
        made += len(audio) / SR
        if i % 50 == 0:
            print(f"{i}/{len(todo)} {line['group']} {made:.0f}s of speech in {time.time() - began:.0f}s", flush=True)
    print("done", flush=True)


def pack(lines, limit=600_000):
    """Every clip is a whole small Opus file; packs are clips laid end to end, so one clip can be read on its own."""
    out = ROOT / "overlay/voices"; out.mkdir(exist_ok=True)
    groups = {}
    for l in lines:
        if where(l).with_suffix(".json").exists():
            groups.setdefault(l["group"], []).append(l)
    for old in out.glob("*"):
        if old.suffix in (".bin", ".json"): old.unlink()
    for g, all_ in groups.items():
        # A character's lines sit together, so a screen reads one pack for one speaker.
        if g != "stories" and g != "spell": all_ = sorted(all_, key=lambda l: l["who"])
        packs, data, table = [], bytearray(), {}
        def flush():
            nonlocal data
            if data:
                (out / f"{g}-{len(packs)}.bin").write_bytes(data); packs.append(f"{g}-{len(packs)}.bin"); data = bytearray()
        who = None
        for l in all_:
            p = where(l); info = json.loads(p.with_suffix(".json").read_text()); opus = p.with_suffix(".opus")
            if not opus.exists():
                rate = "" if info["lift"] == 1 else f"asetrate={round(SR * info['lift'])},"
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(p.with_suffix(".flac")), "-af", f"{rate}aresample=24000", "-c:a", "libopus", "-b:a", "28k", "-vbr", "on", "-application", "audio", "-frame_duration", "40", "-page_duration", "2000000", "-map_metadata", "-1", "-fflags", "+bitexact", "-threads", "1", str(opus)], check=True)
            blob = opus.read_bytes()
            if len(data) + len(blob) > limit: flush()
            entry = [len(packs), len(data), len(blob), info["ms"]]
            if not l.get("word") and not l.get("letter") and len(info["words"]) > 1: entry.append([min(info["ms"] - 200, max(0, w - max(0, info["words"][0] - 30))) for w in info["words"]])
            table.setdefault(l["text"], {})[l["who"]] = entry
            data += blob
        flush()
        (out / f"{g}.json").write_text(json.dumps({"packs": packs, "lines": table}, ensure_ascii=False, separators=(",", ":")))
        print(g, len(all_), "lines", sum((out / p).stat().st_size for p in packs), "bytes,", (out / f"{g}.json").stat().st_size, "list")


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split()
def plain(text):
    text = re.sub(r"\bmrs\.?\b", "misses", re.sub(r"\bmr\.?\b", "mister", text.lower()))
    text = re.sub(r"\d+", lambda m: ONES[int(m[0])] if int(m[0]) <= 20 else m[0], text)
    return re.sub(r"[^a-z0-9]", "", text.replace("ok", "okay") if text.strip(" .") == "ok" else text)


def check(lines):
    from faster_whisper import WhisperModel
    import difflib
    store = CACHE / "heard.json"; heard = json.loads(store.read_text()) if store.exists() else {}
    models = {}
    def listen(name, p, short):
        if name not in models: models[name] = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=THREADS, local_files_only=True)
        audio, _ = sf.read(p.with_suffix(".flac"), dtype="float32")
        audio = np.interp(np.arange(0, len(audio), 1.5), np.arange(len(audio)), audio).astype(np.float32)
        pad = np.zeros(8000, np.float32)
        segs, _ = models[name].transcribe(np.concatenate([pad, audio, pad]), language="en", beam_size=5, condition_on_previous_text=False, without_timestamps=True)
        return " ".join(s.text.strip() for s in segs)
    near = lambda a, b: difflib.SequenceMatcher(None, plain(a), plain(b)).ratio()
    odd = []
    for n, l in enumerate(lines):
        p = where(l)
        if not p.with_suffix(".json").exists(): continue
        if p.name not in heard:
            wait_for_quiet()
            first = listen("base.en", p, l.get("word")); heard[p.name] = [first]
            if plain(first) != plain(l["text"]): heard[p.name].append(listen("small.en", p, l.get("word")))
            if n % 20 == 0: store.write_text(json.dumps(heard))
        score = max(near(l["text"], h) for h in heard[p.name])
        if score < (0.999 if l.get("word") or l.get("letter") else 0.93): odd.append((round(score, 2), l["who"], l["text"], heard[p.name][-1]))
    store.write_text(json.dumps(heard))
    done = sum(where(l).with_suffix(".json").exists() for l in lines)
    print(f"{done} checked, {len(odd)} heard differently")
    for o in sorted(odd): print(*o, sep=" | ")


if __name__ == "__main__":
    what, listed = sys.argv[1], json.loads(Path(sys.argv[2]).read_text())
    if len(sys.argv) > 3: listed = [l for l in listed if l["group"] in sys.argv[3].split(",")]
    {"speak": speak, "check": check, "pack": pack}[what](listed)
