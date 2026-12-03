---
name: designo-components
description: >-
  Use when a Designo design repeats a part, such as a button, card, header or badge, or when asked
  to design reusable components, build a component library in a file, or change every copy of a
  part at once.
---

# Designo Components

Design a part once on a component page, place instances of it on design pages, and change the
original to change them all.

## 1. Look first

`get_document_tree` shows the pages. A page with `isComponentPage` holds components, and a node with
`isComponent` is one, wherever it sits. Reuse a component that fits before designing another.

## 2. Design

One `apply_ops` batch, with your own ids:

1. `createPage` with `properties: { "name": "Buttons", "isComponentPage": true }`
2. `create` a `frame` on that page for each component, then its children inside the frame
3. `update` each frame with `patch: { "isComponent": true }`

Name the component and its layers for what they are (`Primary button`, `Label`): overrides are found
by those names. A component cannot hold another component or an instance.

## 3. Use

`createInstance` with `componentId`, a design page or a frame on it as `parentId`, and `x`, `y`. Do
not copy the nodes by hand.

## 4. Adjust one instance

`update` the node `<instance id>:<component node id>`, such as `order-button:button-label`. The
changed property is an override. `resetOverrides` drops it. Layers cannot be added, removed or moved
inside an instance.

## 5. Change them all

`update` the original. Every instance follows, except overridden properties. For a one-off that
should stop following, `detachInstance`.

## 6. Check

`get_screenshot` of a design page. Component pages are left out of `export_pdf`.
