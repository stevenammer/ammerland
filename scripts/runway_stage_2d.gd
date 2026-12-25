# A runway drawn entirely in 2D. The dress-up screen already draws this way, so it shows at once,
# where the 3D runway makes a cheap tablet wait a long time the first time.
extends Node2D

const Themes := preload("res://scripts/runway_stage_3d.gd").THEME_COLORS
const DollScene := preload("res://scenes/character.tscn")
const W := 1100.0
const H := 720.0

var doll: DressCharacter
var _colors: Dictionary = Themes.values()[0]
var _time := 0.0
var _half_extra := 0.0

# The viewport is whatever size the screen is, so fit the 1100x720 stage to it and centre it.
func _fit() -> void:
	var view := get_viewport_rect().size
	var factor := minf(view.y / H, view.x / 860.0)
	scale = Vector2.ONE * factor
	position = Vector2((view.x - W * factor) / 2.0, view.y - H * factor)
	_half_extra = (view.x / factor - W) / 2.0

func _ready() -> void:
	doll = DollScene.instantiate()
	add_child(doll)
	doll.set_anchors_preset(Control.PRESET_TOP_LEFT)
	doll.size = Vector2(512, 512)
	doll.pivot_offset = Vector2(256, 512)
	doll.mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_walk_progress(0.0, 0.0)

func get_doll() -> DressCharacter:
	return doll

func refresh_doll_colors() -> void:
	pass

func set_theme(theme_name: String) -> void:
	if Themes.has(theme_name):
		_colors = Themes[theme_name]
		queue_redraw()

func set_walk_progress(progress: float, elapsed: float) -> void:
	var t := clampf(progress, 0.0, 1.0)
	var phase := elapsed * 9.0
	_time = elapsed
	_fit()
	var pose := clampf((t - 0.78) / 0.22, 0.0, 1.0)
	var grow := lerpf(0.8, 1.0, ease(t, 0.7)) + pose * 0.08
	var feet := Vector2(lerpf(120.0, 550.0, ease(t, 0.85)), lerpf(610.0, 700.0, t) - absf(sin(phase)) * 14.0 * (1.0 - pose))
	doll.scale = Vector2.ONE * grow
	doll.position = feet - doll.pivot_offset
	doll.rotation_degrees = lerpf(sin(phase) * 4.0, -6.0, pose)
	queue_redraw()

func _star(at: Vector2, r: float, color: Color) -> void:
	var points := PackedVector2Array()
	for i in 8:
		var reach := r if i % 2 == 0 else r * 0.35
		points.append(at + Vector2.from_angle(TAU * i / 8.0) * reach)
	draw_colored_polygon(points, color)

func _draw() -> void:
	var back: Color = _colors["backdrop"]
	var floor_color: Color = _colors["floor"]
	var trim: Color = _colors["trim"]
	var left := -_half_extra
	var right := W + _half_extra
	var top := -position.y / maxf(scale.y, 0.001)
	draw_polygon(PackedVector2Array([Vector2(left, top), Vector2(right, top), Vector2(right, 470), Vector2(left, 470)]),
		PackedColorArray([back.darkened(0.45), back.darkened(0.45), back.lightened(0.25), back.lightened(0.25)]))
	draw_rect(Rect2(left, 470, right - left, H - 470), floor_color)
	for x in [170.0, 550.0, 930.0]:
		var sweep := sin(_time * 1.6 + x) * 90.0
		draw_colored_polygon(PackedVector2Array([Vector2(x - 26, 0), Vector2(x + 26, 0), Vector2(x + sweep + 150, 660), Vector2(x + sweep - 150, 660)]), Color(1, 1, 0.92, 0.13))
	draw_colored_polygon(PackedVector2Array([Vector2(370, 470), Vector2(730, 470), Vector2(1010, H), Vector2(90, H)]), trim)
	draw_colored_polygon(PackedVector2Array([Vector2(410, 470), Vector2(690, 470), Vector2(910, H), Vector2(190, H)]), Color(0.93, 0.32, 0.62))
	for i in 9:
		var along := i / 8.0
		var glow := 0.55 + 0.45 * sin(_time * 7.0 - i)
		var y := lerpf(478.0, 705.0, along)
		draw_circle(Vector2(lerpf(358.0, 82.0, along), y), 6.0 + along * 8.0, Color(1, 0.95, 0.6, glow))
		draw_circle(Vector2(lerpf(742.0, 1018.0, along), y), 6.0 + along * 8.0, Color(1, 0.95, 0.6, glow))
	for i in 28:
		var at := Vector2(fmod(i * 397.0, W - 60.0) + 30.0, fmod(i * 173.0, 380.0) + 20.0)
		_star(at, 5.0 + 9.0 * maxf(0.0, sin(_time * 3.0 + i * 1.7)), Color(1, 1, 0.85, 0.9))
	for side in [0.0, 1.0]:
		var edge: float = left if side == 0.0 else right
		var inward: float = 1.0 - side * 2.0
		draw_colored_polygon(PackedVector2Array([Vector2(edge, top), Vector2(edge + inward * 150, top), Vector2(edge + inward * 70, 300), Vector2(edge + inward * 120, 480), Vector2(edge, 500)]), Color(0.55, 0.12, 0.45))
