/** Drag and drop of people from the directory onto the canvas. */
export const PERSON_MIME = 'application/x-docflow-person';

export function personFromDrop(e: React.DragEvent): number | null {
  const id = Number(e.dataTransfer.getData(PERSON_MIME));
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function acceptsPerson(e: React.DragEvent): boolean {
  return e.dataTransfer.types.includes(PERSON_MIME);
}
