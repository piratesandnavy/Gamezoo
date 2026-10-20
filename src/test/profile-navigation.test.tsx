import { act, renderHook, cleanup } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useProfileNavigation } from "@/hooks/use-profile-navigation";
import type { ReactNode } from "react";

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter initialEntries={["/profile"]}>{children}</MemoryRouter>;
}

afterEach(() => { cleanup(); document.body.innerHTML = ""; vi.useRealTimers(); });

describe("Profile deep links", () => {
  it("switches an already mounted Overview to Duels and scrolls to recent duels", () => {
    vi.useFakeTimers();
    const section = document.createElement("div");
    section.id = "recent-duels";
    section.scrollIntoView = vi.fn();
    document.body.appendChild(section);
    const { result } = renderHook(() => ({ ...useProfileNavigation(true), navigate: useNavigate() }), { wrapper });
    expect(result.current.profileTab).toBe("overview");
    act(() => result.current.navigate("/profile?tab=duels#recent-duels"));
    expect(result.current.profileTab).toBe("duels");
    act(() => vi.advanceTimersByTime(150));
    expect(section.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    act(() => result.current.navigate("/profile?tab=collection"));
    expect(result.current.profileTab).toBe("collection");
  });

  it("waits for the signed-in page before scrolling", () => {
    vi.useFakeTimers();
    const section = document.createElement("div");
    section.id = "recent-duels";
    section.scrollIntoView = vi.fn();
    document.body.appendChild(section);
    const { result, rerender } = renderHook(({ ready }) => ({ ...useProfileNavigation(ready), navigate: useNavigate() }), { wrapper, initialProps: { ready: false } });
    act(() => result.current.navigate("/profile?tab=duels#recent-duels"));
    act(() => vi.advanceTimersByTime(500));
    expect(section.scrollIntoView).not.toHaveBeenCalled();
    rerender({ ready: true });
    act(() => vi.advanceTimersByTime(150));
    expect(section.scrollIntoView).toHaveBeenCalledOnce();
  });
});