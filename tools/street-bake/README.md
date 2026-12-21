# Précalcul de la rue (fenêtre)

La rue derrière la fenêtre est une vidéo en boucle (`public/street/street-loop.mp4`) et une carte
de profondeur (`public/street/street-depth.png`), rendues depuis la scène 3D (`StreetScene.tsx`).
À refaire après toute modification de la rue (véhicules, lumières, modèles).

1. `python3 -I tools/street-bake/recv.py <dossier>` (serveur local qui reçoit les images)
2. `npm run dev`, ouvrir `http://localhost:5173/?street3d`, attendre la fin de l'intro
3. Console du navigateur, onglet au premier plan :
   ```js
   const b = await import('/tools/street-bake/bake.js')
   await b.bake({ mode: 'depth' })
   await b.bake({ mode: 'still' })   // vue de loin, sans faisceaux
   await b.bake({ mode: 'color' })
   ```
4. Encodage (boucle de 8,4 s, 25 i/s) :
   ```sh
   ffmpeg -framerate 25 -i <dossier>/frames/f%05d.jpg -c:v libx264 -preset slow -crf 24 \
     -pix_fmt yuv420p -tune film -movflags +faststart public/street/street-loop.mp4
   cp <dossier>/street-depth.png <dossier>/street-still.jpg public/street/
   ```
5. Reporter `t0` de `<dossier>/meta.json` dans `src/components/crime/street/bake.json`
   (synchronise la lumière bleue de la pièce avec les gyrophares de la vidéo).

Les feux bouclent sur `LOOP_S` (trip.ts) : 20 cycles de stroboscope, 19 tours de gyrophare.
