<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/kevinportfolio-banner.svg">
    <img src="./assets/readme/kevinportfolio-banner-animated.svg" width="100%" alt="Kevin Cusnir banner: a copper circuit trace leading into a browser window with Ivrit Sheli, NovaFit and PassKey tabs and checked English, Spanish and Hebrew right-to-left screenshots">
  </picture>
</p>

# Kevin Cusnir · Developer portfolio

**Junior full-stack developer · QA automation · Be’er Sheva, Israel**

[Explore in English](https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/en/) · [Español](https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/) · [עברית](https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/he/) · [CV](https://github.com/LiriothTeltanion/CV)

I started by repairing computers in Venezuela. Today I build multilingual applications in Israel and write tests for the places where their interfaces can mislead people.

[![English portfolio with the Ivrit Sheli preview, a project switcher and the short reel](proof/2026-12-21/en-desktop.jpg)](https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/en/)

<details>
<summary><strong>See the layout switch sides in Hebrew and stack on a phone</strong></summary>

<p>
  <a href="proof/2026-12-21/he-desktop.jpg"><img src="proof/2026-12-21/he-desktop.jpg" width="74%" alt="Hebrew desktop view with the introduction on the right and the preview on the left"></a>
  <a href="proof/2026-12-21/es-mobile.jpg"><img src="proof/2026-12-21/es-mobile.jpg" width="22%" alt="Spanish mobile view with the reel and project tabs below the introduction"></a>
</p>

All three views were captured from the live site on 21 December 2026. Open either image at full size to compare the reading order and navigation.
</details>

<details>
<summary>Earlier English desktop layout · v21</summary>

[![English portfolio at desktop width. The Ivrit Sheli preview shows a Hebrew practice session alongside the project selector.](proof/en1366.png)](https://kevin-cv-online-20260710.kevincusnir.chatgpt.site/en/)

</details>

## Three things to try

| Project | Try it on the live site | What I check |
| --- | --- | --- |
| [Ivrit Sheli](https://github.com/LiriothTeltanion/IvritSheli) | Switch between Spanish and Hebrew, then open the language practice preview. | Direction and reading order stay coherent when scripts change. |
| [NovaFit](https://github.com/LiriothTeltanion/NovaFit) | Choose NovaFit and inspect the overview. | The selected language loads the correct chart. In the app, an unrecorded day and a measured zero have different meanings. |
| PassKey | Select the vault workspace on a phone. | Project switching loads the right image without making the page wider than the device. The preview uses sample data. |

<details>
<summary><strong>Compare the Spanish and Hebrew mobile layouts</strong></summary>

The navigation follows the reading direction. The embedded app keeps its own layout. These are captures of the v21 interface using demo data.

<p>
  <img src="proof/es393-novafit.png" width="43%" alt="Spanish mobile layout with the NovaFit chart selected and its tab focused.">
  <img src="proof/he375-passkey.png" width="43%" alt="Right-to-left Hebrew layout with the PassKey workspace selected.">
</p>

[Open Spanish capture](proof/es393-novafit.png) · [Open Hebrew capture](proof/he375-passkey.png)
</details>

## Reproduce the browser checks

This repository contains the screenshots and a black-box test of the public deployment. The application source is maintained separately. Test suite v1.0.0 was checked against portfolio v21 on 2026-12-10.

With Node.js 22 or newer, npm, internet access and a Chromium-capable environment, run the following from the repository root.

```sh
npm ci
npx playwright install chromium
npm test
```

The Playwright script visits English at 1366 px, Spanish at 393 px and Hebrew at 375 px. For each page it checks the loading response, document language, text direction, four project choices and both project transitions. It waits for each image to decode, checks for horizontal overflow and reports uncaught page errors. It runs with reduced motion and blocks media playback and form submissions.

The six transitions passed on the verification date. Changes to the live site can cause later runs to differ. Keyboard-only navigation, screen readers, visual fidelity and the 3D interaction still merit separate hands-on checks.

## More work

[Fullstack2026](https://github.com/LiriothTeltanion/Fullstack2026) covers my full-stack coursework and engineering exercises. [NovaMusicLab](https://github.com/LiriothTeltanion/NovaMusicLab) explores listening history through data visualization. [My GitHub profile](https://github.com/LiriothTeltanion) links to the rest of my work.

Built with AI-assisted tooling; I reviewed, tested and can explain every change.

---

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/LiriothTeltanion/LiriothTeltanion/bf431e9359c02235126bd863726f793f1b528e57/assets/brand/kc-lt-signature-v3b-on-dark.svg">
    <img src="https://raw.githubusercontent.com/LiriothTeltanion/LiriothTeltanion/bf431e9359c02235126bd863726f793f1b528e57/assets/brand/kc-lt-signature-v3b-on-light.svg" width="160" alt="Kevin Cusnir / Lirioth Teltanion signature">
  </picture>
</div>
