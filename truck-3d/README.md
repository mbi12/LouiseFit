# SCANIA S730 — Highway Legends · 3D

A real, explorable 3D Scania S730 Highline built **entirely from code** (Three.js),
wearing the blue/white **Highway Legends** skin artwork supplied by Louise, with a
full 3D **interior** matched to her interior reference photo.

## Run it

```bash
cd truck-3d
npm install
npm run dev        # http://localhost:5173
```

## What's inside

| | |
| --- | --- |
| **Exterior** | Cab-over S730 Highline: chrome grille, sun visor, air horns, mirrors, steps, wheel arches, exhaust stack, tanks, fifth wheel, mudflaps — all coded geometry. |
| **Skin** | The uploaded `exterior-skin.jpg` is cropped per panel (`src/textures.js` → `SKIN_CROPS`) and applied to doors, grille, roof, rear, side strips and badges — the truck wears the exact artwork. |
| **Interior** | Full 3D cabin: light-wood dash, purple metallic console & button banks, wood-rim steering wheel with griffin badge, twin-dial cluster + centre screen (they light up with Ignition), leather seats, bunk, door panels with purple speaker rings. |
| **Doors** | Hinged, openable — press **Doors**, click a door in 3D, or switch to an interior camera (they auto-open). |
| **Cameras** | Exterior orbit, Front, Side, Rear, Top, plus **Driver seat**, **Passenger** and **Dashboard** — fly-in transitions, then free orbit/zoom. |

## Controls

- Drag = orbit · Scroll = zoom · Right-drag = pan
- **Doors / Lights / Ignition / Night / Rotate** toggles bottom-left
- Camera presets top-right

## Files

```
truck-3d/
├── index.html            UI shell (loader, camera bar, actions, help)
├── src/main.js           scene, lights, cameras, interactions
├── src/truck.js          coded exterior + hinged doors
├── src/interior.js       coded cabin matching the reference photo
├── src/textures.js       skin cropping + procedural wood/dial/screen textures
└── public/textures/      your two uploaded images
```
