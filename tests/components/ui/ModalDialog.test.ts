import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ModalDialog } from "@/app/components/ui/ModalDialog";

describe("ModalDialog", () => {
  it("tidak merender apa pun saat isOpen bernilai false", () => {
    const element = React.createElement(
      ModalDialog,
      {
        isOpen: false,
        onClose: () => {},
        titleIdentifier: "modal-title",
      },
      React.createElement("div", null, "Konten Modal")
    );
    const html = renderToStaticMarkup(element);

    expect(html).toBe("");
  });

  it("merender markup dialog aksesibel saat isOpen bernilai true", () => {
    const element = React.createElement(
      ModalDialog,
      {
        isOpen: true,
        onClose: () => {},
        titleIdentifier: "modal-title-123",
        descriptionIdentifier: "modal-desc-123",
      },
      React.createElement("h2", { id: "modal-title-123" }, "Judul Dialog"),
      React.createElement("p", { id: "modal-desc-123" }, "Keterangan Dialog")
    );
    const html = renderToStaticMarkup(element);

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="modal-title-123"');
    expect(html).toContain('aria-describedby="modal-desc-123"');
    expect(html).toContain("Judul Dialog");
    expect(html).toContain("Keterangan Dialog");
    expect(html).toContain("backdrop-blur-xs");
    expect(html).not.toContain("rounded-full");
  });

  it("menerapkan kelas lebar maksimal yang disesuaikan", () => {
    const element = React.createElement(
      ModalDialog,
      {
        isOpen: true,
        onClose: () => {},
        titleIdentifier: "modal-title",
        maximumWidthClassName: "max-w-3xl",
      },
      React.createElement("div", null, "Konten Lebar")
    );
    const html = renderToStaticMarkup(element);

    expect(html).toContain("max-w-3xl");
  });
});
