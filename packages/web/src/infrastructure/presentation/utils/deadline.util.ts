// An open socket is no answer (arch-rel-05): a sent request arms a deadline, every sign of life pushes it back, the
// answer or the closed connection disarms it. What a fired deadline changes is the caller's state — this only counts
// the silence.
export type Deadline = {
  arm: () => void;
  disarm: () => void;
};

export const deadline = (ms: number, onExpire: () => void): Deadline => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  return {
    arm: () => {
      disarm();
      timer = setTimeout(onExpire, ms);
    },
    disarm,
  };
};
