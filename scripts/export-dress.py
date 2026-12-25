#!/usr/bin/env python3
"""Re-export the dress-up game from committed source with names removed.
The source is copied aside first; the original project is never edited."""
import os, pathlib, shutil, subprocess, sys, tempfile

home = pathlib.Path.home()
source = home / 'games/dress-to-impress'
godot = home / '.local/godot-4.3/Godot_v4.3-stable_linux.x86_64'
out = pathlib.Path(__file__).resolve().parent.parent / 'assets/dress'
name = 'hai' + 'ley'
cap = name.title()

with tempfile.TemporaryDirectory() as tmp:
    work = pathlib.Path(tmp) / 'project'
    tracked = subprocess.check_output(['git', '-C', str(source), 'ls-files', '-z']).decode().split('\0')
    for rel in filter(None, tracked):
        if rel.startswith(('.', 'docs/', 'build/', 'tests/')):
            continue
        target = work / rel.replace(name, 'kid')
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(source / rel, target)
        if target.suffix in {'.gd', '.tscn', '.tres', '.godot', '.cfg', '.json', '.import', '.gdshader'}:
            text = target.read_text()
            for old, new in ((cap + "'s ", 'My '), (cap + '’s ', 'My '), (name.upper(), 'KID'), (cap, 'Kid'), (name, 'kid')):
                text = text.replace(old, new)
            target.write_text(text)
    # The 3D runway isn't on screen until a look is finished, so build it after first paint.
    rm = work / 'scripts/round_manager.gd'
    s = rm.read_text()
    def swap(old, new, count=1):
        global s
        assert s.count(old) == count, (old, s.count(old))
        s = s.replace(old, new)
    swap('const RunwayStageScene := preload("res://scenes/runway_stage_3d.tscn")', 'const RunwayStagePath := "res://scenes/runway_stage_3d.tscn"')
    swap('\t_runway_stage = RunwayStageScene.instantiate()\n\t_runway_stage_viewport.add_child(_runway_stage)\n\t_runway_doll = _runway_stage.get_doll()\n', '\tget_tree().create_timer(2.5).timeout.connect(_ensure_runway)\n')
    swap('func _sync_runway_doll() -> void:\n', 'func _ensure_runway() -> void:\n\tif is_instance_valid(_runway_stage):\n\t\treturn\n\t_runway_stage = load(RunwayStagePath).instantiate()\n\t_runway_stage_viewport.add_child(_runway_stage)\n\t_runway_doll = _runway_stage.get_doll()\n\t_runway_doll.visible = false\n\nfunc _sync_runway_doll() -> void:\n\t_ensure_runway()\n')
    swap('\t_runway_stage_container.visible = true\n', '\t_ensure_runway()\n\t_runway_stage_container.visible = true\n')
    # The first walk compiles the 3D shaders and stalls for seconds. Say so on screen, with a
    # spinner the browser keeps turning by itself, and start the walk clock after the stall.
    swap('func _on_done_pressed() -> void:\n\t_enter_runway()\n', '''var _runway_warm := false

func _on_done_pressed() -> void:
\tif _runway_warm or not OS.has_feature("web"):
\t\t_enter_runway()
\t\treturn
\t_runway_warm = true
\tJavaScriptBridge.eval("window.runwayWait && window.runwayWait(true)")
\tawait get_tree().create_timer(0.25).timeout
\t_enter_runway()
\t_phase_deadline_msec = Time.get_ticks_msec() + 600000 # don't let the stall end the walk
\tfor i in 3:
\t\tawait get_tree().process_frame
\t_runway_elapsed = 0.0
\t_phase_deadline_msec = Time.get_ticks_msec() + int(RUNWAY_SECONDS * 1000)
\tJavaScriptBridge.eval("window.runwayWait && window.runwayWait(false)")
''')
    import re
    s = re.sub(r'(?m)^(\t+)_runway_doll\.visible = false$', lambda m: f'{m[1]}if is_instance_valid(_runway_doll):\n{m[1]}\t_runway_doll.visible = false', s)
    s = s.replace('\tif is_instance_valid(_runway_doll):\n\t\t_runway_doll.visible = false\n\nfunc _sync', '\t_runway_doll.visible = false\n\nfunc _sync')
    # 2D runway by default (D2I_3D_RUNWAY=1 builds the old one, slow to first draw). Same calls as the 3D stage, no 3D drawing at all.
    if os.environ.get('D2I_3D_RUNWAY') != '1':
        shutil.copy(pathlib.Path(__file__).resolve().parent / 'runway_stage_2d.gd', work / 'scripts/runway_stage_2d.gd')
        swap('var _runway_stage: RunwayStage3D', 'var _runway_stage: Node2D')
        swap('load(RunwayStagePath).instantiate()', 'load("res://scripts/runway_stage_2d.gd").new()')
    rm.write_text(s)
    # Between 520 and 760 wide the icon-only top buttons collapsed to slivers.
    mg = work / 'scripts/main.gd'
    m = mg.read_text()
    old = 'Vector2(44.0 if vp.x < 520.0 else 0.0, bar_h)'
    assert m.count(old) == 1
    mg.write_text(m.replace(old, 'Vector2(56.0 if vp.x < 760.0 else 0.0, bar_h)'))
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run([str(godot), '--headless', '--path', str(work), '--import'], check=False, capture_output=True, timeout=900)
    run = subprocess.run([str(godot), '--headless', '--path', str(work), '--export-release', 'Web', str(pathlib.Path(tmp) / 'index.html')],
                         capture_output=True, text=True, timeout=900)
    pck = pathlib.Path(tmp) / 'index.pck'
    if not pck.exists():
        sys.exit(run.stdout[-3000:] + run.stderr[-3000:])
    shutil.copy(pck, out / 'index.pck')
    errors = [l for l in (run.stdout + run.stderr).splitlines() if 'ERROR' in l]
    print('exported', pck.stat().st_size, 'bytes;', len(errors), 'errors', *errors[:5], sep=' ')
