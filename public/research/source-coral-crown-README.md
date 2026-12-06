# Coral Crown

A branching spatial fractal whose parts contain exact copies of the whole.

**[Website](https://okwhynot-wtf.github.io/coral-crown/)** · **[Film](https://okwhynot-wtf.github.io/coral-crown/#film)** · **[Interactive sculpture](https://okwhynot-wtf.github.io/coral-crown/#explore)** · **[Mathematics](docs/mathematics.md)**

![Coral Crown](site/assets/whole.webp)

Five fixed similarities generate the form: two preserve a central stem, while three copies at scale 13/25 lean outward from its midpoint. Every finite-word similarity piece is an exact copy of the entire attractor. The set is path connected, is nonplanar, has threefold rotational symmetry, and has zero three-dimensional volume.

The exact Hausdorff dimension is unresolved; the proved bounds are 1 ≤ dim_H(K) ≤ 2.405112239919…. The full branch-intersection pattern and topology are also unresolved. The work is a new recipe in this collection, not a historical priority claim. The analytic arguments have not received independent mathematical review.

## Film and website

The silent, 48-second film is rendered at native 1920 × 1080, 30 fps, with 4× MSAA. A continuous orbit follows three nested crowns to 7.112× magnification and returns. The same 199,219 retained segments remain in place for every frame. Tube thickness and colour are display choices.

The static GitHub Pages site includes the film, four stills, an accessible WebGL2 viewer, and the mathematical account. It uses no external JavaScript libraries, analytics, or account services. The web movie is an approximately 6 Mbps H.264 encode; the higher-bitrate CRF 19 master is also produced locally by the renderer.

## Reproduce

Python 3.12 or newer and an OpenGL 3.3-capable graphics driver are required for rendering. Mathematical and static-site checks do not need a GPU.

```sh
python -m pip install -r requirements.txt
python source/verify.py
python source/media.py stills
python source/media.py film
python source/build_site.py
python source/check_site.py
python source/verify_media.py
python -m http.server 8765 --directory site
```

`media.py film` renders the CRF 19 master to `exports/Coral-Crown-1080p-master.mp4`, then produces the web encode at `site/assets/coral-crown.mp4`. The `verification` directory records mathematical, media, and site checks. `docs/mathematics.md` is the canonical mathematical text; the build script generates its HTML page.

Pushes to `main` deploy `site/` through GitHub Actions. The retained initial comparison recipes are in `source/geometry.py`; the published selection is `coral`.

## Credit and reuse

By **okwhynot-wtf**, developed with substantial assistance from OpenAI GPT models through Codex. The mathematical geometry and media are generated from the supplied transformations; no AI image generation was used.

Code and original recipe/check data: [MIT](LICENSE). Original writing, images and films: [CC BY 4.0](CONTENT-LICENSE.md). Cited work and dependencies retain their own terms.
