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

  it("rejects non-HTTP(S) schemes without calling onTestHealth or onSave", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onTestHealth = vi.fn();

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
    await user.type(input, "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: /test connection/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/http/i);
    expect(onTestHealth).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows an error and stays open when saving the worker URL fails", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn().mockRejectedValue(new Error("Disk full"));

    render(
      <WorkerSettingsModal
        open
        initialUrl="http://127.0.0.1:8000"
        onClose={onClose}
        onSave={onSave}
        onTestHealth={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /save settings/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/disk full/i);
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("focuses the URL input, closes on Escape, and restores trigger focus", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const trigger = document.createElement("button");
    trigger.textContent = "Worker Settings";
    document.body.appendChild(trigger);
    trigger.focus();

    const { rerender } = render(
      <WorkerSettingsModal
        open
        initialUrl="http://127.0.0.1:8000"
        onClose={onClose}
        onSave={vi.fn()}
        onTestHealth={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/worker base url/i)).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <WorkerSettingsModal
        open={false}
        initialUrl="http://127.0.0.1:8000"
        onClose={onClose}
        onSave={vi.fn()}
        onTestHealth={vi.fn()}
      />,
    );
    expect(trigger).toHaveFocus();
    trigger.remove();
  });
});
