# Local assets for the garage and arena

- `three-r128.min.js`: unmodified Three.js r128 distribution, MIT; the game already targeted this exact version. Upstream: https://github.com/mrdoob/three.js/tree/r128
- `../assets/garage-utilities.css`: static Tailwind CSS 3.4.17 output generated from both play pages and their local scripts, MIT. No Tailwind browser runtime needed.

From the repository root, regenerate the stylesheet with:

    printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > /tmp/derby-tailwind.css
    npx --yes --package tailwindcss@3.4.17 tailwindcss -i /tmp/derby-tailwind.css --content 'steel-derby/*.html,steel-derby/assets/*.js' -m -o steel-derby/assets/garage-utilities.css

Font downloads are optional; the local CSS defines system fallbacks.
