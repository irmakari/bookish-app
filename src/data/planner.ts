// A planner on a reader's shelf: not a book that is read, but the notebook
// they write their year in. What the app keeps of it is the photo of its
// cover and, once they have one, the photo of its first spread: the intro
// page they decorated, both pages side by side.
export type Planner = {
  id: string;
  userId: string;
  title: string;
  year: number | null;
  // The cover's main colour, for its edge on the shelf.
  spine: string;
  coverUri?: string;
  spreadUri?: string;
  // Where the photos are kept in the account; missing while still on the phone.
  coverPath?: string;
  spreadPath?: string;
  // The intro page is in the feed for other readers to see.
  shared: boolean;
  createdAt: string;
};
