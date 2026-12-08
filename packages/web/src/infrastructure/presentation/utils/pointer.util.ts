// a pointer's place on screen, from a mouse or a touch event (a drag's own event carries changedTouches)
export const pointOf = (event: MouseEvent | TouchEvent) => ("changedTouches" in event ? event.changedTouches[0] : event);

// past this many px of movement a press is a drag, not a click
export const DRAG_THRESHOLD = 3;
