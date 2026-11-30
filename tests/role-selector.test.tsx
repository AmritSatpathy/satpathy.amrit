import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

// Mock next/navigation so the provider can run outside Next.
const replace = vi.fn();
let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/",
  useSearchParams: () => search
}));

import { RoleProvider, useRole } from "@/components/role/role-provider";
import { RoleSelector } from "@/components/role/role-selector";

/** Shows the active role as text so the test can assert on it. */
function RoleProbe() {
  const { role } = useRole();
  return <span data-testid="active-role">{role}</span>;
}

function setup() {
  return render(
    <RoleProvider>
      <RoleSelector />
      <RoleProbe />
    </RoleProvider>
  );
}

/** Click a role radio by its value (robust to label text duplication). */
function clickRole(container: HTMLElement, value: string) {
  const input = container.querySelector<HTMLInputElement>(`input[value="${value}"]`);
  if (!input) throw new Error(`role radio "${value}" not found`);
  fireEvent.click(input);
}

const activeRole = () => screen.getByTestId("active-role").textContent;

describe("RoleSelector", () => {
  beforeEach(() => {
    replace.mockClear();
    search = new URLSearchParams();
    localStorage.clear();
  });

  it("defaults to the general role", async () => {
    await act(async () => {
      setup();
    });
    expect(activeRole()).toBe("general");
  });

  it("selecting a role updates the active role, URL, and storage", async () => {
    let container!: HTMLElement;
    await act(async () => {
      container = setup().container;
    });

    await act(async () => {
      clickRole(container, "mle");
    });

    expect(activeRole()).toBe("mle");
    expect(replace).toHaveBeenCalledWith("/?role=mle", { scroll: false });
    expect(localStorage.getItem("role")).toBe("mle");
  });

  it("switching back to Overview clears the role param", async () => {
    let container!: HTMLElement;
    await act(async () => {
      container = setup().container;
    });

    await act(async () => {
      clickRole(container, "research");
    });
    expect(activeRole()).toBe("research");

    await act(async () => {
      clickRole(container, "general");
    });
    expect(activeRole()).toBe("general");
    expect(replace).toHaveBeenLastCalledWith("/", { scroll: false });
  });

  it("can switch between multiple roles in sequence", async () => {
    let container!: HTMLElement;
    await act(async () => {
      container = setup().container;
    });

    for (const [value, expected] of [
      ["mle", "mle"],
      ["scientist", "scientist"],
      ["research", "research"]
    ] as const) {
      await act(async () => {
        clickRole(container, value);
      });
      expect(activeRole()).toBe(expected);
    }
  });
});
