<div align="center">

# ✨ Pokémon Card AR

### Point your phone at a Pokémon card and watch the Pokémon come to life, in your browser.

A WebAR experiment: image tracking recognizes a physical trading card and anchors an animated 3D Pokémon on top of it. No app install, just open a link.

[![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org)
[![A-Frame](https://img.shields.io/badge/A--Frame-1.8-EF2D5E?style=for-the-badge)](https://aframe.io)
[![MindAR](https://img.shields.io/badge/MindAR-image_tracking-111827?style=for-the-badge)](https://hiukim.github.io/mind-ar-js-doc/)
[![WebXR](https://img.shields.io/badge/WebXR-model--viewer-4285F4?style=for-the-badge)](https://modelviewer.dev)

<sub>Personal, non-commercial fan experiment.</sub>

</div>

---

## 🧪 How it works

```
camera ──► MindAR image tracking ──► card detected ──► A-Frame scene anchored to the card
                                                         └──► animated GLB Pokémon (A-Frame Extras animation-mixer)
```

- **Next.js + TypeScript** app shell, Vercel-ready
- **A-Frame 1.8** for the WebXR/3D scene
- **MindAR 1.2.5** for image tracking
- **A-Frame Extras 7.7** for glTF animation mixing
- **model-viewer** for a WebXR/AR model lab
- **Pokémon 3D API** for web-optimized GLB models, proxied server-side
- Optional **Supabase** foundation for a future card catalog

## 🧭 Routes

| Route | What it does |
|---|---|
| `/` | landing page |
| `/ar` | the WebAR image-tracking experience |
| `/lab` | 3D/WebXR model lab |
| `/api/pokemon/:id` | server-side proxy for the Pokémon 3D API |

## 🚀 Try it

```bash
npm install
npm run dev     # http://localhost:3000
```

Camera access requires HTTPS or `localhost`. For phones, deploy to Vercel (import the repo as a Next.js project).

The default mode is `demo`, using MindAR's public demo image target, to validate deployment, camera permissions, tracking, GLB loading, animation and mobile rendering.

### Use your own card

1. Photograph or scan your physical card.
2. Compile it with the [MindAR Image Target Compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile/).
3. Place `public/targets/pokemon-cards.mind` and `public/targets/card.jpg`.
4. Set `NEXT_PUBLIC_AR_TARGET_MODE=local`.

### Environment (optional)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=          # never expose to the browser
NEXT_PUBLIC_AR_TARGET_MODE=demo
```

`supabase/migrations/001_initial.sql` creates `ar_cards` and `ar_scans` for the future dynamic catalog, where a card ID resolves to a Pokémon, model, animations and effects.

## 🗺️ Roadmap

- **Phase 1: prove AR** ✅ Next.js shell, MindAR, demo target, GLB loading, animation controls, 3D lab · ⬜ real card target
- **Phase 2: real card**: scan and compile targets, tune scale/position, test lighting, iPhone/Android and Quest 3 browser
- **Phase 3: interaction**: attack animations, particles, sound effects, tap/gesture interaction
- **Phase 4: catalog**: Supabase card catalog, multiple targets and Pokémon, dynamic model loading, admin tools
- **Phase 5: spatial AR**: Quest 3 passthrough, WebXR immersive mode, plane detection, hand/controller interaction

## ⚖️ Legal

Personal fan project, not affiliated with Nintendo, Creatures, GAME FREAK, The Pokémon Company or any related rights holder. The Pokémon 3D API provides web-optimized models, but Pokémon models remain the property of their rights holders. Open-source code and hosting don't transfer ownership of Pokémon assets.

<div align="center">

**Want to see your cards come alive? ⭐ Star the repo to follow the build.**

</div>
