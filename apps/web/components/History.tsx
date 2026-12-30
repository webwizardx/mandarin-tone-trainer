import type { SavedAttempt } from "../lib/db";
import { TONES } from "../lib/exercises";
import { summarise } from "../lib/summary";

export function History({ attempts }: { attempts: SavedAttempt[] }) {
  if (!attempts.length) return null;
  return (
    <section>
      <h2>Your tones so far</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Tone</th>
            <th scope="col">Heard as intended</th>
            <th scope="col">Most often mistaken for</th>
          </tr>
        </thead>
        <tbody>
          {summarise(attempts).map(({ tone, attempts: total, heardRight, mistakenFor }) => (
            <tr key={tone}>
              <th scope="row">
                Tone {tone}, {TONES[tone - 1]!.name}
              </th>
              <td>{total ? `${heardRight} of ${total}` : "Not tried yet"}</td>
              <td>{mistakenFor ? `Tone ${mistakenFor}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Attempts and recordings are kept in this browser only.</p>
    </section>
  );
}
