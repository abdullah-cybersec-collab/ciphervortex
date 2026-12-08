import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountControls } from "@/components/account/AccountControls";

const mocks = vi.hoisted(() => ({
  account: { user: null as { id: string; email: string } | null, loading: false, displayName: "" },
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
}));
vi.mock("@/components/account/AccountProvider", () => ({ useAccount: () => mocks.account }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { signUp: mocks.signUp, signInWithPassword: mocks.signInWithPassword },
    from: () => ({ update: mocks.update }),
  },
}));
vi.mock("@/integrations/lovable/index", () => ({
  lovable: { auth: { signInWithOAuth: vi.fn() } },
}));

function openAccount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AccountControls />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Log in \/ Sign up|Account/ }));
}

describe("Account behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.account = { user: null, loading: false, displayName: "" };
  });
  afterEach(cleanup);

  it("keeps signup awaiting confirmation and sends the display name to profile creation", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    openAccount();
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Analyst" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "analyst@example.test" } });
    fireEvent.change(screen.getByLabelText("Password", { exact: true }), {
      target: { value: "example-only-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() =>
      expect(mocks.signUp).toHaveBeenCalledWith({
        email: "analyst@example.test",
        password: "example-only-password",
        options: { emailRedirectTo: window.location.origin, data: { display_name: "Analyst" } },
      }),
    );
    expect(await screen.findByRole("status")).toBeVisible();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("saves the profile only under the signed-in user's ID", async () => {
    mocks.account = {
      user: { id: "own-user", email: "analyst@example.test" },
      loading: false,
      displayName: "",
    };
    mocks.update.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.single.mockResolvedValue({ data: { display_name: "Analyst" }, error: null });
    openAccount();
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Analyst" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByRole("status")).toBeVisible();
    expect(mocks.eq).toHaveBeenCalledWith("id", "own-user");
    expect(mocks.update).toHaveBeenCalledWith({ display_name: "Analyst" });
  });
});
