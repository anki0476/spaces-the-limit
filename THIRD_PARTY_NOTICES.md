# Space's the Limit · Asset credits and license notices

The [MIT license](LICENSE) applies to the original game code and accompanying documentation. Third-party software, designs, recordings, trademarks and screenshots retain their respective terms. All paths below are relative to [the game folder](spaces-the-limit/).

## In the standalone game

| Component | Origin and terms | Where to find it |
| --- | --- | --- |
| Three.js r181 and add-ons | [Three.js authors, MIT](https://github.com/mrdoob/three.js/blob/r181/LICENSE) | The complete notice starts [engine/three.js](spaces-the-limit/engine/three.js). The offline build embeds that module verbatim in the import map. |
| Helvetiker Bold | MAGENTA Ltd., 2004. The bundled font notice permits redistribution with its terms and restricts naming modified fonts and selling the typeface on its own. | The font and its full notice are in the same [engine module](spaces-the-limit/engine/three.js#L25). Other interface text uses system fonts. |
| Flags and country list | [flag-icons 7.9.0](https://github.com/lipis/flag-icons/tree/v7.9.0) by Panayiotis Lipiridis and contributors, MIT. Rasterized for local play. | `assets/flags.webp` and `assets/flags.json`. The [adaptation notes and MIT notice](spaces-the-limit/assets/flags.LICENSE.txt) are also embedded in the HTML. |
| Mission illustrations | The creator supplied AI-generated images made with Google Gemini (Nano Banana). See [Google’s terms](https://policies.google.com/terms?hl=en-IN) and [Gemini image guidance](https://support.google.com/gemini/answer/14286560?hl=en). | `assets/earth.webp`, `iss.webp`, `mars.webp` and `moon.webp` provide mission and certificate artwork. The flight environments and star field are rendered in code. |
| Mission Control | Original [dialogue](spaces-the-limit/audio/lines.json) synthesized locally with [Kokoro v1.0](https://huggingface.co/hexgrad/Kokoro-82M). The model card lists Apache 2.0. | [Audio generator](spaces-the-limit/audio/generate.py), `assets/radio.mp3` and `assets/radio.json`. The game distributes the rendered clips and timings. Model weights, voice vectors and synthesis software are external tools. |
| Applause and crowd | [Breviceps](https://freesound.org/people/Breviceps/sounds/462362/), [nervousneal](https://freesound.org/people/nervousneal/sounds/500977/) and [AlaskaRobotics](https://freesound.org/people/AlaskaRobotics/sounds/221568/) on Freesound, all [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). | [Recording credits and original filenames](spaces-the-limit/audio/recordings/README.md). The [audio editor](spaces-the-limit/audio/applause.py) produces `assets/applause.mp3` and `assets/applause.json`. Only the processed clips are in the game. |

The game uses the creator’s Sunstone 3D scene helpers and original procedural models. The [development notes](spaces-the-limit/README.md#the-3d-scenes) identify the modules that build the spaceport, vehicles, station, planetary surfaces and flight effects. The original project license covers the creator's contributions to these files. The terms of any underlying components continue to apply.

The creator permits use and redistribution of the supplied mission illustrations and generated audio with the game under the project license to the extent of the rights they hold. This grants no rights in third-party marks or likenesses. The model's license describes the model itself.

## Documentation only

The [showcase](spaces-the-limit/docs/showcase/) includes in-game captures, a sample flight certificate and WebStorm screenshots documenting the development process. See the [JetBrains brand guidelines](https://www.jetbrains.com/company/brand/) and the credit in the [case study](spaces-the-limit/AI_SHOWCASE.md). The project is an independent entry.
