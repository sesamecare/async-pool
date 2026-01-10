export async function asyncPool<T, R>(
  concurrency: number,
  iterable: AsyncIterable<T>,
  iteratorFn: (item: T) => Promise<R>,
) {
  const executing = new Map<number, Promise<number>>();
  let nextId = 0;

  for await (const item of iterable) {
    const id = nextId++;
    executing.set(
      id,
      iteratorFn(item).then(() => id),
    );

    if (executing.size >= concurrency) {
      const result = await Promise.race(executing.values());
      // Remove the completed promise
      executing.delete(result);
    }
  }

  await Promise.all(executing.values());
}
