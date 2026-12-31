/** On phones the keyboard should only appear when a field is tapped, so nothing focuses itself there. */
export const canAutoFocus = () => !window.matchMedia('(pointer: coarse)').matches;
