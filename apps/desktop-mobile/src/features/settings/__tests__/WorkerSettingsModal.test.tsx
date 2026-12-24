import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WorkerApiError } from "@gate/api-client";
import { WorkerSettingsModal } from "../WorkerSettingsModal";

describe("WorkerSettingsModal", () => {
  it("validates URL, tests worker health, and saves the normalized URL", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onTestHealth = vi.fn().mockResolvedValue({
      status: "ok",
      whisper: { available: true, model_size: "large-v3-turbo" },
      open_notebook: { configured: true, reachable: true, status_code: 200 },
      openrouter_configured: true,
      deeptutor: { configured: false, reachable: false, status_code: null },
    });

    render(
      <WorkerSettingsModal
        open
        initialUrl="http://127.0.0.1:8000"
        onClose={vi.fn()}
        onSave={onSave}
        onTestHealth={onTestHealth}
      />,
    );

    const input = screen.getByLabelText(/worker base url/i);
    await user.clear(input);
    await user.type(input, "https://pc.tailnet.ts.net/");
    await user.click(screen.getByRole("button", { name: /test connection/i }));

    await waitFor(() => {
      expect(onTestHealth).toHaveBeenCalledWith("https://pc.tailnet.ts.net");
    });
    expect(screen.getByText(/worker online/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /save settings/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("https://pc.tailnet.ts.net");
    });
  });

  it("shows a clear offline message when the worker cannot be reached", async () => {
    const user = userEvent.setup();
    const onTestHealth = vi
      .fn()
      .mockRejectedValue(new WorkerApiError("Worker unreachable", "worker_offline"));

    render(
      <WorkerSettingsModal
        open
        initialUrl="https://offline.tailnet.ts.net"
        onClose={vi.fn()}
        onSave={vi.fn()}
        onTestHealth={onTestHealth}
      />,
    );

    await user.click(screen.getByRole("button", { name: /test connection/i }));
    await waitFor(() => {
      expect(screen.getByText(/worker offline/i)).toBeInTheDocument();
    });
  });
});
