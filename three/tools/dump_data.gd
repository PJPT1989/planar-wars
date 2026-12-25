## Writes the constants of scripts/data.gd as three/src/data.json:
## godot --headless --path . --script res://three/tools/dump_data.gd
extends SceneTree
func conv(v):
	if v is Color: return "#"+v.to_html(false)
	if v is Dictionary:
		var o={}
		for k in v: o[str(k)]=conv(v[k])
		return o
	if v is Array: return v.map(conv)
	return v
func _init():
	var D=load("res://scripts/data.gd")
	var m=D.get_script_constant_map()
	var o={}
	for k in m: o[k]=conv(m[k])
	var f=FileAccess.open("res://three/src/data.json",FileAccess.WRITE)
	f.store_string(JSON.stringify(o," ",false)); f.close(); quit()
