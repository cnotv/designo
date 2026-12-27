// One look for tabs and single-choice switches: a grey track, the chosen item a white box.
export const SEGMENTED_TRACK_CLASSES =
  'bg-muted text-muted-foreground w-full gap-0.5 rounded-lg p-1 shadow-none'

export const SEGMENTED_ITEM_CLASSES =
  'text-muted-foreground hover:text-foreground hover:bg-transparent flex-1 rounded-md border border-transparent bg-transparent px-2 shadow-none ' +
  'data-[state=active]:border-border data-[state=active]:bg-background data-[state=active]:text-foreground ' +
  'data-[state=on]:border-border data-[state=on]:bg-background data-[state=on]:text-foreground'
