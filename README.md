# Soundstage

**Live demo:** https://senthilnayagam.github.io/soundstage/

A browser tool for planning film and web-series sets and camera moves in Three.js. Everything is built to real-world scale (metres).

## Run

```bash
cd soundstage && python3 -m http.server 5173
```
Then open http://localhost:5173. No build step is needed; Three.js loads from a CDN.

## What's inside

| File | Purpose |
|---|---|
| `src/props.js` | About 100 props and furniture pieces at real sizes, grouped as Structure, Home, Kitchen, Restaurant, Office & Police, Court, Hospital, Street, Vehicles, Film Lights and Blocking |
| `src/sets.js` | 12 ready-made sets: Living room, Bedroom, Restaurant, Courtroom, Police station, Interrogation room, Office, Hospital ward, City street, Bus stop, Green-screen stage and Empty stage. They use the same JSON format the editor saves. |
| `src/camera.js` | Film cameras: sensor, lens (mm) and aspect ratio, keyframed spline moves, ease and handheld shake, plus 21 move presets |
| `src/main.js` | Editor: selection and gizmos, inspector, outliner, undo, camera view, pilot mode, timeline and exports |

## Building a set
* **Sets tab:** loads a ready-made set. **Props tab:** click a prop to drop it at the centre of the view.
* Click an object to select it. **W** moves it, **E** rotates it, **Del** deletes it, **⌘/Ctrl+D** duplicates it and **F** focuses on it. Snap is 5 cm and 15°.
* The inspector shows position, rotation, colour and size settings for the selected prop (width, height, door and window size, sign text and so on).
* Floors and roads are locked so you don't select them by accident. To edit one, select it from the **Outliner**.
* Walls come as `wall`, `wall_door` and `wall_window`, so you can pull any wall out for camera access.

## Cameras
* Choose the sensor (S35, FF, LF, M4/3, S16), the lens and the aspect ratio (2.39, 1.85, 16:9, 9:16…). The panel shows the horizontal and vertical field of view.
* **Move presets:** dolly in/out, push-in, truck, tracking, pan, tilt, pedestal, crane up/down, arc/orbit, zoom, dolly-zoom (Vertigo) and handheld.
* Press **C** to look through the camera, with letterbox, rule-of-thirds and safe-area guides. Press **P** for pilot mode, where the mouse operates the camera. Press **K** to set a keyframe at the playhead.
* In the editor, drag the coloured spheres to move camera positions and the white diamonds to move aim points.

## Export
* **.json:** the set and its cameras. Reopen it with *Open…* or keep it in *My Library*.
* **.glb:** the full 3D set with animated cameras. Opens in Blender, Unreal, Unity and similar tools. Lens zooms are not animated in glTF; use the CSV for those.
* **Prop list .csv:** every item with its dimensions and position, plus a quantity summary for the art department.
* **Camera move .csv:** per-frame position, rotation, target and focal length at 24, 25 or 30 fps.
* **.png:** a frame grab with a slate line, for storyboards.
