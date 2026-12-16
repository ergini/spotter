# Linux

The Linux download is an AppImage and a tar.gz, both for x64.

1. Make the AppImage runnable with `chmod +x Spotter-linux-x64.AppImage`, then start it.
2. Or unpack the tar.gz and run the `spotter` program inside.

Spotter needs the screen and the pointer. On an X11 desktop it can read them. On Wayland it depends on the desktop: GNOME uses the desktop's screen-sharing portal, and some compositors give only limited local control. The Wayland and compositor paths have not been tested in the release checks, so try the dial on a harmless page first.

For Omarchy and Hyprland, `packaging/omarchy/spotter.lua` in the source has window rules for the bar and the overlay. Copy the lines you want into your own bindings file.
