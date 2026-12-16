// Draws the app icons and tray images from the brand files in ../brand.
// Run with `npm run assets` after changing a logo or the mark.
const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");

const brand = path.join(__dirname, "..", "..", "brand");
const assets = path.join(__dirname, "..", "assets");

function draw(svg, width) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width } })
    .render()
    .asPng();
}

// The mark is drawn with currentColor. macOS template images must be black
// on a transparent background, so the template files use plain black.
const mark = fs.readFileSync(path.join(brand, "mark.svg"), "utf8");
const template = mark.replaceAll("currentColor", "#000000");

const logo = fs.readFileSync(path.join(brand, "logo.svg"));
fs.copyFileSync(path.join(brand, "logo.svg"), path.join(assets, "icon.svg"));
fs.writeFileSync(path.join(assets, "icon.png"), draw(logo, 1024));

// Windows and Linux trays can be light or dark, so they get the whole logo on
// its own tile. macOS colors the black template itself.
fs.writeFileSync(path.join(assets, "tray.png"), draw(logo, 64));
fs.writeFileSync(path.join(assets, "trayTemplate.png"), draw(template, 18));
fs.writeFileSync(path.join(assets, "trayTemplate@2x.png"), draw(template, 36));
