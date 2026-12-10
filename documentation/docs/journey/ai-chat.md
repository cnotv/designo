# The AI chat

Issue 214: what got in the way of a chat that designs with the visitor's own OpenRouter key, on a
self-hosted server and on the static demo alike.

## A free model that answers is not a model that designs

The first fallback took any free model that accepted tools. Several of them answered with an empty
reply, a reply cut at the token cap, or a tool call the schema refused, round after round, and the
chat looked stuck while it spent the visitor's requests. Three things fixed it together: an empty or
truncated reply counts as an error, so the next free model is tried; the ranking prefers the
families that proved reliable (DeepSeek, then Sonnet, then Flash); and three failed rounds in a row
end the chat with a message instead of looping. A status of 401 or 403 never switches model, since
the key is wrong for all of them. A request with no answer in two minutes is stopped the same way.

## The chat lived in the page that showed it

The chat started as state inside its page. Moving to the files list unmounted the page and dropped
the request in flight, which is why the visitor had to stay and wait. The chat, its history and the
request now live in a store that outlives the page, and every move between `/files`, `/files/<id>`
and `/chat` is a history push rather than a page load. A page load still ends a request, so every
link between them is followed in the page, and only a modified click opens a new tab.

## The conversation shown is not the conversation working

Once a chat could keep working while the visitor looked elsewhere, one id stopped being enough.
Pressing **New chat** while a chat was working replaced the id the working chat saved under, so its
later steps landed in the new, empty conversation, which then showed a CV under the title "New
chat". The store now keeps two ids: the one the chat works on and the one the page shows. The page
can show any saved conversation; the working one keeps its own messages, and the chat takes up the
shown one only once it is free.

```mermaid
stateDiagram-v2
  Working: working = shown
  Reading: working != shown (chat busy)
  Working --> Reading: open another chat or New chat while busy
  Reading --> Working: the chat finishes or is stopped
  Reading --> Reading: open yet another chat
```

## The demo keeps designs in the tab, and copies go stale

The static demo has no files API, so the chat's designs are kept in the browser (localStorage) and
the demo's file list reads them from there. The list first took a chat file only when it was new.
A file opened right after the chat created it was empty and stayed empty: the list held its own copy
and never looked again. The list now remembers which copy of each chat file it took and replaces a
file whenever the chat writes a newer one, so a file the chat has not touched since keeps the edits
made in the editor.

## Query parameters belong to one route

`?page=` names the page of the open file and `?chat=` the conversation shown. Each is meaningful
only on its own route, but the address builder kept the query when moving between routes, so
leaving the chat landed on `/files?chat=…`. Every move between routes now drops the parameters of
the route it leaves; a test pins it, because the browser check was the only thing that noticed.

## The history follows the account only when asked

The history is stored in the browser first. Saving it to the account is a choice, behind **Save to
my account**, because a design brief can be private. When it is on, the two lists are merged by
conversation id, newest copy first, and the account's file is written through the same atomic write
as every other file, with a unique temporary name, so two tabs saving at once both succeed.
