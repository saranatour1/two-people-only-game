# Credits

The game's models, materials and light come from people who share their work.
Everything here was made smaller for the web: fewer triangles, smaller
pictures, WebP and meshopt compression.

## Cats and dogs

`public/models/cat.glb` is based on "Tabby Cat" by Grab3D
(https://grab3d.com/models/animals/cat/), released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Its makers say
the shape and pictures were partly made with AI, which some stores ask you to
declare. Changes: fewer triangles, a ginger coat and
others in `public/coats`, a skeleton with five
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
pictures, more coats, sitting and eating movements, and a skeleton for the ones
that came without.

## People

`public/models/person-*.glb` and the pictures in
`public/people` come from the
[Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox)
(Male_Adult_01 to 06, 08, 10, 12, 14, 16 and 20,
Female_Adult_01, 02, 03, 05, 06, 08, 11, 13, 14, 15 and 17, and
Female_Party_02, with their idle and walk animations). Changes: converted to
glTF, heads that can go on other bodies, and maps of where hair, skin, eyes and
clothes are, so that the game can color them.

`public/models/moves-a.glb` and `moves-b.glb` hold animations from the same
library: walking, running, crouching, sitting, phoning and the gestures, cut
into loops. The jump, roll, hop and sneaking were posed by hand on its skeleton.
`public/moves/pictures.webp` shows its people doing them.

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

## Soltau

`public/soltau/town.json`, `surfaces.webp` and `shade.webp` are made from
[Overture Maps](https://overturemaps.org) release 2026-12-16.0, which contains
data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The data, and `town.json` as a database made from it, are available under the
[Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
Positions of parked cars, some trees, building colours, windows and roof
shapes are filled in where the map says nothing.

`region.webp` and `town.webp` contain modified Copernicus Sentinel data 2026
(Sentinel-2, scene S2A_32UND_20260813_1_L2A), coloured with the map data above.

The buildings, the landmarks, the cars and the train are modelled for this game.
Names on shops are invented.

## Everything else

The other files in `public/models`, `public/textures` and `public/light`, and
`sky.webp`, `trees.webp` and `twigs.webp` in `public/soltau`, are
from [Poly Haven](https://polyhaven.com), which releases them under
[CC0](https://polyhaven.com/license).
