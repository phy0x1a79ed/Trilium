import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real one swaps stylesheets and waits for them to load; what matters here is that toggling
// asks for a repaint at all.
const themeMocks = vi.hoisted(() => ({ applyThemeFromOptions: vi.fn() }));
vi.mock("../../services/theme", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../services/theme")>()),
    applyThemeFromOptions: themeMocks.applyThemeFromOptions
}));

// Imported after the mock, which vi.mock hoists above it.
import { getStoredColorScheme, setStoredColorScheme } from "../../services/color_scheme";
import { useColorSchemeSwitcher } from "./hooks";

let api: ReturnType<typeof useColorSchemeSwitcher> | undefined;
let container: HTMLDivElement | undefined;

describe("useColorSchemeSwitcher", () => {
    beforeEach(() => {
        localStorage.clear();
        themeMocks.applyThemeFromOptions.mockClear();
    });

    afterEach(() => {
        unmount();
        localStorage.clear();
    });

    it("flips light and dark, and from following the system to the opposite of what it shows", async () => {
        const osDark = vi.spyOn(window, "matchMedia");
        // Each step starts from the theme `applyTheme` would have left in `glob` after the last one.
        for (const [ theme, prefersDark, expected ] of [
            [ "next-light", false, "dark" ], [ "next-dark", false, "light" ],
            [ "next", true, "light" ], [ "next", false, "dark" ], [ "auto", true, "light" ], [ "dark", false, "light" ]
        ] as const) {
            osDark.mockReturnValue({ matches: prefersDark } as MediaQueryList);
            await mount(theme);
            act(() => api?.toggle());

            expect(getStoredColorScheme(), `toggling from ${theme}`).toBe(expected);
            expect(themeMocks.applyThemeFromOptions).toHaveBeenCalled();
            unmount();
        }
        osDark.mockRestore();
    });

    it("names the scheme being rendered rather than the one the option holds", async () => {
        setStoredColorScheme("dark");
        await mount("next-dark");

        expect(api?.scheme).toBe("dark");
        expect(api?.icon).toBe("bx bx-moon");
        expect(api?.isCustom).toBe(false);
    });

    it("marks following the operating system with the fork's own icon, which boxicons has none for", async () => {
        setStoredColorScheme("system");
        await mount("next");

        expect(api?.scheme).toBe("system");
        expect(api?.icon).toBe("bx tn-scheme-system");
    });

    it("stays inert for a custom theme, which has no light and dark variants", async () => {
        await mount("my-theme");

        expect(api?.isCustom).toBe(true);
        act(() => api?.toggle());

        expect(getStoredColorScheme()).toBeNull();
        expect(themeMocks.applyThemeFromOptions).not.toHaveBeenCalled();
    });
});

function Probe() {
    api = useColorSchemeSwitcher();
    return null;
}

async function mount(theme: string) {
    window.glob = { ...(window.glob ?? {}), theme } as typeof window.glob;
    container = document.createElement("div");
    document.body.appendChild(container);
    await act(async () => {
        if (container) {
            render(<Probe />, container);
        }
    });
}

function unmount() {
    if (container) {
        render(null, container);
        container.remove();
        container = undefined;
    }
    api = undefined;
}
