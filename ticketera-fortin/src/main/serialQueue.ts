// Runs tasks one after another inside this process (the app is single-instance), so two
// operations on the same register cannot interleave: e.g. a double click on "cerrar caja", or a
// payment change while the register is being closed. A task must not enqueue into the same
// queue it runs in, or it would wait for itself.
export function createSerialQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve()
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = tail.then(task, task)
    tail = run.catch(() => undefined)
    return run
  }
}

// Shared by closing a register and every change to its sales or movements.
export const registerQueue = createSerialQueue()
