import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";

import { Toaster, toast } from "../Toaster";
import { ThemeProvider } from "../ThemeProvider";

describe("Toaster", () => {
  it("renders without crashing inside ThemeProvider", () => {
    const { container } = render(
      <ThemeProvider>
        <Toaster />
      </ThemeProvider>,
    );

    expect(container).toBeInTheDocument();
  });

  it("exports toast triggering helper functions", () => {
    expect(typeof toast).toBe("function");
    expect(typeof toast.success).toBe("function");
    expect(typeof toast.error).toBe("function");
    expect(typeof toast.info).toBe("function");
  });
});
