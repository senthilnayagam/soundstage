# Soundstage 3D asset library

Proposed implementation plan for furniture, props and vehicles. Keep walls, floors, doors and windows procedural so their dimensions remain editable. Load detailed objects from GLB files as needed.

## First milestone

Build a small living room and street test with a chair, sofa, table, cup, car and street lamp. Start with Kenney and Quaternius for a consistent low-poly look. Verify scale, placement, loading and export before importing whole packs.

## Sources and starter packs

| Source | What to look for |
| --- | --- |
| [Kenney](https://kenney.nl/assets) | [Furniture Kit](https://kenney.nl/assets/furniture-kit), [Car Kit](https://kenney.nl/assets/car-kit), [City Kit](https://poly.pizza/bundle/City-Kit-0CkvGrBJ0u) and [Modular Road Kit](https://poly.pizza/m/YClppstaHV) |
| [Quaternius](https://quaternius.com/) | [Furniture Pack in GLB and FBX](https://poly.pizza/bundle/Furniture-Pack-pgvx8Zkq8v) and [eight cars](https://quaternius.com/packs/cars.html) for conversion in Blender |
| [Poly Pizza](https://poly.pizza/) | Lightweight everyday objects. Filter by licence and check the original creator. |
| [Poly Haven](https://polyhaven.com/models) | Detailed furniture, including [Sofa 02](https://polyhaven.com/a/sofa_02). See the [CC0 licence](https://polyhaven.com/license). |
| [Sketchfab](https://sketchfab.com/) | Regional props and vehicles. Check download availability and attribution for each model. |
| [BlenderKit](https://www.blenderkit.com/) | Detailed interiors and appliances. Check redistribution terms before bundling. |
| [ambientCG](https://ambientcg.com/) | Materials, surface textures and scanned objects |

### Indian sets

Start with the [auto-rickshaw by selvarajdhanush108](https://sketchfab.com/3d-models/auto-rickshaw-1ebe96bbbb3e4814ae3a3e36950f28dc) (CC BY). The links below are searches. Individual results still need review.

- Transport — [Ambassador](https://sketchfab.com/search?q=ambassador+car&type=models), [Royal Enfield](https://sketchfab.com/search?q=royal+enfield&type=models), [buses](https://sketchfab.com/search?q=indian+bus&type=models), [trucks](https://sketchfab.com/search?q=indian+truck&type=models), [railways](https://sketchfab.com/search?q=indian+railways&type=models)
- Streets — [shops](https://sketchfab.com/search?q=indian+shop&type=models), [tea stalls](https://sketchfab.com/search?q=indian+tea+stall&type=models), [temples](https://sketchfab.com/search?q=indian+temple&type=models)
- Interiors — [furniture](https://sketchfab.com/search?q=indian+furniture&type=models), [pooja items](https://sketchfab.com/search?q=pooja&type=models), [kitchens](https://sketchfab.com/search?q=indian+kitchen&type=models)

## Rights and attribution

Check permissions separately for commercial renders, public hosting of downloadable files and sharing a set as an editable GLB. A GLB export can contain the original geometry and textures.

- Prefer CC0 for the public catalogue. Keep source and creator records.
- For CC BY, retain creator, title, original URL, licence link and changes. Include credits in the app and alongside exports.
- Review CC BY-SA obligations before adapting or distributing a model.
- Exclude noncommercial and editorial-only assets from the commercial catalogue.
- Keep restricted studio assets outside the public repository. Allow use and export only where the specific terms permit it. Check textures and branded details separately.

## Import and performance targets

Convert FBX, OBJ or Blender sources to self-contained GLB. Use metres, Y up and a bottom-centre origin for floor props. Preserve wall or ceiling attachment points where appropriate. Check dimensions against a known reference. Start with 512–1024 px textures for ordinary props.

| Object | Triangles | Target GLB size |
| --- | ---: | ---: |
| Cup, bottle, plate | 100–500 | <100 KB |
| Chair, stool | 500–2,000 | <250 KB |
| Table, desk | 500–3,000 | <500 KB |
| Sofa, bed | 2,000–8,000 | <1 MB |
| Refrigerator, TV | 1,000–5,000 | <1 MB |
| Motorcycle | 5,000–15,000 | <2 MB |
| Car | 8,000–25,000 | <3 MB |
| Bus, truck | 15,000–40,000 | <5 MB |
| Close-up prop | 20,000–100,000 | <10 MB |

These are starting budgets. Measure load time, draw calls and GPU memory in representative sets before tightening them.

## Catalogue example

Illustrative entry only. Dimensions are width, height and depth in metres. Keep the ID stable across quality levels and save it in scene JSON.

```json
{
  "id": "sofa_003",
  "name": "Three-seater sofa",
  "category": "Furniture",
  "subcategory": "Living room",
  "file": "assets/furniture/sofa_003.glb",
  "thumbnail": "thumbnails/sofa_003.webp",
  "dimensions": [2.1, 0.85, 0.9],
  "source": "https://polyhaven.com/a/sofa_02",
  "creator": "Poly Haven",
  "license": "CC0-1.0",
  "changes": "Example only. Verify dimensions and creator before import.",
  "tags": ["sofa", "living room"]
}
```

## Implementation checklist

- [ ] Generate thumbnails and searchable metadata. Validate IDs, paths, dimensions and rights records.
- [ ] Add GLTFLoader and cache loaded models by URL. Clone instances for independent transforms. Release shared resources after the last instance is removed.
- [ ] Add catalogue search and drag or click placement. Show a labelled placeholder for missing files. Prevent late loads from restoring deleted items.
- [ ] Test selection, duplication, snapping, undo, redo, JSON save and reopen. Confirm older procedural sets still load.
- [ ] Export a mixed set to GLB and reopen in Blender. Verify scale, materials, placement, cameras and credits.
- [ ] Profile repeated chairs and vehicles. Test instancing, Meshopt geometry compression and KTX2 textures with the required decoders.
- [ ] Add lightweight previs and detailed cinema variants. Match origin, dimensions and orientation so quality changes preserve blocking and camera framing.

## Proposed collection after the pilot

| Category | Models |
| --- | ---: |
| Living room | 50 |
| Bedroom | 40 |
| Kitchen | 60 |
| Office | 50 |
| Restaurant | 50 |
| Hospital | 40 |
| Police station and courtroom | 40 |
| Street furniture | 60 |
| Cars and other vehicles | 50 |
| Indian-specific props | 100 |
| Film equipment | 30 |
| Miscellaneous household objects | 80 |
| **Total** | **650** |
