# Miniature Dossier · Minyatür Dosya

Made from a blank page, from a reference Short the user liked (a 1979 balloon escape from East Germany, vertical, Turkish narration). Techniques from Tilt-Shift Miniature (tilt-shift) and 3D Map Explainer (map-explainer) in Lemo-Opuscar.
Default size: 1080×1920 (vertical Short).

Reference frames: `reference-sheet.jpg`, `reference-frames-a.jpg`, `reference-frames-b.jpg`.

## 1. Essence
A true historical case told as a **case file**, staged in a hand-made **clay-and-felt miniature world**: real places rebuilt as dioramas, people as small felt-and-clay figures, facts pinned on like evidence labels. Calm, warm, a little sinister: a museum model that tells a crime or an escape.
**What it is not:** not photoreal, not cartoon line art, not gore. Not a talking head, not stock footage.

## 2. Materials and rendering
- Dioramas with real scale cues: cobblestones, slate roofs, wallpaper, cars, trees as miniature models. Soft volumetric light, shallow depth of field (tilt-shift feel), slight haze.
- Figures: rounded clay bodies, no visible mouths, knitted hats/caps, felt coats; faces simple (dots or none). Hands as mittens. Always small in the frame next to big objects (balloon, building, machine).
- Key objects get a hero close-up on a table or floor: evidence still life (tools, pills, notes) under one lamp.
- Maps: textured relief map like a model board (felt fields, wool forests, painted rivers), place names in cream serif caps; a route drawn as a glowing line; a red glowing line for borders, mines or danger.
- Every frame is a still image with a slow camera move (or a short image-to-video clip if the user approves the cost).

## 3. Colour
- Mood ground: blue-grey night, damp greens, fog. Interiors in warm tungsten amber, 1970s wallpaper oranges and browns.
- One accent: **signal red** for numbers, borders, warnings and the title underline.
- Labels: cream paper (#F1EAD9), ink near-black (#1E1B18), red (#C8282B).

## 4. Type
- **Captions:** 2–4 words at a time, on a torn cream **paper strip with two pieces of masking tape**, bottom third (y≈78%), heavy rounded sans (Inter Black / similar), near-black; numbers inside captions in red.
- **Fact cards:** top-left, a cream index card with a red frame line: small caps typewriter label ("ARABA SIRASI") + a big typewriter number ("10+ YIL"), slight rotation (−2°…+2°). Pops in with a tiny overshoot, stays 2–4 s.
- **Title card** (first 2 s): stamped heavy condensed caps ("BALONLA KAÇIŞ") with a red underline, subtitle in typewriter caps ("DOĞU ALMANYA · 1979").
- Small typewriter tags for place/time ("• SINIR", "• 16 GÜN SONRA", "• 15 Eylül 1979 · gece").
- Ending card: a dossier note "Sence? / question to the viewer / Yorumlara yaz." with a red stamp ("BELGELİ DOSYA"), then the channel handle.

## 5. Motion
- One shot every **3–4 s** (≈25–30 shots per 100 s). Never a static frame: slow push-in, slow pan, or a slow rise.
- Labels and captions animate in with a short pop; captions change every ~1 s, in sync with the voice.
- Map shots: the route line draws itself; pins pulse; red danger lines glow.

## 6. Camera grammar
- Miniature photography: high three-quarter views over streets, low eye-level in rooms, tight macro on evidence objects.
- Wide establishing → people → object → map, repeating. A map appears whenever distance, scale or a border matters.
- The hero object (here: the balloon) returns several times as the visual spine.

## 7. Sound
- Narrator: calm, close, documentary male voice, fast and dense: **≈2.4 words/s**, short declarative sentences, numbers spoken.
- Low ambient score (dark pads, soft pulse), sound effects for every named thing (wind, fire burst, footsteps, typewriter click on fact cards, paper tape sound on captions).
- Loudness ≈ −14 LUFS.

## 8. Native moves
- **Fact card pop** with a striking number and a comparison ("1.250 m² = 3 basketbol sahası").
- **Map with glowing route** and a red danger line.
- **Evidence still life**: the few objects that broke or saved the case.
- **Hook in the first 3 s:** year + what happened + the twist ("1979. Balonla kaçış. Sınıra iki kilometre kala çöküyor.").
- **The question card** at the end that invites comments.

## 9. Pitfalls
- Text in generated images comes out garbled: never let the image model write labels, maps names or numbers; add all text in post.
- Keep figures consistent across shots (same hat/coat colours per person).
- No gore, no visible injuries, no dead bodies.
- Don't let the miniature look turn plastic/toy-brick: it is clay, felt, wool and wood.
- Captions must never cover the key action; keep them in the bottom third.

## 10. Engine
- Stills: an image model (Artlist Nano Banana) with a fixed style prompt + a reference frame for each recurring character/prop. Motion: zoompan with eased moves (`stories/muenster/tools/build.py` approach), optional image-to-video clips.
- Overlays (caption strips, fact cards, tags, title, end card) drawn in post with PIL/ASS on top of the stills.
- Voice: Artlist voice-over; timings from faster-whisper; mix with sidechained ambient music and synthesized SFX.

## 11. Variation space
Topic, cast, places, number of maps, the hero object, the question at the end, the language of the film.
