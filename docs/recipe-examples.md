# Facet recipe examples

Start a project session with [Facet available to your agent](https://github.com/kayiik/facet/blob/main/docs/installation.md).
Paste a prompt below. Your agent can find and install the pack, inspect the
recipe's inputs and render into your project. You can reuse an installed pack
from a fresh session in a different folder.

[Illustrated motion](#illustrated-motion) · [3D worlds](#3d-worlds) ·
[Editorial explainers](#editorial-explainers) · [Launch videos](#launch-videos) ·
[GLB playback](#glb-playback) · [Effects and foley](#effects-and-foley) ·
[CLI usage](#cli-usage)

## Illustrated motion

Pack: [`art-motion`](../packs/art-motion). Widescreen Canvas recipes.

### [Cut-paper collage](../packs/art-motion/cut-paper-collage)

> Use Facet's `cut-paper-collage` recipe to make a six-second widescreen clip of
> a paper bird crossing a layered landscape. Use the meadow palette and save
> it as `paper-bird.mp4`.

### [Ink walker scene](../packs/art-motion/ink-walker-scene)

> Make a six-second ink-on-paper walk at night with the `ink-walker-scene`
> recipe. Keep it silent and save it as `night-walk.mp4`.

### [Risograph woodcut poster](../packs/art-motion/risograph-woodcut-poster)

> Animate a teal-and-red risograph poster for a reading night with Facet's
> `risograph-woodcut-poster` recipe. Title it “After Hours” and save a
> five-second widescreen MP4.

### [Watercolour timelapse](../packs/art-motion/watercolour-timelapse)

> Use `watercolour-timelapse` to reveal a dusk painting brushstroke by
> brushstroke over eight seconds. Save it as `dusk-painting.mp4`.

## 3D worlds

Pack: [`diorama-3d`](../packs/diorama-3d). Widescreen Canvas recipes.

### [Paper pop-up world](../packs/diorama-3d/popup-papercraft-world)

> Use Facet's pop-up papercraft recipe to make an eight-second silent video of
> a paper village unfolding. Save it as `paper-village.mp4` in this project.

### [Miniature 3D flythrough](../packs/diorama-3d/threejs-flythrough)

> Use Facet's miniature 3D flythrough recipe to make an eight-second silent
> flight through a low-poly valley. Save it as `valley-flythrough.mp4` in
> this project.

### [Zdog pseudo-3D diagram](../packs/diorama-3d/zdog-pseudo3d-diagram)

> Make a six-second rotating diagram titled “Parts of a prototype” using
> `zdog-pseudo3d-diagram`. Use a slow spin and save a widescreen MP4.

## Editorial explainers

Pack: [`editorial-explainer`](../packs/editorial-explainer).

### [Editorial data card](../packs/editorial-explainer/editorial-data-card)

> Use `editorial-data-card` to make a vertical comparison: “Before” 12 minutes,
> “After” 7 minutes. Label the numbers as example data and save an MP4.

### [Spatial board map](../packs/editorial-explainer/spatial-board-map)

> Use `spatial-board-map` for a widescreen map titled “Planning the launch”.
> Place Research on the left, Prototype in the middle and Review on the right.
> Save it as `launch-map.mp4`.

### [Step pipeline deck](../packs/editorial-explainer/step-pipeline-deck)

> Use `step-pipeline-deck` to show the three steps of repotting a plant:
> choose a larger pot, loosen the roots, then water. Make it vertical.

### [Whiteboard sketch](../packs/editorial-explainer/whiteboard-sketch)

> Use `whiteboard-sketch` to draw a quick widescreen explainer titled “How a
> seed grows”. Label three stages: roots, shoot and first leaves.

## Launch videos

Pack: [`launch-kinetic`](../packs/launch-kinetic).

### [Anime UI punch](../packs/launch-kinetic/anime-ui-punch)

> Make a portrait launch announcement with `anime-ui-punch`. The headline is
> “New level unlocked”, the subline is “v2 is here”, and the accent is orange.

### [Quick vertical hook](../packs/launch-kinetic/quick-vertical-hook)

> Use `quick-vertical-hook` to make a vertical opener that says “Fix your slide
> in 30 seconds.” Use a bright yellow accent, and save an MP4.

### [SaaS launch reel](../packs/launch-kinetic/saas-launch-reel)

> Make a short widescreen reveal for a fictional app called Fieldnote with
> `saas-launch-reel`. The tagline is “Notes that travel with you”. Feature
> quick capture, offline drafts and searchable notes.

### [Website showcase](../packs/launch-kinetic/website-showcase)

> Use the `website-showcase` recipe to make a widescreen product teaser with
> its bundled example interface. Set the visible address to `fieldnote.example`
> and the call to action to “See the demo”.

## GLB playback

Pack: [`scene-player`](../packs/scene-player). Put your model in the project
first.

### [Scene player](../packs/scene-player/scene-player)

> Use Facet's `scene-player` recipe to make a widescreen turntable preview of
> `robot.glb` from this project. Use the neutral look and play the first
> animation clip if the model has one.

## Effects and foley

Pack: [`vfx-and-foley`](../packs/vfx-and-foley).

### [Lottie micro-icons](../packs/vfx-and-foley/lottie-micro-icons)

> Use `lottie-micro-icons` to make a widescreen strip with a play icon, a
> checkmark and a star entering in that order. Use a cyan accent.

### [Pixel VFX pack](../packs/vfx-and-foley/pixel-vfx-pack)

> Use `pixel-vfx-pack` to make a vertical pixel-art confetti burst over a dark
> background. Save the effect as `confetti.mp4`.

### [Procedural foley](../packs/vfx-and-foley/procedural-foley)

> Use `procedural-foley` to preview the paper-rustle effect. Save its waveform
> as an MP4 and export the actual rustle as a separate WAV.

## CLI usage

```sh
facet recipes search papercraft
facet recipes install diorama-3d
facet recipes info popup-papercraft-world
facet recipes list --json
facet tools describe canvas_compose
```

Use the installed pack path to find the recipe folder. On Facet v0.1.0,
set `recipe_dir` in the `canvas_compose` request to that folder; newer
builds also accept `"recipe": "popup-papercraft-world"`. Run
`facet tools run canvas_compose --input request.json` from your project.
The recipe's linked README gives its supported inputs and render examples.
