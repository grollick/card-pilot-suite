import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "user-1" }, session: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = { data: null, error: null };
  const chain: any = new Proxy(function () {}, {
    get: (_t, prop) => (prop === "then" ? (resolve: any) => resolve(answer) : chain),
    apply: () => chain,
  });
  return { supabase: chain };
});
(globalThis as any).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

import CardPhotoTools from "@/modules/card/components/CardPhotoTools";

const KEY = "guzzl:avatar-before-art:user-1";
const ORIGINAL = "https://files.example.com/user-1/avatar.jpg?t=1";
const STYLED = "https://files.example.com/user-1/avatar-cartoon.png?t=2";
const base = { coverUrl: null, profession: "Plumber", onCoverChange: () => {}, onLogoChange: () => {} };

describe("undo for the avatar AI art style", () => {
  beforeEach(() => { cleanup(); localStorage.clear(); });

  it("brings back the photo and rotation from before the style", async () => {
    localStorage.setItem(KEY, JSON.stringify({ url: ORIGINAL, rotation: 90 }));
    const onAvatarChange = vi.fn();
    const onAvatarRotationChange = vi.fn();
    render(<CardPhotoTools {...base} avatarUrl={STYLED} onAvatarChange={onAvatarChange} onAvatarRotationChange={onAvatarRotationChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo art style" }));
    await waitFor(() => expect(onAvatarChange).toHaveBeenCalledWith(ORIGINAL));
    expect(onAvatarRotationChange).toHaveBeenCalledWith(90);
    expect(localStorage.getItem(KEY)).toBeNull();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo art style" })).toBeNull());
  });

  it("is not offered when the photo has no art style or nothing was saved", () => {
    localStorage.setItem(KEY, JSON.stringify({ url: ORIGINAL, rotation: 0 }));
    const { unmount } = render(<CardPhotoTools {...base} avatarUrl={ORIGINAL} onAvatarChange={() => {}} />);
    expect(screen.queryByRole("button", { name: "Undo art style" })).toBeNull();
    unmount();
    localStorage.clear();
    render(<CardPhotoTools {...base} avatarUrl={STYLED} onAvatarChange={() => {}} />);
    expect(screen.queryByRole("button", { name: "Undo art style" })).toBeNull();
  });
});
