import path from "node:path";

/** Capture la page avec l'élément fautif entouré en rouge. Retourne le chemin ou null. */
export async function captureIssue(page, selector, file) {
  try {
    if (selector === "html") {
      await page.screenshot({ path: file });
      return file;
    }
    const loc = page.locator(selector).first();
    await loc.scrollIntoViewIfNeeded({ timeout: 2000 });
    await loc.evaluate((el) => {
      el.dataset.a11yPrev = el.style.outline;
      el.style.outline = "4px solid #e11d48";
      el.style.outlineOffset = "2px";
    });
    await page.screenshot({ path: file });
    await loc.evaluate((el) => {
      el.style.outline = el.dataset.a11yPrev || "";
      delete el.dataset.a11yPrev;
    });
    return file;
  } catch {
    return null; // élément invisible ou disparu : l'anomalie reste dans le rapport sans capture
  }
}

export const shotName = (n) => path.join(`${n}.png`);
