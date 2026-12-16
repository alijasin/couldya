import { useState } from "react";
import { Copy } from "lucide-react";
import type { TaskPage } from "@couldya/sdk";

export function TaskGuide({ task, home }: { task: TaskPage; home: URL }) {
  const [status, setStatus] = useState("");
  const message =
    task.title + "\n" + task.summary + "\n" + new URL(task.path, home).href;
  return (
    <section className="panel details task-guide">
      <h2>How it works</h2>
      <ol>
        {task.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
      <h3>Pass it on</h3>
      <small>
        Anyone can open this public page. Your inputs and results stay out of
        the message.
      </small>
      <textarea
        aria-label="Instructions to share"
        readOnly
        rows={5}
        value={message}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(message);
            setStatus("Instructions copied");
          } catch {
            setStatus("Select the instructions above and copy them manually.");
          }
        }}
      >
        <Copy size={16} /> Copy instructions
      </button>
      <small role="status">{status}</small>
    </section>
  );
}
