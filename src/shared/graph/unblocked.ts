interface Node {
  id: string;
  dependsOn: string[];
}

// The ids with nothing unfinished before them, however far back.
export function unblockedIds<T extends Node>(nodes: T[], isDone: (node: T) => boolean): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const known = new Map<string, boolean>();
  const clear = (node: T): boolean => {
    let value = known.get(node.id);
    if (value === undefined) {
      value = node.dependsOn.every((id) => isDone(byId.get(id)!) && clear(byId.get(id)!));
      known.set(node.id, value);
    }
    return value;
  };
  return new Set(nodes.filter(clear).map((n) => n.id));
}
