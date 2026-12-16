-- Copy the lines you want into ~/.config/hypr/bindings.lua.
-- Change the chords if your keymap already uses them.
o.bind("SUPER + ALT + O", "Open Spotter", "spotter")
o.bind("SUPER + ALT + ESCAPE", "Stop Spotter", "spotter --stop")

hl.window_rule({
    name = "spotter-bar",
    match = { title = "^Spotter$" },
    float = true,
    pin = true,
    move = { "monitor_w * 0.5 - window_w * 0.5", 40 },
})
hl.window_rule({
    name = "spotter-annotations",
    match = { title = "^Spotter Overlay$" },
    float = true,
    no_focus = true,
    no_initial_focus = true,
    move = { 0, 0 },
    size = { "monitor_w", "monitor_h" },
})
