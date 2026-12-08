// a pointer's place on screen, from a mouse or a touch event (a drag's own event carries changedTouches)
export const pointOf = (event: MouseEvent | TouchEvent) => ("changedTouches" in event ? event.changedTouches[0] : event);
