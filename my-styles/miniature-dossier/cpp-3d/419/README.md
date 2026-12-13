# Needle-felt stop motion

A thin halo catches on the ear and the same red fleece travels from the stool to the bow.

The code in src/48/ builds the full scene. Start at solo.hpp recital::shot, fleece.hpp Stage::fibres and the take a gate in lens.hpp Stage::resolve.
Take a is the selected demonstration. The adjacent studies share some of this renderer. Follow the selected take’s entry point.
Use recipe.json for the measurements, tests and the new-subject prompt. The still is for visual reference only.

## Reproduce

Use Python 3, a C++20 compiler (clang++), FFmpeg with libx264 and ffprobe on the path.
Run the following from this directory. The diagnostic frame is zero based.

    bash run.sh --preview 82
    bash run.sh
    bash run.sh --control

The native proof appears in src/48/scratch/. The original print goes to clips/48a.mp4.
The paired control is src/48/scratch/a-control.mp4. Each silent film runs for 144 frames at 24 fps.
The same source works without the gallery or any network services.
Read the instructions and build.sh before compiling. Use a new directory for edits.
Treat the supplied still as a reference. Rebuild the properties in the scene you were asked to make.
Verify that their effect survives motion, a different camera angle and a change of subject.

## Inside src/48/

Start at studio.cpp:17 and follow take a to solo.hpp:124.

Keep fleece.hpp when isolating a shot or remove the call to Stage::fibres from lens.hpp, since Stage::resolve still references it even for other take IDs.

Tag the new surfaces COAT, FELT or FLUFF for Stage::fibres and drive squish on impact to shorten the loose fleece.

Restage the puppet in recital::shot using its two-frame pose clock and keep the wool endpoint attached to heel if the bow moves.

## Make your own print

After editing the C++ scene, select a range within the 144 frames. This example writes four seconds at 24 fps with a fresh title and preserves the previous print.

    bash run.sh --start 12 --frames 96 --output revised.mp4 --title "Second take"

For a new action with its own timeline, put your C++20 program in shot.cpp. You can include the original headers by name. The printer compiles this file alone. It passes width, height, first frame and frame count as four command line arguments, without a take letter. Write exactly one packed RGB24 image to stdout per frame. Use stderr for diagnostics.

    bash run.sh --solo shot.cpp --preview 20
    bash run.sh --solo shot.cpp --frames 168 --output solo.mp4

Paths are relative to this project unless absolute. Use --width 512 to proof at half size. Shortening the frame range selects part of the existing motion. Change the C++ timing if the entire action needs to fit a new duration. Use --help for options.
