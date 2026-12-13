/** Edición del evento. Corresponde a `demo_race_editions`. */
export interface RaceEdition {
  id: string;
  name: string;
  year: number | null;
  status: string;
  notes: string;
  createdAt: string;
}
