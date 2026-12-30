#!/bin/sh
# Render the original app mark. Keep all essential geometry within the
# maskable safe circle (radius 40% of the side) even with a round launcher.
set -eu
for size in 180 192 512; do
  inkscape public/icons/atlas.svg -w "$size" -h "$size" -o "public/icons/icon-$size.png"
  convert "public/icons/icon-$size.png" -strip -dither None -colors 256 "PNG8:public/icons/icon-$size.png"
done
