#!/bin/sh
cd /home/claude/g && npx esbuild src3d/entry.js --bundle --minify --format=iife --target=es2019 --outfile=sprout3d.js --log-level=warning
