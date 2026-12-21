# Mantine Picker Component

<img alt="Mantine Picker" src="https://mantine-extensions.vercel.app/images/mantine-picker.jpeg" />

<div align="center">
  
  [![NPM version](https://img.shields.io/npm/v/%40gfazioli%2Fmantine-picker?style=for-the-badge)](https://www.npmjs.com/package/@gfazioli/mantine-picker)
  [![NPM Downloads](https://img.shields.io/npm/dm/%40gfazioli%2Fmantine-picker?style=for-the-badge)](https://www.npmjs.com/package/@gfazioli/mantine-picker)
  [![NPM Downloads](https://img.shields.io/npm/dy/%40gfazioli%2Fmantine-picker?style=for-the-badge&label=%20&color=f90)](https://www.npmjs.com/package/@gfazioli/mantine-picker)
  ![NPM License](https://img.shields.io/npm/l/%40gfazioli%2Fmantine-picker?style=for-the-badge)

---

[<kbd> <br/> ❤️ If this component has been useful to you or your team, please consider becoming a sponsor <br/> </kbd>](https://github.com/sponsors/gfazioli?o=esc)  

</div>

<div align="center">
  <p><img src="https://raw.githubusercontent.com/gfazioli/gfazioli/master/glancecard/mantine-picker.svg" width="880" alt="mantine-picker at a glance, refreshed daily: commits, releases, stars, issues and pull requests, a year of commit activity, the weekly rhythm, languages, latest commits and releases, contributors" /><br>
  <sub>Made with <a href="https://github.com/gfazioli/glancecard">glancecard</a> · refreshed daily</sub></p>
</div>

## Overview

This component is created on top of the [Mantine](https://mantine.dev/) library.
It requires **Mantine 9.x** and **React 19**.

[Mantine Picker](https://gfazioli.github.io/mantine-picker/) is an iOS-style wheel picker for React with Mantine, enabling selection through dragging, mouse wheel, clicking, and keyboard navigation.

## Video tutorial

[![Add a wheel picker to your form | Mantine Extensions Tutorial 09](https://i.ytimg.com/vi/Mi3TgH97yyg/maxresdefault.jpg)](https://www.youtube.com/watch?v=Mi3TgH97yyg)

**Add a wheel picker to your form** (1:59): install Picker, give it a list and read its value, turn it sideways with orientation and itemWidth, tint its highlight through the Styles API, join hours and minutes into one value with Picker.Group and a separator, and make itemHeight and visibleItems follow Mantine's breakpoints. More in the [Mantine Extensions Tutorials](https://www.youtube.com/playlist?list=PLdYqZHmBU1Bk) playlist.

## Features

- 🎡 **iOS-style wheel picker**: Smooth drag, wheel, click, and keyboard navigation, vertical or horizontal (`orientation`)
- 🎲 **3D rotation effect**: Configurable `perspective`, `maxRotation`, `cylinderRadius`, `rotateY`
- 🧩 **Picker.Group**: Multi-column pickers (time, date, linked lists) with one value object, shared props and a separator
- 📱 **Responsive sizes**: `itemHeight`, `itemWidth` and `visibleItems` per breakpoint, resolved in CSS
- 🔄 **Loop mode**: Infinite circular scrolling through items
- ♾️ **Load more**: `onLoadMore` grows long or unbounded lists at either edge; only the visible window is rendered
- 🎯 **Momentum scrolling**: Inertia-based deceleration after drag release
- 🎨 **Custom item rendering**: `renderItem` for color swatches, badges, icons, or any React content
- 📐 **Left/Right sections**: Fixed content beside the picker (icons, labels)
- 🔒 **Read-only mode**: Programmatic updates without user interaction (counters, clocks)
- 🎭 **Visual effects**: Configurable blur, opacity, scale gradients for non-selected items
- 🖌 **Mask, highlight, dividers**: Toggle gradient mask, selection highlight, and divider lines
- ♿ **Accessible**: `aria-label`, keyboard navigation, `focusable` prop, screen reader support
- 🎨 **Styles API**: `classNames` and `styles` on every part: 8 selectors, plus `Picker.Group`'s own
- 📦 **TypeScript**: Full type safety with generic `Picker<T>` support

> [!note]
>
> → [Demo and Documentation](https://gfazioli.github.io/mantine-picker/) → [Youtube Video](https://www.youtube.com/playlist?list=PL85tTROKkZrWyqCcmNCdWajpx05-cTal4) → [More Mantine Components](https://mantine-extensions.vercel.app/)


## Installation

```sh
npm install @gfazioli/mantine-picker
```
or 

```sh
yarn add @gfazioli/mantine-picker
```

After installation import package styles at the root of your application:

```tsx
import '@gfazioli/mantine-picker/styles.css';
```

## Usage

```tsx
import { Picker } from '@gfazioli/mantine-picker';

function Demo() {

  return (
    <Picker data={['React', 'Angular', 'Vue', 'Svelte']} />
  );
}
```
## Sponsor

<div align="center">

[<kbd> <br/> ❤️ If this component has been useful to you or your team, please consider becoming a sponsor <br/> </kbd>](https://github.com/sponsors/gfazioli?o=esc)

</div>

Your support helps me:

- Keep the project actively maintained with timely bug fixes and security updates	
- Add new features, improve performance, and refine the developer experience	
- Expand test coverage and documentation for smoother adoption	
- Ensure long‑term sustainability without relying on ad hoc free time	
- Prioritize community requests and roadmap items that matter most

Open source thrives when those who benefit can give back—even a small monthly contribution makes a real difference. Sponsorships help cover maintenance time, infrastructure, and the countless invisible tasks that keep a project healthy.

Your help truly matters.

💚 [Become a sponsor](https://github.com/sponsors/gfazioli?o=esc) today and help me keep this project reliable, up‑to‑date, and growing for everyone.
