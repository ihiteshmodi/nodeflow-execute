export interface Comment {
  id: string;
  text: string;
  at: string; // ISO
  edited?: boolean;
}

export const joinComments = (...lists: (Comment[] | undefined)[]): Comment[] => lists.flatMap((list) => list ?? []);

// Keeps the key off entries that have never had a comment.
export const withComments = (comments: Comment[]) => (comments.length ? { comments } : {});

export const newestFirst = (comments: Comment[]) => [...comments].reverse().sort((a, b) => b.at.localeCompare(a.at));
