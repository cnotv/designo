# A practice sheet from a video: pictures the server could not take

Building a face drawing worksheet from a tutorial video showed three limits, now written into the
`designo-practice-sheet` skill.

## The server cannot read local files

`add_image` with `path` failed with ENOENT for a file in the agent's sandbox and for a file on the
user's machine, because the server runs elsewhere and sees neither disk.

## Base64 by hand does not scale

`data` works, but an agent has to write the string out itself. Past about 8,000 characters the
copy came back truncated or invented, and the result was a corrupt or blank image. Two of four
level images were lost this way before it was clear the string, not the image, was at fault.

## What worked

Export the layout with `export_pdf`, then draw the crops, numbers and labels onto the exported pages
in code. The cost is that the Designo file alone exports empty reference slots.

An upload route for images has since removed the need for the workaround over remote login: see
[a picture on the agent's machine](../guides/mcp.md#a-picture-on-the-agents-machine).
