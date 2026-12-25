# Credits

The game's models, materials and light come from people who share their work.
Everything here was made smaller for the web: fewer triangles, smaller
pictures, WebP and meshopt compression.

## Cats and dogs

`src/assets/models/cat.glb` is based on "Tabby Cat" by Grab3D
(https://grab3d.com/models/animals/cat/), released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Its makers say
the shape and pictures were partly made with AI, which some stores ask you to
declare. Changes: fewer triangles, a ginger coat and
others in `src/assets/coats`, a skeleton with five
movements, whiskers, and a map of how the fur lies. The fur itself grows while
the game runs.

The other pets are also by Grab3D, under the same CC0 1.0 and with the same note
about AI: [Maine Coon](https://grab3d.com/models/animals/maine-coon-cat/),
[Bicolor Sphynx](https://grab3d.com/models/animals/bicolor-sphynx-cat/),
[Golden Retriever](https://grab3d.com/models/animals/golden-retriever/),
[Labrador](https://grab3d.com/models/animals/labrador-retriever/),
[Dachshund](https://grab3d.com/models/animals/dachshund/),
[German Shepherd](https://grab3d.com/models/animals/german-shepherd/),
[Husky](https://grab3d.com/models/animals/husky-dog/) and
[Dog](https://grab3d.com/models/animals/dog/). Changes: fewer triangles, smaller
pictures, more coats, sitting and eating movements, a skeleton for the ones
that came without, a map of how the fur lies for all but the Sphynx
and the Maine Coon, and whiskers for the Maine Coon, whose fur is part of its shape.

The animals of the Tiergarten in `src/assets/models/zoo` are by Grab3D as well, under
the same CC0 1.0 and with the same note about AI:
[Red Deer Stag](https://grab3d.com/models/animals/red-deer-stag/),
[Wild Boar](https://grab3d.com/models/animals/wild-boar/),
[Alpaca](https://grab3d.com/models/animals/alpaca/),
[Grizzly Bear](https://grab3d.com/models/animals/grizzly-bear/),
[River Otter](https://grab3d.com/models/animals/river-otter/),
[Duck](https://grab3d.com/models/animals/duck/),
[Swan](https://grab3d.com/models/animals/swan/),
[Meerkat](https://grab3d.com/models/animals/meerkat/) and
[Snowy Owl](https://grab3d.com/models/animals/snowy-owl/). Changes: fewer triangles,
smaller pictures, real sizes, and other names for the movements.

## Movements

The people are drawn by the game itself. `src/assets/models/rig.glb`, the skeleton
inside them, and `src/assets/models/moves.glb` come from the
[Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox):
standing, walking, running, crouching, sitting, phoning and the gestures.
Changes: converted to glTF and cut into loops. The jump, roll, hop and sneaking
were posed by hand on its skeleton.

> MIT License
>
> Copyright (c) 2020 Microsoft
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Sounds

The recordings in `src/assets/sounds` are from [Freesound](https://freesound.org),
all released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):
[Stereo cat complaint](https://freesound.org/s/582745/) by itinerantmonk108,
[purring happy cat](https://freesound.org/s/424355/) by Minscer,
[Angry Cat](https://freesound.org/s/656619/) by Kinoton,
[Cat Growling and Hissing](https://freesound.org/s/679954/) by dinoroki,
[catHisses1](https://freesound.org/s/146963/) by Zabuhailo,
[Single bark of a dog](https://freesound.org/s/535457/) by exe2be,
[Pspsps](https://freesound.org/s/848679/) by qubodup,
[Low dog growl](https://freesound.org/s/829986/) by randbsoundbites and
[door wood apartment interior open close fast slam](https://freesound.org/s/637482/) by kyles.
Changes: cut into single sounds, deep rumble taken out, and made equally loud.
`door.mp3` is the last one with the slam turned down.

The car is a Volkswagen from 1974 in
[Car Engine Start](https://freesound.org/s/734252/) by yfjesse, with a door from
[Car Door Open & Close](https://freesound.org/s/784747/) by djfigs1, both also
CC0 1.0. Changes: cut into starting, idling and stopping, and a loop with gas put
together from single turns of the engine.

The e-bikes and e-scooters are
[Electric Scooter Loop](https://freesound.org/s/587511/) by pkri,
[Bicycle - rear hub ratchet clicking](https://freesound.org/s/459463/) by jodybruchon,
[Rotating Bicycle Bell](https://freesound.org/s/188032/) by AntumDeluge and
[Kickstand3](https://freesound.org/s/78980/) by RoofDog, all CC0 1.0. Changes: cut
into loops and single sounds, and made equally loud.

The other sounds are made by the game itself.

## Soltau

`src/assets/soltau/town.json`, `surfaces.webp` and `shade.webp` are made from
[Overture Maps](https://overturemaps.org) release 2026-12-16.0, which contains
data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The data, and `town.json` as a database made from it, are available under the
[Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
Positions of parked cars, some trees, building colours, windows and roof
shapes are filled in where the map says nothing.

`region.webp` and `town.webp` contain modified Copernicus Sentinel data 2026
(Sentinel-2, scene S2A_32UND_20260813_1_L2A), coloured with the map data above.

The buildings, the landmarks, the cars and the train are modelled for this game,
and `from-museum.webp` is a picture of them. The pictures in `src/assets/map` show
the same town and the park, so they contain the map data and the satellite data
named above. `streets.webp` there is made from `town.json` and `surfaces.webp`.
Names on shops are invented.

## Convex logo

`src/assets/logos/convex.svg` is the unchanged logo from
[Convex’s brand page](https://www.convex.dev/brand). It belongs to Convex and is
not under this game's licence.

## Everything else

The other files in `src/assets/models`, `src/assets/textures` and `src/assets/light`, and
`sky.webp`, `trees.webp` and `twigs.webp` in `src/assets/soltau`, are
from [Poly Haven](https://polyhaven.com), which releases them under
[CC0](https://polyhaven.com/license).
